/**
 * Month planning: what the period already spent is pinned, the sliders divide
 * the rest.
 *
 * The attribution is the delicate part — the gateway reports no per-model spend,
 * so a period total is split by the observed request mix and has to add back up
 * to that total exactly.
 */
import { describe, expect, it } from 'vitest'
import {
  attributePeriodSpend,
  buildMonthPlan,
  maxAllocation,
  planRequests,
  totalPlannedRequests,
} from '../src/client/plan-month.ts'
import type { KodoModelPrice } from '../src/contracts.ts'

const flash: KodoModelPrice = { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0 }
const expensive: KodoModelPrice = { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 }

describe('attributing the period spend', () => {
  it('splits by the share of observed requests', () => {
    const { attributed, unattributedUsd } = attributePeriodSpend(
      [{ model: 'a', used: 75 }, { model: 'b', used: 25 }],
      10,
    )
    expect(attributed.get('a')).toBe(7.5)
    expect(attributed.get('b')).toBe(2.5)
    expect(unattributedUsd).toBe(0)
  })

  it('adds back up to the total exactly, to the cent', () => {
    // Three equal shares of a dollar cannot each be a whole cent.
    const { attributed } = attributePeriodSpend(
      [{ model: 'a', used: 1 }, { model: 'b', used: 1 }, { model: 'c', used: 1 }],
      1,
    )
    const sum = [...attributed.values()].reduce((total, value) => total + value, 0)
    expect(sum).toBe(1)
    for (const value of attributed.values()) expect(Math.round(value * 100)).toBe(Math.round(value * 100))
  })

  it('reports spend no window can claim', () => {
    // No window names a model, so nothing may be pinned and the reader is told.
    expect(attributePeriodSpend(undefined, 10)).toEqual({ attributed: new Map(), unattributedUsd: 10 })
    expect(attributePeriodSpend([], 10).unattributedUsd).toBe(10)
    expect(attributePeriodSpend([{ model: 'a', used: 0 }], 10).unattributedUsd).toBe(10)
    expect(attributePeriodSpend([{ used: 5 }], 10).unattributedUsd).toBe(10)
  })

  it('pins nothing when the period has spent nothing', () => {
    const { attributed, unattributedUsd } = attributePeriodSpend([{ model: 'a', used: 5 }], 0)
    expect(attributed.size).toBe(0)
    expect(unattributedUsd).toBe(0)
  })

  it('ignores a malformed count instead of dividing by it', () => {
    const { attributed } = attributePeriodSpend(
      [{ model: 'a', used: 1 }, { model: 'b', used: Number.NaN }, { model: 'c', used: -3 }],
      4,
    )
    expect([...attributed.keys()]).toEqual(['a'])
    expect(attributed.get('a')).toBe(4)
  })
})

describe('building the plan', () => {
  const models = [
    { id: 'a', name: 'Model A', price: flash },
    { id: 'b', name: 'Model B', price: expensive },
    { id: 'c', name: 'Model C', price: flash },
  ]

  it('pins the used models and leaves the rest to the sliders', () => {
    const plan = buildMonthPlan({
      models,
      usage: { spentUsd: 8.82, poolUsd: 100, modelWindows: [{ model: 'a', used: 8 }] },
    })
    const row = plan.rows.find(entry => entry.id === 'a')!
    expect(row.pinned).toBe(true)
    expect(row.pinnedUsd).toBe(8.82)
    expect(plan.rows.find(entry => entry.id === 'b')!.pinned).toBe(false)
    expect(plan.remainingUsd).toBe(91.18)
    expect(plan.poolUsd).toBe(100)
    expect(plan.spentUsd).toBe(8.82)
  })

  it('states the window shares the tier allows', () => {
    // Go: $25 per 5 hours and $50 per week out of a $100 pool.
    const plan = buildMonthPlan({ models, plan: 'go' })
    expect(plan.fiveHourPct).toBe(25)
    expect(plan.weeklyPct).toBe(50)
  })

  it('prefers the caps the account actually reports', () => {
    // A promotional account can be granted more than the published cap.
    const plan = buildMonthPlan({
      models,
      plan: 'go',
      usage: { poolUsd: 100 },
      windowCaps: { fiveHourUsd: 40, weeklyUsd: 80 },
    })
    expect(plan.fiveHourPct).toBe(40)
    expect(plan.weeklyPct).toBe(80)
  })

  it('falls back to the tier pool when the account reports none', () => {
    expect(buildMonthPlan({ models, plan: 'pro' }).poolUsd).toBe(250)
    expect(buildMonthPlan({ models, plan: 'max' }).poolUsd).toBe(1250)
  })

  it('keeps a used model the catalog no longer lists', () => {
    // Dropping it would make the pinned total fall short of the period's spend.
    const plan = buildMonthPlan({
      models,
      usage: { spentUsd: 5, poolUsd: 100, modelWindows: [{ model: 'retired', used: 4 }] },
    })
    const row = plan.rows.find(entry => entry.id === 'retired')!
    expect(row).toMatchObject({ pinned: true, pinnedUsd: 5, unlisted: true })
    expect(row.requestUsd).toBeUndefined()
  })

  it('omits a model with neither a tariff nor spend', () => {
    const plan = buildMonthPlan({ models: [{ id: 'x', name: 'X' }, ...models] })
    expect(plan.rows.map(row => row.id)).toEqual(['a', 'b', 'c'])
  })

  it('never plans against a negative remainder', () => {
    // A period that overspent its pool leaves the sliders nothing to divide.
    const plan = buildMonthPlan({
      models,
      usage: { spentUsd: 120, poolUsd: 100, modelWindows: [{ model: 'a', used: 1 }] },
    })
    expect(plan.remainingUsd).toBe(0)
    expect(plan.rows.find(entry => entry.id === 'a')!.pinnedUsd).toBe(120)
  })

  it('survives an account with no usage at all', () => {
    const plan = buildMonthPlan({ models })
    expect(plan.hasSpend).toBe(false)
    expect(plan.remainingUsd).toBe(100)
    expect(plan.rows.every(row => !row.pinned)).toBe(true)
  })
})

describe('allocating what is left', () => {
  const row = { requestUsd: 0.00207 }

  it('counts whole requests only', () => {
    expect(planRequests(row, 1)).toBe(483)
    expect(planRequests(row, 0)).toBeUndefined()
    expect(planRequests({}, 10)).toBeUndefined()
  })

  it('caps a slider at what the other rows have not taken', () => {
    const allocations = { a: 30, b: 20 }
    expect(maxAllocation(allocations, 91.18, 'a')).toBe(71.18)
    expect(maxAllocation(allocations, 91.18, 'b')).toBe(61.18)
    expect(maxAllocation(allocations, 91.18, 'c')).toBe(41.18)
  })

  it('never lets a slider exceed the remainder', () => {
    expect(maxAllocation({ a: 91.18 }, 91.18, 'b')).toBe(0)
    expect(maxAllocation({ a: 500 }, 91.18, 'b')).toBe(0)
  })

  it('counts pinned spend in the total the plan funds', () => {
    const rows = [
      { id: 'a', name: 'A', requestUsd: 0.002, pinned: true, pinnedUsd: 2, pinnedRequests: 1000 },
      { id: 'b', name: 'B', requestUsd: 0.001, pinned: false, pinnedUsd: 0 },
    ]
    // 2/0.002 = 1000 pinned plus 3/0.001 = 3000 allocated.
    expect(totalPlannedRequests(rows, { b: 3 })).toBe(4000)
  })
})
