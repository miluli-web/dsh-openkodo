/**
 * Plan tab: divide one month's pool across models.
 *
 * The gateway's own planner is a blank what-if. This one starts from what the
 * period already spent: a model with usage is checked and locked at its
 * attributed cost, so the sliders only divide what is left. That makes the
 * default view an answer rather than a question.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Switch } from '../primitives.ts'
import { KODO_PLANS, isKodoPlan, type KodoPlan } from '../../contracts.ts'
import {
  buildMonthPlan,
  maxAllocation,
  planRequests,
  totalPlannedRequests,
  type PlanRow,
} from '../plan-month.ts'
import { formatCredits } from '../presentation.ts'
import type { PageViewProps } from './types.ts'
import css from './PlanPage.module.css'

/** Slider granularity: a cent is finer than a reader can drag or read. */
const STEP_USD = 0.01

/** Whole-dollar figures, and cents once the amount is small enough to matter. */
function usd(value: number, locale: string | undefined): string {
  const digits = Math.abs(value) < 10 ? 2 : 0
  return `$${value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

/** A request count, rounded the way the gateway's planner rounds it. */
function count(value: number, locale: string | undefined): string {
  return value.toLocaleString(locale, { maximumFractionDigits: 0 })
}

/**
 * Render the Plan tab.
 * @param props - the snapshot, the business face and the locale.
 * @returns the planner, or a notice when no model has a usable tariff.
 */
export function PlanPage({ state, actions, locale }: PageViewProps) {
  const t = actions.t
  const loadModels = useRef(actions.loadModels)
  loadModels.current = actions.loadModels
  const loadAccounts = useRef(actions.loadAccounts)
  loadAccounts.current = actions.loadAccounts
  useEffect(() => {
    if (state.status === 'ready' && state.models.status === 'idle') loadModels.current()
  }, [state.status, state.models.status])
  useEffect(() => { loadAccounts.current() }, [])

  const accountRef = state.accounts.activeRef
  const active = state.accounts.entries.find(entry => entry.apiKeyEnv === accountRef)
  const usage = active?.usage
  const accountPlan: KodoPlan | undefined = isKodoPlan(usage?.planCode) ? usage.planCode : undefined

  // Previewing another tier keeps the real spend pinned and re-divides the rest,
  // which is how the reader answers "would upgrading be enough".
  const [preview, setPreview] = useState<KodoPlan | undefined>(undefined)
  const tier: KodoPlan = preview ?? accountPlan ?? 'go'
  const onOwnTier = tier === accountPlan

  const plan = useMemo(() => buildMonthPlan({
    models: state.models.status === 'ready'
      ? state.models.entries.map(entry => ({ id: entry.id, name: entry.name, price: entry.price }))
      : [],
    usage: usage === undefined ? undefined : {
      spentUsd: usage.monthly.used,
      // Only the account's own tier may use its live pool; a previewed tier has
      // no live reading, so it divides the published one.
      poolUsd: onOwnTier ? usage.monthly.limit : undefined,
      modelWindows: usage.modelWindows,
    },
    plan: tier,
    windowCaps: onOwnTier
      ? { fiveHourUsd: usage?.rolling.limit, weeklyUsd: usage?.weekly.limit }
      : undefined,
  }), [state.models, usage, tier, onOwnTier])

  const [allocations, setAllocations] = useState<Record<string, number>>({})
  const [checked, setChecked] = useState<Record<string, boolean>>({})

  // A tier switch changes what is left to divide, so a stale slider would claim
  // more than the pool holds.
  useEffect(() => { setAllocations({}) }, [tier])

  const allocatedUsd = Object.entries(allocations).reduce(
    (sum, [id, value]) => sum + (plan.rows.some(row => row.id === id && !row.pinned) ? value : 0),
    0,
  )
  const pinnedUsd = plan.rows.reduce((sum, row) => sum + row.pinnedUsd, 0)
  const plannedUsd = pinnedUsd + allocatedUsd
  const plannedPct = plan.poolUsd > 0 ? Math.min(100, (plannedUsd / plan.poolUsd) * 100) : 0
  const leftUsd = Math.max(0, plan.poolUsd - plannedUsd)
  const leftPct = plan.poolUsd > 0 ? Math.max(0, 100 - plannedPct) : 0

  const setAllocation = (row: PlanRow, next: number) => {
    if (row.pinned) return
    const ceiling = maxAllocation(allocations, plan.remainingUsd, row.id)
    const clamped = Math.max(0, Math.min(ceiling, Math.round(next / STEP_USD) * STEP_USD))
    setAllocations(current => ({ ...current, [row.id]: clamped }))
  }

  const toggle = (row: PlanRow, next: boolean) => {
    if (row.pinned) return
    setChecked(current => ({ ...current, [row.id]: next }))
    if (!next) setAllocations(current => ({ ...current, [row.id]: 0 }))
  }

  const totalRequests = totalPlannedRequests(plan.rows, allocations)

  if (state.models.status === 'ready' && plan.rows.length === 0) {
    return <div className={css.page}><p className={css.note}>{t('planEmpty')}</p></div>
  }

  return <div className={css.page}>
    <section className={css.card}>
      <div className={css.head}>
        <div>
          <h2 className={css.title}>{t('planTitle')}</h2>
          <p className={css.subtitle}>{t('planSubtitle')}</p>
        </div>
        <div className={css.tiers} role="group" aria-label={t('planTierGroup')}>
          {KODO_PLANS.map(option => <button key={option} type="button"
            className={option === tier ? css.tierOn : css.tier}
            aria-pressed={option === tier} onClick={() => { setPreview(option) }}>
            {t(`kodoPlan_${option}` as Parameters<typeof t>[0])}
          </button>)}
          <Button variant="outline" size="sm" onClick={() => { setAllocations({}); setChecked({}) }}>
            {t('planReset')}
          </Button>
        </div>
      </div>

      <div className={css.progressHead}>
        <span>{t('planAllocated', { pct: count(plannedPct, locale) })}</span>
        <span className={css.muted}>{t('planLeft', { pct: count(leftPct, locale) })}</span>
      </div>
      <div className={css.progress} role="progressbar" aria-valuenow={Math.round(plannedPct)}
        aria-valuemin={0} aria-valuemax={100} aria-label={t('planAllocated', { pct: count(plannedPct, locale) })}>
        <span className={css.progressFill} style={{ width: `${plannedPct}%` }} />
      </div>

      {plan.rows.map(row => {
        const adjustable = !row.pinned
        const isChecked = row.pinned || checked[row.id] === true
        const allocation = allocations[row.id] ?? 0
        const rowUsd = row.pinnedUsd + allocation
        const requests = planRequests(row, rowUsd)
        const ceiling = maxAllocation(allocations, plan.remainingUsd, row.id)
        const sliderId = `plan-${row.id}`
        return <div key={row.id} className={row.pinned ? css.rowPinned : css.row}>
          <Switch checked={isChecked} disabled={!adjustable}
            label={row.name}
            onChange={next => { toggle(row, next) }} />
          <div className={css.rowMain}>
            <div className={css.rowHead}>
              <label className={css.rowName} htmlFor={sliderId}>
                {row.name}
                {row.pinned ? <span className={css.pinnedTag}>{t('planPinnedTag')}</span> : null}
                {row.unlisted ? <span className={css.pinnedTag}>{t('planUnlistedTag')}</span> : null}
              </label>
              <span className={css.rowAmount}>{usd(rowUsd, locale)}</span>
              <span className={css.rowRequests}>
                {requests === undefined ? '' : t('planRequests', { count: count(requests, locale) })}
              </span>
            </div>
            <p className={css.rowBudget}>
              {t('planBudget', { usd: usd(adjustable ? ceiling + allocation : row.pinnedUsd, locale) })}
            </p>
            <input id={sliderId} className={css.slider} type="range"
              min={0} max={Math.max(ceiling, allocation)} step={STEP_USD}
              value={row.pinned ? row.pinnedUsd : allocation}
              disabled={!adjustable || !isChecked || ceiling <= 0}
              aria-label={t('planSliderLabel', { model: row.name })}
              onChange={event => { setAllocation(row, Number(event.target.value)) }} />
          </div>
        </div>
      })}

      <div className={css.footer}>
        <div>
          <p className={css.footerLabel}>{t('planTotalLabel')}</p>
          <p className={css.footerValue}>{t('planTotalValue', { count: count(totalRequests, locale) })}</p>
        </div>
        <p className={css.footerNote}>
          {t('planWindowNote', { five: count(plan.fiveHourPct ?? 0, locale), weekly: count(plan.weeklyPct ?? 0, locale) })}
        </p>
      </div>
    </section>

    <p className={css.note}>{t('planBasisNote')}</p>
    {plan.hasSpend
      ? <p className={css.note}>{t('planAttributionNote')}</p>
      : <p className={css.note}>{t('planNoSpendNote')}</p>}
    {plan.unattributedUsd > 0
      ? <p className={css.note}>{t('planUnattributed', { usd: usd(plan.unattributedUsd, locale) })}</p>
      : null}
    {onOwnTier ? null : <p className={css.note}>{t('planPreviewNote')}</p>}
  </div>
}
