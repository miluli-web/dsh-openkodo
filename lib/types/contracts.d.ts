/** Browser-safe configuration, account metadata and RPC wire contracts. */
import type { RemoteResult, TypertRemoteContribution } from '@deepseek-ai/dsh-typert-protocol';
/** Public DSH route and the private SDK transport have separate identities. */
export declare const PROVIDER_ID = "dsh-openkodo";
export declare const DISPLAY_NAME = "DSH OpenKodo";
export declare const SDK_PROVIDER_ID = "openkodo";
/**
 * OpenKodo's OpenAI-compatible base. The Anthropic-compatible sibling lives on
 * the same origin without the trailing `/v1`, and the plugin usage endpoint on
 * the origin itself.
 */
export declare const DEFAULT_BASE_URL = "https://api.openkodo.dev/v1";
/** Settings namespace this plugin installs and the Web page edits. */
export declare const SETTINGS_NAMESPACE = "llm-openkodo";
/**
 * Loader profile entry id this plugin ships in `cordis.patch.yml`.
 *
 * DSH settings addresses rows by Loader profile entry id: `SettingsDescriptor.ns`
 * is `entry.options.id` in `@deepseek-ai/dsh-settings`, so this must match the
 * `insert[].id` of the shipped profile patch. Renaming that patch id requires
 * renaming this constant.
 */
export declare const PROFILE_ENTRY_ID = "openkodo";
/** Per-model settings and picker switches are keyed by the plain model id. */
export declare function modelSettingsKey(model: {
    id: string;
}): string;
/** Shared by Host validation and the browser form; never echo proxy credentials. */
export declare function assertProxyURL(raw: string | undefined): string;
/** Usage visibility shared by the Host schema and the browser settings. */
export declare const USAGE_DISPLAY_MODES: readonly ["auto", "always", "off"];
export type UsageDisplayMode = typeof USAGE_DISPLAY_MODES[number];
export declare const DEFAULT_USAGE_DISPLAY: UsageDisplayMode;
export declare const USAGE_PILL_STYLES: readonly ["badge", "concentric", "fill", "bars", "rings"];
export type UsagePillStyle = typeof USAGE_PILL_STYLES[number];
export declare const DEFAULT_USAGE_PILL_STYLE: UsagePillStyle;
export declare const DEFAULT_USAGE_PILL_BORDER = true;
/** Default visibility of per-model request estimates in the conversation model selector. */
export declare const DEFAULT_SHOW_MODEL_BADGE = true;
/** OpenKodo subscription tiers. */
export declare const KODO_PLANS: readonly ["go", "pro", "max"];
export type KodoPlan = typeof KODO_PLANS[number];
export declare const DEFAULT_KODO_PLAN: KodoPlan;
/** Published list prices and credit caps of one tier, in US dollars. */
export interface KodoPlanInfo {
    /** Monthly subscription price. */
    readonly priceUsd: number;
    /** Shared credit pool granted each billing period. */
    readonly monthlyUsd: number;
    /** Rolling 5-hour spend cap. */
    readonly fiveHourUsd: number;
    /** Rolling 7-day spend cap. */
    readonly weeklyUsd: number;
}
/**
 * The pricing page's published caps. The usage endpoint reports the caps that
 * actually apply, so these values only back estimates made without live usage
 * and the plan labels shown in the UI.
 */
export declare const KODO_PLAN_INFO: Readonly<Record<KodoPlan, KodoPlanInfo>>;
export declare function isKodoPlan(value: unknown): value is KodoPlan;
/** Client-safe account metadata. Secrets stay in the host credential service. */
export type KodoAccount = {
    id: string;
    name: string;
    apiKeyEnv: string;
    /** Optional display-only subscription tier used for per-model request estimates. */
    plan?: KodoPlan;
};
/** Resolve one account's display-only tier, falling back to the profile default. */
export declare function accountPlanOf(account: Pick<KodoAccount, 'plan'> | undefined, fallback?: KodoPlan): KodoPlan;
export declare const MAX_ACCOUNTS = 20;
/**
 * Upper bound for one configured thinking budget, in tokens. Shared with the
 * browser form so a stored value always fits a model's advertised ceiling while
 * staying far below any tokenizer/timer limit.
 */
