/** The retained-usage-history remote: the console's History tab reads it. */
import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import type { HistoryClearResult, UsageHistory, UsageHistoryQuery } from './contracts.ts';
import type { UsageHistoryStore } from './history.ts';
/** What the service needs from the plugin mount. */
export interface HistoryServiceOptions {
    /** The shared buffer the request path appends to. */
    store: UsageHistoryStore;
    /** Whether new spend is being recorded right now, for the page's empty state. */
    recording?: () => boolean;
}
/**
 * Serve the local usage history over the typed remote.
 *
 * The history never leaves this machine: the aggregate is built from the store
 * the request path already filled, and every read is a pure function of that
 * buffer. Clearing is the only mutation.
 */
export declare class KodoHistoryService extends TypertRemoteService {
    private readonly options;
    constructor(ctx: Context, options: HistoryServiceOptions);
    /**
     * Aggregate the retained entries for one window.
     * @param query - how many days, and the reader's timezone offset.
     * @returns the aggregate the console draws.
     */
    read(query: UsageHistoryQuery): Promise<UsageHistory>;
    /**
     * Drop every retained entry.
     * @returns how many entries were dropped.
     */
    clear(): Promise<HistoryClearResult>;
}
