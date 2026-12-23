import { act, renderHook, waitFor } from '@testing-library/react'
import { Chess } from 'chess.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Analysis } from '@/engine/stockfishEngine'
import { useCoachAnalysis } from '@/features/coach/useCoachAnalysis'
import type { UseChessGame } from '@/hooks/useChessGame'

/**
 * These cover the accuracy calculation, which is where both bugs that reached
 * production lived: a summary read before the analysis had finished, and the
 * two colours averaged together. Neither was caught here because none of this
 * file was tested.
 *
 * Stockfish is replaced by a fixture keyed on FEN, so every evaluation is
 * chosen rather than observed and the expected accuracy is arithmetic instead
 * of whatever the engine happened to think that day.
 */

/** White-relative centipawns, plus the best move the engine claims to see. */
interface Entry {
  bestMoveUci: string
  whiteCp: number
  /**
   * Set for a forced mate: White-relative distance, negative when Black mates.
   * Zero is a position where the mate has landed, and there the side to move is
   * the mated one — as in real UCI, where the distance alone cannot say.
   */
  whiteMate?: number
}

let fixture = new Map<string, Entry>()
/** FENs whose analysis never resolves, standing in for work still in flight. */
let stalled = new Set<string>()
/** FENs the engine declines outright, returning null rather than an analysis. */
let refused = new Set<string>()
/** FENs whose analysis waits for the test to open the gate. */
let gated = new Map<string, Promise<void>>()
/** How many times each FEN was submitted. */
let calls = new Map<string, number>()

const analyze = vi.fn(async (fen: string): Promise<Analysis | null> => {
  calls.set(fen, (calls.get(fen) ?? 0) + 1)
  if (stalled.has(fen)) return new Promise<never>(() => {})
  await gated.get(fen)
  if (refused.has(fen)) return null
  const entry = fixture.get(fen) ?? { bestMoveUci: '(none)', whiteCp: 0 }
  // The engine reports from the side to move; the hook converts back. A mate
  // and a centipawn score are mutually exclusive, as they are in real UCI.
  const sign = fen.split(' ')[1] === 'b' ? -1 : 1
  const mate = entry.whiteMate
  return {
    bestMove: entry.bestMoveUci,
    scoreCp: mate === undefined ? entry.whiteCp * sign : null,
    scoreMate: mate === undefined ? null : mate * sign,
    depth: 14,
    pv: [],
    candidates: [],
  }
})

const engineRetry = vi.fn()

vi.mock('@/engine/useStockfish', () => ({
  useStockfish: () => ({
    isReady: true,
    isAnalyzing: false,
    analyze: (fen: string) => analyze(fen),
    retry: () => engineRetry(),
    configureLevel: vi.fn(),
  }),
}))

interface MoveSpec {
  /** The move actually played. */
  san: string
  /** A different legal move, which the fixture declares to be the best one. */
  best: string
  /** White-relative eval of the position the best move reaches. */
  baselineCp: number
  /** White-relative eval of the position the played move reaches. */
  afterCp: number
  /** Mate distances, when the two positions are forced mates rather than scores. */
  baselineMate?: number
  afterMate?: number
}

/**
 * Plays the moves and fills the fixture so that every position the hook asks
 * about has an answer — including the "after the best move" baselines each
 * played move is graded against.
 */
function buildGame(specs: MoveSpec[]): { game: UseChessGame; baselines: string[] } {
  const chess = new Chess()
  // The "after the best move" position for each played move, in move order.
  const baselines: string[] = []

  for (const spec of specs) {
    const before = chess.fen()

    const probe = new Chess(before)
    const best = probe.move(spec.best)
    baselines.push(probe.fen())
    fixture.set(probe.fen(), {
      bestMoveUci: '(none)',
      whiteCp: spec.baselineCp,
      whiteMate: spec.baselineMate,
    })

    // `before` is the previous move's `after`, so keep the eval already set for
    // it and only attach the best move the engine claims here.
    fixture.set(before, {
      bestMoveUci: `${best.from}${best.to}`,
      whiteCp: fixture.get(before)?.whiteCp ?? 0,
      whiteMate: fixture.get(before)?.whiteMate,
    })

    chess.move(spec.san)
    fixture.set(chess.fen(), {
      bestMoveUci: '(none)',
      whiteCp: spec.afterCp,
      whiteMate: spec.afterMate,
    })
  }

  const history = chess.history({ verbose: true })
  return { game: { fen: chess.fen(), history } as UseChessGame, baselines }
}

