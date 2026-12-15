import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ENGINE_LEVELS } from '@/engine/levels'
import LandingPage from '@/features/home/LandingPage'
import { MODES } from '@/features/home/modes'
import { COACH_PROPOSAL, SAMPLE_GAME, moveNumber } from '@/features/home/sampleGame'
import { MOVE_QUALITY, MOVE_QUALITY_ORDER } from '@/utils/evaluation'
import { FIGURINES } from '@/utils/notation'
import { ROUTES } from '@/routes'

// The diagram's board is fetched once the page has loaded. Not here: these
// tests read the page's words, and a board arriving mid-test would load
// chessground into jsdom outside any act().
vi.mock('@/hooks/useAfterLoad', () => ({ useAfterLoad: () => false }))

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )
}

describe('LandingPage', () => {
  it('quotes the ladder that actually ships', () => {
    // The home page advertised "cinq niveaux, de 800 a 2200 Elo" for two
    // releases after the ladder had six levels with measured figures, because
    // the numbers were prose. They are derived here, so this fails if anyone
    // writes them back in by hand.
    renderLanding()

    const floor = ENGINE_LEVELS[0]!.elo
    const ceiling = ENGINE_LEVELS[ENGINE_LEVELS.length - 1]!.elo

    // Match the figures in their sentence, not the whole paragraph: a copy edit
    // around them should not fail this, a wrong number should.
    expect(
      screen.getByText(
        new RegExp(`propose ${ENGINE_LEVELS.length} adversaires, de ${floor} .+ ${ceiling} Elo`),
      ),
    ).toBeInTheDocument()

    // And every level is listed with its own measured figure, marked
    // approximate with the same "~" the battle setup uses.
    for (const level of ENGINE_LEVELS) {
      expect(screen.getByText(level.label)).toBeInTheDocument()
      expect(screen.getByText(`~${level.elo} Elo`)).toBeInTheDocument()
    }
  })

  it('shows every grading tier with its symbol', () => {
    // The coach section is the in-app legend's twin: same tiers, same marks,
    // same source. Every tier defined in MOVE_QUALITY must appear here, in the
    // MOVE_QUALITY_ORDER order — a tier added to one and forgotten in the other
    // fails this.
    renderLanding()

    const legend = screen.getByRole('list', { name: 'Barème de notation des coups' })
    const rows = within(legend).getAllByRole('listitem')
    expect(rows).toHaveLength(Object.keys(MOVE_QUALITY).length)

    rows.forEach((row, index) => {
      const meta = MOVE_QUALITY[MOVE_QUALITY_ORDER[index]!]
      expect(within(row).getByText(meta.symbol)).toBeInTheDocument()
      expect(within(row).getByText(meta.label)).toBeInTheDocument()
    })
  })

  it('offers a route into every mode', () => {
    // A mode dropped from the shared list would quietly vanish from the front
    // door.
    renderLanding()

    for (const mode of MODES) {
      const link = screen.getByRole('link', { name: new RegExp(mode.title) })
      expect(link).toHaveAttribute('href', ROUTES[mode.route])
    }
  })

  it('leads with the two calls to action', () => {
    renderLanding()

    expect(screen.getByRole('link', { name: 'Essayer le coach' })).toHaveAttribute('href', '/coach')
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute(
      'href',
      '/register',
    )
  })

  it('styles those two with the button', () => {
    renderLanding()

    const primary = screen.getByRole('link', { name: 'Essayer le coach' })
    const secondary = screen.getByRole('link', { name: 'Créer un compte' })

    // They were two hand-written class strings carrying a comment that admitted
    // as much: "styled to match the primary Button without being one". They are
    // the Button now, lent to the links through asChild.
    expect(primary).toHaveAttribute('data-variant', 'primary')
    expect(primary.closest('button')).toBeNull()
    expect(secondary).toHaveAttribute('data-variant', 'secondary')
  })

  it('prints its sample game in figurines, with the grades said in words', () => {
    renderLanding()

    const game = screen.getByText(/^1\./, { selector: 'p' })
    // No English piece letter reaches the page, and the knight is drawn.
    expect(game).not.toHaveTextContent(/[KQRBN][a-h1-8x]/)
    expect(game).toHaveTextContent(FIGURINES.N)
    // The signs are hidden from assistive tech, so each grade is also written.
    for (const quality of ['excellent', 'mistake'] as const) {
      expect(game).toHaveTextContent(MOVE_QUALITY[quality].label.toLowerCase())
    }
  })

  it('captions its diagram from the sample game', () => {
    // The caption quoted "5…♞xd5" and "6.♞xf7" by hand, beside a game held as
    // data: a different game would have kept the old caption.
    const { container } = renderLanding()
    const caption = container.querySelector('figcaption')!
    const last = SAMPLE_GAME.length - 1
    expect(caption).toHaveTextContent(last % 2 === 0 ? 'Les Noirs jouent' : 'Les Blancs jouent')
    expect(caption).toHaveTextContent(`noté ${moveNumber(last)}`)
    expect(caption).toHaveTextContent(MOVE_QUALITY[SAMPLE_GAME[last]!.grade!].label.toLowerCase())
    expect(caption).toHaveTextContent(`propose ${moveNumber(last + 1)}`)
    expect(caption).toHaveTextContent(COACH_PROPOSAL.san.slice(1))
  })

  it('counts modes and tiers nowhere in its static prose', () => {
    // The home page said "cinq niveaux" for two releases after there were six,
    // because the count was prose. The mode and grading sections are written to
    // state no count of their own — "Les modes de jeu", not "Quatre façons";
    // "du meilleur coup à la gaffe", not "sur sept niveaux" — so there is
    // nothing to drift. The only count on the page is the hero's, derived from
    // ENGINE_LEVELS.length and covered by the ladder test above.
    renderLanding()

    for (const forbidden of [
      /quatre\s+(façons|modes)/i,
      /\d+\s+modes/i,
      /sept\s+niveaux/i,
      /\d+\s+niveaux\s+de\s+notation/i,
      /sur\s+sept/i,
    ]) {
      expect(document.body.textContent ?? '').not.toMatch(forbidden)
    }
  })
})
