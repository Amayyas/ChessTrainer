import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import CoachPage from '@/features/coach/CoachPage'
import CoachSays from '@/features/coach/CoachSays'
import type { Reason } from '@/features/coach/commentary'
import GameSummary from '@/features/coach/GameSummary'
import LichessImport from '@/features/coach/LichessImport'
import { LichessImportError } from '@/features/coach/lichess'
import { COACH_MESSAGES } from '@/features/coach/messages'
import OpeningNote from '@/features/coach/OpeningNote'
import type { Merit } from '@/features/coach/strategy'
import { readOpening } from '@/features/coach/openings'
import { SHARE_MESSAGES } from '@/features/share/messages'
import ShareDiagram from '@/features/share/ShareDiagram'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { frenchIn } from '@/test/frenchIn'
import type { Square } from '@/utils/chess'

// chessground draws on a real canvas of squares; what is said around it is
// what is read here.
vi.mock('@lichess-org/chessground', () => ({
  Chessground: () => ({ set: () => {}, selectSquare: () => {}, destroy: () => {} }),
}))

const fetchRecentGames = vi.fn()
vi.mock('@/features/coach/lichess', async (original) => ({
  ...(await original<typeof import('@/features/coach/lichess')>()),
  fetchRecentGames: (...args: unknown[]) => fetchRecentGames(...args),
}))

// The image needs a canvas; the words it is drawn with are diagramLayout's,
// tested there. What is read here is what the button says around it.
const renderDiagram = vi.fn()
const shareImage = vi.fn()
vi.mock('@/features/share/renderDiagram', () => ({ renderDiagram }))
vi.mock('@/features/share/shareImage', () => ({ shareImage }))

const ITALIAN = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Kf1 Nf6'

