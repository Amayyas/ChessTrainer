import { Chess, type Move } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { commentOn } from '@/features/coach/commentary'
import type { PositionInsight } from '@/features/coach/useCoachAnalysis'
import type { MoveQuality } from '@/utils/evaluation'

/** Lines are given in SAN and turned into the UCI the engine reports. */
function toUci(fen: string, line: string): string[] {
  const board = new Chess(fen)
  return line
    .split(' ')
    .filter(Boolean)
    .map((san) => board.move(san).lan)
}

interface Scene {
  /** The moves before the one graded, in SAN. */
  setup?: string
  start?: string
  played: string
  /** The line the engine wanted instead, its first move first. */
  best: string
  /** The line it expects after the move played. */
  after: string
  quality: MoveQuality
  /** White-relative mate distances. */
  mateBefore?: number
  mateAfter?: number
  /** After the best move. */
  mateBest?: number
  /** White-relative scores after the best move and after the one played. */
  cpBest?: number
  cpAfter?: number
}

function comment({ setup = '', start, played, best, after, quality, ...known }: Scene) {
  const board = new Chess(start)
  for (const san of setup.split(' ').filter(Boolean)) board.move(san)
  const previous = board.history({ verbose: true }).at(-1)
  const before = board.fen()
  const move: Move = board.move(played)

  const insights = new Map<string, PositionInsight>()
  const know = (fen: string, line: string, mate: number | undefined, cp = 0) => {
    const pv = toUci(fen, line)
    insights.set(fen, {
      eval: { cp, mate: mate ?? null },
      bestMove: null,
      bestMoveUci: pv[0] ?? null,
      pv,
    })
  }
  know(before, best, known.mateBefore)
  const bestBoard = new Chess(before)
  const [first, ...rest] = best.split(' ')
  bestBoard.move(first!)
  know(bestBoard.fen(), rest.join(' '), known.mateBest, known.cpBest)
  know(move.after, after, known.mateAfter, known.cpAfter)

  return commentOn(
    move,
    quality,
    (fen) => insights.get(fen) ?? { eval: null, bestMove: null, bestMoveUci: null, pv: [] },
    previous,
  )
}

