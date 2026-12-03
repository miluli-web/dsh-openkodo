/** Synthetic OpenKodo catalog rows and usage bodies; no public network is used. */

/** One authenticated `GET {baseURL}/models` row. */
export function descriptorRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'future-model', object: 'model', owned_by: 'openkodo', name: 'Future model',
    context_length: 262_144, max_output_tokens: 131_072, max_completion_tokens: 131_072,
    top_provider: { context_length: 262_144, max_completion_tokens: 131_072, is_moderated: false },
    architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] },
    supported_parameters: ['stream', 'max_tokens', 'temperature', 'top_p', 'tools', 'tool_choice',
      'response_format', 'reasoning', 'reasoning_effort'],
    ...overrides,
  }
}

/** One public `GET {origin}/api/public/models` row; prices are micro-USD per million tokens. */
export function publicRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'future-model', code: 'future-model', kind: 'chat', name: 'Future model',
    provider: 'openai', upstream_model: 'future-model', family: 'Future',
    context_window: 262_144, max_output: 131_072,
    input_price_micros_per_mtok: 1_000_000, output_price_micros_per_mtok: 4_000_000,
    cached_input_price_micros_per_mtok: 100_000, cache_write_price_micros_per_mtok: 1_250_000,
    high_input_price_micros_per_mtok: undefined, high_output_price_micros_per_mtok: undefined,
    high_cached_input_price_micros_per_mtok: undefined, high_cache_write_price_micros_per_mtok: undefined,
    high_rate_threshold_tokens: undefined,
    offpeak_input_price_micros_per_mtok: undefined, offpeak_output_price_micros_per_mtok: undefined,
    offpeak_cached_input_price_micros_per_mtok: undefined, offpeak_cache_write_price_micros_per_mtok: undefined,
    wallet_only: false,
    description: { en: 'A future model', zh: '未来的模型' },
    strengths: ['coding'],
    capabilities: ['text', 'tools', 'json', 'streaming'],
    plan_codes: ['go', 'pro', 'max'],
    coming_soon: false, is_active: true, sort_order: 1,
    created_at: '2026-10-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z',
    ...overrides,
  }
}

/** The authenticated listing body. */
export function descriptorDocument(rows: Record<string, Record<string, unknown>> | readonly Record<string, unknown>[]): { object: 'list'; data: Record<string, unknown>[] } {
  const list = Array.isArray(rows) ? rows : Object.entries(rows).map(([id, row]) => ({ ...row, id }))
  return { object: 'list', data: list as Record<string, unknown>[] }
}

/** The public catalog body. */
export function publicDocument(rows: Record<string, Record<string, unknown>> | readonly Record<string, unknown>[]): { models: Record<string, unknown>[] } {
  const list = Array.isArray(rows) ? rows : Object.entries(rows).map(([id, row]) => ({ ...row, id, code: id }))
  return { models: list as Record<string, unknown>[] }
}

/** The shared account-descriptor fixtures, keyed by model id. */
export function fixtureDescriptors(): Record<string, Record<string, unknown>> {
  return {
    'deepseek-v4.1-flash': descriptorRow({
      name: 'DeepSeek V4.1 Flash', context_length: 1_000_000, max_output_tokens: 384_000, max_completion_tokens: 384_000,
      top_provider: { context_length: 1_000_000, max_completion_tokens: 384_000, is_moderated: false },
      reasoning_efforts: ['none', 'low', 'high', 'max'],
    }),
    'deepseek-v4-pro': descriptorRow({
      name: 'DeepSeek V4 Pro', context_length: 1_000_000, max_output_tokens: 384_000, max_completion_tokens: 384_000,
      top_provider: { context_length: 1_000_000, max_completion_tokens: 384_000, is_moderated: false },
      architecture: { input_modalities: ['text'], output_modalities: ['text'] },
      reasoning_efforts: ['none', 'low', 'high', 'max'],
    }),
    'claude-sonnet-5-5': descriptorRow({
      name: 'Claude Sonnet 5.5', context_length: 200_000, max_output_tokens: 64_000, max_completion_tokens: 64_000,
      top_provider: { context_length: 200_000, max_completion_tokens: 64_000, is_moderated: false },
      reasoning_efforts: ['low', 'medium', 'high'],
    }),
    'claude-opus-5-5': descriptorRow({
      name: 'Claude Opus 5.5', context_length: 200_000, max_output_tokens: 32_000, max_completion_tokens: 32_000,
      top_provider: { context_length: 200_000, max_completion_tokens: 32_000, is_moderated: false },
    }),
    'kimi-k3': descriptorRow({
      name: 'Kimi K3', context_length: 262_144, max_output_tokens: 131_072, max_completion_tokens: 131_072,
      top_provider: { context_length: 262_144, max_completion_tokens: 131_072, is_moderated: false },
    }),
    'glm-4.6': descriptorRow({
      name: 'GLM 4.6', context_length: 200_000, max_output_tokens: 32_000, max_completion_tokens: 32_000,
      top_provider: { context_length: 200_000, max_completion_tokens: 32_000, is_moderated: false },
      reasoning_efforts: ['low', 'medium', 'high'],
    }),
  }
}

