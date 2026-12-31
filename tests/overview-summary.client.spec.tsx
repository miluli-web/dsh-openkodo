// @vitest-environment jsdom
/**
 * The overview's summary row.
 *
 * Five cards at the top of the Overview tab: how much of the plan is spent, what
 * is left, how many requests that took, how many tokens it moved, and which plan
 * renews when. The data comes from the gateway's own counts, so the fixtures use
 * the shape `GET /api/plugin/usage` really returns rather than tidy numbers.
 */
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { KodoPage } from '../src/client/pages/Page.tsx'
import { pageShellOf, usageOf } from './support/pages.tsx'
import { en, zh } from '../src/client/presentation.ts'
import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import { translate } from './support/pages.tsx'

/** A reading whose period totals make every card's figure checkable by hand. */
function accountedUsage(): ReturnType<typeof usageOf> {
  return usageOf({
    monthly: { status: 'ok', percent: 6.55, used: 6.55, limit: 100, resetsAt: '2027-01-04T16:03:05Z' },
    balance: 93.45,
    plan: 'Go',
    planCode: 'go',
    periodEnd: '2027-01-04T16:03:05Z',
    period: { requests: 2_250, inputTokens: 811_446_030, outputTokens: 1_317_528 },
  })
}

/** Render the shell with one configured, active account. */
function renderOverview(usage: ReturnType<typeof usageOf>) {
  const shell = pageShellOf({
    state: {
      accounts: {
        entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true, usage, updatedAt: Date.now() }],
        activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
      },
    },
    // The page reads the direct quota reader as well, and prefers whichever
    // reading is newer; feeding both the same data keeps the assertion about the
    // cards rather than about that race.
    readers: { readUsage: async () => usage },
  })
  render(<KodoPage {...shell} />)
  return shell
}

describe('overview summary row', () => {
  it('shows one dispatch timing and account attempts, not a whole task duration', async () => {
    renderOverview({ ...accountedUsage(), requestTiming: { model: 'flash', startedAt: 100, elapsedMs: 2000, firstOutputMs: 300, accountAttempts: 2, state: 'tool-calls' } })
    await waitFor(() => expect(screen.getByText(en.requestTimingTitle)).toBeTruthy())
    expect(screen.getByText('Elapsed 2.0s')).toBeTruthy()
    expect(screen.getByText('First output 0.3s')).toBeTruthy()
    expect(screen.getByText('Account attempts 2')).toBeTruthy()
    expect(screen.getByText(en.requestTimingToolCalls)).toBeTruthy()
  })

  it('renders local request diagnostics in Chinese when quota fails on the first read', async () => {
    const requestTiming = { model: 'fixture-model', state: 'error' as const, startedAt: 100, elapsedMs: 2200, accountAttempts: 2 }
    const lastFailure = { model: 'fixture-model', code: 'SERVER', at: 2300, retryable: true, accountScoped: false, modelScoped: false, providerUnavailable: false }
    const shell = pageShellOf({
      state: { accounts: { entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true }],
        activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false } },
      actions: { t: (key, params) => translate(zh, key, params), getLocale: () => 'zh-CN' },
      readers: { readUsage: async () => { throw new RemoteError('openkodo/usage-unavailable', 'Usage unavailable',
        { retryable: true, retainPrevious: false, status: 503, requestTiming, lastFailure }) } },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => expect(screen.getByText(zh.requestTimingTitle)).toBeTruthy())
    const timing = document.querySelector('[data-request-timing]')!
    expect(timing.textContent).toContain(zh.requestTimingError)
    expect(timing.textContent).toContain('已耗时 2.2 秒')
    expect(timing.textContent).toContain(zh.requestTimingAwaiting)
    expect(document.querySelector('[data-last-failure]')?.textContent).toContain('SERVER')
    expect(document.querySelector('[data-summary]')).toBeNull()
  })

  it('puts the five cards above the account card', async () => {
    renderOverview(accountedUsage())
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryPlan)).toBeTruthy() })
    const row = document.querySelector('[data-summary]')?.parentElement
    expect(row).toBeTruthy()
    // Above the grid, not inside it: the row is the first child of the tab.
    const overview = row!.parentElement!
    expect(overview.firstElementChild).toBe(row)
  })

  it('states the plan spend as a share and its two dollar figures', async () => {
    renderOverview(accountedUsage())
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryPlan)).toBeTruthy() })
    const card = document.querySelector('[data-summary="plan"]') as HTMLElement
    expect(card.textContent).toContain('6.6%')
    expect(card.textContent).toContain('$6.55')
    expect(card.textContent).toContain('$100.00')
  })

  it('states the balance', async () => {
    renderOverview(accountedUsage())
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryBalance)).toBeTruthy() })
    const card = document.querySelector('[data-summary="balance"]') as HTMLElement
    expect(card.textContent).toContain('$93.45')
  })

  it('states the period request count with its caption', async () => {
    renderOverview(accountedUsage())
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryRequests)).toBeTruthy() })
    const card = document.querySelector('[data-summary="requests"]') as HTMLElement
    expect(card.textContent).toContain('2.3K')
    expect(card.textContent).toContain(en.overviewSummaryCurrentPeriod)
  })

  it('states the token total and its input/output split', async () => {
    renderOverview(accountedUsage())
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryTokens)).toBeTruthy() })
    const card = document.querySelector('[data-summary="tokens"]') as HTMLElement
    expect(card.textContent).toContain('812.8M')
    expect(card.textContent).toContain('811.4M in / 1.3M out')
  })

  it('states the plan and its renewal date', async () => {
    renderOverview(accountedUsage())
    await waitFor(() => { expect(screen.getByText(en.overviewSummarySubscription)).toBeTruthy() })
    const card = document.querySelector('[data-summary="subscription"]') as HTMLElement
    expect(card.textContent).toContain('Go')
    expect(card.textContent).toContain('2027')
  })

  it('drops the cards the gateway did not report data for', async () => {
    // A reading without period totals has nothing honest to show for requests or
    // tokens, so those cards stay away instead of reading zero.
    renderOverview(usageOf({ period: undefined }))
    await waitFor(() => { expect(screen.getByText(en.overviewSummaryPlan)).toBeTruthy() })
    expect(document.querySelector('[data-summary="requests"]')).toBeNull()
    expect(document.querySelector('[data-summary="tokens"]')).toBeNull()
    // The cards that only need the pool and the balance are still there.
    expect(document.querySelector('[data-summary="balance"]')).toBeTruthy()
  })
})
