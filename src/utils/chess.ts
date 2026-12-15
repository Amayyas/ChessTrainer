import { Chess, type Color, type Square } from 'chess.js'
import { defineMessages, type Locale } from '@/i18n/locale'

export type { Color, PieceSymbol, Square } from 'chess.js'

export type GameOverReason =
  'checkmate' | 'stalemate' | 'threefold' | 'fifty-move' | 'insufficient' | 'draw'

export interface GameStatus {
  isOver: boolean
  isCheck: boolean
  /** Side that delivered mate, or null when the game is not a checkmate. */
  winner: Color | null
  reason: GameOverReason | null
}

/** Locates the king of the given colour, e.g. to highlight it while in check. */
export function findKingSquare(chess: Chess, color: Color): Square | null {
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type === 'k' && piece.color === color) {
        return piece.square
      }
    }
  }
  return null
}

/**
 * Whether `color` could still checkmate by some legal sequence, which is what
 * decides a flag under FIDE article 6.9. chess.js's isInsufficientMaterial()
 * looks at both sides together, so it cannot answer for one.
 *
 * An approximation, as most implementations make: a lone king never mates; a
 * king and a single bishop or knight mates only with the other side's men
 * blocking its own king, so only if it has any. Rarer cases, such as bishops
 * all on one colour, count as able to mate.
 */
export function canCheckmate(chess: Chess, color: Color): boolean {
  const own: string[] = []
  let theirs = 0
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue
      if (piece.color === color) own.push(piece.type)
      else theirs += 1
    }
  }
  if (own.length === 0) return false
  if (own.length === 1 && (own[0] === 'b' || own[0] === 'n')) return theirs > 0
  return true
}

/** Derives a human-readable game status from a chess.js instance. */
export function getGameStatus(chess: Chess): GameStatus {
  const isCheck = chess.isCheck()

  if (chess.isCheckmate()) {
    // The side to move is checkmated, so the other side won.
    return { isOver: true, isCheck, winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' }
  }

  if (!chess.isGameOver()) {
    return { isOver: false, isCheck, winner: null, reason: null }
  }

  let reason: GameOverReason = 'draw'
  if (chess.isStalemate()) reason = 'stalemate'
  else if (chess.isThreefoldRepetition()) reason = 'threefold'
  else if (chess.isDrawByFiftyMoves()) reason = 'fifty-move'
  else if (chess.isInsufficientMaterial()) reason = 'insufficient'

  return { isOver: true, isCheck, winner: null, reason }
}

const STATUS_TEXT = defineMessages({
  fr: {
    toMove: (side: Color) => (side === 'w' ? 'Trait aux blancs' : 'Trait aux noirs'),
    check: (side: Color) => (side === 'w' ? 'Échec — trait aux blancs' : 'Échec — trait aux noirs'),
    checkmate: (winner: Color | null) =>
      winner === 'w' ? 'Échec et mat — les blancs gagnent' : 'Échec et mat — les noirs gagnent',
    stalemate: (side: Color) => `Pat — partie nulle (${side === 'w' ? 'aux blancs' : 'aux noirs'})`,
    threefold: 'Nulle par triple répétition',
    fiftyMove: 'Nulle par la règle des 50 coups',
    insufficient: 'Nulle — matériel insuffisant',
    draw: 'Partie nulle',
  },
  en: {
    toMove: (side: Color) => (side === 'w' ? 'White to move' : 'Black to move'),
    check: (side: Color) => (side === 'w' ? 'Check — White to move' : 'Check — Black to move'),
    checkmate: (winner: Color | null) =>
      winner === 'w' ? 'Checkmate — White wins' : 'Checkmate — Black wins',
    stalemate: (side: Color) => `Stalemate — a draw (${side === 'w' ? 'White' : 'Black'} to move)`,
    threefold: 'Draw by threefold repetition',
    fiftyMove: 'Draw by the 50-move rule',
    insufficient: 'Draw — insufficient material',
    draw: 'Draw',
  },
})

/** A status, said in the reader's language. */
export function describeStatus(status: GameStatus, turn: Color, locale: Locale): string {
  const text = STATUS_TEXT[locale]
  if (!status.isOver) return status.isCheck ? text.check(turn) : text.toMove(turn)

  switch (status.reason) {
    case 'checkmate':
      return text.checkmate(status.winner)
    case 'stalemate':
      return text.stalemate(turn)
    case 'threefold':
      return text.threefold
    case 'fifty-move':
      return text.fiftyMove
    case 'insufficient':
      return text.insufficient
    default:
      return text.draw
  }
}

/** Creates a fresh game, optionally from a FEN. Returns null if the FEN is invalid. */
export function createGame(fen?: string): Chess | null {
  try {
    return fen ? new Chess(fen) : new Chess()
  } catch {
    return null
  }
}
