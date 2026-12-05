/**
 * History sub-page of the OpenKodo console.
 *
 * The gateway knows what is left in a window; only the plugin knows where the
 * spend went. This page renders the local aggregate: a daily bar chart, four
 * totals and two ranked lists. Everything it shows comes from the plugin's own
 * file, so the page still works while the gateway is unreachable.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../primitives.ts'
import { formatCredits, formatDateTime } from '../presentation.ts'
import type { HistoryClearResult, UsageHistory, UsageHistoryQuery } from '../../contracts.ts'
import type { PageViewProps } from './types.ts'
import { historyFileName, historyToCsv, historyToJson, type ExportFormat } from './export.ts'
import css from './HistoryPage.module.css'

/** Windows the page offers, in days. */
const WINDOWS = [7, 14, 30, 90] as const

type HistoryWindow = typeof WINDOWS[number]

/** The window label's copy key. */
const WINDOW_COPY: Readonly<Record<HistoryWindow, 'historyWindow7' | 'historyWindow14' | 'historyWindow30' | 'historyWindow90'>> = {
  7: 'historyWindow7', 14: 'historyWindow14', 30: 'historyWindow30', 90: 'historyWindow90',
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; history: UsageHistory }
  | { status: 'failed' }

/**
 * Minutes to add to UTC to reach the reader's local time.
 *
 * `Date#getTimezoneOffset` returns the opposite sign, and reading it inside the
 * effect keeps the day buckets aligned with the calendar the reader sees.
 * @returns the offset in minutes.
 */
function localOffsetMinutes(): number {
  return -new Date().getTimezoneOffset()
}

/** `MM-DD` for an axis label, parsed from the bucket key rather than re-localised. */
function axisLabel(day: string): string {
  const [, month, date] = day.split('-')
  return `${month}-${date}`
}

/** Whether a bucket is today in the reader's timezone. */
function isToday(day: string): boolean {
  const now = new Date()
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return day === key
}

