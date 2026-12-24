import type { Color, PieceSymbol, Square } from '@/utils/chess'
import { piecesOf } from '@/utils/fen'
import { defineMessages, type Locale } from '@/i18n/locale'
import { PIECE_LETTERS, type PieceLetter } from '@/utils/notation'

/** A move read from what was typed, ready for the board's onMove. */
export interface TypedMove {
  from: Square
  to: Square
  promotion?: PieceSymbol
}

/** What the reader needs from the position: no more than the board has. */
export interface MovePosition {
  fen: string
  turn: Color
  getLegalTargets: (square: Square) => Square[]
  isPromotion: (from: Square, to: Square) => boolean
}

/** The move, or a sentence for the player saying why there is none. */
export type ReadMove = TypedMove | { error: string }

const NBSP = '\u00a0'

/** What the reader says when it cannot play what was typed, in each language. */
const SAID = defineMessages({
  fr: {
    quoted: (text: string) => `«${NBSP}${text}${NBSP}»`,
    /** "a, b ou c", as a sentence lists choices. */
    or: (items: string[]) =>
      items.length < 2
        ? (items[0] ?? '')
        : `${items.slice(0, -1).join(', ')} ou ${items[items.length - 1]}`,
    examples: (list: string) => `Par exemple ${list}.`,
    impossible: (quoted: string) => `${quoted} n’est pas un coup possible ici.`,
    promotion: (choices: string) => `Précisez la pièce de la promotion${NBSP}: ${choices}.`,
    unreadable: (quoted: string, examples: string) =>
      `${quoted} ne se lit pas comme un coup${NBSP}: essayez ${examples}.`,
    ambiguous: (quoted: string, choices: string) =>
      `${quoted}${NBSP}: plusieurs pièces peuvent y aller. Précisez laquelle${NBSP}: ${choices}.`,
    empty: (pawn: string, piece: string) => `Tapez un coup, par exemple ${pawn} ou ${piece}.`,
    respelt: (quoted: string, respelt: string) =>
      `${quoted}${NBSP}: vouliez-vous dire ${respelt}${NBSP}? Les pièces s’écrivent en majuscules, les cases en minuscules.`,
  },
  en: {
    quoted: (text: string) => `“${text}”`,
    /** "a, b, or c", as an American sentence lists choices. */
    or: (items: string[]) =>
      items.length < 3
        ? items.join(' or ')
        : `${items.slice(0, -1).join(', ')}, or ${items[items.length - 1]}`,
    examples: (list: string) => `For example ${list}.`,
    impossible: (quoted: string) => `${quoted} is not a legal move here.`,
    promotion: (choices: string) => `Say which piece the pawn becomes: ${choices}.`,
    unreadable: (quoted: string, examples: string) =>
      `${quoted} does not read as a move: try ${examples}.`,
    ambiguous: (quoted: string, choices: string) =>
      `${quoted}: more than one piece can go there. Say which: ${choices}.`,
    empty: (pawn: string, piece: string) => `Type a move, for example ${pawn} or ${piece}.`,
    respelt: (quoted: string, respelt: string) =>
      `${quoted}: did you mean ${respelt}? Pieces are written in capitals, squares in lower case.`,
  },
})

/** O-O or O-O-O, written with the letter or the zero, the dashes optional. */
const CASTLING = /^[O0o](-?[O0o]){1,2}$/

/** Everything the reader needs for one language's letters, built once. */
interface Reader {
  /** The piece each letter names. */
  pieceOf: Record<string, PieceSymbol>
  /** The letters a pawn may become, in the order a scoresheet lists them. */
  promotionLetters: string[]
  /** Algebraic notation with this language's letters. */
  algebraic: RegExp
  /** From square to square, as an engine writes it, with the piece a pawn becomes. */
  coordinates: RegExp
  /** A piece letter typed small, at the start where a piece is named. */
  smallPiece: RegExp
  example: { pawn: string; piece: string; castling: string; promotion: string; squares: string }
  said: (typeof SAID)['fr']
}

