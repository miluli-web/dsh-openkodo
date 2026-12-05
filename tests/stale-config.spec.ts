/**
 * A profile written before a settings field existed must not disable the feature
 * that field now controls.
 *
 * `readConfig` reads each declared field through its live reference. A profile
 * saved before `usageHistory` existed has no reference for it, so the read used
 * to throw; the request path observes through a guard that swallows observer
 * errors, so the failure surfaced as "the History tab is silently empty" with
 * nothing in the log.
 */
import { describe, expect, it } from 'vitest'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readConfig, DEFAULT_CONFIG, type LiveConfig } from '../src/config.ts'
import { UsageHistoryStore } from '../src/history.ts'

/** A live config where every field is a reference, except the named ones. */
function liveConfigOf(missing: readonly string[]): LiveConfig {
  const values = DEFAULT_CONFIG as unknown as Record<string, unknown>
  const entries = Object.keys(values).map(key => [key,
    missing.includes(key) ? undefined : { get: () => values[key] }])
  return Object.fromEntries(entries) as unknown as LiveConfig
}

describe('readConfig with a stale profile', () => {
  it('falls back to the default for a field the profile never stored', () => {
    const config = readConfig(liveConfigOf(['usageHistory', 'usageHistoryDays']))
    // The defaults are what the running plugin needs to keep recording.
    expect(config.usageHistory).toBe(DEFAULT_CONFIG.usageHistory)
    expect(config.usageHistoryDays).toBe(DEFAULT_CONFIG.usageHistoryDays)
    expect(config.usageHistory).toBe(true)
  })

  it('still reads every stored field through its live reference', () => {
    const config = readConfig(liveConfigOf([]))
    expect(config.baseURL).toBe(DEFAULT_CONFIG.baseURL)
    expect(config.enabled).toBe(true)
  })

  it('keeps recording with the config a stale profile produces', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'history-stale-'))
    const path = join(dir, 'usage-history.json')
    const config = readConfig(liveConfigOf(['usageHistory', 'usageHistoryDays']))
    const history = new UsageHistoryStore({ path, retentionDays: config.usageHistoryDays })
    try {
      // The exact gate the request path uses.
      expect(config.usageHistory !== false && config.usageHistoryDays > 0).toBe(true)
      history.record({ at: Date.now(), ref: 'OPENKODO_API_KEY', used: 1840, remaining: 998160 })
      await history.flush()
      expect(history.summarise({ days: 7, tzOffsetMinutes: 0 }).requests).toBe(1)
    } finally {
      history.dispose()
    }
  })
})
