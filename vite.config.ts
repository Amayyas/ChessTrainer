import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { INDEXABLE_ROUTES, llmsTxt } from './src/seo'

/**
 * Absolute URLs for the social preview tags.
 *
 * Scrapers do not run the app, so these have to be in the served HTML rather
 * than set from React. The site has no domain yet: when VITE_SITE_URL is unset
 * the placeholder collapses to nothing and the paths stay relative, which is
 * degraded but valid — rather than shipping a literal `%VITE_SITE_URL%`.
 */
function siteUrl(mode: string): Plugin {
  const value = (loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL ?? '').replace(/\/$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.split('__SITE_URL__').join(value),
  }
}

/**
 * robots.txt, sitemap.xml and llms.txt, generated rather than committed.
 *
 * Each states the real domain, so none can be a static file in public/ without
 * repeating a value that already lives in the environment, and the sitemap and
 * llms.txt, whose links must be absolute, are left out of a build that has no
 * domain. Without them the SPA rewrite answers each address with the app's HTML
 * and HTTP 200: a crawler asking for the sitemap is handed a web page and a
 * submission to Search Console fails, and an agent reads a malformed index.
 */
const ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  '#39': "'",
  lt: '<',
  gt: '>',
}

function discoveryFiles(mode: string): Plugin {
  const site = (loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL ?? '').replace(/\/$/, '')
  return {
    name: 'discovery-files',
    generateBundle() {
      // No domain, no sitemap: <loc> must be absolute, so emitting one from a
      // build with VITE_SITE_URL unset — which is every local build and every
      // fork — would publish a file no crawler can read.
      if (site) {
        const urls = INDEXABLE_ROUTES.map((path) => `  <url><loc>${site}${path}</loc></url>`).join(
          '\n',
        )
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        })
      }
      // Everything is public; the only thing worth saying is where the sitemap
      // is. Named only when a domain is configured, since a relative sitemap
      // reference is not valid.
      const sitemap = site ? `Sitemap: ${site}/sitemap.xml\n` : ''
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n${sitemap}`,
      })
      if (!site) return
      // The summary is the one index.html gives search engines, read from it
      // rather than written a second time, as the text it stands for: entities
      // decoded and the lines run together.
      const attribute = /<meta\s+name="description"\s+content="([^"]+)"/.exec(
        readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8'),
      )?.[1]
      if (!attribute) this.error('index.html has no meta description for llms.txt to quote')
      const summary = attribute
        .replace(/&(amp|quot|apos|#39|lt|gt);/g, (_, name: string) => ENTITIES[name]!)
        .replace(/\s+/g, ' ')
        .trim()
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llmsTxt(site, summary) })
    },
  }
}

/**
 * Preloads the roman of the interface font.
 *
 * A browser asks for a web font only once it has the CSS and has laid out text
 * that needs it, so a first visit painted in the fallback and reflowed when
 * Newsreader arrived. A preload starts the download with the HTML instead. Only
 * the latin roman: it is the one file every page sets text in, while the italic
 * and the other subsets stay on demand. The build fails if the file goes
 * missing, rather than shipping a preload that points at nothing.
 */
function preloadFonts(): Plugin {
  // The same prefix the CSS asks for the file under, or the preload fetches a
  // different URL and the font is downloaded late a second time.
  let base = '/'
  return {
    name: 'preload-fonts',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const font = Object.keys(ctx.bundle ?? {}).find((file) =>
          /newsreader-latin-opsz-normal-[\w-]+\.woff2$/.test(file),
        )
        if (!font) throw new Error('preload-fonts: the Newsreader roman is not in the bundle')
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `${base}${font}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
            },
            injectTo: 'head',
          },
        ]
      },
    },
  }
}

