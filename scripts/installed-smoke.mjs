/**
 * Exercise the built plugin through Cordis's real package resolver against a
 * loopback OpenKodo mock. The package is resolved by name (this checkout's
 * self-reference, or an installed copy inside the consumer passed as argv[2]),
 * mounted by the real Loader in an isolated `DSH_HOME`, and driven through the
 * public `ctx.llm` surface. No request may leave 127.0.0.1.
 *
 * On the DSH 0.2.2 line (cordis 4.1) this survey does not run: a Loader created
 * from a bare `new Context()` registers the loaded plugin's services into its own
 * isolation realm, so `ctx.llm` never appears on the root context — the shipped
 * runtime composes through the boot chain instead. Set `DSH_COMPAT_LINE` to that
 * line and the script reports the skip; `tests/compat.spec.ts` records why.
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { join, resolve } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { once } from 'node:events'

// See the header: the 0.2.2 line cannot be surveyed through a bare Loader. The
// compat job still typechecks, lints and runs the whole suite on that line; only
// this Cordis-composition survey is out of reach there.
if (process.env.DSH_COMPAT_LINE !== undefined && process.env.DSH_COMPAT_LINE !== 'baseline') {
  console.log(`SKIP: installed smoke is pinned to the baseline Host line (run as ${process.env.DSH_COMPAT_LINE})`)
  process.exit(0)
}

const consumer = resolve(process.argv[2] ?? '.')
const require = createRequire(resolve(consumer, 'package.json'))
const entry = require.resolve('dsh-openkodo')
const fromPlugin = createRequire(entry)
const load = id => import(pathToFileURL(fromPlugin.resolve(id)).href)
const { Context } = await load('@deepseek-ai/cordis')
const { default: Loader } = await import(pathToFileURL(require.resolve('@deepseek-ai/cordis-plugin-loader')).href)
const { createUserMessage } = await load('@deepseek-ai/dsh-llm')

/** Credential reference the default account resolves from the launch environment. */
const KEY_ENV = 'OPENKODO_INSTALL_TEST_KEY'
const KEY = 'ok_live_test'
const AUTHORIZATION = `Bearer ${KEY}`
const MODEL_ID = 'kodo-smoke-chat'
const TEXT = 'openkodo-ok'
const HOUR_MS = 60 * 60 * 1000

/** One `GET /v1/models` entry in OpenKodo's OpenAI-style descriptor shape. */
const modelDescriptor = {
  id: MODEL_ID, object: 'model', owned_by: 'openkodo', name: 'Smoke chat',
  context_length: 131072, max_output_tokens: 32768, max_completion_tokens: 32768,
  top_provider: { context_length: 131072, max_completion_tokens: 32768, is_moderated: false },
  architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] },
  supported_parameters: ['stream', 'max_tokens', 'temperature', 'top_p', 'tools', 'tool_choice', 'response_format'],
}

/** One `GET /api/public/models` row: prices are micro-USD per million tokens. */
const publicCatalog = {
  models: [{
    id: MODEL_ID, code: MODEL_ID, kind: 'chat', name: 'Smoke chat', provider: 'openai',
    upstream_model: MODEL_ID, family: 'Smoke', context_window: 131072, max_output: 32768,
    input_price_micros_per_mtok: 400_000, output_price_micros_per_mtok: 1_600_000,
    cached_input_price_micros_per_mtok: 100_000, cache_write_price_micros_per_mtok: 500_000,
    high_rate_threshold_tokens: 200_000,
    high_input_price_micros_per_mtok: 600_000, high_output_price_micros_per_mtok: 2_400_000,
    high_cached_input_price_micros_per_mtok: 150_000, high_cache_write_price_micros_per_mtok: 750_000,
    offpeak_input_price_micros_per_mtok: 200_000, offpeak_output_price_micros_per_mtok: 800_000,
    offpeak_cached_input_price_micros_per_mtok: 50_000, offpeak_cache_write_price_micros_per_mtok: 250_000,
    wallet_only: false,
    description: { en: 'Loopback fixture model', zh: '回环夹具模型' },
    capabilities: ['text', 'streaming', 'tools', 'json', 'cache'],
    plan_codes: [], coming_soon: false, is_active: true, sort_order: 1,
    created_at: '2026-01-15T08:00:00Z', updated_at: '2026-11-20T08:00:00Z',
  }],
}

