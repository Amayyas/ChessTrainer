import { act, renderHook } from '@testing-library/react'
import { Chess } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ENGINE_LEVELS, getLevel, type LevelId } from '@/engine/levels'
import type { Analysis } from '@/engine/stockfishEngine'
import { MAX_ENGINE_FAILURES, SEARCH_TIMEOUT_MS } from '@/engine/useOpponent'
import {
  useBattleGame,
  type BattleConfig,
  type UseBattleGame,
} from '@/features/battle/useBattleGame'
import { getTimeControl } from '@/hooks/useChessClock'
import { useSavedBattle } from '@/store/savedGames'
import { useProgressionStore } from '@/store/useProgressionStore'
import { readSavedBattle } from '@/utils/readSavedGame'

/**
 * The battle mode had no tests at all, and this hook is the whole mode: the
 * setup / playing / over machine, the engine reply fired from a timer, and the
 * verdict with the sentence the player reads.
 *
 * Stockfish is replaced by a scripted line, so every game here is deterministic.
 * The clock and the chess state are the real hooks: what is worth covering is
 * how the three are wired together, and a fake clock would cover none of it.
 */

/** Position (FEN) → the move the scripted line plays there, in UCI. */
const engineMoves = new Map<string, string>()
/** Position (FEN) → the MultiPV lines reported there, when a test sets them. */
const engineCandidates = new Map<string, Analysis['candidates']>()

/** Searches to answer with nothing before the script takes over. */
let refusals = 0
/** Searches to answer with a move the position cannot play. */
let illegalAnswers = 0

/** True while searches should hang rather than answer, as a wedged engine does. */
let hangs = false
/** How long a search takes to answer, so a slow one can be told from a wedged one. */
let answerDelayMs = 0

const analyze = vi.fn(async (fen: string, _depth?: number): Promise<Analysis | null> => {
  if (hangs) return new Promise<never>(() => {})
  if (answerDelayMs > 0) {
    await new Promise<void>((resolve) => setTimeout(resolve, answerDelayMs))
  }
  if (refusals > 0) {
    refusals -= 1
    return null
  }
  if (illegalAnswers > 0) {
    illegalAnswers -= 1
    // A rook on a1 with its own pieces around it: parseable, and not legal.
    return { bestMove: 'a1a8', scoreCp: 0, scoreMate: null, depth: 5, pv: [], candidates: [] }
  }
  const bestMove = engineMoves.get(fen)
  if (!bestMove) return null
  const candidates = engineCandidates.get(fen) ?? []
  return { bestMove, scoreCp: 0, scoreMate: null, depth: 5, pv: [], candidates }
})
const configureLevel = vi.fn(async () => {})

/**
 * Which `analyze` the hook is handed.
 *
 * Bumping it hands back a different function, as a useStockfish that forgot to
 * memoise would. useBattleGame does not own that hook and cannot assume the
 * reference is stable, so the behaviour is worth being able to provoke.
 */
let analyzeGeneration = 0
const analyzers = new Map<number, (fen: string, depth?: number) => Promise<Analysis | null>>()
function currentAnalyze() {
  const generation = analyzeGeneration
  if (!analyzers.has(generation)) {
    analyzers.set(generation, (fen, depth) => analyze(fen, depth))
  }
  return analyzers.get(generation)!
}

// `analyze` and `configureLevel` are handed over by reference, as the real hook
// does through useCallback. A fresh closure per render would restart the engine
// effect on every render and hide whatever the effect's own dependencies do.
/** The engine as a whole gone: a replacement worker that never answered. */
let engineDown = false

vi.mock('@/engine/useStockfish', () => ({
  useStockfish: () => ({
    isReady: !engineDown,
    hasFailed: engineDown,
    isAnalyzing: false,
    analyze: currentAnalyze(),
    configureLevel,
  }),
}))

/**
 * Scripts a whole game from the start position.
 *
 * Keyed on the position rather than queued: the engine then answers the same
 * way however many times it is asked, so a position searched twice shows up as
 * a repeated call instead of desynchronising the line and failing elsewhere.
 */
