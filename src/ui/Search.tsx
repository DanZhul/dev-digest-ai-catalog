import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ArtifactType, Catalog } from '../catalog.ts'
import { formatRoute, type Route, suggestUrl, TYPES } from '../links.ts'
import { hasCyrillic, type Search } from '../search.ts'
import { Card } from './Card.tsx'
import { MarketplaceCommand } from './MarketplaceCommand.tsx'

const LABELS: Record<ArtifactType, string> = {
  plugin: 'Plugins', skill: 'Skills', agent: 'Agents', command: 'Commands', hook: 'Hooks', mcp: 'MCP', document: 'Documents',
}
const PAGE = 50

function countTypes({ artifacts }: Catalog): Map<ArtifactType, number> {
  const counts = new Map<ArtifactType, number>()
  for (const { type } of artifacts) counts.set(type, (counts.get(type) ?? 0) + 1)
  return counts
}

interface Props {
  catalog: Catalog
  search: Search
  route: Extract<Route, { page: 'search' }>
  onChange: (route: Route) => void
}

export function SearchPage({ catalog, search, route: { query, type }, onChange }: Props) {
  const field = useRef<HTMLInputElement>(null)
  const results = useMemo(() => search(query, type), [search, query, type])
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => setLimit(PAGE), [results])
  // On a phone, focus would open the keyboard over the results.
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) field.current?.focus() }, [])

  const isHome = !query && !type
  const counts = useMemo(() => countTypes(catalog), [catalog])

  return (
    <>
      <div class={isHome ? 'hero' : 'compact'}>
        <p class="kicker">Plugins · skills · agents</p>
        <h1>Describe what you need, then copy one command to install it</h1>
        <input ref={field} class="query" type="search" aria-label="What do you need?" placeholder="Search in English: a skill for code review"
          value={query} onInput={(event) => onChange({ page: 'search', query: event.currentTarget.value, type })} />
      </div>
      <div class="columns">
        <div class="filters" role="group" aria-label="Type">
          {[null, ...TYPES].map((item) => (
            <button key={item} type="button" aria-pressed={type === item} aria-label={item ? LABELS[item] : 'All'}
              onClick={() => { location.hash = formatRoute({ page: 'search', query, type: item }) }}>
              <span class={`dot kind-${item ?? 'all'}`} />
              <span>{item ? LABELS[item] : 'All'}</span>
              <span class="number">{item ? counts.get(item) ?? 0 : catalog.artifacts.length}</span>
            </button>
          ))}
        </div>
        <div class="results">
          {hasCyrillic(query) && <p class="error" role="status">Search in English. The catalog has no other languages.</p>}
          <p class="count" role="status">
            {results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : isHome ? 'There are no plugins yet.' : 'Nothing found'}
          </p>
          <div class="grid">
            {results.slice(0, limit).map((result) => <Card key={result.artifact.id} catalog={catalog} result={result} />)}
          </div>
          {results.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
          <p class="suggest">
            Can’t find it? <a href={suggestUrl(query)} target="_blank" rel="noopener noreferrer">Suggest it</a>
            <span class="hint"> Opens a GitHub issue. You need a GitHub account with access to the repository.</span>
          </p>
          <MarketplaceCommand catalog={catalog} />
        </div>
      </div>
    </>
  )
}
