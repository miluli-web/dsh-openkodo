/**
 * Structured failure facts.
 *
 * A failure used to arrive as one formatted sentence, which forced every surface
 * to re-parse prose to answer "can I retry, and when". These tests pin the parts:
 * the status and upstream code, the request id a support ticket quotes, whether a
 * retry can help, and whether the account or only the model is implicated.
 */
import { describe, expect, it } from 'vitest'
import { parseFailureFacts, parseLastFailure, parseKodoUsage } from '../src/contracts.ts'

describe('failure facts', () => {
  it('accepts a complete record', () => {
    const facts = parseFailureFacts({
      status: 503, upstreamCode: 'provider_not_configured', upstreamMessage: 'The anthropic provider is not configured yet.',
      requestId: 'req_01H', retryable: false, accountScoped: false, modelScoped: true, providerUnavailable: true,
    })
    expect(facts).toEqual({
      status: 503, upstreamCode: 'provider_not_configured', upstreamMessage: 'The anthropic provider is not configured yet.',
      requestId: 'req_01H', retryable: false, accountScoped: false, modelScoped: true, providerUnavailable: true,
    })
  })

  it('keeps the retry deadline only when it is a real instant', () => {
    const base = { retryable: true, accountScoped: true, modelScoped: false, providerUnavailable: false }
    expect(parseFailureFacts({ ...base, retryAtMs: 1_796_000_000_000 }).retryAtMs).toBe(1_796_000_000_000)
    expect(parseFailureFacts(base)).not.toHaveProperty('retryAtMs')
    expect(() => parseFailureFacts({ ...base, retryAtMs: -1 })).toThrow()
  })

  it('rejects an incomplete or malformed record', () => {
    expect(() => parseFailureFacts(null)).toThrow()
    expect(() => parseFailureFacts({ retryable: true })).toThrow()
    // The four booleans are the contract: without them nothing can be decided.
    expect(() => parseFailureFacts({ retryable: 'yes', accountScoped: false, modelScoped: false, providerUnavailable: false })).toThrow()
    expect(() => parseFailureFacts({ retryable: true, accountScoped: true, modelScoped: true, providerUnavailable: false, status: 99 })).toThrow()
    expect(() => parseFailureFacts({ retryable: true, accountScoped: true, modelScoped: true, providerUnavailable: false, requestId: '' })).toThrow()
  })

  it('round-trips through the usage reading', () => {
    const usage = parseKodoUsage({
      rolling: { status: 'ok', percent: 1, limit: 25, used: 0.25 },
      weekly: { status: 'ok', percent: 1, limit: 50, used: 0.5 },
      monthly: { status: 'ok', percent: 1, limit: 100, used: 1 },
      lastFailure: {
        model: 'claude-haiku-5-5', code: 'MODEL_UNSUPPORTED', at: 1_796_000_000_000,
        status: 503, retryable: false, accountScoped: false, modelScoped: true, providerUnavailable: true,
        requestId: 'req_01H',
      },
    })
    expect(usage.lastFailure).toMatchObject({
      model: 'claude-haiku-5-5', code: 'MODEL_UNSUPPORTED', status: 503,
      retryable: false, modelScoped: true, providerUnavailable: true, requestId: 'req_01H',
    })
  })

  it('rejects a recorded failure without a model, code or instant', () => {
    const facts = { retryable: true, accountScoped: true, modelScoped: false, providerUnavailable: false }
    expect(() => parseLastFailure({ ...facts, code: 'X', at: 1 })).toThrow()
    expect(() => parseLastFailure({ ...facts, model: 'm', at: 1 })).toThrow()
    expect(() => parseLastFailure({ ...facts, model: 'm', code: 'X' })).toThrow()
    expect(parseLastFailure({ ...facts, model: 'm', code: 'X', at: 1 })).toMatchObject({ model: 'm', code: 'X', at: 1 })
  })
})
