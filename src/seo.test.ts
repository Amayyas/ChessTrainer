import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOCALES } from '@/i18n/locale'
import { PATHS, ROUTES, type RouteKey } from '@/routes'
import { INDEXABLE_ROUTES, PAGE_META, llmsTxt, metaOf, withRouteHead } from '@/seo'
import { frenchIn } from '@/test/frenchIn'

describe('PAGE_META', () => {
  it('covers every route', () => {
    // A route added without an entry here would serve the home page's title and
    // never reach the sitemap, and nothing else would notice.
    const everyAddress = LOCALES.flatMap((locale) => Object.values(PATHS[locale]))
    expect(Object.keys(PAGE_META).sort()).toEqual(everyAddress.sort())
  })

  it('gives every page a distinct title', () => {
    const titles = Object.values(PAGE_META).map((meta) => meta.title)
    expect(new Set(titles).size).toBe(titles.length)
  })
})

describe('INDEXABLE_ROUTES', () => {
  it('keeps the pages worth finding', () => {
    expect(INDEXABLE_ROUTES).toContain(ROUTES.home)
    expect(INDEXABLE_ROUTES).toContain(ROUTES.battle)
    expect(INDEXABLE_ROUTES).toContain(ROUTES.privacy)
    expect(INDEXABLE_ROUTES).toContain(ROUTES.coach)
  })

  it('leaves out the leaderboard, which requires an account', () => {
    // RequireAuth redirects a crawler to the sign-in screen, so listing it
    // would advertise a page no search engine can read.
    expect(INDEXABLE_ROUTES).not.toContain(ROUTES.leaderboard)
  })

  it('leaves out everything behind an account or an email link', () => {
    // These have nothing to offer a search result, and advertising the recovery
    // screens in a sitemap invites crawlers to spend links that work once. The
    // dashboard is a signed-in view reached from the menu; '/' is the public
    // page a visitor and a crawler actually land on.
    for (const path of [
      ROUTES.dashboard,
      ROUTES.profile,
      ROUTES.settings,
      ROUTES.login,
      ROUTES.register,
      ROUTES.forgotPassword,
      ROUTES.resetPassword,
    ]) {
      expect(INDEXABLE_ROUTES).not.toContain(path)
    }
  })
})

describe('withRouteHead', () => {
  // The real template with the domain substituted the way vite.config.ts does,
  // so a change to index.html that moves an anchor fails here, not in the build.
  const SITE = 'https://chesstrainer.test'
  const template = readFileSync(resolve(__dirname, '..', 'index.html'), 'utf-8')
    .split('__SITE_URL__')
    .join(SITE)

  const head = (html: string) => ({
    title: /<title>([^<]*)<\/title>/.exec(html)?.[1],
    ogUrl: /<meta property="og:url" content="([^"]*)"/.exec(html)?.[1],
    canonicals: [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1]),
  })

  it('names every indexable page and claims its address before any JS runs', () => {
    // The shell a crawler fetched at /coach carried the home page's title and
    // og:url and no canonical, so every deep route read as a copy of '/'.
    for (const route of INDEXABLE_ROUTES) {
      const html = withRouteHead(template, route, `${SITE}/`)
      const escaped = PAGE_META[route]!.title.replace(/&/g, '&amp;')
      expect(head(html)).toEqual({
        title: escaped,
        ogUrl: `${SITE}${route}`,
        canonicals: [`${SITE}${route}`],
      })
    }
  })

  it('writes no canonical and leaves og:url alone without a domain', () => {
    const bare = readFileSync(resolve(__dirname, '..', 'index.html'), 'utf-8')
      .split('__SITE_URL__')
      .join('')
    const html = withRouteHead(bare, ROUTES.battle, '')
    expect(head(html)).toEqual({
      title: PAGE_META[ROUTES.battle]!.title,
      // Whatever the template says, unchanged.
      ogUrl: head(bare).ogUrl,
      canonicals: [],
    })
  })

  it('refuses a template that already carries a canonical', () => {
    const once = withRouteHead(template, ROUTES.coach, SITE)
    expect(() => withRouteHead(once, ROUTES.coach, SITE)).toThrow(/already carries a canonical/)
  })

  it('refuses a template whose anchors moved', () => {
    const untitled = template.replace(/<title>[^<]*<\/title>/, '')
    expect(() => withRouteHead(untitled, ROUTES.coach, SITE)).toThrow(/lost its <title>/)
  })
})

