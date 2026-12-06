/**
 * Plan a month of spend across models.
 *
 * The gateway's own planner is a pure what-if: every slider starts empty and the
 * reader drags the whole pool into place by hand. This module adds what that
 * cannot do — the models already spending are pinned to what they actually
 * cost, so the sliders only divide what is left.
 *
 * OpenKodo reports no per-model spend for the period, only per-model request
 * counts in the current 5-hour window (`model_windows`) plus the period's total.
 * The pinned amount is therefore that total split by the observed request mix.
 * It is an attribution, not a ledger: a model used earlier in the period but
 * idle for the last five hours is not pinned, and the UI says so.
 */
import {
  KODO_PLAN_INFO,
  type KodoModelPrice,
  type KodoPlan,
} from '../contracts.ts'
import { STANDARD_REQUEST_TOKENS, estimateRequestCostUsd } from '../quota-estimate.ts'

/** One model the plan can allocate to. */
export interface PlanModel {
  id: string
  name?: string
  price?: KodoModelPrice
}

/** The period facts a plan is built from; every member may be absent. */
export interface PlanUsage {
  /** Credits the current period has spent, in US dollars. */
  spentUsd?: number
  /** The period's shared pool, in US dollars; absent for a wallet-only account. */
  poolUsd?: number
  /** Per-model request counts in the current 5-hour window. */
  modelWindows?: readonly { model?: string; used: number }[]
}

/** One model's row in the plan. */
export interface PlanRow {
  id: string
  name: string
  /** Cost of one standard request; absent without a usable tariff. */
  requestUsd?: number
  /** Whether the period's spend is attributed here, which locks the row. */
  pinned: boolean
  /** Attributed period spend in US dollars; zero unless {@link PlanRow.pinned}. */
  pinnedUsd: number
  /** Requests the pinned spend bought; absent without a tariff. */
  pinnedRequests?: number
  /** The model was used but the catalog no longer lists it, so it has no tariff. */
  unlisted?: boolean
}

export interface MonthPlan {
  rows: readonly PlanRow[]
  /** Credits the plan divides, in US dollars. */
  poolUsd: number
  /** Credits the period has already spent, in US dollars. */
  spentUsd: number
  /** What the sliders may still divide: the pool minus what is pinned. */
  remainingUsd: number
  /** Whether the period spent anything at all. */
  hasSpend: boolean
  /**
   * Whether any spend could not be attributed to a model — no window names one,
   * or the window's counts are all zero. The pinned total then falls short of
   * the period's spend and the reader is told rather than shown a wrong total.
   */
  unattributedUsd: number
  /** Share of the pool one 5-hour window may spend, as a percentage. */
  fiveHourPct?: number
  /** Share of the pool one 7-day window may spend, as a percentage. */
  weeklyPct?: number
}

/** Round to cents, the precision every dollar figure in the plan is stated in. */
function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Split a period's spend across models by their share of observed requests.
 *
 * The shares are rounded to cents with the largest-remainder method so the parts
 * add up to exactly the total: rounding each part on its own would leave the
 * plan's own arithmetic a cent or two off, which the reader cannot reconcile.
 * @param windows - per-model request counts in the current 5-hour window.
 * @param spentUsd - credits the period has spent.
 * @returns the attributed spend per model id, plus the amount no window could claim.
 */
export function attributePeriodSpend(
  windows: readonly { model?: string; used: number }[] | undefined,
  spentUsd: number,
): { attributed: Map<string, number>; unattributedUsd: number } {
  const attributed = new Map<string, number>()
  if (!Number.isFinite(spentUsd) || spentUsd <= 0) return { attributed, unattributedUsd: 0 }

  const counted = (windows ?? []).filter(
    (window): window is { model: string; used: number } =>
      typeof window.model === 'string' && window.model.length > 0 && Number.isFinite(window.used) && window.used > 0,
  )
  const total = counted.reduce((sum, window) => sum + window.used, 0)
  if (total <= 0) return { attributed, unattributedUsd: round2(spentUsd) }

  // Largest remainder: floor every part to cents, then hand the leftover cents to
  // the parts that were rounded down the most.
  const parts = counted.map(window => {
    const exact = (spentUsd * window.used) / total
    const cents = Math.floor(exact * 100 + 1e-9)
    return { model: window.model, cents, remainder: exact * 100 - cents }
  })
  let leftover = Math.round(spentUsd * 100) - parts.reduce((sum, part) => sum + part.cents, 0)
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder)) {
    if (leftover <= 0) break
    part.cents += 1
    leftover -= 1
  }
  for (const part of parts) {
    attributed.set(part.model, (attributed.get(part.model) ?? 0) + part.cents / 100)
  }
  return { attributed, unattributedUsd: 0 }
}