/** One `GET /api/plugin/usage` body; the rolling windows age out from `now`. */
function usageBody(now) {
  const iso = ms => new Date(ms).toISOString()
  return {
    api_version: 1, plan: 'Pro', plan_code: 'pro',
    credits_remaining_micros: 180_000_000, credits_included_micros: 250_000_000,
    credits_per_5h_micros: 50_000_000, cost_5h_micros: 12_500_000,
    credits_per_week_micros: 100_000_000, cost_7d_micros: 40_000_000,
    requests_5h: 120, requests_limit_5h: 1000,
    model_window: { model: MODEL_ID, used: 120, limit: 1000 },
    model_windows: [{ model: MODEL_ID, used: 120, limit: 1000 }],
    oldest_5h: iso(now - 2 * HOUR_MS), oldest_7d: iso(now - 72 * HOUR_MS),
    period_end: iso(now + 20 * 24 * HOUR_MS),
    usage: { requests: 1234, input_tokens: 4_000_000, output_tokens: 600_000, cost_micros: 70_000_000 },
  }
}

/** A complete text generation in the chat-completions stream shape. */
const streamEvents = [
  { id: 'chatcmpl-smoke', object: 'chat.completion.chunk', created: 0, model: MODEL_ID,
    choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }] },
  { id: 'chatcmpl-smoke', object: 'chat.completion.chunk', created: 0, model: MODEL_ID,
    choices: [{ index: 0, delta: { content: TEXT }, finish_reason: null }] },
  { id: 'chatcmpl-smoke', object: 'chat.completion.chunk', created: 0, model: MODEL_ID,
    choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
    usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 } },
]

function parseBody(body) {
  try { return JSON.parse(body) } catch { return body }
}

