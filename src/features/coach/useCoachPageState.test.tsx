import { act, renderHook, waitFor } from '@testing-library/react'
import { Chess } from 'chess.js'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameSummary } from '@/features/coach/useCoachAnalysis'
import { useCoachPageState } from '@/features/coach/useCoachPageState'
import { XP_REWARDS } from '@/features/progression/levels'
import { useProgressionStore } from '@/store/useProgressionStore'
import type { MoveQuality } from '@/utils/evaluation'

/**
 * The orchestration lifted out of CoachPage: mode and free-analysis FEN,
 * progressive hints, the replay, and — the piece most worth pinning — recording
 * a finished game exactly once, with the right battle metadata.
 *
 * The engine analysis is stubbed: its own maths lives in useCoachAnalysis.test.
 */

let summary: GameSummary = {
  accuracyWhite: null,
  accuracyBlack: null,
  isComplete: false,
  inaccuracies: 0,
  mistakes: 0,
  blunders: 0,
  bestMove: null,
}

/** The coach's grades, and what it knows of each position, as a test sets them. */
let qualities: (MoveQuality | null)[] = []
let insightAt: (fen: string) => { eval: unknown; bestMove: unknown } = () => ({
  eval: null,
  bestMove: null,
})

vi.mock('@/features/coach/useCoachAnalysis', () => ({
  useCoachAnalysis: () => ({
    isReady: true,
    isAnalyzing: false,
    currentEval: null,
    bestMove: null,
    bestMoveUci: null,
    qualities,
    summary,
    analysisAt: (fen: string) => insightAt(fen),
  }),
}))

/** A PGN in chess.js's own output format, the way the battle mode hands it over. */
function pgnOf(...moves: string[]): string {
  const chess = new Chess()
  for (const move of moves) chess.move(move)
  return chess.pgn()
}

const foolsMatePgn = pgnOf('f3', 'e5', 'g4', 'Qh4#')

function withRouter(state?: unknown) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <MemoryRouter initialEntries={[{ pathname: '/coach', state }]}>{children}</MemoryRouter>
  }
}

