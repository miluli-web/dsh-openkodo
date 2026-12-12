import LlmRuntime, { createAssistantMessage, createUserMessage, createToolResultMessage, ReasoningEffortId, ToolCallId, type GenerateOptions, type StreamChunk, BlockAssembler, userAgent } from '@deepseek-ai/dsh-llm'
import { Context } from '@deepseek-ai/cordis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSupportedThinkingLevels } from 'openkodo-pi-ai'
import { streamSimple as streamChat } from 'openkodo-pi-ai/api/openai-completions'
import { AttachmentId } from '@deepseek-ai/dsh-attachment'
import { OpenKodoAdapter } from '../src/adapter.ts'
import { readKodoDirectory, reasoningBudgetRange, reasoningChoices, reasoningIntent, reasoningRequest, modelBaseURL } from '../src/catalog.ts'
import { PlainConfig } from '../src/config.ts'
import { configOf, drain, requestOf } from './support/host.ts'
import { mockGateway, textEvents, messagesEvents, responsesEvents } from './support/gateway.ts'
import { descriptorDocument, descriptorRow, fixtureDescriptors, fixturePublicRows, publicDocument, publicRow } from './support/data.ts'

const url = 'https://gateway.example/v1'
const directory = (account: unknown, publicBody: unknown = publicDocument(fixturePublicRows())) =>
  readKodoDirectory(account, publicBody, url)
const parsed = (id: string, overrides: Record<string, unknown> = {}, publicOverrides: Record<string, unknown> = {}) =>
  directory(descriptorDocument({ [id]: descriptorRow({ id, ...overrides }) }), publicDocument({ [id]: publicRow({ id, code: id, ...publicOverrides }) })).models.get(id)!

/** Only the inference requests, in order, without their query string. */
const postPaths = (gateway: { paths: string[] }): string[] =>
  gateway.paths.map(path => path.split('?')[0]!)
    .filter(path => path.startsWith('/v1/chat') || path.startsWith('/v1/messages') || path.startsWith('/v1/responses'))

describe('reasoning declarations', () => {
  it('offers no invented levels for a reasoning model without declared efforts', () => {
    const model = parsed('mimo-v2.6-flash', {}, { family: 'MiMo', capabilities: ['text', 'reasoning'] })
    expect(model.reasoning).toBe(true)
    expect(getSupportedThinkingLevels(model)).toEqual([])
    expect(reasoningChoices(model)).toEqual([])
    expect(model.thinkingLevelMap?.off).toBeNull()
  })

  it('maps only advertised efforts, including none, and does not inherit levels from a sibling', () => {
    const result = directory(
      descriptorDocument({
        full: descriptorRow({ id: 'full', reasoning_efforts: ['none', 'low', 'medium', 'high'] }),
        empty: descriptorRow({ id: 'empty', reasoning_efforts: [] }),
      }),
      publicDocument({
        full: publicRow({ id: 'full', code: 'full', family: 'MiMo' }),
        empty: publicRow({ id: 'empty', code: 'empty', family: 'MiMo', capabilities: ['text', 'reasoning'] }),
      }))
    expect(getSupportedThinkingLevels(result.models.get('full')!)).toEqual(['off', 'low', 'medium', 'high'])
    expect(result.models.get('full')?.thinkingLevelMap?.off).toBe('none')
    // An explicitly empty declaration means the model declares no reasoning.
    expect(result.models.get('empty')?.reasoning).toBe(false)
    expect(getSupportedThinkingLevels(result.models.get('empty')!)).toEqual(['off'])
  })

  it('ignores unknown effort spellings and unsupported reasoning', () => {
    expect(getSupportedThinkingLevels(parsed('future', { reasoning_efforts: ['future', null, 'low'] }))).toEqual(['low'])
    const none = parsed('none', {}, { capabilities: ['text'] })
    expect(none.reasoning).toBe(false)
    expect(reasoningChoices(none)).toEqual([])
  })

  it.each(['deepseek', 'qwen', 'glm'])('offers a native On/Off switch for family %s without inventing efforts', family => {
    const model = parsed('toggle', {}, { family, capabilities: ['text', 'reasoning'] })
    expect(model.reasoningControl).toBe('toggle')
    expect(model.thinkingLevelMap).not.toHaveProperty('off')
    expect(reasoningChoices(model)).toEqual([{ id: 'off', name: 'Off' }, { id: 'high', name: 'On' }])
  })

  it('does not synthesize high alongside declared efforts on a native model', () => {
    const model = parsed('declared', { reasoning_efforts: ['low', 'medium'] }, { family: 'DeepSeek' })
    expect(getSupportedThinkingLevels(model)).toEqual(['low', 'medium'])
    expect(model.reasoningControl).toBe('effort')
  })

  it('does not offer a generic toggle without a known wire format', () => {
    expect(getSupportedThinkingLevels(parsed('unknown', {}, { family: 'Future', capabilities: ['text', 'reasoning'] }))).toEqual([])
  })

  it('uses adaptive Anthropic thinking for effort controls and budget thinking otherwise', () => {
    const adaptive = parsed('adaptive', { reasoning_efforts: ['low', 'high'] }, { provider: 'anthropic' })
    expect(adaptive.compat).toMatchObject({ forceAdaptiveThinking: true })
    expect(adaptive.reasoningBudget).toBeUndefined()
    const budget = parsed('budget', { max_output_tokens: 10_000 }, { provider: 'anthropic', capabilities: ['text', 'reasoning'] })
    expect(budget.compat).toMatchObject({ forceAdaptiveThinking: false })
    expect(budget.reasoningBudget).toEqual({ min: 1024, max: Number.MAX_SAFE_INTEGER })
    expect(reasoningBudgetRange(budget)).toEqual({ min: 1024, max: 8_976 })
    expect(budget.reasoningControl).toBe('toggle')
  })
})

