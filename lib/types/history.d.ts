import { type UsageHistory, type UsageHistoryEntry, type UsageHistoryQuery } from './contracts.ts';
export type { UsageHistory, UsageHistoryAccount, UsageHistoryDay, UsageHistoryEntry, UsageHistoryModel, UsageHistoryQuery, } from './contracts.ts';
export { clampHistoryDays, DEFAULT_HISTORY_RETENTION_DAYS, historyDayKey, MAX_HISTORY_BYTES, MAX_HISTORY_DAYS, MAX_HISTORY_ENTRIES, MIN_HISTORY_DAYS, pruneHistory, summariseHistory, } from './contracts.ts';
/**
 * The history file under the DSH home directory.
 * @returns an absolute path inside `${DSH_HOME}/storages/dsh-openkodo/`.
 */
export declare function usageHistoryPath(): string;
/**
 * Read the stored entries, tolerating a missing, oversized or damaged file.
 * @param path - the history file.
 * @param now - unix milliseconds treated as "now", for pruning.
 * @param retentionDays - retention used by the prune.
 * @returns the usable entries, oldest first.
 */
export declare function readHistoryFile(path: string, now: number, retentionDays?: number): Promise<UsageHistoryEntry[]>;
/**
 * Write the entries atomically, through a temporary file in the same directory.
 * @param path - the history file.
 * @param entries - entries to persist, oldest first.
 * @returns whether the write landed.
 */
export declare function writeHistoryFile(path: string, entries: readonly UsageHistoryEntry[]): Promise<boolean>;
/**
 * The same write, synchronously, for paths that cannot await: a shutdown hook
 * and the error path of an already-failing request.
 * @param path - the history file.
 * @param entries - entries to persist.
 * @returns whether the write landed.
 */
export declare function writeHistoryFileSync(path: string, entries: readonly UsageHistoryEntry[]): boolean;
/** Options for the in-memory history buffer. */
export interface UsageHistoryStoreOptions {
    /** Where the entries persist; defaults to {@link usageHistoryPath}. */
    path?: string;
    /** How many days to keep. */
    retentionDays?: number;
    /** Clock, for tests. */
    now?: () => number;
    /** Called with a write or load failure the reader should not have to handle. */
    onError?: (error: unknown) => void;
}
/**
 * The host's history buffer.
 *
 * Entries live in memory and reach disk on a short debounce, so a burst of
 * requests costs one write instead of one per response. A write failure only
 * costs durability: the in-memory history keeps serving the console.
 */
export declare class UsageHistoryStore {
    private readonly options;
    private entries;
    private loading;
    private timer;
    private writing;
    private disposed;
    constructor(options?: UsageHistoryStoreOptions);
    /** The file this store owns. */
    get path(): string;
    private now;
    private retention;
    /**
     * Load the persisted entries once. Appends wait for this, so a report that
     * arrives during startup is never overwritten by a late load.
     * @returns when the buffer reflects the file.
     */
    load(): Promise<void>;
    /**
     * Append one report.
     * @param entry - the finished request's cost.
     */
    record(entry: UsageHistoryEntry): void;
    /**
     * Aggregate the retained entries.
     * @param query - window and timezone.
     * @returns the aggregate the console renders.
     */
    summarise(query: UsageHistoryQuery): UsageHistory;
    /** How many entries are retained. */
    get size(): number;
    /**
     * Drop every retained entry, in memory and on disk.
     * @returns how many entries were dropped.
     */
    clear(): Promise<number>;
    /** Schedule a debounced write. */
    private schedule;
    /**
     * Write now, serializing behind any write already in flight.
     * @returns when the snapshot on disk matches the buffer.
     */
    flush(): Promise<void>;
    /** Write synchronously and refuse later appends. */
    dispose(): void;
}
