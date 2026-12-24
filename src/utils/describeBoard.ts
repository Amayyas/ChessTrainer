import type { Color, PieceSymbol, Square } from '@/utils/chess'
import { piecesOf, type PlacedPiece } from '@/utils/fen'
import { defineMessages, type Locale } from '@/i18n/locale'

/**
 * The board in words, for a screen reader: chessground draws it as a picture
 * with no element per square, so without this a player who cannot see it had
 * the move list and nothing else to tell where the pieces stood.
 */

/** Each piece's name, singular and plural. */
type PieceNames = Record<PieceSymbol, readonly [one: string, many: string]>

/** The pieces in the order a scoresheet lists them. */
const PIECE_ORDER: readonly PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p']

/** The pieces whose French name is feminine, for the words that agree with it. */
const FEMININE = new Set<PieceSymbol>(['q', 'r'])

/** What the boards say, in each language. */
const WORDS = defineMessages({
  fr: {
    pieces: {
      k: ['Roi', 'Rois'],
      q: ['Dame', 'Dames'],
      r: ['Tour', 'Tours'],
      b: ['Fou', 'Fous'],
      n: ['Cavalier', 'Cavaliers'],
      p: ['Pion', 'Pions'],
    } as PieceNames,
    /** "a, b et c", as a sentence lists things. */
    list: (items: string[]) =>
      items.length < 2
        ? (items[0] ?? '')
        : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`,
    groups: ' ; ',
    noPieces: 'aucune pièce',
    position: (white: string, black: string, turn: Color) =>
      `Blancs : ${white}. Noirs : ${black}. Trait aux ${turn === 'w' ? 'blancs' : 'noirs'}.`,
    side: (color: Color) => `Les ${color === 'w' ? 'blancs' : 'noirs'}`,
    castles: (side: string, kingside: boolean) =>
      `${side} roquent ${kingside ? 'côté roi' : 'côté dame'}`,
    plays: (side: string, piece: string, from: string, to: string) =>
      `${side} jouent ${piece} de ${from} en ${to}`,
    enPassant: ', prend le pion en passant',
    takes: (piece: string, square: string) => `, prend ${piece} ${square}`,
    promotes: (piece: string) => `, promu ${piece}`,
    check: ', échec',
    mate: ', échec et mat',
    threats: (named: string, count: number) =>
      `En danger : ${named} ${count === 1 ? 'peut' : 'peuvent'} vous prendre.`,
    taken: (piece: PieceSymbol, name: string) =>
      `Votre ${name} a été ${FEMININE.has(piece) ? 'prise' : 'pris'} et reparaît dans un instant.`,
    championOn: (name: string, square: string) => `Votre ${name} est en ${square}.`,
    enemies: (pieces: string) => `Pièces ennemies : ${pieces}.`,
  },
  en: {
    pieces: {
      k: ['King', 'Kings'],
      q: ['Queen', 'Queens'],
      r: ['Rook', 'Rooks'],
      b: ['Bishop', 'Bishops'],
      n: ['Knight', 'Knights'],
      p: ['Pawn', 'Pawns'],
    },
    /** "a, b, and c", as an American sentence lists things. */
    list: (items: string[]) =>
      items.length < 3
        ? items.join(' and ')
        : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`,
    groups: '; ',
    noPieces: 'no pieces',
    position: (white: string, black: string, turn: Color) =>
      `White: ${white}. Black: ${black}. ${turn === 'w' ? 'White' : 'Black'} to move.`,
    side: (color: Color) => (color === 'w' ? 'White' : 'Black'),
    castles: (side: string, kingside: boolean) =>
      `${side} castles ${kingside ? 'kingside' : 'queenside'}`,
    plays: (side: string, piece: string, from: string, to: string) =>
      `${side} plays ${piece} from ${from} to ${to}`,
    enPassant: ', takes the pawn en passant',
    takes: (piece: string, square: string) => `, takes ${piece} ${square}`,
    promotes: (piece: string) => `, promotes to ${piece}`,
    check: ', check',
    mate: ', checkmate',
    threats: (named: string) => `In danger: ${named} can take you.`,
    taken: (_piece: PieceSymbol, name: string) =>
      `Your ${name} was taken and reappears in a moment.`,
    championOn: (name: string, square: string) => `Your ${name} is on ${square}.`,
    enemies: (pieces: string) => `Enemy pieces: ${pieces}.`,
  },
})

/** A piece's name, singular. */
const nameOf = (piece: PieceSymbol, locale: Locale) => WORDS[locale].pieces[piece][0]

/** Squares in reading order along the files: a1, a2, … h8. */
const byFile = (a: Square, b: Square) => a.localeCompare(b)

