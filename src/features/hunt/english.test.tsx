import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Session } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChampionType } from '@/features/hunt/board'
import HuntPage from '@/features/hunt/HuntPage'
import { HUNT_MESSAGES } from '@/features/hunt/messages'
import { addScore, STARTING_LIVES, type Encouragement } from '@/features/hunt/scoring'
import SquareInput from '@/features/hunt/SquareInput'
import type { HuntGame } from '@/features/hunt/useHuntGame'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'
import { frenchIn } from '@/test/frenchIn'

// What the board says to a screen reader is translated with the other boards.
vi.mock('@/features/hunt/HuntBoard', () => ({ default: () => null }))

type Answer = { data: unknown; error: { message: string } | null }
const rpc = vi.hoisted(() => vi.fn<(name: string, args?: unknown) => Promise<Answer>>())
vi.mock('@/lib/supabase', () => ({ supabase: { rpc }, isSupabaseConfigured: true }))

let game: HuntGame
vi.mock('@/features/hunt/useHuntGame', () => ({ useHuntGame: () => game }))

function round(overrides: Partial<HuntGame> = {}): HuntGame {
  return {
    phase: 'playing',
    champion: 'q',
    championSquare: 'd4',
    enemies: new Map([['f6', 'b']]),
    timeLeftMs: 8_000,
    lives: 1,
    score: 120,
    captures: 4,
    combo: 3,
    threats: ['f6'],
    isRespawning: false,
    moves: ['d5'],
    start: vi.fn(),
    moveTo: () => true,
    reset: vi.fn(),
    ...overrides,
  }
}

const ok = (data: unknown): Answer => ({ data, error: null })
const refused = (message: string): Answer => ({ data: null, error: { message } })

describe.each(LOCALES)('The Piece Hunt, in %s', (locale) => {
  const t = HUNT_MESSAGES[locale]

  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: HTMLElement) => {
    expect(container.textContent?.trim()).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  const page = (): ReactNode => (
    <LocaleProvider locale={locale as Locale}>
      <MemoryRouter>
        <HuntPage />
      </MemoryRouter>
    </LocaleProvider>
  )

  beforeEach(() => {
    rpc.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    useAuthStore.setState({ session: null })
    useProgressionStore.getState().reset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.documentElement.lang = 'fr'
  })

  it('says the champions to choose from', () => {
    game = round({ phase: 'setup', champion: null })
    const { container } = render(page())
    for (const champion of ['q', 'r', 'b', 'n'] as ChampionType[]) {
      expect(screen.getByText(t.champions[champion].moves)).toBeInTheDocument()
    }
    check(container)
  })

  it('says a round in play, in danger and out of danger', () => {
    game = round()
    const view = render(page())
    expect(screen.getByText(t.inDanger)).toBeInTheDocument()
    expect(screen.getByLabelText(t.livesLeft(1))).toBeInTheDocument()
    check(view.container)

    game = round({ threats: [], lives: STARTING_LIVES })
    view.rerender(page())
    expect(screen.getByText(t.champions.q.tagline)).toBeInTheDocument()
    check(view.container)
  })

  it('says a round over to a guest, with the scores kept on this device', () => {
    useProgressionStore.getState().setHuntScores((board) =>
      addScore(board, {
        champion: 'q',
        score: 300,
        captures: 9,
        playedAt: '2026-12-01T10:00:00Z',
      }),
    )
    game = round({ phase: 'over' })
    const { container } = render(page())
    expect(screen.getByRole('link', { name: t.guestLink })).toBeInTheDocument()
    check(container)
  })

  it('says a refused score and a round the server never opened', async () => {
    useAuthStore.setState({ session: { user: { id: 'player-1' } } as Session })
    rpc
      .mockImplementationOnce(async () => ok('round-1'))
      .mockImplementationOnce(async () => refused('network down'))
    game = round({ phase: 'setup', champion: null })
    const view = render(page())
    await userEvent.click(screen.getByRole('button', { name: new RegExp(t.champions.q.name) }))
    game = round({ phase: 'over' })
    view.rerender(page())
    expect(await screen.findByText(t.sendFailed)).toBeInTheDocument()
    check(view.container)
    view.unmount()

    rpc.mockReset()
    rpc.mockImplementation(async () => refused('rate limited'))
    game = round({ phase: 'setup', champion: null })
    const again = render(page())
    await userEvent.click(screen.getByRole('button', { name: new RegExp(t.champions.q.name) }))
    game = round({ phase: 'over' })
    again.rerender(page())
    await waitFor(() => expect(screen.getByText(t.unfiled)).toBeInTheDocument())
    check(again.container)
  })

  it.each(['first-steps', 'new-best', 'close', 'keep-going'] satisfies Encouragement[])(
    'says the closing line %s in its own words',
    (line) => {
      const element = document.createElement('p')
      element.textContent = t.encouragements[line]
      expect(element.textContent).toBeTruthy()
      // Not every French line carries a sign the detector knows, so the control
      // here is that the English differs from it.
      if (locale === 'en') {
        expect(frenchIn(element)).toEqual([])
        expect(t.encouragements[line]).not.toBe(HUNT_MESSAGES.fr.encouragements[line])
      }
    },
  )

  it('says what the keyboard field answers', async () => {
    const user = userEvent.setup()
    const input = (championSquare: string | null) => (
      <LocaleProvider locale={locale as Locale}>
        <SquareInput moves={['c6']} championSquare={championSquare} onMove={() => true} />
      </LocaleProvider>
    )
    const view = render(input('d4'))
    const field = screen.getByRole('textbox', { name: t.keyboard.label })
    /** The sentence under the field, its non-breaking spaces made plain. */
    const plain = (text: string) => text.replace(/\s+/g, ' ')
    const said = () => plain(screen.getByText(/./, { selector: '[aria-live]' }).textContent!)
    const answer = async (text: string) => {
      await user.clear(field)
      await user.type(field, `${text}{Enter}`)
    }

    await answer('z9')
    expect(said()).toBe(plain(t.keyboard.notASquare('z9')))
    check(view.container)

    await answer('a1')
    expect(said()).toBe(t.keyboard.unreachable('a1'))
    check(view.container)

    view.rerender(input(null))
    await act(async () => answer('c6'))
    expect(said()).toBe(t.keyboard.reappearing)
    check(view.container)
  })
})