function renderAnalysis(game: UseChessGame) {
  return renderHook(() => useCoachAnalysis(game, { enabled: true }))
}

beforeEach(() => {
  fixture = new Map()
  stalled = new Set()
  refused = new Set()
  gated = new Map()
  calls = new Map()
  analyze.mockClear()
})

/**
 * White plays two moves that lose nothing; Black answers with a blunder and a
 * mistake. Losses are in centipawns: 300 and 180 against classifyMove's
 * thresholds of 200 (blunder) and 80 (mistake).
 */
const LOPSIDED: MoveSpec[] = [
  { san: 'e4', best: 'd4', baselineCp: 30, afterCp: 30 },
  { san: 'e5', best: 'c5', baselineCp: -50, afterCp: 250 },
  { san: 'Nf3', best: 'd4', baselineCp: 40, afterCp: 40 },
  { san: 'Nc6', best: 'd6', baselineCp: -20, afterCp: 160 },
]

describe('useCoachAnalysis summary', () => {
  it('scores each colour on its own moves', async () => {
    // The bug this covers: the profile averaged the player's moves with
    // Stockfish's, so a game lost to a stronger engine still read well. White
    // gave up nothing here and Black threw the game away twice; one number
    // covering both would describe neither.
    const { result } = renderAnalysis(buildGame(LOPSIDED).game)
    await waitFor(() => expect(result.current.summary.isComplete).toBe(true))

    expect(result.current.summary.accuracyWhite).toBe(100)
    expect(result.current.summary.accuracyBlack).toBeLessThan(50)
  })

  it('grades the latest move of a game first', async () => {
    // The opponent waits for that grade. In move order, a long game found again
    // was searched from its first move, twice over, before it came.
    const { game, baselines } = buildGame(LOPSIDED)
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.summary.isComplete).toBe(true))
    const last = game.history.at(-1)!
    expect(analyze.mock.calls.slice(0, 3).map(([fen]) => fen)).toEqual([
      last.after,
      last.before,
      baselines.at(-1),
    ])
  })

  it('measures a loss for Black rather than crediting it as a gain', async () => {
    // Evaluations are White-relative, so Black's mistakes move the number up.
    // Without the sign flip in evalMove, Black's 300cp blunder is read as
    // max(0, -300) = 0 — a perfect move — and the two counters below are the
    // difference between that reading and the right one.
    const { result } = renderAnalysis(buildGame(LOPSIDED).game)
    await waitFor(() => expect(result.current.summary.isComplete).toBe(true))

    expect(result.current.summary.blunders).toBe(1)
    expect(result.current.summary.mistakes).toBe(1)
  })

  it('holds a game with no moves as incomplete', async () => {
    // Otherwise `scored === history.length` is 0 === 0, and an empty game
    // reports itself as a finished analysis worth recording.
    const { result } = renderAnalysis(buildGame([]).game)
    await waitFor(() => expect(analyze).toHaveBeenCalled())

    expect(result.current.summary.isComplete).toBe(false)
  })
})

describe('useCoachAnalysis while the engine is still working', () => {
  it('reports an accuracy it does not yet vouch for', async () => {
    // The bug this covers: the summary was recorded as soon as a number
    // existed. Stockfish walks the game position by position, so an early read
    // is built from the few moves analysed so far — which is how a 78% game was
    // saved as 100%. A number being present is not the signal; isComplete is.
    const { game, baselines } = buildGame(LOPSIDED)
    // The second move's baseline never arrives, so the other three are graded
    // and it is not. It is the last one searched, after the two latest moves and
    // the first. Stalling an earlier one would prove less: the hook analyses one
    // position at a time and each cache write drives the next, so a hung request
    // halts the queue behind it rather than leaving a single hole.
    stalled = new Set([baselines[1]!])

    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.summary.accuracyWhite).not.toBeNull())

    expect(result.current.summary.accuracyBlack).not.toBeNull()
    expect(result.current.summary.isComplete).toBe(false)
  })
})

