import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Only the production build has the policy: the development server needs inline styles and a socket.
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; " +
  "connect-src https://api.github.com; base-uri 'none'; form-action 'none'"
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend',
  }],
}

export default defineConfig({
  base: '/dev-digest-ai-catalog/',
  plugins: [contentSecurityPolicy],
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
