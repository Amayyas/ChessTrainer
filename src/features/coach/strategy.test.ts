import { Chess, type Move } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { themeOf } from '@/features/coach/strategy'
import type { MoveQuality } from '@/utils/evaluation'

/** The theme of `played` where the engine wanted `best`, after `setup` or from a FEN. */
function theme(
  position: { setup: string } | { fen: string },
  played: string,
  best: string,
  quality: MoveQuality = 'mistake',
) {
  const at = (san: string): Move => {
    const board = new Chess('fen' in position ? position.fen : undefined)
    if ('setup' in position) for (const move of position.setup.split(' ')) board.move(move)
    return board.move(san)
  }
  return themeOf(at(played), at(best), quality)
}

// Each rule is shown where it speaks and, next to it, where it must not.
describe('themeOf, what a poor move did', () => {
  it('names castling thrown away, and only the last of it', () => {
    const fen = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 20'
    expect(theme({ fen }, 'Kd1', 'O-O')).toEqual({ kind: 'losesCastling' })
    // One rook moved still leaves the other side to castle on.
    expect(theme({ fen }, 'Rb1', 'O-O')).toBeNull()
  })

  it('stays silent when the engine would have done it too', () => {
    const fen = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 20'
    expect(theme({ fen }, 'Kd1', 'Kf1')).toBeNull()
  })
})

describe('themeOf, what a sound move did', () => {
  it('names castling, a piece brought out and a pawn in the centre', () => {
    const castling = { setup: 'e4 e5 Nf3 Nc6 Bc4 Bc5' }
    expect(theme(castling, 'O-O', 'O-O', 'best')).toEqual({ kind: 'castles' })
    expect(theme({ setup: 'e4 e5' }, 'Nf3', 'Nf3', 'best')).toEqual({
      kind: 'develops',
      piece: 'n',
    })
    expect(theme({ setup: 'e4 e5' }, 'd4', 'Nf3', 'good')).toEqual({ kind: 'centre' })
    expect(theme({ setup: 'e4 e5' }, 'h3', 'Nf3', 'good')).toBeNull()
  })

  it('never praises a move it finds fault with', () => {
    expect(theme({ setup: 'e4 e5' }, 'd4', 'Nf3', 'mistake')).toBeNull()
  })

  it('names a pawn that has just passed, not one that had already', () => {
    const fen = '4k3/8/3p4/4P3/8/8/8/4K3 w - - 0 30'
    expect(theme({ fen }, 'e6', 'e6', 'best')).toEqual({ kind: 'passedPawn', square: 'e6' })
    const passed = '4k3/8/8/4P3/8/8/8/4K3 w - - 0 30'
    expect(theme({ fen: passed }, 'e6', 'e6', 'best')).toBeNull()
  })

  it('names a rook that reaches an open file', () => {
    const fen = '4k3/pppp1ppp/8/8/8/8/PPPP1PPP/R5K1 w - - 0 20'
    expect(theme({ fen }, 'Re1+', 'Re1+', 'best')).toEqual({ kind: 'openFile', file: 'e' })
    expect(theme({ fen }, 'Rd1', 'Re1+', 'good')).toBeNull()
  })
})
