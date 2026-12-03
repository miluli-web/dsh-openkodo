/** Credit-window estimates: how many requests a model still allows. */
import {
  DEFAULT_KODO_PLAN,
  KODO_PLAN_INFO,
  type KodoModel,
  type KodoModelPrice,
  type KodoPlan,
  type KodoUsage,
  type UsageWindow,
} from './contracts.ts'

export const QUOTA_WORKLOAD_PROFILES = ['chat', 'coding', 'agent'] as const

export type QuotaWorkloadProfile = typeof QUOTA_WORKLOAD_PROFILES[number]

/** Token shape of one request under a workload profile. */
export interface RequestTokens {
  /** Uncached input tokens. */
  input: number
  /** Input tokens served from the prompt cache. */
  cacheRead: number
  /** Output tokens. */
  output: number
}

export const QUOTA_WORKLOAD_TOKENS: Readonly<Record<QuotaWorkloadProfile, RequestTokens>> = {
  chat: { input: 800, cacheRead: 4_000, output: 350 },
  coding: { input: 1_000, cacheRead: 44_000, output: 450 },
  agent: { input: 2_000, cacheRead: 120_000, output: 900 },
}

/** The pricing page's public basis: 100K input with a 90% cache hit plus 500 output tokens. */
export const STANDARD_REQUEST_TOKENS: RequestTokens = { input: 10_000, cacheRead: 90_000, output: 500 }

export const TYPICAL_REQUEST_TOKENS: RequestTokens = QUOTA_WORKLOAD_TOKENS.coding

export const QUOTA_WINDOW_KEYS = ['rolling', 'weekly', 'monthly'] as const

export type QuotaWindowKey = typeof QUOTA_WINDOW_KEYS[number]

/** The window that limits the next request: a spend window or the request guardrail. */
export type QuotaBottleneck = QuotaWindowKey | 'requests'

export interface EffectiveRemaining {
  /** Credits left in the tightest known window. */
  remaining: number
  bottleneck: QuotaWindowKey
  limited: boolean
}

export interface ModelQuotaEstimate {
  kind: 'kodo'
  /** Cost of one request at the chosen token shape, in US dollars. */
  requestUsd: number
  /** Requests each full window cap allows at this price; a window is absent without a known cap. */
  fullRequests: Partial<Record<QuotaWindowKey, number>>
  /** Requests still possible before the tightest window runs out; absent without live usage. */
  remainingRequests?: number
  bottleneck?: QuotaBottleneck
  limited: boolean
  hasContextTiers: boolean
  minTierThreshold?: number
  peakFactor?: number
  /** The model-scoped 5-hour request guardrail, when one applies to this model. */
  guardrail?: { used: number; limit: number; remaining: number }
}

export interface ModelQuotaInput {
  model: Pick<KodoModel, 'id' | 'price'>
  /** Live usage of the account requests go to; omit for static per-plan estimates. */
  usage?: KodoUsage
  /** Tier whose published caps back windows without live usage. */
  plan?: KodoPlan
  profile?: QuotaWorkloadProfile
  /** Explicit token shape; overrides {@link ModelQuotaInput.profile}. */
  tokens?: RequestTokens
}

function isLimited(window: UsageWindow): boolean {
  return window.status === 'rate-limited' || window.percent >= 100
}

/**
 * Cost of one request at a published tariff.
 * @param price - the model's tariff in US dollars per million tokens.
 * @param tokens - the request's token shape.
 * @returns the cost in US dollars, or undefined when the tariff is unusable.
 */
export function estimateRequestCostUsd(price: KodoModelPrice | undefined, tokens: RequestTokens = TYPICAL_REQUEST_TOKENS): number | undefined {
  if (!price) return undefined
  const totalInput = tokens.input + tokens.cacheRead
  let rates: KodoModelPrice = price
  for (const tier of price.tiers ?? []) {
    if (totalInput > tier.inputTokensAbove) rates = tier
  }
  // A tariff without a published cache discount prices cached tokens as input.
  const cacheReadRate = rates.cacheRead > 0 ? rates.cacheRead : rates.input
  const usd = (tokens.input * rates.input + tokens.cacheRead * cacheReadRate + tokens.output * rates.output) / 1_000_000
  return Number.isFinite(usd) && usd > 0 ? usd : undefined
}