function scriptLine(line: string[]): void {
  const chess = new Chess()
  for (const san of line) {
    const before = chess.fen()
    const move = chess.move(san)
    engineMoves.set(before, `${move.from}${move.to}${move.promotion ?? ''}`)
  }
}

/** 1. f3 e5 2. g4 Qh4# — the shortest mate, playable from either side. */
const FOOLS_MATE = ['f3', 'e5', 'g4', 'Qh4#']

/**
 * Sam Loyd's ten-move stalemate, the shortest there is. White plays every move
 * below with an even number before it; Black is left without a legal move.
 */
const FASTEST_STALEMATE = [
  'e3',
  'a5',
  'Qh5',
  'Ra6',
  'Qxa5',
  'h5',
  'Qxc7',
  'Rah6',
  'h4',
  'f6',
  'Qxd7+',
  'Kf7',
  'Qxb7',
  'Qd3',
  'Qxb8',
  'Qh7',
  'Qxc8',
  'Kg6',
  'Qe6',
]

/** Knights out and back, twice: the start position occurs three times. */
const SHUFFLE = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']

const LEVEL: LevelId = 1

/**
 * A search that is slow but working. Deliberately an independent number rather
 * than a fraction of the budget: derived from it, shrinking the budget shrinks
 * this too and the test goes blind to the very value it is meant to pin.
 */
const SLOW_SEARCH_MS = 2_000

type Battle = { current: UseBattleGame }

function startGame(battle: Battle, config: Partial<BattleConfig> = {}): void {
  act(() =>
    battle.current.start({
      levelId: LEVEL,
      colorChoice: 'white',
      timeControlId: 'unlimited',
      ...config,
    }),
  )
}

function playerPlays(battle: Battle, san: string): boolean {
  const probe = new Chess(battle.current.game.fen)
  const move = probe.move(san)
  let applied = false
  act(() => {
    applied = battle.current.playerMove(move.from, move.to, move.promotion)
  })
  return applied
}

/** Waits out the level's think time, then flushes the analysis promise. */
async function letEngineThink(levelId: LevelId = LEVEL): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(getLevel(levelId).maxDelayMs + 1)
  })
}

