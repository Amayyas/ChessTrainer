import { Chess } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getLevel, type LevelId } from '@/engine/levels'
import { useOpponent } from '@/engine/useOpponent'
import type { Resume } from '@/features/battle/resume'
import type { BattleOutcome } from '@/features/battle/useBattleGame'
import { commentOn } from '@/features/coach/commentary'
import { useCoachAnalysis } from '@/features/coach/useCoachAnalysis'
import { useOpening } from '@/features/coach/useOpening'
import { collectMistakes } from '@/features/puzzle/collectMistakes'
import { addMistakes } from '@/features/puzzle/mistakes'
import { dayKey } from '@/features/puzzle/progress'
import { useChessGame } from '@/hooks/useChessGame'
import { useOwnerChange } from '@/hooks/useOwnerChange'
import { ownGame, useSavedCoachGame, type SavedCoachGame } from '@/store/savedGames'
import { useProgressionStore } from '@/store/useProgressionStore'
import {
  createGame,
  describeStatus,
  type Color,
  type PieceSymbol,
  type Square,
} from '@/utils/chess'
import { readSavedCoachGame } from '@/utils/readSavedGame'
import type { Hint } from '@/components/HintList'
import { COACH_MESSAGES } from '@/features/coach/messages'
import { useLocale, useMessages } from '@/i18n/locale'

/** How many hint steps there are: piece, origin square, then the move itself. */
const MAX_HINT_LEVEL = 3

/** The opponent offered first: it takes what it is given, and still errs. */
const DEFAULT_LEVEL: LevelId = 2

type CoachMode = 'game' | 'analysis'

/**
 * Everything behind the Coach screen: the game, the engine analysis, and the
 * orchestration that used to sit inline in the page — the opponent and when it
 * may answer, the coach's word on the last move, mode and free-analysis FEN,
 * progressive hints, the move-by-move replay, the battle handed over for
 * review, and recording a finished game once. The component renders from what
 * this returns and holds no logic of its own.
 */
