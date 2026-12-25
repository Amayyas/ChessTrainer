import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The documentation is a web of relative links, between pages and into the
 * code, and nothing else notices when a file is moved or a heading reworded:
 * the link only breaks for whoever follows it. This follows every one of them.
 */

const ROOT = process.cwd()

const markdownIn = (dir: string): string[] =>
  readdirSync(resolve(ROOT, dir), { recursive: true, encoding: 'utf-8' })
    .filter((file) => file.endsWith('.md'))
    .map((file) => join(dir, file))

const PAGES = [
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'SECURITY.md',
  ...markdownIn('docs'),
  ...markdownIn('.claude/rules'),
  ...markdownIn('.claude/skills'),
]

/** The page's text without its code, where brackets are not links. */
const prose = (file: string) =>
  readFileSync(resolve(ROOT, file), 'utf-8')
    .replace(/^ *(```|~~~)[\s\S]*?^ *\1/gm, '')
    .replace(/`[^`\n]*`/g, (code) => code.slice(1, -1).replace(/[[\]()<>]/g, ''))

/** The anchors GitHub gives a page's headings. */
const anchorsOf = (file: string) =>
  [...prose(file).matchAll(/^#{1,6} +(.+)$/gm)].map(([, heading]) =>
    heading!
      .replace(/\]\([^)]*\)/g, ']')
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .replace(/ /g, '-'),
  )

interface Link {
  page: string
  target: string
}

const LINKS: Link[] = PAGES.flatMap((page) =>
  [...prose(page).matchAll(/\]\(([^)\s]+)[^)]*\)|<(?:img|a)[^>]*? (?:src|href)="([^"]+)"/g)]
    .map(([, markdown, html]) => ({ page, target: (markdown ?? html)! }))
    .filter(({ target }) => !/^(https?:|mailto:)/.test(target)),
)

/** What is wrong with a link, or null when it leads somewhere. */
function problemWith({ page, target }: Link): string | null {
  const [path, anchor] = target.split('#')
  const file = path ? relative(ROOT, resolve(ROOT, dirname(page), path)) : page
  const onDisk = resolve(ROOT, file)
  if (!existsSync(onDisk)) return `${page} links to ${target}, which does not exist`
  if (anchor && statSync(onDisk).isFile() && file.endsWith('.md')) {
    if (!anchorsOf(file).includes(anchor)) return `${page} links to ${target}, a heading not there`
  }
  return null
}

describe('the documentation', () => {
  it('links only to files and headings that exist', () => {
    // Without links to follow, the check below would pass on nothing.
    expect(LINKS.length).toBeGreaterThan(50)
    expect(LINKS.some(({ target }) => target.includes('#'))).toBe(true)
    expect(LINKS.map(problemWith).filter(Boolean)).toEqual([])
  })
})
