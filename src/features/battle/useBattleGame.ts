import { useCallback, useEffect, useState } from 'react'
import { getLevel, type EngineLevel, type LevelId } from '@/engine/levels'
import { useOpponent } from '@/engine/useOpponent'
import { useChessGame, type UseChessGame } from '@/hooks/useChessGame'
import {
  getTimeControl,
  useChessClock,
  type TimeControlId,
  type UseChessClock,
} from '@/hooks/useChessClock'
import { canCheckmate, createGame, type Color, type PieceSymbol, type Square } from '@/utils/chess'

export type BattlePhase = 'setup' | 'playing' | 'over'
export type ColorChoice = 'white' | 'black' | 'random'
export type BattleOutcome = 'win' | 'loss' | 'draw'

export interface BattleConfig {
  levelId: LevelId
  colorChoice: ColorChoice
  timeControlId: TimeControlId
  /**
   * The position to play from, when it is not the opening one — a game taken
   * up from the coach just before a mistake. Its side to move may be Black.
   */
  startFen?: string
  /**
   * A blindfold game: the board is not drawn, and the player follows the
   * position in their head. The engine plays the same; only the page differs.
   */
  blindfold?: boolean
}

/** How a game ended, which the page says in the reader's language. */
export type BattleEnding =
  | 'checkmate-win'
  | 'checkmate-loss'
  | 'stalemate'
  | 'draw'
  | 'time-draw'
  | 'time-loss'
  | 'time-win'
  | 'resigned'

export interface BattleResult {
  outcome: BattleOutcome
  ending: BattleEnding
}

export interface UseBattleGame {
  phase: BattlePhase
  game: UseChessGame
  clock: UseChessClock
  level: EngineLevel
  playerColor: Color
  /** True while the engine is deciding on its move. */
  isThinking: boolean
  isEngineReady: boolean
  /** True when the engine could not be loaded; {@link UseBattleGame.retryEngine} tries again. */
  isEngineFailed: boolean
  retryEngine: () => void
  /**
   * True once the engine has failed to produce a move often enough that it is
   * not going to. The game cannot go on, and saying so beats a board that will
   * never move again.
   */
  isEngineStalled: boolean
  result: BattleResult | null
  start: (config: BattleConfig) => void
  /** Plays a move for the human side; ignored when it is not their turn. */
  playerMove: (from: Square, to: Square, promotion?: PieceSymbol) => boolean
  resign: () => void
  backToSetup: () => void
}

function resolveColor(choice: ColorChoice): Color {
  if (choice === 'white') return 'w'
  if (choice === 'black') return 'b'
  return Math.random() < 0.5 ? 'w' : 'b'
}

const DEFAULT_CONFIG: BattleConfig = {
  levelId: 3,
  colorChoice: 'white',
  timeControlId: 'unlimited',
}

/**
 * Drives a game against Stockfish: calibrated level, chosen
 * colour, optional clock, engine replies after a simulated think time, and
 * automatic detection of mate, stalemate, draw, timeout and resignation.
 */
