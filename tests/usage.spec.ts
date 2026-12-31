import { describe, afterEach, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib'
import { Context } from '@deepseek-ai/cordis'
import { KodoUsageService, USAGE_MIN_INTERVAL_MS } from '../src/accounts.ts'
import { parseKodoUsage } from '../src/contracts.ts'
import { readOpenKodoUsage } from '../src/usage.ts'
import { fetchJsonResponse, readUsageError } from '../src/transport.ts'
import { mountRemotes, invokeRemote } from './support/host.ts'
import { usageBody, walletUsageBody } from './support/data.ts'

describe('OpenKodo usage mapping', () => {
  it('turns micro-USD windows into credits, percents and rolling reset times', () => {
    expect(readOpenKodoUsage(usageBody())).toEqual({
      rolling: { status: 'ok', percent: 25, used: 12.5, limit: 50, resetsAt: '2026-11-20T07:00:00.000Z' },
      weekly: { status: 'ok', percent: 40, used: 40, limit: 100, resetsAt: '2026-11-25T02:00:00.000Z' },
      monthly: { status: 'ok', percent: 25, used: 62.5, limit: 250, resetsAt: '2026-12-01T00:00:00.000Z' },
      balance: 187.5,
      periodEnd: '2026-12-01T00:00:00.000Z',
      plan: 'Pro',
      planCode: 'pro',
      requests: { model: 'deepseek-v4.1-flash', used: 120, limit: 500, percent: 24, resetsAt: '2026-11-20T07:00:00.000Z' },
      modelWindows: [{ model: 'deepseek-v4.1-flash', used: 120, limit: 500, percent: 24, resetsAt: '2026-11-20T07:00:00.000Z' }],
      requests5h: { used: 120, limit: 500 },
      // The period totals the console's summary row reads.
      period: { requests: 1_200, inputTokens: 1_000_000, outputTokens: 200_000 },
    })
  })

  it('uses authoritative percentages and fixed reset timestamps, including empty windows', () => {
    const result = readOpenKodoUsage(usageBody({ plan_used_pct: 61.2, window_5h_used_pct: 0, window_7d_used_pct: 100,
      resets_5h_at: '2027-01-01T07:00:00Z', resets_7d_at: '2027-01-04T00:00:00Z' }))
    expect(result.monthly).toMatchObject({ percent: 61.2, reportedShare: true, status: 'ok' })
    expect(result.rolling).toMatchObject({ percent: 0, reportedShare: true, resetsAt: '2027-01-01T07:00:00.000Z' })
    expect(result.weekly).toMatchObject({ percent: 100, reportedShare: true, status: 'rate-limited', resetsAt: '2027-01-04T00:00:00.000Z' })
    expect(result.requests?.resetsAt).toBe(result.rolling.resetsAt)
    expect(parseKodoUsage(result)).toEqual(result)
  })

  it('falls back to legacy windows when modern values are malformed', () => {
    const usage = readOpenKodoUsage(usageBody({ plan_used_pct: -1, window_5h_used_pct: '80', window_7d_used_pct: 101, resets_5h_at: 'bad' }))
    expect(usage.rolling).toMatchObject({ percent: 25, resetsAt: '2026-11-20T07:00:00.000Z' })
    expect(usage.rolling.reportedShare).toBeUndefined()
    expect(usage.weekly.percent).toBe(40)
    expect(usage.monthly.percent).toBe(25)
  })

  it('marks an exhausted window as rate-limited and clamps a percent above its cap', () => {
    const usage = readOpenKodoUsage(usageBody({ cost_5h_micros: 60_000_000 }))
    expect(usage.rolling).toMatchObject({ status: 'rate-limited', percent: 100, used: 60, limit: 50 })
    expect(readOpenKodoUsage(usageBody({ credits_remaining_micros: 0 })).monthly).toMatchObject({ status: 'rate-limited', percent: 100 })
  })

  it('omits a reset time while a rolling window has spent nothing', () => {
    const usage = readOpenKodoUsage(usageBody({ oldest_5h: undefined, oldest_7d: undefined, cost_5h_micros: 0, cost_7d_micros: 0 }))
    expect(usage.rolling).toEqual({ status: 'ok', percent: 0, used: 0, limit: 50 })
    expect(usage.weekly).toEqual({ status: 'ok', percent: 0, used: 0, limit: 100 })
    expect(usage.requests?.resetsAt).toBeUndefined()
  })

  it('reads a wallet-only account as a balance instead of an empty pool', () => {
    expect(readOpenKodoUsage(walletUsageBody())).toEqual({
      rolling: { status: 'ok', percent: 0, used: 0, limit: 50 },
      weekly: { status: 'ok', percent: 0, used: 0, limit: 100 },
      monthly: { status: 'ok', percent: 0 },
      balance: 12.5,
      // Wallet usage still reports period totals.
      period: { requests: 1_200, inputTokens: 1_000_000, outputTokens: 200_000 },
    })
  })

  it('ignores unknown fields and unusable optional windows', () => {
    const usage = readOpenKodoUsage(usageBody({
      future_field: { anything: true },
      model_window: { model: 'deepseek-v4.1-flash', used: 120 },
      model_windows: [{ model: 'kimi-k3', used: 5, limit: 10 }, 'nope', null],
      requests_5h: -1,
    }))
    expect(usage.requests).toEqual({ model: 'kimi-k3', used: 5, limit: 10, percent: 50, resetsAt: '2026-11-20T07:00:00.000Z' })
    expect(usage.modelWindows).toHaveLength(1)
    expect(usage.requests5h).toBeUndefined()
    expect(usage).not.toHaveProperty('future_field')
  })

  it.each([
    ['not an object', 'nope'],
    ['an array', []],
    ['the remaining balance', { credits_remaining_micros: 1 }],
    ['the 5-hour cap', { credits_remaining_micros: 1, credits_per_5h_micros: 1 }],
    ['the 5-hour spend', { credits_remaining_micros: 1, credits_per_5h_micros: 1, cost_5h_micros: 1 }],
    ['the 7-day cap', { credits_remaining_micros: 1, credits_per_5h_micros: 1, cost_5h_micros: 1, credits_per_week_micros: 1 }],
    ['the 7-day spend', { credits_remaining_micros: 1, credits_per_5h_micros: 1, cost_5h_micros: 1, credits_per_week_micros: 1 }],
    ['a negative amount', { credits_remaining_micros: -1, credits_per_5h_micros: 1, cost_5h_micros: 1, credits_per_week_micros: 1, cost_7d_micros: 1 }],
  ])('fails when %s is missing instead of reading it as zero', (_label, body) => {
    expect(() => readOpenKodoUsage(body)).toThrow()
  })
})

describe('OpenKodo usage wire contract', () => {
  const usage = readOpenKodoUsage(usageBody())

  it('preserves request timing with bounded numeric counters', () => {
    const requestTiming = { model: 'flash', startedAt: 100, elapsedMs: 1250, firstOutputMs: 1000, accountAttempts: 1, state: 'stop' as const }
    expect(parseKodoUsage({ ...usage, requestTiming }).requestTiming).toEqual(requestTiming)
    expect(() => parseKodoUsage({ ...usage, requestTiming: { ...requestTiming, firstOutputMs: 2000 } })).toThrow()
    expect(() => parseKodoUsage({ ...usage, requestTiming: { ...requestTiming, accountAttempts: -1 } })).toThrow()
  })

  it('accepts the mapped response and keeps its source identity', () => {
    expect(parseKodoUsage({ ...usage, source: 'opaque-source' }).source).toBe('opaque-source')
    expect(parseKodoUsage(usage).rolling.percent).toBe(25)
  })

  it.each([
    null, {}, { ...usage, weekly: {} }, { ...usage, weekly: { status: 'ok', percent: NaN } },
    { ...usage, rolling: { status: 'ok', percent: 10, limit: 0 } },
    { ...usage, requests: { used: 1, limit: 0, percent: 0 } },
    { ...usage, modelWindows: 'nope' },
    { ...usage, requests5h: { used: -1, limit: 1 } },
    { ...usage, periodEnd: 'not a date' },
    { ...usage, source: '' },
  ])('rejects a malformed response %j', value => {
    expect(() => parseKodoUsage(value)).toThrow(/Invalid OpenKodo/)
  })

  it('rejects a window percentage outside 0..100 rather than rendering it raw', () => {
    for (const percent of [100.5, 5000, 1e308]) {
      expect(() => parseKodoUsage({ ...usage, rolling: { ...usage.rolling, percent } })).toThrow(/Invalid OpenKodo/)
    }
    expect(parseKodoUsage({ ...usage, rolling: { ...usage.rolling, percent: 100 } }).rolling.percent).toBe(100)
  })
})

describe('OpenKodo usage RPC', () => {
  const cleanups: Array<() => Promise<unknown>> = []

  afterEach(async () => { for (const close of cleanups.splice(0).reverse()) await close() })

  async function serve(handler: (request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse) => void) {
    const server = createServer(handler)
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    cleanups.push(() => new Promise<void>(resolve => server.close(() => resolve())))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('missing address')
    return `http://127.0.0.1:${address.port}`
  }

  async function host() {
    const ctx = new Context()
    cleanups.push(() => ctx.fiber.dispose())
    await mountRemotes(ctx)
    return ctx
  }

  /** Leave the per-account spacing window so the next read reaches upstream. */
  function leaveSpacingWindow(): void {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + USAGE_MIN_INTERVAL_MS + 1)
  }

  it('queries the plugin usage endpoint through the real Host RPC gateway and follows credential changes', async () => {
    const requests: Array<{ url?: string; auth?: string; encoding?: string }> = []
    let status = 200
    const origin = await serve((request, response) => {
      requests.push({ url: request.url, auth: request.headers.authorization, encoding: request.headers['accept-encoding'] })
      response.writeHead(status, { 'Content-Type': 'application/json' })
      const body = Buffer.from(JSON.stringify(status === 200 ? usageBody()
        : { error: { message: 'Invalid API key', credential: request.headers.authorization } }))
      // Simulate a host that loses Content-Encoding, with an upstream honoring identity.
      response.end(request.headers['accept-encoding'] === 'identity' ? body : brotliCompressSync(body))
    })
    const ctx = await host()
    let key = 'first-key'
    await ctx.plugin(KodoUsageService, { baseURL: () => `${origin}/v1`, resolveApiKey: async () => key })
    const read = () => invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} })
    const first = await read() as { source: string }
    expect(first).toMatchObject({ ...readOpenKodoUsage(usageBody()), source: expect.any(String) })
    key = 'second-key'
    const second = await read() as { source: string }
    expect(second.source).not.toBe(first.source)
    expect(requests).toEqual([
      { url: '/api/plugin/usage', auth: 'Bearer first-key', encoding: 'identity' },
      { url: '/api/plugin/usage', auth: 'Bearer second-key', encoding: 'identity' },
    ])
    status = 401
    leaveSpacingWindow()
    await expect(read()).rejects.toThrow('HTTP 401')
  })

  it('reads named accounts without switching the active account or exposing keys', async () => {
    const calls: string[] = []
    let status = 200
    const origin = await serve((request, response) => {
      calls.push(request.headers.authorization ?? '')
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(usageBody()))
    })
    const ctx = await host()
    const active = 'ACCOUNT_A'
    let backupKey = 'backup-private-key'
    await ctx.plugin(KodoUsageService, {
      baseURL: () => `${origin}/v1`, activeRef: () => active,
      accountRefs: () => ['ACCOUNT_A', 'ACCOUNT_B'],
      resolveApiKey: async ref => ref === 'ACCOUNT_B' ? backupKey : 'primary-private-key',
      lastSwitch: () => ({ fromRef: 'ACCOUNT_A', toRef: 'ACCOUNT_B', reason: 'credential', at: 1 }),
    })
    const readAccount = (ref: string) => invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'readAccount', args: { ref } })
    const first = await readAccount('ACCOUNT_A') as { source: string }
    const backup = await readAccount('ACCOUNT_B') as { source: string }
    expect(first.source).not.toBe(backup.source)
    backupKey = 'rotated-private-key'
    const rotated = await readAccount('ACCOUNT_B') as { source: string }
    expect(rotated.source).not.toBe(backup.source)
    expect(active).toBe('ACCOUNT_A')
    expect(calls).toEqual(['Bearer primary-private-key', 'Bearer backup-private-key', 'Bearer rotated-private-key'])
    await expect(readAccount('NOT_A_SAVED_ACCOUNT')).rejects.toMatchObject({ code: 'gateway/bad-request' })
    expect(calls).toHaveLength(3)
    expect(JSON.stringify([first, backup, rotated])).not.toContain('private-key')
    status = 401
    leaveSpacingWindow()
    await expect(invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} }))
      .rejects.toMatchObject({ details: { retainPrevious: false,
        lastSwitch: { fromRef: 'ACCOUNT_A', toRef: 'ACCOUNT_B', reason: 'credential', at: 1 } } })
  })

  it('spaces upstream reads to one per interval per account and shares an in-flight read', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    let reads = 0
    const origin = await serve((_request, response) => {
      reads += 1
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(usageBody()))
    })
    const ctx = await host()
    await ctx.plugin(KodoUsageService, { baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'fixture-key' })
    const read = () => invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} })
    const [a, b] = await Promise.all([read(), read()])
    expect(reads).toBe(1)
    expect((a as { source: string }).source).toBe((b as { source: string }).source)
    // Inside the interval the retained answer is reused without another call.
    expect(await read()).toEqual(a)
    expect(reads).toBe(1)
    vi.setSystemTime(Date.now() + USAGE_MIN_INTERVAL_MS + 1)
    await read()
    expect(reads).toBe(2)
  })

  it.each([
    { encoding: 'br', compress: brotliCompressSync },
    { encoding: 'gzip', compress: gzipSync },
    { encoding: 'deflate', compress: deflateSync },
  ])('reads $encoding usage decoded by fetch through Host RPC', async ({ encoding, compress }) => {
    const origin = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json', 'content-encoding': encoding })
      response.end(compress(Buffer.from(JSON.stringify(usageBody()))))
    })
    const ctx = await host()
    await ctx.plugin(KodoUsageService, { baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'fixture-key' })
    expect(await invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} }))
      .toMatchObject({ ...readOpenKodoUsage(usageBody()), source: expect.any(String) })
  })

  it.each([false, true])('bounds usage response bytes, compressed=%s', async compressed => {
    const body = Buffer.from(JSON.stringify({ ...usageBody(), padding: 'x'.repeat(1024 * 1024) }))
    const origin = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json', ...compressed ? { 'content-encoding': 'gzip' } : {} })
      response.end(compressed ? gzipSync(body) : body)
    })
    const ctx = await host()
    await ctx.plugin(KodoUsageService, { baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'fixture-key' })
    await expect(invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} })).rejects.toThrow(/exceeds.*byte limit/)
  })

  it('preserves the latest Host dispatch diagnostics through an unavailable usage RPC without fabricating quota', async () => {
    const origin = await serve((_request, response) => {
      response.writeHead(503, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ error: { message: 'Usage unavailable' } }))
    })
    const ctx = await host()
    const requestTiming = { model: 'fixture-model', state: 'error' as const, startedAt: 100, elapsedMs: 2200, accountAttempts: 2, firstOutputMs: 150 }
    const lastFailure = { model: 'fixture-model', code: 'SERVER', at: 2300, retryable: true, accountScoped: false, modelScoped: false, providerUnavailable: false }
    await ctx.plugin(KodoUsageService, {
      baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'fixture-key',
      requestTiming: () => requestTiming, lastFailure: () => lastFailure, accountRefs: () => ['ACCOUNT_A'],
      activeRef: () => 'ACCOUNT_A',
    })
    const error = await invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} }).catch(error => error)
    expect(error).toMatchObject({ code: 'openkodo/usage-unavailable', details: { requestTiming, lastFailure, status: 503 } })
    expect(JSON.stringify(error)).not.toContain('fixture-key')
    expect(error.details).not.toHaveProperty('monthly')
    leaveSpacingWindow()
    const accountError = await invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'readAccount', args: { ref: 'ACCOUNT_A' } }).catch(error => error)
    expect(accountError.details).not.toHaveProperty('requestTiming')
  })

  it('fails on missing statistics instead of publishing zero', async () => {
    const origin = await serve((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ api_version: 1, credits_remaining_micros: 1_000_000 }))
    })
    const ctx = await host()
    await ctx.plugin(KodoUsageService, { baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'fixture-key' })
    await expect(invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} }))
      .rejects.toMatchObject({ code: 'openkodo/usage-unavailable', message: 'Invalid OpenKodo usage response',
        details: { retainPrevious: false, retryable: true } })
  })

  it('keeps safe network diagnostics and account identity without retaining another account', async () => {
    let mode: 'ok' | 'reset' | 'reset-once' | 'unauthorized' = 'ok'
    let requests = 0
    const origin = await serve((request, response) => {
      requests++
      if (mode === 'reset' || mode === 'reset-once') {
        if (mode === 'reset-once') mode = 'ok'
        request.socket.destroy()
        return
      }
      response.writeHead(mode === 'unauthorized' ? 401 : 200, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(mode === 'unauthorized'
        ? { error: { message: 'Account access denied', credential: request.headers.authorization } } : usageBody()))
    })
    const ctx = await host()
    let key: string | undefined = 'private-account-one'
    let credentialError = false
    let baseURL = `${origin}/v1`
    await ctx.plugin(KodoUsageService, { baseURL: () => baseURL, resolveApiKey: async () => {
      if (credentialError) throw Object.assign(new Error('private account credential detail'), { code: 'MISSING_CREDENTIAL' })
      return key
    } })
    const read = () => invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} })
    const first = await read() as { source: string }
    expect(first.source).toEqual(expect.any(String))
    mode = 'reset-once'
    expect(await read()).toEqual(first)
    // A dropped connection is retried once by the bounded reader.
    leaveSpacingWindow()
    mode = 'reset'
    const failed = await read().catch((error: unknown) => error)
    expect(failed).toMatchObject({ code: 'openkodo/usage-unavailable',
      message: expect.stringContaining('network error'),
      details: { retainPrevious: true, retryable: true, source: first.source } })
    key = 'private-account-two'
    leaveSpacingWindow()
    const changed = await read().catch((error: unknown) => error)
    expect(changed).toMatchObject({ details: { source: expect.any(String) } })
    expect((changed as { details: { source: string } }).details.source).not.toBe(first.source)
    mode = 'ok'
    leaveSpacingWindow()
    const second = await read() as { source: string }
    baseURL = `${origin}/other`
    const other = await read() as { source: string }
    expect(other.source).not.toBe(second.source)
    mode = 'unauthorized'
    leaveSpacingWindow()
    const count = requests
    await expect(read()).rejects.toMatchObject({ code: 'openkodo/usage-unavailable',
      message: 'OpenKodo usage unavailable (HTTP 401). Check your API key and OpenKodo plan permissions. Upstream: Account access denied',
      details: { retainPrevious: false, retryable: false, status: 401, source: other.source } })
    expect(requests - count).toBe(1)
    key = undefined
    await expect(read()).rejects.toMatchObject({ details: { retainPrevious: false, retryable: false } })
    expect(requests - count).toBe(1)
    credentialError = true
    await expect(read()).rejects.toMatchObject({ code: 'openkodo/usage-unavailable',
      message: 'OpenKodo API key is not configured',
      details: { retainPrevious: false, retryable: false, missingCredential: true } })
    expect(JSON.stringify([first, second, other, failed, changed])).not.toMatch(/private-account|private account/)
  })

  it.each([
    { status: 403, body: { error: { type: 'PermissionError', message: 'OpenKodo plan is inactive', apiKey: 'private-usage-key' } },
      reason: 'OpenKodo plan is inactive', temporary: false },
    { status: 401, body: { error: { data: { message: 'Invalid API key: private-usage-key' } } },
      reason: 'Invalid API key: [REDACTED]', temporary: false },
    { status: 402, body: { error: { message: '额度已用完。', code: 'insufficient_credits' } },
      reason: '额度已用完。', temporary: false },
    { status: 429, body: { error: 'Rate limit reached', token: 'unrelated-private-token' },
      reason: 'Rate limit reached', temporary: true },
    { status: 503, body: { message: 'Gateway temporarily unavailable', headers: { authorization: 'private-usage-key' } },
      reason: 'Gateway temporarily unavailable', temporary: true },
  ])('preserves a safe upstream reason for HTTP $status through both usage RPCs without retrying', async ({ status, body, reason, temporary }) => {
    let requests = 0
    const origin = await serve((_request, response) => {
      requests++
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(body))
    })
    const ctx = await host()
    await ctx.plugin(KodoUsageService, {
      baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'private-usage-key',
      activeRef: () => 'ACCOUNT_A', accountRefs: () => ['ACCOUNT_A'],
    })
    for (const method of ['read', 'readAccount']) {
      // Both RPCs read the same account, so the second one waits for the spacing window.
      if (method === 'readAccount') leaveSpacingWindow()
      const error = await invokeRemote(ctx, { namespace: 'openkodoUsage', method,
        args: method === 'read' ? {} : { ref: 'ACCOUNT_A' } }).catch((error: unknown) => error)
      expect(error).toMatchObject({ code: 'openkodo/usage-unavailable',
        message: expect.stringContaining(`Upstream: ${reason}`),
        details: { retryable: temporary, retainPrevious: temporary, status, source: expect.any(String) } })
      const serialized = JSON.stringify({ ...error as object, message: (error as Error).message })
      expect(serialized).toContain(`HTTP ${status}`)
      expect(serialized.includes('Check your API key and OpenKodo plan permissions.')).toBe(status === 401 || status === 403)
      expect(serialized.includes('The account is out of credits')).toBe(status === 402)
      expect(serialized.includes('The 5-hour limit or the concurrency cap was reached')).toBe(status === 429)
      expect(serialized).not.toMatch(/private-usage-key|unrelated-private-token|credential|authorization/)
    }
    expect(requests).toBe(2)
  })

  it('keeps HTTP 403 and its guidance when the upstream provides no usable reason', async () => {
    const origin = await serve((_request, response) => { response.writeHead(403); response.end('{"error":broken}') })
    const ctx = await host()
    await ctx.plugin(KodoUsageService, {
      baseURL: () => `${origin}/v1`, resolveApiKey: async () => 'private-usage-key',
    })
    await expect(invokeRemote(ctx, { namespace: 'openkodoUsage', method: 'read', args: {} }))
      .rejects.toMatchObject({ message: 'OpenKodo usage unavailable (HTTP 403). Check your API key and OpenKodo plan permissions.',
        details: { retryable: false, retainPrevious: false } })
  })
})

