import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EXPECTED } from '../../scripts/lib/stockfish-pins.mjs'

/**
 * The engine every player runs is committed under public/stockfish/, and
 * scripts/vendor-stockfish.mjs checks its hashes only when someone re-vendors.
 * Without this, a pull request that swapped stockfish.wasm — a binary diff no
 * reviewer can read — would pass every gate but the bundle budget, which
 * allows it ~10% of headroom.
 */

const DIR = resolve(process.cwd(), 'public/stockfish')

describe('public/stockfish/', () => {
  it.each(Object.entries(EXPECTED))('%s matches its pinned SHA-256', (name, sha) => {
    const actual = createHash('sha256')
      .update(readFileSync(resolve(DIR, name)))
      .digest('hex')
    expect(
      actual,
      `public/stockfish/${name} differs from scripts/lib/stockfish-pins.mjs. ` +
        'Re-run `node scripts/vendor-stockfish.mjs` rather than editing either by hand.',
    ).toBe(sha)
  })
})