export declare const MAX_THINKING_BUDGET_TOKENS = 1000000;
export declare const ACCOUNT_REF_PREFIX = "DSH_OPENKODO_ACCOUNT_";
export declare const DEFAULT_ACCOUNT_REF = "OPENKODO_API_KEY";
/** A credential reference is a bare environment variable name, never empty or decorated. */
export declare const ACCOUNT_REF_PATTERN: RegExp;
export interface AccountSettings {
    apiKeyEnv?: string;
    /** Omission/null preserves the legacy credential; an explicit empty list removes all accounts. */
    accounts?: readonly KodoAccount[] | null;
    autoSwitch?: boolean;
    kodoPlan?: KodoPlan;
}
export declare function accountRefOf(settings: AccountSettings): string;
/** Promote one account while preserving every other account's relative order. */
export declare function moveAccountFirst(accounts: readonly KodoAccount[], ref: string): readonly KodoAccount[];
/** Read a legacy selection as the first account until the host persists the order. */
export declare function accountsOf(settings: AccountSettings): readonly KodoAccount[];
export declare function assertAccounts(accounts: readonly KodoAccount[] | null | undefined, selectedRef?: string): void;
/** Safe UI notice for a successful request using a fallback account. */
export interface KodoAccountSwitch {
    fromRef: string;
    toRef: string;
    reason: 'quota' | 'rate-limit' | 'credential';
    at: number;
}
/**
 * One model's configured capacities. Every field is optional so a deployment
 * can override only the value it needs. Null explicitly selects the catalog
 * value even when a lower profile/settings layer supplies an override.
 */
