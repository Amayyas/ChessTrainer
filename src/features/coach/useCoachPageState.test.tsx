import { act, renderHook, waitFor } from '@testing-library/react'
import { Chess } from 'chess.js'
import { useLayoutEffect } from 'react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseOpponentOptions } from '@/engine/useOpponent'
import type { GameSummary } from '@/features/coach/useCoachAnalysis'
import { useCoachPageState } from '@/features/coach/useCoachPageState'
import { XP_REWARDS } from '@/features/progression/levels'
import { handOverSavedGames, useSavedCoachGame } from '@/store/savedGames'
import { useProgressionStore } from '@/store/useProgressionStore'
import { completeDailyChallenges } from '@/test/completeDailyChallenges'
import type { Square } from '@/utils/chess'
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
const UNKNOWN = { eval: null, bestMove: null, bestMoveUci: null, pv: [] }
let insightAt: (fen: string) => Record<string, unknown> = () => UNKNOWN
/** Whether the engine has refused the last move's positions for good. */
let givenUp = false

/** What the page asks of its opponent, read back by the tests that care. */
let asked: UseOpponentOptions | null = null
const resetOpponent = vi.fn()
vi.mock('@/engine/useOpponent', () => ({
  useOpponent: (_game: unknown, options: UseOpponentOptions) => {
    asked = options
    return {
      isReady: true,
      hasFailed: false,
      isThinking: false,
      isStalled: false,
      retry: vi.fn(),
      reset: resetOpponent,
    }
  },
}))

