import { useEffect, type ReactNode } from 'react'
import { LocaleContext, type Locale } from '@/i18n/locale'

/** Sets the locale below it, and the document's `lang` to match. */
export default function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale
  children: ReactNode
}) {
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}