describe.each(LOCALES)('The coach, in %s', (locale) => {
  const t = COACH_MESSAGES[locale]

  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: Element) => {
    expect(container.textContent?.trim()).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  /** A phrase on its own, read as a page would show it. */
  const checkPhrase = (text: string) => {
    const p = document.createElement('p')
    p.textContent = text
    check(p)
  }

  const renderIn = (node: ReactNode, state?: unknown) =>
    render(
      <LocaleProvider locale={locale}>
        <MemoryRouter initialEntries={[{ pathname: '/coach', state }]}>{node}</MemoryRouter>
      </LocaleProvider>,
    )

  beforeEach(() => {
    fetchRecentGames.mockReset()
    renderDiagram.mockReset().mockResolvedValue(new Blob(['png']))
    shareImage.mockReset().mockResolvedValue('downloaded')
  })

  it('says the page, a game in progress', () => {
    const { container } = renderIn(<CoachPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t.title)
    check(container)
  })

  it('says the free analysis, and a FEN it refuses', () => {
    const { container } = renderIn(<CoachPage />)
    fireEvent.click(screen.getByRole('radio', { name: t.modes.analysis }))
    fireEvent.change(screen.getByLabelText(t.fenLabel), { target: { value: 'not a fen' } })
    fireEvent.click(screen.getByRole('button', { name: t.load }))
    expect(screen.getByText(t.invalidFen)).toBeInTheDocument()
    check(container)
  })

  it('says a game under review, its opening and where it left theory', async () => {
    const { container } = renderIn(<CoachPage />, { pgn: ITALIAN })
    fireEvent.click(screen.getByRole('button', { name: t.toEnd }))
    const opening = await screen.findByRole('region', { name: t.opening.heading })
    expect(opening).toHaveTextContent(t.opening.leftTheory('4.'))
    // The book's name in the reader's language. Checked against the book
    // rather than the detector: an opening name in French need carry no
    // accent and none of its little words.
    const replay = new Chess()
    replay.loadPgn(ITALIAN)
    const { name } = readOpening(replay.history({ verbose: true }))!.opening
    expect(name.en).not.toBe(name.fr)
    expect(opening).toHaveTextContent(name[locale])
    check(container)
  })

  it('says a reading still in theory, the opening named in the reader’s language', () => {
    const { container } = renderIn(
      <OpeningNote
        reading={{
          opening: {
            eco: 'C50',
            name: { fr: 'Partie italienne, Giuoco Piano', en: 'Italian Game: Giuoco Piano' },
          },
          exitPly: null,
        }}
        sanMoves={['e4', 'e5']}
      />,
    )
    expect(screen.getByText(t.opening.inTheory)).toBeInTheDocument()
    check(container)
  })

  it('sums a finished game up, its counts in the language’s own plural', () => {
    const { container } = renderIn(
      <GameSummary
        summary={{
          accuracyWhite: 91.2,
          accuracyBlack: null,
          inaccuracies: 0,
          mistakes: 1,
          blunders: 2,
          isComplete: true,
          bestMove: { san: 'Nf3', index: 2, color: 'w' },
        }}
        statusLabel=""
      />,
    )
    // English counts nothing as plural; French keeps the singular up to one.
    expect(screen.getByText(locale === 'en' ? '0 inaccuracies' : '0 imprécision')).toBeVisible()
    expect(screen.getByText(locale === 'en' ? '1 mistake' : '1 erreur')).toBeVisible()
    expect(screen.getByText(locale === 'en' ? '2 blunders' : '2 gaffes')).toBeVisible()
    check(container)
  })

  it('says every reason the coach can give, and the grade when it has none', () => {
    const merits = [
      { kind: 'castles' },
      { kind: 'develops', piece: 'b' },
      { kind: 'centre' },
      { kind: 'passedPawn', square: 'd5' },
      { kind: 'openFile', file: 'e' },
    ] satisfies Merit[]
    const trade = { won: { p: 2 }, lost: { q: 1, n: 1 } }
    // Keyed by kind, so a reason added without a line here fails to compile.
    const reasons: Record<Exclude<Reason['kind'], Merit['kind']>, Reason> = {
      mates: { kind: 'mates' },
      allowsMate: { kind: 'allowsMate', moves: 2 },
      hastensMate: { kind: 'hastensMate', moves: 2 },
      missesMate: { kind: 'missesMate', moves: 1 },
      slowsMate: { kind: 'slowsMate', moves: 3 },
      loses: { kind: 'loses', ...trade },
      missesGain: { kind: 'missesGain', ...trade },
      wins: { kind: 'wins', ...trade },
      recaptures: { kind: 'recaptures' },
      missesRecapture: { kind: 'missesRecapture' },
      promotes: { kind: 'promotes' },
      allowsPromotion: { kind: 'allowsPromotion' },
      missesPromotion: { kind: 'missesPromotion' },
      losesCastling: { kind: 'losesCastling' },
      losesEdge: { kind: 'losesEdge' },
      givesEdge: { kind: 'givesEdge' },
      instead: { kind: 'instead', merit: { kind: 'castles' } },
    }
    const said = [
      ...Object.values(reasons),
      ...merits,
      ...merits.map((merit): Reason => ({ kind: 'instead', merit })),
    ].map((reason) => t.says.reason(reason))
    for (const phrase of [...said, ...Object.values(t.says.unexplained)]) {
      expect(phrase).toMatch(/^[A-ZÉ].*\.$/)
      expect(phrase).not.toMatch(/undefined|\[object/)
    }
    checkPhrase([...said, ...Object.values(t.says.unexplained)].join(' '))
    expect(t.says.reason(reasons.loses)).toBe(
      locale === 'en'
        ? 'This move loses a queen and a knight for two pawns.'
        : 'Ce coup perd une dame et un cavalier contre deux pions.',
    )
  })

  it('names the side castled to, check or not', () => {
    const side = (san: string, to: Square) =>
      t.says.bestInWords({ san, piece: 'k', from: 'e1', to }, '')
    expect(side('O-O+', 'g1')).toBe(side('O-O', 'g1'))
    expect(side('O-O-O+', 'c1')).toBe(side('O-O-O', 'c1'))
    expect(side('O-O', 'g1')).not.toBe(side('O-O-O', 'c1'))
  })

  it('stops the game on a blunder, and names the better move only when asked', () => {
    const decision = { takeBack: vi.fn(), showBest: vi.fn(), playOn: vi.fn() }
    const says = (isBestShown: boolean) => (
      <LocaleProvider locale={locale}>
        <CoachSays
          comment={{
            san: 'Nxe5',
            before: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
            quality: 'blunder',
            reason: { kind: 'loses', lost: { n: 1 }, won: { p: 1 } },
            reply: 'Nxe5',
            best: { san: 'Bb5', piece: 'b', from: 'f1', to: 'b5' },
          }}
          idle=""
          isBestShown={isBestShown}
          decision={decision}
        />
      </LocaleProvider>
    )
    const { container, rerender } = render(says(false))
    const words = screen.getByRole('status')
    expect(words).not.toHaveTextContent('b5')
    fireEvent.click(screen.getByRole('button', { name: t.says.showBest }))
    expect(decision.showBest).toHaveBeenCalledOnce()
    check(container)

    rerender(says(true))
    expect(words).toHaveTextContent('b5')
    expect(words).toHaveTextContent(`${t.hint.pieces.b}`)
    expect(screen.queryByRole('button', { name: t.says.showBest })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: t.says.takeBack }))
    fireEvent.click(screen.getByRole('button', { name: t.says.playOn }))
    expect(decision.takeBack).toHaveBeenCalledOnce()
    expect(decision.playOn).toHaveBeenCalledOnce()
    check(container)
  })

  it('gives each hint in the reader’s words', () => {
    // Together: "Analyse en cours…" alone carries nothing the detector knows
    // as French, so on its own the French control could not fail.
    checkPhrase(
      [
        t.hint.lookFor(t.hint.pieces.n),
        t.hint.moveFrom(t.hint.somePiece, 'g1'),
        `${t.hint.best} Nf3`,
        t.hint.analysing,
      ].join(' '),
    )
  })

  it('imports from Lichess: a refusal, then a list of games', async () => {
    const user = userEvent.setup()
    const { container } = renderIn(<LichessImport />)
    const field = screen.getByLabelText(t.lichess.username)

    fetchRecentGames.mockRejectedValueOnce(new LichessImportError('unknown'))
    await user.type(field, 'nobody')
    await user.click(screen.getByRole('button', { name: t.lichess.search }))
    expect(await screen.findByText(t.lichess.errors.unknown)).toBeInTheDocument()
    check(container)

    fetchRecentGames.mockResolvedValueOnce([
      {
        id: 'g1',
        white: 'nobody',
        black: 'somebody',
        winner: 'b',
        speed: 'blitz',
        playedAt: new Date(Date.UTC(2026, 10, 18)),
        pgn: '1. e4 e5 *',
      },
    ])
    await user.click(screen.getByRole('button', { name: t.lichess.search }))
    expect(await screen.findByText(/nobody – somebody/)).toBeInTheDocument()
    expect(screen.getByText(new RegExp(t.lichess.results.loss))).toBeInTheDocument()
    check(container)
  })

  it('shares the diagram, and says what became of it', async () => {
    const said = SHARE_MESSAGES[locale]
    const request = {
      fen: '8/8/8/8/8/8/8/k6K w - - 0 1',
      orientation: 'w' as const,
      lastMove: null,
    }
    const { container } = renderIn(<ShareDiagram request={request} />)
    fireEvent.click(screen.getByRole('button', { name: said.button }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(said.said.downloaded))
    expect(renderDiagram).toHaveBeenCalledWith(request, locale)
    expect(shareImage).toHaveBeenCalledWith(expect.any(Blob), said.fileName, said.shareText)
    check(container)
  })
})
