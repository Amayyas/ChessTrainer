import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { newsprint } from '@/lib/design-tokens'
import { frenchIn } from '@/test/frenchIn'

/**
 * The auth emails live in supabase/templates and are pasted by hand into the
 * hosted dashboard, so nothing else reads them before a player does.
 */
const CONFIG = readFileSync(resolve('supabase/config.toml'), 'utf8')
const TEMPLATES = [...CONFIG.matchAll(/\[auth\.email\.template\.(\w+)\]\n([^[]*)/g)].map(
  ([, name, body]) => ({
    name: name!,
    subject: /^subject = "(.*)"$/m.exec(body!)?.[1],
    path: /^content_path = "\.\/(.*)"$/m.exec(body!)?.[1],
  }),
)

const PALETTE = new Set(
  [newsprint.paper, newsprint.ink, { rubric: newsprint.rubric }].flatMap((group) =>
    Object.values(group).map((colour) => colour.toLowerCase()),
  ),
)

it('declares the two emails the app sends', () => {
  expect(TEMPLATES.map((t) => t.name).sort()).toEqual(['confirmation', 'recovery'])
})

describe.each(TEMPLATES)('The $name email', ({ subject, path }) => {
  const html = readFileSync(resolve(path!), 'utf8')
  const page = new DOMParser().parseFromString(html, 'text/html')

  it('has the subject config.toml gives it as its title', () => {
    expect(page.title).toBe(subject)
  })

  it('says everything twice, once in French and once in English', () => {
    const blocks = (lang: string) => [...page.body.querySelectorAll(`[lang="${lang}"]`)]
    const french = blocks('fr')
    const english = blocks('en')
    expect(english.length).toBeGreaterThan(0)
    expect(french).toHaveLength(english.length)
    for (const block of french) expect(frenchIn(block)).not.toEqual([])
    for (const block of english) {
      expect(block.textContent!.trim()).not.toBe('')
      expect(frenchIn(block)).toEqual([])
    }
  })

  it('links only to the address Supabase fills in, which the app knows how to land', () => {
    const links = [...page.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links.length).toBeGreaterThan(0)
    expect(new Set(links)).toEqual(new Set(['{{ .ConfirmationURL }}']))
  })

  it('is set in the newsprint palette and nothing else', () => {
    const colours = html.match(/#[0-9a-f]{6}\b/gi)!.map((colour) => colour.toLowerCase())
    expect(colours.filter((colour) => !PALETTE.has(colour))).toEqual([])
  })
})