export interface OpenKodoModelLimit {
    /** Context window in tokens, overriding what the catalog advertised. */
    contextWindow?: number | null;
    /** Output cap per request, overriding what the catalog advertised. */
    maxTokens?: number | null;
    /** Additional selectable thinking budgets, in tokens; null keeps the standard presets. */
    thinkingBudgets?: number[] | null;
}
/** Per-model capacities; a null entry selects both original catalog values. */
export type OpenKodoModelLimits = Record<string, OpenKodoModelLimit | null>;
/** Wire protocols OpenKodo serves for chat models. */
export declare const KODO_PROTOCOLS: readonly ["openai-completions", "openai-responses", "anthropic-messages"];
export type KodoProtocol = typeof KODO_PROTOCOLS[number];
export declare function isKodoProtocol(value: unknown): value is KodoProtocol;
/** Browser-safe retry-policy vocabulary mirroring `@deepseek-ai/dsh-llm`. */
export declare const RETRY_MODES: readonly ["normal", "always"];
export type RetryMode = typeof RETRY_MODES[number];
export declare const DEFAULT_RETRY_MODE: RetryMode;
export declare const DEFAULT_RETRY_MAX_RETRIES = 5;
export declare const DEFAULT_RETRY_INITIAL_DELAY_MS = 500;
/** Accommodate OpenKodo 429 Retry-After headers out of the box. */
export declare const DEFAULT_RETRY_MAX_DELAY_MS = 30000;
export declare const DEFAULT_RETRY_JITTER_RATIO = 0.1;
export declare const DEFAULT_RETRYABLE_CODES: readonly ["EMPTY_RESPONSE", "RATE_LIMIT", "SERVER", "TIMEOUT", "TRANSPORT"];
export interface KodoRetryBackoffConfig {
    initialDelayMs?: number;
    maxDelayMs?: number;
    jitterRatio?: number;
}
export type KodoRetryPolicyConfig = {
    mode: 'normal';
    maxRetries?: number;
    retryableCodes?: string[];
    backoff?: KodoRetryBackoffConfig;
} | {
    mode: 'always';
    backoff?: KodoRetryBackoffConfig;
};
/** Fresh default route retry policy safe for configuration defaults and mutations. */
export declare function defaultKodoRetryPolicy(): KodoRetryPolicyConfig;
export interface ResolvedKodoRetryFields {
    mode: RetryMode;
    maxRetries: number;
    initialDelayMs: number;
    maxDelayMs: number;
    jitterRatio: number;
    retryableCodes: string[];
}
/** Resolve UI-friendly scalar fields from a stored or omitted retry policy. */
export declare function resolveKodoRetryFields(policy?: KodoRetryPolicyConfig): ResolvedKodoRetryFields;
/** Build a valid `KodoRetryPolicyConfig` by patching mode, maxRetries, retryableCodes and/or maxDelayMs onto an existing policy. */
export declare function mergeKodoRetryPolicy(base: KodoRetryPolicyConfig | undefined, patch: {
    mode?: RetryMode;
    maxRetries?: number;
    maxDelayMs?: number;
    retryableCodes?: readonly string[];
}): KodoRetryPolicyConfig;
/** Runtime configuration for one plugin mount. */
export interface OpenKodoConfig {
    /**
     * Master switch. False withdraws the route and its models without unloading
     * the settings page. The route additionally requires a usable configured key.
     */
    enabled: boolean;
    /**
     * Draw the OpenKodo row in the sidebar and expose its console page. Off by
     * default: installing the plugin must not add a permanent sidebar row, so a
     * reader opts in from the settings Overview tab. While off, the page is not
     * registered at all and every "open the console" entry point is hidden.
     */
    sidebarEntry: boolean;
    /** Usage pill visibility; auto follows only the selected OpenKodo route. */
    usageDisplay: UsageDisplayMode;
    /** Show quota in the sidebar independently of the selected conversation model. */
    showSidebarQuota: boolean;
    /** Show per-model request estimates in the conversation model picker. */
    showModelBadge: boolean;
    /** Appearance of the conversation input's quota trigger. */
    usagePillStyle: UsagePillStyle;
    /** Draw an outer border and background frame around the conversation input's quota trigger. */
    usagePillBorder: boolean;
    /** Active OpenKodo subscription tier for per-model request estimates. */
    kodoPlan: KodoPlan;
    /** Per-model picker switches; absent entries default to enabled unless deprecated. */
    modelVisibility?: Record<string, boolean>;
    /** Legacy credential reference, kept in sync with the first/current account. */
    apiKeyEnv: string;
    /** The first account is current; subsequent accounts are tried in order. */
    accounts?: KodoAccount[] | null;
    /** Try other saved accounts on quota/credential rejection before any content is emitted. */
    autoSwitch?: boolean;
    /** OpenAI-compatible base URL; usage lives on the same origin. */
    baseURL: string;
    /** Optional HTTP(S) or SOCKS5 proxy; blank uses the default network transport. */
    proxyURL: string;
    /** Request/picker cache lifetime in minutes; explicit discovery bypasses it. */
    refreshMinutes: number;
    /** Largest idle gap between stream events before the request fails. */
    streamIdleTimeoutMs: number;
    /** Bound discovery and each attempt's credential/image preparation. */
    requestPreparationTimeoutMs?: number;
    /** Whole dispatch deadline, including discovery and account fallback. */
    requestTimeoutMs?: number;
    /** Host-executed request retry policy for the route. */
    retryPolicy?: KodoRetryPolicyConfig;
    /** Optional retained image occurrence cap per request; omission or null leaves the count unlimited. */
    maxImages?: number | null;
    /** Request-level bound on base64-encoded image payload, in bytes. */
    maxRequestImageBytes: number;
    /** Total-pixel budget for one request image. */
    requestImagePixelBudget: number;
    /** Raw encoded-byte target for one request image before base64 expansion. */
    requestImageMaxBytes: number;
    /** Per-model capacity overrides; an absent field inherits the catalog value. */
    modelLimits: OpenKodoModelLimits;
    /** Per-model wire protocol overrides; absent entries follow the catalog's protocol choice. */
    modelProtocols: Record<string, KodoProtocol>;
    /**
     * Read `X-OpenKodo-Credits-*` response headers and HTTP trailers so the UI can
     * show what the last request cost. Turning it off sends every request through
     * the standard fetch transport.
     */
    requestCredits: boolean;
    /**
     * Keep what each finished request cost on this machine, so the console can
     * chart a week of spend. Off keeps the plugin with no persistence of its own;
     * the reports then only patch the live quota snapshot.
     */
    usageHistory: boolean;
    /** Days of history to retain; `0` keeps no entries even while {@link usageHistory} is on. */
    usageHistoryDays: number;
}
/** Settings snapshots may omit fields inherited from their base layer. */
export type OpenKodoSettings = Partial<OpenKodoConfig>;
export interface KodoModel {
    id: string;
    name?: string;
    contextWindow?: number;
    maxTokens?: number;
    /** Token budget controls available to this model, including their catalog bounds. */
    reasoningBudget?: ThinkingBudgetRange;
    /** Reasoning effort ids the gateway accepts, in the gateway's own vocabulary (e.g. `none`, `low`, `high`, `max`). */
    reasoningEfforts?: readonly string[];
    deprecated?: boolean;
    releaseDate?: string;
    /** Input modalities the gateway declares, in {@link INPUT_MODALITIES} order. */
    inputModalities?: readonly InputModality[];
    /** Wire protocol the adapter uses for this model. */
    protocol?: KodoProtocol;
    /** The text tariff the public catalog publishes; absent when it declares none. */
    price?: KodoModelPrice;
    /** Vendor family as published by the public catalog, e.g. `DeepSeek`. */
    family?: string;
    /** Capability tokens the public catalog publishes, e.g. `reasoning`, `vision`, `cache`. */
    capabilities?: readonly string[];
    /** Advertised by the gateway but lacking a usable protocol and capability configuration. */
    configurationMissing?: boolean;
    /**
     * The gateway advertises this model but refused to serve it last time it was
     * tried. Absent when nothing has failed; cleared on the next successful reply.
     */
    unavailable?: KodoUnavailableModel;
}
/** A published text tariff in US dollars per million tokens. */
export interface KodoModelPrice {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    /** Rates that replace the base ones above a context threshold, in ascending order. */
    tiers?: readonly KodoModelPriceTier[];
    /** Peak-window multiplier relative to the standard rates (DeepSeek peak hours), when published. */
    peakFactor?: number;
}
/** One context-tier tariff; `inputTokensAbove` is the last context still on the previous tier. */
export interface KodoModelPriceTier {
    inputTokensAbove: number;
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
}
export interface ThinkingBudgetRange {
    min: number;
    max: number;
}
/**
 * A price is display-only: a malformed declaration drops the price, never the
 * model, so one drifted field cannot make the whole listing unusable.
 * @param value - the `price` field of a Host model row.
 * @returns the validated tariff, or undefined when the field is unusable.
 */