describe('per-model reasoning defaults', () => {
  const chat = 'deepseek-v4.1-flash'
  it.each([
    [chat, 'openai-completions', 'high', { thinking: { type: 'enabled' }, reasoning_effort: 'high' }],
    [chat, 'openai-responses', 'high', { reasoning: { effort: 'high' } }],
    ['claude-sonnet-5-5', 'anthropic-messages', 'high', { thinking: { type: 'adaptive' }, output_config: { effort: 'high' } }],
    ['claude-opus-5-5', 'anthropic-messages', 'budget:4096', { thinking: { type: 'enabled', budget_tokens: 4096 } }],
  ] as const)('matches an explicit choice for %s over %s (%s)', async (model, protocol, effort, expected) => {
    const gateway = await mockGateway()
    gateway.setListings([model])
    const presets = effort.startsWith('budget:') ? { thinkingBudgets: [4096] } : {}
    const config = configOf(gateway.baseURL, { modelProtocols: { [model]: protocol },
      modelLimits: { [model]: { ...presets, defaultReasoningEffort: effort } } })
    const adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key' })
    const ctx = new Context()
    await ctx.plugin(LlmRuntime)
    ctx.llm.registerAdapter(['dsh-openkodo'], adapter)
    try {
      const info = await ctx.llm.resolveModelInfo('dsh-openkodo', model)
      expect(info.reasoning?.defaultEffort).toBeUndefined()
      for (const explicit of [false, true]) {
        gateway.pushCompletions(protocol === 'anthropic-messages' ? { events: messagesEvents(model), namedEvents: true }
          : { events: protocol === 'openai-responses' ? responsesEvents() : textEvents })
        const input = requestOf({ model, ...explicit ? { reasoningEffort: ReasoningEffortId(effort) } : {} })
        expect((await drain(ctx.llm.stream(input))).at(-1)).toMatchObject({ reason: { kind: 'stop' } })
        expect(gateway.bodies.at(-1)).toMatchObject(expected)
        config.modelLimits[model] = presets
      }
      const controls = (body: unknown) => Object.fromEntries(Object.entries(body as Record<string, unknown>)
        .filter(([key]) => ['reasoning_effort', 'thinking', 'reasoning', 'output_config', 'enable_thinking', 'include'].includes(key)))
      expect(controls(gateway.bodies[0])).toEqual(controls(gateway.bodies[1]))
    } finally { await ctx.fiber.dispose(); await adapter.dispose() }
  })

  it('isolates models and sessions, respects explicit Off and rejects invalid overrides', async () => {
    const gateway = await mockGateway()
    const other = 'deepseek-v4-pro'
    gateway.setListings([chat, other])
    const config = configOf(gateway.baseURL, { modelLimits: {
      [chat]: { defaultReasoningEffort: 'high' }, [other]: { defaultReasoningEffort: 'off' },
    } })
    const adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key' })
    try {
      for (const [model, override, result] of [[chat, 'off', 'off'], [chat, 'low', 'low'], [other, undefined, 'off'],
        [other, 'high', 'high'], [chat, undefined, 'high']] as const) {
        gateway.pushCompletions({ events: textEvents })
        await drain(adapter.stream(requestOf({ model, ...override ? { reasoningEffort: ReasoningEffortId(override) } : {} })))
        const body = gateway.bodies.at(-1)
        if (result === 'off') {
          expect(body).toHaveProperty('thinking.type', 'disabled')
          expect(body).not.toHaveProperty('reasoning_effort')
        } else expect(body).toHaveProperty('reasoning_effort', result)
      }
      await expect(drain(adapter.stream(requestOf({ model: chat, reasoningEffort: ReasoningEffortId('medium') }))))
        .rejects.toMatchObject({ code: 'UNSUPPORTED_REASONING_EFFORT' })
      expect(gateway.bodies).toHaveLength(5)
    } finally { await adapter.dispose() }
  })

  it('warns for stale defaults and leaves the gateway in control without changing saved data', async () => {
    const gateway = await mockGateway()
    gateway.setListings([chat])
    const onModelWarning = vi.fn()
    const config = configOf(gateway.baseURL)
    const adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key', onModelWarning })
    try {
      for (const defaultReasoningEffort of ['medium', 'budget:4096', null]) {
        config.modelLimits[chat] = { defaultReasoningEffort }
        gateway.pushCompletions({ events: textEvents })
        await drain(adapter.stream(requestOf({ model: chat })))
        expect(gateway.bodies.at(-1)).not.toHaveProperty('reasoning_effort')
        expect(gateway.bodies.at(-1)).not.toHaveProperty('thinking')
        expect(config.modelLimits[chat]?.defaultReasoningEffort).toBe(defaultReasoningEffort)
      }
      expect(onModelWarning).toHaveBeenCalledTimes(2)
      expect(onModelWarning).toHaveBeenCalledWith({ model: chat, reason: expect.stringContaining('medium') })
    } finally { await adapter.dispose() }
  })
})

