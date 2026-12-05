// @vitest-environment jsdom
/**
 * The summary row against a real gateway reading.
 *
 * The unit tests use a fixture whose every figure is round; this one feeds the
 * exact payload `GET /api/plugin/usage` returned on a Go plan, so a formatting
 * mistake that a tidy fixture hides shows up here.
 */
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { KodoPage } from '../src/client/pages/Page.tsx'
import { pageShellOf, usageOf } from './support/pages.tsx'
import { readOpenKodoUsage } from '../src/usage.ts'
import { en } from '../src/client/presentation.ts'

/** The payload observed live on 2026-12-05, verbatim. */
const LIVE = {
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
    requests: 2_250, succeeded: 2_237, failed: 13,
    input_tokens: 811_446_030, output_tokens: 1_317_528,
    cached_tokens: 788_909_524, cache_write_tokens: 0,
    cost_micros: 6_553_313, charged_micros: 6_553_313,
  },
}

describe('summary row from the live payload', () => {
  it('renders the gateway figures the console shows', async () => {
    const usage = readOpenKodoUsage(LIVE)
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true, usage, updatedAt: Date.now() }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: false, busy: false, blocked: false, refreshing: false,
        },
      },
      readers: { readUsage: async () => usage },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryPlan)).toBeTruthy() })

    const card = (key: string): string =>
      (document.querySelector(`[data-summary="${key}"]`) as HTMLElement).textContent ?? ''

    // 6.55% of a $100 pool, shown as 6.6% so it agrees with $6.55 / $100.00.
    expect(card('plan')).toContain('6.6%')
    expect(card('plan')).toContain('$6.55')
    expect(card('plan')).toContain('$100.00')
    expect(card('balance')).toContain('$93.45')
    expect(card('requests')).toContain('2.3K')
    expect(card('tokens')).toContain('812.8M')
    expect(card('tokens')).toContain('811.4M in / 1.3M out')
    expect(card('subscription')).toContain('Go')
  })
})