export function useCoachPageState() {
  const locale = useLocale()
  const t = useMessages(COACH_MESSAGES)
  const location = useLocation()
  const navigate = useNavigate()
  // The game left before its end is found again on arrival, unless another is
  // handed over to be reviewed.
  const [saved] = useState(() =>
    (location.state as { pgn?: string } | null)?.pgn
      ? null
      : readSavedCoachGame(ownGame(useSavedCoachGame.getState())),
  )
  const game = useChessGame(undefined, saved?.pgn)
  const analysis = useCoachAnalysis(game, { enabled: true })

  const [orientation, setOrientation] = useState<'white' | 'black'>(
    saved?.color === 'b' ? 'black' : 'white',
  )
  const [hintLevel, setHintLevel] = useState(0)
  const [replayPly, setReplayPly] = useState<number | null>(null)
  // Best-move arrow is off by default (play your own move first) but available
  // on demand: the arrow is meant to be toggleable, not always on.
  const [showArrow, setShowArrow] = useState(false)
  // 'game' plays one side against an opponent, with the coach commenting;
  // 'analysis' moves both sides, from the start or from a pasted FEN.
  const [mode, setMode] = useState<CoachMode>('game')
  const [fenInput, setFenInput] = useState('')
  // Whether the pasted FEN was refused; said in the reader's language when shown.
  const [fenRefused, setFenRefused] = useState(false)

  const [playerColor, setPlayerColor] = useState<Color>(saved?.color ?? 'w')
  const [levelId, setLevelId] = useState<LevelId>(saved?.levelId ?? DEFAULT_LEVEL)
  // Whether the opponent may move at all: a player who takes Black still has a
  // level to choose before White's first move.
  const [started, setStarted] = useState(saved !== null)
  // The position of a poor move the player chose to play on from, and of one
  // whose better move they asked to see. The next move played clears both.
  const [acceptedFen, setAcceptedFen] = useState<string | null>(null)
  const [revealedFen, setRevealedFen] = useState<string | null>(null)

  useEffect(() => setHintLevel(0), [game.fen])

  // A game handed over from the battle mode opens straight into replay, so it
  // can be reviewed move by move with the annotations.
  const handedOver = location.state as {
    pgn?: string
    playerColor?: Color
    levelLabel?: string
    levelId?: LevelId
    outcome?: BattleOutcome
    playedAt?: string
  } | null
  const handedOverPgn = handedOver?.pgn

  /**
   * The battle under review, tied to the exact game it describes.
   *
   * Keyed by PGN on purpose. Held loose, this metadata outlived the game it came
   * from: switching to free analysis, loading a FEN or starting a fresh game
   * left it in place, and the next game to finish was recorded with the previous
   * battle's colour, level and outcome — the very thing this feature exists to
   * prevent.
   */
  const reviewed = useRef<{
    pgn: string
    color: Color
    level: string
    outcome: BattleOutcome
    playedAt: string
  } | null>(null)
  const loadedPgn = useRef<string | null>(null)
  /**
   * The side taken against the opponent in the game on the board. It outlives a
   * switch to free analysis, which keeps the game: whose mistakes they were does
   * not change with the mode they are looked at in.
   */
  const facedAs = useRef<Color | null>(null)
  useEffect(() => {
    if (!handedOverPgn) loadedPgn.current = null
    if (!handedOverPgn || loadedPgn.current === handedOverPgn) return
    loadedPgn.current = handedOverPgn
    facedAs.current = null
    reviewed.current =
      handedOver?.playerColor && handedOver.levelLabel && handedOver.outcome
        ? {
            pgn: handedOverPgn,
            color: handedOver.playerColor,
            level: handedOver.levelLabel,
            outcome: handedOver.outcome,
            playedAt: handedOver.playedAt ?? new Date().toISOString(),
          }
        : null
    if (game.loadPgn(handedOverPgn)) {
      // Free analysis, so that leaving the review does not find an opponent
      // playing on in a game it was never part of.
      setMode('analysis')
      setReplayPly(0)
    }
  }, [handedOverPgn, handedOver, game])

  const loadFen = useCallback(() => {
    const trimmed = fenInput.trim()
    // createGame('') hands back a default game rather than null, so an empty
    // box would clear the error and then game.reset('') would be swallowed —
    // the button looks like it did nothing.
    if (!trimmed || !createGame(trimmed)) {
      setFenRefused(true)
      return
    }
    setFenRefused(false)
    setReplayPly(null)
    game.reset(trimmed)
  }, [fenInput, game])

  // FEN of each position from the start (index 0) to the latest move.
  const plyFens = useMemo(() => {
    if (game.history.length === 0) return [game.fen]
    return [game.history[0]!.before, ...game.history.map((move) => move.after)]
  }, [game.history, game.fen])

  const inReplay = replayPly !== null

  const isVersus = mode === 'game'
  const lastIndex = game.history.length - 1
  const last = game.history[lastIndex]
  const isPlayerTurn = !isVersus || game.turn === playerColor
  const isAwaited = isVersus && last?.color === playerColor && !game.status.isOver
  const lastQuality = analysis.qualities[lastIndex] ?? null
  /** The player's move is in, and the coach has not judged it yet. */
  const isGrading =
    isAwaited && lastQuality === null && last !== undefined && !analysis.hasGivenUpOn(last)
  /**
   * The coach stops the game on a mistake or a blunder, and the opponent waits
   * for the player to take it back or play on. Worked out rather than stored,
   * so no path can leave the game held with nothing to decide.
   */
  const isHolding =
    isAwaited &&
    (lastQuality === 'mistake' || lastQuality === 'blunder') &&
    acceptedFen !== game.fen

  const opponent = useOpponent(game, {
    // After the coach's own engine: the second worker then finds the wasm in
    // the cache rather than downloading it alongside the first.
    enabled: isVersus && analysis.isReady,
    level: getLevel(levelId),
    color: playerColor === 'w' ? 'b' : 'w',
    active: isVersus && started && !inReplay && !isGrading && !isHolding,
  })
  const resetOpponent = opponent.reset

  const canPlay = !inReplay && !game.status.isOver && isPlayerTurn
  const play = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol) => {
      if (!canPlay) return false
      if (game.move(from, to, promotion) === null) return false
      setStarted(true)
      setAcceptedFen(null)
      setRevealedFen(null)
      return true
    },
    [canPlay, game],
  )
  const viewFen = inReplay ? (plyFens[replayPly] ?? game.fen) : game.fen
  const insight = inReplay
    ? analysis.analysisAt(viewFen)
    : { eval: analysis.currentEval, bestMove: analysis.bestMove }

  // The opening as of the position on the board: in replay, the moves up to it.
  const viewMoves = useMemo(
    () => (inReplay ? game.history.slice(0, replayPly) : game.history),
    [game.history, inReplay, replayPly],
  )
  const opening = useOpening(viewMoves)

  // The move the coach speaks of: in review the one that led to the board, in a
  // game the player's last, whether or not the opponent has answered it.
  const spokenIndex = inReplay
    ? replayPly - 1
    : isVersus
      ? last?.color === playerColor
        ? lastIndex
        : lastIndex - 1
      : lastIndex
  const { qualities, analysisAt, hasGivenUpOn } = analysis
  const comment = useMemo(() => {
    const move = game.history[spokenIndex]
    const quality = qualities[spokenIndex]
    if (!move || !quality) return null
    // The engine's own move is graded the moment it is played, before the
    // position it leads to is read: waiting for that says the comment once.
    const isRead = analysisAt(move.after).eval !== null || move.san.includes('#')
    if (!isRead && !hasGivenUpOn(move)) return null
    return commentOn(move, quality, analysisAt, game.history[spokenIndex - 1])
  }, [game.history, spokenIndex, qualities, analysisAt, hasGivenUpOn])
  const spokenMove = game.history[spokenIndex]
  const cannotJudge = comment === null && spokenMove !== undefined && hasGivenUpOn(spokenMove)

  /**
   * In review, the move on the board when the coach graded it a mistake or a
   * blunder: the position before it, to take up against the engine and look
   * for better. The level comes along when the game came from the battle mode
   * and is still that game.
   */
  const resumeFromMistake = useMemo((): Resume | null => {
    if (!inReplay || replayPly === 0) return null
    const quality = analysis.qualities[replayPly - 1]
    if (quality !== 'mistake' && quality !== 'blunder') return null
    const move = game.history[replayPly - 1]!
    const levelId = handedOverPgn === game.pgn ? handedOver?.levelId : undefined
    return {
      fen: move.before,
      color: move.color,
      san: move.san,
      ...(levelId === undefined ? {} : { levelId }),
    }
  }, [inReplay, replayPly, analysis.qualities, game.history, game.pgn, handedOverPgn, handedOver])

  const viewLastMove =
    inReplay && replayPly > 0
      ? { from: game.history[replayPly - 1]!.from, to: game.history[replayPly - 1]!.to }
      : inReplay
        ? null
        : game.lastMove

  // A finished, analysed game counts towards progression, once per game.
  const recordCoachAnalysis = useProgressionStore((state) => state.recordCoachAnalysis)
  const setPuzzleProgress = useProgressionStore((state) => state.setPuzzleProgress)
  const recordedGame = useRef<string | null>(null)
  useEffect(() => {
    if (game.sanHistory.length === 0) {
      recordedGame.current = null
      facedAs.current = null
      return
    }
    if (isVersus) facedAs.current = playerColor

    // This game is a battle under review only while it still is that game.
    const review = reviewed.current?.pgn === game.pgn ? reviewed.current : null

    // A battle can end without the board ending: resignation and timeout both
    // hand over a position with legal moves left. Requiring a terminal position
    // meant those games — which carry a perfectly good result — were never
    // recorded at all.
    if (!game.status.isOver && review === null) return

    // Wait for the whole game. Stockfish works through it position by position,
    // and the summary read too early is built from the few moves done so far —
    // which is how a game once recorded 100%, off a single mate.
    if (!analysis.summary.isComplete) return
    if (recordedGame.current === game.pgn) return

    recordedGame.current = game.pgn
    const battleAccuracy =
      review === null
        ? null
        : review.color === 'w'
          ? analysis.summary.accuracyWhite
          : analysis.summary.accuracyBlack
    recordCoachAnalysis({
      battleAccuracy,
      battle: review
        ? { level: review.level, outcome: review.outcome, playedAt: review.playedAt }
        : undefined,
    })

    // Its mistakes become puzzles: the side played in a battle under review or
    // against the opponent here, both in free analysis, where both are the
    // player's.
    const fresh = collectMistakes(
      game.history,
      analysis.qualities,
      analysis.analysisAt,
      new Set<Color>(review ? [review.color] : facedAs.current ? [facedAs.current] : ['w', 'b']),
      new Date(),
      dayKey(),
    )
    if (fresh.length > 0) {
      setPuzzleProgress((progress) => ({
        ...progress,
        mistakes: addMistakes(progress.mistakes, fresh),
      }))
    }
  }, [
    game.status.isOver,
    game.sanHistory.length,
    game.pgn,
    game.history,
    analysis.summary,
    analysis.qualities,
    analysis.analysisAt,
    recordCoachAnalysis,
    setPuzzleProgress,
    isVersus,
    playerColor,
  ])

  const isCheckToAnswer = game.status.isCheck && isPlayerTurn && !game.status.isOver
  const saysWhoseMove = isVersus && !inReplay && !game.status.isOver && !isCheckToAnswer
  const statusLabel = !saysWhoseMove
    ? describeStatus(game.status, game.turn, locale)
    : isPlayerTurn
      ? t.turn.yours
      : isHolding
        ? t.turn.decide
        : isGrading
          ? t.turn.grading
          : started
            ? t.turn.opponent
            : t.turn.start
  const statusTone: 'ink' | 'alert' | 'muted' = game.status.isOver
    ? 'ink'
    : isCheckToAnswer
      ? 'alert'
      : 'muted'

  // At the player's turn only: the engine's move for the side to move is the
  // opponent's otherwise, which is no advice.
  const showBestArrow = showArrow && insight.bestMove !== null && (inReplay || canPlay)
  const arrows = showBestArrow
    ? ([[insight.bestMove!.from, insight.bestMove!.to]] as [Square, Square][])
    : undefined

  const hint = useMemo(() => {
    if (!analysis.bestMove) return null
    const probe = new Chess(game.fen)
    const piece = probe.get(analysis.bestMove.from)
    let san: string | null = null
    try {
      san = probe.move({
        from: analysis.bestMove.from,
        to: analysis.bestMove.to,
        promotion: 'q',
      }).san
    } catch {
      san = null
    }
    return { piece: piece?.type ?? null, from: analysis.bestMove.from, san }
  }, [analysis.bestMove, game.fen])

  const said = t.hint
  const hintPiece = hint?.piece ? said.pieces[hint.piece] : said.somePiece
  const hintMessages: Hint[] = hint
    ? [
        said.lookFor(hintPiece),
        said.moveFrom(hintPiece, hint.from),
        hint.san ? { lead: said.best, san: hint.san } : said.analysing,
      ]
    : []

  // The game against the opponent is kept on the device until it ends. Free
  // analysis is not one, and leaves the game kept as it was.
  const written = useRef<SavedCoachGame | null>(null)
  useEffect(() => {
    if (!isVersus || !started) return
    const isLeft = game.sanHistory.length > 0 && !game.status.isOver
    written.current = isLeft ? { levelId, color: playerColor, pgn: game.pgn } : null
    useSavedCoachGame.keep(written.current)
  }, [
    isVersus,
    started,
    game.sanHistory.length,
    game.status.isOver,
    game.pgn,
    levelId,
    playerColor,
  ])

  const lastPly = plyFens.length - 1

  const flipBoard = useCallback(
    () => setOrientation((current) => (current === 'white' ? 'black' : 'white')),
    [],
  )
  const toggleArrow = useCallback(() => setShowArrow((shown) => !shown), [])
  const revealHint = useCallback(
    () => setHintLevel((level) => Math.min(MAX_HINT_LEVEL, level + 1)),
    [],
  )
  const clearBoard = useCallback(() => {
    game.reset()
    resetOpponent()
    setStarted(false)
  }, [game, resetOpponent])
  const newGame = useCallback(() => {
    clearBoard()
    if (isVersus) useSavedCoachGame.keep(null)
  }, [clearBoard, isVersus])
  // The page can be open on the last player's game before their session is found
  // expired. The next person starts from a board of their own.
  useOwnerChange(() => {
    if (isVersus) clearBoard()
    // Kept in the very commit the owner changed in, it bears the wrong name.
    if (useSavedCoachGame.getState().game === written.current) useSavedCoachGame.keep(null)
  })
  const selectMode = useCallback(
    (next: CoachMode) => {
      if (next === mode) return
      setReplayPly(null)
      setFenRefused(false)
      if (next === 'game') {
        // Back to the game left for the analysis, or for a review.
        const left = readSavedCoachGame(ownGame(useSavedCoachGame.getState()))
        clearBoard()
        if (left && game.loadPgn(left.pgn)) {
          setLevelId(left.levelId)
          setPlayerColor(left.color)
          setStarted(true)
        }
        // The review is left: out of the history entry too, or a reload would
        // open it again in place of the game played since.
        if (handedOverPgn) navigate(location.pathname, { replace: true, state: null })
        setOrientation((left?.color ?? playerColor) === 'w' ? 'white' : 'black')
      } else setFenInput(game.fen)
      setMode(next)
    },
    [mode, game, clearBoard, playerColor, handedOverPgn, navigate, location.pathname],
  )
  const chooseColor = useCallback((color: Color) => {
    setPlayerColor(color)
    setOrientation(color === 'w' ? 'white' : 'black')
  }, [])
  const startGame = useCallback(() => setStarted(true), [])

  const canTakeBack = isVersus
    ? game.history.some((move) => move.color === playerColor)
    : game.history.length > 0
  /** Back to the player's last turn: over the opponent's answer too, if it came. */
  const takeBack = useCallback(() => {
    if (!canTakeBack) return
    if (isVersus && last?.color !== playerColor) game.undo()
    game.undo()
  }, [canTakeBack, isVersus, last, playerColor, game])
  const playOn = useCallback(() => setAcceptedFen(game.fen), [game.fen])
  const revealBest = useCallback(() => setRevealedFen(game.fen), [game.fen])

  /** The opponent is loaded after the coach's engine, so one of them is down, not both. */
  const retryEngines = () => (analysis.hasFailed ? analysis.retry() : opponent.retry())
  const enterReplay = useCallback(() => setReplayPly(lastPly), [lastPly])
  const exitReplay = useCallback(() => setReplayPly(null), [])
  const goToStart = useCallback(() => setReplayPly(0), [])
  const goToEnd = useCallback(() => setReplayPly(lastPly), [lastPly])
  const stepBack = useCallback(() => setReplayPly((ply) => Math.max(0, (ply ?? 0) - 1)), [])
  const stepForward = useCallback(
    () => setReplayPly((ply) => Math.min(lastPly, (ply ?? 0) + 1)),
    [lastPly],
  )

  return {
    game,
    analysis,

    hasFailed: analysis.hasFailed || (isVersus && opponent.isStalled),
    retryEngines,

    playerColor,
    chooseColor,
    levelId,
    setLevelId,
    /** The opponent and the colour are still to be chosen. */
    isSettingUp: isVersus && !inReplay && !started && game.history.length === 0,
    startGame,

    canPlay,
    play,
    canTakeBack,
    takeBack,

    comment,
    /** The engine refused the move's positions for good: no comment will come. */
    cannotJudge,
    isHolding,
    playOn,
    /** The better move is shown at once, except where finding it is the exercise. */
    isBestShown: inReplay || !isHolding || revealedFen === game.fen,
    revealBest,

    orientation,
    flipBoard,

    mode,
    selectMode,
    fenInput,
    setFenInput,
    fenError: fenRefused ? t.invalidFen : null,
    loadFen,

    showArrow,
    toggleArrow,

    hintLevel,
    hintMessages,
    canAskHint: canPlay,
    canRevealHint: analysis.isReady && hintLevel < MAX_HINT_LEVEL,
    revealHint,
    maxHintLevel: MAX_HINT_LEVEL,

    newGame,

    inReplay,
    replayPly: replayPly ?? 0,
    lastPly,
    enterReplay,
    exitReplay,
    goToStart,
    goToEnd,
    stepBack,
    stepForward,

    viewFen,
    viewLastMove,
    viewMoves,
    opening,
    resumeFromMistake,
    insight,
    arrows,
    statusLabel,
    statusTone,
  }
}
