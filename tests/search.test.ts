import { describe, expect, test } from 'vitest'
import type { Artifact, ArtifactType } from '../src/catalog.ts'
import { createSearch, hasCyrillic } from '../src/search.ts'
import { loadFixture } from './fixture.ts'

const search = createSearch(loadFixture().artifacts)
const ids = (q: string, type: ArtifactType | null = null) => search(q, type).map((r) => r.artifact.id)
const SKILL = 'skill:dev-tools/code-review'

const artifact = (name: string, fields: Partial<Artifact> = {}): Artifact => ({
  id: `skill:p/${name}`, type: 'skill', name, displayName: null, description: '', keywords: [], plugin: 'p', version: null,
  path: `plugins/p/skills/${name}/SKILL.md`, body: '', files: [], external: false, warnings: [], ...fields,
  access: { hooks: [], scripts: [], mcpServers: [], allowedTools: [], agentTools: null },
})

test('finds the skill first', () => expect(ids('I need a skill for code review')[0]).toBe(SKILL))
test('finds a word from a supporting file', () => {
  const [first] = search('idempotency', null)
  expect(first.artifact.id).toBe(SKILL)
  expect(first.excerpt?.match.toLowerCase()).toBe('idempotency')
})
test.each(['reviewing', 'REVIEW', 'reviwe', 'reveiw', 'revew'])('%s finds the skill', (query) => expect(ids(query)).toContain(SKILL))
test('short words must match exactly', () => {
  expect(createSearch([artifact('one', { body: 'cats' })])('bats', null)).toEqual([])
})
test('type words alone still show results', () => {
  expect(ids('I need a skill')[0]).toMatch(/^skill:/)
  expect(ids('I need a skill').length).toBe(loadFixture().artifacts.length)
})
test('filler words alone behave like an empty query', () => {
  expect(ids('I need')).toEqual(ids(''))
  expect(ids("I'm looking for")).toEqual(ids(''))
})
test('empty query lists plugins alphabetically', () =>
  expect(ids('')).toEqual(['plugin:broken-tools', 'plugin:dev-tools', 'plugin:remote-tools']))
test('empty query with a filter lists that type', () => expect(ids('', 'agent')).toEqual(['agent:dev-tools/test-writer']))
test('filter limits the type', () => {
  expect(ids('test', 'agent').length).toBeGreaterThan(0)
  expect(ids('test', 'agent').every((id) => id.startsWith('agent:'))).toBe(true)
})
test('detects Cyrillic', () => {
  expect(hasCyrillic('\u0441\u043a\u0456\u043b')).toBe(true)
  expect(hasCyrillic('caf\u00e9')).toBe(false)
})
test('more matched words rank higher', () => {
  const find = createSearch([artifact('alpha'), artifact('other', { body: 'alpha beta' })])
  expect(find('alpha beta', null).map((r) => r.artifact.name)).toEqual(['other', 'alpha'])
})
test('a match in the name ranks above a match in the text', () => {
  const find = createSearch([artifact('other', { body: 'alpha' }), artifact('alpha')])
  expect(find('alpha', null).map((r) => r.artifact.name)).toEqual(['alpha', 'other'])
})
test('finds words next to code punctuation', () => {
  expect(createSearch([artifact('one', { body: 'Run `deploy` with $TARGET=x' })])('deploy target', null)).toHaveLength(1)
})
test('ordinary object property names are ordinary words', () => {
  expect(createSearch([artifact('one', { body: 'the constructor' })])('constructor', null)).toHaveLength(1)
})

test.each([
  'help me review code', 'can you help me with code review', 'How can I review my code before a PR', "'code review'",
  "I'd like a tool that's good at reviewing code",
])('%s ranks the skill above long texts', (query) => {
  const chatter = 'Can you help me? How do I like what is good before that? Do it with a PR. Review the code of this tool.'
  const find = createSearch([
    ...loadFixture().artifacts,
    artifact('landing-copy', { description: 'Help with landing pages', body: chatter.replace('Review the code', 'Write the text') }),
    artifact('plan', { type: 'document', plugin: null, body: `${chatter} `.repeat(50) }),
  ])
  expect(find(query, null)[0].artifact.id).toBe(SKILL)
})

test('finds every long word with any single typo, and while it is typed', () => {
  const words = ['deployment', 'documentation', 'security', 'performance', 'configuration', 'authentication', 'reviewing', 'testing']
  const missed: string[] = []
  for (const word of words) {
    const find = createSearch([artifact('one', { body: `The ${word} guide` })])
    const variants = new Set<string>()
    for (let i = 0; i <= word.length; i++) {
      variants.add(`${word.slice(0, i)}x${word.slice(i)}`)
      if (i < word.length) variants.add(word.slice(0, i) + word.slice(i + 1)).add(`${word.slice(0, i)}x${word.slice(i + 1)}`)
      if (i < word.length - 1) variants.add(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2))
      if (i > 2) variants.add(word.slice(0, i))
    }
    for (const variant of variants) if (!find(variant, null).length) missed.push(variant)
  }
  expect(missed).toEqual([])
})
test('a typo is forgiven in another form of the word', () => {
  expect(createSearch([artifact('one', { body: 'reviews' })])('reviwing', null)).toHaveLength(1)
})

describe('excerpt', () => {
  test('is cut at word boundaries', () => {
    const words = Array.from({ length: 60 }, (_, i) => `w${i}`).join(' ')
    const [{ excerpt }] = createSearch([artifact('one', { body: `${words}\n\nneedle ${words}` })])('needle', null)
    expect(excerpt?.match).toBe('needle')
    expect(excerpt?.before).toMatch(/^\u2026(w\d+ )+$/)
    expect(excerpt?.after).toMatch(/^( w\d+)+\u2026$/)
    expect(excerpt!.before.length).toBeLessThanOrEqual(81)
    expect(excerpt!.after.length).toBeLessThanOrEqual(81)
    expect(excerpt?.before.trim().endsWith('w59')).toBe(true)
  })
  test('is absent when only the name matches', () => {
    expect(createSearch([artifact('needle')])('needle', null)[0].excerpt).toBeNull()
  })
  test('a short text is shown whole', () => {
    expect(createSearch([artifact('one', { description: 'A needle here' })])('needle', null)[0].excerpt)
      .toEqual({ before: 'A ', match: 'needle', after: ' here' })
  })
})

test('answers within 100 ms on 500 artifacts', () => {
  let seed = 1
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const syllables = ['re', 'view', 'co', 'de', 'test', 'plan', 'ing', 'data', 'ba', 'se', 'lo', 'gic', 'form', 'er', 'mi', 'gra']
  const vocabulary = Array.from({ length: 5000 }, () => Array.from({ length: 2 + random(3) }, () => syllables[random(16)]).join(''))
  const text = (length: number) => {
    let result = ''
    while (result.length < length) result += `${vocabulary[random(random(5000) + 1)]} `
    return result
  }
  const find = createSearch(Array.from({ length: 500 }, (_, i) => artifact(`skill-${i}`, { description: text(100), body: text(10_000) })))
  const times = Array.from({ length: 20 }, (_, i) => {
    const query = i % 2 ? vocabulary[i] : `I need a skill for ${vocabulary[i]} ${vocabulary[i * 200]} review`
    const start = performance.now()
    find(query, null)
    return performance.now() - start
  }).sort((a, b) => a - b)
  console.log(`median ${times[10].toFixed(1)} ms, slowest ${times[19].toFixed(1)} ms`)
  expect(times[10]).toBeLessThan(100)
}, 30_000) // Preparing the data is slow on a busy machine. Only the search itself is measured.
