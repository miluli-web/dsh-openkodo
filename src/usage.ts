/** OpenKodo plugin-usage responses, normalized to the plugin's wire shape. */
import type { KodoUsage, RequestWindow, UsageWindow } from './contracts.ts'

export const FIVE_HOURS_MS = 5 * 60 * 60 * 1000

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

/** One credit is one million micro-credits; keep two decimals for display. */
function toCredits(micros: number): number {
  return Math.round(micros / 10_000) / 100
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

function micros(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

function isoTime(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined
}

/** A rolling window frees capacity when its oldest spend ages out. */
function rollingReset(oldest: unknown, spanMs: number): string | undefined {
  const start = isoTime(oldest)
  return start === undefined ? undefined : new Date(Date.parse(start) + spanMs).toISOString()
}

/** New gateways report the share and fixed reset directly; older deployments
 * still report micro-credit amounts and the oldest rolling spend. */
function reportedPercent(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : undefined
}

function windowReset(explicit: unknown, oldest: unknown, spanMs: number): string | undefined {
  return isoTime(explicit) ?? rollingReset(oldest, spanMs)
}

function spendWindow(usedMicros: number, capMicros: number, reset: string | undefined, share?: number): UsageWindow {
  const used = toCredits(usedMicros)
  const limit = toCredits(capMicros)
  const reported = limit > 0 ? share : undefined
  const percent = reported ?? (limit > 0 ? round2(clampPercent((used / limit) * 100)) : 0)
  const window: UsageWindow = { status: percent >= 100 ? 'rate-limited' : 'ok', percent, used }
  if (limit > 0) window.limit = limit
  if (reported !== undefined) window.reportedShare = true
  if (reset !== undefined) window.resetsAt = reset
  return window
}

function monthlyWindow(includedMicros: number | undefined, remainingMicros: number, periodEnd: string | undefined, share?: number): UsageWindow {
  const included = includedMicros === undefined ? 0 : toCredits(includedMicros)
  const remaining = toCredits(remainingMicros)
  const window: UsageWindow = { status: 'ok', percent: 0 }
  // An account without a plan grant (welcome credits or wallet only) has a
  // balance, not a pool: never present it as a zero-dollar pool.
  if (included > 0) {
    const used = Math.max(0, round2(included - remaining))
    window.percent = round2(clampPercent((used / included) * 100))
    window.used = used
    window.limit = included
    if (share !== undefined) {
      window.reportedShare = true
      window.percent = share
    }
    if (window.percent >= 100 || (share === undefined && remaining <= 0)) window.status = 'rate-limited'
  }
  if (periodEnd !== undefined) window.resetsAt = periodEnd
  return window
}

function requestWindow(value: unknown, resetsAt: string | undefined): RequestWindow | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const { model, used, limit } = value as Record<string, unknown>
  if (!Number.isSafeInteger(used) || (used as number) < 0
    || !Number.isSafeInteger(limit) || (limit as number) <= 0) return undefined
  const window: RequestWindow = {
    used: used as number,
    limit: limit as number,
    percent: round2(clampPercent(((used as number) / (limit as number)) * 100)),
  }
  if (typeof model === 'string' && model.length > 0 && model.length <= 128 && !/[\u0000-\u001f\u007f]/.test(model)) {
    window.model = model
  }
  if (resetsAt !== undefined) window.resetsAt = resetsAt
  return window
}

function label(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 && value.length <= 64 && !/[\u0000-\u001f\u007f]/.test(value)
    ? value : undefined
}

/**
 * Read the period totals the gateway reports under `usage`.
 *
 * These are the account's own counts for the billing period, not a rolling
 * window, so they are passed through unchanged. A malformed block drops the
 * totals rather than the whole reading: the windows are what the page's alarms
 * depend on.
 * @param value - the `usage` member of the payload.
 * @returns the totals, or undefined when the block is absent or unusable.
 */
function periodTotals(value: unknown): KodoUsage['period'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const row = value as Record<string, unknown>
  const requests = capacitor(row.requests)
  const inputTokens = capacitor(row.input_tokens)
  const outputTokens = capacitor(row.output_tokens)
  if (requests === undefined || inputTokens === undefined || outputTokens === undefined) return undefined
  return { requests, inputTokens, outputTokens }
}

/** A whole, non-negative count; the gateway sends token counts as integers. */
function capacitor(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

/**
 * Normalize one `GET /api/plugin/usage` body.
 *
 * Unknown fields are ignored and optional ones are omitted when absent, as the
 * gateway documents. The three spend windows and the remaining balance are
 * required: missing statistics fail instead of becoming zero.
 * @param body - the parsed JSON body.
 * @returns the wire shape the Host publishes and the browser validates.
 * @throws when the body is not an object or lacks window statistics.
 */
export function readOpenKodoUsage(body: unknown): KodoUsage {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid OpenKodo usage response')
  const row = body as Record<string, unknown>
  const remaining = micros(row.credits_remaining_micros)
  const cap5h = micros(row.credits_per_5h_micros)
  const cost5h = micros(row.cost_5h_micros)
  const cap7d = micros(row.credits_per_week_micros)
  const cost7d = micros(row.cost_7d_micros)
  if (remaining === undefined || cap5h === undefined || cost5h === undefined
    || cap7d === undefined || cost7d === undefined) {
    throw new Error('OpenKodo usage response is missing window statistics')
  }
  const periodEnd = isoTime(row.period_end)
  const resets5h = windowReset(row.resets_5h_at, row.oldest_5h, FIVE_HOURS_MS)
  const resets7d = windowReset(row.resets_7d_at, row.oldest_7d, SEVEN_DAYS_MS)
  const usage: KodoUsage = {
    rolling: spendWindow(cost5h, cap5h, resets5h, reportedPercent(row.window_5h_used_pct)),
    weekly: spendWindow(cost7d, cap7d, resets7d, reportedPercent(row.window_7d_used_pct)),
    monthly: monthlyWindow(micros(row.credits_included_micros), remaining, periodEnd, reportedPercent(row.plan_used_pct)),
    balance: toCredits(remaining),
  }
  if (periodEnd !== undefined) usage.periodEnd = periodEnd
  const period = periodTotals(row.usage)
  if (period !== undefined) usage.period = period
  const plan = label(row.plan)
  if (plan !== undefined) usage.plan = plan
  const planCode = label(row.plan_code)
  if (planCode !== undefined) usage.planCode = planCode
  const modelWindows = Array.isArray(row.model_windows)
    ? row.model_windows.map(window => requestWindow(window, resets5h)).filter(window => window !== undefined)
    : []
  const requests = requestWindow(row.model_window, resets5h) ?? modelWindows[0]
  if (requests !== undefined) usage.requests = requests
  if (modelWindows.length > 0) usage.modelWindows = modelWindows
  if (Number.isSafeInteger(row.requests_5h) && (row.requests_5h as number) >= 0
    && Number.isSafeInteger(row.requests_limit_5h) && (row.requests_limit_5h as number) > 0) {
    usage.requests5h = { used: row.requests_5h as number, limit: row.requests_limit_5h as number }
  }
  return usage
}
