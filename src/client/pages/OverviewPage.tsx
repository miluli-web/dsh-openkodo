/** Overview tab: current account with inline switcher, quota windows, guardrail and cold-start guide. */
import css from './OverviewPage.module.css'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Switch, Tag } from '../primitives.ts'
import { isModelEnabled, type KodoUsage, type KodoRequestTiming } from '../../contracts.ts'
import {
  displayPercent,
  failoverNoticeText,
  formatCredits,
  formatDateTime,
  lastRequestText,
  monthlyLines,
  spendAmount,
  truncateDiagnostic,
  usageFailureCopy,
  type en,
} from '../presentation.ts'
import { classifyUsageFailure, type UsageFailure } from '../usage-failure.ts'
import { summariseUsage } from '../usage-summary.ts'
import type { PageTranslate, PageViewProps } from './types.ts'

/** The three quota windows, in the order the gateway reports them. */
const WINDOWS = ['rolling', 'weekly', 'monthly'] as const

/** Copy key of each window's label. */
const WINDOW_COPY = {
  rolling: 'usage_rolling', weekly: 'usage_weekly', monthly: 'usage_monthly',
} as const satisfies Record<typeof WINDOWS[number], keyof typeof en>

const REQUEST_STATE_COPY = {
  running: 'requestTimingRunning', stop: 'requestTimingStopped', 'tool-calls': 'requestTimingToolCalls',
  'max-tokens': 'requestTimingMaxTokens', error: 'requestTimingError', aborted: 'requestTimingAborted',
  closed: 'requestTimingClosed',
} as const satisfies Record<KodoRequestTiming['state'], keyof typeof en>

/** The bar reading: amber from 80%, red once the window is spent. */
function quotaLevel(window: KodoUsage['rolling']): 'ok' | 'high' | 'limited' {
  if (window.status === 'rate-limited' || window.percent >= 100) return 'limited'
  return window.percent >= 80 ? 'high' : 'ok'
}

/**
 * A rolling window's release as a countdown; a window with no spend has no
 * release time at all and says so.
 * @param resetsAt - ISO timestamp the gateway reported, or undefined.
 * @param t - page translator.
 * @returns the countdown text.
 */
