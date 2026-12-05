/** The retained-usage-history remote: the console's History tab reads it. */
import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { HistoryClearResult, UsageHistory, UsageHistoryQuery } from './contracts.ts'
import type { UsageHistoryStore } from './history.ts'

/** What the service needs from the plugin mount. */
export interface HistoryServiceOptions {
  /** The shared buffer the request path appends to. */
  store: UsageHistoryStore
  /** Whether new spend is being recorded right now, for the page's empty state. */
  recording?: () => boolean
}

/**
 * Serve the local usage history over the typed remote.
 *
 * The history never leaves this machine: the aggregate is built from the store
 * the request path already filled, and every read is a pure function of that
 * buffer. Clearing is the only mutation.
 */
export class KodoHistoryService extends TypertRemoteService {
  constructor(ctx: Context, private readonly options: HistoryServiceOptions) {
    super(ctx, 'openkodoHistory')
  }

  /**
   * Aggregate the retained entries for one window.
   * @param query - how many days, and the reader's timezone offset.
   * @returns the aggregate the console draws.
   */
  async read(query: UsageHistoryQuery): Promise<UsageHistory> {
    await this.options.store.load()
    return {
      ...this.options.store.summarise(query),
      recording: this.options.recording?.() ?? true,
    }
  }

  /**
   * Drop every retained entry.
   * @returns how many entries were dropped.
   */
  async clear(): Promise<HistoryClearResult> {
    return { dropped: await this.options.store.clear() }
  }
}