describe('useBattleGame before a game starts', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('waits on the setup screen with nothing decided', () => {
    const { result } = renderHook(() => useBattleGame())
    expect(result.current.phase).toBe('setup')
    expect(result.current.result).toBeNull()
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('ignores a resignation there', () => {
    const { result } = renderHook(() => useBattleGame())
    act(() => result.current.resign())
    expect(result.current.phase).toBe('setup')
    expect(result.current.result).toBeNull()
  })

  it('refuses a move there', () => {
    const { result } = renderHook(() => useBattleGame())
    expect(playerPlays(result, 'e4')).toBe(false)
    expect(result.current.game.sanHistory).toEqual([])
  })
})

describe('useBattleGame starting a game', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('gives the player the colour they chose', () => {
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    expect(result.current.phase).toBe('playing')
    expect(result.current.playerColor).toBe('b')

    act(() => result.current.backToSetup())
    startGame(result, { colorChoice: 'white' })
    expect(result.current.playerColor).toBe('w')
  })

  it('calibrates the engine to the level the player picked', () => {
    const { result } = renderHook(() => useBattleGame())
    const level: LevelId = 6

    startGame(result, { levelId: level })

    expect(result.current.level).toEqual(getLevel(level))
    expect(configureLevel).toHaveBeenLastCalledWith(getLevel(level))
  })

  it('plays a drawn candidate below the floor, and the best move above it', async () => {
    // After 1. e4 the engine's best is c5, but the only line it reported is
    // e5. A weakened level draws from the lines; a rated one ignores them.
    scriptLine(['e4', 'c5'])
    const afterE4 = new Chess()
    afterE4.move('e4')
    engineCandidates.set(afterE4.fen(), [{ move: 'e7e5', scoreCp: 0, scoreMate: null }])
    const weakened = ENGINE_LEVELS.find((level) => level.weakening)!.id
    const rated = ENGINE_LEVELS.find((level) => level.uciElo !== null)!.id

    const { result } = renderHook(() => useBattleGame())
    startGame(result, { levelId: weakened })
    playerPlays(result, 'e4')
    await letEngineThink(weakened)
    expect(result.current.game.sanHistory).toEqual(['e4', 'e5'])

    startGame(result, { levelId: rated })
    playerPlays(result, 'e4')
    await letEngineThink(rated)
    expect(result.current.game.sanHistory).toEqual(['e4', 'c5'])
  })

  it('clears the board and the verdict of the game before it', () => {
    scriptLine(['e4'])
    const { result } = renderHook(() => useBattleGame())

    startGame(result)
    playerPlays(result, 'e4')
    act(() => result.current.resign())
    expect(result.current.result).not.toBeNull()

    startGame(result)
    expect(result.current.result).toBeNull()
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('deals a whole new game without a trip through the setup screen', async () => {
    // start is public, and nothing makes the caller pass through backToSetup
    // first — a "Rejouer" on the end-of-game card would not. Everything the
    // last game left behind has to go here too, or that button would hand the
    // player a spent clock and an engine that never moves, because the position
    // it is asked about is the one it was already searching.
    scriptLine(FOOLS_MATE)
    const blitz = getTimeControl('blitz')
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black', timeControlId: 'blitz' })
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])

    startGame(result, { colorChoice: 'black', timeControlId: 'blitz' })
    expect(result.current.clock.whiteMs).toBe(blitz.initialMs)

    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })

  it('restarts the clock even when the game before it saw no move at all', async () => {
    // Nothing else the clock effect watches changes between two games abandoned
    // at move zero — same phase, same empty history — so without a signal that a
    // game was dealt, start resets the clock and nothing ever starts it again.
    const blitz = getTimeControl('blitz')
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { timeControlId: 'blitz' })
    expect(result.current.clock.active).toBe('w')

    startGame(result, { timeControlId: 'blitz' })
    expect(result.current.clock.active).toBe('w')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })
    expect(result.current.clock.whiteMs).toBeLessThan(blitz.initialMs)
  })

  it('takes a game up from a position, with the clock on the side to move', async () => {
    // Before 3…Nf6??: Black to move, and Black is the player taking it up.
    const startFen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black', timeControlId: 'blitz', startFen })
    expect(result.current.game.fen).toBe(startFen)
    expect(result.current.game.sanHistory).toEqual([])
    expect(result.current.clock.active).toBe('b')

    // The player is on move: their move is played, and the clock passes over.
    act(() => {
      result.current.playerMove('g7', 'g6')
    })
    expect(result.current.game.sanHistory).toEqual(['g6'])
    expect(result.current.clock.active).toBe('w')

    // A fresh start goes back to the opening position.
    act(() => result.current.backToSetup())
    startGame(result, { timeControlId: 'blitz' })
    expect(result.current.game.fen).toBe(new Chess().fen())
    expect(result.current.clock.active).toBe('w')
  })
})

describe('useBattleGame and the engine reply', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('answers only after the level has thought about it', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    expect(result.current.isThinking).toBe(true)

    // Not before the level's own minimum: an instant reply is the tell that the
    // simulated think time has been bypassed.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(getLevel(LEVEL).minDelayMs - 1)
    })
    expect(result.current.game.sanHistory).toEqual([])

    await letEngineThink()
    expect(result.current.isThinking).toBe(false)
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })

  it('waits for the player rather than answering itself', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'white' })
    await letEngineThink()

    expect(analyze).not.toHaveBeenCalled()
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('refuses to move for the player on the engine’s turn', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())
    startGame(result, { colorChoice: 'black' })

    // e4 is legal on the board — it is simply not the player's to play.
    expect(playerPlays(result, 'e4')).toBe(false)
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('keeps searching while the clock ticks under it', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    // A running clock re-renders this hook ten times a second. The search is
    // scheduled once and must survive every one of them: an effect that
    // restarted on each tick would clear its own timer and never fire.
    startGame(result, { colorChoice: 'black', timeControlId: 'blitz' })
    await letEngineThink()

    expect(result.current.game.sanHistory).toEqual(['f3'])
    expect(analyze).toHaveBeenCalledTimes(1)
  })

  /*
   * A limit of the count above, found by deleting the code it covers: removing
   * the `thinkingFor` guard from the hook leaves every test in this file green.
   * With useStockfish handing back a stable `analyze`, nothing re-runs that
   * effect while a search is pending, so the guard turns nothing away.
   *
   * What the ref does buy is the repeat two describes down — two games from the
   * same starting position — and deleting the line that clears it there does go
   * red. Guard and reset are load-bearing as a pair, not separately.
   */

  it('hands the clock over on both sides of a move', async () => {
    scriptLine(['e4', 'e5'])
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { timeControlId: 'blitz' })
    expect(result.current.clock.active).toBe('w')

    expect(playerPlays(result, 'e4')).toBe(true)
    expect(result.current.clock.active).toBe('b')

    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['e4', 'e5'])
    expect(result.current.clock.active).toBe('w')
  })
})