/** The shared public-catalog fixtures, keyed by model id. */
export function fixturePublicRows(): Record<string, Record<string, unknown>> {
  return {
    'deepseek-v4.1-flash': publicRow({
      name: 'DeepSeek V4.1 Flash', provider: 'deepseek', upstream_model: 'deepseek-chat', family: 'DeepSeek',
      context_window: 1_000_000, max_output: 384_000,
      // DeepSeek publishes an off-peak standard rate next to its peak rate.
      input_price_micros_per_mtok: 660_000, output_price_micros_per_mtok: 1_980_000,
      cached_input_price_micros_per_mtok: 220_000, cache_write_price_micros_per_mtok: 0,
      offpeak_input_price_micros_per_mtok: 300_000, offpeak_output_price_micros_per_mtok: 1_200_000,
      offpeak_cached_input_price_micros_per_mtok: 60_000, offpeak_cache_write_price_micros_per_mtok: 0,
      capabilities: ['text', 'reasoning', 'vision', 'tools', 'json', 'streaming', 'cache'],
      created_at: '2026-09-01T00:00:00Z',
    }),
    'deepseek-v4-pro': publicRow({
      name: 'DeepSeek V4 Pro', provider: 'deepseek', upstream_model: 'deepseek-reasoner', family: 'DeepSeek',
      context_window: 1_000_000, max_output: 384_000,
      input_price_micros_per_mtok: 1_320_000, output_price_micros_per_mtok: 3_960_000,
      cached_input_price_micros_per_mtok: 44_000, cache_write_price_micros_per_mtok: 0,
      high_input_price_micros_per_mtok: 2_640_000, high_output_price_micros_per_mtok: 7_920_000,
      high_cached_input_price_micros_per_mtok: 88_000, high_cache_write_price_micros_per_mtok: 0,
      high_rate_threshold_tokens: 200_000,
      capabilities: ['text', 'reasoning', 'tools', 'json', 'streaming', 'cache'],
      created_at: '2026-08-01T00:00:00Z',
    }),
    'claude-sonnet-5-5': publicRow({
      name: 'Claude Sonnet 5.5', provider: 'anthropic', upstream_model: 'claude-sonnet-5-5', family: 'Claude',
      context_window: 200_000, max_output: 64_000,
      input_price_micros_per_mtok: 3_000_000, output_price_micros_per_mtok: 15_000_000,
      cached_input_price_micros_per_mtok: 300_000, cache_write_price_micros_per_mtok: 3_750_000,
      capabilities: ['text', 'reasoning', 'vision', 'tools', 'anthropic', 'cache', 'streaming'],
      plan_codes: ['pro', 'max'], created_at: '2026-10-15T00:00:00Z',
    }),
    'claude-opus-5-5': publicRow({
      name: 'Claude Opus 5.5', provider: 'anthropic', upstream_model: 'claude-opus-5-5', family: 'Claude',
      context_window: 200_000, max_output: 32_000,
      input_price_micros_per_mtok: 5_000_000, output_price_micros_per_mtok: 25_000_000,
      cached_input_price_micros_per_mtok: 500_000, cache_write_price_micros_per_mtok: 6_250_000,
      capabilities: ['text', 'reasoning', 'vision', 'tools', 'anthropic', 'cache', 'streaming'],
      plan_codes: ['pro', 'max'], created_at: '2026-10-20T00:00:00Z',
    }),
    'kimi-k3': publicRow({
      name: 'Kimi K3', provider: 'moonshot', upstream_model: 'kimi-k3', family: 'Kimi',
      context_window: 262_144, max_output: 131_072,
      input_price_micros_per_mtok: 3_000_000, output_price_micros_per_mtok: 15_000_000,
      cached_input_price_micros_per_mtok: 300_000, cache_write_price_micros_per_mtok: 0,
      capabilities: ['text', 'vision', 'tools', 'json', 'streaming'],
      created_at: '2026-07-01T00:00:00Z',
    }),
    'glm-4.6': publicRow({
      name: 'GLM 4.6', provider: 'zhipu', upstream_model: 'glm-4.6', family: 'GLM',
      context_window: 200_000, max_output: 32_000,
      input_price_micros_per_mtok: 600_000, output_price_micros_per_mtok: 2_200_000,
      cached_input_price_micros_per_mtok: 110_000, cache_write_price_micros_per_mtok: 0,
      capabilities: ['text', 'reasoning', 'tools', 'json', 'streaming'],
      created_at: '2026-06-01T00:00:00Z',
    }),
    // Rows the plugin must never serve.
    'kodo-video-1': publicRow({ kind: 'video', name: 'Kodo Video 1', provider: 'kodo' }),
    'retired-chat': publicRow({ name: 'Retired chat', is_active: false }),
    'upcoming-chat': publicRow({ name: 'Upcoming chat', coming_soon: true }),
  }
}