export declare function parseKodoModelPrice(value: unknown): KodoModelPrice | undefined;
/**
 * Input modalities this page can name; MIME types are normalized to these tokens.
 */
export declare const INPUT_MODALITIES: readonly ["text", "image", "audio", "video", "pdf"];
export type InputModality = typeof INPUT_MODALITIES[number];
/**
 * Normalize one input-modality array into display order.
 * @param value - the raw gateway declaration or Host response.
 * @returns the declared modalities in {@link INPUT_MODALITIES} order, or
 *   `undefined` when nothing recognizable was declared.
 */
export declare function normalizeInputModalities(value: unknown): readonly InputModality[] | undefined;
/** Calendar dates are supplied without a timezone; compare UTC dates consistently. */
export declare function validReleaseDate(value: unknown): value is string;
/** Last successful check of one catalog source, plus any current refresh failure. */
export interface KodoCatalogSourceStatus {
    readonly updatedAt?: number;
    readonly error?: string;
    readonly warning?: string;
}
/** A failed refresh retains the Host's usable data with an explicit diagnostic. */
export interface KodoModelCatalog {
    readonly models: readonly KodoModel[];
    readonly stale: boolean;
    readonly error?: string;
    /** Optional for clients reading an older Host response. Timestamps are Unix milliseconds. */
    readonly sources?: {
        readonly account: KodoCatalogSourceStatus;
        readonly public: KodoCatalogSourceStatus;
    };
}
/** Missing configuration cannot be enabled; configured models follow explicit switches or lifecycle defaults. */
export declare function isModelEnabled(model: Pick<KodoModel, 'id' | 'deprecated' | 'configurationMissing'>, modelVisibility?: Readonly<Record<string, boolean>>): boolean;
export declare function isNewModel(model: KodoModel, now?: number): boolean;
export declare function sortModels(models: readonly KodoModel[], now?: number): KodoModel[];
export declare function parseKodoModels(value: unknown): KodoModel[];
export declare function parseKodoModelCatalog(value: unknown): KodoModelCatalog;
/** Input to the connectivity probe; the active account's key authenticates it. */
export interface ConnectionProbeInput {
    baseURL?: string;
    proxyURL?: string;
}
/** Sanitized connectivity probe outcome for one endpoint (never carries credentials). */
export interface ProbeEndpointResult {
    readonly ok: boolean;
    readonly url?: string;
    readonly status?: number;
    readonly latencyMs: number;
    readonly modelCount?: number;
    readonly error?: string;
}
/** Connectivity probe outcomes for the model listing and the usage endpoint. */
export interface ConnectionProbeResult {
    readonly models: ProbeEndpointResult;
    readonly usage: ProbeEndpointResult;
}
export declare function parseConnectionProbeInput(value: unknown): ConnectionProbeInput;
export declare function parseConnectionProbeResult(value: unknown): ConnectionProbeResult;
declare module '@deepseek-ai/dsh-typert-protocol' {
    interface TypertRemoteNamespaceMap {
        openkodoModels: {
            read(): Promise<RemoteResult<KodoModelCatalog>>;
            probe(input: ConnectionProbeInput): Promise<RemoteResult<ConnectionProbeResult>>;
        };
    }
}
export declare const modelsRemote: TypertRemoteContribution;
/** One spend window of the shared credit pool. */
export interface UsageWindow {
    status: 'ok' | 'rate-limited';
    /** Share of the window's cap already spent, 0..100. */
    percent: number;
    /** When the oldest spend in this rolling window ages out; absent while nothing has been spent. */
    resetsAt?: string;
    /** Credits spent in the window, when absolute amounts are known. */
    used?: number;
    /** The window's credit cap, when absolute amounts are known. */
    limit?: number;
}
/** A 5-hour request guardrail, scoped to one model when the gateway says so. */
export interface RequestWindow {
    model?: string;
    used: number;
    limit: number;
    percent: number;
    resetsAt?: string;
}
/** Credits the gateway reported for one finished request of an account. */
export interface KodoRequestCredits {
    /** Credits this request deducted, in US dollars. */
    used: number;
    /** Shared-pool balance after the request, in US dollars. */
    remaining: number;
    /** Model the gateway billed, when it names one. */
    model?: string;
    /** Gateway request id, for support diagnostics. */
    requestId?: string;
    /** Unix milliseconds when the response finished. */
    at: number;
}
export interface KodoUsage {
    /** Opaque Host identity for this endpoint/account; never a credential or its hash. */
    source?: string;
    lastSwitch?: KodoAccountSwitch;
    /** Plan display name reported by OpenKodo, e.g. `Pro`. */
    plan?: string;
    /** Plan code reported by OpenKodo, e.g. `pro`. */
    planCode?: string;
    /** Rolling 5-hour spend window. */
    rolling: UsageWindow;
    /** Rolling 7-day spend window. */
    weekly: UsageWindow;
    /** The current billing period's shared pool. */
    monthly: UsageWindow;
    /** Credits left in the shared pool, including wallet balance beyond the plan grant. */
    balance?: number;
    /** The 5-hour request guardrail with the largest share, when one is active. */
    requests?: RequestWindow;
    /** Every model-scoped 5-hour request guardrail the gateway reports. */
    modelWindows?: readonly RequestWindow[];
    /** Account-wide 5-hour request counters, when reported. */
    requests5h?: {
        used: number;
        limit: number;
    };
    /** When the monthly pool resets. */
    periodEnd?: string;
    /** Credits of the most recent finished request, when the gateway reported them. */
    lastRequest?: KodoRequestCredits;
    /**
     * The most recent request failure as structured facts, so the console can say
     * what happened — and whether retrying helps — without parsing a sentence.
     */
    lastFailure?: KodoLastFailure;
}
/** One recorded request failure, with the model that produced it. */
export interface KodoLastFailure extends KodoFailureFacts {
    /** Gateway model id of the refused request. */
    model: string;
    /** The provider-neutral failure code for that attempt. */
    code: string;
    /** Unix milliseconds when the failure was observed. */
    at: number;
}
export declare function parseAccountSwitch(value: unknown): KodoAccountSwitch;
/**
 * One request's failure, as structured facts rather than a formatted sentence.
 *
 * A reader diagnosing a failure needs the parts: what the gateway said, whether
 * retrying can help, when, and whether another account would. A single string
 * forces them to parse prose, so every surface that lists a failure reads the
 * fields and formats only what it shows.
 */