describe('useCoachAnalysis and checkmate', () => {
  it('scores mate full marks and counts it as analysed', async () => {
    // Mate is the best a position can hold, and the position it leaves has no
    // continuation for the engine to measure against — so it can never receive
    // an evaluation. Left ungraded it would keep isComplete false forever, and
    // every game ending in mate would go unrecorded.
    const foolsMate: MoveSpec[] = [
      { san: 'f3', best: 'e4', baselineCp: 30, afterCp: -40 },
      { san: 'e5', best: 'e6', baselineCp: -30, afterCp: -40 },
      { san: 'g4', best: 'd4', baselineCp: 20, afterCp: -60 },
      { san: 'Qh4#', best: 'd6', baselineCp: -20, afterCp: -10000 },
    ]
    const { result } = renderAnalysis(buildGame(foolsMate).game)
    await waitFor(() => expect(result.current.summary.isComplete).toBe(true))

    // Black's mate scores 100; its other move lost 10cp, which rounds the pair
    // just below full marks rather than to it.
    expect(result.current.summary.accuracyBlack).toBeGreaterThan(90)
    expect(result.current.qualities.at(-1)).toBe('best')
  })
})

describe('useCoachAnalysis when a move is played mid-analysis', () => {
  it('keeps the result already being searched instead of searching it again', async () => {
    // The cache is keyed by FEN, so an answer for the position before the move
    // is as good after it. It used to be dropped because the board had moved
    // on, and the position was searched a second time once the queue came back
    // round to it — a wasted depth-14 search for every move played too soon.
    const { game } = buildGame([{ san: 'e4', best: 'd4', baselineCp: 30, afterCp: 30 }])
    const start = game.history[0]!.before
    let open!: () => void
    gated = new Map([[start, new Promise<void>((resolve) => (open = resolve))]])

    const { result, rerender } = renderHook(
      (current: UseChessGame) => useCoachAnalysis(current, { enabled: true }),
      { initialProps: { fen: start, history: [] } as unknown as UseChessGame },
    )
    await waitFor(() => expect(calls.get(start)).toBe(1))

    rerender(game)
    await act(async () => open())
    await waitFor(() => expect(result.current.summary.isComplete).toBe(true))

    expect(calls.get(start)).toBe(1)
  })
})

describe('useCoachAnalysis when the engine refuses a position', () => {
  it('moves on to the rest of the game instead of stopping there', async () => {
    // The bug this covers: a refusal caches nothing, and clearing the pending
    // set changes no state — so nothing re-ran the effect and the analysis
    // stopped dead on the first refusal. Silently, because a game abandoned
    // half-analysed is indistinguishable from one still being analysed.
    const { game, baselines } = buildGame(LOPSIDED)
    refused = new Set([game.history[0]!.after])

    const { result } = renderAnalysis(game)
    // The first move's baseline sits behind the refusal in the queue, so it is
    // only reached if the refusal stopped blocking it.
    await waitFor(() => expect(calls.get(baselines[0]!)).toBeGreaterThan(0))

    // Retried, since a refusal is usually transient — but not without end.
    expect(calls.get(game.history[0]!.after)).toBe(3)
    // The refused move cannot be graded, so the game must not be recorded.
    expect(result.current.summary.isComplete).toBe(false)
  })
})

describe('useCoachAnalysis and a move it will never grade', () => {
  it('says so only once the engine has refused for good', async () => {
    // The coach holds its opponent until the player's move is graded. Left
    // waiting on a grade that never comes, the board would simply stop.
    const { game } = buildGame(LOPSIDED)
    refused = new Set([game.history[0]!.after])
    const { result } = renderAnalysis(game)
    expect(result.current.hasGivenUpOn(game.history[0]!)).toBe(false)

    await waitFor(() => expect(result.current.hasGivenUpOn(game.history[0]!)).toBe(true))
    expect(result.current.qualities[0]).toBeNull()
    expect(result.current.hasGivenUpOn(game.history[3]!)).toBe(false)
  })
})

describe('useCoachAnalysis after the engine is retried', () => {
  it('gives the positions it gave up on another chance', async () => {
    // Refusals from an engine that was down are not the positions' fault. Kept,
    // they would leave the game ungraded for good after the engine came back.
    const { game } = buildGame(LOPSIDED)
    const start = game.history[0]!.before
    refused = new Set([start])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(calls.get(start)).toBe(3))

    refused = new Set()
    act(() => result.current.retry())

    expect(engineRetry).toHaveBeenCalled()
    await waitFor(() => expect(calls.get(start)).toBe(4))
  })
})

