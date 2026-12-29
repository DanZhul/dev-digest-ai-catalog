import { expect, type Page, test } from '@playwright/test'
import { catalog, connect, mockGitHub, TOKEN } from './helpers.ts'

const searchField = (page: Page) => page.getByRole('searchbox')
const cards = (page: Page) => page.getByRole('article')
const card = (page: Page, name: string) => cards(page).filter({ has: page.getByRole('heading', { name, exact: true }) })
const filter = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.beforeEach(({ page }) => mockGitHub(page))

test('a shared search link gives the same results after connecting', async ({ page }) => {
  await connect(page, '#/search?q=code+review&type=skill')
  await expect(searchField(page)).toHaveValue('code review')
  await expect(filter(page, 'Skills')).toHaveAttribute('aria-pressed', 'true')
  await expect(cards(page).first()).toContainText('code-review')
})

test('a remembered token survives a reload, and disconnecting deletes it', async ({ page }) => {
  await connect(page)
  await page.reload()
  await expect(searchField(page)).toBeVisible()
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(page.getByLabel('Paste the team token')).toBeVisible()
  await expect(cards(page)).toHaveCount(0)
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
})

test('without "Remember", the token stays in this tab only', async ({ page }) => {
  await page.goto('')
  await page.getByLabel('Remember on this device').uncheck()
  await page.getByLabel('Paste the team token').fill(` ${TOKEN}\n`)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(searchField(page)).toBeVisible()
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 1])
})

test.describe('errors', () => {
  const limited = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1700000000' }
  const cases = [
    ['no access', { status: 404 }, { status: 404 },
      'This token cannot access DanZhul/dev-digest-ai-marketplace. Check that you copied the team token.'],
    ['no index', { status: 404 }, {}, 'The catalog has not been built yet.'],
    ['rate limit', { status: 403, headers: limited }, {}, /Too many requests\. Try again at .*\d{1,2}:\d{2}.*\./],
    ['newer schema', { body: '{"schemaVersion":2}' }, {}, 'Reload the page or contact the marketplace owner.'],
  ] as const
  for (const [name, file, repository, text] of cases) {
    test(name, async ({ page }) => {
      await mockGitHub(page, file, repository)
      await page.goto('')
      await page.getByLabel('Paste the team token').fill(TOKEN)
      await page.getByRole('button', { name: 'Connect', exact: true }).click()
      await expect(page.getByRole('alert')).toHaveText(text)
    })
  }
  test('an expired token opens the connect form and is deleted', async ({ page }) => {
    await connect(page)
    await mockGitHub(page, { status: 401 })
    await page.reload()
    await expect(page.getByRole('alert')).toHaveText('This token no longer works. Get a new one from the owner.')
    await expect(page.getByLabel('Paste the team token')).toBeVisible()
    expect(await page.evaluate(() => localStorage.length)).toBe(0)
  })
  test('no network offers a retry that keeps the token', async ({ page }) => {
    await connect(page)
    await mockGitHub(page, 'offline')
    await page.reload()
    await expect(page.getByRole('alert')).toHaveText('No connection.')
    await mockGitHub(page)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(searchField(page)).toBeVisible()
  })
})

test('typing updates results and the address, and reload and Back restore them', async ({ page }) => {
  await connect(page)
  await expect(cards(page)).toHaveCount(3)
  await searchField(page).fill('review')
  await expect(cards(page).first()).toContainText('code-review')
  await expect(cards(page).first().locator('mark')).toHaveText(/review/i)
  await expect(page).toHaveURL(/#\/search\?q=review$/)
  await page.reload()
  await expect(searchField(page)).toHaveValue('review')
  await filter(page, 'Documents').click()
  await expect(page).toHaveURL(/type=document$/)
  await page.goBack()
  await expect(filter(page, 'All')).toHaveAttribute('aria-pressed', 'true')
  await expect(cards(page).first()).toContainText('code-review')
})

test('search keeps working when the browser limits address changes', async ({ page }) => {
  await connect(page)
  // Safari throws after 100 changes in 10 seconds.
  await page.evaluate(() => {
    const original = history.replaceState
    history.replaceState = () => { throw new DOMException('Too many calls', 'SecurityError') }
    Object.assign(window, { allowChanges: () => { history.replaceState = original } })
  })
  await searchField(page).pressSequentially('review')
  await expect(searchField(page)).toHaveValue('review')
  await expect(cards(page).first()).toContainText('code-review')
  await page.evaluate(() => (window as unknown as { allowChanges: () => void }).allowChanges())
  await expect(page).toHaveURL(/#\/search\?q=review$/)
})

test('a delayed address change does not undo a later navigation', async ({ page }) => {
  await connect(page)
  await page.evaluate(() => {
    const original = history.replaceState
    history.replaceState = () => {
      history.replaceState = original
      throw new DOMException('Too many calls', 'SecurityError')
    }
  })
  await searchField(page).fill('review')
  await filter(page, 'Skills').click()
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL(/#\/search\?q=review&type=skill$/)
})

test('without browser storage, the token works until the page is reloaded', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, { get() { throw new DOMException('Denied', 'SecurityError') } })
    }
  })
  await connect(page)
  await expect(searchField(page)).toBeVisible()
  await page.getByRole('button', { name: 'Disconnect' }).click()
  await expect(page.getByLabel('Paste the team token')).toBeVisible()
})

