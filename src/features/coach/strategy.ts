import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import type { MoveQuality } from '@/utils/evaluation'

/*
 * The strategic themes the coach can name.
 *
 * Stockfish says how much a move gives away and never why: its network has no
 * term called "king safety" to read back. So the themes are a teacher's rules,
 * written here, and the engine only decides which side of the line a move
 * falls on. They state what the move did, not that it is the whole reason.
 *
 * A rule that sounds right can still teach nothing, so each flaw was measured
 * (scripts/measure-coach-themes.mjs, some 250 games in all between the weakened
 * levels, 23 December 2026): how often it shows on poor moves against sound
 * ones the engine would not have played. Castling thrown away stands out, 1.5%
 * against 0.6%. Five others did not and were dropped: a pawn pushed from in
 * front of the castled king, a knight or bishop moved again in the opening, a
 * queen out early, doubled pawns, an isolated pawn. One such move costs too
 * little for the engine to mind. What the better move was for says more, and
 * that is what the merits below are used for on a poor move.
 *
 * No runtime `@/` import, so scripts/measure-coach-themes.mjs runs this very
 * file under Node's type stripping and measures the rules that ship.
 */

/** What a poor move did that the engine's own move would not have done. */
export type Flaw = { kind: 'losesCastling' }

/** What a sound move did well. */
export type Merit =
  | { kind: 'castles' }
  | { kind: 'develops'; piece: PieceSymbol }
  | { kind: 'centre' }
  | { kind: 'passedPawn'; square: Square }
  | { kind: 'openFile'; file: string }

export type Theme = Flaw | Merit

/** The move number up to which pieces still at home are worth a word. */
const OPENING_MOVES = 10

const FILES = 'abcdefgh'
const CENTRE: readonly string[] = ['d4', 'e4', 'd5', 'e5']
const MINOR_HOMES: Record<Color, readonly [Square, PieceSymbol][]> = {
  w: [
    ['b1', 'n'],
    ['g1', 'n'],
    ['c1', 'b'],
    ['f1', 'b'],
  ],
  b: [
    ['b8', 'n'],
    ['g8', 'n'],
    ['c8', 'b'],
    ['f8', 'b'],
  ],
}

const moveNumber = (fen: string) => Number(fen.split(' ')[5] ?? 1)
const isCastling = (move: Move) => move.flags.includes('k') || move.flags.includes('q')

function squaresOf(board: Chess, type: PieceSymbol, color: Color): Square[] {
  return board.findPiece({ type, color })
}

function leavesHome(move: Move): boolean {
  return MINOR_HOMES[move.color].some(
    ([square, type]) => square === move.from && type === move.piece,
  )
}

function canCastle(fen: string, color: Color): boolean {
  const rights = fen.split(' ')[2] ?? '-'
  return color === 'w' ? /[KQ]/.test(rights) : /[kq]/.test(rights)
}

/** The files next to `file`, itself left out. */
function neighbours(file: string): string[] {
  const index = FILES.indexOf(file)
  return [FILES[index - 1], FILES[index + 1]].filter((f): f is string => f !== undefined)
}

function passedPawns(board: Chess, color: Color): Square[] {
  const theirs = squaresOf(board, 'p', color === 'w' ? 'b' : 'w')
  return squaresOf(board, 'p', color).filter((square) => {
    const file = square[0]!
    const lanes = [file, ...neighbours(file)]
    return theirs.every((other) => {
      const isAhead = color === 'w' ? other[1]! > square[1]! : other[1]! < square[1]!
      return !lanes.includes(other[0]!) || !isAhead
    })
  })
}

/** Every flaw `move` shows, on its own; `themeOf` drops those the best move shares. */
export function flawsOf(move: Move): Flaw[] {
  const throwsAway =
    canCastle(move.before, move.color) && !canCastle(move.after, move.color) && !isCastling(move)
  return throwsAway ? [{ kind: 'losesCastling' }] : []
}

/** What `move` does well, on its own, or null when no rule applies. */
export function meritOf(move: Move): Merit | null {
  const { color } = move
  if (isCastling(move)) return { kind: 'castles' }
  const inOpening = moveNumber(move.before) <= OPENING_MOVES
  if (inOpening && leavesHome(move)) return { kind: 'develops', piece: move.piece }
  if (inOpening && move.piece === 'p' && !move.captured && CENTRE.includes(move.to)) {
    return { kind: 'centre' }
  }

  const before = new Chess(move.before)
  const after = new Chess(move.after)
  if (move.piece === 'p' && !move.promotion) {
    const known = passedPawns(before, color)
    const passed = passedPawns(after, color).find((square) => square === move.to)
    if (passed && !known.includes(move.from)) return { kind: 'passedPawn', square: passed }
  }
  if (move.piece === 'r' && move.from[0] !== move.to[0]) {
    const isOpen = (file: string) =>
      [...squaresOf(after, 'p', 'w'), ...squaresOf(after, 'p', 'b')].every(
        (square) => square[0] !== file,
      )
    if (isOpen(move.to[0]!) && !isOpen(move.from[0]!)) {
      return { kind: 'openFile', file: move.to[0]! }
    }
  }
  return null
}

/** Whether a grade finds fault: the ones the score prints with a question mark. */
export function isFault(quality: MoveQuality): boolean {
  return quality === 'inaccuracy' || quality === 'mistake' || quality === 'blunder'
}

/**
 * The theme worth a word about `move`, or null when no rule applies. A flaw is
 * named only when the engine's own move avoided it: one that both moves share
 * is the position's doing, not the player's.
 */
export function themeOf(move: Move, best: Move | null, quality: MoveQuality): Theme | null {
  if (!isFault(quality)) return meritOf(move)
  if (!best) return null
  const shared = new Set(flawsOf(best).map((flaw) => flaw.kind))
  return flawsOf(move).find((flaw) => !shared.has(flaw.kind)) ?? null
}
