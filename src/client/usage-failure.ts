/** Classification of one refused usage read, shared by every quota surface. */
import { parseAccountSwitch, parseLastFailure, parseRequestTiming, type KodoAccountSwitch, type KodoLastFailure, type KodoRequestTiming } from '../contracts.ts'

export interface UsageFailure {
  /** The Host's own diagnostic; only ever a secondary line, never the headline. */
  message?: string
  retainPrevious: boolean
  source?: string
  lastSwitch?: KodoAccountSwitch
  lastFailure?: KodoLastFailure
  requestTiming?: KodoRequestTiming
  /** Upstream HTTP status of the refused read, when the Host reported one. */
  status?: number
  /** The active account has no usable credential at all. */
  missingCredential?: boolean
}

/**
 * Classify one refused read. A domain failure keeps the Host's bounded,
 * redacted message as a secondary diagnostic; anything else still shows a
 * reason instead of an empty notice.
 * @param error - whatever the reader rejected with.
 * @returns the classified failure.
 */
export function classifyUsageFailure(error: unknown): UsageFailure {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : undefined
  if (error && typeof error === 'object' && 'code' in error && error.code === 'openkodo/usage-unavailable'
    && 'details' in error && error.details && typeof error.details === 'object') {
    const details = error.details as Record<string, unknown>
    let lastSwitch: KodoAccountSwitch | undefined
    let lastFailure: KodoLastFailure | undefined
    let requestTiming: KodoRequestTiming | undefined
    try { if (details.lastSwitch) lastSwitch = parseAccountSwitch(details.lastSwitch) } catch { /* Ignore malformed notices. */ }
    try { if (details.lastFailure) lastFailure = parseLastFailure(details.lastFailure) } catch { /* Ignore malformed notices. */ }
    try { if (details.requestTiming) requestTiming = parseRequestTiming(details.requestTiming) } catch { /* Ignore malformed notices. */ }
    return {
      ...(message === undefined ? {} : { message }),
      retainPrevious: details.retryable === true && details.retainPrevious === true,
      ...(typeof details.source === 'string' ? { source: details.source } : {}),
      ...(lastSwitch ? { lastSwitch } : {}),
      ...(lastFailure ? { lastFailure } : {}),
      ...(requestTiming ? { requestTiming } : {}),
      ...(typeof details.status === 'number' && Number.isSafeInteger(details.status) ? { status: details.status } : {}),
      ...(details.missingCredential === true ? { missingCredential: true } : {}),
    }
  }
  return { retainPrevious: false, ...(message === undefined ? {} : { message }) }
}