describe('reasoning through Harness and SDK', () => {
  it.each(['chat-completions', 'messages'])('serializes a declared effort over %s', async protocol => {
    const id = 'deepseek-v4.1-flash'
    const gateway = await mockGateway()
    gateway.setListings([id])
    const adapter = new OpenKodoAdapter({
      config: () => configOf(gateway.baseURL, protocol === 'messages' ? { modelProtocols: { [id]: 'anthropic-messages' } } : {}),
      resolveApiKey: async () => 'key',
    })
    try {
      expect((await adapter.resolveModel('dsh-openkodo', id)).reasoning?.efforts).toContainEqual({ id: 'high', name: 'High' })
      gateway.pushCompletions({ events: protocol === 'messages' ? messagesEvents(id) : textEvents, namedEvents: protocol === 'messages' })
      expect((await drain(adapter.stream(requestOf({ model: id, reasoningEffort: ReasoningEffortId('high') })))).at(-1))
        .toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
      const body = gateway.bodies.at(-1) as Record<string, unknown>
      if (protocol === 'messages') {
        expect(body).toMatchObject({ thinking: { type: 'adaptive' }, output_config: { effort: 'high' } })
        expect(body).not.toHaveProperty('thinking.budget_tokens')
      } else expect(body).toMatchObject({ thinking: { type: 'enabled' }, reasoning_effort: 'high' })
    } finally { await adapter.dispose() }
  })

  it.each([false, true])('serializes numeric budgets, including persisted selections, with cached outage=%s', async outage => {
    const id = 'claude-opus-5-5'
    const gateway = await mockGateway()
    gateway.setListings([id])
    let config = configOf(gateway.baseURL, { modelLimits: { [id]: { thinkingBudgets: [4096, 4096] } } })
    const adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key' })
    const ctx = new Context(); await ctx.plugin(LlmRuntime); ctx.llm.registerAdapter(['dsh-openkodo'], adapter)
    try {
      await adapter.catalogOf(config).snapshot(true)
      if (outage) { gateway.setModelListing(503, {}); gateway.setPublicListing(503, {}); await adapter.catalogOf(config).snapshot(true) }
      const info = await ctx.llm.resolveModelInfo('dsh-openkodo', id)
      expect(info.reasoning?.defaultEffort).toBeUndefined()
      expect(info.reasoning?.efforts).toEqual([
        { id: 'off', name: 'Off' }, { id: 'high', name: 'On' }, { id: 'budget:4096', name: '4,096 tokens' },
      ])
      for (const [selection, budget] of [[undefined, undefined], ['off', undefined], ['high', 16_384], ['budget:4096', 4096]] as const) {
        gateway.pushCompletions({ events: messagesEvents(id), namedEvents: true })
        const restored = JSON.parse(JSON.stringify(requestOf({ model: id, maxTokens: 2048, ...selection === undefined ? {} : { reasoningEffort: ReasoningEffortId(selection) } })))
        expect((await drain(ctx.llm.stream(restored))).at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
        const sent = gateway.bodies.at(-1) as Record<string, unknown>
        if (selection === undefined) expect(sent).not.toHaveProperty('thinking')
        else if (selection === 'off') expect(sent).toHaveProperty('thinking.type', 'disabled')
        else expect(sent).toMatchObject({ thinking: { type: 'enabled', budget_tokens: budget } })
        expect(sent).not.toHaveProperty('reasoning_effort')
        expect(sent).not.toHaveProperty('output_config')
      }
      const shared = (await adapter.catalogOf(config).snapshot()).models.get(id)!
      expect(shared).not.toHaveProperty('reasoningBudgetPresets')
      const prepared = await adapter.prepareCall('dsh-openkodo', id)
      config = { ...config, modelLimits: { [id]: { thinkingBudgets: [6000] } } }
      gateway.pushCompletions({ events: messagesEvents(id), namedEvents: true })
      await drain(prepared.stream(requestOf({ model: id, maxTokens: 2048, reasoningEffort: ReasoningEffortId('budget:4096') })))
      expect(gateway.bodies.at(-1)).toHaveProperty('thinking.budget_tokens', 4096)
      expect((await adapter.resolveModel('dsh-openkodo', id)).reasoning?.efforts).toContainEqual({ id: 'budget:6000', name: '6,000 tokens' })
      const count = gateway.bodies.length
      await expect(drain(adapter.stream(requestOf({ model: id, reasoningEffort: ReasoningEffortId('budget:4096') })))).rejects.toMatchObject({ code: 'UNSUPPORTED_REASONING_EFFORT' })
      expect(gateway.bodies).toHaveLength(count)
      config = { ...config, modelLimits: { [id]: { contextWindow: 8192, thinkingBudgets: [6000] } } }
      gateway.pushCompletions({ events: messagesEvents(id), namedEvents: true })
      await drain(adapter.stream(requestOf({ model: id, maxTokens: 2048, reasoningEffort: ReasoningEffortId('budget:6000') })))
      const clamped = gateway.bodies.at(-1) as { max_tokens: number; thinking: { budget_tokens: number } }
      expect(clamped.thinking.budget_tokens).toBeLessThan(6000)
      expect(clamped.thinking.budget_tokens).toBeGreaterThanOrEqual(1024)
      expect(clamped.max_tokens - clamped.thinking.budget_tokens).toBeGreaterThanOrEqual(1024)
    } finally { await ctx.fiber.dispose(); await adapter.dispose() }
  })

  it.each([false, true])('serializes adaptive thinking for an Anthropic effort model with cached outage=%s', async outage => {
    const id = 'claude-sonnet-5-5'
    const gateway = await mockGateway()
    gateway.setListings([id])
    const config = configOf(gateway.baseURL), adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key' })
    try {
      await adapter.catalogOf(config).snapshot(true)
      if (outage) { gateway.setModelListing(503, {}); gateway.setPublicListing(503, {}); await adapter.catalogOf(config).snapshot(true) }
      for (const effort of [undefined, 'low', 'medium', 'high']) {
        gateway.pushCompletions({ events: messagesEvents(id), namedEvents: true })
        const chunks = await drain(adapter.stream(requestOf({ model: id, temperature: 0.5, ...effort === undefined ? {} : { reasoningEffort: ReasoningEffortId(effort) } })))
        expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
        const body = gateway.bodies.at(-1) as Record<string, unknown>
        if (effort === undefined) {
          expect(body).not.toHaveProperty('thinking')
          expect(body).not.toHaveProperty('output_config')
        } else {
          expect(body).toMatchObject({ thinking: { type: 'adaptive' }, output_config: { effort } })
        }
        expect(body).not.toHaveProperty('thinking.budget_tokens')
        // Extended thinking is incompatible with a sampling temperature.
        expect(body).not.toHaveProperty('temperature')
      }
      // The wire `none` effort was never declared, so no Off level exists.
      await expect(drain(adapter.stream(requestOf({ model: id, reasoningEffort: ReasoningEffortId('off') }))))
        .rejects.toMatchObject({ code: 'UNSUPPORTED_REASONING_EFFORT' })
    } finally { await adapter.dispose() }
  })

  it('keeps Default separate from a declared none and refuses unadvertised levels', async () => {
    const id = 'deepseek-v4.1-flash'
    const gateway = await mockGateway()
    gateway.setListings([id])
    const config = configOf(gateway.baseURL), adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key' })
    try {
      const shared = (await adapter.catalogOf(config).snapshot()).models.get(id)!
      const map = shared.thinkingLevelMap
      for (const effort of [undefined, 'off', 'low', 'high', 'max', 'off', undefined]) {
        gateway.pushCompletions({ events: textEvents })
        expect((await drain(adapter.stream(requestOf({ model: id, ...effort === undefined ? {} : { reasoningEffort: ReasoningEffortId(effort) } })))).at(-1))
          .toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
        const body = gateway.bodies.at(-1) as Record<string, unknown>
        if (effort === undefined) {
          // Default leaves every thinking control to the service.
          expect(body).not.toHaveProperty('thinking')
          expect(body).not.toHaveProperty('reasoning_effort')
        } else if (effort === 'off') {
          // OpenKodo passes `{"thinking":{"type":"disabled"}}` through on Chat.
          expect(body).toMatchObject({ thinking: { type: 'disabled' } })
          expect(body).not.toHaveProperty('reasoning_effort')
        } else {
          expect(body).toMatchObject({ thinking: { type: 'enabled' }, reasoning_effort: effort })
        }
        expect(body).not.toHaveProperty('enable_thinking')
        expect(shared.thinkingLevelMap).toBe(map)
      }
      const count = gateway.bodies.length
      for (const level of ['minimal', 'medium', 'xhigh']) await expect(drain(adapter.stream(requestOf({ model: id, reasoningEffort: ReasoningEffortId(level) }))))
        .rejects.toMatchObject({ code: 'UNSUPPORTED_REASONING_EFFORT' })
      expect(gateway.bodies).toHaveLength(count)
    } finally { await adapter.dispose() }
  })

  it('rejects invalid budgets and preserves answer room at the SDK boundary', () => {
    const model = parsed('budget', { max_output_tokens: 5000 }, { provider: 'anthropic', capabilities: ['text', 'reasoning'] })
    expect(reasoningBudgetRange(model)).toEqual({ min: 1024, max: 3976 })
    expect(reasoningChoices(model).map(choice => choice.name)).toEqual(['Off', 'On'])
    // Unusable configured budgets are filtered instead of failing the model;
    // only valid presets are offered as extra choices.
    for (const tokens of [1, 1024, 3977, 6000, 1.5, NaN]) {
      expect(() => reasoningChoices({ ...model, reasoningBudgetPresets: [tokens] })).not.toThrow()
    }
    expect(reasoningChoices({ ...model, reasoningBudgetPresets: [1, 1024, 2048, 3977, 6000, 1.5, NaN] }))
      .toEqual([{ id: 'off', name: 'Off' }, { id: 'high', name: 'On' }, { id: 'budget:1024', name: '1,024 tokens' }, { id: 'budget:2048', name: '2,048 tokens' }])
    for (const tokens of [0, -1, 1.5, NaN]) expect(() => PlainConfig({ modelLimits: { budget: { thinkingBudgets: [tokens] } } })).toThrow()
    const request = reasoningRequest({ kind: 'budget', tokens: 3000, min: 1500 })
    expect(request.onPayload({ thinking: { type: 'enabled', budget_tokens: 2000 }, max_tokens: 3500 })).toMatchObject({ thinking: { budget_tokens: 2000 } })
    expect(() => request.onPayload({ thinking: { budget_tokens: 1024 }, max_tokens: 1500 })).toThrow(/at least 1500/)
    expect(() => request.onPayload({ thinking: { budget_tokens: 1500 }, max_tokens: 1500 })).toThrow(/at least 1500/)
  })

  it.each(['deepseek', 'qwen', 'qwen-chat-template', 'zai'] as const)('preserves Default, native On and Off separately with SDK format %s', async format => {
    const gateway = await mockGateway()
    const base = readKodoDirectory(
      descriptorDocument({ toggle: descriptorRow({ id: 'toggle' }) }),
      publicDocument({ toggle: publicRow({ id: 'toggle', code: 'toggle', family: 'DeepSeek', capabilities: ['text', 'reasoning'] }) }),
      gateway.baseURL).models.get('toggle')!
    const model = { ...base, compat: { thinkingFormat: format, supportsReasoningEffort: true } }
    for (const level of [undefined, 'high', 'off'] as const) {
      gateway.pushCompletions({ events: textEvents })
      await Array.fromAsync(streamChat(model, { messages: [{ role: 'user', content: 'hi', timestamp: 0 }] }, { apiKey: 'key', maxRetries: 0, ...reasoningRequest(reasoningIntent(model, level)) }))
      const body = gateway.bodies.at(-1) as Record<string, unknown>
      expect(body).not.toHaveProperty('reasoning_effort')
      if (level === undefined) {
        expect(body).not.toHaveProperty('thinking'); expect(body).not.toHaveProperty('enable_thinking'); expect(body).not.toHaveProperty('chat_template_kwargs.enable_thinking')
      } else if (format === 'qwen') expect(body).toHaveProperty('enable_thinking', level !== 'off')
      else if (format === 'qwen-chat-template') expect(body).toMatchObject({ chat_template_kwargs: { enable_thinking: level !== 'off', preserve_thinking: true } })
      else expect(body).toHaveProperty('thinking.type', level === 'off' ? 'disabled' : 'enabled')
    }
  })

  it('preserves non-policy fields and leaves shared payloads intact', () => {
    const source = { model: 'future', thinking: { type: 'disabled' }, reasoning_effort: 'none', reasoning: { effort: 'none', summary: 'auto' },
      output_config: { effort: 'high', format: { type: 'json_schema' } }, chat_template_kwargs: { enable_thinking: false, preserve_thinking: true }, tools: [{ name: 'probe' }] }
    const original = structuredClone(source)
    expect(reasoningRequest({ kind: 'default' }).onPayload(source)).toEqual({ model: 'future', reasoning: { summary: 'auto' },
      output_config: { format: { type: 'json_schema' } }, chat_template_kwargs: { preserve_thinking: true }, tools: [{ name: 'probe' }] })
    expect(source).toEqual(original)
  })
})

describe('declared Responses routing', () => {
  const tool = { name: 'probe', description: 'Probe', parameters: { type: 'object', properties: {} } }

  const user = (text: string) => createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'plugin', plugin: 'test' } })

  const id = 'deepseek-v4.1-flash'

  const request = (extra: Partial<GenerateOptions> = {}): GenerateOptions => ({
    provider: 'dsh-openkodo', model: id, messages: [user('hello')], sessionId: 'declared-session' as never, ...extra,
  })

  const responsesConfig = (baseURL: string, overrides: Parameters<typeof configOf>[1] = {}) =>
    configOf(baseURL, { modelProtocols: { [id]: 'openai-responses' }, ...overrides })

  it.each([false, true])('uses declared Responses for text/tools=%s with replay and attribution only', async callingTool => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL), resolveApiKey: async () => 'fixture-key' })
    try {
      gateway.pushCompletions({ events: responsesEvents(callingTool) })
      const assembler = new BlockAssembler()
      for await (const chunk of adapter.stream(request({ tools: [tool], maxTokens: 1234, reasoningEffort: ReasoningEffortId('high') }))) assembler.push(chunk)
      expect(assembler.finish.kind).toBe(callingTool ? 'tool-calls' : 'stop')
      expect(postPaths(gateway)).toEqual(['/v1/responses'])
      expect(gateway.bodies[0]).toMatchObject({ model: id, max_output_tokens: 1234, reasoning: { effort: 'high' } })
      expect(gateway.bodies[0]).not.toHaveProperty('max_tokens')
      expect(gateway.headers.at(-1)?.['x-opencode-session']).toBeUndefined()
      expect(gateway.headers.at(-1)?.authorization).toBe('Bearer fixture-key')
      expect(gateway.headers.at(-1)?.['user-agent']).toBe(userAgent())
      expect(assembler.replayState).toBeDefined()
      const replay = JSON.parse(JSON.stringify(assembler.replayState))
      expect(JSON.stringify(replay)).toContain('OPAQUE_REASONING')
    } finally { await adapter.dispose() }
  })

  it.each([undefined, 'low', 'high', 'max'])('serializes declared Responses effort=%s with limits, usage and private replay', async effort => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    gateway.pushCompletions({ events: responsesEvents() })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL, { modelLimits: { [id]: { maxTokens: 1234 } } }), resolveApiKey: async () => 'fixture-key' })
    try {
      expect((await adapter.resolveModel('dsh-openkodo', id)).reasoning?.efforts.map(entry => entry.id)).toEqual(['off', 'low', 'high', 'max'])
      const chunks = await drain(adapter.stream(request({ ...effort === undefined ? {} : { reasoningEffort: ReasoningEffortId(effort) } })))
      expect(postPaths(gateway)).toEqual(['/v1/responses'])
      expect(gateway.headers.at(-1)).toMatchObject({ 'user-agent': userAgent(), authorization: 'Bearer fixture-key' })
      expect(gateway.headers.at(-1)?.session_id).toBeUndefined()
      expect(gateway.headers.at(-1)?.['x-opencode-session']).toBeUndefined()
      const body = gateway.bodies[0] as Record<string, unknown>
      expect(body).toMatchObject({ model: id, stream: true, store: false, max_output_tokens: 1234, prompt_cache_key: 'declared-session' })
      if (effort === undefined) expect(body).not.toHaveProperty('reasoning.effort')
      else expect(body).toMatchObject({ reasoning: { effort, summary: 'auto' }, include: ['reasoning.encrypted_content'] })
      expect(body).not.toHaveProperty('max_tokens')
      expect(chunks).toContainEqual(expect.objectContaining({ type: 'text-delta', text: 'hello' }))
      expect(chunks.find(chunk => chunk.type === 'usage')).toMatchObject({ usage: { inputTokens: 6, cacheReadTokens: 4, outputTokens: 3, totalTokens: 13 } })
      expect(chunks.at(-1)).toMatchObject({ reason: { kind: 'stop' }, replayState: { response: { api: 'openai-responses' } } })
    } finally { await adapter.dispose() }
  })

  it.each([undefined, '', '会话\r\n-a', '   '])('shares a safe Responses cache key across account retry, session=%j', async sessionId => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    gateway.pushCompletions({ status: 401, body: '{"error":{"message":"Invalid API key"}}' })
    gateway.pushCompletions({ events: responsesEvents() })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL, { modelLimits: { [id]: { defaultReasoningEffort: 'high' } },
      apiKeyEnv: 'A', autoSwitch: true, accounts: [
      { id: 'a', name: 'A', apiKeyEnv: 'A' }, { id: 'b', name: 'B', apiKeyEnv: 'B' },
    ] }), resolveApiKey: async config => `${config.apiKeyEnv}-fixture` })
    try {
      const input = Object.freeze(request({ sessionId: sessionId as GenerateOptions['sessionId'] }))
      expect((await drain(adapter.stream(input))).at(-1)).toMatchObject({ reason: { kind: 'stop' } })
      expect(postPaths(gateway)).toEqual(['/v1/responses', '/v1/responses'])
      for (const body of gateway.bodies) expect(body).toHaveProperty('reasoning.effort', 'high')
      const attempts = gateway.headers.filter((_header, index) => postPaths(gateway).includes(gateway.paths[index]!))
      const identity = (gateway.bodies[0] as { prompt_cache_key: string }).prompt_cache_key
      expect(identity).toMatch(/^[\x21-\x7e]+$/)
      expect(identity.length).toBeLessThanOrEqual(64)
      expect((gateway.bodies[1] as { prompt_cache_key: string }).prompt_cache_key).toBe(identity)
      expect(attempts.map(header => header.authorization)).toEqual(['Bearer A-fixture', 'Bearer B-fixture'])
      expect(input.sessionId).toBe(sessionId)
    } finally { await adapter.dispose() }
  })

  it('normalizes durable image attachments for a declared Responses model', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    gateway.pushCompletions({ events: responsesEvents() })
    const attachment = { attachmentId: AttachmentId(`sha256:${'a'.repeat(64)}`), mediaType: 'image/png', bytes: 1, width: 1, height: 1 }
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL), resolveApiKey: async () => 'fixture-key',
      imageAccess: { resolveImageAccess: () => undefined, resolveAttachments: () => ({ readImageRequest: async () => ({
        variantId: `sha256:${'b'.repeat(64)}`, attachment, data: Uint8Array.of(1), mediaType: 'image/png', bytes: 1,
        width: 1, height: 1, depth: 'uchar', space: 'srgb', hasAlpha: true,
      }) }) as never } })
    try {
      await drain(adapter.stream(request({ messages: [createUserMessage({ content: [{ type: 'image', attachment }], source: { kind: 'plugin', plugin: 'test' } })] })))
      expect(gateway.bodies[0]).toMatchObject({ input: [expect.objectContaining({ role: 'user', content: expect.arrayContaining([
        expect.objectContaining({ type: 'input_image', image_url: 'data:image/png;base64,AQ==' }),
      ]) })] })
    } finally { await adapter.dispose() }
  })

  it('captures a prepared protocol while the next call reads a changed directory', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    const config = responsesConfig(gateway.baseURL), adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'fixture-key' })
    try {
      const prepared = await adapter.prepareCall('dsh-openkodo', id)
      const raw = (await adapter.catalogOf(config).snapshot()).models.get(id)!
      expect(raw.api).toBe('openai-responses')
      // The next directory moves the model back to the default protocol.
      const plain = configOf(gateway.baseURL)
      const plainAdapter = new OpenKodoAdapter({ config: () => plain, resolveApiKey: async () => 'fixture-key' })
      gateway.pushCompletions({ events: textEvents }); await drain(prepared.stream(request()))
      expect(postPaths(gateway).at(-1)).toBe('/v1/responses')
      gateway.pushCompletions({ events: textEvents }); await drain(plainAdapter.stream(request()))
      expect(postPaths(gateway).at(-1)).toBe('/v1/chat/completions')
      await plainAdapter.dispose()
    } finally { await adapter.dispose() }
  })

  it('surfaces an unsupported-protocol rejection without trying another protocol or account', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    gateway.pushCompletions({ status: 400, body: '{"error":{"message":"unsupported protocol"}}' })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL, { autoSwitch: true, apiKeyEnv: 'A', accounts: [
      { id: 'a', name: 'A', apiKeyEnv: 'A' }, { id: 'b', name: 'B', apiKeyEnv: 'B' },
    ] }), resolveApiKey: async () => 'fixture-key' })
    try {
      expect((await drain(adapter.stream(request()))).at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'error' } })
      expect(gateway.bodies).toHaveLength(1)
      expect(postPaths(gateway)).toEqual(['/v1/responses'])
    } finally { await adapter.dispose() }
  })

  it('retries once on chat completions when the Responses body names an unaccepted parameter', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    gateway.pushCompletions({ status: 400, body: '{"error":{"message":"unsupported parameter: text.format"}}' })
    gateway.pushCompletions({ events: textEvents })
    gateway.pushCompletions({ events: textEvents })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL, {
      modelLimits: { [id]: { defaultReasoningEffort: 'high' } },
    }), resolveApiKey: async () => 'fixture-key' })
    try {
      expect((await drain(adapter.stream(request()))).at(-1)).toMatchObject({ reason: { kind: 'stop' } })
      expect(postPaths(gateway)).toEqual(['/v1/responses', '/v1/chat/completions'])
      expect(gateway.bodies[0]).toHaveProperty('reasoning.effort', 'high')
      expect(gateway.bodies[1]).toMatchObject({ thinking: { type: 'enabled' }, reasoning_effort: 'high' })
      expect(gateway.bodies[1]).not.toHaveProperty('reasoning')
      // The refusal is remembered, so the next call does not pay for it again.
      expect((await drain(adapter.stream(request()))).at(-1)).toMatchObject({ reason: { kind: 'stop' } })
      expect(postPaths(gateway)).toEqual(['/v1/responses', '/v1/chat/completions', '/v1/chat/completions'])
    } finally { await adapter.dispose() }
  })
  it('retries once on chat completions when the Responses endpoint is missing', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    gateway.pushCompletions({ status: 404, body: '{"error":{"message":"Not found"}}' })
    gateway.pushCompletions({ events: textEvents })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL), resolveApiKey: async () => 'fixture-key' })
    try {
      expect((await drain(adapter.stream(request()))).at(-1)).toMatchObject({ reason: { kind: 'stop' } })
      expect(postPaths(gateway)).toEqual(['/v1/responses', '/v1/chat/completions'])
    } finally { await adapter.dispose() }
  })

  it('never retries a Responses rejection that is not about the protocol', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    // 402 is an account-level failure: it belongs to account failover, not to a
    // protocol retry, and must reach the caller once.
    gateway.pushCompletions({ status: 402, body: '{"error":{"message":"Out of credits","code":"insufficient_credits"}}' })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL), resolveApiKey: async () => 'fixture-key' })
    try {
      const failure = (await drain(adapter.stream(request()))).at(-1)
      expect(failure).toMatchObject({ type: 'finish', reason: { kind: 'error', failure: { code: 'QUOTA' } } })
      expect(postPaths(gateway)).toEqual(['/v1/responses'])
    } finally { await adapter.dispose() }
  })

  it('keeps a rejection that arrives after output instead of retrying', async () => {
    const gateway = await mockGateway()
    gateway.setListings([id])
    // A stream that ends without a completion is a mid-stream fault: tokens were
    // already delivered, so no protocol retry may replay them.
    gateway.pushCompletions({ events: [responsesEvents()[0]!] })
    const adapter = new OpenKodoAdapter({ config: () => responsesConfig(gateway.baseURL), resolveApiKey: async () => 'fixture-key' })
    try {
      const chunks = await drain(adapter.stream(request()))
      expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'error' } })
      expect(postPaths(gateway)).toEqual(['/v1/responses'])
    } finally { await adapter.dispose() }
  })
})

