import { act, fireEvent, render, screen } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import PhotoPicker from '@/features/profile/PhotoPicker'
import ProfilePage from '@/features/profile/ProfilePage'
import SettingsPage from '@/features/profile/SettingsPage'
import UsernameForm from '@/features/profile/UsernameForm'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { PHOTO_MESSAGES } from '@/lib/photo'
import { useAuthStore } from '@/store/useAuthStore'
import { frenchIn } from '@/test/frenchIn'

vi.mock('@/lib/supabase', async () => {
  const actual = await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase')
  return { ...actual, isSupabaseConfigured: true }
})

const PLAYER = {
  id: 'player-1',
  username: 'player',
  avatar_piece: 'n' as const,
  photo_path: null,
  created_at: '2026-11-18T10:00:00Z',
}

const initialState = useAuthStore.getState()

beforeEach(() => {
  useAuthStore.setState(initialState, true)
  useAuthStore.setState({
    isReady: true,
    session: { user: { id: PLAYER.id } } as Session,
    profile: PLAYER,
    error: null,
    deleteError: null,
  })
})

describe.each(LOCALES)('The profile, in %s', (locale) => {
  const t = PROFILE_MESSAGES[locale]

  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: Element) => {
    expect(container.textContent?.trim()).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  const renderIn = (node: ReactNode) =>
    render(
      <LocaleProvider locale={locale}>
        <MemoryRouter>{node}</MemoryRouter>
      </LocaleProvider>,
    )

  it('says a signed-in player’s page', () => {
    const { container } = renderIn(<ProfilePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(PLAYER.username)
    check(container)
  })

  it('says that a username is a placeholder', () => {
    const id = '750d54aa-0000-4000-8000-000000000000'
    useAuthStore.setState({ profile: { ...PLAYER, id, username: 'joueur750d54' } })
    const { container } = renderIn(<ProfilePage />)
    expect(screen.getByText(t.placeholderUsername)).toBeInTheDocument()
    check(container)
  })

  it('says the settings, the deletion asked for and refused', () => {
    const { container } = renderIn(<SettingsPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t.settings.title)
    // The language switch names each language in itself, French included.
    container.querySelector('a[lang="fr"]')?.remove()
    check(container)

    fireEvent.click(screen.getByRole('button', { name: t.deleteAccount }))
    act(() => useAuthStore.setState({ deleteError: 'photo' }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.deleteErrors.photo)
    check(container)
  })

  it('says a guest’s settings', () => {
    useAuthStore.setState({ session: null, profile: null })
    const { container } = renderIn(<SettingsPage />)
    expect(screen.getByText(t.guest)).toBeInTheDocument()
    container.querySelector('a[lang="fr"]')?.remove()
    check(container)
  })

  it('says a guest’s page', () => {
    useAuthStore.setState({ session: null, profile: null })
    const { container } = renderIn(<ProfilePage />)
    expect(screen.getByText(t.guest)).toBeInTheDocument()
    check(container)
  })

  it('says a name the database refused', async () => {
    useAuthStore.setState({
      checkUsername: vi.fn().mockResolvedValue('available'),
      updateProfile: vi.fn().mockImplementation(async () => {
        useAuthStore.setState({ error: 'unknown' })
        return false
      }),
    })
    const { container } = renderIn(<UsernameForm current="player" />)
    fireEvent.change(screen.getByLabelText(t.username.label), { target: { value: 'another' } })
    fireEvent.click(screen.getByRole('button', { name: t.username.save }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      ACCOUNT_MESSAGES[locale].errors.unknown,
    )
    check(container)
  })

  it('says a photo the check turned down', async () => {
    useAuthStore.setState({ removePhoto: vi.fn().mockResolvedValue('refused') })
    const { container } = renderIn(<PhotoPicker photoPath="player-1/photo.jpg" />)
    fireEvent.click(screen.getByRole('button', { name: t.photo.remove }))
    expect(await screen.findByRole('alert')).toHaveTextContent(PHOTO_MESSAGES[locale].refused)
    check(container)
  })
})