/** Route registration may settle after the Loader reports the fiber ready. */
async function waitFor(predicate, what, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${what}`)
    await new Promise(resolve => setTimeout(resolve, 50))
  }
}

const requests = []
const server = createServer((request, response) => {
  let body = ''
  request.on('data', chunk => { body += chunk })
  request.on('end', () => {
    const method = request.method ?? 'GET'
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname
    requests.push({ method, path, headers: request.headers, body: body === '' ? undefined : parseBody(body) })
    const json = (status, payload) => {
      const text = JSON.stringify(payload)
      response.writeHead(status, { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(text)) })
      response.end(text)
    }
    if (method === 'GET' && path === '/v1/models') return json(200, { object: 'list', data: [modelDescriptor] })
    if (method === 'GET' && path === `/v1/models/${MODEL_ID}`) return json(200, modelDescriptor)
    if (method === 'GET' && path === '/api/public/models') return json(200, publicCatalog)
    if (method === 'GET' && path === '/api/plugin/usage') return json(200, usageBody(Date.now()))
    if (method === 'POST' && path === '/v1/chat/completions') {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
      for (const event of streamEvents) response.write(`data: ${JSON.stringify(event)}\n\n`)
      response.end('data: [DONE]\n\n')
      return
    }
    return json(404, { error: { message: `unexpected smoke request: ${method} ${path}`, type: 'invalid_request_error', code: 'not_found' } })
  })
})

const ctx = new Context()
const previous = { key: process.env[KEY_ENV], home: process.env.DSH_HOME, fetch: globalThis.fetch }
const smokeHome = await mkdtemp(join(tmpdir(), 'dsh-openkodo-installed-'))
process.env.DSH_HOME = smokeHome
process.env[KEY_ENV] = KEY
// Every model declaration, usage read and inference request uses the loopback mock.
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input))
  if (url.hostname !== '127.0.0.1') throw new Error(`Unexpected smoke request: ${url.origin}`)
  return previous.fetch(input, init)
}
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  ctx.baseUrl = pathToFileURL(resolve(consumer, 'package.json')).href
  // Mount the Loader from inside a plugin rather than on the root context.
  // cordis 4.1 (DSH 0.2.2) guards `ctx.parent` behind an injection and the
  // Loader's entry tree reads that chain, so a root-mounted Loader cannot start
  // its entries; 4.0.5 accepts either placement, so one path serves both lines.
  await ctx.plugin({ name: 'smoke:loader-host', apply: child => { child.plugin(Loader) } })
  await waitFor(() => ctx.get('loader') !== undefined, 'the Loader to activate')
  await ctx.loader.create({ name: '@deepseek-ai/dsh-llm' })
  const pluginId = await ctx.loader.create({
    name: 'dsh-openkodo',
    config: {
      enabled: true, apiKeyEnv: KEY_ENV, baseURL: `http://127.0.0.1:${port}/v1`, streamIdleTimeoutMs: 5000,
    },
  })
  await ctx.loader.await()
  const pluginEntry = ctx.loader.resolve(pluginId)
  assert.ok(pluginEntry.fiber, 'the installed plugin must mount')
  await waitFor(() => ctx.llm.listProviders().some(provider => provider.id === 'dsh-openkodo'),
    'the dsh-openkodo route to register')
  assert.deepEqual(ctx.llm.listProviders().map(provider => provider.id), ['dsh-openkodo'])

  const models = await ctx.llm.listModels('dsh-openkodo')
  assert.ok(models.some(model => model.id === MODEL_ID),
    `expected ${MODEL_ID} among ${JSON.stringify(models.map(model => model.id))}`)

  for (const sessionId of ['smoke-session-a', 'smoke-session-b']) {
    const chunks = []
    for await (const chunk of ctx.llm.stream({
      provider: 'dsh-openkodo', model: MODEL_ID, sessionId,
      messages: [createUserMessage({ content: [{ type: 'text', text: 'hello' }], source: { kind: 'plugin', plugin: 'installed-smoke' } })],
    })) chunks.push(chunk)
    assert.ok(chunks.some(chunk => chunk.type === 'text-delta' && chunk.text === TEXT), JSON.stringify(chunks))
  }

  const listings = requests.filter(request => request.path === '/v1/models')
  const completions = requests.filter(request => request.path === '/v1/chat/completions')
  const usageReads = requests.filter(request => request.path === '/api/plugin/usage')
  assert.ok(listings.length > 0, 'model discovery must read the authenticated listing')
  assert.ok(requests.some(request => request.path === '/api/public/models'), 'the public catalog must be merged')
  assert.ok(completions.length >= 2, `expected one gateway request per stream, saw ${completions.length}`)
  assert.ok(listings.every(request => request.headers.authorization === AUTHORIZATION),
    'the authenticated listing must carry the account Bearer key')
  assert.ok(completions.every(request => request.headers.authorization === AUTHORIZATION),
    'inference must carry the account Bearer key')
  // Usage reads are client-driven (the Typert remote), so only a read that did
  // happen is checked; the mock exists so such a read can never leave loopback.
  assert.ok(usageReads.every(request => request.headers.authorization === AUTHORIZATION),
    'usage reads must carry the account Bearer key')
  assert.ok(requests.every(request => request.headers['x-opencode-session'] === undefined),
    'no request may carry an OpenCode session header')

  await pluginEntry.fiber.dispose()
  assert.deepEqual(ctx.llm.listProviders(), [])
  console.log('PASS: installed package resolution, provider id, model discovery, streamed text, authorization, no session header, unload')
} catch (error) {
  console.error(`smoke requests: ${JSON.stringify(requests.map(request => `${request.method} ${request.path}`))}`)
  throw error
} finally {
  await ctx.fiber.dispose()
  globalThis.fetch = previous.fetch
  if (previous.key === undefined) delete process.env[KEY_ENV]
  else process.env[KEY_ENV] = previous.key
  if (previous.home === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = previous.home
  await rm(smokeHome, { recursive: true, force: true })
  server.closeAllConnections()
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}
