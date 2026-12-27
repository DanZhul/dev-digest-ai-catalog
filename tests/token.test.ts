import { beforeEach, expect, test } from 'vitest'
import { clearToken, readToken, saveToken } from '../src/token.ts'

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })

test('a remembered token is kept in localStorage only', () => {
  saveToken('a', true)
  expect([localStorage.length, sessionStorage.length, readToken()]).toEqual([1, 0, 'a'])
})
test('switching storage leaves no old copy', () => {
  saveToken('a', true); saveToken('b', false)
  expect([localStorage.length, readToken()]).toEqual([0, 'b'])
  clearToken()
  expect(readToken()).toBeNull()
})
