import { describe, expect, it } from 'vitest'
import { formatCompactCount, resolveActiveKodoPlan, resolveModelCatalogBadge } from '../src/model-badge.ts'
import type { KodoModel, KodoModelPrice } from '../src/contracts.ts'
import { STANDARD_REQUEST_TOKENS } from '../src/quota-estimate.ts'

/** DeepSeek V4.1 Flash at its off-peak standard rate, as `readModelCost` reads it. */
const flashPrice: KodoModelPrice = { input: 0.3, output: 1.2, cacheRead: 0.06, cacheWrite: 0, peakFactor: 2.2 }
const priced: KodoModel = { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', price: flashPrice }
const unpriced: KodoModel = { id: 'bare', name: 'Bare' }

/** One standard request at the flash tariff, in US dollars. */
const flashRequestUsd = (
  STANDARD_REQUEST_TOKENS.input * flashPrice.input
  + STANDARD_REQUEST_TOKENS.cacheRead * flashPrice.cacheRead
  + STANDARD_REQUEST_TOKENS.output * flashPrice.output
) / 1_000_000

describe('resolveModelCatalogBadge', () => {
  it('states how many standard requests one full 5-hour window allows', () => {
    expect(resolveModelCatalogBadge({ model: priced, plan: 'go' }))
      .toEqual({ text: `≈${formatCompactCount(Math.floor(25 / flashRequestUsd))}/5h`, tone: 'neutral' })
    expect(resolveModelCatalogBadge({ model: priced, plan: 'pro' }))
      .toEqual({ text: `≈${formatCompactCount(Math.floor(50 / flashRequestUsd))}/5h`, tone: 'neutral' })
    expect(resolveModelCatalogBadge({ model: priced, plan: 'max' }))
      .toEqual({ text: `≈${formatCompactCount(Math.floor(250 / flashRequestUsd))}/5h`, tone: 'neutral' })
  })

  it('reads the published numbers the pricing page states', () => {
    // $25 / $0.009 per standard request = 2,777 requests on Go.
    expect(resolveModelCatalogBadge({ model: priced, plan: 'go' })?.text).toBe('≈2.8K/5h')
    expect(resolveModelCatalogBadge({ model: priced, plan: 'max' })?.text).toBe('≈28K/5h')
  })

  it('carries no badge for unpriced models or a window that allows nothing', () => {
    expect(resolveModelCatalogBadge({ model: unpriced, plan: 'go' })).toBeUndefined()
    expect(resolveModelCatalogBadge({ model: { id: 'free', price: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }, plan: 'go' }))
      .toBeUndefined()
    // A price above the whole 5-hour cap cannot be stated as a request count.
    expect(resolveModelCatalogBadge({ model: { id: 'dear', price: { input: 500, output: 500, cacheRead: 500, cacheWrite: 500 } }, plan: 'go' }))
      .toBeUndefined()
  })
})

describe('formatCompactCount', () => {
  it('keeps small counts exact and compacts thousands', () => {
    expect(formatCompactCount(0)).toBe('')
    expect(formatCompactCount(-5)).toBe('')
    expect(formatCompactCount(Number.NaN)).toBe('')
    expect(formatCompactCount(307)).toBe('307')
    expect(formatCompactCount(999)).toBe('999')
    expect(formatCompactCount(1234)).toBe('1.2K')
    expect(formatCompactCount(9999)).toBe('10K')
    expect(formatCompactCount(27_777)).toBe('28K')
  })
})

describe('resolveActiveKodoPlan', () => {
  it('reads the current account tier, then the profile default, then the base plan', () => {
    const pro = { id: 'a', name: 'Pro', apiKeyEnv: 'K_A', plan: 'pro' as const }
    const max = { id: 'b', name: 'Max', apiKeyEnv: 'K_B', plan: 'max' as const }
    expect(resolveActiveKodoPlan({ apiKeyEnv: 'K_B', accounts: [pro, max] })).toBe('max')
    expect(resolveActiveKodoPlan({ apiKeyEnv: 'K_A', accounts: [pro, max] })).toBe('pro')
    expect(resolveActiveKodoPlan({ apiKeyEnv: 'K_A', kodoPlan: 'pro', accounts: [{ id: 'a', name: 'A', apiKeyEnv: 'K_A' }] })).toBe('pro')
    expect(resolveActiveKodoPlan({ apiKeyEnv: 'K_A', kodoPlan: 'pro', accounts: [{ id: 'a', name: 'A', apiKeyEnv: 'K_A', plan: 'lite' as never }] }))
      .toBe('pro')
    expect(resolveActiveKodoPlan({ kodoPlan: 'gold' as never })).toBe('go')
    expect(resolveActiveKodoPlan({})).toBe('go')
    // An explicitly emptied roster has no account to read a tier from.
    expect(resolveActiveKodoPlan({ accounts: [], kodoPlan: 'max' })).toBe('max')
  })
})
