/** OpenKodo public-catalog tariffs, normalized to US dollars per million tokens. */
import type { KodoModelPrice, KodoModelPriceTier } from './contracts.ts'

export { validReleaseDate } from './contracts.ts'

const MICROS_PER_DOLLAR = 1_000_000

function micros(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

function usd(value: number | undefined): number {
  return value === undefined ? 0 : value / MICROS_PER_DOLLAR
}

/**
 * The standard rate of one field: the off-peak price when the catalog publishes
 * one (DeepSeek's off-peak window is what the pricing page quotes), else the
 * list price.
 */
function standardRate(row: Record<string, unknown>, offpeakField: string, field: string): number | undefined {
  return micros(row[offpeakField]) ?? micros(row[field])
}

/**
 * Read one public-catalog row's text tariff.
 *
 * A tariff is display-and-estimate only: a malformed row drops the price, never
 * the model. Cache reads fall back to zero, which the estimator reads as "no
 * published cache discount" and prices at the input rate.
 * @param row - one `models[]` entry of `GET /api/public/models`.
 * @returns the normalized tariff, or undefined when input or output is unusable.
 */
export function readModelCost(row: Record<string, unknown>): KodoModelPrice | undefined {
  const input = standardRate(row, 'offpeak_input_price_micros_per_mtok', 'input_price_micros_per_mtok')
  const output = standardRate(row, 'offpeak_output_price_micros_per_mtok', 'output_price_micros_per_mtok')
  if (input === undefined || output === undefined) return undefined
  const cacheRead = standardRate(row, 'offpeak_cached_input_price_micros_per_mtok', 'cached_input_price_micros_per_mtok')
  const cacheWrite = standardRate(row, 'offpeak_cache_write_price_micros_per_mtok', 'cache_write_price_micros_per_mtok')
  const price: KodoModelPrice = {
    input: usd(input),
    output: usd(output),
    cacheRead: usd(cacheRead),
    cacheWrite: usd(cacheWrite),
  }
  // DeepSeek publishes a peak window next to the standard rate; the ratio is
  // what the UI shows as "peak ×N".
  const peakInput = micros(row.input_price_micros_per_mtok)
  if (peakInput !== undefined && peakInput > input) price.peakFactor = Math.round((peakInput / input) * 100) / 100
  // Some vendors bill long prompts at a higher rate above a token threshold.
  const threshold = row.high_rate_threshold_tokens
  const highInput = micros(row.high_input_price_micros_per_mtok)
  const highOutput = micros(row.high_output_price_micros_per_mtok)
  if (typeof threshold === 'number' && Number.isSafeInteger(threshold) && threshold > 0
    && highInput !== undefined && highOutput !== undefined) {
    const tier: KodoModelPriceTier = {
      inputTokensAbove: threshold,
      input: usd(highInput),
      output: usd(highOutput),
      cacheRead: usd(micros(row.high_cached_input_price_micros_per_mtok)),
      cacheWrite: usd(micros(row.high_cache_write_price_micros_per_mtok)),
    }
    price.tiers = [tier]
  }
  return price
}
