/**
 * Measures what the coach says: its strategic themes
 * (src/features/coach/strategy.ts), and how many poor moves it can explain at all
 * (src/features/coach/commentary.ts).
 *
 * The engine grades a move and never says why, so the themes are rules written
 * by hand, and a rule that sounds right may still teach nothing. This plays
 * games between the weakened levels, grades every move the way the coach does,
 * and counts how often each flaw shows on moves the engine finds fault with
 * against how often it shows on sound ones. A flaw as common on sound moves as
 * on poor ones says nothing about why a move is poor: drop the rule.
 *
 * The rules and the grading are imported from src/ under Node's type
 * stripping, so what is measured is what ships. Not deterministic: the draw
 * that weakens a level is random. Needs `npx playwright install chromium` once.
 *
 *   node scripts/measure-coach-themes.mjs [--games N]
 */
import { registerHooks } from 'node:module'
import { availableParallelism } from 'node:os'
import { Chess } from 'chess.js'
import { chromium } from '@playwright/test'
import { bootEngine, servePublic } from './lib/stockfish-harness.mjs'
import { ENGINE_LEVELS } from '../src/engine/levels.ts'
import { pickCandidate } from '../src/engine/weakening.ts'
import { flawsOf, isFault } from '../src/features/coach/strategy.ts'
import { centipawnLoss, classifyMove, toWhiteEval } from '../src/utils/evaluation.ts'

// The commentary imports through the app's `@/` alias, which Node knows nothing of.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.startsWith('@/')
      ? next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context)
      : next(specifier, context),
})
const { commentOn } = await import('../src/features/coach/commentary.ts')

const at = process.argv.indexOf('--games')
const GAMES = at > 0 ? Number(process.argv[at + 1]) : 24
if (!Number.isInteger(GAMES) || GAMES < 1) {
  console.error(`--games needs a positive integer (got ${process.argv[at + 1]})`)
  process.exit(1)
}
/** The coach's depth: the default in useCoachAnalysis. */
const DEPTH = 14
const MAX_PLIES = 80
const WORKERS = Math.max(1, Math.min(8, availableParallelism() - 2))
/** Poor moves printed for reading on a board. */
const SAMPLES = 40

const asMove = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
const toEval = (line, turn) =>
  toWhiteEval(
    {
      scoreCp: line?.kind === 'cp' ? line.value : null,
      scoreMate: line?.kind === 'mate' ? line.value : null,
    },
    turn,
  )

async function weakPlayer(page, name, level) {
  const search = await bootEngine(page, {
    name,
    options: [`setoption name MultiPV value ${level.weakening.candidates}`],
  })
  return async (fen) => {
    const { best, lines } = await search(fen, level.depth)
    const candidates = lines
      .filter((line) => line.move)
      .map((line) => ({
        move: line.move,
        scoreCp: line.kind === 'cp' ? line.value : null,
        scoreMate: line.kind === 'mate' ? line.value : null,
      }))
    return pickCandidate(candidates, level.weakening.temperatureCp) ?? best
  }
}

const graded = []
let played = 0

