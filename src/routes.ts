import type { Locale } from './i18n/locale'

/** SPA route table: the French addresses, at the root of the site. */
export const ROUTES = {
  home: '/',
  dashboard: '/dashboard',
  coach: '/coach',
  battle: '/battle',
  puzzle: '/puzzle',
  hunt: '/hunt',
  leaderboard: '/leaderboard',
  profile: '/profile',
  settings: '/reglages',
  login: '/login',
  register: '/register',
  forgotPassword: '/mot-de-passe-oublie',
  resetPassword: '/nouveau-mot-de-passe',
  legal: '/mentions-legales',
  privacy: '/confidentialite',
} as const

export type RoutePath = (typeof ROUTES)[keyof typeof ROUTES]
export type RouteKey = keyof typeof ROUTES

/** Where the English pages live: under this prefix, with slugs of their own. */
export const ENGLISH_PREFIX = '/en'

/** Every page's address in each language. */
export const PATHS: Record<Locale, Record<RouteKey, string>> = {
  fr: ROUTES,
  en: {
    home: ENGLISH_PREFIX,
    dashboard: `${ENGLISH_PREFIX}/dashboard`,
    coach: `${ENGLISH_PREFIX}/coach`,
    battle: `${ENGLISH_PREFIX}/battle`,
    puzzle: `${ENGLISH_PREFIX}/puzzle`,
    hunt: `${ENGLISH_PREFIX}/hunt`,
    leaderboard: `${ENGLISH_PREFIX}/leaderboard`,
    profile: `${ENGLISH_PREFIX}/profile`,
    settings: `${ENGLISH_PREFIX}/settings`,
    login: `${ENGLISH_PREFIX}/login`,
    register: `${ENGLISH_PREFIX}/register`,
    forgotPassword: `${ENGLISH_PREFIX}/forgot-password`,
    resetPassword: `${ENGLISH_PREFIX}/new-password`,
    legal: `${ENGLISH_PREFIX}/legal-notice`,
    privacy: `${ENGLISH_PREFIX}/privacy`,
  },
}

/** The language an address is in: English under the prefix, French everywhere else. */
export function localeOf(pathname: string): Locale {
  // Case-blind, as the router's matching is: /EN/coach opens the English page.
  const path = pathname.toLowerCase()
  return path === ENGLISH_PREFIX || path.startsWith(`${ENGLISH_PREFIX}/`) ? 'en' : 'fr'
}

/**
 * The same page in another language, for the language switch. An address that
 * is no page (a 404) goes to the other language's home page.
 */
export function translatePath(pathname: string, to: Locale): string {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  const from = PATHS[localeOf(path)]
  const key = (Object.keys(from) as RouteKey[]).find((k) => from[k] === path)
  return PATHS[to][key ?? 'home']
}
