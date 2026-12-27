import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173/dev-digest-ai-catalog/'

// Tests run against the built site: run "npm run build" first.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'line',
  use: { baseURL: url, trace: 'retain-on-failure' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url, reuseExistingServer: !process.env.CI, timeout: 15_000 },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
})
