import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // A margin for a busy machine. The PRD and ADR tests write pages of about 3.6 MB (Mermaid is
    // inline), and the quality tests run git: under load, one test can need more than the 5 s default.
    testTimeout: 20000,
  },
})