export interface KodoFailureFacts {
    /** Upstream HTTP status, when the gateway answered at all. */
    status?: number;
    /** The gateway's own error code, e.g. `provider_not_configured`. */
    upstreamCode?: string;
    /** The gateway's own message, redacted and truncated. */
    upstreamMessage?: string;
    /** Opaque request id, when the gateway reported one; the key to ask support with. */
    requestId?: string;
    /** Retrying the same request may succeed later. */
    retryable: boolean;
    /** When a retry may succeed, in Unix milliseconds; absent when unknown or not retryable. */
    retryAtMs?: number;
    /** The failure concerns the whole account, so another account may serve it. */
    accountScoped: boolean;
    /** The failure concerns this model only, so another model may serve it. */
    modelScoped: boolean;
    /** The provider behind the model is not configured upstream; retrying cannot help. */
    providerUnavailable: boolean;
}
/**
 * Validate one failure fact set off the wire.
 * @param value - the wire value.
 * @returns the validated facts.
 */
export declare function parseFailureFacts(value: unknown): KodoFailureFacts;
/**
 * Validate one recorded failure off the wire.
 * @param value - the wire value.
 * @returns the validated record.
 */
export declare function parseLastFailure(value: unknown): KodoLastFailure;
/**
 * Local usage history. *
 * The gateway reports what one request cost; nothing upstream keeps those
 * reports for consultation. They stay on this machine — under
 * `${DSH_HOME}/storages/dsh-openkodo/` — and the console aggregates them. No
 * field here is ever sent anywhere: the history is read by the plugin's own
 * page and nothing else.
 */
