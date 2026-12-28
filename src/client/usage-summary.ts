/**
 * The console's five summary cards, derived from one usage reading.
 *
 * Each card answers a question a reader asks first, in the order they ask it:
 * how much of the plan is spent, what is left, how many requests that took, how
 * many tokens it moved, and what plan renews when. The maths lives here rather
 * than inside the page so it can be tested without rendering, and so the same
 * numbers can be reused by the sidebar card later.
 */
import type { KodoUsage } from '../contracts.ts'

/** What one card shows: a headline figure and its supporting caption. */
export interface SummaryCard {
  /** The large figure. */
  value: string
  /** The caption under it; absent when the card has nothing to add. */
  caption?: string
}

/** Everything the summary row needs, or undefined per card when data is absent. */
export interface UsageSummary {
  /** Share of the plan grant this period has consumed. */
  plan: SummaryCard | undefined
  /** Credits still available, with the pool breakdown. */
  balance: SummaryCard | undefined
  /** Requests this period. */
  requests: SummaryCard | undefined
  /** Tokens this period, split into input and output. */
  tokens: SummaryCard | undefined
  /** The plan's display name and its renewal date. */
  subscription: SummaryCard | undefined
}

/**
 * Format a count the way the design does: exact below a thousand, then one
 * decimal of a thousand or a million, dropping a trailing `.0`.
 * @param value - a non-negative count.
 * @returns the compact text, or `—` when the count is unusable.
 */
export function formatCompact(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '—'
  if (value < 1000) return String(Math.round(value))
  const units = ['K', 'M', 'B'] as const
  let scaled = value
  for (const unit of units) {
    scaled /= 1000
    // A count just under the next unit rounds up to it at one decimal
    // (999,999 -> 1000.0K); promote rather than state a four-digit mantissa.
    if (Number(scaled.toFixed(1)) >= 1000 && unit !== 'B') continue
    return `${trimZero(scaled)}${unit}`
  }
  return `${trimZero(scaled)}B`
}

function trimZero(value: number): string {
  const fixed = value.toFixed(1)
  return fixed.endsWith('.0') ? fixed.slice(0, -2) : fixed
}

/** How one card's figures are rendered for the reader's locale. */
export interface SummaryFormatters {
  /** US dollars from a credit amount, e.g. `$6.55`. */
  money: (amount: number) => string
  /** An ISO instant as the reader's calendar date. */
  date: (iso: string) => string
}

/**
 * Build the five cards from one reading.
 *
 * A card is omitted rather than shown with a zero when the gateway did not
 * report its input: a real zero and "unknown" look identical on a dashboard, and
 * a reader cannot tell which they are looking at.
 * @param usage - the normalized usage reading.
 * @param format - the reader's locale-aware renderers.
 * @returns the cards, each absent when its data is.
 */
export function summariseUsage(usage: KodoUsage, format: SummaryFormatters): UsageSummary {
  // The monthly window is the plan pool; a wallet-only account has none, and
  // then the percentage is meaningless while the balance still is not.
  const monthly = usage.monthly
  const hasPool = monthly.limit !== undefined && monthly.limit > 0 && monthly.used !== undefined
  const plan = monthly.reportedShare
    ? { value: `${monthly.percent.toFixed(1)}%` }
    : hasPool
    ? (() => {
      const used = monthly.used as number
      const limit = monthly.limit as number
      // Recompute from the two figures the caption shows, so the percentage and
      // the dollars can never disagree: `$6.55 / $100.00` must read 6.6%, not
      // the 6.5% a separately-rounded ratio would give.
      const percent = limit > 0 ? Math.round((used / limit) * 1000) / 10 : 0
      return { value: `${percent.toFixed(1)}%`, caption: `${format.money(used)} / ${format.money(limit)}` }
    })()
    : undefined

  const balance = monthly.reportedShare ? { value: `${Math.max(0, 100 - monthly.percent).toFixed(1)}%` }
    : usage.balance === undefined ? undefined : { value: format.money(usage.balance) }

  const period = usage.period
  const requests = period === undefined ? undefined : { value: formatCompact(period.requests) }
  const tokens = period === undefined ? undefined : {
    value: formatCompact(period.inputTokens + period.outputTokens),
    caption: `${formatCompact(period.inputTokens)} in / ${formatCompact(period.outputTokens)} out`,
  }

  const planName = usage.plan ?? usage.planCode
  const subscription = planName === undefined && usage.periodEnd === undefined ? undefined : {
    value: planName ?? '—',
    caption: usage.periodEnd === undefined ? '' : format.date(usage.periodEnd),
  }

  return { plan, balance, requests, tokens, subscription }
}