describe('useBattleGame verdicts', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('calls a mate delivered by the player a win', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await letEngineThink()
    playerPlays(result, 'e5')
    await letEngineThink()
    playerPlays(result, 'Qh4#')

    expect(result.current.phase).toBe('over')
    expect(result.current.result).toEqual({
      outcome: 'win',
      ending: 'checkmate-win',
    })
  })

  it('calls the same mate delivered by the engine a loss', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'white' })
    playerPlays(result, 'f3')
    await letEngineThink()
    playerPlays(result, 'g4')
    await letEngineThink()

    expect(result.current.phase).toBe('over')
    expect(result.current.result).toEqual({
      outcome: 'loss',
      ending: 'checkmate-loss',
    })
  })

  it('calls a repeated position a draw', async () => {
    scriptLine(SHUFFLE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'white' })
    for (const san of ['Nf3', 'Ng1', 'Nf3', 'Ng1']) {
      playerPlays(result, san)
      await letEngineThink()
    }

    expect(result.current.game.status.reason).toBe('threefold')
    expect(result.current.phase).toBe('over')
    expect(result.current.result).toEqual({ outcome: 'draw', ending: 'draw' })
  })

  it('calls the player’s flag a loss on time', async () => {
    const bullet = getTimeControl('bullet')
    const { result } = renderHook(() => useBattleGame())

    // The player is White and to move, so the clock runs on their side alone.
    startGame(result, { timeControlId: 'bullet' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(bullet.initialMs + 1_000)
    })

    expect(result.current.phase).toBe('over')
    expect(result.current.result).toEqual({
      outcome: 'loss',
      ending: 'time-loss',
    })
  })

  it('calls the player’s flag a draw when the engine has nothing left to mate with', async () => {
    // FIDE 6.9: a flag loses only if the other side could still mate. The
    // engine has a lone king here, so the player's flag cannot cost the game.
    const bullet = getTimeControl('bullet')
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { timeControlId: 'bullet', startFen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(bullet.initialMs + 1_000)
    })

    expect(result.current.result).toEqual({
      outcome: 'draw',
      ending: 'time-draw',
    })
  })

  it('refuses a move played after the player’s time ran out', async () => {
    // Rxa8 would leave the engine a lone king, and a flag then a draw. Played
    // after the flag fell, between two ticks of the clock, it must not count:
    // the game ended on time with the engine's rook still on the board.
    const bullet = getTimeControl('bullet')
    const startFen = 'r3k3/8/8/8/8/8/8/R3K3 w - - 0 1'
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { timeControlId: 'bullet', startFen })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(bullet.initialMs - 50)
    })
    // 100 ms left at the last tick; let 150 ms pass without the next one.
    vi.setSystemTime(Date.now() + 150)

    expect(playerPlays(result, 'Rxa8+')).toBe(false)
    expect(result.current.game.fen).toBe(startFen)
    expect(result.current.result).toEqual({
      outcome: 'loss',
      ending: 'time-loss',
    })
  })

  it('still calls the player’s flag a loss when the engine could mate', async () => {
    const bullet = getTimeControl('bullet')
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { timeControlId: 'bullet', startFen: '3qk3/8/8/8/8/8/8/4K3 w - - 0 1' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(bullet.initialMs + 1_000)
    })

    expect(result.current.result?.outcome).toBe('loss')
  })

  it('calls a resignation a loss', () => {
    const { result } = renderHook(() => useBattleGame())

    startGame(result)
    act(() => result.current.resign())

    expect(result.current.phase).toBe('over')
    expect(result.current.result).toEqual({ outcome: 'loss', ending: 'resigned' })
  })
})

