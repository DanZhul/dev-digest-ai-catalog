import { expect, test, vi } from 'vitest'
import { loadCatalog } from '../src/github.ts'
import { loadFixture } from './fixture.ts'

const FILE = 'https://api.github.com/repos/DanZhul/dev-digest-ai-marketplace/contents/catalog.json?ref=catalog-data'
const REPOSITORY = 'https://api.github.com/repos/DanZhul/dev-digest-ai-marketplace'
const json = (body: unknown, status = 200, headers = {}) => () => new Response(JSON.stringify(body), { status, headers })

/** Answers by address, like GitHub does. An unexpected address fails the test. */
const github = (routes: Record<string, () => Response>) =>
  vi.fn<typeof fetch>(async (url) => {
    const route = routes[String(url)]
    if (!route) throw new Error(`Unexpected request to ${url}`)
    return route()
  })
const failure = (routes: Record<string, () => Response>) =>
  loadCatalog('abc', github(routes)).then(() => { throw new Error('expected a failure') }, (error) => error)

test('returns the catalog', async () => {
  expect(await loadCatalog('abc', github({ [FILE]: json(loadFixture()) }))).toEqual(loadFixture())
})
test('requests raw content without storing it', async () => {
  const fetchFn = github({ [FILE]: json(loadFixture()) })
  await loadCatalog('abc\n', fetchFn)
  const [url, init] = fetchFn.mock.calls[0]
  expect(url).toBe(FILE)
  expect(init?.cache).toBe('no-store')
  expect(new Headers(init?.headers).get('accept')).toBe('application/vnd.github.raw+json')
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer abc')
})

const limited = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1700000000' }
test.each([
  ['a newer schema', { [FILE]: json({ ...loadFixture(), schemaVersion: 2 }) }, 'unsupported'],
  ['a body that is not JSON', { [FILE]: () => new Response('<html>') }, 'unsupported'],
  ['401', { [FILE]: json({}, 401) }, 'invalid-token'],
  ['404 with access to the repository', { [FILE]: json({}, 404), [REPOSITORY]: json({}) }, 'not-built'],
  ['404 without access to the repository', { [FILE]: json({}, 404), [REPOSITORY]: json({}, 404) }, 'no-access'],
  ['a rate limit on the second request', { [FILE]: json({}, 404), [REPOSITORY]: json({}, 403, limited) }, 'rate-limit'],
  ['403', { [FILE]: json({}, 403, { 'x-ratelimit-remaining': '10' }) }, 'no-access'],
  ['a server error', { [FILE]: json({}, 502) }, 'offline'],
])('%s', async (_, routes, kind) => expect(await failure(routes)).toMatchObject({ kind }))

test.each([403, 429])('%i with an exhausted limit gives the retry time', async (status) => {
  expect(await failure({ [FILE]: json({}, status, limited) }))
    .toMatchObject({ kind: 'rate-limit', retryAt: new Date('2023-11-14T22:13:20Z') })
})
test('retry-after also gives the retry time', async () => {
  const error = await failure({ [FILE]: json({}, 403, { 'retry-after': '60' }) })
  expect(error.kind).toBe('rate-limit')
  expect(Math.abs(error.retryAt - Date.now() - 60_000)).toBeLessThan(5_000)
})
test('a network failure is offline', async () => {
  await expect(loadCatalog('abc', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))).rejects.toMatchObject({ kind: 'offline' })
})
test.each(['', '  ', 'tok\u00e9n', '\u0442\u043e\u043a\u0435\u043d', 'two words'])('token %j is rejected without a request', async (token) => {
  const fetchFn = vi.fn()
  await expect(loadCatalog(token, fetchFn)).rejects.toMatchObject({ kind: 'invalid-token' })
  expect(fetchFn).not.toHaveBeenCalled()
})
