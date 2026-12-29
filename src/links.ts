// Addresses inside the app, install commands, and links to GitHub.
import type { Artifact, ArtifactType, Catalog } from './catalog.ts'
import { REPO } from './config.ts'

export const TYPES: ArtifactType[] = ['plugin', 'skill', 'agent', 'command', 'hook', 'mcp', 'document']

export type Route =
  | { page: 'search', query: string, type: ArtifactType | null }
  | { page: 'artifact', id: string }

export function parseRoute(hash: string): Route {
  const [, page, rest] = /^#\/(search|artifact)(?:[?/](.*))?$/s.exec(hash) ?? []
  if (page === 'artifact' && rest) {
    try { return { page, id: decodeURIComponent(rest) } } catch { /* A damaged link opens the search. */ }
  }
  const params = new URLSearchParams(page === 'search' ? rest : '')
  return { page: 'search', query: params.get('q') ?? '', type: TYPES.find((type) => type === params.get('type')) ?? null }
}

export function formatRoute(route: Route): string {
  if (route.page === 'artifact') return `#/artifact/${encodeURIComponent(route.id)}`
  const params = new URLSearchParams()
  if (route.query) params.set('q', route.query)
  if (route.type) params.set('type', route.type)
  return `#/search${params.size ? `?${params}` : ''}`
}

/** The commands are pasted into a terminal, so a name with any other character gives no command. */
const SAFE_NAME = /^[A-Za-z0-9._][A-Za-z0-9._-]*$/

export function installCommands({ marketplace }: Catalog, { plugin }: Artifact): { add: string, install: string } | null {
  const repo = marketplace.repo.split('/')
  if (plugin === null || repo.length !== 2 || ![plugin, marketplace.name, ...repo].every((name) => SAFE_NAME.test(name))) return null
  return {
    add: `claude plugin marketplace add ${marketplace.repo}`,
    install: `claude plugin install ${plugin}@${marketplace.name}`,
  }
}

/** The part of ~/.claude/settings.json that turns on automatic updates for the marketplace. */
export const autoUpdateSettings = ({ marketplace }: Catalog): string => JSON.stringify({
  extraKnownMarketplaces: {
    [marketplace.name]: { source: { source: 'github', repo: marketplace.repo }, autoUpdate: true },
  },
}, null, 2)

export const githubUrl = ({ marketplace, commit }: Catalog, path: string): string =>
  `https://github.com/${marketplace.repo}/blob/${commit}/${path.split('/').map(encodeURIComponent).join('/')}`

/** Turns a relative link written in a repository file into a GitHub address. */
export function githubLink(catalog: Catalog, file: string, link: string): string {
  const [, target, suffix] = /^([^?#]*)(.*)$/s.exec(link)!
  let decoded = target
  try { decoded = decodeURIComponent(target) } catch { /* A literal percent sign. */ }
  const parts = decoded.startsWith('/') ? [] : file.split('/').slice(0, -1)
  for (const part of decoded.split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return githubUrl(catalog, parts.join('/')) + suffix
}

export function suggestUrl(query: string): string {
  const params = new URLSearchParams({
    title: `Suggestion: ${query}`,
    body: `I searched the catalog for "${query}" and did not find what I need.\n\nWhat I want to do:\n`,
  })
  return `https://github.com/${REPO}/issues/new?${params}`
}
