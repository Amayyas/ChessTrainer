# ChessTrainer AI

**[chesstrainer.fr](https://chesstrainer.fr)** — live, free, and playable without
an account.

[![Live](https://img.shields.io/badge/chesstrainer.fr-live-1C1A16)](https://chesstrainer.fr)
[![CI](https://github.com/Amayyas/ChessTrainer/actions/workflows/ci.yml/badge.svg)](https://github.com/Amayyas/ChessTrainer/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FAmayyas%2FChessTrainer%2Fmain%2Fpackage.json&query=%24.engines.node&label=node&color=5FA04E)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)](tsconfig.json)
[![Licence](https://img.shields.io/badge/licence-AGPL--3.0-1C1A16)](LICENSE)

A chess trainer that analyses your games with Stockfish, explains what each move
was worth, and turns practice into something you actually come back to.

Every mode is playable without an account. The site is in French and in American
English, each page in both; the codebase is English throughout.

[![The AI Coach: an opponent answers each move, the coach says what it is worth, and a blunder stops the game until it is taken back](docs/screenshots/coach.gif)](https://chesstrainer.fr/coach)

## What it does

Every page comes in two languages, French at the root and English under `/en/`,
and in a day and an evening edition — paper and ink, or the same column on a warm
black page — following the system's setting or the player's choice in the footer.
The rules of each mode are in [docs/modes.md](docs/modes.md).

**AI Coach** — play an opponent at a level you choose, with a coach who says in
a sentence what each of your moves is worth: the piece it loses, the mate it
misses, the castling it throws away. On a mistake or a blunder the game stops,
and you take the move back, see the better one, or play on. The sentences are
built from Stockfish's analysis and hand-written rules, with no generative AI.
Every move carries a grade on seven tiers, from the engine's own move down to a
blunder, measured by the centipawns it lost against the best line.
[How a move is graded and explained](docs/move-grading.md). Hints are
revealed one step at a time, so you can ask for a nudge instead of the answer.
Free analysis, beside it, moves both sides from any position.
The opening is named as it is played, with the move that left theory. Finished
games can be replayed move by move, and from any move graded a
mistake or a blunder, the position before it can be taken up against the
engine to look for better — as practice, which earns no progression. A game
played on Lichess can be brought in by typing the player's name: the browser
reads their recent public games from Lichess's API, and the chosen one opens in
review. Any position can be shared or downloaded as an image, printed as the
board draws it.

**Battle** — six levels of opposition, from a beginner who misses tactics to
grandmaster strength; their Elo figures live in
[`src/engine/levels.ts`](src/engine/levels.ts). The engine is
the Stockfish 18 `lite-single` build (NNUE, single-threaded), which exposes
Stockfish's own `UCI_LimitStrength` + `UCI_Elo` strength model, calibrated by
its authors over 1320–3190. The top four levels set `UCI_Elo` directly, so their
rating is the number handed to the engine.

`UCI_Elo` bottoms out at 1320, and Stockfish 18 has no weaker setting — it no
longer hangs pieces the way the old engine's Skill Level 0 did. So the two
lowest levels weaken it themselves: the engine reports its top few moves, and
the app draws one with odds that fall off with what each move costs against the
best, so a beginner level can miss a tactic or settle for a lesser move. Their ratings are measured by play against the 1320
reference and against each other ([`scripts/calibrate-levels.mjs`](scripts/calibrate-levels.mjs)),
on the engine's own scale. Treat every number as ±150 — a way to
place yourself, not a rating earned against humans. An earlier ladder read a 96%
self-play score as precise and hid a 1500-point chasm between its top two levels
behind it; adjacent levels are now checked by the gap between them.

A game can be played **blindfold**: the board is hidden, the last move is shown
and announced, and moves are typed in the reader's notation, `Cf3` in French and
`Nf3` in English. The board comes back at the end of the game, or for a glance on
demand.

A game left before its end, here or against the coach's opponent, is kept in the
browser and can be gone on with, its clocks where they stood.

**Puzzles** — a daily series that climbs from easy to hard, and free practice at
the difficulty you choose, from beginner to expert. Puzzle Rush strings them together against the clock, each puzzle harder
than the last, until time or the allowed wrong moves run out — both set in
[`src/features/puzzle/rushSet.ts`](src/features/puzzle/rushSet.ts) — with a
personal ranking of the best runs that follows the account. The endgames every
player should know — the basic mates, king and pawn, Lucena, Philidor — are
played out against Stockfish at full strength until they are won or held, each
marked mastered once it is. And the player's own mistakes, found by the coach
in the games it has analysed to the end, come back as puzzles on a review schedule — the next
day, then further apart each time the better move is found.

**Piece Hunt** — an arcade mode: one champion piece, sixty seconds, three lives,
and a board of enemies that move back. Scores go to a worldwide leaderboard.

**Progression** — experience, levels, daily challenges and achievements across
every mode, kept locally for guests and synced to your account once you sign in.

<p align="center">
  <img src="docs/screenshots/hunt.png" width="49%" alt="Piece Hunt: the arcade mode, with the champion highlighted and reachable squares marked" />
  <img src="docs/screenshots/puzzle.png" width="49%" alt="Puzzles: the daily series, with free practice, the Rush, the endgames and the player's own mistakes in tabs above" />
</p>

## Stack

| Area         | Choice                                                            |
| ------------ | ----------------------------------------------------------------- |
| UI           | React 18 + TypeScript 5, Radix primitives                         |
| Build        | Vite 8                                                            |
| Styling      | Tailwind CSS 3                                                    |
| Routing      | React Router 7                                                    |
| Game logic   | chess.js                                                          |
| Board        | chessground                                                       |
| Engine       | Stockfish 18 (WASM) in a Web Worker                               |
| Global state | Zustand                                                           |
| Backend      | Supabase — Auth, PostgreSQL, Realtime, Storage, one Edge Function |
| Errors       | Sentry, optional                                                  |
| Hosting      | Netlify                                                           |
| Tests        | Vitest + Testing Library, Playwright, Lighthouse CI               |

## Requirements

A patched Node.js 22 or later, and npm. `engines` in `package.json` holds the
exact floor on each line.

The floor is a security one: earlier releases carry CVE-2026-111497, an
out-of-bounds write in the Brotli decoder. It sits above what the tools need —
Vite 8 and puppeteer-core 25 ask for `>=22.12`, and the puzzle import reads the
Lichess export with `node:zlib`'s zstd, which arrived in 22.15. `.nvmrc` pins
the exact release, which `nvm use` and the Netlify build both read.

## Install and run

```bash
npm install
npm run dev
```

The app is served on http://localhost:5173, in guest mode, with no further
setup.

## How it works

### The engine runs in the browser

Stockfish is compiled to WebAssembly and driven over UCI from a Web Worker, so
analysis never blocks the interface and no position is sent anywhere to be
analysed.

The build is single-threaded on purpose. The threaded build is faster but needs
`SharedArrayBuffer`, which requires cross-origin isolation (`COOP`/`COEP`)
— headers that constrain every third-party embed and every asset the page loads.
For the depths this app searches, the trade was not worth it.

Stockfish is loaded on demand rather than in the initial bundle: opening the
home page does not download several megabytes of engine.

### The server does not trust the client

The Supabase publishable key ships in the browser bundle, as it is meant to.
Anything the client merely _asserts_ is therefore worthless, which shapes two
decisions:

- **Row Level Security on every table**, with column-level grants where a
  player may edit part of a row but not all of it — you can change your
  username and your avatar piece, not the path to your photo.
- **Scores are validated server-side.** A Piece Hunt round is opened by an RPC
  that stamps it against the server's clock; the score is submitted against that
  round and checked for plausibility — points per capture, captures per second,
  minimum duration, rounds per hour. The client cannot insert into `scores` at
  all.

A profile photo goes through a server too: an Edge Function has it checked before
anyone sees it, and no client can write one directly. See
[moderation.md](docs/moderation.md).

This bounds cheating and makes it expensive; it does not eliminate it. A
fabricated round played out at a believable pace remains possible, as do
multiple accounts.

### Guests are first-class

No mode is behind a login. Progress is kept in `localStorage` and scoped to an
owner, so signing in adopts your guest progress and signing out does not leak it
to the next person on the same browser. Only the worldwide leaderboard needs an
account.

## Architecture

The [`docs/`](docs/) folder goes further than this page:

| Document                                  | What it covers                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| [modes.md](docs/modes.md)                 | The rules of each mode, progression, and what follows the account       |
| [languages.md](docs/languages.md)         | French and English: adding a phrase, a page, an email, a language       |
| [architecture.md](docs/architecture.md)   | Class diagrams of the engine, the modes, the stores and the data model  |
| [design-system.md](docs/design-system.md) | Palette, type, surfaces, motion and the board                           |
| [move-grading.md](docs/move-grading.md)   | How the coach grades a move and measures accuracy                       |
| [accessibility.md](docs/accessibility.md) | The boards for a screen reader and the keyboard, and the limits left    |
| [rendering.md](docs/rendering.md)         | The prerender, how each address is served, headers, surviving a deploy  |
| [testing.md](docs/testing.md)             | The test layers and how to prove a test can fail                        |
| [releasing.md](docs/releasing.md)         | From merge to release, the deploy budget, and when a release goes wrong |
| [moderation.md](docs/moderation.md)       | Profile photos: how one is checked, reported, and reviewed              |
| [backups.md](docs/backups.md)             | Backing up the database, and getting players back from a copy           |

Coding agents start from [AGENTS.md](AGENTS.md).

```
src/
├── App.tsx          # Every page at its address, in each language
├── routes.ts        # The addresses, French and English
├── seo.ts           # Titles, indexable pages, the sitemap's source
├── entry-server.tsx # The prerendered home pages
├── assets/          # Fonts and pieces
├── components/
│   ├── Board/       # Board, evaluation bar, move list, keyboard field
│   ├── UI/          # Buttons, tags, boxes, dialogs
│   └── Layout/      # Masthead, navigation, footer, language suggestion
├── features/        # One folder per functional module
│   ├── coach/       # AI Coach mode
│   ├── battle/      # AI battle mode
│   ├── puzzle/      # Puzzle mode
│   ├── hunt/        # Piece Hunt arcade mode
│   ├── home/        # Landing page and dashboard
│   ├── profile/     # User profile
│   ├── progression/ # XP, levels, badges, daily challenges, sync
│   ├── share/       # A position as a printed image
│   ├── theme/       # The day and evening editions
│   ├── seo/         # Per-route title, canonical, hreflang and noindex
│   ├── auth/        # Sign-in and the route guard
│   ├── legal/       # Notices and privacy policy
│   └── leaderboard/ # Global leaderboard
├── engine/          # Stockfish wrapper (Web Worker), levels, the opponent
├── i18n/            # The two languages
├── store/           # Zustand global state
├── lib/             # Design tokens, fonts, Supabase client, monitoring
├── hooks/           # Custom React hooks
├── test/            # Test setup, and guards on files that are not code
└── utils/           # Chess helpers, notation, formatters
```

The `@/` alias points to `src/`.

### Design tokens

Colours, typefaces and the brand live in
[`src/lib/design-tokens.ts`](src/lib/design-tokens.ts), which the Tailwind
config imports. The boards read from it too: chessground draws into a node of
its own, out of Tailwind's reach, so the squares, the marks and the coach's
arrow take their colours from custom properties set from the tokens — and a
change of palette is still a change to one file.

## Backend setup (optional)

Every mode is playable without a backend: the app detects that no Supabase
project is configured and runs in guest mode. Only accounts and the worldwide
leaderboard need the steps below.

### 1. Create the project

1. Sign in on [supabase.com](https://supabase.com) and create a new project.
   Note the database password somewhere safe; it is shown only once.
2. Open **Connect** at the top of the project and copy its URL, then
   **Settings > API Keys** and copy the **publishable** key (`sb_publishable_…`).
   Supabase is retiring the legacy `anon` and `service_role` keys: do not start
   with those.
3. Copy `.env.example` to `.env.local` and paste both values:

   ```bash
   cp .env.example .env.local
   ```

   The variable is still called `VITE_SUPABASE_ANON_KEY`; its value is the
   publishable key. That key is meant to be public — it is shipped in the browser
   bundle, and Row Level Security is what actually protects the data. Never put a
   secret key (`sb_secret_…`) in this file.

### 2. Create the tables

`supabase/migrations/` holds the whole schema: tables, Row Level Security
policies, privileges, the score-validation functions, the trigger that creates a
profile on sign-up, the storage bucket for profile photos, and the realtime
publication the leaderboard subscribes to.

Use the [Supabase CLI](https://supabase.com/docs/guides/cli), which records what
it has applied and later runs only what is new:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote
```

`--remote` means the linked project. Without it, version 3 of the CLI applies the
migrations to the local database and leaves the project as it was.

Without the CLI, open **SQL Editor** in the dashboard and run each file in
`supabase/migrations/` once, in filename order (they are timestamped, so
alphabetical is chronological). Keep note of the last one you ran: several fail
when run a second time, on a constraint or a column that is already there. Pick
one way and keep to it — the CLI does not know about files run by hand.

Check it worked under **Table Editor**: `profiles`, `scores`, `hunt_rounds`,
`progression`, `photo_attempts`, `photo_reports` and `hidden_photos` should be
listed, each with Row Level Security on.
Puzzle progress is a column on `progression`, not a table of its own.

### 3. Set the URLs

Under **Authentication > URL Configuration**:

- **Site URL** — `http://localhost:5173` while developing, the deployed address
  once online.
- **Redirect URLs** — for `http://localhost:5173` and, once deployed, for
  `https://<your-domain>`, add the four pages a Google sign-in or an email sends
  a player back to: `/profile`, `/en/profile`, `/nouveau-mot-de-passe` and
  `/en/new-password`. The list is matched exactly, and a missing entry falls back
  to the Site URL.

Under **Authentication > Providers > Email**, turn **Confirm email** off while
testing, unless you want to click a confirmation link for every test account.

The two emails the app sends are written in both languages in
`supabase/templates/`; paste each into the dashboard, with its subject from
`supabase/config.toml`. Supabase's built-in mail service is for testing only: a
site with real players needs its own SMTP. Both are described in
[releasing.md](docs/releasing.md#settings-that-live-outside-the-repository).

### 4. Google sign-in (optional)

The button is shown regardless; it only works once this is done.

1. In [Google Cloud Console](https://console.cloud.google.com), create a
   project, then **APIs & Services > OAuth consent screen**: choose
   **External**, fill in the app name and your email, and add your own address
   under **Test users** so you can sign in before the app is published.
2. **Credentials > Create credentials > OAuth client ID**, type **Web
   application**. Under **Authorised redirect URIs**, paste the callback shown
   by Supabase in **Authentication > Providers > Google** — it looks like
   `https://<project-ref>.supabase.co/auth/v1/callback`. Add
   `http://127.0.0.1:54321/auth/v1/callback` as well if you intend to sign in
   against a local stack; that is where its own auth service listens, and Google
   rejects any callback not listed here.
3. Copy the generated **Client ID** and **Client secret** into that same
   Supabase Google provider panel, enable it, and save.

Nothing changes in the app itself: the provider is read from the project.

### 5. The `profile-photo` function

Deploy it even if you do not want photos: deleting an account asks it to remove
the player's files first, and stops there when it does not answer.

```bash
npx supabase functions deploy profile-photo
```

It works under the project's secret key named `default`, which Supabase hands it
in `SUPABASE_SECRET_KEYS`; there is nothing to copy. An older project may have to
create its new keys first, in **Settings > API Keys**.

Uploading a photo also takes an OpenAI key, which checks each one before anyone
sees it. Without the key every upload is refused and players keep their avatar
piece. See [moderation.md](docs/moderation.md#deploying).

### Running the backend locally

Docker is required. `supabase/config.toml` is already set up for this app —
port 5173, and the `/profile` callback in the allow-list.

```bash
npx supabase start   # applies supabase/migrations automatically
npx supabase status  # prints the local URL and publishable key for .env.local
```

For local Google sign-in, put the same credentials in `supabase/.env` (git
ignored, see `supabase/.env.example`). Without it the stack still starts and
email sign-in works; only the Google button is inert.

## Scripts

| Script                     | Purpose                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run dev`              | Development server with HMR                                      |
| `npm run build`            | Type check, production build, then the prerendered pages         |
| `npm run preview`          | Serve the production build locally                               |
| `npm run lint`, `lint:fix` | ESLint, and ESLint fixing what it can                            |
| `npm run format`           | Apply Prettier                                                   |
| `npm run typecheck`        | `tsc --noEmit`                                                   |
| `npm test`                 | Vitest unit tests                                                |
| `npm run test:watch`       | Vitest in watch mode                                             |
| `npm run test:coverage`    | Vitest with a coverage report                                    |
| `npm run test:e2e`         | Playwright against `dist/`; build first                          |
| `npm run db:test`          | Start the Postgres the policy tests need (Docker)                |
| `npm run test:rls`         | The database policy tests                                        |
| `npm run db:types`         | Regenerate the row types from the migrations (Docker)            |
| `npm run db:backup`        | Back up production, and prove the copy restores (Docker)         |
| `npm run size`             | Check the bundle size budget against `dist/`                     |
| `npm run ci`               | The checks CI runs, in order, browser tests and Lighthouse aside |
| `npm run vendor:stockfish` | Download the pinned engine build                                 |
| `npm run import:puzzles`   | Top up the puzzles from the Lichess database                     |
| `npm run build:openings`   | Rebuild the opening book                                         |
| `npm run calibrate:levels` | Measure the levels by play                                       |

Run `npm run ci` before every push. It needs Docker, for the policy tests.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull
request and every push to `main`. The `main` branch is protected: every job in
the table below must pass before a merge, and so must **CodeQL**.

Required checks are matched **by name**. Renaming one of those jobs does not
weaken the gate, it jams it: the old name never reports again and every pull
request stays blocked until the protection is updated to match.

| Job                      | Contents                                                                         |
| ------------------------ | -------------------------------------------------------------------------------- |
| Quality (Node 22 and 24) | `format:check`, `lint`, `typecheck`                                              |
| Unit tests               | Vitest + coverage, published as an artifact                                      |
| Build & bundle budget    | dependency audit (`scripts/audit-gate.mjs`), production build, size-budget check |
| Database policies        | Row Level Security, the score RPCs and the backup, on a real Postgres            |
| Lighthouse               | Performance & accessibility audit, 3 runs, report artifact                       |
| Browser smoke            | Playwright against the production build, in guest mode                           |
| Lint scripts & workflows | shellcheck on the shell scripts, actionlint on the workflows                     |

[`codeql.yml`](.github/workflows/codeql.yml) runs separately, on the same
triggers plus a weekly pass — new rules ship regularly, and code that was clean
last month can stop being so untouched. It is a required check too.

It reads the app's TypeScript. The database is where this project's real
security lives — the Row Level Security policies and the score validation — and
none of that is TypeScript, so CodeQL never sees it.

### Size budgets

Defined in [`scripts/check-bundle-size.mjs`](scripts/check-bundle-size.mjs),
expressed in gzip. Shipping a chess engine to the browser makes bundle weight a
standing risk, so a regression is made visible on the PR that introduces it.

There are four, on the initial JavaScript, the CSS, the Stockfish engine and
the puzzle set — the last two loaded on demand. The limits live in the script
alone, so they are not repeated here: `npm run size` prints each one beside what
the build actually weighs.

The build here sets `VITE_SENTRY_DSN`, because production does. Without it the
guard in `monitoring.ts` is statically false, the dynamic import is dropped as
dead code, and the whole Sentry chunk vanishes — 27 kB that every player
downloads and that the budget never saw.

"Initial JavaScript" is read from the Vite build manifest — the entry chunk and
its static imports only. The lazily loaded route chunks are reported for
visibility but do not count against it, since the first paint never downloads
them.

### Database policies

Everything that stops one player reading another's data, or posting a score they
never earned, lives in `supabase/migrations` — and nothing else in this
repository can see it. CodeQL does not read SQL, and the browser tests only
exercise code the database has already let through.

`npm run test:rls` runs the policies rather than reading them: a real Postgres,
the real migrations applied in order, and assertions written from the attacker's
side. `npm run db:test` brings up the database for it locally, which needs
Docker.

The little of Supabase the migrations lean on — `auth.uid()`, `auth.users`, the
`anon` and `authenticated` roles — is recreated by
[`supabase/tests/bootstrap.sql`](supabase/tests/bootstrap.sql). The policies
themselves are never copied: they are applied from the same files a deployment
gets.

### Lighthouse thresholds

Configured in [`lighthouserc.json`](lighthouserc.json), three runs each on the
home page and the coach. On the home page performance, accessibility and best
practices block the merge and SEO only warns. The coach boots a chess engine, so
its performance only warns; accessibility and best practices still block. The
scores themselves live in that file alone.

## Deployment

Deployed at **[chesstrainer.fr](https://chesstrainer.fr)**, from `main`, once per
release: production builds only when release-please's release PR is merged, and
every other merge to `main` goes live with the next release.

The app is static: `npm run build` produces `dist/`, which is served from a CDN.
There is no server to run — the database lives in Supabase.

[`netlify.toml`](netlify.toml) holds the whole configuration. The part that
matters is the rewrite: without it a direct hit on `/coach` asks the CDN for a
file that does not exist and gets a 404, and only a link shared or reloaded
would ever reveal it, since navigating from the home page never touches the
server.

`chesstrainer-ai.netlify.app` redirects to the domain rather than serving the
app a second time. `localStorage` is scoped per origin, so a second live address
means a second, silently divergent guest progression for anyone who bookmarked
it — and duplicate pages for search engines. The redirect sits before the SPA
rewrite in [`netlify.toml`](netlify.toml), which matches any host and would
otherwise swallow it.

[`site-check.yml`](.github/workflows/site-check.yml) compares what production
serves with the latest release, every six hours.

It must be served from the **root of a domain**. The engine is loaded from an
absolute path (`/stockfish/stockfish.js`), so a deployment under a sub-path
would leave the coach unable to start unless Vite's `base` is set to match.

These environment variables are read **at build time** — Vite writes them into
the bundle rather than reading them at runtime, so changing one means
rebuilding:

| Variable                  | Effect if missing                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`       | Runs in guest mode: no accounts, no leaderboard                                    |
| `VITE_SUPABASE_ANON_KEY`  | Same                                                                               |
| `VITE_SITE_URL`           | Relative social preview paths; no sitemap, `llms.txt`, canonical or hreflang links |
| `VITE_SENTRY_DSN`         | No error reporting; the SDK is never loaded                                        |
| `VITE_SENTRY_ENVIRONMENT` | Reports go under the build mode                                                    |

Some settings live outside the repository, and sign-in fails without one of
them: the deployed pages have to be in Supabase's **Redirect URLs**. They are all
listed in
[releasing.md](docs/releasing.md#settings-that-live-outside-the-repository).

### Error reporting

Errors go to Sentry when `VITE_SENTRY_DSN` is set, and nowhere otherwise — the
SDK is not even downloaded.

It loads dynamically, after first paint, so its ~27 kB never delays the app or
counts against the initial bundle budget. Native `error` and `unhandledrejection`
listeners are installed synchronously and buffer whatever happens in the
meantime, so startup is not a blind spot.

Source maps are uploaded when `SENTRY_AUTH_TOKEN` is set, so a stack trace names
a file and a line rather than `index-BQu1muf7.js` and a column. They are built as
`hidden` — written for the upload, no `sourceMappingURL` comment, deleted once
sent — because a map that is generated and never removed is a map that gets
served. Without the token none of this happens and the output is unchanged.

Nothing secret leaves with them: this code is AGPL and readable on GitHub. What
the upload buys is Sentry resolving minified frames, nothing more. A failed
upload warns and lets the build through, since losing resolution is not worth
losing a deploy.

Note the missing `VITE_` prefix on that variable and the other `SENTRY_` ones. It is deliberate: they are
read by the build, and anything prefixed `VITE_` is written into the bundle and
served to every visitor — which is the last thing an auth token should be.

No IP address, no account identifier and no session recording are collected, and
tracing is stripped at build time rather than merely disabled at runtime. The SDK
is imported by destructuring rather than as a namespace: a namespace import
forces the bundler to keep Session Replay and User Feedback, which took the chunk
from 27 kB to 172 kB.

## Privacy

Players can delete their account themselves: the photo files go first, then
`delete_my_account()` removes the auth user, and every table a player has rows in
cascades from it. Two things outlive it, and the privacy page says so: a photo
taken down by reports, until it has been reviewed, and the backups already made,
[kept 30 days at most](docs/backups.md).

The in-app notices are at `/mentions-legales` and `/confidentialite`, and in
English at `/en/legal-notice` and `/en/privacy`. The French text is the one that
binds.

## Security

Found a vulnerability? Please report it privately — see
[SECURITY.md](SECURITY.md), which also lists what is already known and
accepted, so you can tell a finding from a design decision.

## Credits

[Stockfish](https://stockfishchess.org) is licensed under the GPL v3; its
licence ships alongside the binary in
[`public/stockfish/`](public/stockfish/LICENSE.txt).

The boards are drawn by Lichess's
[chessground](https://github.com/lichess-org/chessground), licensed under the
GPL v3 or later. The pieces are Maxime Chupin's mpchess set, as Lichess ships
it, under the same licence; where they come from and their licence are in
[`src/assets/pieces/mpchess/`](src/assets/pieces/mpchess/README.md).

The puzzles are imported from the
[Lichess Open Database](https://database.lichess.org) (CC0) and re-screened with
Stockfish — see [`scripts/import-lichess-puzzles.mjs`](scripts/import-lichess-puzzles.mjs).
The opening book is Lichess's
[chess-openings](https://github.com/lichess-org/chess-openings) table (CC0),
named in both languages — see [`scripts/build-openings.mjs`](scripts/build-openings.mjs).

## Licence

Copyright © 2026 Amayyas Aouadene. Released under the
**[GNU AGPL v3](LICENSE)**.

Read it, learn from it, fork it. The condition that matters is section 13: if
you modify it and let anyone reach it over a network — publicly or not — you
have to offer those users the complete corresponding source, build and install
scripts included, at no charge. Not a diff, and not only when the service is
public.

That is the difference between AGPL and GPL, and the whole reason for choosing
it: a chess trainer is deployed rather than shipped, so GPL's obligation, which
triggers on distributing a binary, would never fire at all.

Stockfish keeps its own GPL v3 licence, unchanged, and the npm dependencies
keep theirs. The engine is a separate program the app talks to over UCI in a
Web Worker, not a library it links against. chessground and the mpchess pieces
are built into the app; section 13 of the GPL v3 is what lets GPL code be
combined with AGPL code, each part keeping its licence.