/** Credits a spend window still allows; undefined when its absolute amounts are unknown. */
export function windowRemaining(window: UsageWindow): number | undefined {
  if (isLimited(window)) return 0
  if (window.limit === undefined || window.used === undefined) return undefined
  return Math.max(0, window.limit - window.used)
}

function monthlyRemaining(usage: KodoUsage): number | undefined {
  const fromWindow = windowRemaining(usage.monthly)
  if (fromWindow !== undefined) return fromWindow
  // Wallet-only accounts report a balance instead of a pool.
  return usage.monthly.limit === undefined ? usage.balance : undefined
}

/**
 * The tightest known spend window of one account.
 * @param usage - live usage.
 * @returns the remaining credits and the limiting window, or undefined when no
 *   window reports absolute amounts.
 */
export function effectiveUsageRemaining(usage: KodoUsage): EffectiveRemaining | undefined {
  const candidates: Array<[QuotaWindowKey, number | undefined, boolean]> = [
    ['rolling', windowRemaining(usage.rolling), isLimited(usage.rolling)],
    ['weekly', windowRemaining(usage.weekly), isLimited(usage.weekly)],
    ['monthly', monthlyRemaining(usage), isLimited(usage.monthly)],
  ]
  const known = candidates.filter((entry): entry is [QuotaWindowKey, number, boolean] => entry[1] !== undefined)
  if (known.length === 0) return undefined
  // A window that already refuses requests outranks any smaller remainder.
  known.sort((a, b) => a[2] === b[2] ? a[1] - b[1] : a[2] ? -1 : 1)
  const [bottleneck, remaining, limited] = known[0]!
  return { remaining, bottleneck, limited: limited || remaining <= 0 }
}

/**
 * Estimate how many requests one model allows.
 * @param input - the model, optional live usage, and the token shape to price.
 * @returns the estimate, or undefined when the model has no usable tariff.
 */
export function estimateModelQuota(input: ModelQuotaInput): ModelQuotaEstimate | undefined {
  const tokens = input.tokens ?? QUOTA_WORKLOAD_TOKENS[input.profile ?? 'coding']
  const requestUsd = estimateRequestCostUsd(input.model.price, tokens)
  if (requestUsd === undefined) return undefined
  const plan = KODO_PLAN_INFO[input.plan ?? DEFAULT_KODO_PLAN]
  const usage = input.usage
  const caps: Record<QuotaWindowKey, number | undefined> = {
    rolling: usage?.rolling.limit ?? plan.fiveHourUsd,
    weekly: usage?.weekly.limit ?? plan.weeklyUsd,
    monthly: usage?.monthly.limit ?? plan.monthlyUsd,
  }
  const fullRequests: Partial<Record<QuotaWindowKey, number>> = {}
  for (const key of QUOTA_WINDOW_KEYS) {
    const cap = caps[key]
    if (cap !== undefined && cap > 0) fullRequests[key] = Math.floor(cap / requestUsd)
  }
  const tiers = input.model.price?.tiers ?? []
  const estimate: ModelQuotaEstimate = {
    kind: 'kodo',
    requestUsd,
    fullRequests,
    limited: false,
    hasContextTiers: tiers.length > 0,
  }
  if (tiers.length > 0) estimate.minTierThreshold = Math.min(...tiers.map(tier => tier.inputTokensAbove))
  if (input.model.price?.peakFactor !== undefined) estimate.peakFactor = input.model.price.peakFactor
  if (usage === undefined) return estimate
  const effective = effectiveUsageRemaining(usage)
  if (effective !== undefined) {
    estimate.remainingRequests = Math.floor(effective.remaining / requestUsd)
    estimate.bottleneck = effective.bottleneck
    estimate.limited = effective.limited
  }
  const guardrail = usage.requests
    && (usage.requests.model === undefined || usage.requests.model === input.model.id) ? usage.requests : undefined
  if (guardrail !== undefined) {
    const left = Math.max(0, guardrail.limit - guardrail.used)
    estimate.guardrail = { used: guardrail.used, limit: guardrail.limit, remaining: left }
    if (estimate.remainingRequests === undefined || left < estimate.remainingRequests) {
      estimate.remainingRequests = left
      estimate.bottleneck = 'requests'
    }
    if (left <= 0) estimate.limited = true
  }
  return estimate
}
