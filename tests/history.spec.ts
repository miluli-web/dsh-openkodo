/**
 * Local usage history: the on-disk document, pruning, aggregation and the
 * debounced store the request path appends to.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  clampHistoryDays,
  DEFAULT_HISTORY_RETENTION_DAYS,
  historyDayKey,
  MAX_HISTORY_BYTES,
  MAX_HISTORY_ENTRIES,
  pruneHistory,
  readHistoryFile,
  summariseHistory,
  usageHistoryPath,
  UsageHistoryStore,
  writeHistoryFile,
  writeHistoryFileSync,
  type UsageHistoryEntry,
} from '../src/history.ts'
import { parseUsageHistory } from '../src/contracts.ts'

const homes: string[] = []
afterEach(async () => {
  for (const home of homes.splice(0)) await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 10 })
  vi.unstubAllEnvs()
})

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'openkodo-history-'))
  homes.push(dir)
  return dir
}

/** One entry at a fixed instant, in micro-credits. */
function entry(at: number, used: number, overrides: Partial<UsageHistoryEntry> = {}): UsageHistoryEntry {
  return { at, ref: 'OPENKODO_API_KEY', used, remaining: 1_000_000, ...overrides }
}

// 2026-12-05T04:00:00Z; every offset below is measured from it.
const NOW = Date.UTC(2026, 11, 5, 4, 0, 0)
const HOUR = 3_600_000
const DAY = 24 * HOUR

describe('history document', () => {
  it('resolves under the DSH home storages directory', () => {
    // A portable absolute home: the path helpers resolve per platform, so a
    // Windows-shaped literal would land under the cwd on Linux.
    const home = join(tmpdir(), 'openkodo-history-home')
    vi.stubEnv('DSH_HOME', home)
    expect(usageHistoryPath()).toBe(join(home, 'storages', 'dsh-openkodo', 'usage-history.json'))
  })

  it('round-trips entries and drops the ones a corrupt file cannot describe', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    const entries = [entry(NOW - HOUR, 1840, { model: 'deepseek-v4.1-flash' }), entry(NOW, 2000)]
    expect(await writeHistoryFile(path, entries)).toBe(true)
    await expect(readHistoryFile(path, NOW)).resolves.toEqual(entries)

    // A hand-edited file keeps the usable rows and ignores the rest.
    await writeFile(path, JSON.stringify({
      version: 1,
      entries: [{ at: NOW, ref: 'OPENKODO_API_KEY', used: 'lots', remaining: 1 }, { at: NOW, ref: 'OPENKODO_API_KEY', used: 5, remaining: 7 }, 'nope'],
    }), 'utf8')
    expect(await readHistoryFile(path, NOW)).toEqual([entry(NOW, 5, { remaining: 7 })])
  })

  it('treats a missing, foreign or oversized file as empty', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    expect(await readHistoryFile(path, NOW)).toEqual([])
    await writeFile(path, JSON.stringify({ version: 99, entries: [entry(NOW, 5)] }), 'utf8')
    expect(await readHistoryFile(path, NOW)).toEqual([])
    await writeFile(path, 'x'.repeat(MAX_HISTORY_BYTES + 1), 'utf8')
    expect(await readHistoryFile(path, NOW)).toEqual([])
  })

  it('writes the same document synchronously', async () => {
    const dir = await tempDir()
    const path = join(dir, 'nested', 'usage-history.json')
    expect(writeHistoryFileSync(path, [entry(NOW, 10)])).toBe(true)
    await expect(readHistoryFile(path, NOW)).resolves.toEqual([entry(NOW, 10)])
  })

  it('refuses to write a document over the size cap', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    // Grow the document past the cap instead of guessing a row count.
    const many: UsageHistoryEntry[] = []
    let bytes = 0
    for (let index = 0; bytes <= MAX_HISTORY_BYTES; index += 1) {
      const row = entry(NOW - index, 1_000_000, { model: 'm'.repeat(120) })
      many.push(row)
      bytes += JSON.stringify(row).length + 1
    }
    await expect(writeHistoryFile(path, many)).resolves.toBe(false)
    expect(writeHistoryFileSync(path, many)).toBe(false)
  })
})