describe('llmsTxt', () => {
  const index = llmsTxt('https://example.org', 'A summary.')

  it('opens on a title and the summary, as llms.txt asks', () => {
    // Lighthouse's agentic audit wants an H1 and at least one link; the app's
    // HTML, which the SPA rewrite served here before, has neither.
    expect(index).toMatch(/^# \S/)
    expect(index).toContain('\n> A summary.\n')
  })

  it('links every indexable page, and no other, under its own title', () => {
    const links = [...index.matchAll(/^- \[(.+)\]\((.+)\)$/gm)]
    expect(links.map(([, , url]) => url)).toEqual(
      INDEXABLE_ROUTES.map((path) => `https://example.org${path}`),
    )
    for (const [, title, url] of links) {
      const path = url!.replace('https://example.org', '') as keyof typeof PAGE_META
      expect(PAGE_META[path]!.title).toContain(title!)
    }
  })

  it('escapes a bracket in a title, which would end the link early, and a backslash', () => {
    // An unescaped backslash before the closing bracket would escape the bracket.
    const title = PAGE_META[INDEXABLE_ROUTES[1]!]!.title
    PAGE_META[INDEXABLE_ROUTES[1]!]!.title = 'Openings [beta] \\'
    try {
      expect(llmsTxt('https://example.org', 'A summary.')).toContain(
        '- [Openings \\[beta\\] \\\\](',
      )
    } finally {
      PAGE_META[INDEXABLE_ROUTES[1]!]!.title = title
    }
  })
})

describe('The English pages', () => {
  const SITE = 'https://chesstrainer.test'
  const template = readFileSync(resolve(__dirname, '..', 'index.html'), 'utf-8')
    .split('__SITE_URL__')
    .join(SITE)
  const page = (html: string) => new DOMParser().parseFromString(html, 'text/html')
  const KEYS = Object.keys(ROUTES) as RouteKey[]

  it('are indexed exactly where the French ones are', () => {
    for (const key of KEYS) {
      expect(PAGE_META[PATHS.en[key]]!.indexable).toBe(PAGE_META[PATHS.fr[key]]!.indexable)
    }
  })

  it('carry an English head before any JS runs, and the French ones a French head', () => {
    for (const locale of LOCALES) {
      const doc = page(withRouteHead(template, PATHS[locale].coach, SITE))
      expect(doc.documentElement.lang).toBe(locale)
      const said = [
        doc.title,
        doc.querySelector('meta[name="description"]')!.getAttribute('content'),
        doc.querySelector('meta[property="og:description"]')!.getAttribute('content'),
      ]
      const holder = doc.createElement('div')
      holder.textContent = said.join(' ')
      if (locale === 'en') expect(frenchIn(holder)).toEqual([])
      else expect(frenchIn(holder)).not.toEqual([])
      expect(doc.querySelector('meta[property="og:locale"]')!.getAttribute('content')).toBe(
        locale === 'en' ? 'en_US' : 'fr_FR',
      )
    }
  })

  it('and the French ones point at each other, with French as the default', () => {
    for (const path of INDEXABLE_ROUTES) {
      const { route } = PAGE_META[path]!
      const links = [
        ...page(withRouteHead(template, path, SITE)).querySelectorAll('link[hreflang]'),
      ]
      expect(
        Object.fromEntries(
          links.map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')]),
        ),
      ).toEqual({
        fr: `${SITE}${PATHS.fr[route!]}`,
        en: `${SITE}${PATHS.en[route!]}`,
        'x-default': `${SITE}${PATHS.fr[route!]}`,
      })
    }
  })

  it('answer an unknown address, or one with a trailing slash, in their language', () => {
    expect(metaOf(`${PATHS.en.coach}/`)).toBe(PAGE_META[PATHS.en.coach])
    expect(metaOf('/en/nowhere').locale).toBe('en')
    expect(metaOf('/nulle-part').locale).toBe('fr')
  })
})
