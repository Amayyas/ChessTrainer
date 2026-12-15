import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ForgotPasswordPage from '@/features/auth/ForgotPasswordPage'
import LoginPage from '@/features/auth/LoginPage'
import { GUARD_MESSAGES } from '@/features/auth/guardMessages'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import RegisterPage from '@/features/auth/RegisterPage'
import RequireAuth from '@/features/auth/RequireAuth'
import ResetPasswordPage from '@/features/auth/ResetPasswordPage'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { USERNAME_TEXT } from '@/lib/username'
import { useAuthStore } from '@/store/useAuthStore'
import { frenchIn } from '@/test/frenchIn'

// Read through a getter, so one test can show the screens a server-less
// installation gets.
const server = vi.hoisted(() => ({ configured: true }))
vi.mock('@/lib/supabase', async () => {
  const actual = await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase')
  return {
    ...actual,
    get isSupabaseConfigured() {
      return server.configured
    },
  }
})

const initialState = useAuthStore.getState()

/** A sentence as Testing Library reads the page: its non-breaking spaces made plain. */
const plain = (text: string) => text.replace(/\s+/g, ' ')

beforeEach(() => {
  server.configured = true
  useAuthStore.setState(initialState, true)
  useAuthStore.setState({ error: null, session: null, isReady: true, isRecovering: false })
})

describe.each(LOCALES)('The account screens, in %s', (locale) => {
  const t = ACCOUNT_MESSAGES[locale]
  const guard = GUARD_MESSAGES[locale]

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

  it('signs in, and says a refusal', () => {
    useAuthStore.setState({ error: 'credentials' })
    const { container } = renderIn(<LoginPage />)
    expect(screen.getByRole('alert')).toHaveTextContent(t.errors.credentials)
    check(container)
  })

  it('registers: a name refused, then the confirmation awaited', async () => {
    useAuthStore.setState({
      checkUsername: vi.fn().mockResolvedValue('available'),
      signUp: vi.fn().mockResolvedValue('awaiting-confirmation'),
    })
    const { container } = renderIn(<RegisterPage />)
    const name = screen.getByLabelText(t.register.username)
    fireEvent.change(name, { target: { value: 'ab' } })
    fireEvent.blur(name)
    expect(await screen.findByRole('alert')).toHaveTextContent(USERNAME_TEXT[locale].tooShort)
    check(container)

    fireEvent.change(name, { target: { value: 'player' } })
    fireEvent.change(screen.getByLabelText(t.email), { target: { value: 'p@example.com' } })
    // The field's label holds its hint too.
    fireEvent.change(screen.getByLabelText(new RegExp(`^${t.password}`)), {
      target: { value: 'secret12' },
    })
    fireEvent.click(screen.getByRole('button', { name: t.register.submit }))
    // The button's spinner is a status of its own while the form is sent.
    expect(await screen.findByText(plain(t.register.created))).toBeInTheDocument()
    check(container)
  })

  it('sends a recovery link, and says so', async () => {
    useAuthStore.setState({ requestPasswordReset: vi.fn().mockResolvedValue(true) })
    const { container } = renderIn(<ForgotPasswordPage />)
    fireEvent.change(screen.getByLabelText(t.email), { target: { value: 'p@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: t.forgot.submit }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(plain(t.forgot.sent)))
    check(container)
  })

  it('sets a new password: two that differ, and a link that expired', () => {
    useAuthStore.setState({ isRecovering: true })
    const recovering = renderIn(<ResetPasswordPage />)
    fireEvent.change(screen.getByLabelText(t.reset.newPassword), { target: { value: 'secret12' } })
    fireEvent.change(screen.getByLabelText(t.reset.confirmation), { target: { value: 'secret13' } })
    fireEvent.click(screen.getByRole('button', { name: t.reset.submit }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.reset.mismatch)
    check(recovering.container)
    recovering.unmount()

    useAuthStore.setState({ isRecovering: false })
    const expired = renderIn(<ResetPasswordPage />)
    expect(screen.getByRole('alert')).toHaveTextContent(t.reset.askAgain)
    check(expired.container)
  })

  it('checks the session before the leaderboard', () => {
    useAuthStore.setState({ isReady: false })
    const { container } = renderIn(
      <RequireAuth>
        <p>inside</p>
      </RequireAuth>,
    )
    expect(screen.getByRole('status', { name: guard.checking })).toBeInTheDocument()
    // The spinner says nothing but its label, which the detector reads.
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  })

  it('says what a server-less installation offers instead', () => {
    server.configured = false
    const login = renderIn(<LoginPage />)
    expect(screen.getByRole('heading', { name: t.unavailable.title })).toBeInTheDocument()
    check(login.container)
    login.unmount()
    const guarded = renderIn(
      <RequireAuth>
        <p>inside</p>
      </RequireAuth>,
    )
    expect(screen.getByRole('heading', { name: guard.title })).toBeInTheDocument()
    check(guarded.container)
  })
})