describe('commentOn', () => {
  it('names the knight thrown away for a pawn, the reply, and the better move', () => {
    const said = comment({
      setup: 'e4 e5 Nf3 Nc6',
      played: 'Nxe5',
      best: 'Bb5 a6 Ba4 Nf6',
      after: 'Nxe5 d4 Nc6',
      quality: 'blunder',
    })
    expect(said.reason).toEqual({ kind: 'loses', lost: { n: 1 }, won: { p: 1 } })
    expect(said.reply).toBe('Nxe5')
    expect(said.best).toEqual({ san: 'Bb5', piece: 'b', from: 'f1', to: 'b5' })
  })

  it('does not call an even exchange a loss', () => {
    // 4.Bxc6 dxc6: bishop for knight. The line passes through a position where
    // White is a piece up and one where nothing is settled; neither is said.
    const said = comment({
      setup: 'e4 e5 Nf3 Nc6 Bb5 a6',
      played: 'Bxc6',
      best: 'Ba4 Nf6 O-O',
      after: 'dxc6 O-O Bg4',
      quality: 'inaccuracy',
    })
    expect(said.reason?.kind).not.toBe('loses')
    expect(said.reason?.kind).not.toBe('missesGain')
  })

  it('does not count a piece about to be taken back', () => {
    // The line stops on the recapture: a knight up is not where it settles.
    const said = comment({
      setup: 'e4 e5 Nf3 Nc6 Bb5 a6',
      played: 'Bxc6',
      best: 'Ba4 Nf6 O-O',
      after: 'dxc6',
      quality: 'excellent',
    })
    expect(said.reason).toBeNull()
  })

  it('does not take a check for the end of an exchange', () => {
    // The line stops on the recapture, a check thrown in before it.
    const said = comment({
      start: '3qk3/3p4/2n5/1B6/8/8/6P1/4K3 w - - 0 20',
      played: 'Bxc6',
      best: 'Bxc6 Qh4+ Kf1 dxc6',
      after: 'Qh4+ Kf1 dxc6',
      quality: 'best',
    })
    expect(said.reason?.kind).not.toBe('wins')
  })

  it('reads past its horizon for the capture a last check puts off', () => {
    // The check is the ninth move of the line, the last one counted; the bishop
    // that took the knight just before falls two moves later.
    const line = 'Kf8 Kd1 Kg8 Kd2 Kh8 Ke1 Kg8 Bxc6 Qh4+ Kf1 dxc6 Ke2'
    const said = comment({
      start: '3qk3/p2p4/2n5/1B6/8/8/6P1/R3K3 w - - 0 20',
      played: 'Rxa7',
      best: `Rxa7 ${line}`,
      after: line,
      quality: 'best',
    })
    expect(said.reason).toEqual({ kind: 'wins', won: { p: 1 }, lost: {} })
  })

  it('does not blame a move for material the best one loses as well', () => {
    // White's queen and rook are forked whatever is played.
    const start = '4k3/8/8/8/8/1n6/8/Q2RK3 w - - 0 1'
    const said = comment({
      start,
      played: 'Ke2',
      best: 'Kf2 Nxa1 Rxa1 Kd7',
      after: 'Nxa1 Rxa1 Ke7',
      quality: 'inaccuracy',
    })
    expect(said.reason).toBeNull()
  })

  it('does not announce a loss the best move only trims', () => {
    // The knight falls either way; the pawn is all this move adds to it.
    const said = comment({
      start: '4k3/8/8/8/8/1n5p/6P1/N3K3 w - - 0 1',
      played: 'Kd1',
      best: 'gxh3 Nxa1 Kf2 Nb3',
      after: 'hxg2 Nxb3 g1=Q+ Kd2 Qg5+',
      quality: 'inaccuracy',
    })
    expect(said.reason).toEqual({ kind: 'allowsPromotion' })

    // The rook falls whatever is played, and a pawn with it this way: saying
    // "loses a rook" would blame this move for it.
    const trimmed = comment({
      start: '4k3/8/8/8/7p/1n4P1/8/R3K3 w - - 0 1',
      played: 'Kd1',
      best: 'gxh4 Nxa1 Kf2 Ke7',
      after: 'Nxa1 Ke2 hxg3 Kf3 Ke7',
      quality: 'inaccuracy',
    })
    expect(trimmed.reason).toEqual({
      kind: 'instead',
      merit: { kind: 'passedPawn', square: 'h4' },
    })
  })

  it('claims nothing about material without a line to count along', () => {
    const said = comment({
      setup: 'e4 e5 Nf3 Nc6',
      played: 'Nxe5',
      best: 'Bb5 a6 Ba4 Nf6',
      after: '',
      quality: 'blunder',
    })
    expect(said.reason?.kind).not.toBe('loses')
  })

  it('tells of a piece that was there to win', () => {
    const said = comment({
      start: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1',
      played: 'Ke2',
      best: 'Rxd5 Ke7 Ke2',
      after: 'Nf6 Ke3 Ke7',
      quality: 'blunder',
    })
    expect(said.reason).toEqual({ kind: 'missesGain', won: { n: 1 }, lost: {} })
    // The piece got away: there is no reply to fear, only a chance gone.
    expect(said.reply).toBeNull()
  })

  it('tells of the mate a move lets in, from either side', () => {
    const white = comment({
      setup: 'f3 e5',
      played: 'g4',
      best: 'e4 Nf6',
      after: 'Qh4#',
      quality: 'blunder',
      mateAfter: -1,
    })
    expect(white.reason).toEqual({ kind: 'allowsMate', moves: 1 })
    expect(white.reply).toBe('Qh4#')

    const black = comment({
      setup: 'e4 e5 Qh5 Nc6 Bc4',
      played: 'Nf6',
      best: 'g6 Qf3',
      after: 'Qxf7#',
      quality: 'blunder',
      mateAfter: 1,
    })
    expect(black.reason).toEqual({ kind: 'allowsMate', moves: 1 })
  })

  it('does not blame a move for a mate that was coming anyway', () => {
    const said = comment({
      setup: 'f3 e5',
      played: 'g4',
      best: 'e4 Nf6',
      after: 'Qh4#',
      quality: 'inaccuracy',
      mateBest: -6,
      mateAfter: -1,
    })
    expect(said.reason).toEqual({ kind: 'hastensMate', moves: 1 })
  })

  it('tells a mate missed from a mate only delayed', () => {
    const scene: Scene = {
      setup: 'e4 e5 Qh5 Nc6 Bc4 Nf6',
      played: 'd3',
      best: 'Qxf7#',
      after: 'Nxh5',
      quality: 'blunder',
      mateBefore: 1,
    }
    expect(comment(scene).reason).toEqual({ kind: 'missesMate', moves: 1 })
    expect(comment({ ...scene, quality: 'inaccuracy', mateAfter: 3 }).reason).toEqual({
      kind: 'slowsMate',
      moves: 1,
    })
  })

  it('tells what the best move was for, when nothing falls', () => {
    const scene: Scene = {
      setup: 'e4 e5 Nf3 Nc6 Bc4 Bc5',
      played: 'h4',
      best: 'O-O Nf6 d3',
      after: 'Nf6 d3 d6',
      quality: 'mistake',
    }
    expect(comment(scene).reason).toEqual({ kind: 'instead', merit: { kind: 'castles' } })
    // Bringing a piece out is no advice to someone who has just done so.
    const both = comment({
      ...scene,
      setup: 'e4 e5',
      played: 'Na3',
      best: 'Nf3 Nc6 d4',
      after: 'Nf6 d3 d5',
    })
    expect(both.reason).toBeNull()
  })

  it('tells of an advantage let go or handed over, for either side', () => {
    const quiet: Scene = {
      start: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 30',
      played: 'a3',
      best: 'Kd1 Kd8 Kc1',
      after: 'Kd8 Kd1 Kc8',
      quality: 'mistake',
    }
    expect(comment({ ...quiet, cpBest: 300, cpAfter: 20 }).reason).toEqual({ kind: 'losesEdge' })
    expect(comment({ ...quiet, cpBest: 0, cpAfter: -300 }).reason).toEqual({ kind: 'givesEdge' })
    // Across the line, but barely: nothing changed hands.
    expect(comment({ ...quiet, cpBest: 155, cpAfter: 120 }).reason).toBeNull()
    expect(comment({ ...quiet, cpBest: -120, cpAfter: -155 }).reason).toBeNull()
    // Winning before and still winning: the grade says enough.
    expect(comment({ ...quiet, cpBest: 900, cpAfter: 600 }).reason).toBeNull()

    const black: Scene = {
      ...quiet,
      start: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 b - - 0 30',
      played: 'a6',
      best: 'Kd8 Kd1 Kc8',
      after: 'Kd1 Kd8 Kc1',
    }
    expect(comment({ ...black, cpBest: 0, cpAfter: 300 }).reason).toEqual({ kind: 'givesEdge' })
  })

  it('says a mate is a mate, with nothing better to offer', () => {
    const said = comment({
      setup: 'f3 e5 g4',
      played: 'Qh4#',
      best: 'Qh4#',
      after: '',
      quality: 'best',
    })
    expect(said).toMatchObject({ reason: { kind: 'mates' }, best: null, reply: null })
  })

  it('praises a piece won, and not one merely taken back', () => {
    const won = comment({
      setup: 'e4 e5 Nf3 Nc6 Bc4 Nd4',
      played: 'Nxd4',
      best: 'Nxd4 exd4 O-O',
      after: 'exd4 O-O Nf6',
      quality: 'best',
    })
    // Knight for knight: nothing won.
    expect(won.reason?.kind).not.toBe('wins')

    const free = comment({
      start: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1',
      played: 'Rxd5',
      best: 'Rxd5 Ke7 Ke2',
      after: 'Ke7 Ke2 Ke6',
      quality: 'best',
    })
    expect(free.reason).toEqual({ kind: 'wins', won: { n: 1 }, lost: {} })
    expect(free.best).toBeNull()

    const back = comment({
      setup: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6',
      played: 'dxc6',
      best: 'dxc6 O-O Bg4',
      after: 'O-O Bg4 h3',
      quality: 'best',
    })
    expect(back.reason).toEqual({ kind: 'recaptures' })
  })

  it('says what taking back nets, when the other side gave up more', () => {
    // 1…Qxb7 took a protected pawn: the bishop wins a queen for it.
    const won = comment({
      start: '1q2k3/1P6/8/8/8/5B2/8/4K3 b - - 0 1',
      setup: 'Qxb7',
      played: 'Bxb7',
      best: 'Bxb7 Kd7 Kd2',
      after: 'Kd7 Kd2 Kc7',
      quality: 'best',
    })
    expect(won.reason).toEqual({ kind: 'wins', won: { q: 1 }, lost: { p: 1 } })
  })

  it('says a piece was to be taken back, not that one was free', () => {
    const said = comment({
      setup: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6',
      played: 'h6',
      best: 'dxc6 O-O Bg4',
      after: 'Ba4 b5 Bb3',
      quality: 'blunder',
    })
    expect(said.reason).toEqual({ kind: 'missesRecapture' })

    // The queen that took a protected pawn was there to win, for that pawn.
    const queen = comment({
      start: '1q2k3/1P6/8/8/8/5B2/8/4K3 b - - 0 1',
      setup: 'Qxb7',
      played: 'Kd2',
      best: 'Bxb7 Kd7 Kd2',
      after: 'Kd7 Bg4+ Kc7',
      quality: 'blunder',
    })
    expect(queen.reason).toEqual({ kind: 'missesGain', won: { q: 1 }, lost: { p: 1 } })
  })

  it('says a promotion as one, never as a queen lost by a side that has none', () => {
    const allowed = comment({
      start: '4k3/8/8/8/8/8/R6p/4K3 w - - 0 1',
      played: 'Rb2',
      best: 'Rxh2 Ke7 Kd2',
      after: 'h1=Q+ Kd2 Qd5+',
      quality: 'blunder',
    })
    expect(allowed.reason).toEqual({ kind: 'allowsPromotion' })
    expect(allowed.reply).toBe('h1=Q+')

    const missed = comment({
      start: '7k/P7/8/8/8/8/8/K7 w - - 0 1',
      played: 'Kb2',
      best: 'a8=Q+ Kg7 Qb7+',
      after: 'Kg7 Kc3 Kf6',
      quality: 'blunder',
    })
    expect(missed.reason).toEqual({ kind: 'missesPromotion' })

    const done = comment({
      start: '7k/P7/8/8/8/8/8/K7 w - - 0 1',
      played: 'a8=Q+',
      best: 'a8=Q+ Kg7 Qb7+',
      after: 'Kg7 Qb7+ Kf6',
      quality: 'best',
    })
    expect(done.reason).toEqual({ kind: 'promotes' })
  })
})
