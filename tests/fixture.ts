import { readFileSync } from 'node:fs'
import type { Catalog } from '../src/catalog.ts'

/** The fictional catalog, read fresh so that no test can change it for another. */
export const loadFixture = (): Catalog => JSON.parse(readFileSync('fixtures/catalog.json', 'utf8'))
