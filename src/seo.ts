// Relative rather than the usual '@' alias: vite.config.ts imports this file to
// build the sitemap, and esbuild resolves the config outside the app's alias
// map. Keeping the list in one place is worth the one exception.
import type { Locale } from './i18n/locale'
import { PATHS, localeOf, type RouteKey } from './routes'

/**
 * Per-page title and indexability, in each language.
 *
 * Every route serves the same HTML, so without this the whole site presents one
 * title to a search engine and to anyone scanning their tabs. Titles are set
 * from here as the route changes.
 *
 * `indexable` is the same list the sitemap is built from: pages behind a login,
 * or reached only from an email, have nothing to offer a search result and
 * should not be advertised.
 */
export interface PageMeta {
  title: string
  indexable: boolean
  locale: Locale
  /** The page, for its address in the other language. None on the 404. */
  route?: RouteKey
}

const SUFFIX = 'ChessTrainer AI'

const INDEXABLE: Record<RouteKey, boolean> = {
  home: true,
  // The dashboard is a signed-in view reached from the menu, not an address a
  // visitor or a crawler arrives at: nothing to offer a search result.
  dashboard: false,
  coach: true,
  battle: true,
  puzzle: true,
  hunt: true,
  // Behind RequireAuth: a crawler following this is redirected to the sign-in
  // screen, so listing it would advertise a page no search engine can read.
  leaderboard: false,
  legal: true,
  privacy: true,
  // Nothing below is worth a search result: they need an account, or a link
  // that arrived by email.
  profile: false,
  settings: false,
  login: false,
  register: false,
  forgotPassword: false,
  resetPassword: false,
}

const TITLES: Record<Locale, Record<RouteKey, string>> = {
  fr: {
    home: 'ChessTrainer AI — Apprenez les échecs avec un coach intelligent',
    dashboard: `Tableau de bord · ${SUFFIX}`,
    coach: `Coach IA — analyse de vos parties · ${SUFFIX}`,
    battle: `Affrontement — défiez l'IA · ${SUFFIX}`,
    puzzle: `Puzzles tactiques · ${SUFFIX}`,
    hunt: `Chasse aux Pièces · ${SUFFIX}`,
    leaderboard: `Classement mondial · ${SUFFIX}`,
    legal: `Mentions légales · ${SUFFIX}`,
    privacy: `Politique de confidentialité · ${SUFFIX}`,
    profile: `Profil · ${SUFFIX}`,
    settings: `Réglages · ${SUFFIX}`,
    login: `Connexion · ${SUFFIX}`,
    register: `Créer un compte · ${SUFFIX}`,
    forgotPassword: `Mot de passe oublié · ${SUFFIX}`,
    resetPassword: `Nouveau mot de passe · ${SUFFIX}`,
  },
  en: {
    home: 'ChessTrainer AI — Learn chess with a smart coach',
    dashboard: `Dashboard · ${SUFFIX}`,
    coach: `AI Coach — analysis of your games · ${SUFFIX}`,
    battle: `Battle — take on the AI · ${SUFFIX}`,
    puzzle: `Tactical puzzles · ${SUFFIX}`,
    hunt: `Piece Hunt · ${SUFFIX}`,
    leaderboard: `Worldwide leaderboard · ${SUFFIX}`,
    legal: `Legal notice · ${SUFFIX}`,
    privacy: `Privacy policy · ${SUFFIX}`,
    profile: `Profile · ${SUFFIX}`,
    settings: `Settings · ${SUFFIX}`,
    login: `Sign in · ${SUFFIX}`,
    register: `Create an account · ${SUFFIX}`,
    forgotPassword: `Forgot your password · ${SUFFIX}`,
    resetPassword: `New password · ${SUFFIX}`,
  },
}

/** The languages, read off the address table so this file needs no React. */
const LANGUAGES = Object.keys(PATHS) as Locale[]

/** Every address in every language: its title, its language and its page. */
export const PAGE_META: Record<string, PageMeta> = Object.fromEntries(
  LANGUAGES.flatMap((locale) =>
    (Object.keys(INDEXABLE) as RouteKey[]).map((route) => [
      PATHS[locale][route],
      { title: TITLES[locale][route], indexable: INDEXABLE[route], locale, route },
    ]),
  ),
)

/**
 * What to show for an address that matches no route, in the language of the
 * address.
 *
 * Without it the previous page's title stays on screen, so a mistyped URL wears
 * the name of wherever the visitor came from — and a direct visit wears the home
 * page's.
 */
export const NOT_FOUND_META: Record<Locale, PageMeta> = {
  fr: { title: `Page introuvable · ${SUFFIX}`, indexable: false, locale: 'fr' },
  en: { title: `Page not found · ${SUFFIX}`, indexable: false, locale: 'en' },
}

/** The title, language and indexability of any address, a 404 included. */
export function metaOf(pathname: string): PageMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  return PAGE_META[path] ?? NOT_FOUND_META[localeOf(path)]
}