describe('safe upstream reasons', () => {
  const options = () => ({ apiKey: 'private-usage-key', baseURL: 'https://gateway.invalid/v1', proxyURL: '',
    signal: AbortSignal.timeout(2000) })

  it.each([
    { body: '{"error":{"message":"OpenKodo access denied","key":"do-not-expose"}}', reason: 'OpenKodo access denied' },
    { body: '{"error":{"type":"PermissionError"}}', reason: 'PermissionError' },
    { body: '{"detail":"No active OpenKodo plan"}', reason: 'No active OpenKodo plan' },
    { body: 'Forbidden: OpenKodo plan required', reason: 'Forbidden: OpenKodo plan required' },
    { body: '<html><head><style>private style</style></head><body><h1>Access denied</h1><script>private script</script></body></html>', reason: 'Access denied' },
    { body: '', reason: undefined },
    { body: '{"error":broken,"key":"do-not-expose"}', reason: undefined },
    { body: '{"request":{"authorization":"do-not-expose"}}', reason: undefined },
  ])('extracts a usage error reason from $body', async ({ body, reason }) => {
    await expect(readUsageError(new Response(body), options())).resolves.toBe(reason)
  })

  it('redacts API keys, escaped/encoded credentials, proxy authentication, and credential fields', async () => {
    const apiKey = 'private-"key\\value'
    const proxyPassword = 'proxy"password'
    const basicAuth = Buffer.from(`proxy-user:${proxyPassword}`).toString('base64')
    const message = `Access denied: ${apiKey}; ${JSON.stringify(apiKey).slice(1, -1)}; ${encodeURIComponent(apiKey)}; `
      + `${proxyPassword}; proxy%22password; ${basicAuth}; base-password; `
      + 'Bearer unknown-token; token=unknown-token; api_key="unknown-key"; '
      + 'https://other-user:other-password@edge.invalid/usage?access_token=query-secret#fragment-secret'
    const result = await readUsageError(Response.json({ error: { message }, key: 'unselected-secret' }), {
      ...options(), apiKey, baseURL: 'https://base-user:base-password@gateway.invalid/v1',
      proxyURL: 'http://proxy-user:proxy%22password@proxy.invalid',
    })
    expect(result).toContain('Access denied: [REDACTED]')
    expect(result).toContain('https://edge.invalid/usage')
    for (const secret of [apiKey, proxyPassword, 'proxy%22password', basicAuth, 'base-password',
      'unknown-token', 'unknown-key', 'other-user', 'other-password', 'query-secret', 'fragment-secret', 'unselected-secret']) {
      expect(result).not.toContain(secret)
    }
  })

  it('cancels an oversized body and redacts a key crossing the byte limit', async () => {
    const cancel = vi.fn()
    let reads = 0
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        reads++
        controller.enqueue(Buffer.from(' '.repeat(16 * 1024 - 5) + 'private-usage-key'))
      }, cancel,
    }, { highWaterMark: 0 })
    const result = await readUsageError(new Response(body), options())
    expect(cancel).toHaveBeenCalledOnce()
    expect(reads).toBe(1)
    expect(result).toBe('[REDACTED]…')
  })

  it('redacts authentication headers and cookie values embedded in an upstream reason', async () => {
    const message = 'Permission denied\nCookie: sid=private-cookie; second=another-private-cookie\n'
      + 'Authorization: Bearer unrelated-token\npassword="private\\\"password"\napi_key=unrelated-key'
    const result = await readUsageError(Response.json({ error: { message } }), options())
    expect(result).toContain('Permission denied')
    expect(result).not.toMatch(/private-cookie|another-private-cookie|unrelated-token|private|password"|unrelated-key/)
  })

  it('redacts a credential before shortening the displayed reason', async () => {
    const result = await readUsageError(new Response('x'.repeat(250) + 'private-usage-key'), options())
    expect(result?.length).toBe(257)
    expect(result).not.toContain('private')
    expect(result).toMatch(/…$/)
  })

  it('redacts the partial credential when a response disconnects mid-key', async () => {
    let reads = 0
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (++reads === 1) controller.enqueue(Buffer.from('Permission denied: private-usage'))
        else controller.error(Object.assign(new Error('private transport detail'), { code: 'ECONNRESET' }))
      },
    }, { highWaterMark: 0 })
    const fetcher = vi.fn().mockResolvedValue(new Response(body, { status: 403 }))
    const result = await fetchJsonResponse('https://gateway.invalid/api/plugin/usage', {}, 1024, 'identity', fetcher,
      response => readUsageError(response, options()))
    expect(result.response.status).toBe(403)
    expect(result.body).toBe('Permission denied: [REDACTED]…')
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('stops reading a stalled error body, preserving the status without retrying', async () => {
    const cancel = vi.fn()
    const fetcher = vi.fn().mockResolvedValue(new Response(new ReadableStream({ cancel }), { status: 403 }))
    const result = await fetchJsonResponse('https://gateway.invalid/api/plugin/usage', {}, 1024, 'identity', fetcher,
      response => readUsageError(response, options()))
    expect(result.response.status).toBe(403)
    expect(result.body).toBeUndefined()
    expect(fetcher).toHaveBeenCalledOnce()
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('uses the original request signal while reading an error body', async () => {
    const cancel = vi.fn()
    const controller = new AbortController()
    const pending = readUsageError(new Response(new ReadableStream({ cancel })), { ...options(), signal: controller.signal })
    controller.abort(new Error('private cancellation reason'))
    await expect(pending).resolves.toBeUndefined()
    expect(cancel).toHaveBeenCalledOnce()
  })
})
