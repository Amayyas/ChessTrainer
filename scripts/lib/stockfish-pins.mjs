/**
 * The Stockfish release public/stockfish/ is vendored from, and the SHA-256 of
 * each file it holds there. scripts/vendor-stockfish.mjs refuses a download
 * that differs; src/test/stockfishPins.test.ts fails when a committed file
 * does, so a swapped engine cannot ride in on a binary diff nobody can read.
 *
 * Regenerate every hash on a bump and eyeball the three diffs — the license
 * included, since it rides the same tag.
 */

export const RELEASE = 'v18.0.0'
export const BUILD = 'stockfish-18-lite-single'

/** sha256 of each file in public/stockfish/, keyed by its name there. */
export const EXPECTED = {
  'stockfish.js': '2278005057f381491f1c9bb3e44c9f5920b3a00bef9759e33cc6582769a1f1fe',
  'stockfish.wasm': 'a8fbc05ec6920b56d7485826dcb02c5ffd2826bcbf751cf973046f237a9096f1',
  'LICENSE.txt': '0b383d5a63da644f628d99c33976ea6487ed89aaa59f0b3257992deac1171e6b',
}
