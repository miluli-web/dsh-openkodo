/**
 * Local usage history.
 *
 * Every finished response can report what it cost, and those reports are the
 * only durable evidence of how a subscription is being spent: the gateway's
 * rolling windows answer "how much is left", never "where did it go". This
 * module keeps the reports on the user's own machine and aggregates them for
 * the console, so the plugin can chart a week of spend without sending anything
 * anywhere.
 *
 * The file is plain JSON under `${DSH_HOME}/storages/dsh-openkodo/`, capped by
 * age and by entry count, written atomically, and pruned on load.
 */
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  clampHistoryDays,
  DEFAULT_HISTORY_RETENTION_DAYS,
  MAX_HISTORY_BYTES,
  MAX_HISTORY_ENTRIES,
  pruneHistory,
  summariseHistory,
  type UsageHistory,
  type UsageHistoryEntry,
  type UsageHistoryQuery,
} from './contracts.ts'

export type {
  UsageHistory,
  UsageHistoryAccount,
  UsageHistoryDay,
  UsageHistoryEntry,
  UsageHistoryModel,
  UsageHistoryQuery,
} from './contracts.ts'

export {
  clampHistoryDays,
  DEFAULT_HISTORY_RETENTION_DAYS,
  historyDayKey,
  MAX_HISTORY_BYTES,
  MAX_HISTORY_DAYS,
  MAX_HISTORY_ENTRIES,
  MIN_HISTORY_DAYS,
  pruneHistory,
  summariseHistory,
} from './contracts.ts'

/** The document version written to disk. */
const FILE_VERSION = 1

/**
 * The history file under the DSH home directory.
 * @returns an absolute path inside `${DSH_HOME}/storages/dsh-openkodo/`.
 */
export function usageHistoryPath(): string {
  const home = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  return resolve(home, 'storages', 'dsh-openkodo', 'usage-history.json')
}

/** Whether a value is a usable entry, so one corrupt row cannot poison the file. */
function parseEntry(value: unknown): UsageHistoryEntry | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const row = value as Record<string, unknown>
  const { at, used, remaining, ref } = row
  if (typeof at !== 'number' || !Number.isSafeInteger(at) || at < 0) return undefined
  if (typeof used !== 'number' || !Number.isSafeInteger(used) || used < 0) return undefined
  if (typeof remaining !== 'number' || !Number.isSafeInteger(remaining) || remaining < 0) return undefined
  if (typeof ref !== 'string' || ref.length === 0 || ref.length > 128) return undefined
  const entry: UsageHistoryEntry = { at, ref, used, remaining }
  if (typeof row.model === 'string' && row.model.length > 0 && row.model.length <= 128) entry.model = row.model
  if (row.estimated === true) entry.estimated = true
  return entry
}

/** The document written to disk. */
interface HistoryDocument {
  version: number
  entries: readonly UsageHistoryEntry[]
}

/**
 * Read the stored entries, tolerating a missing, oversized or damaged file.
 * @param path - the history file.
 * @param now - unix milliseconds treated as "now", for pruning.
 * @param retentionDays - retention used by the prune.
 * @returns the usable entries, oldest first.
 */
export async function readHistoryFile(
  path: string,
  now: number,
  retentionDays = DEFAULT_HISTORY_RETENTION_DAYS,
): Promise<UsageHistoryEntry[]> {
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size > MAX_HISTORY_BYTES) return []
    const value: unknown = JSON.parse(await readFile(path, 'utf8'))
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const document = value as Partial<HistoryDocument>
    if (document.version !== FILE_VERSION || !Array.isArray(document.entries)) return []
    const entries: UsageHistoryEntry[] = []
    for (const row of document.entries) {
      const entry = parseEntry(row)
      if (entry !== undefined) entries.push(entry)
    }
    return pruneHistory(entries, now, retentionDays)
  } catch { return [] }
}

/**
 * Write the entries atomically, through a temporary file in the same directory.
 * @param path - the history file.
 * @param entries - entries to persist, oldest first.
 * @returns whether the write landed.
 */
export async function writeHistoryFile(path: string, entries: readonly UsageHistoryEntry[]): Promise<boolean> {
  const temporary = `${path}.tmp-${process.pid}-${randomUUID()}`
  try {
    const content = JSON.stringify({ version: FILE_VERSION, entries } satisfies HistoryDocument)
    if (Buffer.byteLength(content) > MAX_HISTORY_BYTES) return false
    await mkdir(dirname(path), { recursive: true })
    await writeFile(temporary, content, { flag: 'wx', mode: 0o600 })
    await rename(temporary, path)
    return true
  } catch { return false }
  finally { await rm(temporary, { force: true }).catch(() => {}) }
}

/**
 * The same write, synchronously, for paths that cannot await: a shutdown hook
 * and the error path of an already-failing request.
 * @param path - the history file.
 * @param entries - entries to persist.
 * @returns whether the write landed.
 */
