// Keyword search over the catalog, entirely in the browser.
import MiniSearch from 'minisearch'
import { stemmer } from 'stemmer'
import type { Artifact, ArtifactType } from './catalog.ts'

export interface Excerpt { before: string, match: string, after: string }
export interface Result { artifact: Artifact, excerpt: Excerpt | null }
export type Search = (query: string, type: ArtifactType | null) => Result[]

const FILLER = new Set(('i me my we you a an the to for of in on with and or is that need want looking find show give ' +
  'please some something').split(' '))
const TYPE_WORDS = new Map<string, ArtifactType>(
  (['plugin', 'skill', 'agent', 'command', 'hook', 'mcp', 'document'] as const).flatMap((type) => [[type, type], [`${type}s`, type]]))
TYPE_WORDS.set('doc', 'document').set('docs', 'document')

const WORD = /[\p{L}\p{N}]+/gu
const EXCERPT_LENGTH = 80
const TYPO_MIN_LETTERS = 5

type Stem = (word: string) => string

/** Remembers stems per catalog, so that disconnecting also frees the catalog's words. */
function createStem(): Stem {
  const stems = new Map<string, string>()
  return (word) => {
    let result = stems.get(word)
    if (result === undefined) stems.set(word, result = stemmer(word.toLowerCase()))
    return result
  }
}

export const hasCyrillic = (query: string): boolean => /\p{Script=Cyrillic}/u.test(query)

const byName = (a: Artifact, b: Artifact) =>
  a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en')

function findExcerpt(text: string, terms: Set<string>, stem: Stem): Excerpt | null {
  for (const { 0: match, index } of text.matchAll(WORD)) {
    if (!terms.has(stem(match))) continue
    const end = index + match.length
    let before = text.slice(Math.max(0, index - EXCERPT_LENGTH), index)
    let after = text.slice(end, end + EXCERPT_LENGTH)
    if (index > EXCERPT_LENGTH) before = `\u2026${before.replace(/^\S*\s+/, '')}`
    if (text.length > end + EXCERPT_LENGTH) after = `${after.replace(/\s+\S*$/, '')}\u2026`
    return { before: before.replace(/\s+/g, ' '), match, after: after.replace(/\s+/g, ' ') }
  }
  return null
}

function excerptFor(artifact: Artifact, terms: Set<string>, fields: Set<string>, stem: Stem): Excerpt | null {
  // Only the fields that matched are scanned, because scanning everything is slow.
  const texts = [
    ...(fields.has('description') ? [artifact.description] : []),
    ...(fields.has('body') ? [artifact.body] : []),
    ...(fields.has('files') ? artifact.files.map((file) => file.text) : []),
  ]
  for (const text of texts) {
    const excerpt = findExcerpt(text, terms, stem)
    if (excerpt) return excerpt
  }
  return null
}

export function createSearch(artifacts: Artifact[]): Search {
  const stem = createStem()
  const vocabulary = new Set<string>()
  const index = new MiniSearch<{ id: number }>({
    fields: ['name', 'keywords', 'description', 'body', 'files'],
    tokenize: (text) => text.match(WORD) ?? [],
    processTerm: (word) => {
      const term = stem(word)
      vocabulary.add(term)
      return term
    },
    searchOptions: {
      tokenize: (term) => [term],
      processTerm: (term) => term,
      combineWith: 'OR',
      prefix: true,
      boost: { name: 10, keywords: 6, description: 4, body: 2, files: 1 },
    },
  })
  index.addAll(artifacts.map((artifact, id) => ({
    id,
    name: `${artifact.name} ${artifact.displayName ?? ''}`,
    keywords: artifact.keywords.join(' '),
    description: artifact.description,
    body: artifact.body,
    files: artifact.files.map((file) => file.text).join('\n'),
  })))
  const sorted = [...artifacts].sort(byName)
  const plain = (list: Artifact[]): Result[] => list.map((artifact) => ({ artifact, excerpt: null }))

  /** Two swapped letters are one typo, but the index counts them as two. */
  const termFor = (word: string): string => {
    const term = stem(word)
    if (word.length < TYPO_MIN_LETTERS || vocabulary.has(term)) return term
    for (let i = 0; i < word.length - 1; i++) {
      const swapped = stem(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2))
      if (vocabulary.has(swapped)) return swapped
    }
    return term
  }

  return (query, type) => {
    const words = (query.toLowerCase().replace(/['\u2019]\p{L}+/gu, '').match(WORD) ?? []).filter((word) => !FILLER.has(word))
    const hints = new Set(words.map((word) => TYPE_WORDS.get(word)).filter((hint) => hint !== undefined))
    const terms = words.filter((word) => !TYPE_WORDS.has(word))
    const hinted = (artifact: Artifact) => Number(hints.has(artifact.type))

    if (!terms.length) {
      if (!hints.size) return plain(sorted.filter((artifact) => artifact.type === (type ?? 'plugin')))
      const listed = sorted.filter((artifact) => !type || artifact.type === type)
      return plain(listed.sort((a, b) => hinted(b) - hinted(a)))
    }

    return index
      .search({ queries: terms.map((word) => ({ queries: [termFor(word)], fuzzy: word.length >= TYPO_MIN_LETTERS ? 1 : false })) })
      .map((hit) => ({ hit, artifact: artifacts[hit.id as number], matched: new Set(hit.queryTerms).size }))
      .filter(({ artifact }) => !type || artifact.type === type)
      .sort((a, b) => b.matched - a.matched || hinted(b.artifact) - hinted(a.artifact) || b.hit.score - a.hit.score)
      .map(({ hit, artifact }) => ({
        artifact, excerpt: excerptFor(artifact, new Set(hit.terms), new Set(Object.values(hit.match).flat()), stem),
      }))
  }
}