/** One finished request that reported its cost. */
export interface UsageHistoryEntry {
    /** Unix milliseconds when the response finished. */
    at: number;
    /** Credential reference of the account that served the request. */
    ref: string;
    /** Micro-credits this request deducted (1,000,000 = one US dollar). */
    used: number;
    /** Micro-credits left in the shared pool after the request. */
    remaining: number;
    /** Gateway model id, when the response named one. */
    model?: string;
    /**
     * The cost was derived from the response's token usage and the published
     * tariff, not reported by the gateway.
     *
     * A streamed answer advertises credit trailers upstream does not actually
     * send, so this marker is how the console can label a figure as an estimate
     * instead of presenting it as the gateway's own accounting.
     */
    estimated?: boolean;
}
/**
 * What the gateway said about one model it advertises but cannot serve.
 *
 * OpenKodo lists models in `/v1/models` before the upstream provider behind them
 * is wired up; the route then answers 503 for every request. The plugin records
 * that refusal per model so the console can explain it and the failure is not
 * retried as if it were transient.
 */
export interface KodoUnavailableModel {
    /** Gateway model id. */
    model: string;
    /** Upstream HTTP status of the refusal (503 while a provider is not configured). */
    status: number;
    /** The gateway's own reason, redacted and truncated. */
    reason: string;
    /** Unix milliseconds of the refusal the record came from. */
    at: number;
}
/** One day of spend, keyed by the reader's calendar day. */
export interface UsageHistoryDay {
    /** `YYYY-MM-DD` in the reader's timezone. */
    day: string;
    /** US dollars spent that day. */
    used: number;
    requests: number;
}
/** One model's share of the retained spend in the window. */
export interface UsageHistoryModel {
    /** Gateway model id; empty when the response named none. */
    model: string;
    used: number;
    requests: number;
}
/** One account's share of the retained spend in the window. */
export interface UsageHistoryAccount {
    ref: string;
    used: number;
    requests: number;
}
/** The aggregated history the console renders. */
export interface UsageHistory {
    /** Unix milliseconds of the oldest entry inside the window; 0 when empty. */
    since: number;
    /** Requests inside the window. */
    requests: number;
    /** US dollars spent inside the window. */
    used: number;
    /** One bucket per calendar day, oldest first, including empty days. */
    days: readonly UsageHistoryDay[];
    /** Models by spend, largest first. */
    models: readonly UsageHistoryModel[];
    /** Accounts by spend, largest first. */
    accounts: readonly UsageHistoryAccount[];
    /** How many entries the store still holds, inside and outside the window. */
    retained: number;
    /**
     * Requests inside the window whose cost was estimated from token usage rather
     * than reported by the gateway.
     *
     * A streamed answer advertises credit trailers the gateway does not send, so
     * these figures come from the published tariff. The console states the count
     * rather than presenting an estimate as the gateway's own accounting.
     */
    estimated: number;
    /**
     * Whether new spend is being recorded right now. False when the reader turned
     * the history off or set its retention to zero, so the page can explain an
     * empty chart instead of implying nothing was spent.
     */
    recording: boolean;
}
/** What the console asks for. */
export interface UsageHistoryQuery {
    /** How many calendar days to include, counting back from today. */
    days: number;
    /** Minutes to add to UTC to reach the reader's local time (the negation of `Date#getTimezoneOffset`). */
    tzOffsetMinutes: number;
}
/** Result of clearing the retained history. */
export interface HistoryClearResult {
    /** How many entries were dropped. */
    dropped: number;
}
/** Days the console may ask for. */
export declare const MIN_HISTORY_DAYS = 1;
export declare const MAX_HISTORY_DAYS = 365;
/** Days retained on disk before an entry ages out. */
export declare const DEFAULT_HISTORY_RETENTION_DAYS = 30;
/** Retained entries cap; a busy account still keeps months. */
export declare const MAX_HISTORY_ENTRIES = 20000;
/** The file is bounded independently of the entry count. */
export declare const MAX_HISTORY_BYTES: number;
/**
 * Clamp a requested day count into the supported range.
 * @param value - the requested count, possibly absent or nonsense.
 * @param fallback - what to use when the value is not finite.
 * @returns a whole number of days inside `[MIN_HISTORY_DAYS, MAX_HISTORY_DAYS]`.
 */
