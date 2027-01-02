import { act, render, screen } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppLayout from '@/components/Layout/AppLayout'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import { PATHS } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'
import { frenchIn } from '@/test/frenchIn'

const player = { user: { id: 'player-1' } } as unknown as Session

/** The shell around a blank page, and time enough for the notice to appear. */
function show(path: string, locale: Locale = 'fr') {
  render(
    <LocaleProvider locale={locale}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="*" element={<h1>Page</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </LocaleProvider>,
  )
  later()
}
const later = () => act(() => vi.advanceTimersByTime(5_000))
const region = () => screen.getByRole('status')

beforeEach(() => {
  vi.useFakeTimers()
  useProgressionStore.getState().reset()
  useProgressionStore.getState().adoptOwner('player-1')
  useAuthStore.setState({ isReady: true, isUnreachable: false, session: null })
})

afterEach(() => {
  vi.useRealTimers()
  useProgressionStore.getState().reset()
  useAuthStore.setState({ isReady: false, isUnreachable: false, session: null })
  document.documentElement.lang = 'fr'
})

describe('SessionNotice', () => {
  it.each(LOCALES)('says the session has ended and leads to the sign-in page, in %s', (locale) => {
    show(PATHS[locale].coach, locale)
    expect(region()).toHaveTextContent(LAYOUT_MESSAGES[locale].sessionEnded)
    const link = screen
      .getAllByRole('link', { name: LAYOUT_MESSAGES[locale].signIn })
      .find((candidate) => region().contains(candidate))
    expect(link).toHaveAttribute('href', PATHS[locale].login)
    // The French is the control: the scan has to find it.
    expect(frenchIn(region()).length > 0).toBe(locale === 'fr')
  })

  it.each([
    ['while the player is signed in', () => useAuthStore.setState({ session: player })],
    ['to a guest', () => useProgressionStore.getState().reset()],
    ['before the session has been read', () => useAuthStore.setState({ isReady: false })],
    ['during an outage', () => useAuthStore.setState({ isUnreachable: true })],
  ])('says nothing %s', (_, arrange) => {
    arrange()
    show(PATHS.fr.coach)
    expect(region()).toBeEmptyDOMElement()
  })

  it('says nothing on the sign-in page, which asks the same', () => {
    show(PATHS.fr.login)
    expect(region()).toBeEmptyDOMElement()
  })

  it('says nothing of a session that blinks while it is renewed', () => {
    useAuthStore.setState({ session: player })
    show(PATHS.fr.coach)
    act(() => useAuthStore.setState({ session: null }))
    expect(region()).toBeEmptyDOMElement()
    act(() => useAuthStore.setState({ session: player }))
    later()
    expect(region()).toBeEmptyDOMElement()
  })

  it('goes once the player is back', () => {
    show(PATHS.fr.coach)
    expect(region()).not.toBeEmptyDOMElement()
    act(() => useAuthStore.setState({ session: player }))
    expect(region()).toBeEmptyDOMElement()
  })
})