export function useBattleGame(): UseBattleGame {
  const [config, setConfig] = useState<BattleConfig>(DEFAULT_CONFIG)
  const [phase, setPhase] = useState<BattlePhase>('setup')
  const [playerColor, setPlayerColor] = useState<Color>('w')
  const [result, setResult] = useState<BattleResult | null>(null)
  /**
   * How many games have been dealt. Nothing reads the number; it exists so that
   * dealing a game is visible to the effects even when every other value they
   * watch happens to be identical — a second game started from the setup screen
   * without a move played in the first one would otherwise leave the clock
   * reset and never restarted.
   */
  const [deal, setDeal] = useState(0)

  const level = getLevel(config.levelId)
  const timeControl = getTimeControl(config.timeControlId)

  const game = useChessGame()
  const clock = useChessClock(timeControl)

  // Depend on the clock's stable callbacks, never on the clock object: it is
  // rebuilt on every tick, which would restart the effects ten times a second.
  const {
    press: clockPress,
    start: clockStart,
    stop: clockStop,
    reset: clockReset,
    expired: clockExpired,
    flagged,
  } = clock

  const engineColor: Color = playerColor === 'w' ? 'b' : 'w'
  // As for the player: an answer that lands after the flag is not played. The
  // press raises the flag.
  const beforeMove = useCallback(() => {
    if (!clockExpired(engineColor)) return true
    clockPress(engineColor)
    return false
  }, [clockExpired, clockPress, engineColor])
  const afterMove = useCallback(() => clockPress(engineColor), [clockPress, engineColor])
  const opponent = useOpponent(game, {
    enabled: true,
    level,
    color: engineColor,
    active: phase === 'playing',
    beforeMove,
    afterMove,
  })
  const { isStalled: isEngineStalled, reset: resetOpponent } = opponent

  /**
   * Deals a new game. Clears everything the last one left behind — including
   * the clock and the position the engine was searching, which used to be the
   * business of backToSetup alone. That was safe only while the setup screen
   * was the one way back here: a "Rejouer" on the end-of-game card would call
   * this directly and inherit a spent clock and a mute engine.
   */
  const start = useCallback(
    (next: BattleConfig) => {
      setConfig(next)
      setPlayerColor(resolveColor(next.colorChoice))
      setResult(null)
      resetOpponent()
      clockReset()
      game.reset(next.startFen)
      setDeal((count) => count + 1)
      setPhase('playing')
    },
    [game, clockReset, resetOpponent],
  )

  // The clock starts on the side to move: White from the opening position,
  // either side from a position taken up mid-game.
  useEffect(() => {
    if (phase === 'playing' && game.sanHistory.length === 0) clockStart(game.turn)
  }, [phase, deal, game.sanHistory.length, game.turn, clockStart])

  // An engine that stopped answering has not lost on time, and the player has
  // not won: stop the clock rather than let it decide a game nobody played.
  useEffect(() => {
    if (isEngineStalled) clockStop()
  }, [isEngineStalled, clockStop])

  const playerMove = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol) => {
      if (phase !== 'playing' || game.turn !== playerColor || game.status.isOver) return false
      // A move made after the flag fell does not count: the game ended on time,
      // in the position the flag fell in. The press raises the flag.
      if (clockExpired(playerColor)) {
        clockPress(playerColor)
        return false
      }
      const applied = game.move(from, to, promotion)
      if (!applied) return false
      clockPress(playerColor)
      return true
    },
    [phase, game, playerColor, clockPress, clockExpired],
  )

  // End-of-game detection: mate, stalemate, draw, then timeout.
  useEffect(() => {
    if (phase !== 'playing') return

    if (game.status.isOver) {
      clockStop()
      setPhase('over')
      const { reason, winner } = game.status
      if (reason === 'checkmate') {
        const playerWon = winner === playerColor
        setResult(
          playerWon
            ? { outcome: 'win', ending: 'checkmate-win' }
            : { outcome: 'loss', ending: 'checkmate-loss' },
        )
      } else if (reason === 'stalemate') {
        setResult({ outcome: 'draw', ending: 'stalemate' })
      } else {
        setResult({ outcome: 'draw', ending: 'draw' })
      }
      return
    }

    if (flagged) {
      setPhase('over')
      const playerFlagged = flagged === playerColor
      // A flag loses only if the other side could still mate (FIDE 6.9).
      const chess = createGame(game.fen)
      if (chess && !canCheckmate(chess, flagged === 'w' ? 'b' : 'w')) {
        setResult({ outcome: 'draw', ending: 'time-draw' })
        return
      }
      setResult(
        playerFlagged
          ? { outcome: 'loss', ending: 'time-loss' }
          : { outcome: 'win', ending: 'time-win' },
      )
    }
  }, [phase, game.status, game.fen, flagged, clockStop, playerColor])

  const resign = useCallback(() => {
    if (phase !== 'playing') return
    clockStop()
    setPhase('over')
    setResult({ outcome: 'loss', ending: 'resigned' })
  }, [phase, clockStop])

  const backToSetup = useCallback(() => {
    clockReset()
    game.reset()
    setResult(null)
    resetOpponent()
    setPhase('setup')
  }, [clockReset, game, resetOpponent])

  return {
    phase,
    game,
    clock,
    level,
    playerColor,
    isThinking: opponent.isThinking,
    isEngineReady: opponent.isReady,
    isEngineFailed: opponent.hasFailed,
    retryEngine: opponent.retry,
    isEngineStalled,
    result,
    start,
    playerMove,
    resign,
    backToSetup,
  }
}
