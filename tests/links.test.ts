import { expect, test } from 'vitest'
import { autoUpdateSettings, formatRoute, githubLink, githubUrl, installCommands, parseRoute, type Route, suggestUrl } from '../src/links.ts'
import { loadFixture } from './fixture.ts'

const fixture = loadFixture()
const skill = fixture.artifacts.find((a) => a.id === 'skill:dev-tools/code-review')!
const document = fixture.artifacts.find((a) => a.type === 'document')!

test('routes survive a round trip', () => {
  for (const route of [
    { page: 'search', query: 'c++ & #1', type: 'skill' }, { page: 'search', query: '', type: null },
    { page: 'artifact', id: 'document:docs/a b.md' }, { page: 'artifact', id: 'skill:p/100%' },
  ] as Route[]) expect(parseRoute(formatRoute(route))).toEqual(route)
})
test('addresses have a stable form', () => {
  expect(formatRoute({ page: 'search', query: 'code review', type: 'skill' })).toBe('#/search?q=code+review&type=skill')
  expect(formatRoute({ page: 'artifact', id: 'skill:p/a' })).toBe('#/artifact/skill%3Ap%2Fa')
})
test.each(['', '#', '#usage', '#/nowhere', '#/artifact/', '#/artifact/%E0%A4%A', '#/search?type=constructor'])(
  'address %j gives an empty search', (hash) => expect(parseRoute(hash)).toEqual({ page: 'search', query: '', type: null }))
test('a skill installs its plugin', () => expect(installCommands(fixture, skill)).toEqual({
  add: 'claude plugin marketplace add acme/tools', install: 'claude plugin install dev-tools@acme-tools' }))
test('a document has no command', () => expect(installCommands(fixture, document)).toBeNull())
test('an unsafe name gives no command', () => {
  expect(installCommands(fixture, { ...skill, plugin: 'a; rm -rf ~' })).toBeNull()
  expect(installCommands(fixture, { ...skill, plugin: '--help' })).toBeNull()
  expect(installCommands({ ...fixture, marketplace: { ...fixture.marketplace, name: '$(x)' } }, skill)).toBeNull()
  expect(installCommands({ ...fixture, marketplace: { ...fixture.marketplace, repo: 'a/b;c' } }, skill)).toBeNull()
})
test('the settings turn on automatic updates', () => expect(JSON.parse(autoUpdateSettings(fixture))).toEqual({
  extraKnownMarketplaces: { 'acme-tools': { source: { source: 'github', repo: 'acme/tools' }, autoUpdate: true } } }))
test('GitHub links point to the indexed commit', () => expect(githubUrl(fixture, 'docs/a b#1.md'))
  .toBe('https://github.com/acme/tools/blob/0123456789abcdef0123456789abcdef01234567/docs/a%20b%231.md'))
test('suggestion carries the query', () => {
  const url = new URL(suggestUrl('pdf & csv'))
  expect(url.origin + url.pathname).toBe('https://github.com/DanZhul/dev-digest-ai-marketplace/issues/new')
  expect(url.searchParams.get('title')).toBe('Suggestion: pdf & csv')
})
test.each([
  ['plugins/a/README.md', 'docs/x.md', 'plugins/a/docs/x.md'],
  ['plugins/a/README.md', './../b/y.md#part', 'plugins/b/y.md#part'],
  ['plugins/a/README.md', '/LICENSE', 'LICENSE'],
  ['README.md', 'docs/a%20b%231.md?plain=1', 'docs/a%20b%231.md?plain=1'],
  ['README.md', '100%.md', '100%25.md'],
  ['README.md', '../../../../other/repo', 'other/repo'],
])('in %s, the link %s opens %s', (file, link, expected) => expect(githubLink(fixture, file, link))
  .toBe(`https://github.com/acme/tools/blob/0123456789abcdef0123456789abcdef01234567/${expected}`))