async function work(browser, url) {
  const page = await browser.newPage()
  await page.goto(url)
  const judge = await bootEngine(page, { name: 'judge' })
  const weak = ENGINE_LEVELS.filter((level) => level.weakening)
  const players = []
  for (const level of weak) players.push(await weakPlayer(page, `level${level.id}`, level))

  while (played < GAMES) {
    const game = played
    played += 1
    const chess = new Chess()
    let previous
    while (!chess.isGameOver() && chess.history().length < MAX_PLIES) {
      const before = chess.fen()
      const uci = await players[(game + chess.history().length) % players.length](before)
      if (!uci || uci === '(none)') break
      const move = chess.move(asMove(uci))
      if (chess.isGameOver()) break
      const insights = new Map()
      const look = async (fen, turn) => {
        const { best, first } = await judge(fen, DEPTH)
        const known = { eval: toEval(first, turn), bestMoveUci: best, pv: first?.pv ?? [] }
        insights.set(fen, known)
        return known
      }
      const { bestMoveUci } = await look(before, move.color)
      const board = new Chess(before)
      const bestMove = board.move(asMove(bestMoveUci))
      const turn = move.color === 'w' ? 'b' : 'w'
      const after = await look(move.after, turn)
      let quality = 'best'
      if (bestMove.lan !== move.lan) {
        const baseline = board.isGameOver()
          ? { cp: board.isCheckmate() ? (move.color === 'w' ? 10000 : -10000) : 0, mate: null }
          : (await look(bestMove.after, turn)).eval
        quality = classifyMove(centipawnLoss(baseline, after.eval, move.color))
      }
      const unknown = { eval: null, bestMoveUci: null, pv: [] }
      const comment = commentOn(move, quality, (fen) => insights.get(fen) ?? unknown, previous)
      graded.push({ move, bestMove, quality, comment })
      previous = move
    }
    process.stderr.write(`  ${played}/${GAMES} games, ${graded.length} moves\r`)
  }
  await page.close()
}

const { server, port } = await servePublic()
const browser = await chromium.launch()
await Promise.all(Array.from({ length: WORKERS }, () => work(browser, `http://localhost:${port}/`)))
await browser.close()
server.close()

/** What the coach could name: a flaw of the move played that the engine's move avoids. */
const avoidable = ({ move, bestMove }) => {
  const shared = new Set(flawsOf(bestMove).map(({ kind }) => kind))
  return flawsOf(move)
    .map(({ kind }) => kind)
    .filter((kind) => !shared.has(kind))
}
// The engine's own moves are left out: they avoid their flaws by definition.
const sound = graded.filter(({ quality }) => !isFault(quality) && quality !== 'best')
const poor = graded.filter(({ quality }) => isFault(quality))
const slight = poor.filter(({ quality }) => quality === 'inaccuracy')
const serious = poor.filter(({ quality }) => quality !== 'inaccuracy')
const count = (list, kind) => list.filter((entry) => avoidable(entry).includes(kind)).length
const cell = (list, kind) =>
  `${((100 * count(list, kind)) / Math.max(1, list.length)).toFixed(1)}% (${count(list, kind)})`
const kinds = [...new Set(graded.flatMap(avoidable))]
const reasons = (list) => {
  const tally = new Map()
  for (const { comment } of list) {
    const kind = comment.reason?.kind ?? 'nothing concrete'
    tally.set(kind, (tally.get(kind) ?? 0) + 1)
  }
  return [...tally]
    .sort(([, a], [, b]) => b - a)
    .map(([kind, n]) => `- ${kind}: ${((100 * n) / list.length).toFixed(1)}%`)
    .join('\n')
}

console.log(`# The coach's themes, measured

${GAMES} games, ${graded.length} moves: ${graded.length - poor.length} sound, ${poor.length} at fault, ${serious.length} of them mistakes or blunders.

| avoidable flaw | sound, not the best | inaccuracies | mistakes and blunders |
| --- | --- | --- | --- |
${kinds
  .map(
    (kind) => `| ${kind} | ${cell(sound, kind)} | ${cell(slight, kind)} | ${cell(serious, kind)} |`,
  )
  .join('\n')}

What the coach says of an inaccuracy:
${reasons(slight)}

Of a mistake or a blunder:
${reasons(serious)}

Of a sound move:
${reasons(graded.filter(({ quality }) => !isFault(quality)))}
`)
const step = Math.max(1, Math.floor(poor.length / SAMPLES))
for (const { move, quality, comment } of poor.filter((_, i) => i % step === 0)) {
  const { reason, reply, best } = comment
  console.log(
    `${quality} ${move.san} (best ${best?.san}, reply ${reply}) ${JSON.stringify(reason)} | ${move.before}`,
  )
}