export declare function clampHistoryDays(value: number, fallback?: number): number;
/**
 * The calendar day an instant falls on, in an explicit offset.
 * @param at - unix milliseconds.
 * @param offsetMinutes - minutes added to UTC to reach local time.
 * @returns `YYYY-MM-DD`.
 */
export declare function historyDayKey(at: number, offsetMinutes: number): string;
/**
 * Drop entries outside the retention window, keeping the newest when the count
 * itself is over the cap.
 * @param entries - entries in any order.
 * @param now - unix milliseconds treated as "now".
 * @param retentionDays - how many days back to keep.
 * @returns the retained entries, oldest first.
 */
export declare function pruneHistory(entries: readonly UsageHistoryEntry[], now: number, retentionDays?: number): UsageHistoryEntry[];
/**
 * Aggregate retained entries into the shape the console draws.
 *
 * The window ends on today and counts back `days` calendar days in the reader's
 * offset, so a chart always ends on the current day and never spans a DST seam
 * twice.
 * @param entries - retained entries, in any order.
 * @param query - window and timezone.
 * @param now - unix milliseconds treated as "now".
 * @returns the aggregate, with empty days included so the axis never skips.
 */
export declare function summariseHistory(entries: readonly UsageHistoryEntry[], query: UsageHistoryQuery, now: number): UsageHistory;
/**
 * Validate one aggregate the host built. Shared with the client so a malformed
 * response surfaces as a typed error instead of a broken chart.
 * @param value - the wire value.
 * @returns the validated aggregate.
 */