function releaseText(resetsAt: string | undefined, t: PageTranslate): string {
  if (resetsAt === undefined) return t('usageNothingSpent')
  const remaining = Date.parse(resetsAt) - Date.now()
  if (!Number.isFinite(remaining)) return t('usageFreeUnknown')
  if (remaining <= 0) return t('usageFreeDue')
  const minutes = Math.max(1, Math.round(remaining / 60_000))
  if (minutes < 60) return t('usageFreeMinutes', { minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('usageFreeHours', { hours })
  return t('usageFreeDays', { days: Math.round(hours / 24) })
}

/**
 * Render the Overview tab.
 * @param props - the snapshot, the business face, the locale and the tab switcher.
 * @returns the account card with its quota windows, the request guardrail and the
 *   provider/workspace stack.
 */
export function OverviewPage({ state, actions, locale, go }: PageViewProps): ReactNode {
  const t = actions.t
  const readUsage = actions.readers?.readUsage
  const accountRef = state.accounts.activeRef
  const usageReady = readUsage !== undefined
  const [quota, setQuota] = useState<{ value: KodoUsage; updatedAt: number } | null>(null)
  const [quotaFailure, setQuotaFailure] = useState<UsageFailure | null>(null)
  const [quotaRevision, setQuotaRevision] = useState(0)
  // The injected face is rebuilt on some host events (a locale change, for one),
  // so the readers travel through a ref and only the identity of the data being
  // read may restart these requests.
  const readers = useRef({ readUsage })
  readers.current = { readUsage }
  useEffect(() => {
    if (quotaRevision === 0) setQuota(null)
    setQuotaFailure(null)
    const read = readers.current.readUsage
    if (read === undefined) return
    let stopped = false
    void (quotaRevision > 0 ? read(true) : read()).then(
      next => { if (!stopped) setQuota({ value: next, updatedAt: Date.now() }) },
      (error: unknown) => { if (!stopped) setQuotaFailure(classifyUsageFailure(error)) },
    )
    return () => { stopped = true }
  }, [accountRef, usageReady, quotaRevision])
  const loadAccounts = useRef(actions.loadAccounts)
  loadAccounts.current = actions.loadAccounts
  // The overview is the landing tab, so it seeds the account rows the other tabs
  // reuse instead of leaving them empty until the accounts tab is opened.
  useEffect(() => { loadAccounts.current() }, [])
  const accounts = state.accounts.entries
  const active = accounts.find(entry => entry.apiKeyEnv === accountRef)
  const currentName = active === undefined ? '' : (active.name || t('accountDefault'))
  // A set whose active account has no usable credential is a cold start: the
  // page guides the reader to add a key instead of showing a bare notice.
  const coldStart = active === undefined || active.configured === false
  const readyCount = accounts.filter(entry => entry.configured === true).length
  const unreadable = accounts.filter(entry => entry.failed === true).length
  const availability = unreadable > 0
    ? t('accountsAvailabilityFailed', { ready: readyCount, total: accounts.length, failed: unreadable })
    : t('accountsAvailability', { ready: readyCount, total: accounts.length })
  const fallbackOrder = accounts.length === 0
    ? t('accountsSummaryEmpty')
    : accounts.map(entry => entry.name || t('accountDefault')).join(' → ')
  const switchDisabled = state.accounts.busy || state.accounts.blocked || !state.writable
  // Prefer whichever reading (the refreshed account row or the direct active-quota
  // read) is newer, so clicking "Refresh quota" always updates the bars as well as
  // the timestamp.
  const activeUpdatedAt = active?.updatedAt ?? 0
  const usage = active?.usage && (!quota || activeUpdatedAt >= quota.updatedAt)
    ? active.usage
    : quota?.value ?? active?.usage ?? null
  const usageUpdatedAt = Math.max(activeUpdatedAt, quota?.updatedAt ?? 0)
  const refreshQuota = (): void => {
    setQuotaRevision(value => value + 1)
    actions.loadAccounts()
  }
  const usageNote = readUsage === undefined || quotaFailure ? t('usageUnavailable') : t('overviewLoading')
  const retained = active?.stale === true
  const lastRequest = usage ? lastRequestText(usage, t, locale) : undefined
  const switchNotice = usage?.lastSwitch ? failoverNoticeText(usage.lastSwitch, accounts, t) : undefined
  const modelEntries = state.models.status === 'ready' ? state.models.entries : undefined
  const enabledModels = modelEntries ? modelEntries.filter(model => isModelEnabled(model, state.modelVisibility)).length : 0
  const guardrails = usage
    ? (usage.modelWindows?.length ? usage.modelWindows : usage.requests ? [usage.requests] : [])
    : []
  // The summary row: plan spend, balance, requests, tokens and the plan itself.
  // Each card is absent when the gateway did not report its input, so a real zero
  // never gets mixed up with "unknown".
  const requestTiming = quotaFailure?.requestTiming ?? quota?.value.requestTiming ?? usage?.requestTiming
  const lastFailure = quotaFailure?.lastFailure ?? quota?.value.lastFailure ?? usage?.lastFailure
  const summary = usage === null
    ? undefined
    : summariseUsage(usage, {
      money: amount => formatCredits(amount, locale),
      date: iso => formatDateTime(iso, locale, { year: 'numeric', month: 'long', day: 'numeric' }),
    })
  const summaryCards = [
    { key: 'plan', label: t('overviewSummaryPlan'), card: summary?.plan },
    { key: 'balance', label: t('overviewSummaryBalance'), card: summary?.balance },
    { key: 'requests', label: t('overviewSummaryRequests'), card: summary?.requests },
    { key: 'tokens', label: t('overviewSummaryTokens'), card: summary?.tokens },
    { key: 'subscription', label: t('overviewSummarySubscription'), card: summary?.subscription },
  ].filter(entry => entry.card !== undefined)
  return <div className={css.overview}>
    {summaryCards.length > 0 ? <div className={css.summaryRow}>
      {summaryCards.map(({ key, label, card }) => <div className={css.summaryCard} key={key} data-summary={key}>
        <span className={css.summaryLabel}>{label}</span>
        <strong className={css.summaryValue}>{card!.value}</strong>
        <span className={css.summaryCaption}>
          {key === 'requests' ? t('overviewSummaryCurrentPeriod') : card!.caption ?? ''}
        </span>
      </div>)}
    </div> : null}
    <div className={css.mainGrid}>
      <section className={css.card}>
        <div className={css.cardHead}>
          <h2 className={css.cardTitle}>{t('overviewCurrentAccount')}</h2>
          <div className={css.cardHeadActions}>
            {accounts.length > 1 ? <select className={css.accountSelect}
              aria-label={t('overviewSwitchAccount')}
              value={accountRef}
              disabled={switchDisabled}
              onChange={event => { void actions.selectAccount(event.target.value) }}>
              {accounts.map(entry => <option key={entry.id} value={entry.apiKeyEnv}>
                {entry.name || t('accountDefault')}
              </option>)}
            </select> : null}
            <Button variant="outline" size="sm" onClick={() => { go('accounts') }}>{t('overviewManageAccounts')}</Button>
          </div>
        </div>
        {active === undefined || coldStart ? <div className={css.onboard} data-overview-onboarding="">
          <h3 className={css.onboardTitle}>{t('overviewOnboardTitle')}</h3>
          <p className={css.onboardSub}>{t('overviewOnboardSub')}</p>
          <ol className={css.onboardSteps}>
            <li><span className={css.stepNum}>1</span><span>{t('overviewOnboardStep1')}</span></li>
            <li><span className={css.stepNum}>2</span><span>{t('overviewOnboardStep2')}</span></li>
            <li><span className={css.stepNum}>3</span><span>{t('overviewOnboardStep3')}</span></li>
          </ol>
          <div className={css.onboardActions}>
            <Button variant="primary" size="sm" onClick={() => { go('accounts') }}>{t('overviewOnboardCta')}</Button>
            {active !== undefined ? <Button variant="outline" size="sm" onClick={() => { go('accounts') }}>{t('usageAddKey')}</Button> : null}
          </div>
        </div> : <>
          <div className={css.accountHead}>
            <span className={css.avatar} aria-hidden="true">
              {(active.name || t('accountDefault')).trim().charAt(0).toUpperCase()}
            </span>
            <div className={css.accountIdentity}>
              <div className={css.accountNameRow}>
                <span className={css.accountName} title={currentName}>{currentName}</span>
                <Tag tone="info">{t('accountPreferredTag')}</Tag>
              </div>
              <span className={css.accountMeta}>
                {availability} · {t(active.configured === undefined ? 'usageLoading'
                  : active.configured ? 'keyConfigured' : 'keyMissing')}
                {usage?.plan ? ` · ${t('overviewPlanLabel')} ${usage.plan}` : ''}
              </span>
            </div>
          </div>
          {retained ? <p className={css.note} role="status">{t('usageStaleHint')}</p> : null}
          {usage === null ? <div className={css.note}>
            <p role={readUsage === undefined || quotaFailure ? undefined : 'status'}>{usageNote}</p>
            {quotaFailure ? <>
              <p className={css.failed} role="alert">{usageFailureCopy(quotaFailure, t)}</p>
              {quotaFailure.message ? <p className={css.diagnostic}>{truncateDiagnostic(quotaFailure.message)}</p> : null}
            </> : null}
          </div> : <>
            <h3 className={css.sectionTitle}>{t('overviewQuotaTitle')}</h3>
            <div className={css.quotas}>
              {WINDOWS.map(window => {
                const item = usage[window]
                const level = quotaLevel(item)
                const percent = Math.min(100, item.percent)
                // A wallet-only account has no pool, so the row must not read as
                // "0% of nothing".
                const walletOnly = window === 'monthly' && usage.monthly.limit === undefined
                const lines = window === 'monthly' ? monthlyLines(usage, t, locale) : { amount: spendAmount(item, t, locale) }
                return <div key={window} className={css.quota}>
                  <div className={css.quotaMeta}>
                    <span className={css.quotaName}>{t(WINDOW_COPY[window])}</span>
                    <span className={css.quotaReset}>{window === 'monthly'
                      ? (item.resetsAt === undefined ? '' : `${t('usageResetsLabel')} ${formatDateTime(item.resetsAt, locale, { month: 'numeric', day: 'numeric' })}`)
                      : releaseText(item.resetsAt, t)}</span>
                    {walletOnly ? null : <span className={css.quotaPct}>{displayPercent(item)}%</span>}
                  </div>
                  {walletOnly ? null : <div className={css.bar} data-level={level} role="progressbar"
                    aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
                    aria-label={t(WINDOW_COPY[window]) + ' ' + displayPercent(item) + '%'}>
                    <span className={css.barFill} style={{ width: percent + '%' }} />
                  </div>}
                  {lines.amount ? <span className={css.quotaAmount}>{lines.amount}</span> : null}
                  {lines.note ? <span className={css.quotaNote}>{lines.note}</span> : null}
                </div>
              })}
            </div>
            {guardrails.length > 0 ? <>
              <h3 className={css.sectionTitle}>{t('overviewRequestsTitle')}</h3>
              <div className={css.quotas} data-guardrail="">
                {guardrails.map((window, index) => {
                  const percent = Math.min(100, window.percent)
                  return <div key={window.model ?? `requests-${index}`} className={css.quota}>
                    <div className={css.quotaMeta}>
                      <span className={css.quotaName}>{window.model ? t('usageRequestsModel', { model: window.model }) : t('usageRequests')}</span>
                      <span className={css.quotaReset}>{releaseText(window.resetsAt, t)}</span>
                      <span className={css.quotaPct}>{t('usageRequestsCount', { used: window.used, limit: window.limit })}</span>
                    </div>
                    <div className={css.bar} data-level={window.percent >= 100 ? 'limited' : window.percent >= 80 ? 'high' : 'ok'}
                      role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
                      aria-label={t('usageRequests') + ' ' + window.percent + '%'}>
                      <span className={css.barFill} style={{ width: percent + '%' }} />
                    </div>
                  </div>
                })}
              </div>
            </> : null}
            {lastRequest ? <p className={css.note} title={usage?.lastRequest?.requestId}>{lastRequest}</p> : null}
            {switchNotice ? <p className={css.note} role="status">{switchNotice}</p> : null}
          </>}
          {accounts.length > 1 ? <div className={css.fallbackChain}>
            <span className={css.fallbackLabel}>{t('overviewFallbackOrder')}</span>
            <span className={css.fallbackValue} title={fallbackOrder}>{fallbackOrder}</span>
          </div> : null}
        </>}
        <div className={css.divider} />
        <div className={css.switchRow}>
          <div className={css.switchText}>
            <span className={css.switchTitle}>{t('accountAutoSwitch')}</span>
            <span className={css.switchHint}>{t('accountAutoSwitchHint')}</span>
          </div>
          <Switch checked={state.accounts.autoSwitch} label={t('accountAutoSwitch')}
            title={t('accountAutoSwitchHint')}
            disabled={switchDisabled}
            onChange={next => { void actions.setAutoSwitch(next) }} />
        </div>
        <div className={css.cardActions}>
          {usageUpdatedAt === 0 ? null : <span className={css.stamp}>
            {t('usageLastUpdated')} {formatDateTime(usageUpdatedAt, locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>}
          <Button variant="outline" size="sm" disabled={state.accounts.refreshing}
            onClick={refreshQuota}>{t(state.accounts.refreshing ? 'usageRefreshing' : 'usageRefresh')}</Button>
        </div>
      </section>
      <div className={css.stack}>
        <section className={css.card}>
          <div className={css.cardHead}>
            <h2 className={css.cardTitle}>{t('overviewProviderStatus')}</h2>
          </div>
          {requestTiming ? <div className={css.failureFacts} data-request-timing="">
            <div className={css.failureHead}>
              <strong>{t('requestTimingTitle')}</strong>
              <span className={css.failureModel} translate="no">{requestTiming.model}</span>
              <span className={css.failureMeta}>{t(REQUEST_STATE_COPY[requestTiming.state])}</span>
            </div>
            <div className={css.failureMetaRow}>
              <span className={css.failureMeta}>{t('requestTimingElapsed', { seconds: (requestTiming.elapsedMs / 1000).toFixed(1) })}</span>
              {requestTiming.firstOutputMs === undefined ? <span className={css.failureMeta}>{t('requestTimingAwaiting')}</span>
                : <span className={css.failureMeta}>{t('requestTimingFirst', { seconds: (requestTiming.firstOutputMs / 1000).toFixed(1) })}</span>}
              <span className={css.failureMeta}>{t('requestTimingAttempts', { count: requestTiming.accountAttempts })}</span>
            </div>
          </div> : null}
          {/* The last failure as facts rather than a sentence: what the gateway
              returned, whether retrying can help and when, and the request id a
              support ticket needs. Only shown while one is recorded. */}
          {lastFailure ? <div className={css.failureFacts} data-last-failure="">
            <div className={css.failureHead}>
              <span className={css.failureCode} translate="no">{lastFailure.code}</span>
              <span className={css.failureModel} translate="no">{lastFailure.model}</span>
              {lastFailure.status === undefined ? null
                : <span className={css.failureMeta}>HTTP {lastFailure.status}</span>}
              <span className={css.failureMeta}>
                {lastFailure.retryable ? t('failureRetryable') : t('failurePermanent')}
              </span>
            </div>
            {lastFailure.upstreamMessage
              ? <p className={css.diagnostic}>{lastFailure.upstreamMessage}</p> : null}
            <div className={css.failureMetaRow}>
              {lastFailure.retryAtMs === undefined ? null : <span className={css.failureMeta}>
                {t('failureRetryAt', { time: formatDateTime(lastFailure.retryAtMs, locale, { hour: '2-digit', minute: '2-digit' }) })}
              </span>}
              {lastFailure.accountScoped ? <span className={css.failureMeta}>{t('failureAccountScoped')}</span> : null}
              {lastFailure.modelScoped ? <span className={css.failureMeta}>{t('failureModelScoped')}</span> : null}
              {lastFailure.providerUnavailable
                ? <span className={css.failureMeta}>{t('failureProviderUnavailable')}</span> : null}
              {lastFailure.requestId
                ? <span className={css.failureMeta} translate="no">#{lastFailure.requestId}</span> : null}
            </div>
          </div> : null}
          <div className={css.switchRow}>
            <div className={css.switchText}>
              <span className={css.switchTitle}>{t('enabledLabel')}</span>
              <span className={css.switchHint}>{state.enabled ? t('enabledHint') : t('enabledOff')}</span>
            </div>
            <Switch checked={state.enabled} label={t('enabledLabel')}
              title={state.enabled ? t('enabledHint') : t('enabledOff')}
              disabled={!state.writable || state.saving || state.pickerSaving}
              onChange={next => { actions.setEnabled(next) }} />
          </div>
          {state.enabledFailed ? <p className={css.failed} role="alert">{t('enabledFailed')}</p> : null}
        </section>
        <section className={css.card}>
          <div className={css.cardHead}>
            <h2 className={css.cardTitle}>{t('overviewWorkspaceTitle')}</h2>
          </div>
          <div className={css.statRow}>
            <span className={css.statLabel}>{t('overviewWorkspaceModels')}</span>
            <span className={css.statValue}>
              {modelEntries ? t('overviewWorkspaceModelsCount', { enabled: enabledModels, total: modelEntries.length }) : t('aboutNa')}
            </span>
          </div>
          <div className={css.statRow}>
            <span className={css.statLabel}>{t('usageDisplayLabel')}</span>
            <span className={css.statValue}>{t(`usageDisplay_${state.usageDisplay.text as 'auto' | 'always' | 'off'}`)}</span>
          </div>
          <div className={css.statRow}>
            <span className={css.statLabel}>{t('showModelBadgeLabel')}</span>
            <span className={css.statValue}>{t(state.showModelBadge.text === 'false' ? 'aboutOff' : 'aboutOk')}</span>
          </div>
          <div className={css.cardActions}>
            <Button variant="outline" size="sm" onClick={() => { go('models') }}>{t('overviewOpenModels')}</Button>
            <Button variant="outline" size="sm" onClick={() => { go('appearance') }}>{t('overviewOpenAppearance')}</Button>
          </div>
        </section>
      </div>
    </div>
  </div>
}
