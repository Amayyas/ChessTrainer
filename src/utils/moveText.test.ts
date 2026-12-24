import { Chess, type Move } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  moveExamples,
  moveExamplesLine,
  readMove,
  type MovePosition,
  type ReadMove,
} from '@/utils/moveText'
import { FRENCH_LETTERS, type PieceLetter } from '@/utils/notation'

/** A position as the board hands it over, from a chess.js game. */
function positionOf(fen: string): MovePosition & { moves: Move[] } {
  const chess = new Chess(fen)
  const moves = chess.moves({ verbose: true })
  // The position never changes, and asking chess.js per square for every move
  // read ran these tests past CI's timeout under coverage.
  const from = (square: string) => moves.filter((move) => move.from === square)
  return {
    moves,
    fen: chess.fen(),
    turn: chess.turn(),
    getLegalTargets: (square) => [...new Set(from(square).map((move) => move.to))],
    isPromotion: (square, to) =>
      from(square).some((move) => move.to === to && Boolean(move.promotion)),
  }
}

/** chess.js's SAN with its English piece letters swapped for the French ones. */
function french(san: string): string {
  return san.replace(/[KQRBN]/g, (letter) => FRENCH_LETTERS[letter as PieceLetter])
}

/** The move chess.js made, in the shape readMove returns it. */
function expected(move: Move): ReadMove {
  return move.promotion
    ? { from: move.from, to: move.to, promotion: move.promotion }
    : { from: move.from, to: move.to }
}

/** The sentence said to the player, its non-breaking spaces made plain. */
function said(result: ReadMove): string {
  return 'error' in result
    ? result.error.replace(/\u00a0/g, ' ')
    : `played ${JSON.stringify(result)}`
}

const START = new Chess().fen()

/**
 * Positions that hold every kind of move: castling on both wings, two knights
 * and two rooks able to reach one square, three queens that need the whole
 * square, promotions by push and by capture, and en passant.
 */
const POSITIONS = {
  start: START,
  italian: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R3K2R w KQkq - 4 5',
  twoKnights: '4k3/8/8/8/8/2N3N1/8/4K3 w - - 0 1',
  twoRooks: '4k3/8/8/R7/8/8/8/R3K3 w - - 0 1',
  threeQueens: '7k/8/8/8/8/Q7/8/Q1Q1K3 w - - 0 1',
  promotion: '1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1',
  blackPromotion: '4k3/8/8/8/8/8/p7/1N2K3 b - - 0 1',
  enPassant: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2',
  blackCastles: 'r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1',
  twoPawns: '4k3/8/8/3p4/2P1P3/8/8/4K3 w - - 0 1',
}

