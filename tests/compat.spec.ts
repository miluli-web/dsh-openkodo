/**
 * Compatibility contract: what the plugin needs from the Host, and where the
 * supported lines differ.
 *
 * The `compat` CI job re-runs the whole suite against every published Host line
 * this package claims (`0.2.1-rc.5` and `0.2.2-rc.5`). Most of it passes
 * unchanged; the entries below are the few places where the Host itself behaves
 * differently, so a reader can see the gap instead of trusting an all-green run.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as {
  engines: { dsh: string }
  devDependencies: Record<string, string>
}

/** The line CI actually installed, when the compat job set it. */
const LINE = process.env.DSH_COMPAT_LINE

/** Host-internal behaviours that differ between the supported lines. */
const KNOWN_DIFFERENCES = [
  {
    area: 'SessionStore fork header',
    detail: 'DSH 0.2.2 no longer reports `header.parentSession` for a fork the way 0.2.1 did.',
    effect: 'One fork-identity case in `tests/adapter.spec.ts` skips on the 0.2.2 line.',
  },
  {
    area: 'cordis 4.1 Loader composition',
    detail: 'cordis 4.1 guards `ctx.parent` behind an injection and `Entry#id` reads '
      + '`parent.tree.ctx.fiber.entry`, so a Loader built from a bare `new Context()` cannot mount '
      + 'child entries or surface their services on the root context; the shipped runtime works '
      + 'because it composes through the boot chain.',
    effect: '`Loader composition` and `profile forms and live configuration` in `tests/plugin.spec.ts` '
      + 'skip on the 0.2.2 line (12 cases), and `scripts/installed-smoke.mjs` reports SKIP there; '
      + 'typecheck, hygiene and the rest of the suite still run.',
  },
  {
    area: 'LlmError code typing',
    detail: 'DSH 0.2.2 narrowed the constructor to its built-in code union; 0.2.1 accepted any string.',
    effect: 'The plugin raises `INVALID_CATALOG`, which both lines define.',
  },
  {
    area: '`settings.section.icon` slot',
    detail: 'DSH 0.2.2 declares the slot itself, so the plugin augmentation has to match it exactly to merge.',
    effect: 'The augmentation is the host declaration verbatim; older hosts simply gain the seat.',
  },
  {
    area: '`@deepseek-ai/dsh-error` peer',
    detail: 'DSH 0.2.2 makes `dsh-error` a peer of `dsh-llm` and does not install it transitively; '
      + 'the package publishes no 0.2.1 build.',
    effect: 'The compat job installs it per line before typechecking; this package does not depend on it.',
  },
] as const

describe('compatibility contract', () => {
  it('declares a DSH engine range that covers the lines CI exercises', () => {
    expect(manifest.engines.dsh).toContain('0.2.1-rc.5')
    // The range is open-ended upward; the upper bound is not pinned because the
    // peer ranges already state which lines are accepted.
    expect(manifest.engines.dsh).toMatch(/^>=0\.2\.1-rc\.5/)
  })

  it('reports which line this run installed', () => {
    // The baseline job leaves the variable unset; the compat job names its line,
    // so a failure report says which dependency set produced it.
    const installed = manifest.devDependencies['@deepseek-ai/dsh-llm']
    if (LINE === undefined) {
      expect(installed).toBe('0.2.1-rc.5')
    } else {
      expect(['baseline', '0.2.2']).toContain(LINE)
    }
  })

  it('documents every known Host-internal difference', () => {
    // A difference that is not written down here would look like a plugin bug in
    // the compat log. Keep the list non-empty and each entry complete.
    expect(KNOWN_DIFFERENCES.length).toBeGreaterThan(0)
    for (const entry of KNOWN_DIFFERENCES) {
      expect(entry.area.length).toBeGreaterThan(0)
      expect(entry.detail.length).toBeGreaterThan(20)
      expect(entry.effect.length).toBeGreaterThan(20)
    }
  })
})
