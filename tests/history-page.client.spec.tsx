// @vitest-environment jsdom
/**
 * History tab: the window switch, the totals and chart, the ranked lists and the
 * clear gesture, plus the states that must not draw an empty chart.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HistoryPage } from '../src/client/pages/HistoryPage.tsx'
import { en } from '../src/client/presentation.ts'
import type { UsageHistory } from '../src/contracts.ts'
import { pagePropsOf, translate } from './support/pages.tsx'

afterEach(() => { cleanup() })
beforeEach(() => { vi.clearAllMocks() })

/** An aggregate with three days, two models and one account. */
function historyOf(overrides: Partial<UsageHistory> = {}): UsageHistory {
  return {
    since: Date.UTC(2026, 11, 3),
    requests: 5,
    used: 3.5,
    days: [
      { day: '2026-12-03', used: 1, requests: 2 },
      { day: '2026-12-04', used: 0, requests: 0 },
      { day: '2026-12-05', used: 2.5, requests: 3 },
    ],
    models: [
      { model: 'deepseek-v4.1-flash', used: 2.5, requests: 3 },
      { model: 'glm-5.3', used: 1, requests: 2 },
    ],
    accounts: [{ ref: 'OPENKODO_API_KEY', used: 3.5, requests: 5 }],
    retained: 5,
    recording: true,
    ...overrides,
  }
}

function renderPage(overrides: Parameters<typeof pagePropsOf>[0] = {}, history = historyOf()) {
  const readHistory = overrides.readers?.readHistory ?? vi.fn(async () => history)
  const clearHistory = overrides.readers?.clearHistory ?? vi.fn(async () => ({ dropped: 5 }))
  const view = pagePropsOf({ ...overrides, readers: { ...overrides.readers, readHistory, clearHistory } })
  const result = render(<HistoryPage {...view} />)
  return { ...result, readHistory, clearHistory, view }
}