/** The pages a sitemap should list: every language, French first. */
export const INDEXABLE_ROUTES: string[] = Object.keys(PAGE_META).filter(
  (path) => PAGE_META[path]!.indexable,
)

/** The pages rendered in full at build time: the home page in each language. */
export const PRERENDERED_ROUTES: string[] = LANGUAGES.map((locale) => PATHS[locale].home)

/**
 * The same page in every language, as `hreflang` links name them: one per
 * language, and French again as `x-default`, the page for a reader whose
 * language the site does not have.
 */
export function alternatesOf(route: RouteKey): [hreflang: string, path: string][] {
  return [
    ...LANGUAGES.map((locale): [string, string] => [locale, PATHS[locale][route]]),
    ['x-default', PATHS.fr[route]],
  ]
}

/** The description the English pages carry; the French one is index.html's own. */
const ENGLISH_DESCRIPTION = {
  meta: 'A chess coach that analyzes your games with Stockfish, tactical puzzles and an arcade mode. Free, no account required.',
  og: 'A chess coach that analyzes your games with Stockfish, tactical puzzles and an arcade mode.',
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * The built HTML document with its head rewritten for one indexable page.
 *
 * DocumentHead sets the same three things once the JS has run, but the HTML a
 * crawler fetches first is the shell, and the shell describes the home page:
 * before rendering, every deep route carried the home page's title and og:url
 * and no canonical at all, so six addresses read as copies of one. The build
 * writes one file per indexable route with this, so the first fetch already
 * names the page and claims its own address.
 *
 * `siteUrl` is the configured domain. Without one there is no canonical and the
 * og:url stays as the template has it, for the reason DocumentHead gives: a
 * relative canonical is not a valid one.
 */
export function withRouteHead(html: string, path: string, siteUrl: string): string {
  const meta = PAGE_META[path]
  if (!meta) throw new Error(`${path} is no page of the site`)
  const site = siteUrl.replace(/\/$/, '')
  const title = /<title>[^<]*<\/title>/
  const ogUrl = /<meta property="og:url" content="[^"]*" \/>/
  if (!title.test(html) || !ogUrl.test(html) || !html.includes('</head>')) {
    throw new Error('the HTML template lost its <title>, og:url or </head> — check index.html')
  }
  if (/<link rel="canonical"/.test(html)) {
    throw new Error('the HTML template already carries a canonical — it would be duplicated')
  }

  let out = html.replace(title, `<title>${escapeHtml(meta.title)}</title>`)
  if (meta.locale === 'en') out = inEnglish(out)
  if (!site) return out
  const url = escapeHtml(`${site}${path}`)
  out = out.replace(ogUrl, `<meta property="og:url" content="${url}" />`)
  const links = [
    `<link rel="canonical" href="${url}" />`,
    ...alternatesOf(meta.route!).map(
      ([lang, alternate]) =>
        `<link rel="alternate" hreflang="${lang}" href="${escapeHtml(`${site}${alternate}`)}" />`,
    ),
  ]
  return out.replace('</head>', `${links.map((link) => `  ${link}\n`).join('')}  </head>`)
}

/**
 * The template's head, which describes the site in French, made to describe it
 * in English: the document's language, the description a search result quotes,
 * the one a shared link shows, and the locale it declares.
 */
function inEnglish(html: string): string {
  const swaps: [RegExp, string][] = [
    [/<html lang="fr">/, '<html lang="en">'],
    [
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${escapeHtml(ENGLISH_DESCRIPTION.meta)}" />`,
    ],
    [
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${escapeHtml(ENGLISH_DESCRIPTION.og)}" />`,
    ],
    [
      /<meta property="og:locale" content="fr_FR" \/>/,
      '<meta property="og:locale" content="en_US" />',
    ],
  ]
  return swaps.reduce((out, [pattern, replacement]) => {
    if (!pattern.test(out)) throw new Error(`the HTML template lost ${pattern} — check index.html`)
    return out.replace(pattern, replacement)
  }, html)
}

/**
 * llms.txt, the index of the site that language models and AI agents read
 * (https://llmstxt.org): a Markdown title, the site's summary as a quote, and a
 * link to every indexable page under its own title.
 *
 * Built from the same list as the sitemap, so the two cannot disagree, and with
 * the summary the HTML already gives search engines rather than a second one.
 * Without the file the SPA rewrite answered /llms.txt with the app's HTML, which
 * an agent reads as a malformed index rather than as none. A bracket in a title
 * is escaped, so it cannot end the link's text early.
 */
export function llmsTxt(siteUrl: string, summary: string): string {
  const pages = INDEXABLE_ROUTES.map((path) => {
    const title = PAGE_META[path]!.title.replace(` · ${SUFFIX}`, '').replace(/[\\[\]]/g, '\\$&')
    return `- [${title}](${siteUrl}${path})`
  })
  return `# ${SUFFIX}\n\n> ${summary}\n\n## Pages\n\n${pages.join('\n')}\n`
}
