// Keyword search over the catalog, entirely in the browser.
import MiniSearch from 'minisearch'
import { stemmer } from 'stemmer'
import type { Artifact, ArtifactType } from './catalog.ts'

export interface Excerpt { before: string, match: string, after: string }
export interface Result { artifact: Artifact, excerpt: Excerpt | null }
export type Search = (query: string, type: ArtifactType | null) => Result[]

const FILLER = new Set(('i me my we us our you your it its he she they them this that these those there here ' +
  'a an the and or but if so not no to for of in on at by from with into about before after as than then ' +
  'is am are was were be been do does did don doing have has had can could will would should may might must ' +
  'what which who when where why how need needs want wants look looking find show give get let lets like help helps ' +
  'please some something any anything all just also good best tool tools thing things').split(' '))
const TYPE_WORDS = new Map<string, ArtifactType>(
  (['plugin', 'skill', 'agent', 'command', 'hook', 'mcp', 'document'] as const).flatMap((type) => [[type, type], [`${type}s`, type]]))
TYPE_WORDS.set('doc', 'document').set('docs', 'document')

const WORD = /[\p{L}\p{N}]+/gu
const EXCERPT_LENGTH = 80
const TYPO_MIN_LETTERS = 5
const FIELD_WEIGHT: Record<string, number> = { name: 5, keywords: 5, description: 5, body: 3, files: 2 }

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

/** Every word that is one typo away: a missing, extra, wrong, or swapped letter. */
function* typosOf(word: string): Generator<string> {
  for (let i = 0; i <= word.length; i++) {
    const [start, end] = [word.slice(0, i), word.slice(i)]
    if (end) yield start + end.slice(1)
    if (end.length > 1) yield start + end[1] + end[0] + end.slice(2)
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
      yield start + letter + end
      if (end) yield start + letter + end.slice(1)
    }
  }
}

export function createSearch(artifacts: Artifact[]): Search {
  const stem = createStem()
  /** Stems by the words of the catalog as they are written. */
  const vocabulary = new Map<string, string>()
  const index = new MiniSearch<{ id: number }>({
    fields: ['name', 'keywords', 'description', 'body', 'files'],
    tokenize: (text) => text.match(WORD) ?? [],
    processTerm: (word) => {
      const term = stem(word)
      vocabulary.set(word.toLowerCase(), term)
      return term
    },
    searchOptions: {
      tokenize: (term) => [term],
      processTerm: (term) => term,
      combineWith: 'OR',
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
  const known = new Set(vocabulary.values())
  const sorted = [...artifacts].sort(byName)
  const plain = (list: Artifact[]): Result[] => list.map((artifact) => ({ artifact, excerpt: null }))

  /** The indexed stems that a query word can mean: its own, those of longer words, or else those one typo away. */
  const meaningsOf = (word: string): Set<string> => {
    const own = stem(word)
    const terms = new Set(known.has(own) ? [own] : [])
    for (const [written, term] of vocabulary) if (written.startsWith(word) || term.startsWith(own)) terms.add(term)
    if (!terms.size && word.length >= TYPO_MIN_LETTERS) {
      for (const typo of typosOf(word)) {
        const term = vocabulary.get(typo) ?? stemmer(typo)
        if (known.has(term)) terms.add(term)
      }
    }
    return terms
  }

  return (query, type) => {
    const words = (query.toLowerCase().replace(/(\p{L})['\u2019]\p{L}+/gu, '$1').match(WORD) ?? []).filter((word) => !FILLER.has(word))
    const hints = new Set(words.map((word) => TYPE_WORDS.get(word)).filter((hint) => hint !== undefined))
    const terms = words.filter((word) => !TYPE_WORDS.has(word))
    const hinted = (artifact: Artifact) => Number(hints.has(artifact.type))

    if (!terms.length) {
      if (!hints.size) return plain(sorted.filter((artifact) => artifact.type === (type ?? 'plugin')))
      const listed = sorted.filter((artifact) => !type || artifact.type === type)
      return plain(listed.sort((a, b) => hinted(b) - hinted(a)))
    }

    const meanings = [...new Map(terms.map((word) => [stem(word), meaningsOf(word)])).values()]
    const all = [...new Set(meanings.flatMap((set) => [...set]))]
    if (!all.length) return []
    /** More matched words rank higher, but a long text matches many words by chance, so its words count less. */
    const relevance = (match: Record<string, string[]>) => meanings.reduce((sum, set) => {
      const fields = Object.keys(match).filter((term) => set.has(term)).flatMap((term) => match[term])
      return sum + Math.max(0, ...fields.map((field) => FIELD_WEIGHT[field]))
    }, 0)
    return index
      .search({ queries: all })
      .map((hit) => ({ hit, artifact: artifacts[hit.id as number], relevance: relevance(hit.match) }))
      .filter(({ artifact }) => !type || artifact.type === type)
      .sort((a, b) => b.relevance - a.relevance || hinted(b.artifact) - hinted(a.artifact) || b.hit.score - a.hit.score)
      .map(({ hit, artifact }) => ({
        artifact, excerpt: excerptFor(artifact, new Set(hit.terms), new Set(Object.values(hit.match).flat()), stem),
      }))
  }
}
