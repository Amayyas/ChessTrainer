import { Chess, type Move } from 'chess.js'
import { isFault, meritOf, themeOf, type Merit, type Theme } from '@/features/coach/strategy'
import type { PositionInsight } from '@/features/coach/useCoachAnalysis'
import { parseUciMove } from '@/engine/uci'
import type { Color, PieceSymbol, Square } from '@/utils/chess'
import type { MoveQuality } from '@/utils/evaluation'
import { piecesOf } from '@/utils/fen'

/** Pieces changing hands, by type: `{ n: 1, p: 2 }`. */
export type PieceCount = Partial<Record<PieceSymbol, number>>

/** Why a move earned its grade, as a code the page puts into words. */
export type Reason =
  | { kind: 'mates' }
  /** The other side mates in this many moves. */
  | { kind: 'allowsMate'; moves: number }
  /** It was going to anyway, but not this soon. */
  | { kind: 'hastensMate'; moves: number }
  | { kind: 'missesMate'; moves: number }
  /** Still mates, later than it could have. */
  | { kind: 'slowsMate'; moves: number }
  | { kind: 'loses'; lost: PieceCount; won: PieceCount }
  | { kind: 'missesGain'; won: PieceCount; lost: PieceCount }
  | { kind: 'wins'; won: PieceCount; lost: PieceCount }
  | { kind: 'recaptures' }
  | { kind: 'missesRecapture' }
  | { kind: 'promotes' }
  /** The other side gets a pawn through to promote. */
  | { kind: 'allowsPromotion' }
  | { kind: 'missesPromotion' }
  /** What the engine's own move did well, and this one did not. */
  | { kind: 'instead'; merit: Merit }
  /** An advantage let go, or handed to the other side. */
  | { kind: 'losesEdge' }
  | { kind: 'givesEdge' }
  | Theme

export interface BetterMove {
  /** In English SAN, as chess.js writes it. */
  san: string
  piece: PieceSymbol
  from: Square
  to: Square
}

/** What the coach has to say about a move, as codes: a page says it in words. */
export interface Comment {
  san: string
  /** The position the move was played in, which numbers it. */
  before: string
  quality: MoveQuality
  /** Null when nothing concrete explains the grade. */
  reason: Reason | null
  /** The answer to fear, in English SAN, when it is what makes the move bad. */
  reply: string | null
  /** The engine's move, for a move at fault. */
  best: BetterMove | null
}

/**
 * How far down the engine's line material is counted. Long enough for an
 * exchange or a fork to play out, short enough that what falls is still the
 * move's doing.
 */
const LINE_PLIES = 8

const PIECE_POINTS: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const PIECE_TYPES: readonly PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']

interface Exchange {
  won: PieceCount
  lost: PieceCount
  /** Points won less points lost. */
  net: number
  /**
   * Who promoted along the way, if anyone. A new queen shows in the count as a
   * queen won, or lost by a side that never had one, so it is said as itself.
   */
  promoted: Color | null
}

function play(board: Chess, uci: string): Move | null {
  const parsed = parseUciMove(uci)
  if (!parsed) return null
  try {
    return board.move(parsed)
  } catch {
    return null
  }
}

/** What `color` won and lost between two positions; like for like cancels out. */
function exchangeBetween(from: string, to: string, color: Color, promoted: Color | null): Exchange {
  const count = (fen: string) => {
    const balance: Record<PieceSymbol, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }
    for (const piece of piecesOf(fen).values()) {
      balance[piece.type] += piece.color === color ? 1 : -1
    }
    return balance
  }
  const before = count(from)
  const after = count(to)
  const exchange: Exchange = { won: {}, lost: {}, net: 0, promoted }
  for (const type of PIECE_TYPES) {
    const change = after[type] - before[type]
    if (change > 0) exchange.won[type] = change
    if (change < 0) exchange.lost[type] = -change
    exchange.net += change * PIECE_POINTS[type]
  }
  return exchange
}

/**
 * The material `move` ends up winning or losing its side, once the engine's
 * `line` after it has settled, counted from the position `from`. Null when it
 * never does within LINE_PLIES, or when there is no line: a count taken
 * mid-exchange would name a piece about to be won back.
 */
function settledExchange(move: Move, line: readonly string[], from = move.before): Exchange | null {
  const board = new Chess(move.after)
  let promoted: Color | null = move.promotion ? move.color : null
  type Rest = { fen: string; promoted: Color | null } | null
  let settled: Rest = null
  let atRest: Rest = null
  // Two moves past the horizon, where nothing settles any more: a check on the
  // last one is parried first, and the capture it put off comes after.
  for (const [ply, uci] of line.slice(0, LINE_PLIES + 3).entries()) {
    const reached = board.fen()
    const inCheck = board.isCheck()
    const next = play(board, uci)
    if (!next) break
    // Settled when the engine, free to take something, does something else. A
    // check only puts a capture off, so it counts until one follows.
    if (next.captured || next.promotion) settled = atRest
    else if (!inCheck && ply <= LINE_PLIES) {
      settled = { fen: reached, promoted }
      if (!next.san.includes('+')) atRest = settled
    }
    if (next.promotion) promoted = next.color
  }
  return settled && exchangeBetween(from, settled.fen, move.color, settled.promoted)
}

