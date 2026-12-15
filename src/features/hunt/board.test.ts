import { describe, expect, it } from 'vitest'
import {
  ALL_SQUARES,
  attackedSquares,
  championMoves,
  chooseEnemyMove,
  moveTargets,
  fromSquare,
  huntPlacement,
  isInDanger,
  respawnSquare,
  safeSquares,
  spawnSquareFor,
  threateningEnemies,
  toSquare,
  type ChampionType,
  type EnemyType,
} from '@/features/hunt/board'
import { piecesOf } from '@/utils/fen'

const board = (entries: Record<string, EnemyType>) => new Map(Object.entries(entries))

describe('square helpers', () => {
  it('round-trips a square', () => {
    expect(toSquare(0, 0)).toBe('a1')
    expect(toSquare(7, 7)).toBe('h8')
    expect(fromSquare('e4')).toEqual({ file: 4, rank: 3 })
  })

  it('covers the whole board exactly once', () => {
    expect(ALL_SQUARES).toHaveLength(64)
    expect(new Set(ALL_SQUARES).size).toBe(64)
  })
})

describe('attackedSquares', () => {
  it('gives a knight its eight jumps from the centre, fewer from a corner', () => {
    expect(attackedSquares('n', 'd4')).toHaveLength(8)
    expect(attackedSquares('n', 'a1').sort()).toEqual(['b3', 'c2'])
  })

  it('sweeps a rook along its file and rank', () => {
    const squares = attackedSquares('r', 'a1')
    expect(squares).toHaveLength(14)
    expect(squares).toContain('a8')
    expect(squares).toContain('h1')
    expect(squares).not.toContain('b2')
  })

  it('stops a slider at the first occupied square but still covers it', () => {
    const squares = attackedSquares('r', 'a1', new Set(['a4']))
    expect(squares).toContain('a4')
    expect(squares).not.toContain('a5')
  })

  it('has a black pawn attack diagonally downwards', () => {
    expect(attackedSquares('p', 'd5').sort()).toEqual(['c4', 'e4'])
  })
})

describe('moveTargets', () => {
  it('advances a black pawn straight, never diagonally', () => {
    // A pawn attacks c4/e4 but only moves to d4.
    expect(moveTargets('p', 'd5')).toEqual(['d4'])
  })

  it('blocks a pawn that has a piece in front of it', () => {
    expect(moveTargets('p', 'd5', new Set(['d4']))).toEqual([])
  })

  it('excludes occupied squares for a slider', () => {
    const targets = moveTargets('r', 'a1', new Set(['a4']))
    expect(targets).toContain('a3')
    expect(targets).not.toContain('a4')
    expect(targets).not.toContain('a5')
  })
})

describe('chooseEnemyMove', () => {
  it('never steps onto the champion', () => {
    const enemies = board({ d8: 'r' })
    for (let i = 0; i < 100; i += 1) {
      expect(chooseEnemyMove('d8', enemies, 'd4')).not.toBe('d4')
    }
  })

  it('closes in on the champion when hunting', () => {
    // A rook on a8 can reach a4, which attacks the champion on d4.
    const enemies = board({ a8: 'r' })
    const target = chooseEnemyMove('a8', enemies, 'd4', () => 0, 1)
    expect(target).not.toBeNull()
    const next = new Map(enemies)
    next.delete('a8')
    next.set(target!, 'r')
    expect(isInDanger('d4', next)).toBe(true)
  })

  it('returns null for a piece with nowhere to go', () => {
    // A pawn on rank 1 has no square ahead of it.
    expect(chooseEnemyMove('d1', board({ d1: 'p' }), 'h8')).toBeNull()
  })
})

describe('championMoves', () => {
  it('lets the champion land on an enemy to capture it', () => {
    const moves = championMoves('r', 'a1', board({ a4: 'n' }))
    expect(moves).toContain('a4')
    expect(moves).not.toContain('a5')
  })

  it('lets a knight jump over an enemy', () => {
    const moves = championMoves('n', 'd4', board({ d5: 'q', e5: 'r' }))
    expect(moves).toContain('e6')
  })
})

describe('danger detection', () => {
  it('spots the enemy that could capture the champion', () => {
    expect(threateningEnemies('d4', board({ d8: 'r' }))).toEqual(['d8'])
    expect(isInDanger('d4', board({ d8: 'r' }))).toBe(true)
  })

  it('sees a blocked line as safe', () => {
    // Another enemy sits between the rook and the champion.
    expect(isInDanger('d4', board({ d8: 'r', d6: 'p' }))).toBe(false)
  })

  it('reports safety on an empty board', () => {
    expect(isInDanger('d4', board({}))).toBe(false)
  })
})

