/**
 * Subscription tiers.
 *
 * The gateway sells plans this plugin does not hardcode, and a closed list made
 * that a breaking change: when `lite` appeared, `assertAccounts` threw on a
 * stored `plan: 'lite'` and every account became unusable. Validation therefore
 * accepts any well-formed tier code, while the published caps stay a table of
 * the tiers this plugin knows.
 */
import { describe, expect, it } from 'vitest'
import {
  KODO_PLANS,
  KODO_PLAN_INFO,
  KODO_PLAN_CODE_PATTERN,
  accountPlanOf,
  assertAccounts,
  isKodoPlan,
  isKodoPlanCode,
  parseAccountCommand,
  parseKodoAllowances,
} from '../src/contracts.ts'

describe('published tier table', () => {
  it('matches GET /api/public/plans', () => {
    // Diffed against the live endpoint by `scripts/check-plans.mjs`; these are
    // the values that endpoint reported, so a drift here fails this test.
    expect(KODO_PLAN_INFO).toEqual({
      lite: { priceUsd: 4.9, monthlyUsd: 40, fiveHourUsd: 4, weeklyUsd: 10 },
      go: { priceUsd: 9.9, monthlyUsd: 120, fiveHourUsd: 18, weeklyUsd: 36 },
      pro: { priceUsd: 19.9, monthlyUsd: 200, fiveHourUsd: 20, weeklyUsd: 50 },
      max: { priceUsd: 99, monthlyUsd: 1250, fiveHourUsd: 400, weeklyUsd: 625 },
    })
  })

  it('covers every tier it names', () => {
    expect(Object.keys(KODO_PLAN_INFO).sort()).toEqual([...KODO_PLANS].sort())
  })

  it('keeps every cap inside the pool it comes from', () => {
    // A window can never grant more than the period it belongs to.
    for (const plan of KODO_PLANS) {
      const info = KODO_PLAN_INFO[plan]
      expect(info.fiveHourUsd).toBeLessThanOrEqual(info.weeklyUsd)
      expect(info.weeklyUsd).toBeLessThanOrEqual(info.monthlyUsd)
      expect(info.priceUsd).toBeLessThan(info.monthlyUsd)
    }
  })
})

describe('tier codes', () => {
  it('recognises the published tiers', () => {
    for (const plan of KODO_PLANS) expect(isKodoPlan(plan)).toBe(true)
    expect(isKodoPlan('lite')).toBe(true)
  })

  it('accepts a tier the plugin has never heard of', () => {
    // The regression: a closed list rejected `lite` and took the whole account
    // list down with it.
    expect(isKodoPlan('lite')).toBe(true)
    expect(isKodoPlan('enterprise')).toBe(false)
    expect(isKodoPlanCode('enterprise')).toBe(true)
  })

  it('still refuses anything that is not a tier code', () => {
    for (const bad of ['', ' ', 'Lite', 'a'.repeat(33), '../etc', 'a b', 'x/y', 42, null, undefined, {}]) {
      expect(isKodoPlanCode(bad)).toBe(false)
    }
  })

  it('accepts a plausible future tier and rejects an injection attempt', () => {
    expect(KODO_PLAN_CODE_PATTERN.test('team-2027')).toBe(true)
    expect(KODO_PLAN_CODE_PATTERN.test('"><script>')).toBe(false)
  })
})

describe('accounts carrying an unknown tier', () => {
  const account = (plan: string) => ({ id: 'a1', name: 'Account', apiKeyEnv: 'OPENKODO_API_KEY', plan })

  it('keeps the account list usable', () => {
    expect(() => { assertAccounts([account('enterprise')]) }).not.toThrow()
    expect(() => { assertAccounts([account('lite')]) }).not.toThrow()
  })

  it('still rejects a malformed tier', () => {
    expect(() => { assertAccounts([account('NOT A PLAN')]) }).toThrow()
  })

  it('falls back for estimates rather than pricing against nothing', () => {
    // An unknown tier has no published caps, so the estimate uses the default
    // rather than an undefined pool.
    expect(accountPlanOf(account('enterprise'), 'go')).toBe('go')
    expect(accountPlanOf(account('lite'), 'go')).toBe('lite')
    expect(KODO_PLAN_INFO[accountPlanOf(account('enterprise'), 'pro')].monthlyUsd).toBe(200)
  })

  it('accepts an unknown tier through the account commands', () => {
    const add = parseAccountCommand({ kind: 'add', id: 'a'.repeat(32), name: 'A', key: 'ok_live_x', plan: 'enterprise' })
    expect(add).toMatchObject({ kind: 'add', plan: 'enterprise' })
    const setPlan = parseAccountCommand({ kind: 'set-plan', ref: 'OPENKODO_API_KEY', plan: 'enterprise' })
    expect(setPlan).toMatchObject({ kind: 'set-plan', plan: 'enterprise' })
    expect(() => parseAccountCommand({ kind: 'set-plan', ref: 'OPENKODO_API_KEY', plan: 'Bad Plan' })).toThrow()
  })
})

 it('preserves public plan metadata and per-model caps across the RPC codec', () => {
  const raw = { allowances_enforced: true, model_allowances: { pro: { flash: 200_000_000 } },
    model_requests: { pro: { flash: { monthly: 9000, five_hour: 800 } } },
    plans: [{ code: 'pro', currency: 'USD', is_active: true, price_cents: 1990, included_credits_micros: 200_000_000, credits_per_5h_micros: 20_000_000, credits_per_week_micros: 50_000_000 }] }
  const normalized = parseKodoAllowances(raw)
  expect(normalized).toEqual({ enforced: true, caps: { pro: { flash: 200 } }, requests: { pro: { flash: { monthly: 9000, fiveHour: 800 } } }, plans: { pro: { priceUsd: 19.9, monthlyUsd: 200, fiveHourUsd: 20, weeklyUsd: 50 } } })
  expect(parseKodoAllowances(normalized)).toEqual(normalized)
})