/** From how many centipawns a side is said to have the advantage. */
const EDGE_CP = 150
/** How far the score must move for the advantage to have changed hands. */
const SWING_CP = 100

/** Whether the advantage changed hands between the best move and the one played. */
function swingOf(best: PositionInsight, played: PositionInsight, color: Color): Reason | null {
  if (!best.eval || !played.eval) return null
  const sign = color === 'w' ? 1 : -1
  const could = best.eval.cp * sign
  const did = played.eval.cp * sign
  if (could - did < SWING_CP) return null
  if (could > -EDGE_CP && did <= -EDGE_CP) return { kind: 'givesEdge' }
  if (could >= EDGE_CP && did < EDGE_CP) return { kind: 'losesEdge' }
  return null
}

function mateFor(insight: PositionInsight, color: Color): number | null {
  const mate = insight.eval?.mate ?? null
  if (mate === null) return null
  return color === 'w' ? mate : -mate
}

/**
 * What to say about `move`, graded `quality`: the most concrete reason the
 * engine's lines support, then a strategic theme, then nothing. Nothing is
 * preferred to a guess — the page then says only what the grade says.
 */
export function commentOn(
  move: Move,
  quality: MoveQuality,
  analysisAt: (fen: string) => PositionInsight,
  previous?: Move,
): Comment {
  const comment: Comment = {
    san: move.san,
    before: move.before,
    quality,
    reason: null,
    reply: null,
    best: null,
  }
  if (move.san.includes('#')) return { ...comment, reason: { kind: 'mates' } }

  const before = analysisAt(move.before)
  const after = analysisAt(move.after)
  const best = before.bestMoveUci ? play(new Chess(move.before), before.bestMoveUci) : null
  const played = settledExchange(move, after.pv)
  // Taking back is counted with what was just taken: it completes a trade, and
  // wins only what the other side gave up over it.
  const tradeStart = (taking: Move) =>
    taking.captured && previous?.captured && previous.to === taking.to ? previous.before : null

  if (!isFault(quality)) {
    if (move.promotion) return { ...comment, reason: { kind: 'promotes' } }
    const start = tradeStart(move)
    const trade = start ? settledExchange(move, after.pv, start) : played
    if (move.captured && trade && trade.promoted === null && trade.net >= 1) {
      return { ...comment, reason: { kind: 'wins', won: trade.won, lost: trade.lost } }
    }
    if (start) return { ...comment, reason: { kind: 'recaptures' } }
    return { ...comment, reason: themeOf(move, best, quality) }
  }

  if (best) comment.best = betterMove(best)
  const reply = after.bestMoveUci
    ? (play(new Chess(move.after), after.bestMoveUci)?.san ?? null)
    : null

  const mateBefore = mateFor(before, move.color)
  const mateAfter = mateFor(after, move.color)
  if (mateAfter !== null && mateAfter < 0) {
    const mateAnyway = best ? mateFor(analysisAt(best.after), move.color) : null
    const kind = mateAnyway !== null && mateAnyway < 0 ? 'hastensMate' : 'allowsMate'
    return { ...comment, reason: { kind, moves: -mateAfter }, reply }
  }
  if (mateBefore !== null && mateBefore > 0) {
    const kind = mateAfter !== null && mateAfter > 0 ? 'slowsMate' : 'missesMate'
    return { ...comment, reason: { kind, moves: mateBefore } }
  }

  const bestLine = best ? analysisAt(best.after).pv : []
  const instead = best ? settledExchange(best, bestLine) : null
  if (played && instead && played.promoted !== instead.promoted) {
    if (played.promoted !== null && played.promoted !== move.color) {
      return { ...comment, reason: { kind: 'allowsPromotion' }, reply }
    }
    if (instead.promoted === move.color) {
      return { ...comment, reason: { kind: 'missesPromotion' } }
    }
  }
  const nobodyPromotes = played?.promoted === null && instead?.promoted === null
  if (played && instead && nobodyPromotes) {
    // At least half of what is said to fall must be this move's doing: a queen
    // lost whatever is played is no news, and saying it here would mislead.
    const cost = instead.net - played.net
    if (played.net <= -1 && cost * 2 >= -played.net) {
      return { ...comment, reason: { kind: 'loses', lost: played.lost, won: played.won }, reply }
    }
    if (best && instead.net >= 1 && cost * 2 >= instead.net) {
      const start = tradeStart(best)
      const trade = start ? settledExchange(best, bestLine, start) : instead
      if (!trade || trade.net < 1) return { ...comment, reason: { kind: 'missesRecapture' } }
      return { ...comment, reason: { kind: 'missesGain', won: trade.won, lost: trade.lost } }
    }
  }

  const theme = themeOf(move, best, quality)
  if (theme) return { ...comment, reason: theme }
  const merit = best && meritOf(best)
  if (merit && merit.kind !== meritOf(move)?.kind) {
    return { ...comment, reason: { kind: 'instead', merit } }
  }
  return { ...comment, reason: best && swingOf(analysisAt(best.after), after, move.color), reply }
}

function betterMove({ san, piece, from, to }: Move): BetterMove {
  return { san, piece, from, to }
}
