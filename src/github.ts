// Downloads the catalog. The token is sent only to api.github.com.
import { type Catalog, LoadError, parseCatalog } from './catalog.ts'
import { DATA_BRANCH, REPO } from './config.ts'

export { LoadError } from './catalog.ts'

const REPOSITORY_URL = `https://api.github.com/repos/${REPO}`

function rateLimitEnd({ headers }: Response): Date | null {
  const retryAfter = Number(headers.get('retry-after'))
  if (retryAfter > 0) return new Date(Date.now() + retryAfter * 1000)
  if (headers.get('x-ratelimit-remaining') !== '0') return null
  return new Date(Number(headers.get('x-ratelimit-reset')) * 1000)
}

function errorFor(response: Response): LoadError {
  if (response.status === 401) return new LoadError('invalid-token')
  if (response.status === 403 || response.status === 429) {
    const retryAt = rateLimitEnd(response)
    if (retryAt) return new LoadError('rate-limit', retryAt)
  }
  if (response.status === 429) return new LoadError('rate-limit')
  if (response.status === 403 || response.status === 404) return new LoadError('no-access')
  return new LoadError('offline')
}

export async function loadCatalog(token: string, fetchFn: typeof fetch = fetch): Promise<Catalog> {
  const clean = token.trim()
  if (!/^[A-Za-z0-9_]+$/.test(clean)) throw new LoadError('invalid-token')
  const online = <T>(request: Promise<T>) => request.catch(() => { throw new LoadError('offline') })
  const get = (url: string, accept: string) => online(fetchFn(url, {
    cache: 'no-store',
    headers: { Accept: accept, Authorization: `Bearer ${clean}`, 'X-GitHub-Api-Version': '2022-11-28' },
  }))

  const response = await get(`${REPOSITORY_URL}/contents/catalog.json?ref=${DATA_BRANCH}`, 'application/vnd.github.raw+json')
  if (response.status === 404) {
    // GitHub answers 404 both for a missing file and for missing access.
    const repository = await get(REPOSITORY_URL, 'application/vnd.github+json')
    throw repository.ok ? new LoadError('not-built') : errorFor(repository)
  }
  if (!response.ok) throw errorFor(response)
  const text = await online(response.text())
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new LoadError('unsupported') }
  return parseCatalog(raw)
}
