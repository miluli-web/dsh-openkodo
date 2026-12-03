// @vitest-environment jsdom
/**
 * Conversation pill and sidebar quota card contract: window readings with their
 * credit amounts and rolling release times, the per-model 5-hour request
 * guardrail, the remaining-call estimate, account switching, failure handling
 * and the disposal of every timer and listener.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import { PROVIDER_ID, type KodoModel, type KodoModelCatalog, type KodoUsage, type OpenKodoSettings } from '../src/contracts.ts'
import { SidebarQuota, UsagePill, type UsagePillProps } from '../src/client/UsagePill.tsx'
import { createSharedModelCatalog } from '../src/client/model-catalog-store.ts'
import { en } from '../src/client/presentation.ts'
import { RemoteError, createConfigForm, translator } from './support/client.tsx'
import { usageOf } from './support/pages.tsx'

afterEach(() => { cleanup() })

const t = translator('en')

const priced: KodoModel = {
  id: 'deepseek-v4',
  name: 'DeepSeek V4',
  price: { input: 0.14, output: 0.28, cacheRead: 0.014, cacheWrite: 0 },
}

function directoryOf(current?: { provider?: string; model?: string }): SnapshotStore<ModelDirectoryState> {
  return createSnapshotStore({ current } as unknown as ModelDirectoryState)
}

function harness(options: {
  usage?: KodoUsage | (() => Promise<KodoUsage>)
  settings?: OpenKodoSettings
  provider?: string
  model?: string
  models?: readonly KodoModel[]
  accounts?: OpenKodoSettings['accounts']
} = {}) {
  const usage = options.usage ?? usageOf()
  const readUsage = vi.fn(async () => (typeof usage === 'function' ? usage() : usage))
  const readAccountUsage = vi.fn(async () => (typeof usage === 'function' ? usage() : usage))
  const host = createConfigForm<OpenKodoSettings>({
    enabled: true, usageDisplay: 'always', ...options.settings,
    ...(options.accounts ? { accounts: options.accounts } : {}),
  })
  const readModels = vi.fn(async (): Promise<KodoModelCatalog> => ({ models: options.models ?? [priced], stale: false }))
  const catalog = createSharedModelCatalog(readModels)
  const props = {
    directory: directoryOf(options.provider === undefined && options.model === undefined
      ? undefined
      : { provider: options.provider ?? PROVIDER_ID, model: options.model ?? priced.id }),
    settings: host.form,
    readUsage,
    readAccountUsage,
    readModels,
    catalog,
    t,
    getLocale: () => 'en-US',
  } satisfies UsagePillProps
  return { host, readUsage, readAccountUsage, readModels, props }
}

async function openPanel(props: UsagePillProps) {
  const view = render(<UsagePill {...props} />)
  const trigger = await screen.findByRole('button', { name: /OpenKodo quota/ })
  fireEvent.click(trigger)
  await screen.findByRole('dialog')
  return { view, trigger }
}

describe('composer trigger', () => {
  it('reads the 5-hour and 7-day percentages once and keeps the readings in one label', async () => {
    const { props, readUsage } = harness()
    render(<UsagePill {...props} />)
    const trigger = await screen.findByRole('button', { name: /OpenKodo quota/ })
    await waitFor(() => { expect(readUsage).toHaveBeenCalledTimes(1) })
    expect(trigger.textContent).toContain('5h 24%')
    expect(trigger.textContent).toContain('7d 18%')
    expect(trigger.getAttribute('aria-label')).toContain('5h 24% · 7d 18%')
  })

  it('draws every pill style from the same readings', async () => {
    for (const style of ['badge', 'concentric', 'fill', 'bars', 'rings'] as const) {
      const { props } = harness({ settings: { usagePillStyle: style } })
      const view = render(<UsagePill {...props} />)
      const trigger = await screen.findByRole('button', { name: /OpenKodo quota/ })
      expect(trigger.getAttribute('data-pill-style')).toBe(style)
      expect(trigger.textContent).toContain('24%')
      view.unmount()
    }
  })

  it('hides itself in auto mode for another provider and in off mode', async () => {
    const auto = harness({ provider: 'deepseek', settings: { usageDisplay: 'auto' } })
    const hidden = render(<UsagePill {...auto.props} />)
    expect(hidden.container.textContent).toBe('')
    hidden.unmount()
    const off = harness({ settings: { usageDisplay: 'off' } })
    const offView = render(<UsagePill {...off.props} />)
    expect(offView.container.textContent).toBe('')
    expect(off.readUsage).not.toHaveBeenCalled()
  })

  it('shows nothing while the provider itself is disabled', () => {
    const { props } = harness({ settings: { enabled: false } })
    const view = render(<UsagePill {...props} />)
    expect(view.container.textContent).toBe('')
  })

  it('re-reads on the minute timer and on visibility, and disposes both', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { props, readUsage } = harness()
      const view = render(<UsagePill {...props} />)
      await waitFor(() => { expect(readUsage).toHaveBeenCalledTimes(1) })
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
      expect(readUsage).toHaveBeenCalledTimes(2)
      await act(async () => { fireEvent(document, new Event('visibilitychange')) })
      expect(readUsage).toHaveBeenCalledTimes(3)
      view.unmount()
      await act(async () => { await vi.advanceTimersByTimeAsync(180_000) })
      expect(readUsage).toHaveBeenCalledTimes(3)
    } finally { vi.useRealTimers() }
  })
})

describe('popover windows', () => {
  it('shows each window with its credit amounts and rolling release stamp', async () => {
    const { props } = harness()
    const { view } = await openPanel(props)
    const dialog = screen.getByRole('dialog')
    const rolling = within(dialog).getByText('5h').closest('div')!.parentElement!
    expect(rolling.textContent).toContain('$6.00 / $25.00')
    expect(rolling.textContent).toContain('Capacity starts freeing')
    expect(rolling.textContent).toContain('24%')
    const monthly = within(dialog).getByText('mo').closest('div')!.parentElement!
    // The monthly pool reads like every other window, with the remainder beside it.
    expect(monthly.textContent).toContain('$21.00 / $100.00')
    expect(monthly.textContent).toContain('Remaining $79.00')
    expect(monthly.textContent).toContain('Resets')
    expect(view.container.querySelectorAll('progress').length).toBeGreaterThanOrEqual(3)
  })

  it('says nothing has been spent while a rolling window has no release time', async () => {
    const { props } = harness({
      usage: usageOf({
        rolling: { status: 'ok', percent: 0, used: 0, limit: 25 },
        weekly: { status: 'ok', percent: 0, used: 0, limit: 50 },
        requests: { used: 0, limit: 100, percent: 0 },
        modelWindows: undefined,
      }),
    })
    await openPanel(props)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getAllByText('Nothing spent yet')).toHaveLength(3)
    expect(dialog.textContent).not.toContain('Capacity starts freeing')
  })

  it('shows the balance instead of a pool for a wallet-only account', async () => {
    const { props } = harness({
      usage: usageOf({
        monthly: { status: 'ok', percent: 0 },
        balance: 12.5,
        plan: undefined,
        planCode: undefined,
      }),
    })
    await openPanel(props)
    const dialog = screen.getByRole('dialog')
    const monthly = within(dialog).getByText('mo').closest('div')!.parentElement!
    expect(monthly.textContent).toContain('No monthly pool')
    expect(monthly.textContent).toContain('Balance $12.50')
    expect(monthly.textContent).not.toContain(' / ')
  })

  it('marks a spent window as limited', async () => {
    const { props } = harness({
      usage: usageOf({ rolling: { status: 'rate-limited', percent: 100, used: 25, limit: 25 } }),
    })
    await openPanel(props)
    expect(screen.getByRole('dialog').textContent).toContain('Limit reached')
  })

  it('names the plan the gateway reports', async () => {
    const { props } = harness({ usage: usageOf({ plan: 'Pro', planCode: 'pro' }) })
    await openPanel(props)
    expect(screen.getByRole('dialog').textContent).toContain('Plan: Pro')
  })
})

describe('request guardrail', () => {
  it('lists the account-wide guardrail with its own release stamp', async () => {
    const { props } = harness()
    await openPanel(props)
    const guardrail = screen.getByRole('dialog').querySelector('[data-guardrail]') as HTMLElement
    expect(guardrail.textContent).toContain('5-hour request guardrail')
    expect(guardrail.textContent).toContain('12 / 100')
    expect(guardrail.textContent).toContain('Capacity starts freeing')
  })

  it('lists every model-scoped guardrail the gateway reports', async () => {
    const { props } = harness({
      usage: usageOf({
        requests: { model: 'deepseek-v4', used: 12, limit: 100, percent: 12 },
        modelWindows: [
          { model: 'deepseek-v4', used: 12, limit: 100, percent: 12 },
          { model: 'claude-opus-5-5', used: 3, limit: 20, percent: 15 },
        ],
      }),
    })
    await openPanel(props)
    const guardrail = screen.getByRole('dialog').querySelector('[data-guardrail]') as HTMLElement
    expect(guardrail.textContent).toContain('deepseek-v4 requests (5h)')
    expect(guardrail.textContent).toContain('claude-opus-5-5 requests (5h)')
    expect(guardrail.textContent).toContain('3 / 20')
  })

  it('reports a spent guardrail as limited', async () => {
    const { props } = harness({
      usage: usageOf({ requests: { used: 100, limit: 100, percent: 100 } }),
    })
    await openPanel(props)
    const guardrail = screen.getByRole('dialog').querySelector('[data-guardrail]') as HTMLElement
    expect(guardrail.textContent).toContain('Limit reached')
  })
})

describe('remaining-call estimate', () => {
  it('states the remaining calls and the window that caps them', async () => {
    const { props } = harness({ model: priced.id })
    await openPanel(props)
    await waitFor(() => { expect(screen.getByRole('dialog').textContent).toContain('calls left') })
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('DeepSeek V4')
    expect(dialog.textContent).toMatch(/capped by the (5-hour|7-day|monthly|5-hour request)/)
  })

  it('says zero calls left once a window refuses requests', async () => {
    const { props } = harness({
      model: priced.id,
      usage: usageOf({ rolling: { status: 'rate-limited', percent: 100, used: 25, limit: 25 } }),
    })
    await openPanel(props)
    await waitFor(() => { expect(screen.getByRole('dialog').textContent).toContain('0 calls left') })
  })

  it('lets the request guardrail be the bottleneck', async () => {
    const { props } = harness({
      model: priced.id,
      usage: usageOf({ requests: { model: priced.id, used: 99, limit: 100, percent: 99 } }),
    })
    await openPanel(props)
    await waitFor(() => {
      expect(screen.getByRole('dialog').textContent).toContain('capped by the 5-hour request guardrail')
    })
  })

  it('shows no estimate for a model outside the catalog', async () => {
    const { props } = harness({ model: 'unknown-model' })
    await openPanel(props)
    await waitFor(() => { expect(screen.getByRole('dialog').textContent).toContain('5h') })
    expect(screen.getByRole('dialog').textContent).not.toContain('calls left')
  })
})

describe('failures', () => {
  it('reports the Host diagnostic and offers a retry that succeeds', async () => {
    let attempt = 0
    const { props, readUsage } = harness({
      usage: () => {
        attempt += 1
        if (attempt === 1) {
          throw new RemoteError('openkodo/usage-unavailable', 'Usage endpoint refused the key', {
            retryable: true, retainPrevious: false, source: 'acct-1',
          })
        }
        return Promise.resolve(usageOf())
      },
    })
    await openPanel(props)
    expect(screen.getByRole('alert').textContent).toContain('Usage endpoint refused the key')
    fireEvent.click(screen.getByRole('button', { name: 'Retry now' }))
    await waitFor(() => { expect(readUsage).toHaveBeenCalledTimes(2) })
    await waitFor(() => { expect(screen.getByRole('dialog').textContent).toContain('24%') })
  })

  it('retains the previous reading only for the same source', async () => {
    let attempt = 0
    const { props } = harness({
      usage: () => {
        attempt += 1
        if (attempt === 1) return Promise.resolve(usageOf({ source: 'acct-1' }))
        throw new RemoteError('openkodo/usage-unavailable', 'Temporary outage', {
          retryable: true, retainPrevious: true, source: 'acct-1',
        })
      },
    })
    await openPanel(props)
    expect(screen.getByRole('dialog').textContent).toContain('24%')
    fireEvent.click(screen.getByRole('button', { name: 'Refresh quota' }))
    await waitFor(() => { expect(screen.getByRole('dialog').textContent).toContain('Temporary outage') })
    // The retained reading stays visible with the stale hint.
    expect(screen.getByRole('dialog').textContent).toContain('24%')
    expect(screen.getByRole('dialog').textContent).toContain('last successful usage reading')
  })
})

describe('account switching', () => {
  const accounts = [
    { id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY' },
    { id: '2', name: 'Backup', apiKeyEnv: 'DSH_OPENKODO_ACCOUNT_AA' },
  ]

  it('opens the drill-down, switches the session account and returns focus', async () => {
    const { props } = harness({ accounts })
    const selectAccount = vi.fn(async () => true)
    const { trigger } = await openPanel({ ...props, selectAccount })
    fireEvent.click(screen.getByRole('button', { name: /Switch account/ }))
    const listbox = await screen.findByRole('listbox')
    const options = within(listbox).getAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')
    fireEvent.click(options[1]!)
    await waitFor(() => { expect(selectAccount).toHaveBeenCalledWith('DSH_OPENKODO_ACCOUNT_AA') })
    await waitFor(() => { expect(document.activeElement).toBe(trigger) })
  })

  it('moves between options with the arrow keys and closes on Escape', async () => {
    const { props } = harness({ accounts })
    const { trigger } = await openPanel({ ...props, selectAccount: vi.fn(async () => true) })
    fireEvent.click(screen.getByRole('button', { name: /Switch account/ }))
    const listbox = await screen.findByRole('listbox')
    const options = within(listbox).getAllByRole('option')
    options[0]!.focus()
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options[1])
    fireEvent.keyDown(listbox, { key: 'Escape' })
    await waitFor(() => { expect(screen.queryByRole('listbox')).toBeNull() })
    expect(document.activeElement).toBe(trigger)
  })

  it('closes the popover on Escape and on an outside click, keeping focus on the trigger', async () => {
    const { props } = harness()
    const { trigger } = await openPanel(props)
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
    expect(document.activeElement).toBe(trigger)
    fireEvent.click(trigger)
    await screen.findByRole('dialog')
    fireEvent.mouseDown(document.body)
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
    expect(document.activeElement).toBe(trigger)
  })
})

describe('sidebar quota card', () => {
  it('draws the three windows, the guardrail and a refresh action', async () => {
    const { props, readAccountUsage } = harness({ settings: { showSidebarQuota: true } })
    render(<SidebarQuota {...props} wide />)
    // The card reads the active account's quota, not the session-scoped pill read.
    await waitFor(() => { expect(readAccountUsage).toHaveBeenCalled() })
    const card = screen.getByRole('group')
    expect(card.textContent).toContain('5h')
    expect(card.textContent).toContain('7d')
    expect(card.textContent).toContain('mo')
    expect(card.textContent).toContain('Requests (5h)')
    expect(card.textContent).toContain('12 / 100')
    fireEvent.click(screen.getByRole('button', { name: 'Refresh quota' }))
    await waitFor(() => { expect(readAccountUsage).toHaveBeenCalledTimes(2) })
  })

  it('draws a collapsed icon without a history dialog', async () => {
    const { props } = harness({ settings: { showSidebarQuota: true } })
    const view = render(<SidebarQuota {...props} wide={false} />)
    await waitFor(() => { expect(view.container.querySelector('svg')).not.toBeNull() })
    expect(screen.queryByRole('button')).toBeNull()
    expect(view.container.textContent).toBe('')
  })

  it('stays hidden until the sidebar quota switch is on', () => {
    const { props } = harness({ settings: { showSidebarQuota: false } })
    const view = render(<SidebarQuota {...props} wide />)
    expect(view.container.textContent).toBe('')
  })

  it('previews another account without changing the request order', async () => {
    const accounts = [
      { id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY' },
      { id: '2', name: 'Backup', apiKeyEnv: 'DSH_OPENKODO_ACCOUNT_AA' },
    ]
    const { props, readAccountUsage } = harness({ accounts, settings: { showSidebarQuota: true } })
    render(<SidebarQuota {...props} wide />)
    await waitFor(() => { expect(readAccountUsage).toHaveBeenCalled() })
    fireEvent.click(screen.getByRole('button', { name: /Choose quota account/ }))
    const group = await screen.findByRole('group', { name: 'Choose quota account' })
    fireEvent.click(within(group).getByRole('button', { name: /Backup/ }))
    await waitFor(() => {
      expect(readAccountUsage).toHaveBeenCalledWith('DSH_OPENKODO_ACCOUNT_AA')
    })
    // The viewed backup shows a return action; the request order is untouched.
    expect(screen.getByRole('button', { name: 'Return to main account' })).toBeTruthy()
  })
})

describe('number formatting', () => {
  it('floors a two-decimal percentage and shows 100% only when limited', async () => {
    const { props } = harness({
      usage: usageOf({
        rolling: { status: 'ok', percent: 46.92, used: 11.73, limit: 25 },
        weekly: { status: 'ok', percent: 99.99, used: 49.995, limit: 50 },
      }),
    })
    await openPanel(props)
    const dialog = screen.getByRole('dialog')
    const rolling = within(dialog).getByText('5h').closest('div')!.parentElement!
    expect(rolling.textContent).toContain('46%')
    expect(rolling.textContent).not.toContain('46.92')
    const weekly = within(dialog).getByText('7d').closest('div')!.parentElement!
    // 99.99% is not limited yet, so it must not read as a spent window.
    expect(weekly.textContent).toContain('99%')
    expect(weekly.textContent).not.toContain('100%')
  })

  it('reads 100% once the window actually refuses requests', async () => {
    const { props } = harness({
      usage: usageOf({ rolling: { status: 'rate-limited', percent: 100, used: 25, limit: 25 } }),
    })
    const { trigger } = await openPanel(props)
    expect(screen.getByRole('dialog').textContent).toContain('100%')
    // The accessible label says so too.
    expect(trigger.getAttribute('aria-label')).toContain(en.usageLimited)
  })
})

describe('failure copy', () => {
  const refuse = (details: Record<string, unknown>, message = 'Host diagnostic') => () => {
    throw new RemoteError('openkodo/usage-unavailable', message, {
      retryable: true, retainPrevious: false, ...details,
    })
  }

  it('maps the upstream status to a localized reason with a next step', async () => {
    const cases: Array<[number, string]> = [
      [401, en.usageErrorAuth],
      [403, en.usageErrorAuth],
      [402, en.usageErrorQuota],
      [429, en.usageErrorRateLimit],
      [500, en.usageErrorUnknown],
    ]
    for (const [status, copy] of cases) {
      const { props } = harness({ usage: refuse({ status }) })
      const view = await openPanel(props)
      const alert = screen.getByRole('alert')
      expect(alert.textContent).toContain(copy)
      // The Host's English message stays a secondary diagnostic line.
      expect(alert.querySelector('strong')!.textContent).toBe(copy)
      expect(alert.textContent).toContain('Host diagnostic')
      view.view.unmount()
    }
  })

  it('truncates a long upstream body to the length the row uses', async () => {
    const { props } = harness({ usage: refuse({ status: 500 }, 'x'.repeat(700)) })
    await openPanel(props)
    const diagnostic = document.querySelector('[class*="diagnostic"]') as HTMLElement
    expect(diagnostic.textContent!.length).toBeLessThanOrEqual(513)
    expect(diagnostic.textContent!.endsWith('…')).toBe(true)
  })

  it('shows a reason for a failure outside the usage domain', async () => {
    const { props } = harness({ usage: () => { throw new Error('transport closed') } })
    await openPanel(props)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain(en.usageErrorUnknown)
    expect(alert.textContent).toContain('transport closed')
  })

  it('offers an add-key action for a missing credential, and guidance without one', async () => {
    const openSettings = vi.fn(() => true)
    const { props } = harness({ usage: refuse({ missingCredential: true }) })
    const withRoute = await openPanel({ ...props, openSettings })
    expect(screen.getByRole('alert').textContent).toContain(en.usageMissingCredential)
    fireEvent.click(screen.getByRole('button', { name: en.usageAddKey }))
    expect(openSettings).toHaveBeenCalled()
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
    withRoute.view.unmount()
    const { props: bare } = harness({ usage: refuse({ missingCredential: true }) })
    await openPanel(bare)
    expect(screen.getByRole('alert').textContent).toContain(en.usageAddKeyHint)
    expect(screen.queryByRole('button', { name: en.usageAddKey })).toBeNull()
  })

  it('offers a retry when the very first read times out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      let attempt = 0
      const { props, readUsage } = harness({
        usage: () => {
          attempt += 1
          if (attempt === 1) return new Promise<KodoUsage>(() => {})
          return Promise.resolve(usageOf())
        },
      })
      const view = render(<UsagePill {...props} />)
      await act(async () => { await vi.advanceTimersByTimeAsync(31_000) })
      const trigger = screen.getByRole('button', { name: /OpenKodo quota/ })
      // No endless ellipsis: the trigger says the refresh failed.
      expect(trigger.textContent).toContain(en.usageRefreshFailed)
      fireEvent.click(trigger)
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain(en.usageRefreshFailed)
      fireEvent.click(within(alert).getByRole('button', { name: en.usageRetry }))
      await waitFor(() => { expect(readUsage).toHaveBeenCalledTimes(2) })
      view.unmount()
    } finally { vi.useRealTimers() }
  })
})

describe('focus and disclosure', () => {
  it('closes the popover when focus leaves it', async () => {
    const { props } = harness()
    await openPanel(props)
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    outside.focus()
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull() })
    outside.remove()
  })

  it('announces the sidebar account trigger as a listbox popup', async () => {
    const accounts = [
      { id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY' },
      { id: '2', name: 'Backup', apiKeyEnv: 'DSH_OPENKODO_ACCOUNT_AA' },
    ]
    const { props } = harness({ accounts, settings: { showSidebarQuota: true } })
    render(<SidebarQuota {...props} wide />)
    const trigger = await screen.findByRole('button', { name: /Choose quota account/ })
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    // The guardrail label ellipsises but keeps its full text in a title.
    const guardrail = document.querySelector('[data-guardrail] [class*="sidebarWindowLabel"]') as HTMLElement
    expect(guardrail.getAttribute('title')).toBe(en.usageRequests)
  })
})

describe('theme tokens', () => {
  it('paints only --kodo-* custom properties on the root', async () => {
    const { props } = harness()
    const { view } = await openPanel(props)
    const root = view.container.firstElementChild as HTMLElement
    for (const key of Object.keys(root.style)) {
      if (key.startsWith('--')) expect(key.startsWith('--kodo-')).toBe(true)
    }
    expect(root.getAttribute('style')).toContain('--kodo-accent')
  })
})

beforeEach(() => { vi.clearAllMocks() })
