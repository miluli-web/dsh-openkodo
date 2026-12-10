import { describe, expect, it } from 'vitest'
import { readModelCost } from '../src/pricing.ts'
import { publicRow } from './support/data.ts'

describe('public catalog text tariffs', () => {
  it('reads a plain list price and treats missing cache rates as no discount', () => {
    expect(readModelCost(publicRow({
      input_price_micros_per_mtok: 1_000_000, output_price_micros_per_mtok: 4_000_000,
      cached_input_price_micros_per_mtok: undefined, cache_write_price_micros_per_mtok: undefined,
    }))).toEqual({ input: 1, output: 4, cacheRead: 0, cacheWrite: 0 })
  })

  it('prefers the published off-peak rate as the standard one and reports the peak factor', () => {
    // DeepSeek publishes an off-peak standard price next to its peak-window price.
    const price = readModelCost(publicRow({
      input_price_micros_per_mtok: 660_000, output_price_micros_per_mtok: 1_980_000,
      cached_input_price_micros_per_mtok: 220_000, cache_write_price_micros_per_mtok: 0,
      offpeak_input_price_micros_per_mtok: 300_000, offpeak_output_price_micros_per_mtok: 1_200_000,
      offpeak_cached_input_price_micros_per_mtok: 60_000, offpeak_cache_write_price_micros_per_mtok: 0,
    }))!
    expect(price).toMatchObject({ input: 0.3, output: 1.2, cacheRead: 0.06, cacheWrite: 0 })
    expect(price.peakFactor).toBe(2.2)
  })

  it('never reports a peak factor at or below the standard rate', () => {
    expect(readModelCost(publicRow({
      input_price_micros_per_mtok: 300_000, output_price_micros_per_mtok: 1_200_000,
      offpeak_input_price_micros_per_mtok: 300_000, offpeak_output_price_micros_per_mtok: 1_200_000,
    }))).not.toHaveProperty('peakFactor')
    expect(readModelCost(publicRow({
      input_price_micros_per_mtok: 200_000, output_price_micros_per_mtok: 1_200_000,
      offpeak_input_price_micros_per_mtok: 300_000, offpeak_output_price_micros_per_mtok: 1_200_000,
    }))).not.toHaveProperty('peakFactor')
  })

  it('reads the long-prompt rate tier only when the threshold and both rates are published', () => {
    const tiered = readModelCost(publicRow({
      input_price_micros_per_mtok: 1_320_000, output_price_micros_per_mtok: 3_960_000,
      cached_input_price_micros_per_mtok: 44_000, cache_write_price_micros_per_mtok: 0,
      high_input_price_micros_per_mtok: 2_640_000, high_output_price_micros_per_mtok: 7_920_000,
      high_cached_input_price_micros_per_mtok: 88_000, high_cache_write_price_micros_per_mtok: 0,
      high_rate_threshold_tokens: 200_000,
    }))!
    expect(tiered.tiers).toEqual([{ inputTokensAbove: 200_000, input: 2.64, output: 7.92, cacheRead: 0.088, cacheWrite: 0 }])
    for (const broken of [
      { high_rate_threshold_tokens: 0 },
      { high_rate_threshold_tokens: 1.5 },
      { high_rate_threshold_tokens: undefined },
      { high_input_price_micros_per_mtok: undefined },
      { high_output_price_micros_per_mtok: undefined },
    ]) {
      expect(readModelCost(publicRow({
        input_price_micros_per_mtok: 1_320_000, output_price_micros_per_mtok: 3_960_000,
        high_input_price_micros_per_mtok: 2_640_000, high_output_price_micros_per_mtok: 7_920_000,
        high_rate_threshold_tokens: 200_000, ...broken,
      }))).not.toHaveProperty('tiers')
    }
  })

  it.each([
    'free', 0, [], {},
    { input_price_micros_per_mtok: 1_000_000 },
    { output_price_micros_per_mtok: 4_000_000 },
    { input_price_micros_per_mtok: '1000000', output_price_micros_per_mtok: 4_000_000 },
    { input_price_micros_per_mtok: 1_000_000, output_price_micros_per_mtok: null },
  ])('drops an unusable tariff instead of pricing the model: %j', row => {
    expect(readModelCost(row as Record<string, unknown>)).toBeUndefined()
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, '0', null])('rejects an illegal base rate: %s', invalid => {
    for (const row of [
      { input_price_micros_per_mtok: invalid, output_price_micros_per_mtok: 4_000_000 },
      { input_price_micros_per_mtok: 1_000_000, output_price_micros_per_mtok: invalid },
    ]) {
      expect(readModelCost(row as Record<string, unknown>)).toBeUndefined()
    }
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, '0', null])('keeps the base price when an optional rate is illegal: %s', invalid => {
    const base = { input_price_micros_per_mtok: 1_000_000, output_price_micros_per_mtok: 4_000_000 }
    expect(readModelCost({ ...base, cached_input_price_micros_per_mtok: invalid })).toMatchObject({ input: 1, output: 4, cacheRead: 0 })
    expect(readModelCost({ ...base, cache_write_price_micros_per_mtok: invalid })).toMatchObject({ input: 1, output: 4, cacheWrite: 0 })
    // An unusable off-peak rate falls back to the list price, and reports no peak factor.
    expect(readModelCost({ ...base, offpeak_input_price_micros_per_mtok: invalid })).toEqual({ input: 1, output: 4, cacheRead: 0, cacheWrite: 0 })
    // An unusable long-prompt rate drops the tier and keeps the base price.
    expect(readModelCost({ ...base, high_input_price_micros_per_mtok: invalid,
      high_output_price_micros_per_mtok: 1, high_rate_threshold_tokens: 10 })).not.toHaveProperty('tiers')
  })

  it('keeps a published zero cache rate and reads a zero base rate as a free model', () => {
    expect(readModelCost(publicRow({
      input_price_micros_per_mtok: 1_000_000, output_price_micros_per_mtok: 4_000_000,
      cached_input_price_micros_per_mtok: 0, cache_write_price_micros_per_mtok: 0,
    }))).toEqual({ input: 1, output: 4, cacheRead: 0, cacheWrite: 0 })
    // OpenKodo serves subq-savant-1.4 at no charge and publishes both list rates
    // as 0. Reading that as "price unpublished" hid the one free model in the
    // catalog behind a "the gateway published no price" note.
    expect(readModelCost(publicRow({
      input_price_micros_per_mtok: 0, output_price_micros_per_mtok: 0,
      cached_input_price_micros_per_mtok: 0, cache_write_price_micros_per_mtok: 0,
    }))).toEqual({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 })
  })

  it('still prefers a published off-peak rate over a zero list rate', () => {
    // Every other model leaves its off-peak fields at 0 to mean "no off-peak
    // window"; treating that 0 as a rate would price the whole catalog free.
    expect(readModelCost(publicRow({
      input_price_micros_per_mtok: 1_320_000, output_price_micros_per_mtok: 3_960_000,
      cached_input_price_micros_per_mtok: 0, cache_write_price_micros_per_mtok: 0,
      offpeak_input_price_micros_per_mtok: 0, offpeak_output_price_micros_per_mtok: 0,
    }))).toEqual({ input: 1.32, output: 3.96, cacheRead: 0, cacheWrite: 0 })
  })
})
