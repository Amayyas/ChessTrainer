import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from '@/components/ErrorBoundary'
import AppLayout from '@/components/Layout/AppLayout'
import RouteFallback from '@/components/Layout/RouteFallback'
import RouteErrorBoundary from '@/components/RouteErrorBoundary'
import NotFoundPage from '@/features/NotFoundPage'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import { ROUTES } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { frenchIn } from '@/test/frenchIn'

vi.mock('@/lib/monitoring', () => ({ reportError: vi.fn() }))

/**
 * The frame every page is set in, read in each language. In English nothing
 * French may be left; in French, the same scan has to find some, or it is not
 * looking at the page at all.
 */
function renderIn(locale: Locale, node: ReactNode, path: string = ROUTES.coach) {
  return render(
    <LocaleProvider locale={locale}>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </LocaleProvider>,
  )
}

/** The layout around a page that says nothing, so only the frame is read. */
function frame(locale: Locale, path: string) {
  return renderIn(
    locale,
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="*" element={<h1>Page</h1>} />
      </Route>
    </Routes>,
    path,
  )
}

function Throws(): ReactNode {
  throw new Error('boom')
}

describe.each(LOCALES)('the frame, in %s', (locale) => {
  const check = (found: string[]) =>
    locale === 'en' ? expect(found).toEqual([]) : expect(found).not.toEqual([])

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    useAuthStore.setState({ isReady: true, session: null, profile: null })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    useAuthStore.setState({ isReady: false, session: null, profile: null })
    document.documentElement.lang = 'fr'
  })

  it.each([ROUTES.home, ROUTES.coach])('masthead, bottom bar and footer on %s', (path) => {
    frame(locale, path)
    check(frenchIn(document.body))
  })

  it('the menu behind the bottom bar', async () => {
    frame(locale, ROUTES.coach)
    // No \b after the label: jsdom applies no stylesheet, so the sr-only
    // description stays inline and joins the label without a space.
    await userEvent.click(screen.getByRole('button', { name: /^(Plus|More)/ }))
    check(frenchIn(await screen.findByRole('dialog')))
  })

  it('the screens a failure or a wrong address leads to', () => {
    const { container } = renderIn(
      locale,
      <>
        <ErrorBoundary>
          <Throws />
        </ErrorBoundary>
        <RouteErrorBoundary>
          <Throws />
        </RouteErrorBoundary>
        <NotFoundPage />
        <RouteFallback />
      </>,
    )
    check(frenchIn(container))
  })
})
