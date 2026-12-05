/** The catalog badge shown beside OpenKodo models in the picker. */
import {
  DEFAULT_KODO_PLAN,
  KODO_PLAN_INFO,
  accountPlanOf,
  accountsOf,
  isKodoPlan,
  type AccountSettings,
  type KodoModel,
  type KodoPlan,
} from './contracts.ts'
import { estimateModelMultiplier, formatQuotaMultiplier } from './quota-estimate.ts'

export type CatalogBadgeTone = 'neutral' | 'info' | 'success' | 'warning'

export interface CatalogBadge {
  text: string | { readonly en: string; readonly [locale: string]: string }
  tone: CatalogBadgeTone
}

/** The tier requests are sent with: the selected account's plan, else the profile default. */
export function resolveActiveKodoPlan(settings: AccountSettings): KodoPlan {
  const fallback = isKodoPlan(settings.kodoPlan) ? settings.kodoPlan : DEFAULT_KODO_PLAN
  return accountPlanOf(accountsOf(settings)[0], fallback)
}


/**
 * The multiplier badge beside a model in the picker.
 *
 * It reads how much of the monthly pool one standard request consumes, relative
 * to the request that pool is sized for: `1.00×` is the baseline `0.83×` is
 * cheaper and `34×` far dearer. The absolute request count moved to the console,
 * where the tier's caps and the workload profile are visible; the picker shows
 * the ratio, which does not change with the tier.
 * @param input - the model whose published tariff is priced and the tier whose pool anchors the ratio.
 * @returns the badge, or undefined when the model publishes no usable tariff.
 */
export function resolveModelCatalogBadge(input: {
  model: Pick<KodoModel, 'id' | 'price'>
  plan: KodoPlan
}): CatalogBadge | undefined {
  const pool = KODO_PLAN_INFO[input.plan]?.monthlyUsd ?? KODO_PLAN_INFO[DEFAULT_KODO_PLAN].monthlyUsd
  const multiplier = estimateModelMultiplier(input.model.price, pool)
  if (multiplier === undefined) return undefined
  const text = formatQuotaMultiplier(multiplier)
  if (text === '') return undefined
  // Ten times the baseline is warning-grade: a handful of requests would drain a
  // 5-hour window, and the reader should see that before picking the model.
  return { text, tone: multiplier >= 10 ? 'warning' : 'neutral' }
}