describe('useCoachAnalysis when the game is replaced', () => {
  it('gives an exhausted position another chance in the next game', async () => {
    // The coach keeps this hook mounted across reset() and loadPgn(), and the
    // starting position belongs to every game. Counts that outlive the game
    // would therefore condemn every later game in the session, long after the
    // engine recovered.
    const first = buildGame(LOPSIDED)
    const start = first.game.history[0]!.before
    refused = new Set([start])

    const { rerender } = renderHook(
      (game: UseChessGame) => useCoachAnalysis(game, { enabled: true }),
      { initialProps: first.game },
    )
    await waitFor(() => expect(calls.get(start)).toBe(3))

    const second = buildGame([
      { san: 'd4', best: 'e4', baselineCp: 20, afterCp: 15 },
      { san: 'd5', best: 'Nf6', baselineCp: -10, afterCp: 25 },
    ])
    rerender(second.game)

    await waitFor(() => expect(calls.get(start)).toBeGreaterThan(3))
  })
})

describe('useCoachAnalysis and the top tier', () => {
  it('awards it to the move the engine chose', async () => {
    const { game } = buildGame([{ san: 'e4', best: 'e4', baselineCp: 30, afterCp: 30 }])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.qualities[0]).not.toBeNull())

    expect(result.current.qualities[0]).toBe('best')
  })

  it('withholds it from a different move whose position evaluates higher', async () => {
    // Losses are clamped at zero, so a move the engine did not choose reads as
    // a zero loss whenever its separately searched position comes out ahead of
    // the baseline. A zero loss therefore cannot stand in for "the engine's
    // move" — this one is good, not best.
    const { game } = buildGame([{ san: 'e4', best: 'd4', baselineCp: 10, afterCp: 60 }])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.qualities[0]).not.toBeNull())

    expect(result.current.qualities[0]).toBe('excellent')
  })

  it('withholds it from a slower mate than the one the engine saw', async () => {
    // The engine's line mates in one; the move played still mates, in three.
    // Both positions carry the same centipawn score, so the distance is the
    // only thing separating them — and the coach used to drop it, which scored
    // mate in ten exactly like mate in one.
    const { game } = buildGame([
      { san: 'e4', best: 'd4', baselineCp: 10000, baselineMate: 1, afterCp: 10000, afterMate: 3 },
    ])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.qualities[0]).not.toBeNull())

    expect(result.current.qualities[0]).toBe('good')
  })

  it('penalises a slow mate without ever calling it an error', async () => {
    // Ten moves late is still a won game, so the ladder stops at the mildest
    // disapproving tier rather than accusing the player of losing something.
    const { game } = buildGame([
      { san: 'e4', best: 'd4', baselineCp: 10000, baselineMate: 1, afterCp: 10000, afterMate: 11 },
    ])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.qualities[0]).not.toBeNull())

    expect(result.current.qualities[0]).toBe('inaccuracy')
    expect(result.current.summary.mistakes).toBe(0)
    expect(result.current.summary.blunders).toBe(0)
  })

  it('penalises a slow mate when the engine’s own mate was already on the board', async () => {
    // The case the player actually meets: Black has Qh4# and plays Nc6, which
    // still mates, three moves later. The position the engine's move reached is
    // a checkmate — "mate 0" — so the comparison has a distance of zero on one
    // side, and zero is exactly where a mate loses the sign that says who won.
    const { game } = buildGame([
      { san: 'f3', best: 'f3', baselineCp: 0, afterCp: 0 },
      { san: 'e5', best: 'e5', baselineCp: 0, afterCp: 0 },
      { san: 'g4', best: 'g4', baselineCp: 0, afterCp: 0 },
      {
        san: 'Nc6',
        best: 'Qh4',
        baselineCp: -10000,
        baselineMate: 0,
        afterCp: -10000,
        afterMate: -3,
      },
    ])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.summary.isComplete).toBe(true))

    expect(result.current.qualities.at(-1)).toBe('inaccuracy')
  })

  it('keeps the approving tier for a mate found at the engine’s own speed', async () => {
    const { game } = buildGame([
      { san: 'e4', best: 'd4', baselineCp: 10000, baselineMate: 2, afterCp: 10000, afterMate: 2 },
    ])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.qualities[0]).not.toBeNull())

    expect(result.current.qualities[0]).toBe('excellent')
  })

  it('still calls a mate traded away for a winning position a blunder', async () => {
    // The other half of the change: a mate given up is not a slow mate, and the
    // ±MATE_CP gap must keep saying so.
    const { game } = buildGame([
      { san: 'e4', best: 'd4', baselineCp: 10000, baselineMate: 1, afterCp: 300 },
    ])
    const { result } = renderAnalysis(game)
    await waitFor(() => expect(result.current.qualities[0]).not.toBeNull())

    expect(result.current.qualities[0]).toBe('blunder')
  })
})