describe('inference base selection', () => {
  it('sends each protocol to the endpoint OpenKodo documents', async () => {
    const gateway = await mockGateway()
    gateway.setListings(['deepseek-v4.1-flash', 'claude-sonnet-5-5'])
    const config = configOf(gateway.baseURL), adapter = new OpenKodoAdapter({ config: () => config, resolveApiKey: async () => 'key' })
    try {
      gateway.pushCompletions({ events: textEvents })
      await drain(adapter.stream(requestOf({ model: 'deepseek-v4.1-flash' })))
      gateway.pushCompletions({ events: messagesEvents('claude-sonnet-5-5'), namedEvents: true })
      await drain(adapter.stream(requestOf({ model: 'claude-sonnet-5-5' })))
      expect(postPaths(gateway)).toEqual(['/v1/chat/completions', '/v1/messages'])
      // The Anthropic client authenticates with `x-api-key`; OpenKodo accepts it.
      expect(gateway.headers.at(-1)?.['x-api-key']).toBe('key')
    } finally { await adapter.dispose() }
  })

  it('keeps a custom deployment prefix for every protocol', () => {
    expect(modelBaseURL('openai-completions', 'https://gateway.example/prefix/v1')).toBe('https://gateway.example/prefix/v1')
    expect(modelBaseURL('openai-responses', 'https://gateway.example/prefix/v1')).toBe('https://gateway.example/prefix/v1')
    expect(modelBaseURL('anthropic-messages', 'https://gateway.example/prefix/v1')).toBe('https://gateway.example/prefix')
  })
})

