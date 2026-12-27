import { expect, test } from '@playwright/test'
import { catalog, connect, mockGitHub } from './helpers.ts'

const address = (id: string) => `#/artifact/${encodeURIComponent(id)}`
test.beforeEach(({ page }) => mockGitHub(page))

test('text of a skill cannot run scripts', async ({ page }) => {
  await connect(page, address('skill:broken-tools/broken'))
  await expect(page.getByText('This text stays searchable.')).toBeVisible()
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false)
  await expect(page.getByText(/Invalid frontmatter/)).toBeVisible()
})

test('a plugin links to its components and back', async ({ page }) => {
  await connect(page, address('plugin:dev-tools'))
  await page.getByRole('region', { name: 'Components' }).getByRole('link', { name: 'code-review' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'code-review' })).toBeVisible()
  await page.getByRole('link', { name: 'dev-tools', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'dev-tools' })).toBeVisible()
})

test('a plugin shows examples, version, GitHub link, and install commands', async ({ page }) => {
  await connect(page, address('plugin:dev-tools'))
  await expect(page.getByRole('region', { name: 'Example prompts' })).toContainText('Write tests for the payment module')
  await expect(page.getByText('v1.2.0')).toBeVisible()
  await expect(page.getByRole('link', { name: 'View on GitHub' }))
    .toHaveAttribute('href', 'https://github.com/acme/tools/blob/0123456789abcdef0123456789abcdef01234567/plugins/dev-tools/README.md')
  await expect(page.getByText('claude plugin marketplace add acme/tools')).toBeVisible()
  await expect(page.getByText('claude plugin install dev-tools@acme-tools')).toBeVisible()
})

test('links in the text do not break the address', async ({ page }) => {
  await connect(page, address('plugin:dev-tools'))
  await page.getByText('usage', { exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'dev-tools' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'the checklist' }))
    .toHaveAttribute('href', /\/plugins\/dev-tools\/skills\/code-review\/references\/checklist\.md$/)
})

test('shows what a plugin can access', async ({ page }) => {
  await connect(page, address('plugin:dev-tools'))
  const access = page.getByRole('region', { name: 'What it can access' })
  await expect(access).toContainText('PostToolUse')
  await expect(access).toContainText('${CLAUDE_PLUGIN_ROOT}/scripts/format.sh')
  await expect(access).toContainText('npx -y acme-issues-server')
  await expect(access).toContainText('ISSUES_KEY')
  await expect(access).toContainText('Runs without asking')
  await expect(access).toContainText('Bash(git diff:*)')
  await expect(access).toContainText('Can use all available tools')
  await expect(access).toContainText('This list is generated automatically. It is not a security review.')
})

test('an agent with a tool list is shown as limited', async ({ page }) => {
  const data = JSON.parse(catalog)
  data.artifacts.find((a: { id: string }) => a.id === 'agent:dev-tools/test-writer').access.agentTools = ['Read', 'Grep']
  await mockGitHub(page, { body: JSON.stringify(data) })
  await connect(page, address('agent:dev-tools/test-writer'))
  const access = page.getByRole('region', { name: 'What it can access' })
  await expect(access).toContainText('Limited to these tools')
  await expect(access).toContainText('Grep')
  await expect(access).not.toContainText('Can use all available tools')
})

test('a component without special access says so', async ({ page }) => {
  await connect(page, address('command:dev-tools/changelog'))
  await expect(page.getByRole('region', { name: 'What it can access' })).toContainText('This component alone')
  await page.getByRole('link', { name: 'what the whole dev-tools plugin can access' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'dev-tools' })).toBeVisible()
})

test('an unreadable file makes the access list incomplete, also for components', async ({ page }) => {
  const data = JSON.parse(catalog)
  data.artifacts.find((a: { id: string }) => a.id === 'plugin:broken-tools').warnings = ['.mcp.json: invalid JSON']
  await mockGitHub(page, { body: JSON.stringify(data) })
  await connect(page, address('plugin:broken-tools'))
  const access = page.getByRole('region', { name: 'What it can access' })
  await expect(access).toContainText('This list may be incomplete')
  await expect(access).not.toContainText('Nothing found')
  await page.goto(address('skill:broken-tools/broken'))
  await expect(page.getByRole('heading', { level: 1, name: 'broken' })).toBeVisible()
  await expect(access).toContainText('This list may be incomplete')
})

test('access of an external plugin is unknown', async ({ page }) => {
  await connect(page, address('plugin:remote-tools'))
  await expect(page.getByText('Unknown. Check the source.')).toBeVisible()
})

test('a document has neither install commands nor access', async ({ page }) => {
  await connect(page, address('document:docs/onboarding.md'))
  await expect(page.getByRole('heading', { level: 1, name: 'Onboarding' })).toBeVisible()
  await expect(page.getByText('claude plugin install')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'What it can access' })).toHaveCount(0)
})

test('an unknown artifact links to the search', async ({ page }) => {
  await connect(page, address('skill:none/none'))
  await expect(page.getByRole('heading', { name: 'Artifact not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Search the catalog' }).click()
  await expect(page.getByRole('searchbox')).toBeVisible()
})

test('Back from an artifact restores the search', async ({ page }) => {
  await connect(page, '#/search?q=review')
  await page.getByRole('link', { name: 'Details of code-review' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'code-review' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('review')
})

test('the policy blocks other servers', async ({ page }) => {
  let reached = false
  await page.route('https://example.com/**', (route) => {
    reached = true
    return route.fulfill({ body: 'x', headers: { 'access-control-allow-origin': '*' } })
  })
  const problems: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()) })
  await connect(page, address('plugin:dev-tools'))
  expect(problems).toEqual([])
  expect(await page.evaluate(() => fetch('https://example.com/').then(() => 'loaded', () => 'blocked'))).toBe('blocked')
  expect(reached).toBe(false)
})

test('an artifact page fits a phone 360 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await connect(page, address('plugin:dev-tools'))
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})
