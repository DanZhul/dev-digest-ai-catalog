import { expect, test } from 'vitest'
import { LoadError, parseCatalog } from '../src/catalog.ts'
import { loadFixture } from './fixture.ts'

test('accepts the fixture', () => expect(parseCatalog(loadFixture()).artifacts.length).toBeGreaterThan(5))
test.each([
  ['a newer schema', { ...loadFixture(), schemaVersion: 2 }],
  ['null', null],
  ['a list', []],
  ['no artifacts', { ...loadFixture(), artifacts: undefined }],
  ['no marketplace', { ...loadFixture(), marketplace: undefined }],
])('rejects %s', (_, raw) => {
  expect(() => parseCatalog(raw)).toThrow(expect.objectContaining({ kind: 'unsupported' }))
  expect(() => parseCatalog(raw)).toThrow(LoadError)
})