vi.mock('@/features/coach/useCoachAnalysis', () => ({
  useCoachAnalysis: () => ({
    isReady: true,
    isAnalyzing: false,
    currentEval: null,
    bestMove: null,
    bestMoveUci: null,
    qualities,
    summary,
    analysisAt: (fen: string) => ({ ...UNKNOWN, ...insightAt(fen) }),
    hasGivenUpOn: () => givenUp,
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
  insightAt = () => UNKNOWN
  givenUp = false
  asked = null
  useProgressionStore.getState().reset()
  useSavedCoachGame.keep(null)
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
    // Not a game against the opponent: leaving the review must not find the
    // engine playing on in it.
    expect(result.current.mode).toBe('analysis')
    act(() => result.current.exitReplay())
    expect(asked!.active).toBe(false)
  })

  it('records a finished game once, with the reviewed side’s accuracy', async () => {
    completeDailyChallenges()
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

  describe('against the opponent', () => {
    const render = () => renderHook(() => useCoachPageState(), { wrapper: withRouter() })
    /** Plays for the player, then gives the move its grade. */
    const playGraded = (
      hook: ReturnType<typeof render>,
      from: Square,
      to: Square,
      quality: MoveQuality | null,
    ) => {
      act(() => void hook.result.current.play(from, to))
      qualities = [...hook.result.current.game.history.map(() => null).slice(1), quality]
      hook.rerender()
    }
    const answer = (hook: ReturnType<typeof render>, from: Square, to: Square) =>
      act(() => void hook.result.current.game.move(from, to))

    it('plays White at first, and lets the player move one side only', () => {
      const hook = render()
      expect(asked).toMatchObject({ color: 'b' })
      act(() => void hook.result.current.play('e2', 'e4'))
      expect(hook.result.current.game.sanHistory).toEqual(['e4'])

      expect(hook.result.current.canPlay).toBe(false)
      let applied = true
      act(() => {
        applied = hook.result.current.play('e7', 'e5')
      })
      expect(applied).toBe(false)
      expect(hook.result.current.game.sanHistory).toEqual(['e4'])
    })

    it('waits for a player who takes Black to say start', () => {
      const hook = render()
      act(() => hook.result.current.chooseColor('b'))
      expect(asked).toMatchObject({ color: 'w', active: false })
      expect(hook.result.current.orientation).toBe('black')
      expect(hook.result.current.isSettingUp).toBe(true)

      act(() => hook.result.current.startGame())
      expect(asked!.active).toBe(true)
      expect(hook.result.current.isSettingUp).toBe(false)
    })

    it('answers a sound move once it is graded, and not before', () => {
      const hook = render()
      playGraded(hook, 'e2', 'e4', null)
      expect(asked!.active).toBe(false)
      expect(hook.result.current.statusLabel).toBe('L’adversaire attend l’avis du coach.')

      qualities = ['good']
      hook.rerender()
      expect(asked!.active).toBe(true)
    })

    it('answers a move that will never be graded, rather than freeze the board', () => {
      const hook = render()
      playGraded(hook, 'e2', 'e4', null)
      expect(asked!.active).toBe(false)
      givenUp = true
      hook.rerender()
      expect(asked!.active).toBe(true)
    })

    it.each(['mistake', 'blunder'] as const)('holds the game on a %s until told', (quality) => {
      const hook = render()
      playGraded(hook, 'g2', 'g4', quality)
      expect(hook.result.current.isHolding).toBe(true)
      expect(asked!.active).toBe(false)
      expect(hook.result.current.isBestShown).toBe(false)

      act(() => hook.result.current.revealBest())
      expect(hook.result.current.isBestShown).toBe(true)
      expect(hook.result.current.isHolding).toBe(true)

      act(() => hook.result.current.playOn())
      expect(hook.result.current.isHolding).toBe(false)
      expect(asked!.active).toBe(true)
    })

    it('holds again on a poor move taken back and played once more', () => {
      const hook = render()
      playGraded(hook, 'g2', 'g4', 'mistake')
      act(() => hook.result.current.revealBest())
      act(() => hook.result.current.playOn())
      act(() => hook.result.current.takeBack())
      playGraded(hook, 'g2', 'g4', 'mistake')
      expect(hook.result.current.isHolding).toBe(true)
      expect(hook.result.current.isBestShown).toBe(false)
    })

    it('does not hold the game on an inaccuracy', () => {
      const hook = render()
      playGraded(hook, 'g2', 'g4', 'inaccuracy')
      expect(hook.result.current.isHolding).toBe(false)
      expect(asked!.active).toBe(true)
    })

    it('takes back one move while held, two once the opponent has answered', () => {
      const hook = render()
      playGraded(hook, 'g2', 'g4', 'mistake')
      act(() => hook.result.current.takeBack())
      expect(hook.result.current.game.sanHistory).toEqual([])
      expect(hook.result.current.canTakeBack).toBe(false)

      playGraded(hook, 'e2', 'e4', 'good')
      answer(hook, 'e7', 'e5')
      act(() => hook.result.current.takeBack())
      expect(hook.result.current.game.sanHistory).toEqual([])
    })

    it('leaves the opponent’s first move alone when the player has none', () => {
      const hook = render()
      act(() => hook.result.current.chooseColor('b'))
      act(() => hook.result.current.startGame())
      answer(hook, 'e2', 'e4')
      expect(hook.result.current.canTakeBack).toBe(false)
      act(() => hook.result.current.takeBack())
      expect(hook.result.current.game.sanHistory).toEqual(['e4'])
    })

    it('keeps speaking of the player’s move after the answer', () => {
      insightAt = () => ({ eval: { cp: 0, mate: null } })
      const hook = render()
      playGraded(hook, 'e2', 'e4', 'good')
      expect(hook.result.current.comment?.san).toBe('e4')
      answer(hook, 'e7', 'e5')
      qualities = ['good', 'best']
      hook.rerender()
      expect(hook.result.current.comment?.san).toBe('e4')
    })

    it('offers hints at the player’s turn only: they would be the opponent’s', () => {
      const hook = render()
      expect(hook.result.current.canAskHint).toBe(true)
      playGraded(hook, 'e2', 'e4', 'good')
      expect(hook.result.current.canAskHint).toBe(false)
    })

    it('stops the opponent during a review, and for a new game', () => {
      const hook = render()
      playGraded(hook, 'e2', 'e4', 'good')
      expect(asked!.active).toBe(true)
      act(() => hook.result.current.enterReplay())
      expect(asked!.active).toBe(false)
      act(() => hook.result.current.exitReplay())
      act(() => hook.result.current.newGame())
      expect(hook.result.current.isSettingUp).toBe(true)
      expect(asked!.active).toBe(false)
    })

    const kept = () => useSavedCoachGame.getState().game

    it('finds the game left before its end, on the same side and level', () => {
      const first = render()
      act(() => first.result.current.chooseColor('b'))
      act(() => first.result.current.setLevelId(4))
      act(() => first.result.current.startGame())
      answer(first, 'e2', 'e4')
      playGraded(first, 'e7', 'e5', 'good')
      first.unmount()

      const { current } = render().result
      expect(current.game.sanHistory).toEqual(['e4', 'e5'])
      expect(current).toMatchObject({ playerColor: 'b', levelId: 4, orientation: 'black' })
      expect(current.isSettingUp).toBe(false)
      expect(asked).toMatchObject({ color: 'w', active: true })
    })

    it('does not pass a game on when the page opens as its owner changes', () => {
      useProgressionStore.setState({ ownerId: 'player-1' })
      useSavedCoachGame.keep({ levelId: 2, color: 'w', pgn: pgnOf('e4', 'e5') })
      const Router = withRouter()
      /** Settles the owner in the very commit the page mounts in, as the sync can. */
      function Settling({ children }: { children: React.ReactNode }) {
        useLayoutEffect(() => {
          handOverSavedGames(useProgressionStore.getState().ownerId, null)
          useProgressionStore.getState().adoptOwner(null)
        }, [])
        return <Router>{children}</Router>
      }
      const { result } = renderHook(() => useCoachPageState(), { wrapper: Settling })
      expect(result.current.game.sanHistory).toEqual([])
      expect(kept()).toBeNull()
    })

    it('still holds a game left on a mistake', () => {
      const first = render()
      playGraded(first, 'g2', 'g4', 'mistake')
      first.unmount()
      expect(render().result.current.isHolding).toBe(true)
    })

    it('keeps nothing once the game is over, taken back to its start or dropped', () => {
      const hook = render()
      playGraded(hook, 'f2', 'f3', 'good')
      expect(kept()).not.toBeNull()
      act(() => hook.result.current.takeBack())
      expect(kept()).toBeNull()

      playGraded(hook, 'f2', 'f3', 'good')
      act(() => hook.result.current.newGame())
      expect(kept()).toBeNull()

      playGraded(hook, 'f2', 'f3', 'good')
      answer(hook, 'e7', 'e5')
      playGraded(hook, 'g2', 'g4', 'good')
      expect(kept()).not.toBeNull()
      answer(hook, 'd8', 'h4')
      expect(hook.result.current.game.status.isOver).toBe(true)
      expect(kept()).toBeNull()
    })

    it('finds the game again after a detour through free analysis', () => {
      const hook = render()
      playGraded(hook, 'e2', 'e4', 'good')
      answer(hook, 'e7', 'e5')
      act(() => hook.result.current.selectMode('analysis'))
      act(() => void hook.result.current.play('d2', 'd4'))
      act(() => hook.result.current.newGame())
      act(() => hook.result.current.selectMode('game'))
      expect(hook.result.current.game.sanHistory).toEqual(['e4', 'e5'])
      expect(hook.result.current.isSettingUp).toBe(false)
    })

    it('leaves the review out of the history once a game is played, or a reload would open it', () => {
      const state = { pgn: foolsMatePgn }
      const { result } = renderHook(
        () => ({ coach: useCoachPageState(), at: useLocation(), go: useNavigate() }),
        { wrapper: withRouter(state) },
      )
      expect(result.current.at.state).toEqual(state)
      act(() => result.current.coach.selectMode('game'))
      expect(result.current.at.state).toBeNull()
      expect(result.current.coach.isSettingUp).toBe(true)

      // The same game can still be asked for again.
      act(() => void result.current.go('/coach', { state }))
      expect(result.current.coach.inReplay).toBe(true)
      expect(result.current.coach.game.sanHistory).toHaveLength(4)
    })

    it('gives way to a game handed over, and comes back after its review', () => {
      const left = { levelId: 5, color: 'b', pgn: pgnOf('d4') } as const
      useSavedCoachGame.keep(left)
      const { result } = renderHook(() => useCoachPageState(), {
        wrapper: withRouter({ pgn: foolsMatePgn, playerColor: 'w' }),
      })
      expect(result.current.inReplay).toBe(true)
      expect(result.current.game.sanHistory).toHaveLength(4)
      // The board is the reviewed game's, not turned for the one left.
      expect(result.current.orientation).toBe('white')
      expect(kept()).toEqual(left)

      act(() => result.current.selectMode('game'))
      expect(result.current.game.sanHistory).toEqual(['d4'])
      expect(result.current).toMatchObject({ playerColor: 'b', levelId: 5, orientation: 'black' })
    })

    it('forgets the opponent’s failures when the mode is left and taken up again', () => {
      const hook = render()
      act(() => hook.result.current.selectMode('analysis'))
      expect(resetOpponent).not.toHaveBeenCalled()
      act(() => hook.result.current.selectMode('game'))
      expect(resetOpponent).toHaveBeenCalled()
    })

    it('names the better move in a review, even one opened while held', () => {
      const hook = render()
      playGraded(hook, 'g2', 'g4', 'blunder')
      expect(hook.result.current.isBestShown).toBe(false)
      act(() => hook.result.current.enterReplay())
      expect(hook.result.current.isBestShown).toBe(true)
    })

    it.each([false, true])(
      'makes puzzles of the player’s mistakes only (left for free analysis: %s)',
      async (leaves) => {
        completeDailyChallenges()
        insightAt = (fen) => ({
          eval: { cp: 20, mate: null },
          bestMove: fen.split(' ')[1] === 'b' ? { from: 'd7', to: 'd5' } : { from: 'e2', to: 'e4' },
        })
        const hook = render()
        act(() => void hook.result.current.play('f2', 'f3'))
        answer(hook, 'e7', 'e5')
        act(() => void hook.result.current.play('g2', 'g4'))
        answer(hook, 'd8', 'h4')
        expect(hook.result.current.game.status.isOver).toBe(true)
        if (leaves) act(() => hook.result.current.selectMode('analysis'))

        qualities = ['mistake', 'blunder', 'blunder', 'best']
        summary = { ...summary, isComplete: true }
        hook.rerender()
        const mistakes = () => useProgressionStore.getState().puzzleProgress.mistakes
        await waitFor(() => expect(mistakes()).toHaveLength(2))
        expect(mistakes().map((m) => m.played)).toEqual(['f3', 'g4'])
        // Assisted play: the game counts as one reviewed, and no accuracy moves.
        expect(useProgressionStore.getState().xp).toBe(XP_REWARDS.coachGameAnalysed)
        expect(useProgressionStore.getState().stats.battleAccuracy).toBeNull()
      },
    )
  })

  it('makes puzzles of both sides again once free analysis starts a game of its own', async () => {
    insightAt = (fen) => ({
      eval: { cp: 20, mate: null },
      bestMove: fen.split(' ')[1] === 'b' ? { from: 'd7', to: 'd5' } : { from: 'e2', to: 'e4' },
    })
    const hook = renderHook(() => useCoachPageState(), { wrapper: withRouter() })
    act(() => void hook.result.current.play('a2', 'a3'))
    act(() => hook.result.current.selectMode('analysis'))
    act(() => hook.result.current.setFenInput(new Chess().fen()))
    act(() => hook.result.current.loadFen())
    for (const [from, to] of [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ] as const) {
      act(() => void hook.result.current.play(from, to))
    }
    qualities = ['mistake', 'blunder', 'blunder', 'best']
    summary = { ...summary, isComplete: true }
    hook.rerender()
    const mistakes = () => useProgressionStore.getState().puzzleProgress.mistakes
    await waitFor(() => expect(mistakes().map((m) => m.played)).toEqual(['f3', 'e5', 'g4']))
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
