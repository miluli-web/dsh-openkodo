import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    setupFiles: ['tests/setup.ts'],
    include: ['tests/*.spec.ts', 'tests/*.client.spec.tsx'],
    testTimeout: 15000,
    sequence: { hooks: 'stack' },
    server: { deps: { inline: ['@deepseek-ai/dsh-client-ui-primitives', 'openkodo-pi-ai'] } },
  },
})
