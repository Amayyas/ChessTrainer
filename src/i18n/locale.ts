import { createContext, useContext } from 'react'

/**
 * The languages the site is written in. French is the default and lives at
 * the root of every address; the others will be reached under a prefix of
 * their own.
 */
export const LOCALES = ['fr', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'fr'

/** The BCP 47 tag each locale formats numbers and dates with, and declares as `lang`. */
export const LANGUAGE_TAG: Record<Locale, string> = { fr: 'fr-FR', en: 'en-US' }

/** Each language's name, written in that language: what the language switch offers. */
export const LANGUAGE_NAME: Record<Locale, string> = { fr: 'Français', en: 'English' }

/**
 * Exported for the two error boundaries, which are classes and read it through
 * `contextType`. Everything else goes through `useLocale`.
 */
export const LocaleContext = createContext<Locale>(DEFAULT_LOCALE)

/** The locale the page is being read in. French wherever no provider says otherwise. */
export function useLocale(): Locale {
  return useContext(LocaleContext)
}

/**
 * One set of phrases per locale, of the same shape. The shape is taken from
 * the French alone, so an English set missing a phrase, or carrying one the
 * French does not have, fails to compile. A phrase that takes values is a
 * function, which types its arguments the same way.
 */
export type Messages<T> = Record<Locale, T>

/**
 * A French phrase may come from a constant declared `as const`, such as the
 * brand's; its literal type is widened to `string`, so the English beside it
 * is not held to the same words.
 */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends object
      ? { [K in keyof T]: Widen<T[K]> }
      : T

export function defineMessages<T>(messages: { fr: T; en: NoInfer<Widen<T>> }): Messages<Widen<T>> {
  return messages as Messages<Widen<T>>
}

/** The phrases of a set, in the locale the page is being read in. */
export function useMessages<T>(messages: Messages<T>): T {
  return messages[useLocale()]
}
