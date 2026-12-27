import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

export const catalog = readFileSync('fixtures/catalog.json', 'utf8')
export const TOKEN = 'github_pat_test'

interface Answer { status?: number, body?: string, headers?: Record<string, string> }

/** Answers for GitHub. Without the token, everything is 401. */
export async function mockGitHub(page: Page, file: Answer | 'offline' = {}, repository: Answer = {}) {
  await page.unroute('https://api.github.com/**')
  await page.route('https://api.github.com/**', async (route) => {
    if (file === 'offline') return route.abort('internetdisconnected')
    const headers = {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization',
      'access-control-expose-headers': 'X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (await route.request().headerValue('authorization') !== `Bearer ${TOKEN}`) return route.fulfill({ status: 401, headers, body: '{}' })
    const answer = route.request().url().includes('/contents/') ? file : repository
    return route.fulfill({ status: answer.status ?? 200, headers: { ...headers, ...answer.headers }, body: answer.body ?? catalog })
  })
}

export async function connect(page: Page, address = '') {
  await page.goto(address)
  await page.getByLabel('Paste the team token').fill(TOKEN)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await page.getByRole('button', { name: 'Disconnect' }).waitFor()
}
