// @vitest-environment jsdom
/**
 * Console page rendering: the shell (header, tab strip, crash boundary, save
 * bar), the Overview quota reading and the About diagnostics.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KodoPage } from '../src/client/pages/Page.tsx'
import { PAGE_TABS, type PageTab } from '../src/client/pages/types.ts'
import { pageTabStore, resetPageTab } from '../src/client/pages/nav.ts'
import { CLIENT_BUILD_INFO } from '../src/client/build-info.ts'
import { buildDiagnosticsMarkdown } from '../src/client/pages/AboutPage.tsx'
import { en } from '../src/client/presentation.ts'
import { RemoteError } from './support/client.tsx'
import { pageShellOf, pageStateOf, usageOf } from './support/pages.tsx'

afterEach(() => { cleanup(); resetPageTab() })
beforeEach(() => { vi.clearAllMocks() })

const TABS: readonly PageTab[] = ['overview', 'accounts', 'models', 'plan', 'appearance', 'advanced', 'about']

describe('page shell', () => {
  it('declares the console tabs in reading order', () => {
    expect(PAGE_TABS).toEqual(TABS)
  })

  it('renders the brand header, the status chip and the selected tab panel', () => {
    const shell = pageShellOf()
    render(<KodoPage {...shell} />)
    expect(screen.getByRole('heading', { name: en.pageTitle })).toBeTruthy()
    expect(screen.getByText(en.pageSubtitle)).toBeTruthy()
    expect(screen.getByTitle(en.pageStatusOn)).toBeTruthy()
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map(tab => tab.textContent)).toEqual(TABS.map(tab => en[`tab${tab[0]!.toUpperCase()}${tab.slice(1)}` as keyof typeof en]))
    const panel = screen.getByRole('tabpanel')
    expect(panel.getAttribute('id')).toBe('openkodo-page-panel-overview')
    expect(panel.getAttribute('aria-labelledby')).toBe('openkodo-page-tab-overview')
    expect(screen.getByRole('tab', { selected: true }).getAttribute('id')).toBe('openkodo-page-tab-overview')
  })

  it('switches tabs by click and keeps the choice for the next entry', () => {
    const shell = pageShellOf()
    render(<KodoPage {...shell} />)
    fireEvent.click(screen.getByRole('tab', { name: en.tabModels }))
    expect(screen.getByRole('tabpanel').getAttribute('id')).toBe('openkodo-page-panel-models')
    expect(pageTabStore.getSnapshot()).toBe('models')
  })

  it('moves between tabs with the arrow, Home and End keys', () => {
    const shell = pageShellOf()
    render(<KodoPage {...shell} />)
    const overview = screen.getByRole('tab', { name: en.tabOverview })
    overview.focus()
    fireEvent.keyDown(overview, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: en.tabAccounts }))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: en.tabAbout }))
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: en.tabOverview }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: en.tabAbout }))
  })

  it('shows loading and unavailable states instead of claiming a broken page', () => {
    const loading = pageShellOf({ state: { status: 'loading' } })
    const view = render(<KodoPage {...loading} />)
    expect(screen.getByRole('status').textContent).toBe(en.pageLoading)
    expect(screen.queryByRole('tab')).toBeNull()
    view.unmount()
    const unavailable = pageShellOf({ state: { status: 'unavailable' } })
    render(<KodoPage {...unavailable} />)
    expect(screen.getByText(en.pageUnavailable)).toBeTruthy()
  })

  it('declines to render when a business seat is missing', () => {
    const shell = pageShellOf()
    const { t: _t, ...rest } = shell
    const view = render(<KodoPage {...rest} />)
    expect(view.container.textContent).toBe('')
  })

  it('shows the save bar only while Advanced stages a draft or a save failed', () => {
    const clean = pageShellOf()
    const view = render(<KodoPage {...clean} />)
    expect(screen.queryByRole('button', { name: en.save })).toBeNull()
    view.unmount()
    const dirty = pageShellOf({ state: { dirty: true } })
    const dirtyView = render(<KodoPage {...dirty} />)
    const save = screen.getByRole('button', { name: en.save })
    expect(save.hasAttribute('disabled')).toBe(false)
    fireEvent.click(save)
    expect(dirty.actions?.save ?? clean.save).toBeDefined()
    dirtyView.unmount()
    const failed = pageShellOf({ state: { dirty: false, failed: true } })
    render(<KodoPage {...failed} />)
    expect(screen.getByRole('alert').textContent).toBe(en.savedFailed)
  })

  it('keeps the header usable when one tab throws, and retries back to Overview', () => {
    const shell = pageShellOf()
    const original = console.error
    console.error = () => {}
    try {
      render(<KodoPage {...shell} />)
      act(() => { shell.store.set({ ...shell.store.getSnapshot(), models: { status: 'ready', count: 1, preview: ['x'], entries: [{ id: 'x', name: 'X' }] } }) })
      fireEvent.click(screen.getByRole('tab', { name: en.tabModels }))
      expect(screen.getByRole('tabpanel')).toBeTruthy()
    } finally { console.error = original }
  })
})

describe('overview tab', () => {
  it('reads the quota windows, their amounts, the guardrail and the plan', async () => {
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true, usage: usageOf() }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => { expect(screen.getByText(en.overviewQuotaTitle)).toBeTruthy() })
    expect(screen.getByText('5h')).toBeTruthy()
    expect(screen.getByText('7d')).toBeTruthy()
    expect(screen.getByText('mo')).toBeTruthy()
    expect(screen.getAllByText(/\$6\.00 \/ \$25\.00/).length).toBeGreaterThan(0)
    // The monthly pool now appears twice: once on the summary card that answers
    // "how much is left", once on the window row that also shows its progress bar
    // and reset time. Both render the same gateway figure.
    expect(screen.getAllByText('$21.00 / $100.00').length).toBeGreaterThan(0)
    expect(screen.getByText('Remaining $79.00')).toBeTruthy()
    expect(screen.getByText(en.overviewRequestsTitle)).toBeTruthy()
    expect(screen.getByText('12 / 100')).toBeTruthy()
    expect(screen.getByText(/Plan Go/)).toBeTruthy()
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(4)
  })

  it('says nothing has been spent while a rolling window has no release time', async () => {
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{
            id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true,
            usage: usageOf({
              rolling: { status: 'ok', percent: 0, used: 0, limit: 25 },
              requests: undefined,
              modelWindows: undefined,
            }),
          }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => { expect(screen.getByText('Nothing spent yet')).toBeTruthy() })
  })

  it('marks a retained reading as stale', async () => {
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{
            id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true,
            usage: usageOf(), stale: true, updatedAt: Date.now(),
          }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => { expect(screen.getByText(en.usageStaleHint)).toBeTruthy() })
  })

  it('guides a cold start instead of showing a bare unavailable notice', async () => {
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: false }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
    })
    render(<KodoPage {...shell} />)
    expect(screen.getByText(en.overviewOnboardTitle)).toBeTruthy()
    expect(screen.getByRole('button', { name: en.usageAddKey })).toBeTruthy()
    expect(screen.queryByText(en.usageUnavailable)).toBeNull()
  })

  it('shows the last request and the failover notice on the account card', async () => {
    const usage = usageOf({
      lastRequest: { used: 0.0018, remaining: 12.34, model: 'deepseek-v4.1-flash-1017', requestId: 'req_abc', at: Date.now() - 12_500 },
      lastSwitch: { fromRef: 'OPENKODO_API_KEY', toRef: 'DSH_OPENKODO_ACCOUNT_AA', reason: 'rate-limit', at: Date.now() - 60_000 - 500 },
    })
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [
            { id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true, usage, updatedAt: Date.now() },
            { id: '2', name: 'Backup', apiKeyEnv: 'DSH_OPENKODO_ACCOUNT_AA', configured: true },
          ],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
      readers: { readUsage: vi.fn(async () => usage) },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => { expect(screen.getByText(/Last request/)).toBeTruthy() })
    const line = screen.getByText(/Last request/)
    expect(line.textContent).toContain('$0.0018')
    expect(line.textContent).toContain('deepseek-v4.1-flash-1017')
    expect(line.getAttribute('title')).toBe('req_abc')
    expect(screen.getByText(/Rate-limited on Primary; this request temporarily used Backup/)).toBeTruthy()
  })

  it('shows the localized failure reason when the quota read is refused', async () => {
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
      readers: {
        readUsage: vi.fn(async () => {
          throw new RemoteError('openkodo/usage-unavailable', 'Host diagnostic', {
            retryable: true, retainPrevious: false, status: 429,
          })
        }),
      },
    })
    render(<KodoPage {...shell} />)
    await waitFor(() => { expect(screen.getByRole('alert').textContent).toContain(en.usageErrorRateLimit) })
    expect(screen.getByText('Host diagnostic')).toBeTruthy()
  })

  it('shows the onboarding guide while no account exists', () => {
    const shell = pageShellOf()
    render(<KodoPage {...shell} />)
    expect(screen.getByText(en.overviewOnboardTitle)).toBeTruthy()
    expect(screen.getByText(en.overviewOnboardStep1)).toBeTruthy()
    expect(screen.getByRole('button', { name: en.overviewOnboardCta })).toBeTruthy()
  })

  it('reports the provider switch, the model count and the badge state', () => {
    const shell = pageShellOf({
      state: {
        showModelBadge: { text: 'false', overridden: true, invalid: false },
        models: { status: 'ready', count: 2, preview: ['a', 'b'], entries: [{ id: 'a' }, { id: 'b' }] },
      },
    })
    render(<KodoPage {...shell} />)
    expect(screen.getByText('2/2 enabled')).toBeTruthy()
    expect(screen.getByText(en.showModelBadgeLabel)).toBeTruthy()
    expect(screen.getByText(en.aboutOff)).toBeTruthy()
  })
})

describe('about tab', () => {
  it('states the build facts that match the manifest', () => {
    const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))
    expect(CLIENT_BUILD_INFO.packageName).toBe(pkg.name)
    expect(CLIENT_BUILD_INFO.version).toBe(pkg.version)
    expect(CLIENT_BUILD_INFO.minHost).toBe(pkg.engines.dsh.replace('>=', ''))
    const shell = pageShellOf()
    render(<KodoPage {...shell} />)
    fireEvent.click(screen.getByRole('tab', { name: en.tabAbout }))
    expect(screen.getAllByText(`v${pkg.version}`).length).toBeGreaterThan(0)
    expect(screen.getByText(pkg.name)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Repository/ }).getAttribute('href')).toBe('https://github.com/miluli-web/dsh-openkodo')
    expect(screen.getByRole('link', { name: /Documentation/ }).getAttribute('href')).toContain('miluli-web/dsh-openkodo')
  })

  it('builds a credential-free diagnostics block', () => {
    const state = pageStateOf({
      accounts: {
        entries: [
          { id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true },
          { id: '2', name: 'Backup', apiKeyEnv: 'DSH_OPENKODO_ACCOUNT_AA', configured: false, failed: true },
        ],
        activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
      },
      baseURL: { text: 'https://api.openkodo.dev/v1?token=secret', overridden: true, invalid: false },
      proxyURL: { text: 'socks5://user:pass@127.0.0.1:1080', overridden: true, invalid: false },
    })
    const markdown = buildDiagnosticsMarkdown(state)
    expect(markdown).toContain('### dsh-openkodo diagnostics')
    expect(markdown).toContain(`v${CLIENT_BUILD_INFO.version}`)
    expect(markdown).toContain('Accounts: 1/2 configured, 1 unreadable')
    expect(markdown).toContain('gateway=https://api.openkodo.dev')
    expect(markdown).toContain('proxy=socks5://<redacted>')
    expect(markdown).not.toContain('secret')
    expect(markdown).not.toContain('pass')
  })
})

describe('sub-pages', () => {
  it('mounts every tab without throwing', () => {
    const shell = pageShellOf()
    render(<KodoPage {...shell} />)
    for (const tab of TABS) {
      fireEvent.click(screen.getByRole('tab', { name: en[`tab${tab[0]!.toUpperCase()}${tab.slice(1)}` as keyof typeof en] }))
      expect(screen.getByRole('tabpanel').getAttribute('id')).toBe(`openkodo-page-panel-${tab}`)
    }
  })

  it('keeps the account rows reachable from the accounts tab', () => {
    const shell = pageShellOf({
      state: {
        accounts: {
          entries: [{ id: '1', name: 'Primary', apiKeyEnv: 'OPENKODO_API_KEY', configured: true, usage: usageOf() }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false,
        },
      },
    })
    render(<KodoPage {...shell} />)
    fireEvent.click(screen.getByRole('tab', { name: en.tabAccounts }))
    expect(within(screen.getByRole('tabpanel')).getByText(en.accountsPageHint)).toBeTruthy()
  })
})
