/** The catalog badge shown beside OpenKodo models in the picker. */
import {
  DEFAULT_KODO_PLAN,
  accountPlanOf,
  accountsOf,
  isKodoPlan,
  type AccountSettings,
  type KodoModel,
  type KodoPlan,
} from './contracts.ts'
import { STANDARD_REQUEST_TOKENS, estimateModelQuota } from './quota-estimate.ts'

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

/** `1234` → `1.2K`, `307` → `307`; empty when there is nothing to show. */
export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return ''
  if (value < 1000) return String(Math.round(value))
  if (value < 10_000) return `${Math.round(value / 100) / 10}K`
  return `${Math.round(value / 1000)}K`
}

/**
 * Requests one full 5-hour window allows at the pricing page's standard
 * request shape, so the number matches the published estimate.
 * @param input - the model and the tier whose caps apply.
 * @returns the badge, or undefined when the model has no usable tariff.
 */
export function resolveModelCatalogBadge(input: {
  model: Pick<KodoModel, 'id' | 'price'>
  plan: KodoPlan
}): CatalogBadge | undefined {
  const estimate = estimateModelQuota({ model: input.model, plan: input.plan, tokens: STANDARD_REQUEST_TOKENS })
  const rolling = estimate?.fullRequests.rolling
  if (estimate === undefined || rolling === undefined || rolling <= 0) return undefined
  return { text: `≈${formatCompactCount(rolling)}/5h`, tone: 'neutral' }
}
