/** Shared model-catalog badge copy and the UTC-day clock used by model lists. */
import { useEffect, useState } from 'react'
import { KODO_PLAN_INFO, type KodoModel, type KodoPlan } from '../contracts.ts'
import { resolveModelCatalogBadge } from '../model-badge.ts'
import { STANDARD_REQUEST_TOKENS, estimateModelQuota } from '../quota-estimate.ts'
import { formatCredits, formatTokenCount, type en } from './presentation.ts'

export type BadgeTranslate = (key: keyof typeof en, params?: Record<string, unknown>) => string

export { resolveActiveKodoPlan } from '../model-badge.ts'

export interface ModelRequestBadge {
  readonly text: string
  readonly title: string
  readonly ariaLabel: string
  readonly tone: 'neutral'
}

/**
 * Build the compact list badge and its descriptive tooltip for one model.
 *
 * The number is the pricing page's standard request shape, so it matches the
 * published estimate; the tooltip states that basis and the tier's 5-hour cap.
 * @param input - the catalog entry, the tier whose caps apply and the translator.
 * @returns the badge, or undefined when the model has no usable tariff.
 */
export function resolveModelRequestBadge(input: {
  model: Pick<KodoModel, 'id' | 'price'>
  plan: KodoPlan
  t: BadgeTranslate
  locale?: string
}): ModelRequestBadge | undefined {
  const { model, plan, t, locale } = input
  const badge = resolveModelCatalogBadge({ model, plan })
  const rolling = estimateModelQuota({ model, plan, tokens: STANDARD_REQUEST_TOKENS })?.fullRequests.rolling
  if (badge === undefined || rolling === undefined) return undefined
  const text = typeof badge.text === 'string' ? badge.text : badge.text.en
  return {
    text,
    title: t('modelBadgeTitle', {
      basis: t('modelBadgeBasis'),
      cap: t('modelBadgeCap', {
        plan: t(`kodoPlan_${plan}`),
        cap: formatCredits(KODO_PLAN_INFO[plan].fiveHourUsd, locale),
      }),
    }),
    ariaLabel: t('modelBadgeAria', { count: formatTokenCount(rolling, locale) }),
    tone: 'neutral',
  }
}

const MAX_DELAY_MS = 2_147_483_647

function nextUtcMidnightMs(nowMs: number): number {
  const now = new Date(nowMs)
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
}

/**
 * Subscribe to a clock that ticks at the next UTC midnight (the boundary the
 * seven-day NEW badge uses) and whenever the document regains visibility.
 * @returns the current time in milliseconds.
 */
export function useUtcDayClock(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const scheduleNext = (currentMs: number): void => {
      const delay = Math.min(Math.max(100, nextUtcMidnightMs(currentMs) - currentMs + 50), MAX_DELAY_MS)
      timer = setTimeout(() => {
        const nextMs = Date.now()
        setNow(nextMs)
        scheduleNext(nextMs)
      }, delay)
    }
    const onVisible = (): void => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (timer !== undefined) clearTimeout(timer)
      const nextMs = Date.now()
      setNow(nextMs)
      scheduleNext(nextMs)
    }
    scheduleNext(Date.now())
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
    return () => {
      if (timer !== undefined) clearTimeout(timer)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return now
}
