// Keeps the team token on this device, or only in this tab.
const KEY = 'dev-digest-ai-catalog.token'

/** Holds the token until a reload when the browser denies storage. */
let memory: string | null = null

/** A browser that denies storage throws even when the storage property is read. */
function attempt<T>(action: () => T, fallback: T): T {
  try { return action() } catch { return fallback }
}

export const readToken = (): string | null =>
  memory ?? attempt(() => localStorage.getItem(KEY), null) ?? attempt(() => sessionStorage.getItem(KEY), null)

export function saveToken(token: string, remember: boolean): void {
  clearToken()
  try { (remember ? localStorage : sessionStorage).setItem(KEY, token) } catch { memory = token }
}

export function clearToken(): void {
  memory = null
  attempt(() => localStorage.removeItem(KEY), undefined)
  attempt(() => sessionStorage.removeItem(KEY), undefined)
}