/** History tab: window switch, totals, chart and the two ranked lists. */
export function HistoryPage({ state, actions, locale }: PageViewProps) {
  const t = actions.t
  const readHistory = actions.readers?.readHistory
  const clearHistory = actions.readers?.clearHistory
  const enabled = state.usageHistory?.text !== 'false' && Number(state.usageHistoryDays?.text ?? 30) > 0
  const [days, setDays] = useState<HistoryWindow>(7)
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [clearing, setClearing] = useState(false)
  const [notice, setNotice] = useState<string | undefined>(undefined)
  const [failure, setFailure] = useState<string | undefined>(undefined)
  const [exported, setExported] = useState<ExportFormat | undefined>(undefined)
  const [exportFailure, setExportFailure] = useState<string | undefined>(undefined)
  // One read per window change, and a late answer must not overwrite a newer one.
  const sequence = useRef(0)
  const reload = useCallback((window: HistoryWindow): void => {
    if (readHistory === undefined || !enabled) return
    const ticket = ++sequence.current
    setLoad(previous => previous.status === 'ready' ? previous : { status: 'loading' })
    void readHistory({ days: window, tzOffsetMinutes: localOffsetMinutes() } satisfies UsageHistoryQuery)
      .then(history => { if (sequence.current === ticket) setLoad({ status: 'ready', history }) },
        () => { if (sequence.current === ticket) setLoad({ status: 'failed' }) })
  }, [enabled, readHistory])
  useEffect(() => { reload(days) }, [days, reload])
  const onClear = useCallback((): void => {
    if (clearHistory === undefined || clearing) return
    setFailure(undefined)
    setNotice(undefined)
    setClearing(true)
    void clearHistory().then(
      (result: HistoryClearResult) => {
        setClearing(false)
        setNotice(t('historyCleared', { count: result.dropped }))
        reload(days)
      },
      () => { setClearing(false); setFailure(t('historyClearFailed')) },
    )
  }, [clearHistory, clearing, days, reload, t])

  const summary = useMemo(() => {
    if (load.status !== 'ready') return undefined
    const history = load.history
    const peak = Math.max(0, ...history.days.map(day => day.used))
    const busiest = [...history.days].reduce<UsageHistory['days'][number] | undefined>(
      (best, day) => best === undefined || day.used > best.used ? day : best, undefined)
    return {
      history, peak, busiest,
      average: history.requests === 0 ? 0 : history.used / history.requests,
      modelPeak: Math.max(0, ...history.models.map(row => row.used)),
      accountPeak: Math.max(0, ...history.accounts.map(row => row.used)),
    }
  }, [load])

  /**
   * Save the aggregate the page already holds.
   *
   * The browser writes the file through a Blob URL, so the export costs one
   * render and no extra RPC: the history stays on this machine.
   * @param format - the file format to write.
   */
  const onExport = useCallback((format: ExportFormat): void => {
    if (summary === undefined) return
    const now = Date.now()
    const text = format === 'csv'
      ? historyToCsv(summary.history, amount => formatCredits(amount, locale))
      : historyToJson(summary.history, days, now)
    setExportFailure(undefined)
    setExported(format)
    try {
      const blob = new Blob([text], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = historyFileName(format, now)
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      // A revoked URL raced the download in some browsers; one frame is enough.
      setTimeout(() => { URL.revokeObjectURL(url) }, 1_000)
    } catch {
      setExported(undefined)
      setExportFailure(t('historyExportFailed'))
    }
  }, [days, locale, summary, t])


  // A deployment without the remote cannot chart anything; say so instead of
  // showing an empty chart that reads as "you spent nothing".
  if (readHistory === undefined) {
    return <div className={css.history}><section className={css.card}>
      <p className={css.state}>{t('historyUnavailable')}</p>
    </section></div>
  }
  if (!enabled) {
    return <div className={css.history}><section className={css.card}>
      <p className={css.state}>{t('historyDisabled')}</p>
    </section></div>
  }

  return <div className={css.history}>
    <section className={css.card}>
      <div className={css.cardHead}>
        <div>
          <h2 className={css.cardTitle}>{t('historyTitle')}</h2>
          <p className={css.cardSub}>{t('historySub')}</p>
        </div>
        <div className={css.headActions}>
          <div className={css.segment} role="group" aria-label={t('historyWindow')}>
            {WINDOWS.map(window => <button key={window} type="button" className={css.segmentButton}
              aria-pressed={days === window} onClick={() => { setDays(window) }}>
              {t(WINDOW_COPY[window])}
            </button>)}
          </div>
          {/* Export writes the aggregate the page already holds, so it costs no
              extra request and never leaves this machine. */}
          <div className={css.segment} role="group" aria-label={t('historyExport')}>
            <button type="button" className={css.segmentButton}
              disabled={summary === undefined || summary.history.requests === 0}
              onClick={() => { onExport('csv') }}>{t('historyExportCsv')}</button>
            <button type="button" className={css.segmentButton}
              disabled={summary === undefined || summary.history.requests === 0}
              onClick={() => { onExport('json') }}>{t('historyExportJson')}</button>
          </div>
        </div>
      </div>
      {exported ? <p className={css.cleared} role="status">
        {t('historyExported', { format: exported.toUpperCase() })}
      </p> : null}
      {exportFailure ? <p className={css.failed} role="alert">{exportFailure}</p> : null}
      {load.status === 'failed' ? <>
        <p className={css.failed} role="alert">{t('historyFailed')}</p>
        <div className={css.actions}>
          <Button variant="outline" size="sm" onClick={() => { reload(days) }}>{t('historyRetry')}</Button>
        </div>
      </> : load.status === 'loading' || summary === undefined ? <p className={css.state} role="status">…</p>
        : summary.history.requests === 0 ? <p className={css.state}>{t('historyEmpty')}</p>
          : <>
            {/* Streamed answers never carry the credit trailers the gateway
                advertises, so their cost is derived from token usage. Saying so
                keeps an estimate from reading as the gateway's own accounting. */}
            {summary.history.estimated > 0 ? <p className={css.note} role="note">
              {t('historyEstimatedNote', {
                count: summary.history.estimated,
                total: summary.history.requests,
              })}
            </p> : null}
            <div className={css.stats}>
              <div className={css.stat}>
                <span className={css.statLabel}>{t('historyTotal')}</span>
                <span className={css.statValue}>{formatCredits(summary.history.used, locale)}</span>
              </div>
              <div className={css.stat}>
                <span className={css.statLabel}>{t('historyRequests')}</span>
                <span className={css.statValue}>{summary.history.requests}</span>
              </div>
              <div className={css.stat}>
                <span className={css.statLabel}>{t('historyAverage')}</span>
                <span className={css.statValue}>{formatCredits(summary.average, locale)}</span>
              </div>
              <div className={css.stat}>
                <span className={css.statLabel}>{t('historyBusiest')}</span>
                <span className={css.statValue}>{formatCredits(summary.busiest?.used ?? 0, locale)}</span>
                <span className={css.statNote}>{summary.busiest === undefined ? ''
                  : formatDateTime(summary.busiest.day, locale, { month: 'short', day: 'numeric' })}</span>
              </div>
            </div>
            <h3 className={css.cardTitle} style={{ marginTop: 16 }}>{t('historyChartLabel')}</h3>
            <div className={css.chart} role="img" aria-label={t('historyChartLabel')}>
              {summary.history.days.map(day => <div key={day.day} className={css.column}
                title={`${day.day} · ${formatCredits(day.used, locale)} · ${t('historyModelRequests', { count: day.requests })}`}>
                <span className={css.bar} data-peak={summary.peak > 0 && day.used === summary.peak ? 'true' : undefined}
                  style={{ height: summary.peak <= 0 ? '2px' : `${Math.max(2, Math.round((day.used / summary.peak) * 100))}%` }} />
              </div>)}
            </div>
            <div className={css.axis} aria-hidden="true">
              {summary.history.days.map(day => <span key={day.day} className={css.axisCell}
                data-today={isToday(day.day) ? '' : undefined}>{axisLabel(day.day)}</span>)}
            </div>
            <p className={css.note}>{t('historyEntries', { count: summary.history.retained })}</p>
          </>}
    </section>
    {summary !== undefined && summary.history.requests > 0 ? <div className={css.grid2}>
      <section className={css.card}>
        <div className={css.cardHead}><h2 className={css.cardTitle}>{t('historyByModel')}</h2></div>
        <div className={css.ranked}>
          {summary.history.models.map(row => <div key={row.model || '\u0000'} className={css.rank}>
            <span className={css.rankName} title={row.model || t('historyNoModel')}>
              {row.model || t('historyNoModel')}
            </span>
            <span className={css.rankUsed}>{formatCredits(row.used, locale)}</span>
            <span className={css.rankRequests}>{t('historyModelRequests', { count: row.requests })}</span>
            <span className={css.rankMeter}><span className={css.rankFill}
              style={{ width: `${summary.modelPeak <= 0 ? 0 : Math.round((row.used / summary.modelPeak) * 100)}%` }} /></span>
          </div>)}
        </div>
      </section>
      <section className={css.card}>
        <div className={css.cardHead}><h2 className={css.cardTitle}>{t('historyByAccount')}</h2></div>
        <div className={css.ranked}>
          {summary.history.accounts.map(row => <div key={row.ref} className={css.rank}>
            <span className={css.rankName} title={row.ref}>{accountName(state, row.ref)}</span>
            <span className={css.rankUsed}>{formatCredits(row.used, locale)}</span>
            <span className={css.rankRequests}>{t('historyModelRequests', { count: row.requests })}</span>
            <span className={css.rankMeter}><span className={css.rankFill}
              style={{ width: `${summary.accountPeak <= 0 ? 0 : Math.round((row.used / summary.accountPeak) * 100)}%` }} /></span>
          </div>)}
        </div>
      </section>
    </div> : null}
    <section className={css.card}>
      <div className={css.cardHead}>
        <div>
          <h2 className={css.cardTitle}>{t('historyClear')}</h2>
          <p className={css.cardSub}>{t('historyClearHint')}</p>
        </div>
        <div className={css.actions}>
          <Button variant="outline" size="sm" disabled={clearing || clearHistory === undefined}
            onClick={onClear}>{clearing ? t('saving') : t('historyClear')}</Button>
        </div>
      </div>
      {notice ? <p className={css.cleared} role="status">{notice}</p> : null}
      {failure ? <p className={css.failed} role="alert">{failure}</p> : null}
    </section>
  </div>
}

/**
 * The display name of one account reference.
 * @param state - the settings snapshot, which carries the account list.
 * @param ref - the credential reference the history recorded.
 * @returns the account's name, or the reference itself for a removed account.
 */
function accountName(state: PageViewProps['state'], ref: string): string {
  const account = state.accounts.entries.find(entry => entry.apiKeyEnv === ref)
  return account?.name || ref
}
