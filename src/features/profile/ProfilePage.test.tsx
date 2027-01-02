import type { Session } from '@supabase/supabase-js'
import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import ProfilePage from '@/features/profile/ProfilePage'
import { BADGES_HASH } from '@/features/progression/badges'
import { MAX_LEVEL, totalXpForLevel } from '@/features/progression/levels'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import { PATHS } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { EMPTY_STATS, useProgressionStore } from '@/store/useProgressionStore'

vi.mock('@/lib/supabase', async (original) => ({
  ...(await original<typeof import('@/lib/supabase')>()),
  isSupabaseConfigured: true,
}))

const initialAuth = useAuthStore.getState()

beforeEach(() => {
  useProgressionStore.getState().reset()
  useAuthStore.setState(initialAuth, true)
  useAuthStore.setState({
    isReady: true,
    session: { user: { id: 'player-1' } } as Session,
    profile: {
      id: 'player-1',
      username: 'player',
      avatar_piece: 'n',
      photo_path: null,
      created_at: '2026-11-18T10:00:00Z',
    },
  })
})

const show = (locale: Locale = 'fr', hash = '') =>
  render(
    <LocaleProvider locale={locale}>
      <MemoryRouter initialEntries={[PATHS[locale].profile + hash]}>
        <ProfilePage />
      </MemoryRouter>
    </LocaleProvider>,
  )

describe('ProfilePage', () => {
  it('shows the player, and changes nothing about the account', () => {
    show()
    expect(screen.getByRole('heading', { level: 1, name: 'player' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('suggests choosing a username until the player has one', () => {
    const suggestion = PROFILE_MESSAGES.fr.placeholderUsername
    const id = '750d54aa-0000-4000-8000-000000000000'
    const named = (username: string) =>
      useAuthStore.setState((state) => ({ profile: { ...state.profile!, id, username } }))

    named('joueur750d54')
    show()
    expect(screen.getByText(suggestion)).toBeInTheDocument()

    act(() => named('joueur750d55'))
    expect(screen.queryByText(suggestion)).toBeNull()
  })

  it.each(LOCALES)('leads to the settings in %s', (locale) => {
    show(locale)
    expect(screen.getByRole('link', { name: /^(Réglages|Settings)$/ })).toHaveAttribute(
      'href',
      PATHS[locale].settings,
    )
  })

  it('leads a guest to the settings too, and invites them', () => {
    useAuthStore.setState({ session: null, profile: null })
    show()
    expect(screen.getByRole('link', { name: 'Réglages' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toBeInTheDocument()
  })

  it('never takes a signed-in player whose profile is loading for a guest', () => {
    useAuthStore.setState({ profile: null })
    show()
    expect(screen.getByText('Chargement de votre compte…')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Créer un compte' })).toBeNull()
  })

  it('opens at the badges when the address names them, and only then', () => {
    const scrolled = vi.fn()
    // jsdom lays nothing out, so it has no scrollIntoView to spy on.
    HTMLElement.prototype.scrollIntoView = function () {
      scrolled(this.textContent)
    }
    const { unmount } = show()
    expect(scrolled).not.toHaveBeenCalled()
    unmount()
    show('fr', BADGES_HASH)
    expect(scrolled).toHaveBeenCalledExactlyOnceWith('Badges')
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  })

  it('claims no share of wins before a game', () => {
    show()
    const figures = within(screen.getByRole('list', { name: 'Vos chiffres par mode' }))
    const [battle, coach] = figures.getAllByRole('listitem')
    expect(battle).toHaveTextContent('0 victoire')
    expect(battle).not.toHaveTextContent('%')
    expect(coach).toHaveTextContent('—')
  })

  it('gives the share of games won', () => {
    useProgressionStore.setState({ stats: { ...EMPTY_STATS, gamesPlayed: 34, gamesWon: 19 } })
    show()
    expect(screen.getByText('34 parties, 56 % gagnées')).toBeInTheDocument()
  })

  it('counts the reviewed games as the badges below do', () => {
    useProgressionStore.setState({ stats: { ...EMPTY_STATS, gamesAnalysed: 10 } })
    show()
    expect(screen.getByText('10 parties analysées')).toBeInTheDocument()
  })

  it('gives the hunt’s best round as a record, not as a total', () => {
    useProgressionStore.setState({
      stats: { ...EMPTY_STATS, bestHuntScore: 340, huntCaptures: 120 },
    })
    show()
    expect(screen.getByText('Record : 340')).toBeInTheDocument()
    expect(screen.getByText('120 pièces capturées')).toBeInTheDocument()
  })

  it('says what the next level takes, until there is none', () => {
    useProgressionStore.setState({ xp: totalXpForLevel(2) - 10 })
    const { unmount } = show()
    expect(screen.getByText(/Encore 10 XP avant le niveau 2/)).toBeInTheDocument()
    unmount()
    useProgressionStore.setState({ xp: totalXpForLevel(MAX_LEVEL) })
    show()
    expect(screen.queryByText(/Encore/)).toBeNull()
  })
})
