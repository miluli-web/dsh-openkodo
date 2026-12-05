/**
 * Per-request credit observation.
 *
 * OpenKodo reports what one response cost in `X-OpenKodo-Credits-*-Micros`:
 * response headers on a non-streaming answer, and HTTP trailers on a stream.
 * The WHATWG fetch the SDK calls does not expose trailers, so inference requests
 * travel through undici's dispatcher API, whose response carries both, and are
 * handed back to the SDK as a standard `Response`.
 */
import { type Dispatcher } from 'undici';
/** Credits the gateway reported for one response, in micro-credits. */
export interface RequestCreditMicros {
    /** Micro-credits this request deducted (1,000,000 = one US dollar). */
    usedMicros: number;
    /** Micro-credits left in the shared pool after the request. */
    remainingMicros: number;
    model?: string;
    requestId?: string;
    /** Unix milliseconds when the response finished. */
    at: number;
    /**
     * `used` was derived from the response's token usage and the published tariff
     * rather than reported by the gateway.
     *
     * The streamed fast path is the reason this exists: the gateway advertises
     * `trailer: X-Openkodo-Credits-*-Micros` on a stream but, measured on the wire,
     * closes the chunked body with an empty trailer block — the credits never
     * arrive. Only a non-streaming answer carries them as headers. The estimator
     * keeps the History tab and the balance usable until upstream starts sending
     * what it advertises.
     */
    estimated?: boolean;
}
/** `fetch`-compatible signature, narrowed to the shape the SDK actually calls. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
/**
 * Wrap a fetch so each accepted response reports its credit headers or trailers.
 *
 * The wrapper only takes over requests whose URL, method and body undici can
 * carry; anything else (a `Request` object, an unsupported body, a non-HTTP URL)
 * goes to `base` untouched, before anything is sent. Trailer values arrive when
 * the body ends, so a streamed response reports from the stream itself.
 * @param base - the fetch the SDK would have used.
 * @param dispatcher - the proxy dispatcher, read per request so a settings change applies.
 * @param onCredits - receives one report per usable response.
 * @returns a fetch-compatible function.
 */
export declare function creditObservingFetch(base: FetchLike, dispatcher: () => Dispatcher | undefined, onCredits: (credits: RequestCreditMicros) => void): FetchLike;
