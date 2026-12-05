import { defineConfig } from 'vitest/config'

/**
 * The `0.2.3` Host line ships its browser packages as `__ModuleLoader__` chunks
 * that only the running page installs, so a jsdom suite cannot import the Host
 * primitives there. The compat job sets `DSH_COMPAT_LINE`; on that line the
 * Host-side suites still run and the client suites are excluded, which
 * `tests/compat.spec.ts` records as a known difference.
 */
const clientSuitesUnavailable = process.env.DSH_COMPAT_LINE === '0.2.3'

export default defineConfig({
  test: {
    setupFiles: ['tests/setup.ts'],
    include: clientSuitesUnavailable
      ? ['tests/*.spec.ts']
      : ['tests/*.spec.ts', 'tests/*.client.spec.tsx'],
    testTimeout: 15000,
    sequence: { hooks: 'stack' },
    server: { deps: { inline: ['@deepseek-ai/dsh-client-ui-primitives', 'openkodo-pi-ai'] } },
  },
})