describe('retention', () => {
  it('clamps a day count into the supported range', () => {
    expect(clampHistoryDays(0)).toBe(1)
    expect(clampHistoryDays(7.4)).toBe(7)
    expect(clampHistoryDays(10_000)).toBe(365)
    expect(clampHistoryDays(Number.NaN)).toBe(DEFAULT_HISTORY_RETENTION_DAYS)
  })

  it('drops entries past the retention window and keeps the newest past the cap', () => {
    const old = entry(NOW - 40 * DAY, 1)
    const fresh = entry(NOW - DAY, 2)
    expect(pruneHistory([old, fresh], NOW, 30)).toEqual([fresh])

    const many = Array.from({ length: MAX_HISTORY_ENTRIES + 5 }, (_, index) => entry(NOW - index, index))
    const kept = pruneHistory(many, NOW, 365)
    expect(kept).toHaveLength(MAX_HISTORY_ENTRIES)
    // The newest entries survive; the oldest five are gone.
    expect(kept[kept.length - 1]!.at).toBe(NOW)
    expect(kept[0]!.at).toBe(NOW - MAX_HISTORY_ENTRIES + 1)
  })

  it('keeps everything when the clock jumps backwards', () => {
    const future = entry(NOW + HOUR, 1)
    expect(pruneHistory([future], NOW, 30)).toEqual([future])
  })
})

describe('aggregation', () => {
  it('buckets by the reader’s calendar day and fills empty days', () => {
    const entries = [
      entry(NOW - 2 * DAY, 1_000_000, { model: 'a' }),
      entry(NOW - 2 * DAY + HOUR, 500_000, { model: 'b' }),
      entry(NOW, 250_000, { model: 'a' }),
    ]
    const summary = summariseHistory(entries, { days: 3, tzOffsetMinutes: 0 }, NOW)
    expect(summary.days.map(day => day.day)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05'])
    expect(summary.days.map(day => day.used)).toEqual([1.5, 0, 0.25])
    expect(summary.days.map(day => day.requests)).toEqual([2, 0, 1])
    expect(summary.used).toBe(1.75)
    expect(summary.requests).toBe(3)
    expect(summary.retained).toBe(3)
    expect(summary.recording).toBe(true)
  })

  it('counts the entries whose cost was estimated', () => {
    const entries = [
      entry(NOW, 1_000_000, { model: 'a' }),
      entry(NOW, 500_000, { model: 'b', estimated: true }),
      entry(NOW, 250_000, { model: 'b', estimated: true }),
    ]
    const summary = summariseHistory(entries, { days: 3, tzOffsetMinutes: 0 }, NOW)
    // The console states this so an estimate never reads as gateway accounting.
    expect(summary.estimated).toBe(2)
    expect(summary.requests).toBe(3)
  })

  it('clamps a missing or invalid estimate count from the wire', () => {
    const base = summariseHistory([entry(NOW, 1_000_000)], { days: 3, tzOffsetMinutes: 0 }, NOW)
    expect(base.estimated).toBe(0)
    const wire = { ...base, estimated: 'many' }
    expect(parseUsageHistory(wire).estimated).toBe(0)
    expect(parseUsageHistory({ ...base, estimated: 2 }).estimated).toBe(2)
  })
  it('shifts the window with the timezone offset', () => {    // 04:00Z is the previous day at UTC-8, so a one-day window there covers 12-04.
    const summary = summariseHistory([entry(NOW, 1_000_000)], { days: 1, tzOffsetMinutes: -8 * 60 }, NOW)
    expect(summary.days.map(day => day.day)).toEqual(['2026-12-04'])
    expect(summary.used).toBe(1)
  })

  it('ranks models and accounts by spend and ignores entries outside the window', () => {
    const entries = [
      entry(NOW - 10 * DAY, 9_000_000, { model: 'old' }),
      entry(NOW - HOUR, 1_000_000, { model: 'b' }),
      entry(NOW - HOUR, 2_000_000, { model: 'a' }),
      entry(NOW - HOUR, 500_000, { model: 'a', ref: 'DSH_OPENKODO_ACCOUNT_BACKUP' }),
      entry(NOW - HOUR, 100_000),
    ]
    const summary = summariseHistory(entries, { days: 7, tzOffsetMinutes: 0 }, NOW)
    expect(summary.models).toEqual([
      { model: 'a', used: 2.5, requests: 2 },
      { model: 'b', used: 1, requests: 1 },
      { model: '', used: 0.1, requests: 1 },
    ])
    expect(summary.accounts).toEqual([
      { ref: 'OPENKODO_API_KEY', used: 3.1, requests: 3 },
      { ref: 'DSH_OPENKODO_ACCOUNT_BACKUP', used: 0.5, requests: 1 },
    ])
    // The 10-day-old entry is retained but outside a 7-day window.
    expect(summary.retained).toBe(5)
    expect(summary.requests).toBe(4)
  })

  it('reports an empty window without inventing a since instant', () => {
    const summary = summariseHistory([], { days: 7, tzOffsetMinutes: 0 }, NOW)
    expect(summary.used).toBe(0)
    expect(summary.requests).toBe(0)
    expect(summary.since).toBe(0)
    expect(summary.days).toHaveLength(7)
    expect(summary.models).toEqual([])
  })

  it('keys days with the shared helper', () => {
    expect(historyDayKey(NOW, 0)).toBe('2026-12-05')
    expect(historyDayKey(NOW, 8 * 60)).toBe('2026-12-05')
    // 04:00Z + 9h is still the 5th; 04:00Z - 5h is the 4th.
    expect(historyDayKey(NOW, 9 * 60)).toBe('2026-12-05')
    expect(historyDayKey(NOW, -5 * 60)).toBe('2026-12-04')
  })
})

describe('store', () => {
  it('loads what is on disk and appends on top of it', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    await writeHistoryFile(path, [entry(NOW - HOUR, 1_000_000)])
    const store = new UsageHistoryStore({ path, now: () => NOW })
    await store.load()
    store.record(entry(NOW, 2_000_000))
    expect(store.size).toBe(2)
    await store.flush()
    const stored = JSON.parse(await readFile(path, 'utf8')) as { entries: UsageHistoryEntry[] }
    expect(stored.entries.map(row => row.used)).toEqual([1_000_000, 2_000_000])
    store.dispose()
  })

  it('debounces writes so a burst costs one document', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    const store = new UsageHistoryStore({ path, now: () => NOW })
    await store.load()
    for (let index = 0; index < 5; index += 1) store.record(entry(NOW - index * HOUR, 1000))
    await store.flush()
    const stored = JSON.parse(await readFile(path, 'utf8')) as { entries: unknown[] }
    expect(stored.entries).toHaveLength(5)
    store.dispose()
  })

  it('clears memory and disk together', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    const store = new UsageHistoryStore({ path, now: () => NOW })
    store.record(entry(NOW, 1000))
    store.record(entry(NOW - HOUR, 2000))
    await expect(store.clear()).resolves.toBe(2)
    expect(store.size).toBe(0)
    await expect(readHistoryFile(path, NOW)).resolves.toEqual([])
    store.dispose()
  })

  it('persists on dispose without awaiting', async () => {
    const dir = await tempDir()
    const path = join(dir, 'usage-history.json')
    const store = new UsageHistoryStore({ path, now: () => NOW })
    store.record(entry(NOW, 4242))
    store.dispose()
    const stored = JSON.parse(await readFile(path, 'utf8')) as { entries: { used: number }[] }
    expect(stored.entries[0]!.used).toBe(4242)
  })

  it('serves the aggregate while a write is failing', async () => {
    const onError = vi.fn()
    // A directory where the file should be: every write fails, reads still work.
    const dir = await tempDir()
    const store = new UsageHistoryStore({ path: dir, now: () => NOW, onError })
    store.record(entry(NOW, 1000))
    await store.flush()
    expect(onError).toHaveBeenCalled()
    expect(store.summarise({ days: 7, tzOffsetMinutes: 0 }).requests).toBe(1)
    store.dispose()
  })

  it('prunes on append once the buffer doubles the cap', async () => {
    const dir = await tempDir()
    const store = new UsageHistoryStore({ path: join(dir, 'usage-history.json'), now: () => NOW })
    for (let index = 0; index < MAX_HISTORY_ENTRIES * 2 + 2; index += 1) {
      store.record(entry(NOW - (index % 10) * HOUR, 1))
    }
    expect(store.size).toBeLessThanOrEqual(MAX_HISTORY_ENTRIES * 2)
    store.dispose()
  })
})