describe('useBattleGame when the engine will not answer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    engineDown = false
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('asks again after a search that came back with nothing', async () => {
    scriptLine(FOOLS_MATE)
    refusals = 1
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual([])
    expect(result.current.isEngineStalled).toBe(false)

    // A failure is usually transient, so the position is searched again.
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])
    expect(analyze).toHaveBeenCalledTimes(2)
  })

  it('counts a move the position cannot play as no answer at all', async () => {
    scriptLine(FOOLS_MATE)
    illegalAnswers = 1
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual([])

    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })

  it('says so when the engine itself goes down in the middle of a game', async () => {
    // A failed replacement takes readiness away, so no search is asked for and
    // no refusal is counted: the board would simply stop, without a word.
    const { result, rerender } = renderHook(() => useBattleGame())
    startGame(result, { colorChoice: 'white' })

    engineDown = true
    rerender()

    expect(result.current.isEngineStalled).toBe(true)
  })

  it('gives up rather than leaving the player at a board that cannot move', async () => {
    // Nothing is scripted, so every search comes back empty. Before the count
    // existed the first one pinned the position for good: no move, no retry,
    // no way forward but to resign a game the engine never played.
    const { result } = renderHook(() => useBattleGame())
    startGame(result, { colorChoice: 'black' })

    for (let attempt = 0; attempt < MAX_ENGINE_FAILURES; attempt += 1) await letEngineThink()

    expect(result.current.isEngineStalled).toBe(true)
    expect(result.current.isThinking).toBe(false)
    expect(analyze).toHaveBeenCalledTimes(MAX_ENGINE_FAILURES)

    // And it stops asking, rather than retrying for as long as the tab is open.
    await letEngineThink()
    expect(analyze).toHaveBeenCalledTimes(MAX_ENGINE_FAILURES)
  })

  it('does not hand the player a win on time for a game the engine never played', async () => {
    // The engine's clock was still running while it failed to answer, so it
    // flagged: "Temps écoulé — l'IA perd au temps", a victory and the XP that
    // goes with it, for a game that never happened.
    const bullet = getTimeControl('bullet')
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black', timeControlId: 'bullet' })
    for (let attempt = 0; attempt < MAX_ENGINE_FAILURES; attempt += 1) await letEngineThink()
    expect(result.current.isEngineStalled).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(bullet.initialMs + 1_000)
    })

    expect(result.current.result).toBeNull()
    expect(result.current.clock.flagged).toBeNull()
    expect(result.current.phase).toBe('playing')
  })

  it('starts the next game with a clean count', async () => {
    const { result } = renderHook(() => useBattleGame())
    startGame(result, { colorChoice: 'black' })
    for (let attempt = 0; attempt < MAX_ENGINE_FAILURES; attempt += 1) await letEngineThink()
    expect(result.current.isEngineStalled).toBe(true)

    // Straight into another game, without the setup screen resetting anything.
    scriptLine(FOOLS_MATE)
    startGame(result, { colorChoice: 'black' })
    await letEngineThink()

    expect(result.current.isEngineStalled).toBe(false)
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })

  it('forgets earlier failures once the engine answers again', async () => {
    // The count is consecutive failures, not failures for the life of the game:
    // an engine that hiccups twice early on must still get its full allowance
    // later, rather than stalling on its third bad moment of the afternoon.
    scriptLine(FOOLS_MATE)
    refusals = MAX_ENGINE_FAILURES - 1
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    for (let attempt = 0; attempt < MAX_ENGINE_FAILURES; attempt += 1) await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])
    expect(result.current.isEngineStalled).toBe(false)

    playerPlays(result, 'e5')
    refusals = MAX_ENGINE_FAILURES - 1
    for (let attempt = 0; attempt < MAX_ENGINE_FAILURES; attempt += 1) await letEngineThink()

    expect(result.current.game.sanHistory).toEqual(['f3', 'e5', 'g4'])
    expect(result.current.isEngineStalled).toBe(false)
  })
})