describe('replay through the route', () => {
  const callId = ToolCallId('web-fetch-1')

  it('replays a signed tool call after its result', async () => {
    const gateway = await mockGateway()
    gateway.setListings(['deepseek-v4.1-flash'])
    const adapter = new OpenKodoAdapter({ config: () => configOf(gateway.baseURL), resolveApiKey: async () => 'key' })
    try {
      gateway.pushCompletions({ events: [
        JSON.stringify({ choices: [{ delta: { role: 'assistant', reasoning_content: 'visible thought', tool_calls: [
          { index: 0, id: callId, type: 'function', function: { name: 'web_fetch', arguments: '{"url":"https://example.com"}' } },
        ] }, index: 0, finish_reason: null }] }),
        JSON.stringify({ choices: [{ delta: {}, index: 0, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 3, completion_tokens: 2 } }),
        '[DONE]',
      ] })
      const assembler = new BlockAssembler()
      for await (const chunk of adapter.stream(requestOf())) assembler.push(chunk)
      expect(assembler.finish.kind).toBe('tool-calls')
      const assistant = JSON.parse(JSON.stringify(assembler.message({
        kind: 'model', provider: 'dsh-openkodo' as never, model: 'deepseek-v4.1-flash',
        replayState: assembler.replayState,
      })))
      gateway.pushCompletions({ events: textEvents })
      const resumed = await drain(adapter.stream(requestOf({ messages: [
        ...requestOf().messages, assistant,
        createToolResultMessage({ callId, content: [{ type: 'text', text: 'page contents' }], isError: false }),
      ] })))
      expect(resumed.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
      const replayed = (gateway.bodies[1] as { messages: Array<{ role: string; tool_calls?: unknown[] }> })
        .messages.find(message => message.role === 'assistant')
      expect(replayed?.tool_calls).toEqual([expect.objectContaining({ id: callId, function: { name: 'web_fetch', arguments: '{"url":"https://example.com"}' } })])
    } finally { await adapter.dispose() }
  })

  it('keeps an unsigned historical tool call usable', async () => {
    const gateway = await mockGateway()
    gateway.setListings(['deepseek-v4.1-flash'])
    const adapter = new OpenKodoAdapter({ config: () => configOf(gateway.baseURL), resolveApiKey: async () => 'key' })
    try {
      const assistant = createAssistantMessage({
        content: [{ type: 'tool-call', id: callId, name: 'web_fetch', arguments: '{"url":"https://example.com"}' }],
        source: { provider: 'dsh-openkodo' as never, model: 'deepseek-v4.1-flash' },
      })
      gateway.pushCompletions({ events: textEvents })
      const resumed = await drain(adapter.stream(requestOf({ messages: [
        ...requestOf().messages, assistant,
        createToolResultMessage({ callId, content: [{ type: 'text', text: 'page contents' }], isError: false }),
      ] })))
      expect(resumed.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
    } finally { await adapter.dispose() }
  })
})

afterEach(() => { vi.restoreAllMocks() })