describe('wire validation', () => {
  const summary = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
    since: NOW, requests: 2, used: 1.5, retained: 2, recording: true,
    days: [{ day: '2026-12-05', used: 1.5, requests: 2 }],
    models: [{ model: 'a', used: 1.5, requests: 2 }],
    accounts: [{ ref: 'OPENKODO_API_KEY', used: 1.5, requests: 2 }],
    ...overrides,
  })

  it('accepts a complete aggregate', () => {
    expect(parseUsageHistory(summary()).requests).toBe(2)
    // `recording` defaults to true when an older host omits it.
    expect(parseUsageHistory(summary({ recording: undefined })).recording).toBe(true)
  })

  it('rejects malformed aggregates', () => {
    expect(() => parseUsageHistory(null)).toThrow()
    expect(() => parseUsageHistory(summary({ requests: -1 }))).toThrow()
    expect(() => parseUsageHistory(summary({ days: [{ day: '5/12', used: 0, requests: 0 }] }))).toThrow()
    expect(() => parseUsageHistory(summary({ days: [{ day: '2026-12-05', used: -1, requests: 0 }] }))).toThrow()
    expect(() => parseUsageHistory(summary({ accounts: [{ ref: 'has space', used: 1, requests: 1 }] }))).toThrow()
    expect(() => parseUsageHistory(summary({ models: [{ model: 'a', used: 1, requests: 'many' }] }))).toThrow()
  })
})
