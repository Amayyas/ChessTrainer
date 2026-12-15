import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import LocaleProvider from '@/i18n/LocaleProvider'
import { DEFAULT_LOCALE, defineMessages, useLocale, useMessages } from '@/i18n/locale'

const GREETING = defineMessages({
  fr: { hello: 'Bonjour', moves: (count: number) => `${count} coups` },
  en: { hello: 'Hello', moves: (count: number) => `${count} moves` },
})

function Greeting() {
  const t = useMessages(GREETING)
  return (
    <p>
      {t.hello}, {t.moves(3)} ({useLocale()})
    </p>
  )
}

describe('locale', () => {
  afterEach(() => {
    document.documentElement.lang = 'fr'
  })

  it('reads French where no provider says otherwise', () => {
    render(<Greeting />)
    expect(DEFAULT_LOCALE).toBe('fr')
    expect(screen.getByText('Bonjour, 3 coups (fr)')).toBeInTheDocument()
  })

  it('reads the provider’s locale, and declares it as the document’s language', () => {
    render(
      <LocaleProvider locale="en">
        <Greeting />
      </LocaleProvider>,
    )
    expect(screen.getByText('Hello, 3 moves (en)')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })

  it('refuses an English set that does not match the French one', () => {
    // Checked by the compiler, not at run time: each line below must fail to
    // typecheck, or `@ts-expect-error` is itself an error and `npm run ci` fails.
    defineMessages({
      fr: { hello: 'Bonjour' },
      // @ts-expect-error -- a phrase missing in English
      en: {},
    })
    defineMessages({
      fr: { hello: 'Bonjour' },
      // @ts-expect-error -- a phrase the French does not have
      en: { hello: 'Hello', bye: 'Bye' },
    })
    defineMessages({
      fr: { moves: (count: number) => `${count} coups` },
      // @ts-expect-error -- a phrase that does not take the French one's values
      en: { moves: (count: string) => `${count} moves` },
    })
    const brand = { promise: 'Gratuit' } as const
    // A phrase taken from a constant declared `as const` does not bind the English to its words.
    expect(defineMessages({ fr: brand, en: { promise: 'Free' } }).en.promise).toBe('Free')
  })
})
