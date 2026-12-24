import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '@/App'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { NAV_ITEMS } from '@/components/Layout/navigation'
import { LANGUAGE_NAME, LOCALES } from '@/i18n/locale'
import { ENGLISH_PREFIX, PATHS, ROUTES, localeOf, translatePath, type RouteKey } from '@/routes'

const KEYS = Object.keys(ROUTES) as RouteKey[]

function renderAppAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('The English addresses', () => {
  it('give every page an address of its own under the prefix', () => {
    const english = KEYS.map((key) => PATHS.en[key])
    expect(new Set(english).size).toBe(KEYS.length)
    for (const path of english) {
      expect(path === ENGLISH_PREFIX || path.startsWith(`${ENGLISH_PREFIX}/`)).toBe(true)
      expect(localeOf(path)).toBe('en')
    }
  })

  it('leave every French address French', () => {
    for (const key of KEYS) expect(localeOf(PATHS.fr[key])).toBe('fr')
    // A French address that merely starts with the same letters is not English.
    expect(localeOf('/english')).toBe('fr')
  })

  it('read in English whatever their case, as the router matches them', async () => {
    // React Router matches paths case-insensitively, so /EN/... opens the
    // English page; its words must be English too.
    renderAppAt(PATHS.en.legal.toUpperCase())
    // The page itself, not the page for an unknown address.
    await screen.findByRole('heading', { level: 1, name: 'Legal notice' })
    expect(document.documentElement.lang).toBe('en')
  })
})

describe('translatePath', () => {
  it.each(KEYS)('takes %s to the same page in the other language, and back', (key) => {
    expect(translatePath(PATHS.fr[key], 'en')).toBe(PATHS.en[key])
    expect(translatePath(PATHS.en[key], 'fr')).toBe(PATHS.fr[key])
    expect(translatePath(`${PATHS.en[key]}/`, 'fr')).toBe(PATHS.fr[key])
  })

  it('takes an address that is no page to the other home page', () => {
    expect(translatePath('/nulle-part', 'en')).toBe(PATHS.en.home)
    expect(translatePath(`${ENGLISH_PREFIX}/nowhere`, 'fr')).toBe(PATHS.fr.home)
  })
})

describe.each(LOCALES)('The app read at its %s addresses', (locale) => {
  const t = LAYOUT_MESSAGES[locale]
  const other = locale === 'fr' ? 'en' : 'fr'

  it('opens each page in that language, its links in that language too', async () => {
    renderAppAt(PATHS[locale].legal)
    await screen.findByRole('heading', { level: 1 })

    expect(document.documentElement.lang).toBe(locale)
    // The section bar; the bottom bar carries the same name.
    const [nav] = screen.getAllByRole('navigation', { name: t.mainNavigation })
    expect(
      within(nav!)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(NAV_ITEMS.map((item) => PATHS[locale][item.route]))
  })

  it('offers the same page in the other language, named in it', async () => {
    renderAppAt(PATHS[locale].privacy)
    await screen.findByRole('heading', { level: 1 })

    const footer = screen.getByRole('navigation', { name: t.footer })
    const link = within(footer).getByRole('link', { name: LANGUAGE_NAME[other] })
    expect(link).toHaveAttribute('href', PATHS[other].privacy)
    expect(link).toHaveAttribute('lang', other)
  })

  it('answers an address that is no page in that language', async () => {
    renderAppAt(locale === 'en' ? `${ENGLISH_PREFIX}/nowhere` : '/nulle-part')
    await screen.findByRole('heading', { level: 1 })

    expect(document.documentElement.lang).toBe(locale)
  })
})
