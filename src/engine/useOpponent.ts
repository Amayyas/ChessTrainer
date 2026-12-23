import { useCallback, useEffect, useRef, useState } from 'react'
import { thinkingDelay, type EngineLevel } from '@/engine/levels'
import { parseUciMove } from '@/engine/uci'
import { useStockfish } from '@/engine/useStockfish'
import { pickCandidate } from '@/engine/weakening'
import type { UseChessGame } from '@/hooks/useChessGame'
import type { Color, PieceSymbol, Square } from '@/utils/chess'

/**
 * How many searches may come back without a move before the engine is given up
 * on. The failed search that starts the run counts: three is one attempt and
 * two retries.
 *
 * A failure is usually transient, so retrying is worth it; a position the engine
 * will not answer at all must not leave the player in front of a board that can
 * never move, which is what happened before the count existed.
 */
export const MAX_ENGINE_FAILURES = 3

/**
 * How long one search may take before it counts as a failure.
 *
 * The ladder caps depth at 12 (Grand Maître), where Stockfish 18 lite answers
 * in a few hundred ms on a desktop and comfortably inside a second or two on a
 * slow phone, so the budget is loose enough never to fire on a search that is
 * merely working. It is here for the wedged worker: a promise that never settles runs
 * none of the code below, so no move is played, no failure is counted, and
 * nothing gives up. With a clock the engine eventually flags; the default
 * control has no clock at all, and the board would simply stay frozen.
 */
export const SEARCH_TIMEOUT_MS = 10_000

export interface UseOpponentOptions {
  /** Only boot the engine when true. */
  enabled: boolean
  level: EngineLevel
  /** The side the engine plays. */
  color: Color
  /** Whether it may answer when its turn comes. */
  active: boolean
  /**
   * Asked just before a move lands; false drops the move, without counting a
   * failure. Must be stable, or every render restarts the search.
   */
  beforeMove?: () => boolean
  /** Told once a move has landed. Must be stable, like `beforeMove`. */
  afterMove?: () => void
}

export interface Opponent {
  isReady: boolean
  /** True when the engine could not be loaded; {@link Opponent.retry} tries again. */
  hasFailed: boolean
  /** True while the engine is deciding on its move. */
  isThinking: boolean
  /**
   * True once the engine has failed to produce a move often enough that it is
   * not going to, or could not be loaded at all.
   */
  isStalled: boolean
  /** Gives an engine that failed or stalled its chances again. */
  retry: () => void
  /** Forgets the last game's search and failures, for a new one. */
  reset: () => void
}

/**
 * The engine as an opponent: plays `color` in `game` at `level`, after a
 * human-looking pause. Shared by the battle and the coach.
 */
export function useOpponent(
  game: UseChessGame,
  { enabled, level, color, active, beforeMove, afterMove }: UseOpponentOptions,
): Opponent {
  const [isThinking, setIsThinking] = useState(false)
  /**
   * Consecutive searches that produced no move.
   *
   * State rather than a ref, deliberately, and for the reason the coach keeps
   * its own refusal counts in state: a failed search plays nothing and changes
   * nothing else, so counting it is the only thing that will run the effect
   * below again. A ref would leave the game stopped on the engine's turn.
   */
  const [engineFailures, setEngineFailures] = useState(0)
  /** The position the engine is already searching, so it is searched once. */
  const thinkingFor = useRef<string | null>(null)

  const {
    isReady,
    hasFailed,
    retry: retryEngine,
    analyze,
    configureLevel,
  } = useStockfish({ enabled, depth: level.depth })

  // Apply the level's strength settings whenever the engine or level changes.
  useEffect(() => {
    if (isReady) void configureLevel(level)
  }, [isReady, level, configureLevel])

  // An engine that failed to come back after a stuck search answers nothing
  // more; counting refusals would never get there, since none are asked for.
  const isStalled = engineFailures >= MAX_ENGINE_FAILURES || hasFailed

  // The engine answers after a human-looking pause.
  useEffect(() => {
    if (!active || game.status.isOver || !isReady) return
    if (game.turn !== color) return
    if (thinkingFor.current === game.fen) return
    if (isStalled) return

    thinkingFor.current = game.fen
    let cancelled = false
    setIsThinking(true)

    // Nothing was played, so let the position be searched again and count the
    // attempt — the count is what re-runs this effect, and what stops it once
    // the engine has had its chances.
    const failed = () => {
      thinkingFor.current = null
      setEngineFailures((count) => count + 1)
    }

    // This search's deadline. The cleanup below clears it, and the cleanup runs
    // whichever way the search ends — answered, failed or abandoned — because
    // each of those changes something the effect depends on. Nothing else needs
    // to cancel it, and a late answer is already turned away by `cancelled`.
    let abandon: ReturnType<typeof setTimeout> | undefined

    const timer = setTimeout(() => {
      abandon = setTimeout(() => {
        // Cancelled here and not left to the cleanup: the cleanup runs only once
        // React has processed the failure below, and an answer landing in that
        // window would play its move after the search was already given up on.
        cancelled = true
        setIsThinking(false)
        failed()
      }, SEARCH_TIMEOUT_MS)

      void analyze(game.fen, level.depth).then((analysis) => {
        if (cancelled) return
        setIsThinking(false)
        // A level below the engine floor plays one of its candidate lines,
        // drawn by what each costs, rather than the engine's choice.
        const uci =
          analysis && level.weakening
            ? (pickCandidate(analysis.candidates, level.weakening.temperatureCp) ??
              analysis.bestMove)
            : analysis?.bestMove
        const move = uci ? parseUciMove(uci) : null
        if (!move) return failed()
        if (beforeMove && !beforeMove()) return
        const applied = game.move(
          move.from as Square,
          move.to as Square,
          move.promotion as PieceSymbol | undefined,
        )
        // An illegal move counts as no move: the engine answered, but with
        // something this position cannot play.
        if (!applied) return failed()
        setEngineFailures(0)
        afterMove?.()
      })
    }, thinkingDelay(level))

    return () => {
      cancelled = true
      clearTimeout(timer)
      // Hygiene rather than correctness, and knowingly so: a deadline left
      // running would count one failure that the next answer resets anyway.
      // What it does buy is not leaving a timer alive after unmount.
      clearTimeout(abandon)
      setIsThinking(false)
      // A search cancelled before it answered leaves nothing behind, so let the
      // position be searched again. Otherwise the guard above turns the next run
      // away, no move is ever played, and no failure is counted either - the
      // board simply stops, which is the one hole the retry count cannot cover.
      //
      // Unconditional: cleanup runs before the next run's body, so the ref holds
      // either this run's position or the null a failure left. Comparing first
      // was a condition that could not come out false.
      thinkingFor.current = null
    }
    // engineFailures, not just the flag derived from it: every failed search
    // has to run this again, and the flag only moves on the last one.
  }, [
    active,
    game,
    color,
    isReady,
    analyze,
    level,
    beforeMove,
    afterMove,
    engineFailures,
    isStalled,
  ])

  const reset = useCallback(() => {
    setIsThinking(false)
    setEngineFailures(0)
    thinkingFor.current = null
  }, [])

  const retry = useCallback(() => {
    setEngineFailures(0)
    retryEngine()
  }, [retryEngine])

  return { isReady, hasFailed, isThinking, isStalled, retry, reset }
}