beforeEach(() => {
  qualities = []
  insightAt = () => ({ eval: null, bestMove: null })
  useProgressionStore.getState().reset()
  summary = { ...summary, isComplete: false, accuracyWhite: null, accuracyBlack: null }
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('useCoachPageState', () => {
  it('starts a fresh game, not in replay', () => {
    const { result } = renderHook(() => useCoachPageState(), { wrapper: withRouter() })
    expect(result.current.mode).toBe('game')
    expect(result.current.inReplay).toBe(false)
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('switching to free analysis seeds the FEN box and back to game resets', () => {
    const { result } = renderHook(() => useCoachPageState(), { wrapper: withRouter() })

    act(() => result.current.game.move('e2', 'e4'))
    act(() => result.current.selectMode('analysis'))
    // The box is seeded with the exact position, since loadFen replays it back.
    expect(result.current.fenInput).toBe(result.current.game.fen)

    act(() => result.current.selectMode('game'))
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('rejects an invalid or empty FEN and keeps the game untouched', () => {
    const { result } = renderHook(() => useCoachPageState(), { wrapper: withRouter() })
    act(() => result.current.selectMode('analysis'))

    act(() => result.current.setFenInput('not a fen'))
    act(() => result.current.loadFen())
    expect(result.current.fenError).toBe('FEN invalide.')

    // createGame('') returns a default game, so an empty box has to be caught
    // on its own or the click silently does nothing.
    act(() => result.current.setFenInput('   '))
    act(() => result.current.loadFen())
    expect(result.current.fenError).toBe('FEN invalide.')

    expect(result.current.game.turn).toBe('w')
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('reveals hints up to the cap and resets them when the position changes', () => {
    const { result } = renderHook(() => useCoachPageState(), { wrapper: withRouter() })
    expect(result.current.hintLevel).toBe(0)

    for (let i = 0; i < 5; i += 1) act(() => result.current.revealHint())
    expect(result.current.hintLevel).toBe(result.current.maxHintLevel)

    act(() => result.current.game.move('e2', 'e4'))
    expect(result.current.hintLevel).toBe(0)
  })

  it('walks the replay and leaves it', () => {
    const { result } = renderHook(() => useCoachPageState(), { wrapper: withRouter() })
    act(() => result.current.game.move('e2', 'e4'))
    act(() => result.current.game.move('e7', 'e5'))

    act(() => result.current.enterReplay())
    expect(result.current.inReplay).toBe(true)
    expect(result.current.replayPly).toBe(result.current.lastPly)

    act(() => result.current.stepBack())
    expect(result.current.replayPly).toBe(result.current.lastPly - 1)

    act(() => result.current.goToStart())
    expect(result.current.replayPly).toBe(0)

    act(() => result.current.exitReplay())
    expect(result.current.inReplay).toBe(false)
  })

  it('opens a battle handed over from the router straight into replay', () => {
    const { result } = renderHook(() => useCoachPageState(), {
      wrapper: withRouter({
        pgn: '1. e4 e5 2. Nf3',
        playerColor: 'w',
        levelLabel: 'Intermédiaire',
        outcome: 'win',
        playedAt: '2026-09-01T00:00:00.000Z',
      }),
    })
    expect(result.current.game.sanHistory).toEqual(['e4', 'e5', 'Nf3'])
    expect(result.current.inReplay).toBe(true)
    expect(result.current.replayPly).toBe(0)
    expect(result.current.mode).toBe('game')
  })

  it('records a finished game once, with the reviewed side’s accuracy', async () => {
    const { result, rerender } = renderHook(() => useCoachPageState(), {
      wrapper: withRouter({
        pgn: foolsMatePgn,
        playerColor: 'w',
        levelLabel: 'Débutant',
        outcome: 'loss',
        playedAt: '2026-09-02T00:00:00.000Z',
      }),
    })
    // The handover loads the game; leave replay so the board is the live game.
    act(() => result.current.exitReplay())
    expect(result.current.game.status.isOver).toBe(true)

    const xpBefore = useProgressionStore.getState().xp
    act(() => {
      summary = { ...summary, isComplete: true, accuracyWhite: 42, accuracyBlack: 90 }
    })
    rerender()

    await waitFor(() =>
      expect(useProgressionStore.getState().xp).toBe(xpBefore + XP_REWARDS.coachGameAnalysed),
    )
    // White was the reviewed side, so its accuracy is the one that landed.
    expect(useProgressionStore.getState().stats.battleAccuracy).toBe(42)

    // The engine keeps refining the summary after it is complete, which re-runs
    // the recording effect. The same game must not be recorded a second time.
    act(() => {
      summary = { ...summary, accuracyWhite: 44 }
    })
    rerender()
    act(() => {
      summary = { ...summary, accuracyWhite: 45 }
    })
    rerender()
    expect(useProgressionStore.getState().xp).toBe(xpBefore + XP_REWARDS.coachGameAnalysed)
  })

  it('does not record while the analysis is still incomplete', () => {
    const { result } = renderHook(() => useCoachPageState(), {
      wrapper: withRouter({
        pgn: foolsMatePgn,
        playerColor: 'w',
        levelLabel: 'Débutant',
        outcome: 'loss',
      }),
    })
    act(() => result.current.exitReplay())
    expect(result.current.game.status.isOver).toBe(true)
    // summary.isComplete stays false — nothing recorded.
    expect(useProgressionStore.getState().xp).toBe(0)
  })

  describe('taking a mistake up again', () => {
    const handedOver = {
      pgn: pgnOf('e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6'),
      playerColor: 'b',
      levelLabel: 'Débutant',
      levelId: 2,
      outcome: 'loss',
    }

    it('offers the position before a move the coach graded a blunder', () => {
      // 3…Nf6?? walks into mate in one.
      qualities = [null, 'best', null, 'good', null, 'blunder']
      const { result } = renderHook(() => useCoachPageState(), {
        wrapper: withRouter(handedOver),
      })
      act(() => result.current.goToEnd())

      const before = result.current.game.history[5]!.before
      expect(result.current.resumeFromMistake).toEqual({
        fen: before,
        color: 'b',
        san: 'Nf6',
        levelId: 2,
      })
    })

    it('offers nothing on a sound move, or outside the review', () => {
      qualities = [null, 'best', null, 'good', null, 'blunder']
      const { result } = renderHook(() => useCoachPageState(), {
        wrapper: withRouter(handedOver),
      })
      // At 2…Nc6, graded good.
      act(() => result.current.goToStart())
      for (let step = 0; step < 4; step += 1) act(() => result.current.stepForward())
      expect(result.current.resumeFromMistake).toBeNull()

      act(() => result.current.goToEnd())
      expect(result.current.resumeFromMistake).not.toBeNull()
      act(() => result.current.exitReplay())
      expect(result.current.resumeFromMistake).toBeNull()
    })

    it('leaves the level out once the board is no longer the battle handed over', () => {
      qualities = ['mistake']
      const { result } = renderHook(() => useCoachPageState(), {
        wrapper: withRouter(handedOver),
      })
      // A new game on the same page: the battle's level no longer describes it.
      act(() => result.current.newGame())
      act(() => {
        result.current.game.move('f2', 'f3')
      })
      act(() => result.current.enterReplay())
      expect(result.current.resumeFromMistake).toEqual({
        fen: new Chess().fen(),
        color: 'w',
        san: 'f3',
      })
    })
  })

  it('turns the reviewed side’s mistakes into puzzles, once', async () => {
    // Fool's mate, White reviewed: 1.f3 and 2.g4 are White's, graded badly.
    // Black's 1…e5 is graded badly too, but Black was the engine: not collected.
    qualities = ['mistake', 'blunder', 'blunder', 'best']
    // A legal engine move for either side, so only the side filter can leave
    // Black's out.
    insightAt = (fen) => ({
      eval: { cp: 20, mate: null },
      bestMove: fen.split(' ')[1] === 'b' ? { from: 'd7', to: 'd5' } : { from: 'e2', to: 'e4' },
    })
    const { result, rerender } = renderHook(() => useCoachPageState(), {
      wrapper: withRouter({
        pgn: foolsMatePgn,
        playerColor: 'w',
        levelLabel: 'Débutant',
        outcome: 'loss',
        playedAt: '2026-09-02T00:00:00.000Z',
      }),
    })
    act(() => result.current.exitReplay())
    act(() => {
      summary = { ...summary, isComplete: true, accuracyWhite: 20, accuracyBlack: 95 }
    })
    rerender()

    const mistakes = () => useProgressionStore.getState().puzzleProgress.mistakes
    await waitFor(() => expect(mistakes()).toHaveLength(2))
    expect(mistakes().map((m) => m.played)).toEqual(['f3', 'g4'])
    expect(mistakes().every((m) => m.best === 'e2e4')).toBe(true)

    act(() => {
      summary = { ...summary, accuracyWhite: 21 }
    })
    rerender()
    expect(mistakes()).toHaveLength(2)
  })
})