describe('useBattleGame corners the earlier tests left out', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('searches at the depth the level caps it to', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await letEngineThink()

    // The cap is half of what makes a level weak - skill alone does not reach
    // beginner strength - and nothing checked it was passed on.
    expect(analyze).toHaveBeenCalledWith(expect.any(String), getLevel(LEVEL).depth)
  })

  it('calls a stalemate by its own name', async () => {
    scriptLine(FASTEST_STALEMATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'white' })
    for (let move = 0; move < FASTEST_STALEMATE.length; move += 2) {
      playerPlays(result, FASTEST_STALEMATE[move]!)
      if (move + 1 < FASTEST_STALEMATE.length) await letEngineThink()
    }

    expect(result.current.game.status.reason).toBe('stalemate')
    expect(result.current.result).toEqual({ outcome: 'draw', ending: 'stalemate' })
  })

  /*
   * Not covered here, and deliberately: the engine losing on time for real.
   * "Temps écoulé — l'IA perd au temps." needs a working engine that spends its
   * whole clock, which at a second a move is some sixty moves of bullet — a game
   * no unit test is going to play. A wedged engine no longer reaches it either,
   * since the search budget below stalls it first, which is the point.
   */
  it('gives up on a search that never answers, clock or no clock', async () => {
    // A wedged worker resolves nothing, so none of the code that counts a
    // failure ever runs. Every other fault reaches the stall banner; this one
    // used to leave the board frozen on the engine's turn - and the default
    // control has no clock to notice, so nothing else ever would.
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    hangs = true

    for (let attempt = 0; attempt < MAX_ENGINE_FAILURES; attempt += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(getLevel(LEVEL).maxDelayMs + SEARCH_TIMEOUT_MS + 1)
      })
    }

    expect(result.current.isEngineStalled).toBe(true)
    expect(result.current.isThinking).toBe(false)
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('waits out a slow search rather than abandoning a working engine', async () => {
    // The control for the test above, and the one that pins the budget to a
    // real duration: this search takes half of it and must still be honoured.
    // An instant answer would prove nothing, since it beats any deadline.
    scriptLine(FOOLS_MATE)
    // The premise, stated so it fails rather than quietly stops discriminating.
    expect(SLOW_SEARCH_MS).toBeLessThan(SEARCH_TIMEOUT_MS)
    answerDelayMs = SLOW_SEARCH_MS
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(getLevel(LEVEL).maxDelayMs + SEARCH_TIMEOUT_MS + 1)
    })

    expect(result.current.isEngineStalled).toBe(false)
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })

  it('leaves no deadline behind once a search has answered', async () => {
    // The deadline outlives its search unless the cleanup clears it. Left
    // running, it fires a while later and counts a failure against a game that
    // is going perfectly - three of those and the mode stalls for no reason.
    scriptLine(SHUFFLE)
    const { result } = renderHook(() => useBattleGame())
    startGame(result, { colorChoice: 'black' })

    for (const reply of ['Nf6', 'Ng8', 'Nf6']) {
      await letEngineThink()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(SEARCH_TIMEOUT_MS + 1_000)
      })
      playerPlays(result, reply)
    }

    expect(result.current.isEngineStalled).toBe(false)
    expect(result.current.game.sanHistory).toEqual(['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6'])
  })

  it('ignores an answer that arrives after its search was abandoned', async () => {
    // The engine is not wrong to answer late, but the position has moved on and
    // the failure is already counted. Playing that move now would put a piece on
    // the board minutes after anyone asked for it.
    scriptLine(FOOLS_MATE)
    answerDelayMs = SEARCH_TIMEOUT_MS + SLOW_SEARCH_MS
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(getLevel(LEVEL).maxDelayMs + SEARCH_TIMEOUT_MS + 100)
    })
    expect(result.current.game.sanHistory).toEqual([])

    // Now the abandoned search finally answers.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SLOW_SEARCH_MS)
    })
    expect(result.current.game.sanHistory).toEqual([])
  })

  it('ignores an answer that lands in the same instant as the deadline', async () => {
    // The narrow case: the deadline fires, and the answer settles before React
    // has processed the failure and run the cleanup. Waiting for the cleanup to
    // mark the search cancelled leaves that window open, and a move played in
    // it lands on a search that has already been given up on and counted.
    scriptLine(FOOLS_MATE)
    answerDelayMs = SEARCH_TIMEOUT_MS
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(getLevel(LEVEL).maxDelayMs + SEARCH_TIMEOUT_MS + 1)
    })

    expect(result.current.game.sanHistory).toEqual([])
  })

  it('searches the position again when its search is cancelled in flight', async () => {
    // useStockfish belongs to another module, and useBattleGame cannot assume it
    // hands back the same `analyze` on every render. A new one cancels the
    // search in flight; unless the position is released, the guard turns the
    // next run away and the board stops with no move and no failure counted.
    scriptLine(FOOLS_MATE)
    const { result, rerender } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    expect(result.current.isThinking).toBe(true)

    analyzeGeneration += 1
    await act(async () => {
      rerender()
    })

    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })
})

