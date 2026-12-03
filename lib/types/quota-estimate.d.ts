/** Credit-window estimates: how many requests a model still allows. */
import { type KodoModel, type KodoModelPrice, type KodoPlan, type KodoUsage, type UsageWindow } from './contracts.ts';
export declare const QUOTA_WORKLOAD_PROFILES: readonly ["chat", "coding", "agent"];
export type QuotaWorkloadProfile = typeof QUOTA_WORKLOAD_PROFILES[number];
/** Token shape of one request under a workload profile. */
export interface RequestTokens {
    /** Uncached input tokens. */
    input: number;
    /** Input tokens served from the prompt cache. */
    cacheRead: number;
    /** Output tokens. */
    output: number;
}
export declare const QUOTA_WORKLOAD_TOKENS: Readonly<Record<QuotaWorkloadProfile, RequestTokens>>;
/** The pricing page's public basis: 100K input with a 90% cache hit plus 500 output tokens. */
export declare const STANDARD_REQUEST_TOKENS: RequestTokens;
export declare const TYPICAL_REQUEST_TOKENS: RequestTokens;
export declare const QUOTA_WINDOW_KEYS: readonly ["rolling", "weekly", "monthly"];
export type QuotaWindowKey = typeof QUOTA_WINDOW_KEYS[number];
/** The window that limits the next request: a spend window or the request guardrail. */
export type QuotaBottleneck = QuotaWindowKey | 'requests';
export interface EffectiveRemaining {
    /** Credits left in the tightest known window. */
    remaining: number;
    bottleneck: QuotaWindowKey;
    limited: boolean;
}
export interface ModelQuotaEstimate {
    kind: 'kodo';
    /** Cost of one request at the chosen token shape, in US dollars. */
    requestUsd: number;
    /** Requests each full window cap allows at this price; a window is absent without a known cap. */
    fullRequests: Partial<Record<QuotaWindowKey, number>>;
    /** Requests still possible before the tightest window runs out; absent without live usage. */
    remainingRequests?: number;
    bottleneck?: QuotaBottleneck;
    limited: boolean;
    hasContextTiers: boolean;
    minTierThreshold?: number;
    peakFactor?: number;
    /** The model-scoped 5-hour request guardrail, when one applies to this model. */
    guardrail?: {
        used: number;
        limit: number;
        remaining: number;
    };
}
export interface ModelQuotaInput {
    model: Pick<KodoModel, 'id' | 'price'>;
    /** Live usage of the account requests go to; omit for static per-plan estimates. */
    usage?: KodoUsage;
    /** Tier whose published caps back windows without live usage. */
    plan?: KodoPlan;
    profile?: QuotaWorkloadProfile;
    /** Explicit token shape; overrides {@link ModelQuotaInput.profile}. */
    tokens?: RequestTokens;
}
/**
 * Cost of one request at a published tariff.
 * @param price - the model's tariff in US dollars per million tokens.
 * @param tokens - the request's token shape.
 * @returns the cost in US dollars, or undefined when the tariff is unusable.
 */
export declare function estimateRequestCostUsd(price: KodoModelPrice | undefined, tokens?: RequestTokens): number | undefined;
/** Credits a spend window still allows; undefined when its absolute amounts are unknown. */
export declare function windowRemaining(window: UsageWindow): number | undefined;
/**
 * The tightest known spend window of one account.
 * @param usage - live usage.
 * @returns the remaining credits and the limiting window, or undefined when no
 *   window reports absolute amounts.
 */
export declare function effectiveUsageRemaining(usage: KodoUsage): EffectiveRemaining | undefined;
/**
 * Estimate how many requests one model allows.
 * @param input - the model, optional live usage, and the token shape to price.
 * @returns the estimate, or undefined when the model has no usable tariff.
 */
export declare function estimateModelQuota(input: ModelQuotaInput): ModelQuotaEstimate | undefined;
