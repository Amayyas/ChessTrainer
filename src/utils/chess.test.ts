import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  canCheckmate,
  createGame,
  describeStatus,
  findKingSquare,
  getGameStatus,
} from '@/utils/chess'

describe('getGameStatus', () => {
  it('reports an ongoing game', () => {
    const status = getGameStatus(new Chess())
    expect(status).toMatchObject({ isOver: false, isCheck: false, winner: null, reason: null })
  })

  it('reports checkmate with the winning side', () => {
    // Black is checkmated (fool's mate), white wins.
    const chess = new Chess('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')
    const status = getGameStatus(chess)
    expect(status.isOver).toBe(true)
    expect(status.reason).toBe('checkmate')
    expect(status.winner).toBe('b')
  })

  it('reports stalemate as a draw', () => {
    const chess = new Chess('k7/8/1Q6/8/8/8/8/7K b - - 0 1')
    const status = getGameStatus(chess)
    expect(status.isOver).toBe(true)
    expect(status.reason).toBe('stalemate')
    expect(status.winner).toBeNull()
  })

  it('reports insufficient material', () => {
    const status = getGameStatus(new Chess('8/8/8/4k3/8/8/4K3/8 w - - 0 1'))
    expect(status.reason).toBe('insufficient')
  })
})

describe('findKingSquare', () => {
  it('locates each king', () => {
    const chess = new Chess()
    expect(findKingSquare(chess, 'w')).toBe('e1')
    expect(findKingSquare(chess, 'b')).toBe('e8')
  })
})

describe('describeStatus', () => {
  it('describes whose turn it is', () => {
    expect(describeStatus(getGameStatus(new Chess()), 'w', 'fr')).toBe('Trait aux blancs')
    expect(describeStatus(getGameStatus(new Chess()), 'w', 'en')).toBe('White to move')
  })

  it('announces checkmate for the winner', () => {
    const chess = new Chess('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')
    expect(describeStatus(getGameStatus(chess), chess.turn(), 'fr')).toBe(
      'Échec et mat — les noirs gagnent',
    )
    expect(describeStatus(getGameStatus(chess), chess.turn(), 'en')).toBe('Checkmate — Black wins')
  })
})

describe('createGame', () => {
  it('returns a game for a valid FEN', () => {
    expect(createGame()).not.toBeNull()
    expect(createGame('8/8/8/4k3/8/8/4K3/8 w - - 0 1')).not.toBeNull()
  })

  it('returns null for an invalid FEN', () => {
    expect(createGame('not-a-fen')).toBeNull()
  })
})

describe('canCheckmate', () => {
  const can = (fen: string, color: 'w' | 'b') => canCheckmate(new Chess(fen), color)

  it('says a lone king can never mate', () => {
    expect(can('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'b')).toBe(false)
  })

  it('says a king and a single minor piece cannot mate a lone king', () => {
    expect(can('4k3/8/8/8/8/8/8/2B1K3 w - - 0 1', 'w')).toBe(false)
    expect(can('4k3/8/8/8/8/8/8/1N2K3 w - - 0 1', 'w')).toBe(false)
  })

  it('lets a single minor piece mate when the other side has men to block its own king', () => {
    // FIDE 6.9 asks whether any legal sequence mates, helped or not.
    expect(can('4k3/4p3/8/8/8/8/8/1N2K3 w - - 0 1', 'w')).toBe(true)
  })

  it('says a pawn, a rook, or two minor pieces can mate', () => {
    expect(can('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'w')).toBe(true)
    expect(can('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'w')).toBe(true)
    expect(can('4k3/8/8/8/8/8/8/1NB1K3 w - - 0 1', 'w')).toBe(true)
  })
})
