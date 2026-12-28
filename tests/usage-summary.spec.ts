/**
 * The five summary cards.
 *
 * The numbers come from the gateway's own counts, so the tests use the exact
 * shape `GET /api/plugin/usage` returns on a Go plan — token counts in the
 * hundreds of millions, a period pool in micro-credits — rather than tidy
 * round figures that would hide a formatting mistake.
 */
import { describe, expect, it } from 'vitest'
import { readOpenKodoUsage } from '../src/usage.ts'
import { formatCompact, summariseUsage } from '../src/client/usage-summary.ts'

/** The gateway's payload on a Go plan, as observed live. */
function liveBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    api_version: 1,
    cost_5h_micros: 1_069_048,
    cost_7d_micros: 6_553_313,
    credits_included_micros: 100_000_000,
    credits_per_5h_micros: 25_000_000,
    credits_per_week_micros: 50_000_000,
    credits_remaining_micros: 93_446_687,
    plan: 'Go',
    plan_code: 'go',
    period_end: '2027-01-04T16:03:05Z',
    oldest_5h: '2026-12-05T14:35:22.183325Z',
    oldest_7d: '2026-12-04T16:41:54.635942Z',
    model_window: { limit: 12077, model: 'deepseek-v4.1-flash-1017', used: 309 },
    model_windows: [{ limit: 12077, model: 'deepseek-v4.1-flash-1017', used: 309 }],
    requests_5h: 309,
    requests_7d: 2250,
    requests_limit_5h: 70_000,
    usage: {
      requests: 2_250,
      succeeded: 2_237,
      failed: 13,
      input_tokens: 811_446_030,
      output_tokens: 1_317_528,
      cached_tokens: 788_909_524,
      cache_write_tokens: 0,
      cost_micros: 6_553_313,
      charged_micros: 6_553_313,
    },
    ...overrides,
  }
}

/** Fixed renderers so the assertions do not depend on the test locale. */
const format = {
  money: (amount: number): string => `$${amount.toFixed(2)}`,
  date: (iso: string): string => iso.slice(0, 10),
}

describe('gateway period totals', () => {
  it('reads the requests and tokens the gateway counts', () => {
    const usage = readOpenKodoUsage(liveBody())
    expect(usage.period).toEqual({
      requests: 2_250,
      inputTokens: 811_446_030,
      outputTokens: 1_317_528,
    })
  })

  it('drops the totals rather than the reading when the block is unusable', () => {
    // The windows drive the page's alarms; a broken `usage` block must not take
    // the whole reading down with it.
    for (const usage of [
      undefined,
      'nonsense',
      { requests: -1, input_tokens: 1, output_tokens: 1 },
      { requests: 1.5, input_tokens: 1, output_tokens: 1 },
      { requests: 1, input_tokens: 1 },
    ]) {
      const reading = readOpenKodoUsage(liveBody({ usage }))
      expect(reading.period).toBeUndefined()
      expect(reading.monthly.percent).toBeGreaterThan(0)
    }
  })

  it('omits the totals when the gateway omits the block', () => {
    expect(readOpenKodoUsage(liveBody({ usage: undefined })).period).toBeUndefined()
  })
})

describe('formatCompact', () => {
  it('keeps small counts exact and compacts large ones', () => {
    expect(formatCompact(0)).toBe('0')
    expect(formatCompact(999)).toBe('999')
    expect(formatCompact(2_250)).toBe('2.3K')
    expect(formatCompact(2_000)).toBe('2K')
    expect(formatCompact(811_446_030)).toBe('811.4M')
    expect(formatCompact(1_317_528)).toBe('1.3M')
  })

  it('says nothing rather than guessing a negative or non-finite count', () => {
    expect(formatCompact(-1)).toBe('—')
    expect(formatCompact(Number.NaN)).toBe('—')
  })

  it('promotes a count that rounds up to the next unit', () => {
    // 999,999 rounds to 1000.0K at one decimal; the card must say 1M, not 1000K.
    expect(formatCompact(999_999)).toBe('1M')
    expect(formatCompact(999_999_999)).toBe('1B')
    expect(formatCompact(999_949)).toBe('999.9K')
  })
})

describe('summariseUsage', () => {
  it('states the plan spend as a share of the pool', () => {
    const summary = summariseUsage(readOpenKodoUsage(liveBody()), format)
    // $6.55 consumed of a $100 pool: the gateway's own figures, two decimals.
    expect(summary.plan).toEqual({ value: '6.6%', caption: '$6.55 / $100.00' })
  })

  it('states the balance', () => {
    const summary = summariseUsage(readOpenKodoUsage(liveBody()), format)
    expect(summary.balance?.value).toBe('$93.45')
  })

  it('states the period request count', () => {
    const summary = summariseUsage(readOpenKodoUsage(liveBody()), format)
    expect(summary.requests?.value).toBe('2.3K')
  })

  it('states the token split', () => {
    const summary = summariseUsage(readOpenKodoUsage(liveBody()), format)
    // 811M in plus 1.3M out is 813M in total, all three rounded the same way.
    expect(summary.tokens?.value).toBe('812.8M')
    expect(summary.tokens?.caption).toBe('811.4M in / 1.3M out')
  })

  it('states the plan and its renewal date', () => {
    const summary = summariseUsage(readOpenKodoUsage(liveBody()), format)
    expect(summary.subscription).toEqual({ value: 'Go', caption: '2027-01-04' })
  })

  it('omits the plan share when the account has no pool', () => {
    // A wallet-only account has a balance but no grant, so a percentage would
    // divide by nothing.
    const wallet = readOpenKodoUsage(liveBody({
      credits_included_micros: undefined,
      plan: undefined,
      plan_code: undefined,
      period_end: undefined,
    }))
    const summary = summariseUsage(wallet, format)
    expect(summary.plan).toBeUndefined()
    expect(summary.balance?.value).toBe('$93.45')
    expect(summary.subscription).toBeUndefined()
  })

  it('omits every card a reading cannot fill', () => {
    const minimal = readOpenKodoUsage(liveBody({ usage: undefined, plan: undefined, plan_code: undefined, period_end: undefined }))
    const summary = summariseUsage(minimal, format)
    expect(summary.requests).toBeUndefined()
    expect(summary.tokens).toBeUndefined()
    expect(summary.subscription).toBeUndefined()
    // The two that only need the pool and the balance survive.
    expect(summary.plan).toBeDefined()
    expect(summary.balance).toBeDefined()
  })
})

 it('shows official plan percentages instead of a misleading dollar balance', () => {
  const summary = summariseUsage(readOpenKodoUsage(liveBody({ plan_used_pct: 61.2 })), format)
  expect(summary.plan).toEqual({ value: '61.2%' })
  expect(summary.balance).toEqual({ value: '38.8%' })
})