export default defineConfig(({ mode, isSsrBuild }) => {
  // Read through loadEnv rather than process.env: Vite does not populate
  // process.env from .env files while it is evaluating this config, so a token
  // placed in .env as documented would be read as absent. loadEnv reads those
  // files and still lets a real environment variable win, which is how Netlify
  // provides it.
  //
  // The SENTRY_ prefix does not expose anything to the browser — that is
  // envPrefix's job, and it remains VITE_. These stay build-only.
  const env = loadEnv(mode, process.cwd(), 'SENTRY_')

  // Uploading maps needs a token. Without one — every local build, every fork,
  // every CI run — none of this happens and nothing about the output changes.
  const authToken = env.SENTRY_AUTH_TOKEN

  return {
    plugins: [
      react(),
      siteUrl(mode),
      discoveryFiles(mode),
      preloadFonts(),
      /**
       * Source maps for the error reports.
       *
       * Without them a stack trace names index-BQu1muf7.js and a column number,
       * which says an error happened and nothing about where. With them it names
       * the file and line that were written.
       *
       * Nothing secret is being handed over: this code is AGPL and readable on
       * GitHub. What the upload buys is Sentry resolving minified frames, not
       * privacy either way.
       */
      ...(authToken
        ? [
            sentryVitePlugin({
              authToken,
              org: env.SENTRY_ORG ?? 'amayyas',
              project: env.SENTRY_PROJECT ?? 'chesstrainer',
              // The organisation lives in the EU region, and the default here is
              // the US one — a mismatch fails the upload rather than silently
              // sending data across, but it fails every build until it is set.
              url: env.SENTRY_URL ?? 'https://de.sentry.io',
              sourcemaps: {
                // Deleted once uploaded. Emitting them is necessary; serving them
                // is not, and a stray .map in dist would be published.
                filesToDeleteAfterUpload: ['./dist/**/*.map'],
              },
              // A build that cannot reach Sentry must not stop a deploy: the
              // reports lose their resolution, the players lose nothing.
              errorHandler: (error) => {
                console.warn('[sentry] source maps not uploaded:', error.message)
              },
            }),
          ]
        : []),
    ],
    // Sentry ships its tracing and debug code unless these are switched off at
    // build time; tracesSampleRate only disables tracing at runtime, leaving the
    // bytes in the bundle. This app reports errors and nothing else.
    define: {
      __SENTRY_DEBUG__: false,
      __SENTRY_TRACING__: false,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    // The SSR build only ever produces entry-server.js for scripts/prerender.mjs
    // to import — nothing under public/ is served from dist-ssr, so copying the
    // Stockfish engine and fonts in there is pure waste, and it briefly caught
    // ESLint on Stockfish's generated JS before dist-ssr was added to its ignores.
    publicDir: isSsrBuild ? false : undefined,
    build: {
      // The manifest lets the size guard tell the initial bundle apart from the
      // lazily loaded route chunks, so its budget measures first-load JS only.
      manifest: true,
      // "hidden" rather than true: the maps are written for the upload, but no
      // sourceMappingURL comment is added, so a browser never asks for one. Sentry
      // matches them by debug id instead. Off entirely without a token, since a
      // map that is generated and never deleted is a map that gets deployed.
      sourcemap: authToken ? ('hidden' as const) : false,
      // Vite inlines any asset under 4 KB as a data: URI, and the figurine
      // subset weighs 3 KB. The Content-Security-Policy allows fonts from 'self'
      // only, so an inlined font is a blocked one. Fonts are always emitted as
      // files; everything else keeps the default.
      assetsInlineLimit: (file: string) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    },
    server: {
      port: 5173,
      open: false,
    },
    test: {
      environment: 'jsdom',
      // Tests always run as if nothing were configured: that is what CI sees (it
      // holds no secrets) and it keeps them off the network entirely.
      //
      // VITE_SITE_URL belongs here for a different reason. Vitest reads .env
      // like any other Vite command, so without pinning it a developer who
      // copied .env.example got a placeholder domain and a failing SEO test —
      // on a machine where nothing was wrong. Anything a test asserts about must
      // come from the test, not from the working copy it happens to run in.
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_SITE_URL: '' },
      setupFiles: ['./src/test/setup.ts'],
      // The Edge Functions' decisions too: the code that runs on Deno is kept
      // to wiring, and what it decides lives beside it in plain TypeScript.
      include: ['src/**/*.{test,spec}.{ts,tsx}', 'supabase/functions/**/*.test.ts'],
      // Deno's way of naming a package, which Node cannot resolve: a function's
      // test gets the copy the app installs.
      alias: [{ find: /^npm:(@[^/]+\/[^@]+)@.+$/, replacement: '$1' }],
      coverage: {
        provider: 'v8',
        reporter: ['text-summary', 'lcov'],
        reportsDirectory: './coverage',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/main.tsx',
          'src/vite-env.d.ts',
          'src/lib/database.types.ts',
          'src/test/**',
          'src/**/*.{test,spec}.{ts,tsx}',
        ],
        // A few points below the current totals — measured, not aspirational:
        // enough headroom that adding one lightly tested component does not
        // fail the build, tight enough that deleting a tested module, or
        // landing a feature with no tests, does. Ratchet up when the real
        // numbers move, never down to make a red run green.
        thresholds: {
          statements: 73,
          branches: 59,
          functions: 73,
          lines: 74,
        },
      },
    },
  }
})
