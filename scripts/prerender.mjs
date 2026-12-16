#!/usr/bin/env node
// Bakes the server-rendered markup for each home page — '/' and '/en' — into
// its own file (dist/index.html, dist/en.html), so the first paint does not
// wait for the JS bundle to download, parse and execute.
//
// Every other route still ships an empty shell — dist/app.html, a copy of the
// unmodified client build made before this runs — because the SPA rewrite in
// netlify.toml answers every address with one file, and splicing landing
// markup into that file would hand every route a server render that does not
// match what it mounts, which is a hydration mismatch, not a faster paint.
//
// The shell's <head> describes the French home page, though, so it is not what
// a crawler should read at /coach or /en/coach. Each indexable route also gets
// a file of its own — dist/coach.html for /coach, dist/en/coach.html for
// /en/coach, which Netlify serves ahead of the rewrite — holding the same empty
// shell under that page's title, language, canonical and hreflang links.
// Routes left out of the sitemap still fall back to app.html; they carry a
// noindex, set once the JS runs, and nothing a search result could use.
//
// Run after `vite build` and the matching `vite build --ssr`, which is what
// `npm run build` wires up. See src/entry-server.tsx for what gets rendered.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const distDir = resolve(import.meta.dirname, '..', 'dist')
const indexPath = resolve(distDir, 'index.html')
const shellPath = resolve(distDir, 'app.html')

copyFileSync(indexPath, shellPath)

const { render, routeHead, INDEXABLE_ROUTES, PRERENDERED_ROUTES } = await import(
  resolve(import.meta.dirname, '..', 'dist-ssr', 'entry-server.js')
)

const template = readFileSync(indexPath, 'utf-8')
if (!template.includes('<div id="root"></div>')) {
  throw new Error('dist/index.html does not have the expected empty #root — check the template')
}

/** dist/index.html for '/', dist/coach.html for /coach, dist/en/coach.html for /en/coach. */
const fileFor = (route) => resolve(distDir, route === '/' ? 'index.html' : `${route.slice(1)}.html`)

for (const route of INDEXABLE_ROUTES) {
  const prerendered = PRERENDERED_ROUTES.includes(route)
  const html = prerendered
    ? template.replace('<div id="root"></div>', `<div id="root">${render(route)}</div>`)
    : template
  const file = fileFor(route)
  mkdirSync(dirname(file), { recursive: true })
  // index.html is the build's own output, rewritten in place. Any other file of
  // that name, from public/, would be served in place of the page, and
  // overwriting it would hide which of the two was meant. 'wx' refuses in the
  // same call that writes, rather than checking first and writing after.
  try {
    writeFileSync(file, routeHead(html, route), { flag: route === '/' ? 'w' : 'wx' })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    throw new Error(`${file} already exists — it would shadow ${route}`)
  }
  console.log(`Wrote ${prerendered ? 'the prerendered' : 'the'} ${route} page to ${file}`)
}