export declare function parseUsageHistory(value: unknown): UsageHistory;
/**
 * Validate the result of clearing the history.
 * @param value - the wire value.
 * @returns the validated result.
 */
export declare function parseHistoryClearResult(value: unknown): HistoryClearResult;
/** Reject missing statistics rather than turning unavailable data into zero. */
export declare function parseKodoUsage(value: unknown): KodoUsage;
declare module '@deepseek-ai/dsh-typert-protocol' {
    interface RemoteErrorDetailsMap {
        'openkodo/usage-unavailable': {
            readonly retryable: boolean;
            readonly retainPrevious: boolean;
            readonly missingCredential?: true;
            /** Upstream HTTP status of a refused usage read, when the gateway answered. */
            readonly status?: number;
            readonly source?: string;
            readonly lastSwitch?: KodoAccountSwitch;
        };
    }
    interface TypertRemoteNamespaceMap {
        openkodoUsage: {
            read(): Promise<RemoteResult<KodoUsage>>;
            readAccount(ref: string): Promise<RemoteResult<KodoUsage>>;
        };
        openkodoHistory: {
            read(query: UsageHistoryQuery): Promise<RemoteResult<UsageHistory>>;
            clear(): Promise<RemoteResult<HistoryClearResult>>;
        };
    }
}
export declare const usageRemote: TypertRemoteContribution;
/** The retained usage history, read by the console's History tab. */
export declare const historyRemote: TypertRemoteContribution;
export type AccountCommand = {
    kind: 'add';
    id: string;
    name: string;
    key: string;
    plan?: KodoPlan;
} | {
    kind: 'remove';
    ref: string;
} | {
    kind: 'select';
    ref: string;
} | {
    kind: 'rename';
    ref: string;
    name: string;
} | {
    kind: 'replace-key';
    ref: string;
    key: string;
} | {
    kind: 'move';
    ref: string;
    toIndex: number;
} | {
    kind: 'auto-switch';
    value: boolean;
} | {
    kind: 'set-plan';
    ref: string;
    plan: KodoPlan;
};
export declare function parseAccountCommand(value: unknown): AccountCommand;
declare module '@deepseek-ai/dsh-typert-protocol' {
    interface TypertRemoteNamespaceMap {
        openkodoAccounts: {
            execute(command: AccountCommand): Promise<RemoteResult<SettingsWriteResult>>;
            readSession(sessionId: string): Promise<RemoteResult<KodoSessionAccount>>;
            selectSession(sessionId: string, ref: string): Promise<RemoteResult<KodoSessionAccount>>;
        };
    }
}
export interface KodoSessionAccount {
    ref: string;
    notice?: KodoAccountSwitch;
}
export declare const accountsRemote: TypertRemoteContribution;
export type SettingsWriteResult = 'applied' | 'rejected' | 'unknown';
/** A registry owns one contribution per package; mount all plugin endpoints together. */
export declare const kodoRemote: TypertRemoteContribution;
/** Default image budgets, overridable through the adapter configuration. */
export declare const DEFAULT_MAX_REQUEST_IMAGE_BYTES: number;
export declare const DEFAULT_REQUEST_IMAGE_PIXEL_BUDGET: number;
export declare const DEFAULT_REQUEST_IMAGE_MAX_BYTES: number;