describe('useBattleGame going back for another game', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('lets the engine open the second game as it opened the first', async () => {
    scriptLine(FOOLS_MATE)
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { colorChoice: 'black' })
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])

    act(() => result.current.backToSetup())
    expect(result.current.phase).toBe('setup')
    expect(result.current.result).toBeNull()

    // The second game starts from the position the first one did. The hook
    // remembers which position it is already thinking about, and unless that
    // memory is cleared here the opening move never comes.
    startGame(result, { colorChoice: 'black' })
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['f3'])
  })

  it('puts the clock back to full time', async () => {
    const blitz = getTimeControl('blitz')
    const { result } = renderHook(() => useBattleGame())

    startGame(result, { timeControlId: 'blitz' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })
    expect(result.current.clock.whiteMs).toBeLessThan(blitz.initialMs)

    act(() => result.current.backToSetup())
    expect(result.current.clock.whiteMs).toBe(blitz.initialMs)
    expect(result.current.clock.active).toBeNull()
  })
})

describe('useBattleGame keeping a game left before its end', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    engineMoves.clear()
    engineCandidates.clear()
    refusals = 0
    illegalAnswers = 0
    hangs = false
    answerDelayMs = 0
    analyzeGeneration += 1
    analyze.mockClear()
    configureLevel.mockClear()
    useSavedBattle.keep(null)
  })
  afterEach(() => vi.useRealTimers())

  const kept = () => readSavedBattle(useSavedBattle.getState().game)

  /** A blitz game two moves in, the player having thought for four seconds since. */
  async function leaveMidGame() {
    scriptLine(['e4', 'e5', 'Nf3', 'Nc6'])
    const hook = renderHook(() => useBattleGame())
    startGame(hook.result, { timeControlId: 'blitz' })
    playerPlays(hook.result, 'e4')
    await letEngineThink()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000)
    })
    return hook
  }

  it('keeps nothing of a game without a move', () => {
    const { result, unmount } = renderHook(() => useBattleGame())
    startGame(result)
    unmount()
    expect(kept()).toBeNull()
  })

  it('goes on from the same moves, side, level and clocks', async () => {
    const first = await leaveMidGame()
    const { whiteMs, blackMs } = first.result.current.clock
    expect(whiteMs).toBeLessThanOrEqual(getTimeControl('blitz').initialMs - 4_000)
    first.unmount()

    // Time spent away is not taken off the clock.
    await vi.advanceTimersByTimeAsync(60_000)
    const { result } = renderHook(() => useBattleGame())
    act(() => result.current.continueGame(kept()!))

    expect(result.current.phase).toBe('playing')
    expect(result.current.game.sanHistory).toEqual(['e4', 'e5'])
    expect(result.current.playerColor).toBe('w')
    expect(result.current.level.id).toBe(LEVEL)
    expect(result.current.clock).toMatchObject({ whiteMs, blackMs, active: 'w' })

    playerPlays(result, 'Nf3')
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
  })

  it.each([
    ['closed', () => window.dispatchEvent(new Event('pagehide'))],
    ['hidden', () => document.dispatchEvent(new Event('visibilitychange'))],
  ])('counts the time spent on the move when the page is %s', async (_name, leave) => {
    const { result } = await leaveMidGame()
    expect(kept()!.whiteMs).toBeGreaterThan(result.current.clock.whiteMs)
    act(leave)
    expect(kept()!.whiteMs).toBe(result.current.clock.whiteMs)
  })

  it('has the engine answer in a game left at its turn, on its own clock', async () => {
    scriptLine(['e4', 'e5'])
    const first = renderHook(() => useBattleGame())
    startGame(first.result, { timeControlId: 'blitz' })
    playerPlays(first.result, 'e4')
    first.unmount()

    const { result } = renderHook(() => useBattleGame())
    act(() => result.current.continueGame(kept()!))
    expect(result.current.clock.active).toBe('b')
    await letEngineThink()
    expect(result.current.game.sanHistory).toEqual(['e4', 'e5'])
    expect(result.current.clock.active).toBe('w')
  })

  it('keeps the colour that was drawn, not the draw', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9)
    scriptLine(['e4'])
    const { result } = renderHook(() => useBattleGame())
    startGame(result, { colorChoice: 'random' })
    vi.mocked(Math.random).mockRestore()
    await letEngineThink()
    expect(result.current.playerColor).toBe('b')
    expect(kept()!.config.colorChoice).toBe('black')
  })

  it('forgets the game once it has ended', async () => {
    const { result, unmount } = await leaveMidGame()
    expect(kept()).not.toBeNull()
    act(() => result.current.resign())
    expect(kept()).toBeNull()
    unmount()
    expect(kept()).toBeNull()
  })

  it('leaves alone, once over, the game another tab has begun since', async () => {
    const { result, unmount } = await leaveMidGame()
    const other = kept()!
    act(() => result.current.resign())
    useSavedBattle.keep(other)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    unmount()
    expect(kept()).toEqual(other)
  })

  it('does not refund the time since the last tick', async () => {
    const { result, unmount } = await leaveMidGame()
    const shown = result.current.clock.whiteMs
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    expect(result.current.clock.whiteMs).toBe(shown)
    unmount()
    expect(kept()!.whiteMs).toBe(shown - 50)
  })

  it('still counts that time when a sign-in in another tab has read the game back', async () => {
    const { result, unmount } = await leaveMidGame()
    await act(async () => {
      await useSavedBattle.persist.rehydrate()
    })
    const { whiteMs } = result.current.clock
    unmount()
    expect(kept()!.whiteMs).toBe(whiteMs)
  })

  it('does not bring back a game finished in another tab', async () => {
    const { unmount } = await leaveMidGame()
    useSavedBattle.keep(null)
    window.dispatchEvent(new Event('pagehide'))
    unmount()
    expect(kept()).toBeNull()
  })

  it('leaves the board to the next person, and not to a guest who signs in', async () => {
    useProgressionStore.setState({ ownerId: null })
    const { result } = await leaveMidGame()
    act(() => useProgressionStore.setState({ ownerId: 'player-1' }))
    expect(result.current.phase).toBe('playing')
    act(() => useProgressionStore.setState({ ownerId: 'player-2' }))
    expect(result.current.phase).toBe('setup')
    expect(result.current.game.sanHistory).toEqual([])
    useProgressionStore.setState({ ownerId: null })
  })

  it('does not lose the game kept to one given up before a move', async () => {
    const first = await leaveMidGame()
    first.unmount()
    const { result } = renderHook(() => useBattleGame())
    startGame(result)
    act(() => result.current.resign())
    expect(kept()!.pgn).toContain('1. e4 e5')
  })
})
