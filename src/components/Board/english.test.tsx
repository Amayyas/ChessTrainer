import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Chess } from 'chess.js'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BlindBoard from '@/components/Board/BlindBoard'
import ChessBoard from '@/components/Board/ChessBoard'
import EvalBar from '@/components/Board/EvalBar'
import { BOARD_MESSAGES } from '@/components/Board/messages'
import MoveHistory from '@/components/Board/MoveHistory'
import MoveInput from '@/components/Board/MoveInput'
import PromotionPicker from '@/components/Board/PromotionPicker'
import SquaresToggle from '@/components/Board/SquaresToggle'
import Notation from '@/components/UI/Notation'
import HuntBoard from '@/features/hunt/HuntBoard'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { frenchIn } from '@/test/frenchIn'
import type { Square } from '@/utils/chess'

// chessground draws on a real canvas of squares; what is said around it is
// what is read here.
vi.mock('@lichess-org/chessground', () => ({
  Chessground: () => ({ set: () => {}, selectSquare: () => {}, destroy: () => {} }),
}))

/** A short game, as the pages hand moves over: chess.js's verbose history. */
function game(...sans: string[]) {
  const chess = new Chess()
  for (const san of sans) chess.move(san)
  return { chess, moves: chess.history({ verbose: true }) }
}

const position = (chess: Chess) => ({
  fen: chess.fen(),
  turn: chess.turn(),
  getLegalTargets: (square: Square) => chess.moves({ square, verbose: true }).map((m) => m.to),
  isPromotion: () => false,
})

describe.each(LOCALES)('The boards, in %s', (locale) => {
  const t = BOARD_MESSAGES[locale]

  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: HTMLElement) => {
    expect(container.textContent?.trim() || container.innerHTML).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  const renderIn = (node: ReactNode) =>
    render(<LocaleProvider locale={locale}>{node}</LocaleProvider>)

  afterEach(() => {
    document.documentElement.lang = 'fr'
  })

  it('says the position, and each move as it is played', () => {
    const before = game('e4')
    const after = game('e4', 'e5', 'Nf3')
    const board = (moves: typeof before.moves, fen: string) => (
      <LocaleProvider locale={locale}>
        <ChessBoard
          fen={fen}
          turn="b"
          onMove={() => true}
          getLegalTargets={() => []}
          isPromotion={() => false}
          moves={moves}
        />
      </LocaleProvider>
    )
    const view = render(board(before.moves, before.chess.fen()))
    expect(screen.getByRole('img', { name: t.board })).toBeInTheDocument()
    check(view.container)
    view.rerender(board(after.moves, after.chess.fen()))
    expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toBeTruthy()
    check(view.container)
  })

  it('says what the keyboard field answers', async () => {
    const user = userEvent.setup()
    const { chess } = game()
    const view = renderIn(<MoveInput {...position(chess)} enabled onMove={() => true} />)
    const field = screen.getByRole('textbox', { name: t.keyboard })
    check(view.container)
    for (const typed of ['Zz9', 'e5', '  ']) {
      await user.clear(field)
      await user.type(field, `${typed}{Enter}`)
      check(view.container)
    }
  })

  it('says a field that takes no move, and the move list empty and full', () => {
    const { chess } = game()
    const idle = renderIn(<MoveInput {...position(chess)} enabled={false} onMove={() => true} />)
    check(idle.container)
    idle.unmount()
    const empty = renderIn(<MoveHistory moves={[]} />)
    expect(screen.getByText(t.noMoves)).toBeInTheDocument()
    check(empty.container)
    empty.unmount()
    // Graded, each grade said in words beside its sign: two the French says
    // with an accent, so the control can see them.
    const full = renderIn(
      <MoveHistory moves={['e4', 'e5', 'Nf3']} qualities={['veryGood', 'inaccuracy', null]} />,
    )
    check(full.container)
  })

  it('says a blindfold game, before and after a move', () => {
    const view = renderIn(<BlindBoard moves={[]} turn="w" />)
    check(view.container)
    view.unmount()
    const { moves } = game('e4')
    const played = renderIn(
      <BlindBoard moves={moves.map((move) => ({ ...move, before: move.before }))} turn="b" />,
    )
    expect(screen.getByText(t.blind.lastMove)).toBeInTheDocument()
    check(played.container)
  })

  it('says the evaluation, a mate on the board, and none at all', () => {
    for (const evaluation of [{ cp: 120, mate: null }, { cp: 0, mate: 0 }, null]) {
      const view = renderIn(<EvalBar evaluation={evaluation} />)
      check(view.container)
      view.unmount()
    }
  })

  it('names the pieces a pawn can become, and the plain squares switch', () => {
    const view = renderIn(
      <>
        <PromotionPicker
          square="e8"
          color="white"
          orientation="white"
          onChoose={() => {}}
          onCancel={() => {}}
        />
        <SquaresToggle />
      </>,
    )
    expect(screen.getByRole('group', { name: t.promotion })).toBeInTheDocument()
    check(view.container)
  })

  it('reads a figurine as the letter of its piece', () => {
    const view = renderIn(<Notation san="Nf3" />)
    expect(view.container.querySelector('.sr-only')?.textContent).toBe(locale === 'en' ? 'N' : 'C')
  })

  it('says the Hunt board, in danger and with the champion taken', () => {
    const enemies = new Map([['f6', 'b']] as const)
    const view = renderIn(
      <HuntBoard
        champion="q"
        championSquare="d4"
        enemies={enemies}
        moves={['d5']}
        threats={['f6']}
        onMove={() => true}
      />,
    )
    check(view.container)
    view.unmount()
    const taken = renderIn(
      <HuntBoard
        champion="q"
        championSquare={null}
        enemies={enemies}
        moves={[]}
        threats={[]}
        onMove={() => true}
      />,
    )
    check(taken.container)
  })
})