describe('safeSquares and respawnSquare', () => {
  it('excludes enemy squares and everything they cover', () => {
    const enemies = board({ d4: 'q' })
    const safe = safeSquares(enemies)
    expect(safe).not.toContain('d4')
    expect(safe).not.toContain('d8')
    expect(safe).not.toContain('a1')
    expect(safe).toContain('b3')
  })

  it('respawns on a square no enemy covers', () => {
    const enemies = board({ d4: 'q', h8: 'n' })
    const square = respawnSquare(enemies, null, null, () => 0.5)!
    expect(safeSquares(enemies)).toContain(square)
  })

  it('still finds a free square when everything is covered', () => {
    // Eight queens covering the board: no safe square, but a free one exists.
    const enemies = board({
      a1: 'q',
      b2: 'q',
      c3: 'q',
      d4: 'q',
      e5: 'q',
      f6: 'q',
      g7: 'q',
      h8: 'q',
    })
    const square = respawnSquare(enemies, null, null, () => 0.5)
    expect(square).not.toBeNull()
    expect(enemies.has(square!)).toBe(false)
  })
})

describe('spawnSquareFor', () => {
  it('never spawns an enemy that already attacks the champion', () => {
    const enemies = board({})
    for (let i = 0; i < 200; i += 1) {
      const square = spawnSquareFor('q', enemies, 'd4')!
      expect(square).not.toBe('d4')
      expect(attackedSquares('q', square, new Set(['d4', square]))).not.toContain('d4')
    }
  })

  it('never spawns on an occupied square', () => {
    const enemies = board({ a1: 'r', h8: 'n' })
    for (let i = 0; i < 100; i += 1) {
      const square = spawnSquareFor('n', enemies, 'd4')!
      expect(['a1', 'h8', 'd4']).not.toContain(square)
    }
  })
})

/** 0 or 1: a bishop never leaves the colour it stands on. */
const colourOf = (square: string) => {
  const { file, rank } = fromSquare(square)
  return (file + rank) % 2
}

describe('a bishop champion and the square colours', () => {
  it('spawns enemy bishops only where the bishop champion can reach them', () => {
    // A bishop never changes colour, and neither does an enemy bishop: one on
    // the other colour could never be caught, and would hold its slot for good.
    for (let i = 0; i < 200; i += 1) {
      const square = spawnSquareFor('b', board({}), 'd4', 'b')!
      expect(colourOf(square)).toBe(colourOf('d4'))
    }
  })

  it('places other enemies, and bishops against other champions, on either colour', () => {
    const colours = (piece: EnemyType, champion: ChampionType) =>
      new Set(
        Array.from({ length: 200 }, () =>
          colourOf(spawnSquareFor(piece, board({}), 'd4', champion)!),
        ),
      )
    expect(colours('n', 'b').size).toBe(2)
    expect(colours('b', 'q').size).toBe(2)
  })

  it('brings the bishop champion back on the colour it was eaten on', () => {
    // Back on the other colour, every enemy bishop already placed would be out
    // of its reach, and every later one on its old colour too.
    for (let i = 0; i < 200; i += 1) {
      const square = respawnSquare(board({ h8: 'n' }), 'b', 'e4')!
      expect(colourOf(square)).toBe(colourOf('e4'))
    }
  })

  it('brings any other champion back on either colour', () => {
    const colours = new Set(
      Array.from({ length: 200 }, () => colourOf(respawnSquare(board({ h8: 'n' }), 'q', 'e4')!)),
    )
    expect(colours.size).toBe(2)
  })
})

describe('huntPlacement', () => {
  it('sets every enemy down in black and the champion in white, square for square', () => {
    // Read back by the board's own FEN reader, itself held to chess.js.
    const enemies = board({ a8: 'q', h1: 'p', e5: 'n', e4: 'r', b7: 'b' })
    const pieces = piecesOf(huntPlacement('b', 'd4', enemies))
    expect(pieces.size).toBe(enemies.size + 1)
    expect(pieces.get('d4')).toEqual({ type: 'b', color: 'w' })
    for (const [square, type] of enemies) {
      expect(pieces.get(square as never), square).toEqual({ type, color: 'b' })
    }
  })

  it('leaves the champion out while it is eaten', () => {
    const enemies = board({ c3: 'p' })
    expect(huntPlacement('q', null, enemies)).toBe('8/8/8/8/8/2p5/8/8')
  })

  it('writes an empty rank, and runs of empty squares, as a FEN does', () => {
    expect(huntPlacement('r', 'h8', board({ a8: 'p' }))).toBe('p6R/8/8/8/8/8/8/8')
  })
})