/** One side's pieces: "Roi g1 ; Tours a1 et h1 ; Pions a2, b2 et c2". */
function sideInWords(pieces: Map<Square, PlacedPiece>, color: Color, locale: Locale): string {
  const words = WORDS[locale]
  const groups = PIECE_ORDER.flatMap((type) => {
    const [one, many] = words.pieces[type]
    const squares = [...pieces]
      .filter(([, piece]) => piece.color === color && piece.type === type)
      .map(([square]) => square)
      .sort(byFile)
    if (squares.length === 0) return []
    return [`${squares.length > 1 ? many : one} ${words.list(squares)}`]
  })
  return groups.length ? groups.join(words.groups) : words.noPieces
}

/**
 * The position, side by side and piece by piece, then whose move it is:
 * "Blancs : Roi g1 ; Dame d1 … Noirs : … Trait aux blancs."
 */
export function describePosition(fen: string, locale: Locale): string {
  const pieces = piecesOf(fen)
  const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w'
  return WORDS[locale].position(
    sideInWords(pieces, 'w', locale),
    sideInWords(pieces, 'b', locale),
    turn,
  )
}

/** What describeMove needs of a move: chess.js's verbose move has all of it. */
export interface SpokenMove {
  color: Color
  piece: PieceSymbol
  from: Square
  to: Square
  san: string
  flags: string
  captured?: PieceSymbol
  promotion?: PieceSymbol
}

/**
 * A move as it is said: "Les noirs jouent Cavalier de g8 en f6", with what it
 * takes, castling, en passant, a promotion, and a check or a mate.
 */
export function describeMove(move: SpokenMove, locale: Locale): string {
  const words = WORDS[locale]
  const side = words.side(move.color)
  const check = move.san.endsWith('#') ? words.mate : move.san.endsWith('+') ? words.check : ''
  if (move.flags.includes('k') || move.flags.includes('q')) {
    return `${words.castles(side, move.flags.includes('k'))}${check}`
  }
  const taken = move.flags.includes('e')
    ? words.enPassant
    : move.captured
      ? words.takes(nameOf(move.captured, locale), move.to)
      : ''
  const promotion = move.promotion ? words.promotes(nameOf(move.promotion, locale)) : ''
  return `${words.plays(side, nameOf(move.piece, locale), move.from, move.to)}${taken}${promotion}${check}`
}

/** One move and the same move: the same notation from the same square. */
const sameMove = (a: SpokenMove, b: SpokenMove) => a.san === b.san && a.from === b.from

/** The same moves, as a page hands them over anew at each render. */
export function sameMoves(a: ReadonlyArray<SpokenMove>, b: ReadonlyArray<SpokenMove>): boolean {
  return a.length === b.length && a.every((move, index) => sameMove(move, b[index]!))
}

/**
 * What to say when the moves played go from `before` to `after`: the moves
 * added, one or two of them, as a move and its reply arrive together; only the
 * last when more arrive at once, as a replay jumping to its end; nothing when
 * moves were taken back, as an undo or a step back through a replay.
 */
export function describeNewMoves(
  before: ReadonlyArray<SpokenMove>,
  after: ReadonlyArray<SpokenMove>,
  locale: Locale,
): string | null {
  if (after.length <= before.length) return null
  if (!before.every((move, index) => sameMove(move, after[index]!))) return null
  const added = after.slice(before.length)
  const said = added.length > 2 ? added.slice(-1) : added
  return said.map((move) => `${describeMove(move, locale)}.`).join(' ')
}

/** The pieces that can take the champion: "En danger : Tour b3 peut vous prendre." */
export function describeThreats(
  enemies: ReadonlyMap<string, PieceSymbol>,
  threats: string[],
  locale: Locale,
) {
  const named = [...threats]
    .filter((square) => enemies.has(square))
    .sort()
    .map((square) => `${nameOf(enemies.get(square)!, locale)} ${square}`)
  if (named.length === 0) return ''
  return WORDS[locale].threats(WORDS[locale].list(named), named.length)
}

/** The champion taken: "Votre Dame a été prise et reparaît dans un instant." */
export function describeTaken(champion: PieceSymbol, locale: Locale): string {
  return WORDS[locale].taken(champion, nameOf(champion, locale))
}

/**
 * The Piece Hunt's board in words: where the champion stands, the enemies by
 * kind, and the ones that can take it.
 */
export function describeHunt(
  champion: PieceSymbol,
  championSquare: string | null,
  enemies: ReadonlyMap<string, PieceSymbol>,
  threats: string[],
  locale: Locale,
): string {
  const words = WORDS[locale]
  const placed = new Map<Square, PlacedPiece>(
    [...enemies].map(([square, type]) => [square as Square, { type, color: 'b' }]),
  )
  const where = championSquare
    ? words.championOn(nameOf(champion, locale), championSquare)
    : describeTaken(champion, locale)
  const danger = describeThreats(enemies, threats, locale)
  return `${where} ${words.enemies(sideInWords(placed, 'b', locale))}${danger ? ` ${danger}` : ''}`
}