function buildReader(locale: Locale): Reader {
  const letters = PIECE_LETTERS[locale]
  const pieceOf: Record<string, PieceSymbol> = Object.fromEntries(
    (Object.entries(letters) as Array<[PieceLetter, string]>).map(([english, letter]) => [
      letter,
      english.toLowerCase() as PieceSymbol,
    ]),
  )
  const promotionLetters = Object.keys(pieceOf).filter((letter) => pieceOf[letter] !== 'k')
  // A pawn's new piece, in either case: nothing else can follow a square.
  const promoted = `[${promotionLetters.join('')}${promotionLetters.join('').toLowerCase()}]`
  const pieces = Object.keys(pieceOf).join('')
  return {
    pieceOf,
    promotionLetters,
    // An optional piece, an optional file or rank to say which of two, an
    // optional capture sign, the square, and for a pawn reaching the last rank
    // the piece it becomes.
    algebraic: new RegExp(
      `^([${pieces}])?([a-h])?([1-8])?([-x:])?([a-h][1-8])(?:=?(${promoted}))?$`,
    ),
    coordinates: new RegExp(`^([a-h][1-8])[-x:\\s]?([a-h][1-8])=?(${promoted})?$`),
    smallPiece: new RegExp(`^[${pieces.toLowerCase()}]`),
    // From the letters it reads, so the examples change with them.
    example: {
      pawn: 'e4',
      piece: `${letters.N}f3`,
      castling: 'O-O',
      promotion: `e8=${letters.Q}`,
      squares: 'e2e4',
    },
    said: SAID[locale],
  }
}

const READERS: Record<Locale, Reader> = { fr: buildReader('fr'), en: buildReader('en') }

/** The examples the field shows under it. */
export function moveExamples(locale: Locale): string[] {
  return Object.values(READERS[locale].example)
}

/** The line under the field: the examples, run together as a sentence. */
export function moveExamplesLine(locale: Locale): string {
  const { said } = READERS[locale]
  return said.examples(said.or(moveExamples(locale)))
}

interface Candidate {
  from: Square
  to: Square
  piece: PieceSymbol
}

/** Every legal move of the side to move, from the position's own targets. */
function movesOf(position: MovePosition): Candidate[] {
  const moves: Candidate[] = []
  for (const [from, piece] of piecesOf(position.fen)) {
    if (piece.color !== position.turn) continue
    for (const to of position.getLegalTargets(from)) moves.push({ from, to, piece: piece.type })
  }
  return moves
}

/**
 * Why a reading failed. Only text that could not be read, or named no legal
 * move, is worth reading again in another case: an ambiguous move or a
 * promotion without its piece was understood, and needs the player instead.
 */
type Reading = TypedMove | { error: string; respell: boolean }

function impossible(text: string, reader: Reader): Reading {
  return { error: reader.said.impossible(reader.said.quoted(text)), respell: true }
}

function withPromotion(
  move: Candidate,
  letter: string | undefined,
  position: MovePosition,
  text: string,
  reader: Reader,
): Reading {
  if (!position.isPromotion(move.from, move.to)) {
    return letter ? impossible(text, reader) : { from: move.from, to: move.to }
  }
  const piece = letter ? reader.pieceOf[letter.toUpperCase()] : undefined
  if (!piece) {
    return {
      error: reader.said.promotion(
        reader.said.or(reader.promotionLetters.map((promoted) => `${move.to}=${promoted}`)),
      ),
      respell: false,
    }
  }
  return { from: move.from, to: move.to, promotion: piece }
}

/**
 * How to tell the candidates apart, the way a scoresheet does: by the file
 * they leave from if that is enough, else by the rank, else by the square —
 * listed from the a file and the first rank up, as a reader expects them.
 */
function disambiguated(found: Candidate[], letter: string, capture: boolean): string[] {
  const files = new Set(found.map((move) => move.from[0]))
  const ranks = new Set(found.map((move) => move.from[1]))
  return found
    .map((move) => {
      const which =
        files.size === found.length
          ? move.from[0]
          : ranks.size === found.length
            ? move.from[1]
            : move.from
      return `${letter}${which}${capture ? 'x' : ''}${move.to}`
    })
    .sort()
}

/**
 * The same text in the case it was likely meant in, when it holds a case
 * mistake: a square in capitals, or a piece letter typed small. Text already
 * in the right case is never read again, so an impossible knight move is not
 * answered with a pawn move that happens to share its letters.
 */
