import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/dev-digest-ai-catalog/',
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
