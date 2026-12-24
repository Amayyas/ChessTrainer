import { fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LanguageSuggestion, { ANSWERED_KEY } from '@/components/Layout/LanguageSuggestion'
import LocaleProvider from '@/i18n/LocaleProvider'
import { localeOf, PATHS } from '@/routes'
import { frenchIn } from '@/test/frenchIn'

function browserSpeaks(...languages: string[]) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)
}

const tree = (path: string) => (
  <LocaleProvider locale={localeOf(path)}>
    <MemoryRouter initialEntries={[path]}>
      <LanguageSuggestion />
    </MemoryRouter>
  </LocaleProvider>
)

const suggestion = () => screen.queryByRole('complementary')

describe('LanguageSuggestion', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.removeItem(ANSWERED_KEY)
  })

  it('offers an English reader the same page in English, in English', () => {
    browserSpeaks('en-US', 'en')
    render(tree(PATHS.fr.coach))

    expect(suggestion()).toHaveAttribute('lang', 'en')
    expect(frenchIn(suggestion()!)).toEqual([])
    expect(screen.getByRole('link')).toHaveAttribute('href', PATHS.en.coach)
  })

  it('offers a French reader the French page, in French', () => {
    browserSpeaks('fr-FR')
    render(tree(PATHS.en.privacy))

    expect(suggestion()).toHaveAttribute('lang', 'fr')
    expect(screen.getByRole('link')).toHaveAttribute('href', PATHS.fr.privacy)
  })

  it('says nothing to a reader already reading their language', () => {
    browserSpeaks('en-GB')
    render(tree(PATHS.en.coach))
    expect(suggestion()).toBeNull()
  })

  it('says nothing when the site has none of the browser’s languages', () => {
    browserSpeaks('de-DE', 'es')
    render(tree(PATHS.fr.coach))
    expect(suggestion()).toBeNull()
  })

  it('takes the first of the browser’s languages the site has', () => {
    browserSpeaks('de-DE', 'en', 'fr')
    render(tree(PATHS.fr.coach))
    expect(suggestion()).toHaveAttribute('lang', 'en')
  })

  it('asks once: declined, it stays away on the next visit', () => {
    browserSpeaks('en-US')
    const { unmount } = render(tree(PATHS.fr.coach))
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
    expect(suggestion()).toBeNull()
    unmount()

    render(tree(PATHS.fr.battle))
    expect(suggestion()).toBeNull()
  })

  it('asks once: followed, it is not asked again either', () => {
    browserSpeaks('en-US')
    const { unmount } = render(tree(PATHS.fr.coach))
    fireEvent.click(screen.getByRole('link'))
    unmount()

    render(tree(PATHS.fr.coach))
    expect(suggestion()).toBeNull()
  })

  it('is absent from the prerendered page, which has no browser to ask', () => {
    browserSpeaks('en-US')
    expect(renderToString(tree(PATHS.fr.home))).toBe('')
  })
})