test('a Cyrillic query shows a reminder', async ({ page }) => {
  await connect(page)
  await searchField(page).fill('\u0441\u043a\u0456\u043b')
  await expect(page.getByText('Search in English')).toBeVisible()
})

test('no results offers a suggestion with the query', async ({ page }) => {
  await connect(page)
  await searchField(page).fill('zzzzzz')
  await expect(cards(page)).toHaveCount(0)
  await expect(page.getByText('Nothing found')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Suggest it' })).toHaveAttribute('href', /issues\/new\?title=Suggestion%3A\+zzzzzz/)
  await expect(page.getByText(/GitHub account with access/)).toBeVisible()
})

test('copies the install command of the whole plugin', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await connect(page, '#/search?q=code+review')
  const first = card(page, 'code-review')
  await first.getByRole('button', { name: /^Copy install command/ }).click()
  await expect(first).toContainText('whole dev-tools plugin')
  if (browserName === 'chromium') {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('claude plugin install dev-tools@acme-tools')
  }
  await expect(page.getByText('claude plugin marketplace add acme/tools')).toBeVisible()
  await expect(page.getByText('Run once')).toBeVisible()
})

test('explains how to turn on automatic updates', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await connect(page)
  await expect(page.getByRole('heading', { name: 'Turn on automatic updates' })).toBeVisible()
  await page.getByRole('button', { name: /^Copy settings/ }).click()
  if (browserName === 'chromium') {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('"autoUpdate": true')
  }
})

test('a document has no install button', async ({ page }) => {
  await connect(page, '#/search?type=document')
  await expect(cards(page)).toHaveCount(1)
  await expect(cards(page).getByRole('button')).toHaveCount(0)
})

test('the footer shows when and from what the index was built', async ({ page }) => {
  await connect(page)
  await expect(page.getByRole('contentinfo')).toContainText('0123456')
  await expect(page.getByRole('contentinfo')).toContainText(/20\d\d/)
})

test('everything works with the keyboard only', async ({ page, browserName }) => {
  // Safari moves between all controls with Option+Tab unless the user changes a system setting.
  const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  const tabTo = async (name: RegExp) => {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(next)
      const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '')
      if (name.test(label)) return
    }
    throw new Error(`Cannot reach ${name} with the keyboard`)
  }
  await page.goto('')
  await expect(page.getByLabel('Paste the team token')).toBeFocused()
  await page.keyboard.type(TOKEN)
  await page.keyboard.press('Enter')
  await expect(searchField(page)).toBeFocused()
  await page.keyboard.type('review')
  await tabTo(/^Skills$/)
  await page.keyboard.press('Enter')
  await expect(filter(page, 'Skills')).toHaveAttribute('aria-pressed', 'true')
  await tabTo(/^Copy install command for code-review/)
  await page.keyboard.press('Enter')
  await expect(card(page, 'code-review')).toContainText('whole dev-tools plugin')
})

test('fits a phone 360 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await page.goto('')
  expect(await overflow()).toBe(0)
  await connect(page, '#/search?q=review')
  await expect(cards(page).first()).toBeVisible()
  expect(await overflow()).toBe(0)
})

test('a marketplace without plugins says so instead of "Nothing found"', async ({ page }) => {
  const data = JSON.parse(catalog)
  data.artifacts = data.artifacts.filter((a: { type: string }) => a.type === 'document')
  await mockGitHub(page, { body: JSON.stringify(data) })
  await connect(page)
  await expect(page.getByText('There are no plugins yet.')).toBeVisible()
  await expect(page.getByText('Nothing found')).toHaveCount(0)
})