export function writeHistoryFileSync(path: string, entries: readonly UsageHistoryEntry[]): boolean {
  const temporary = `${path}.tmp-${process.pid}-${randomUUID()}`
  try {
    const content = JSON.stringify({ version: FILE_VERSION, entries } satisfies HistoryDocument)
    if (Buffer.byteLength(content) > MAX_HISTORY_BYTES) return false
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(temporary, content, { flag: 'wx', mode: 0o600 })
    renameSync(temporary, path)
    return true
  } catch { return false }
  finally { rmSync(temporary, { force: true }) }
}

/** Options for the in-memory history buffer. */
export interface UsageHistoryStoreOptions {
  /** Where the entries persist; defaults to {@link usageHistoryPath}. */
  path?: string
  /** How many days to keep. */
  retentionDays?: number
  /** Clock, for tests. */
  now?: () => number
  /** Called with a write or load failure the reader should not have to handle. */
  onError?: (error: unknown) => void
}

/**
 * The host's history buffer.
 *
 * Entries live in memory and reach disk on a short debounce, so a burst of
 * requests costs one write instead of one per response. A write failure only
 * costs durability: the in-memory history keeps serving the console.
 */
export class UsageHistoryStore {
  private entries: UsageHistoryEntry[] = []
  private loading: Promise<void> | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private writing: Promise<void> | undefined
  private disposed = false

  constructor(private readonly options: UsageHistoryStoreOptions = {}) {}

  /** The file this store owns. */
  get path(): string { return this.options.path ?? usageHistoryPath() }

  private now(): number { return this.options.now?.() ?? Date.now() }

  private retention(): number {
    return clampHistoryDays(this.options.retentionDays ?? DEFAULT_HISTORY_RETENTION_DAYS)
  }

  /**
   * Load the persisted entries once. Appends wait for this, so a report that
   * arrives during startup is never overwritten by a late load.
   * @returns when the buffer reflects the file.
   */
  load(): Promise<void> {
    this.loading ??= (async () => {
      const stored = await readHistoryFile(this.path, this.now(), this.retention())
      if (this.disposed) return
      // Anything recorded while the file was being read is newer than the file.
      this.entries = pruneHistory([...stored, ...this.entries], this.now(), this.retention())
    })()
    return this.loading
  }

  /**
   * Append one report.
   * @param entry - the finished request's cost.
   */
  record(entry: UsageHistoryEntry): void {
    if (this.disposed) return
    this.entries.push(entry)
    if (this.entries.length > MAX_HISTORY_ENTRIES * 2) {
      this.entries = pruneHistory(this.entries, this.now(), this.retention())
    }
    this.schedule()
  }

  /**
   * Aggregate the retained entries.
   * @param query - window and timezone.
   * @returns the aggregate the console renders.
   */
  summarise(query: UsageHistoryQuery): UsageHistory {
    return summariseHistory(this.entries, query, this.now())
  }

  /** How many entries are retained. */
  get size(): number { return this.entries.length }

  /**
   * Drop every retained entry, in memory and on disk.
   * @returns how many entries were dropped.
   */
  async clear(): Promise<number> {
    await this.load()
    const dropped = this.entries.length
    this.entries = []
    await this.flush()
    return dropped
  }

  /** Schedule a debounced write. */
  private schedule(): void {
    if (this.timer !== undefined || this.disposed) return
    this.timer = setTimeout(() => {
      this.timer = undefined
      void this.flush()
    }, 500)
    // A pending write must not hold the process open.
    this.timer.unref?.()
  }

  /**
   * Write now, serializing behind any write already in flight.
   * @returns when the snapshot on disk matches the buffer.
   */
  async flush(): Promise<void> {
    if (this.timer !== undefined) { clearTimeout(this.timer); this.timer = undefined }
    const previous = this.writing
    const run = (async () => {
      if (previous !== undefined) await previous
      await this.load()
      if (this.disposed) return
      this.entries = pruneHistory(this.entries, this.now(), this.retention())
      if (!await writeHistoryFile(this.path, this.entries)) {
        this.options.onError?.(new Error('could not persist the OpenKodo usage history'))
      }
    })()
    this.writing = run
    await run
    if (this.writing === run) this.writing = undefined
  }

  /** Write synchronously and refuse later appends. */
  dispose(): void {
    if (this.disposed) return
    if (this.timer !== undefined) { clearTimeout(this.timer); this.timer = undefined }
    this.disposed = true
    if (this.entries.length === 0) return
    const pruned = pruneHistory(this.entries, this.now(), this.retention())
    if (!writeHistoryFileSync(this.path, pruned)) {
      this.options.onError?.(new Error('could not persist the OpenKodo usage history'))
    }
  }
}
