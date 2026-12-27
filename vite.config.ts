import preact from '@preact/preset-vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/dev-digest-ai-catalog/',
  plugins: [preact()],
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