/** One `GET {origin}/api/plugin/usage` body; every amount is micro-USD. */
export function usageBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    api_version: 1,
    plan: 'Pro', plan_code: 'pro',
    credits_remaining_micros: 187_500_000,
    credits_included_micros: 250_000_000,
    credits_per_5h_micros: 50_000_000,
    cost_5h_micros: 12_500_000,
    credits_per_week_micros: 100_000_000,
    cost_7d_micros: 40_000_000,
    requests_5h: 120, requests_limit_5h: 500,
    model_window: { model: 'deepseek-v4.1-flash', used: 120, limit: 500 },
    model_windows: [{ model: 'deepseek-v4.1-flash', used: 120, limit: 500 }],
    oldest_5h: '2026-11-20T02:00:00Z',
    oldest_7d: '2026-11-18T02:00:00Z',
    period_end: '2026-12-01T00:00:00Z',
    usage: { requests: 1_200, input_tokens: 1_000_000, output_tokens: 200_000, cost_micros: 62_500_000 },
    ...overrides,
  }
}

/** A wallet-only account: a balance without a plan grant. */
export function walletUsageBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return usageBody({
    plan: undefined, plan_code: undefined,
    credits_included_micros: undefined, credits_remaining_micros: 12_500_000,
    cost_5h_micros: 0, cost_7d_micros: 0,
    period_end: undefined, oldest_5h: undefined, oldest_7d: undefined,
    model_window: undefined, model_windows: undefined, requests_5h: undefined, requests_limit_5h: undefined,
    ...overrides,
  })
}

/** The authenticated listing for exactly these ids, using fixtures where they exist. */
export function descriptorListing(ids: readonly string[]): unknown {
  const fixtures = fixtureDescriptors()
  return descriptorDocument(Object.fromEntries(ids.map(id => [id, fixtures[id] ?? descriptorRow({ id, name: id })])))
}

/** The public catalog for exactly these ids, using fixtures where they exist. */
export function publicListing(ids: readonly string[]): unknown {
  const fixtures = fixturePublicRows()
  return publicDocument(Object.fromEntries(ids.map(id => [id, fixtures[id] ?? publicRow({ id, code: id, name: id })])))
}
