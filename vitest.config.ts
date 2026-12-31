import { configDefaults, defineConfig } from 'vitest/config'

/**
 * The `0.2.3`, `0.4.0` and `0.4.1` Host lines ship their browser packages as `__ModuleLoader__` chunks
 * that only the running page installs, so a jsdom suite cannot import the Host
 * primitives there. The compat job sets `DSH_COMPAT_LINE`; on that line the
 * Host-side suites still run and the client suites are excluded, which
 * `tests/compat.spec.ts` records as a known difference.
 */
const compatLine = process.env.DSH_COMPAT_LINE
const clientSuitesUnavailable = compatLine === '0.2.3' || compatLine === '0.4.0' || compatLine === '0.4.1'

export default defineConfig({
  test: {
    setupFiles: ['tests/setup.ts'],
    include: clientSuitesUnavailable
      ? ['tests/*.spec.ts']
      : ['tests/*.spec.ts', 'tests/*.client.spec.tsx'],
    // The release-notes suite exercises release tooling (changelog parity and
    // the generated compare link), not Host compatibility. `core` already
    // runs it on every OS and Node combination; repeating it on each compat
    // line only multiplies the same signal, so compat skips it.
    exclude: compatLine
      ? [...configDefaults.exclude, 'tests/release-notes.spec.ts']
      : configDefaults.exclude,
    testTimeout: 15000,
    sequence: { hooks: 'stack' },
    server: { deps: { inline: ['@deepseek-ai/dsh-client-ui-primitives', 'openkodo-pi-ai'] } },
  },
})