describe('history page', () => {
  it('renders totals, the daily chart, the window axis and both lists', async () => {
    const { readHistory } = renderPage()
    await waitFor(() => { expect(screen.getByText(en.historyTitle)).toBeTruthy() })
    expect(readHistory).toHaveBeenCalledWith(expect.objectContaining({ days: 7 }))
    // The title also renders while the first read is in flight, so wait for the
    // aggregate itself. Intl spells the currency per ICU build (`$3.50` vs
    // `US$3.50`), so match the amount and leave the symbol to the locale.
    await waitFor(() => { expect(screen.getAllByText(/3\.50/).length).toBeGreaterThan(0) })
    expect(screen.getByText('5')).toBeTruthy()
    // Average per request: 3.50 / 5.
    expect(screen.getByText(/0\.70/)).toBeTruthy()
    expect(screen.getByRole('img', { name: en.historyChartLabel })).toBeTruthy()
    expect(screen.getByText('12-03')).toBeTruthy()
    expect(screen.getByText('12-05')).toBeTruthy()
    expect(screen.getByText('deepseek-v4.1-flash')).toBeTruthy()
    expect(screen.getByText(en.historyEntries.replace('{count}', '5'))).toBeTruthy()
  })

  it('re-reads when the window changes and presses the chosen control', async () => {
    const { readHistory } = renderPage()
    await waitFor(() => { expect(readHistory).toHaveBeenCalledTimes(1) })
    const thirty = screen.getByRole('button', { name: en.historyWindow30 })
    fireEvent.click(thirty)
    expect(thirty.getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => { expect(readHistory).toHaveBeenLastCalledWith(expect.objectContaining({ days: 30 })) })
  })

  it('sends the reader’s timezone offset so days match their calendar', async () => {
    const { readHistory } = renderPage()
    await waitFor(() => { expect(readHistory).toHaveBeenCalled() })
    const query = readHistory.mock.calls[0]![0] as { tzOffsetMinutes: number }
    expect(query.tzOffsetMinutes).toBe(-new Date().getTimezoneOffset())
  })

  it('explains an empty history instead of drawing an empty chart', async () => {
    renderPage({}, historyOf({ requests: 0, used: 0, days: [], models: [], accounts: [], retained: 0, since: 0 }))
    await waitFor(() => { expect(screen.getByText(en.historyEmpty)).toBeTruthy() })
    expect(screen.queryByRole('img', { name: en.historyChartLabel })).toBeNull()
  })

  it('says history is off when the profile disabled it', () => {
    const view = pagePropsOf({ state: { usageHistory: { text: 'false', overridden: true, invalid: false } } })
    render(<HistoryPage {...view} />)
    expect(screen.getByText(en.historyDisabled)).toBeTruthy()
  })

  it('treats a zero-day retention as off', () => {
    const view = pagePropsOf({ state: { usageHistoryDays: { text: '0', overridden: true, invalid: false } } })
    render(<HistoryPage {...view} />)
    expect(screen.getByText(en.historyDisabled)).toBeTruthy()
  })

  it('says the history is not served when the remote is absent', () => {
    const view = pagePropsOf({ readers: null })
    render(<HistoryPage {...view} />)
    expect(screen.getByText(en.historyUnavailable)).toBeTruthy()
  })

  it('offers a retry after a failed read', async () => {
    const readHistory = vi.fn(async () => { throw new Error('boom') })
    renderPage({ readers: { readHistory } })
    await waitFor(() => { expect(screen.getByRole('alert').textContent).toBe(en.historyFailed) })
    fireEvent.click(screen.getByRole('button', { name: en.historyRetry }))
    await waitFor(() => { expect(readHistory).toHaveBeenCalledTimes(2) })
  })

  it('clears the history and reloads', async () => {
    const { clearHistory, readHistory } = renderPage()
    await waitFor(() => { expect(readHistory).toHaveBeenCalledTimes(1) })
    fireEvent.click(screen.getByRole('button', { name: en.historyClear }))
    await waitFor(() => { expect(clearHistory).toHaveBeenCalledTimes(1) })
    expect(await screen.findByText(en.historyCleared.replace('{count}', '5'))).toBeTruthy()
    await waitFor(() => { expect(readHistory).toHaveBeenCalledTimes(2) })
  })

  it('reports a failed clear without losing the chart', async () => {
    const clearHistory = vi.fn(async () => { throw new Error('nope') })
    renderPage({ readers: { clearHistory } })
    await waitFor(() => { expect(screen.getByText(en.historyTitle)).toBeTruthy() })
    fireEvent.click(screen.getByRole('button', { name: en.historyClear }))
    await waitFor(() => { expect(screen.getByText(en.historyClearFailed)).toBeTruthy() })
    expect(screen.getByRole('img', { name: en.historyChartLabel })).toBeTruthy()
  })

  it('saves the aggregate the page already holds as CSV or JSON', async () => {
    // jsdom has no Blob URL support; capture the download instead.
    const createObjectURL = vi.fn(() => 'blob:export')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })
    const clicks: { download: string; href: string }[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push({ download: this.download, href: this.href })
    })
    try {
      renderPage()
      await waitFor(() => { expect(screen.getAllByText(/3\.50/).length).toBeGreaterThan(0) })
      fireEvent.click(screen.getByRole('button', { name: en.historyExportCsv }))
      expect(clicks).toHaveLength(1)
      expect(clicks[0]!.download).toMatch(/^dsh-openkodo-usage-\d{4}-\d{2}-\d{2}\.csv$/)
      expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
      // The format is echoed back so the reader knows a file appeared.
      expect(await screen.findByText(en.historyExported.replace('{format}', 'CSV'))).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: en.historyExportJson }))
      expect(clicks).toHaveLength(2)
      expect(clicks[1]!.download).toMatch(/\.json$/)
    } finally {
      click.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('offers no export before anything is recorded', async () => {
    renderPage({}, historyOf({ requests: 0, used: 0, days: [], models: [], accounts: [], retained: 0, since: 0 }))
    await waitFor(() => { expect(screen.getByText(en.historyEmpty)).toBeTruthy() })
    expect((screen.getByRole('button', { name: en.historyExportCsv }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('names an account by its display name and falls back to the reference', async () => {
    const view = pagePropsOf({
      state: {
        accounts: {
          entries: [{ id: 'a', name: 'Main', apiKeyEnv: 'OPENKODO_API_KEY' }],
          activeRef: 'OPENKODO_API_KEY', autoSwitch: false, busy: false, blocked: false, refreshing: false,
        },
      },
    }, )
    const history = historyOf({ accounts: [{ ref: 'OPENKODO_API_KEY', used: 2, requests: 2 }, { ref: 'DSH_OPENKODO_ACCOUNT_GONE', used: 1, requests: 1 }] })
    const readHistory = vi.fn(async () => history)
    const props = { ...pagePropsOf({ state: view.state, readers: { readHistory } }) }
    render(<HistoryPage {...props} />)
    await waitFor(() => { expect(screen.getByText('Main')).toBeTruthy() })
    expect(screen.getByText('DSH_OPENKODO_ACCOUNT_GONE')).toBeTruthy()
  })

  it('uses the Chinese copy when the translator resolves it', () => {
    const view = pagePropsOf()
    const zhStrings = { ...en, historyTitle: '用量历史' }
    render(<HistoryPage {...view} actions={{ ...view.actions, t: (key, params) => translate(zhStrings, key, params) }} />)
    expect(screen.getByText('用量历史')).toBeTruthy()
  })
})
