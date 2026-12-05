/**
 * Per-request credit observation.
 *
 * OpenKodo reports what one response cost in `X-OpenKodo-Credits-*-Micros`:
 * response headers on a non-streaming answer, and HTTP trailers on a stream.
 * The WHATWG fetch the SDK calls does not expose trailers, so inference requests
 * travel through undici's dispatcher API, whose response carries both, and are
 * handed back to the SDK as a standard `Response`.
 */
import { request as undiciRequest, type Dispatcher } from 'undici'

/** Credits the gateway reported for one response, in micro-credits. */
export interface RequestCreditMicros {
  /** Micro-credits this request deducted (1,000,000 = one US dollar). */
  usedMicros: number
  /** Micro-credits left in the shared pool after the request. */
  remainingMicros: number
  model?: string
  requestId?: string
  /** Unix milliseconds when the response finished. */
  at: number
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
  estimated?: boolean
}

const USED = 'x-openkodo-credits-used-micros'
const REMAINING = 'x-openkodo-credits-remaining-micros'
const MODEL = 'x-openkodo-model'
const REQUEST_ID = 'x-openkodo-request-id'

type HeaderValue = string | string[] | null | undefined

/** A body type undici's dispatcher cannot carry without a conversion. */
const UNSUPPORTED_BODY: unique symbol = Symbol('unsupported request body')

function first(value: HeaderValue): string | undefined {
  if (Array.isArray(value)) return value[0]
  return typeof value === 'string' ? value : undefined
}

function micros(value: HeaderValue): number | undefined {
  const raw = first(value)?.trim()
  if (raw === undefined || !/^\d+$/.test(raw)) return undefined
  const parsed = Number(raw)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined
}

function label(value: HeaderValue, max: number): string | undefined {
  const raw = first(value)?.trim()
  if (raw === undefined || raw.length === 0 || raw.length > max || /[\u0000-\u001f\u007f]/.test(raw)) return undefined
  return raw
}

/**
 * Read the credit fields one response reported, preferring trailers over headers.
 * @param read - one name's value; headers and trailers both answer in lower case.
 * @returns the report, or undefined while either amount is unreadable.
 */
function creditsOf(read: (name: string) => HeaderValue): RequestCreditMicros | undefined {
  const usedMicros = micros(read(USED))
  const remainingMicros = micros(read(REMAINING))
  if (usedMicros === undefined || remainingMicros === undefined) return undefined
  const credits: RequestCreditMicros = { usedMicros, remainingMicros, at: Date.now() }
  const model = label(read(MODEL), 128)
  if (model !== undefined) credits.model = model
  const requestId = label(read(REQUEST_ID), 128)
  if (requestId !== undefined) credits.requestId = requestId
  return credits
}

/** `fetch`-compatible signature, narrowed to the shape the SDK actually calls. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

/**
 * Convert the SDK's request body when undici accepts it.
 * @param init - the request init.
 * @returns the body undici takes, or {@link UNSUPPORTED_BODY} to stay on fetch.
 */
function requestBodyOf(init: RequestInit | undefined): string | Uint8Array | null | typeof UNSUPPORTED_BODY {
  const body = init?.body
  if (body === undefined || body === null) return null
  if (typeof body === 'string') return body
  if (body instanceof URLSearchParams) return body.toString()
  if (body instanceof Uint8Array) return body
  // ReadableStream, Blob and FormData stay on the plain fetch path.
  return UNSUPPORTED_BODY
}

/** Statuses whose Response may not carry a body. */
const NULL_BODY_STATUS = new Set([101, 204, 205, 304])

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
export function creditObservingFetch(
  base: FetchLike,
  dispatcher: () => Dispatcher | undefined,
  onCredits: (credits: RequestCreditMicros) => void,
): FetchLike {
  return async (input, init) => {
    if (input instanceof Request) return base(input, init)
    const url = input instanceof URL ? input.href : input
    if (!/^https?:\/\//i.test(url)) return base(input, init)
    const body = requestBodyOf(init)
    if (body === UNSUPPORTED_BODY) return base(input, init)
    const headers = new Headers(init?.headers)
    // The dispatcher API does not decode: ask for the identity transfer coding.
    if (!headers.has('accept-encoding')) headers.set('accept-encoding', 'identity')
    let data: Awaited<ReturnType<typeof undiciRequest>>
    try {
      data = await undiciRequest(url, {
        method: (init?.method ?? 'GET') as Dispatcher.HttpMethod,
        headers: Object.fromEntries(headers.entries()),
        body,
        signal: init?.signal ?? undefined,
        dispatcher: dispatcher(),
        // The plugin owns every deadline; undici's own limits would only race them.
        headersTimeout: null,
        bodyTimeout: null,
      })
    } catch (error) {
      // Keep the SDK's error contract: fetch reports transport faults as TypeError.
      if (error instanceof TypeError) throw error
      throw new TypeError('fetch failed', { cause: error })
    }
    const trailers = data.trailers
    let emitted = false
    const emit = (): void => {
      if (emitted) return
      const credits = creditsOf(name => trailers[name] ?? data.headers[name])
      if (credits === undefined) return
      emitted = true
      try { onCredits(credits) } catch { /* A diagnostic observer must not fail the request. */ }
    }
    if (NULL_BODY_STATUS.has(data.statusCode)) {
      emit()
      return new Response(null, {
        status: data.statusCode, statusText: data.statusText,
        headers: data.headers as unknown as HeadersInit,
      })
    }
    // A buffered answer may already carry the values as headers; a stream reports
    // them when its body ends, so this early call is a no-op there.
    emit()
    let iterator: AsyncIterator<Buffer> | undefined
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        iterator ??= data.body[Symbol.asyncIterator]()
        try {
          const { done, value } = await iterator.next()
          if (done) {
            emit()
            controller.close()
            return
          }
          controller.enqueue(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
        } catch (error) {
          emit()
          controller.error(error)
        }
      },
      cancel(reason) {
        data.body.destroy(reason instanceof Error ? reason : undefined)
      },
    })
    return new Response(stream, {
      status: data.statusCode, statusText: data.statusText,
      headers: data.headers as unknown as HeadersInit,
    })
  }
}
