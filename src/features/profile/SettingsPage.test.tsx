import type { Session } from '@supabase/supabase-js'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Footer from '@/components/Layout/Footer'
import SettingsPage from '@/features/profile/SettingsPage'
import { useEditionStore } from '@/features/theme/edition'
import LocaleProvider from '@/i18n/LocaleProvider'
import { PATHS } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { useBoardStore } from '@/store/useBoardStore'

vi.mock('@/lib/supabase', async (original) => ({
  ...(await original<typeof import('@/lib/supabase')>()),
  isSupabaseConfigured: true,
}))

const initialAuth = useAuthStore.getState()

beforeEach(() => {
  useEditionStore.setState({ edition: 'auto' })
  useBoardStore.setState({ squares: 'hatched' })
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

const show = () =>
  render(
    <LocaleProvider locale="fr">
      <MemoryRouter initialEntries={[PATHS.fr.settings]}>
        <SettingsPage />
        <Footer />
      </MemoryRouter>
    </LocaleProvider>,
  )

const parts = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)

describe('SettingsPage', () => {
  it('gives a player every part, the deletion last', () => {
    show()
    expect(parts()).toEqual(['Identité', 'Affichage', 'Session', 'Suppression'])
  })

  it('gives a guest the display, and nothing to leave or delete', () => {
    useAuthStore.setState({ session: null, profile: null })
    show()
    expect(parts()).toEqual(['Identité', 'Affichage'])
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toBeInTheDocument()
  })

  it('never takes a signed-in player whose profile is loading for a guest', () => {
    useAuthStore.setState({ profile: null })
    show()
    expect(screen.getByText('Chargement de votre compte…')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Créer un compte' })).toBeNull()
  })

  it('deletes the account only once its username is typed out', async () => {
    const deleteAccount = vi.fn().mockResolvedValue(true)
    useAuthStore.setState({ deleteAccount })
    show()
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    const confirm = screen.getByRole('button', { name: 'Supprimer définitivement' })
    const field = screen.getByRole('textbox', { name: /pour confirmer/ })

    await userEvent.type(field, 'playe')
    expect(confirm).toBeDisabled()
    await userEvent.type(field, 'r')
    await userEvent.click(confirm)
    expect(deleteAccount).toHaveBeenCalledOnce()
  })

  it('changes the edition, and the footer’s choice with it', async () => {
    show()
    const edition = within(screen.getByRole('group', { name: 'Édition' }))
    await userEvent.click(edition.getByRole('radio', { name: 'Soir' }))
    expect(useEditionStore.getState().edition).toBe('night')
    for (const choice of screen.getAllByRole('radio', { name: 'Soir' }))
      expect(choice).toBeChecked()
  })

  it('changes the dark squares, and keeps one chosen when pressed again', async () => {
    show()
    const plain = screen.getByRole('radio', { name: 'Unies' })
    await userEvent.click(plain)
    await userEvent.click(plain)
    expect(useBoardStore.getState().squares).toBe('plain')
  })

  it('leads to the same page in the other language', () => {
    show()
    const display = within(screen.getByRole('region', { name: 'Affichage' }))
    expect(display.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      PATHS.en.settings,
    )
    expect(display.getByRole('link', { name: 'Français' })).toHaveAttribute('aria-current', 'true')
  })
})