function respellings(text: string, reader: Reader): string[] {
  const lower = text.toLowerCase()
  const capital = lower.charAt(0).toUpperCase() + lower.slice(1)
  const options = [
    ...(/[A-H][1-8]/.test(text) ? [lower, capital] : []),
    ...(reader.smallPiece.test(text) ? [capital] : []),
  ]
  return [...new Set(options)].filter((option) => option !== text)
}

/** The text exactly as typed, in the case it was typed in. */
function readExactly(
  text: string,
  position: MovePosition,
  moves: Candidate[],
  reader: Reader,
): Reading {
  // A check, a mate, a comment and "en passant" say nothing about the move.
  const plain = text.replace(/[+#!?]+$/, '').replace(/\s*e\.p\.$/, '')

  if (CASTLING.test(plain)) {
    const long = plain.replace(/-/g, '').length === 3
    const rank = position.turn === 'w' ? '1' : '8'
    const from = `e${rank}` as Square
    const to = `${long ? 'c' : 'g'}${rank}` as Square
    const legal = moves.some((move) => move.piece === 'k' && move.from === from && move.to === to)
    return legal ? { from, to } : impossible(text, reader)
  }

  const squares = reader.coordinates.exec(plain)
  if (squares) {
    const from = squares[1] as Square
    const to = squares[2] as Square
    const move = moves.find((candidate) => candidate.from === from && candidate.to === to)
    return move ? withPromotion(move, squares[3], position, text, reader) : impossible(text, reader)
  }

  const algebraic = reader.algebraic.exec(plain)
  if (!algebraic) {
    return {
      // Every example but the promotion's, which reads as a move only where a
      // pawn stands ready.
      error: reader.said.unreadable(
        reader.said.quoted(text),
        reader.said.or(
          Object.values(reader.example).filter((example) => example !== reader.example.promotion),
        ),
      ),
      respell: true,
    }
  }
  const [, letter, file, rank, sign, to, promoted] = algebraic
  const piece = letter ? reader.pieceOf[letter]! : 'p'
  const capture = sign === 'x' || sign === ':'
  const found = moves.filter(
    (move) =>
      move.piece === piece &&
      move.to === to &&
      (!rank || move.from[1] === rank) &&
      (file
        ? move.from[0] === file
        : // A pawn named by its square alone pushes up its own file; one that
          // takes comes from the next file, and the capture sign says so.
          piece !== 'p' || (capture ? move.from[0] !== to![0] : move.from[0] === to![0])),
  )
  if (found.length === 0) return impossible(text, reader)
  if (found.length > 1) {
    return {
      error: reader.said.ambiguous(
        reader.said.quoted(text),
        reader.said.or(disambiguated(found, letter ?? '', capture)),
      ),
      respell: false,
    }
  }
  return withPromotion(found[0]!, promoted, position, text, reader)
}

/**
 * Reads a move typed into the board's field. In algebraic notation with the
 * letters of the reader's language — in French e4, exd5, Cf3, Cbd7, Fxc4, O-O,
 * e8=D; in English Nf3, Bxc4, e8=Q — or from square to square — e2e4, e2-e4,
 * e7e8d. Checks, marks and the capture sign may be left out. A piece is a
 * capital and a file a small letter, as a scoresheet writes them, so a bishop
 * (F, or B) is never the f or b file, and cxd4 is the c pawn taking.
 *
 * Typed in the other case — cf3, E4 — the move is not played but offered
 * back, spelt right: a guess played on the player's behalf could be a move
 * they never meant, and a guess said aloud costs one more keystroke.
 *
 * It works from the position the board already has, its FEN and its legal
 * targets, rather than from a chess library of its own, so typing a move costs
 * the board nothing to load.
 */
export function readMove(typed: string, position: MovePosition, locale: Locale): ReadMove {
  const reader = READERS[locale]
  const text = typed.trim()
  if (!text) return { error: reader.said.empty(reader.example.pawn, reader.example.piece) }
  const moves = movesOf(position)
  const reading = readExactly(text, position, moves, reader)
  if (!('error' in reading)) return reading
  if (reading.respell) {
    const respelt = respellings(text, reader).find(
      (option) => !('error' in readExactly(option, position, moves, reader)),
    )
    if (respelt) return { error: reader.said.respelt(reader.said.quoted(text), respelt) }
  }
  return { error: reading.error }
}