/**
 * Build the rows and totals of one month's plan.
 * @param input - the catalog models, the period's usage and the tier to plan for.
 * @returns the plan; rows without a usable tariff are omitted unless they are pinned.
 */
export function buildMonthPlan(input: {
  models: readonly PlanModel[]
  usage?: PlanUsage
  /** Tier whose published pool is used when the account reports none. */
  plan?: KodoPlan
  /**
   * Window caps the account actually reports, for the tier it is on. A published
   * cap is a default, not a promise: a promotional account can be granted more.
   */
  windowCaps?: { fiveHourUsd?: number; weeklyUsd?: number }
}): MonthPlan {
  const tier = KODO_PLAN_INFO[input.plan ?? 'go']
  const spentUsd = round2(Math.max(0, input.usage?.spentUsd ?? 0))
  const poolUsd = round2(Math.max(0, input.usage?.poolUsd ?? tier.monthlyUsd))
  const { attributed, unattributedUsd } = attributePeriodSpend(input.usage?.modelWindows, spentUsd)

  const rows: PlanRow[] = []
  const seen = new Set<string>()
  for (const model of input.models) {
    seen.add(model.id)
    const requestUsd = estimateRequestCostUsd(model.price, STANDARD_REQUEST_TOKENS)
    const pinnedUsd = attributed.get(model.id) ?? 0
    // A model with neither a tariff nor attributed spend has nothing to plan
    // with, so it would be a dead row.
    if (requestUsd === undefined && pinnedUsd <= 0) continue
    const pinned = pinnedUsd > 0
    rows.push({
      id: model.id,
      name: model.name ?? model.id,
      ...(requestUsd === undefined ? {} : { requestUsd }),
      pinned,
      pinnedUsd,
      ...(requestUsd === undefined ? {} : { pinnedRequests: Math.floor(pinnedUsd / requestUsd) }),
    })
  }
  // A model the period used but the catalog no longer lists still holds part of
  // the spend; dropping it would make the pinned total fall short of the period.
  for (const [id, pinnedUsd] of attributed) {
    if (seen.has(id) || pinnedUsd <= 0) continue
    rows.push({ id, name: id, pinned: true, pinnedUsd, unlisted: true })
  }

  const pinnedTotal = round2(rows.reduce((sum, row) => sum + row.pinnedUsd, 0))
  const remainingUsd = round2(Math.max(0, poolUsd - pinnedTotal))
  const fiveHourUsd = input.windowCaps?.fiveHourUsd ?? tier.fiveHourUsd
  const weeklyUsd = input.windowCaps?.weeklyUsd ?? tier.weeklyUsd
  const fiveHourPct = poolUsd > 0 ? round2((fiveHourUsd / poolUsd) * 100) : undefined
  const weeklyPct = poolUsd > 0 ? round2((weeklyUsd / poolUsd) * 100) : undefined

  return {
    rows,
    poolUsd,
    spentUsd,
    remainingUsd,
    hasSpend: spentUsd > 0,
    unattributedUsd,
    ...(fiveHourPct === undefined ? {} : { fiveHourPct }),
    ...(weeklyPct === undefined ? {} : { weeklyPct }),
  }
}

/**
 * Requests one allocation buys at the standard request shape.
 * @param row - the model's row.
 * @param usd - credits allocated to it.
 * @returns the whole requests it funds, or undefined without a tariff.
 */
export function planRequests(row: Pick<PlanRow, 'requestUsd'>, usd: number): number | undefined {
  if (row.requestUsd === undefined || !Number.isFinite(usd) || usd <= 0) return undefined
  return Math.floor(usd / row.requestUsd)
}

/**
 * The most one row's slider may take without pushing the plan past the pool.
 * @param allocations - what every adjustable row currently holds, by model id.
 * @param remainingUsd - credits the sliders divide in total.
 * @param id - the row being dragged.
 * @returns that row's ceiling in US dollars.
 */
export function maxAllocation(
  allocations: Readonly<Record<string, number>>,
  remainingUsd: number,
  id: string,
): number {
  let others = 0
  for (const [key, value] of Object.entries(allocations)) {
    if (key !== id && Number.isFinite(value) && value > 0) others += value
  }
  return round2(Math.max(0, remainingUsd - others))
}

/** Total requests a set of allocations funds, pinned spend included. */
export function totalPlannedRequests(
  rows: readonly PlanRow[],
  allocations: Readonly<Record<string, number>>,
): number {
  let total = 0
  for (const row of rows) {
    const usd = row.pinnedUsd + (allocations[row.id] ?? 0)
    const requests = planRequests(row, usd)
    if (requests !== undefined) total += requests
  }
  return total
}
