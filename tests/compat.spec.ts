/**
 * Compatibility contract: what the plugin needs from the Host, and where the
 * supported lines differ.
 *
 * The `compat` CI job re-runs the available suites against the published Host lines
 * listed in CI. Most of it passes unchanged; the entries below are the
 * places where the Host itself behaves differently, so a reader can see the gap
 * instead of trusting an all-green run.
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
    detail: 'DSH 0.2.2 and later no longer report `header.parentSession` for a fork the way 0.2.1 did.',
    effect: 'One fork-identity case in `tests/adapter.spec.ts` skips on every line but the baseline.',
  },
  {
    area: 'cordis 4.1+ Loader composition',
    detail: 'cordis 4.1 guards `ctx.parent` behind an injection and `Entry#id` reads '
      + '`parent.tree.ctx.fiber.entry`, so a Loader built from a bare `new Context()` cannot mount '
      + 'child entries or surface their services on the root context; the shipped runtime works '
      + 'because it composes through the boot chain.',
    effect: '`Loader composition` and `profile forms and live configuration` in `tests/plugin.spec.ts` '
      + 'skip off the baseline (12 cases), and `scripts/installed-smoke.mjs` reports SKIP.',
  },
  {
    area: 'Cordis config validation dispatch',
    detail: 'Cordis 4.0 passes the owning fiber as the receiver; 4.1 and later pass it as a positional argument.',
    effect: 'The config-validation suite mounts a real fiber and exercises candidate resolution on every line, independent of the baseline-only Loader suites.',
  },
  {
    area: 'Host UI primitives entry point',
    detail: 'DSH 0.2.1/0.2.2 export `Button`, `Switch`, `Tag` and the icons from the package root. '
      + 'DSH 0.2.3 keeps the root as its empty Host entry and serves them from the `./client` subpath.',
    effect: '`src/client/primitives.ts` is the one import; `scripts/retarget.mjs` points its specifier '
      + 'at whichever entry the installed Host ships.',
  },
  {
    area: 'Client bundle format',
    detail: 'DSH 0.2.3, 0.4.0 and 0.4.1 ship their browser packages as `__ModuleLoader__` chunks that only the running '
      + 'page installs, where 0.2.1/0.2.2 shipped plain ESM a test can import.',
    effect: 'Every `*.client.spec.tsx` suite needs that loader, so it cannot run on the 0.2.3, 0.4.0 and 0.4.1 lines; the '
      + 'compat job runs the Host-side suites there and covers the client surface on the other lines.',
  },
  {
    area: '0.4 Session store/data split',
    detail: 'DSH 0.4 moves session construction to dsh-session-store and data to dsh-session-data.',
    effect: 'Adapter tests mount the real new store, enter/announce sessions and restore through validated ArraySessionData; only the old fork header assertion remains baseline-only.',
  },
  {
    area: 'LlmError code typing',
    detail: 'DSH 0.2.2 narrowed the constructor to its built-in code union; 0.2.1 accepted any string.',
    effect: 'The plugin raises `INVALID_CATALOG`, which every supported line defines.',
  },
  {
    area: '`settings.section.icon` slot',
    detail: 'DSH 0.2.2 declares the slot itself, so the plugin augmentation has to match it exactly to merge.',
    effect: 'The augmentation is the host declaration verbatim; older hosts simply gain the seat.',
  },
  {
    area: 'Retry vocabulary growth',
    detail: 'Each Host line may add retryable codes; 0.2.3 added `INVALID_TOOL_ARGUMENTS`.',
    effect: 'The retry-policy assertion checks the codes the plugin configures instead of the full set.',
  },
  {
    area: '`@deepseek-ai/dsh-error` peer',
    detail: 'DSH 0.2.2 and later make `dsh-error` a peer of `dsh-llm` and do not install it '
      + 'transitively; the package publishes no 0.2.1 build.',
    effect: 'The compat job installs it per line before typechecking; this package does not depend on it.',
  },
] as const

describe('compatibility contract', () => {
  it('declares a DSH engine range that covers the lines CI exercises', () => {
    expect(manifest.engines.dsh).toContain('0.2.1-rc.5')
    // The range is open-ended upward; the upper bound is not pinned because the
    // range declares the minimum Host version, not verification of later lines.
    expect(manifest.engines.dsh).toMatch(/^>=0\.2\.1-rc\.5/)
  })

  it('reports which line this run installed', () => {
    // The baseline job leaves the variable unset; a compat job names its line, so
    // a failure report says which dependency set produced it.
    const installed = manifest.devDependencies['@deepseek-ai/dsh-llm']
    if (LINE === undefined) {
      expect(installed).toBe('0.2.1-rc.5')
    } else {
      expect(['baseline', '0.2.2', '0.2.3', '0.4.0', '0.4.1']).toContain(LINE)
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
