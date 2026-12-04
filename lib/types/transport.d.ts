/** Proxy and HTTP transport, cancellation, bounded reads and redacted errors. */
import { buildConnector, type Dispatcher } from 'undici';
/** Cancel a wait even when an external service does not observe its signal. */
export declare function waitWithSignal<T>(work: () => PromiseLike<T>, signal?: AbortSignal): Promise<T>;
/**
 * Give a connector the proxy host without the brackets `URL.hostname` keeps
 * around IPv6 literals. They are URL syntax: the resolver rejects `[::1]` as a
 * name (`ENOTFOUND` on Linux and macOS).
 */
export declare function bareHostConnector(connector: buildConnector.connector): buildConnector.connector;
/** Per-mount transport. Fetch closures retain their address across settings changes. */
export declare class ProxyTransport {
    private current;
    private readonly retired;
    private disposed;
    forProxy(raw?: string): typeof globalThis.fetch | undefined;
    /**
     * The dispatcher a proxy address resolves to, created on first use.
     *
     * The credits path drives undici's dispatcher API directly, so it needs the
     * same pooled agent the fetch path uses; sharing it keeps one connection pool
     * and one retirement path per address.
     * @param raw - the configured proxy URL; blank selects the direct transport.
     * @returns the dispatcher, or undefined for the direct transport.
     */
    dispatcherFor(raw?: string): Dispatcher | undefined;
    /** Close replaced pools after their in-flight response bodies have finished. */
    private retire;
    /** Unloading the mount cancels remaining requests and releases every pool. */
    dispose(): Promise<void>;
}
/** Describe transport failures without echoing credentials or upstream response text. */
export declare function transportFailure(error: unknown): string;
/** Keep the endpoint useful in diagnostics without user information or query secrets. */
export declare function diagnosticURL(raw: string): string;
/** The caller's signal covers both attempts, the retry delay, and all response reads. */
export declare function fetchJsonResponse(url: string, init: RequestInit, maxBytes: number, encoding?: 'identity' | 'gzip', fetcher?: typeof globalThis.fetch, readError?: (response: Response) => Promise<unknown>): Promise<{
    response: Response;
    body: unknown;
}>;
/** Fetch normally decodes HTTP; only negotiated gzip may recover a raw gzip body (#7). */
export declare function readJsonResponse(response: Response, maxBytes: number, options?: {
    gzip?: boolean;
    signal?: AbortSignal | null;
}): Promise<unknown>;
interface GatewayContextBudget {
    contextWindow?: number;
    maxTokens?: number;
    estimatedContextTokens?: number;
}
/**
 * Classify one failed OpenKodo response into the harness failure vocabulary.
 *
 * OpenKodo documents its own status contract: 401 is a rejected credential, 402
 * (`insufficient_credits`, `subscription_required`) is an exhausted account and
 * must never degrade into a model permission, 403 (`model_not_in_plan`) is
 * scoped to the requested model and therefore rejects no key, 404 names an
 * unknown model, 429 is the 5-hour limit or concurrency, and every 5xx is an
 * upstream failure. A rejected request body (400/413/422) is invalid unless the
 * provider says the context window was exceeded.
 * @param status - the HTTP status of the failed response.
 * @param body - the raw response body, read for context-overflow evidence only.
 * @param fallback - the SDK's own classification, used when the status says nothing.
 * @param budget - request capacities used to recognize opaque overflow rejections.
 * @returns the provider-neutral failure code.
 */
export declare function classifyKodoError(status: number, body: string, fallback: string, budget?: GatewayContextBudget): string;
/**
 * Parse delta-seconds or an HTTP-date `Retry-After`, accounting for a server
 * clock when the response supplies one.
 * @param value - the raw `Retry-After` header value, or null when absent.
 * @param now - the local clock in milliseconds.
 * @param serverDate - the response `Date` header, when present.
 * @returns the absolute deadline in milliseconds, or undefined when unusable.
 */
export declare function retryAfterDeadline(value: string | null, now?: number, serverDate?: string | null): number | undefined;
export declare class GatewayDiagnostics {
    private readonly options;
    private retryAt;
    private transportFailed;
    private evidence;
    private code;
    private readonly secrets;
    constructor(options: GatewayContextBudget & {
        provider: string;
        model: string;
        apiKey: string;
        proxyURL?: string;
        fetch?: typeof globalThis.fetch;
    });
    private redact;
    readonly fetch: typeof globalThis.fetch;
    failureCode(fallback: string): Promise<string>;
    /** Upstream retry deadline consumed by the host retry policy and key cooldown. */
    retryDeadline(): number | undefined;
    /** Whether the request never produced an HTTP response at all. */
    get transportFailure(): boolean;
    failureMessage(original: string): Promise<string>;
}
interface UsageErrorOptions {
    apiKey: string;
    baseURL: string;
    proxyURL: string;
    signal: AbortSignal;
}
/** Read only diagnostic text; a slow/broken error body cannot hide its HTTP status. */
export declare function readUsageError(response: Response, options: UsageErrorOptions): Promise<string | undefined>;
export {};
