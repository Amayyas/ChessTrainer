import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HuntPage from '@/features/hunt/HuntPage'
import { useAuthStore } from '@/store/useAuthStore'

/**
 * Whether a signed-in player's round reaches the worldwide leaderboard, and
 * whether the page says so truthfully. It used to promise that a refused score
 * "sera renvoyé à la prochaine manche", which nothing did, and to say nothing
 * at all when the round could not be opened on the server.
 */

type Answer = { data: unknown; error: { message: string } | null }

const rpc = vi.hoisted(() => vi.fn<(name: string, args?: unknown) => Promise<Answer>>())

vi.mock('@/lib/supabase', () => ({ supabase: { rpc }, isSupabaseConfigured: true }))

/** The round as the page sees it; the arcade rules are not what is under test. */
const round = vi.hoisted(() => ({
  phase: 'setup' as 'setup' | 'playing' | 'over',
  champion: null as 'q' | null,
}))

vi.mock('@/features/hunt/useHuntGame', () => ({
  useHuntGame: () => ({
    phase: round.phase,
    champion: round.champion,
    score: 120,
    captures: 4,
    combo: 0,
    lives: 3,
    timeLeftMs: 0,
    championSquare: 'd4',
    enemies: new Map(),
    moves: [],
    threats: [],
    isRespawning: false,
    start: (champion: 'q') => {
      round.phase = 'playing'
      round.champion = champion
    },
    moveTo: () => {},
    reset: () => {
      round.phase = 'setup'
    },
  }),
}))

const ok = (data: unknown): Answer => ({ data, error: null })
const refused = (message: string): Answer => ({ data: null, error: { message } })

const signIn = () =>
  act(() => useAuthStore.setState({ session: { user: { id: 'player-1' } } as Session }))

function renderPage() {
  const view = render(
    <MemoryRouter>
      <HuntPage />
    </MemoryRouter>,
  )
  return {
    ...view,
    refresh: () =>
      view.rerender(
        <MemoryRouter>
          <HuntPage />
        </MemoryRouter>,
      ),
  }
}

/** Picks the queen, then ends the round. */
async function playRound(refresh: () => void) {
  await userEvent.click(screen.getByRole('button', { name: /Dame/ }))
  refresh()
  round.phase = 'over'
  refresh()
}

const submissions = () => rpc.mock.calls.filter(([name]) => name === 'submit_hunt_score')

beforeEach(() => {
  round.phase = 'setup'
  round.champion = null
  rpc.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  useAuthStore.setState({ session: null })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('HuntPage and the worldwide leaderboard', () => {
  it('files the round with the id the server opened it under', async () => {
    rpc.mockImplementation(async (name) => (name === 'start_hunt_round' ? ok('round-1') : ok(null)))
    signIn()
    const { refresh } = renderPage()

    await playRound(refresh)

    await waitFor(() => expect(submissions()).toHaveLength(1))
    expect(submissions()[0]![1]).toMatchObject({ p_round: 'round-1', p_score: 120 })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('offers to send a refused score again, under the same round, and stops saying so once it went', async () => {
    rpc
      .mockImplementationOnce(async () => ok('round-1'))
      .mockImplementationOnce(async () => refused('network down'))
      .mockImplementationOnce(async () => ok(null))
    signIn()
    const { refresh } = renderPage()

    await playRound(refresh)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Ce score n’a pas pu être envoyé au classement mondial')
    // The old copy promised a resend on the next round that nothing performed.
    expect(alert).not.toHaveTextContent('prochaine manche')

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer l’envoi' }))

    await waitFor(() => expect(submissions()).toHaveLength(2))
    expect(submissions()[1]![1]).toMatchObject({ p_round: 'round-1', p_score: 120 })
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('says the round will not be on the leaderboard when it could not be opened', async () => {
    rpc.mockImplementation(async () => refused('rate limited'))
    signIn()
    const { refresh } = renderPage()

    await playRound(refresh)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ne figurera pas au classement mondial',
    )
    expect(submissions()).toHaveLength(0)
  })

  it('says so too when the session only arrived once the round had started', async () => {
    rpc.mockImplementation(async () => ok('round-1'))
    const { refresh } = renderPage()

    await userEvent.click(screen.getByRole('button', { name: /Dame/ }))
    refresh()
    signIn()
    round.phase = 'over'
    refresh()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ne figurera pas au classement mondial',
    )
    expect(submissions()).toHaveLength(0)
  })
})
