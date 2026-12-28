import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { type Catalog, LoadError } from '../catalog.ts'
import { REPO } from '../config.ts'
import { loadCatalog } from '../github.ts'
import { formatRoute, parseRoute, type Route } from '../links.ts'
import { createSearch } from '../search.ts'
import { clearToken, readToken, saveToken } from '../token.ts'
import { ArtifactPage } from './Artifact.tsx'
import { Connect } from './Connect.tsx'
import { SearchPage } from './Search.tsx'

type State =
  | { step: 'connect', error: LoadError | null }
  | { step: 'loading' }
  | { step: 'failed', token: string, error: LoadError }
  | { step: 'ready', catalog: Catalog }

function errorText({ kind, retryAt }: LoadError): string {
  switch (kind) {
    case 'invalid-token': return 'This token no longer works. Get a new one from the owner.'
    case 'no-access': return `This token cannot access ${REPO}. Check that you copied the team token.`
    case 'not-built': return 'The catalog has not been built yet.'
    case 'rate-limit': return retryAt
      ? `Too many requests. Try again at ${retryAt.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}.`
      : 'Too many requests. Try again later.'
    case 'offline': return 'No connection.'
    case 'unsupported': return 'Reload the page or contact the marketplace owner.'
  }
}

function useRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    const update = () => {
      clearTimeout(retry.current)
      setRoute(parseRoute(location.hash))
    }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  /** Changes the address without a new step in the browser history. */
  const replace = (next: Route) => {
    setRoute(next)
    writeAddress(next)
  }
  const writeAddress = (next: Route) => {
    clearTimeout(retry.current)
    try {
      history.replaceState(null, '', formatRoute(next))
    } catch {
      // Safari allows 100 changes in 10 seconds and then throws.
      retry.current = setTimeout(() => writeAddress(next), 1000)
    }
  }
  return [route, replace]
}

export function App() {
  const [state, setState] = useState<State>(() => (readToken() ? { step: 'loading' } : { step: 'connect', error: null }))
  const [route, replaceRoute] = useRoute()
  const attempt = useRef(0)
  const catalog = state.step === 'ready' ? state.catalog : null
  const search = useMemo(() => catalog && createSearch(catalog.artifacts), [catalog])

  const load = async (token: string) => {
    const current = ++attempt.current
    setState({ step: 'loading' })
    try {
      const loaded = await loadCatalog(token)
      if (current === attempt.current) setState({ step: 'ready', catalog: loaded })
    } catch (error) {
      if (current !== attempt.current) return
      if (!(error instanceof LoadError)) throw error
      const badToken = error.kind === 'invalid-token' || error.kind === 'no-access'
      if (badToken) clearToken()
      setState(badToken ? { step: 'connect', error } : { step: 'failed', token, error })
    }
  }
  const connect = (token: string, remember: boolean) => {
    saveToken(token, remember)
    void load(token)
  }
  const disconnect = () => {
    attempt.current++
    clearToken()
    setState({ step: 'connect', error: null })
  }
  useEffect(() => {
    const token = readToken()
    if (token) void load(token)
  }, [])

  return (
    <>
      <header class="top">
        <a class="brand" href="#/search">
          <span class="logo" aria-hidden="true">◆</span>Catalog{catalog && <span class="tag">{catalog.marketplace.name}</span>}
        </a>
        {state.step !== 'connect' && <button type="button" class="quiet" onClick={disconnect}>Disconnect</button>}
      </header>
      <main>
        {state.step === 'connect' && <Connect message={state.error && errorText(state.error)} onConnect={connect} />}
        {state.step === 'loading' && <p class="notice" role="status">Loading the catalog…</p>}
        {state.step === 'failed' && (
          <div class="notice">
            <p role="alert">{errorText(state.error)}</p>
            <button type="button" onClick={() => void load(state.token)}>Try again</button>
          </div>
        )}
        {catalog && search && route.page === 'search' && (
          <SearchPage catalog={catalog} search={search} route={route} onChange={replaceRoute} />
        )}
        {catalog && route.page === 'artifact' && <ArtifactPage key={route.id} catalog={catalog} id={route.id} />}
      </main>
      {catalog && (
        <footer>
          Index built {new Date(catalog.generatedAt).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })} from
          commit <code>{catalog.commit.slice(0, 7)}</code>
        </footer>
      )}
    </>
  )
}
