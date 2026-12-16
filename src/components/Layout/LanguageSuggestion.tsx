import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PAGE_WIDTH } from '@/components/Layout/pageWidth'
import { Button } from '@/components/UI'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { LOCALES, defineMessages, useLocale, type Locale } from '@/i18n/locale'
import { translatePath } from '@/routes'
import { cn } from '@/utils/cn'

/** Set once the reader has followed the suggestion or declined it. */
export const ANSWERED_KEY = 'chesstrainer.language-suggestion'

/** Said in the language it offers: the reader may not read the page's. */
const SUGGESTION = defineMessages({
  fr: {
    label: 'Langue',
    text: 'ChessTrainer AI existe aussi en français.',
    go: 'Lire cette page en français',
    close: 'Non merci',
  },
  en: {
    label: 'Language',
    text: 'ChessTrainer AI is also in English.',
    go: 'Read this page in English',
    close: 'No thanks',
  },
})

/** The first of the browser's languages the site is written in, if any. */
function preferredLocale(): Locale | undefined {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const match = LOCALES.find((locale) => tag.toLowerCase().split('-')[0] === locale)
    if (match) return match
  }
  return undefined
}

/**
 * Offers the page in the reader's own language, once, when the browser asks
 * for a language the site has and the page is in the other. A suggestion
 * rather than a redirect: the address a link or a search result gave is the
 * page the reader asked for, and a crawler must find it there.
 */
export default function LanguageSuggestion() {
  const locale = useLocale()
  const { pathname } = useLocation()
  const [answered, setAnswered] = useLocalStorage(ANSWERED_KEY, false)
  // Read once mounted: the prerendered page has no browser to ask, and the
  // first render in the browser has to match it.
  const [preferred, setPreferred] = useState<Locale>()
  useEffect(() => setPreferred(preferredLocale()), [])

  if (answered || !preferred || preferred === locale) return null
  const t = SUGGESTION[preferred]

  return (
    // Last in the page and stuck to the foot of the screen, above the bottom
    // bar below lg. Not above the page: it appears after the first paint, and
    // pushing the page down then would be a layout shift. Not fixed either: it
    // would sit over the footer, the language switch included, for good.
    <aside
      lang={preferred}
      aria-label={t.label}
      className="sticky bottom-16 z-10 border-t border-ink bg-paper lg:bottom-0"
    >
      <p
        className={cn(PAGE_WIDTH, 'flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-caption')}
      >
        <span>{t.text}</span>
        <Button asChild variant="quiet" size="sm">
          <Link to={translatePath(pathname, preferred)} onClick={() => setAnswered(true)}>
            {t.go}
          </Link>
        </Button>
        <Button variant="quiet" size="sm" onClick={() => setAnswered(true)}>
          {t.close}
        </Button>
      </p>
    </aside>
  )
}
