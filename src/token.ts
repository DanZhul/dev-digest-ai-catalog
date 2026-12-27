// Keeps the team token on this device, or only in this tab.
const KEY = 'dev-digest-ai-catalog.token'

export const readToken = (): string | null => localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)

export function saveToken(token: string, remember: boolean): void {
  clearToken()
  ;(remember ? localStorage : sessionStorage).setItem(KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(KEY)
  sessionStorage.removeItem(KEY)
}
