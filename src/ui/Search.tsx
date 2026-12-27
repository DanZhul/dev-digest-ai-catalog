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

  return (
    <>
      <h1 class="hidden">Search the marketplace</h1>
      <input ref={field} class="query" type="search" aria-label="What do you need?" placeholder="Search in English: a skill for code review"
        value={query} onInput={(event) => onChange({ page: 'search', query: event.currentTarget.value, type })} />
      <div class="filters" role="group" aria-label="Type">
        {[null, ...TYPES].map((item) => (
          <button key={item} type="button" aria-pressed={type === item}
            onClick={() => { location.hash = formatRoute({ page: 'search', query, type: item }) }}>
            {item ? LABELS[item] : 'All'}
          </button>
        ))}
      </div>
      {hasCyrillic(query) && <p class="error" role="status">Search in English. The catalog has no other languages.</p>}
      <p class="count" role="status">
        {results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'Nothing found'}
      </p>
      {results.slice(0, limit).map((result) => <Card key={result.artifact.id} catalog={catalog} result={result} />)}
      {results.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
      <p class="suggest">
        Can’t find it? <a href={suggestUrl(query)} target="_blank" rel="noopener noreferrer">Suggest it</a>
        <span class="hint"> Opens a GitHub issue. You need a GitHub account with access to the repository.</span>
      </p>
      <MarketplaceCommand catalog={catalog} />
    </>
  )
}