describe('readMove reads every legal move as chess.js writes it', () => {
  for (const [name, fen] of Object.entries(POSITIONS)) {
    it(`in French algebraic notation (${name})`, () => {
      const position = positionOf(fen)
      expect(position.moves.length).toBeGreaterThan(0)
      for (const move of position.moves) {
        expect(readMove(french(move.san), position, 'fr'), move.san).toEqual(expected(move))
      }
    })

    it(`in English algebraic notation, chess.js's own (${name})`, () => {
      const position = positionOf(fen)
      for (const move of position.moves) {
        expect(readMove(move.san, position, 'en'), move.san).toEqual(expected(move))
        const bare = move.san.replace(/[x+#]/g, '')
        expect(readMove(bare, position, 'en'), bare).toEqual(expected(move))
        expect(readMove(move.lan, position, 'en'), move.lan).toEqual(expected(move))
      }
    })

    it(`from square to square (${name})`, () => {
      const position = positionOf(fen)
      for (const move of position.moves) {
        const letter = move.promotion
          ? FRENCH_LETTERS[move.promotion.toUpperCase() as PieceLetter].toLowerCase()
          : ''
        expect(readMove(`${move.from}${move.to}${letter}`, position, 'fr'), move.lan).toEqual(
          expected(move),
        )
      }
    })

    it(`without the capture sign or the check (${name})`, () => {
      const position = positionOf(fen)
      for (const move of position.moves) {
        const bare = french(move.san).replace(/[x+#]/g, '')
        // A pawn taking keeps its file: without the sign it still says which.
        expect(readMove(bare, position, 'fr'), bare).toEqual(expected(move))
      }
    })
  }
})

describe('readMove, written in other ways', () => {
  it('takes castling with the letter, the zero or no dash', () => {
    const position = positionOf(POSITIONS.blackCastles)
    for (const typed of ['O-O', '0-0', 'o-o', 'OO']) {
      expect(readMove(typed, position, 'fr'), typed).toEqual({ from: 'e8', to: 'g8' })
    }
    for (const typed of ['O-O-O', '0-0-0', 'OOO']) {
      expect(readMove(typed, position, 'fr'), typed).toEqual({ from: 'e8', to: 'c8' })
    }
  })

  it('takes a dash between the squares, and the marks a move is annotated with', () => {
    const position = positionOf(START)
    expect(readMove('e2-e4', position, 'fr')).toEqual({ from: 'e2', to: 'e4' })
    expect(readMove('  Cf3!? ', position, 'fr')).toEqual({ from: 'g1', to: 'f3' })
    expect(readMove('Cg1-f3', position, 'fr')).toEqual({ from: 'g1', to: 'f3' })
    expect(readMove('exd6 e.p.', positionOf(POSITIONS.enPassant), 'fr')).toEqual({
      from: 'e5',
      to: 'd6',
    })
  })

  it('moves a pawn named by its square alone up its own file, and one that takes by the sign', () => {
    // The e pawn takes on d6 en passant. Named by the square alone, the move
    // would be a d pawn's push, and there is none; with the sign, it is the e
    // pawn's capture.
    const position = positionOf(POSITIONS.enPassant)
    expect(said(readMove('d6', position, 'fr'))).toBe('« d6 » n’est pas un coup possible ici.')
    expect(readMove('xd6', position, 'fr')).toEqual({ from: 'e5', to: 'd6' })
  })

  it('takes the piece a pawn becomes in either case, with or without the sign', () => {
    const position = positionOf(POSITIONS.promotion)
    for (const typed of ['a8=D', 'a8D', 'a8=d', 'a7a8d', 'a7a8=D']) {
      expect(readMove(typed, position, 'fr'), typed).toEqual({
        from: 'a7',
        to: 'a8',
        promotion: 'q',
      })
    }
    expect(readMove('axb8=C', position, 'fr')).toEqual({ from: 'a7', to: 'b8', promotion: 'n' })
  })
})

describe('the examples the field shows', () => {
  it('make the line under the field, as the player reads it', () => {
    expect(moveExamplesLine('fr')).toBe('Par exemple e4, Cf3, O-O, e8=D ou e2e4.')
    expect(moveExamplesLine('en')).toBe('For example e4, Nf3, O-O, e8=Q, or e2e4.')
  })

  it.each(['fr', 'en'] as const)(
    'are moves the reader reads in %s, each in a position that allows it',
    (locale) => {
      const positions = [START, POSITIONS.italian, '8/4P3/8/8/8/8/k7/4K3 w - - 0 1'].map(positionOf)
      for (const example of moveExamples(locale)) {
        expect(
          positions.some((position) => !('error' in readMove(example, position, locale))),
          example,
        ).toBe(true)
      }
    },
  )
})

describe('readMove in English', () => {
  it('says what it cannot play, in English', () => {
    expect(said(readMove('  ', positionOf(START), 'en'))).toBe(
      'Type a move, for example e4 or Nf3.',
    )
    expect(said(readMove('Zz9', positionOf(START), 'en'))).toBe(
      '“Zz9” does not read as a move: try e4, Nf3, O-O, or e2e4.',
    )
    expect(said(readMove('e5', positionOf(START), 'en'))).toBe('“e5” is not a legal move here.')
    expect(said(readMove('Ne4', positionOf(POSITIONS.twoKnights), 'en'))).toBe(
      '“Ne4”: more than one piece can go there. Say which: Nce4 or Nge4.',
    )
    expect(said(readMove('a8', positionOf(POSITIONS.promotion), 'en'))).toBe(
      'Say which piece the pawn becomes: a8=Q, a8=R, a8=B, or a8=N.',
    )
    expect(said(readMove('nf3', positionOf(START), 'en'))).toBe(
      '“nf3”: did you mean Nf3? Pieces are written in capitals, squares in lower case.',
    )
  })

  it('reads a French letter as nothing it names', () => {
    // C is the c file in English, never a knight: Cf3 is no move at all.
    expect('error' in readMove('Cf3', positionOf(START), 'en')).toBe(true)
    expect('error' in readMove('Nf3', positionOf(START), 'fr')).toBe(true)
  })

  it('keeps the b file and the bishop apart by their case', () => {
    const position = positionOf('4k3/8/8/8/2p5/1P6/8/2B1K3 w - - 0 1')
    expect(readMove('bxc4', position, 'en')).toEqual({ from: 'b3', to: 'c4' })
    expect(readMove('Bd2', position, 'en')).toEqual({ from: 'c1', to: 'd2' })
  })
})

describe('readMove says why it played nothing', () => {
  it('asks for a move when the field is empty', () => {
    expect(said(readMove('  ', positionOf(START), 'fr'))).toBe(
      'Tapez un coup, par exemple e4 ou Cf3.',
    )
  })

  it('says text that is no move cannot be read, with examples', () => {
    expect(said(readMove('Zz9', positionOf(START), 'fr'))).toBe(
      '« Zz9 » ne se lit pas comme un coup : essayez e4, Cf3, O-O ou e2e4.',
    )
  })

  it('says a move the position does not allow is not possible', () => {
    const position = positionOf(START)
    for (const typed of ['Cf6', 'e5', 'e2e5', 'O-O', 'e4=D']) {
      expect(said(readMove(typed, position, 'fr')), typed).toBe(
        `« ${typed} » n’est pas un coup possible ici.`,
      )
    }
  })

  it('asks which piece, by its file, its rank or its square', () => {
    expect(said(readMove('Ce4', positionOf(POSITIONS.twoKnights), 'fr'))).toBe(
      '« Ce4 » : plusieurs pièces peuvent y aller. Précisez laquelle : Cce4 ou Cge4.',
    )
    expect(said(readMove('Ta3', positionOf(POSITIONS.twoRooks), 'fr'))).toBe(
      '« Ta3 » : plusieurs pièces peuvent y aller. Précisez laquelle : T1a3 ou T5a3.',
    )
    expect(said(readMove('Db2', positionOf(POSITIONS.threeQueens), 'fr'))).toBe(
      '« Db2 » : plusieurs pièces peuvent y aller. Précisez laquelle : Da1b2, Da3b2 ou Dc1b2.',
    )
    expect(said(readMove('xd5', positionOf(POSITIONS.twoPawns), 'fr'))).toBe(
      '« xd5 » : plusieurs pièces peuvent y aller. Précisez laquelle : cxd5 ou exd5.',
    )
  })

  it('asks for the piece a pawn becomes', () => {
    expect(said(readMove('a8', positionOf(POSITIONS.promotion), 'fr'))).toBe(
      'Précisez la pièce de la promotion : a8=D, a8=T, a8=F ou a8=C.',
    )
  })

  it('offers a move typed in the wrong case back, spelt right, rather than playing it', () => {
    const position = positionOf(START)
    const advice = 'Les pièces s’écrivent en majuscules, les cases en minuscules.'
    expect(said(readMove('cf3', position, 'fr'))).toBe(
      `« cf3 » : vouliez-vous dire Cf3 ? ${advice}`,
    )
    expect(said(readMove('CF3', position, 'fr'))).toBe(
      `« CF3 » : vouliez-vous dire Cf3 ? ${advice}`,
    )
    expect(said(readMove('E4', position, 'fr'))).toBe(`« E4 » : vouliez-vous dire e4 ? ${advice}`)
    expect(said(readMove('E2E4', position, 'fr'))).toBe(
      `« E2E4 » : vouliez-vous dire e2e4 ? ${advice}`,
    )
  })

  it('reads text already in the right case once, and offers nothing else', () => {
    // The c pawn could take on d4, but Cd4 names a knight, in the right case:
    // it is not possible, and the pawn's move is not offered in its place.
    const position = positionOf('4k3/8/8/8/3p4/2P5/8/4K3 w - - 0 1')
    expect(readMove('cd4', position, 'fr')).toEqual({ from: 'c3', to: 'd4' })
    expect(said(readMove('Cd4', position, 'fr'))).toBe('« Cd4 » n’est pas un coup possible ici.')
  })
})
