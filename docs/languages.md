# French and English

Every page is written twice, in French and in American English. This page says
how the two are kept side by side, and what to do to add a phrase, a page, an
email or a language. The code is in [`src/i18n/`](../src/i18n/) and
[`src/routes.ts`](../src/routes.ts).

## The address decides

French lives at the root and English under `/en/`, with slugs of its own:
`/mot-de-passe-oublie` and `/en/forgot-password` are the same page. The address
alone decides the language (`localeOf`), so a shared link opens in the language
it was shared in, a crawler finds each version at an address of its own, and
nothing is stored.

- `PATHS` in [`src/routes.ts`](../src/routes.ts) holds every page's address in
  each language. `ROUTES` is the French half.
- `LocaleProvider` sets the language for everything below it, and the document's
  `lang`, which is what gives a screen reader the right voice.
- `translatePath` finds the same page in the other language. An address that is
  no page goes to the other home page.

**No page redirects on the browser's language.** The footer carries a link to the
same page in the other language, and
[`LanguageSuggestion`](../src/components/Layout/LanguageSuggestion.tsx) offers it
once to a reader whose browser asks for it. Following the offer or declining it
settles the question for good on that device.

## Adding a phrase

Nothing the player reads is written in a component. It goes in the feature's
`messages.ts`:

```ts
export const HUNT_MESSAGES = defineMessages({
  fr: { score: (points: number) => `Score : ${points}` },
  en: { score: (points: number) => `Score: ${points}` },
})

// in the component
const t = useMessages(HUNT_MESSAGES)
```

- The shape comes from the French. An English set that lacks a phrase, or has one
  the French does not, fails to compile.
- A phrase that takes a value is a function, never a sentence glued together from
  pieces: word order, plurals and punctuation differ between the two.
- Numbers and dates go through `src/utils/format.ts`, which formats them with
  `LANGUAGE_TAG`.
- English is American: spelling, the comma before "and" in a list, the quotes.
- French keeps its no-break spaces before `:`, `;`, `?` and `!`.

**Links go through `usePaths()`**, which gives every address in the language of
the page. An address written by hand sends an English reader to a French page.

## Stores hold codes, not sentences

A store or a hook says what happened with a code — `'rate-limited'`,
`{ kind: 'loses', … }` — and the page turns it into words. A sentence kept in
state stays in the language it was written in after the reader has switched.

There is one exception. The activity feed stores the French sentence, because it
is synced with the account and an older client reading it back must find the text
it knows; `activityText.ts` reads it back and says it again in the reader's
language. The French names of the levels stay in `src/engine/levels.ts` for the
same reason, with the English beside them in `levelText.ts`.

## Moves

chess.js writes moves with English letters. The pages print them in figurine
notation, which has no language, and pair each figurine with the reader's letter
for a screen reader. The field under a board reads the reader's own notation —
R, D, T, F, C in French, K, Q, R, B, N in English — from `PIECE_LETTERS` in
[`src/utils/notation.ts`](../src/utils/notation.ts).

R is a rook in English and a king in French, so a move is never read without
knowing the language of the page.

## Adding a page

1. `ROUTES` and `PATHS.en` in `src/routes.ts`.
2. `INDEXABLE` and `TITLES`, in both languages, in `src/seo.ts`.
3. `PAGES` in `src/App.tsx`.
4. The page's `messages.ts`, and its case in the feature's `english.test.tsx`.
5. If the page is the target of an email or of the Google sign-in, both of its
   addresses go into Supabase's Redirect URLs — see
   [releasing](releasing.md#settings-that-live-outside-the-repository).

The sitemap, `llms.txt`, the canonical and `hreflang` links and the per-page HTML
files follow from the first two. See [rendering](rendering.md).

## What is not in `messages.ts`

- **The legal pages** hold one whole text per language in
  `src/features/legal/`, since a clause does not translate phrase by phrase. The
  French one binds, and the English one says so. A change to one is a change to
  both.
- **The auth emails** cannot know the reader's language, so each says everything
  twice. They are in `supabase/templates/`, with their subjects in
  `supabase/config.toml`, and the hosted project reads neither: after a change,
  paste both into the Supabase dashboard.
- **The home page's description and social preview** are French in `index.html`
  and turned into English for the English pages by `withRouteHead` in
  `src/seo.ts`. The social image is the same for both.
- **The names of the openings** are generated in both languages by
  [`build-openings.mjs`](../scripts/build-openings.mjs), from the French wording
  in `scripts/lib/openings-fr.mjs`.

## What holds it

- **The compiler**, for a missing phrase.
- **An `english.test.tsx` per feature.** It renders the page in both languages and
  asserts with `frenchIn` ([`src/test/frenchIn.ts`](../src/test/frenchIn.ts)) that
  the English carries no French, in its text and in what a screen reader is told.
  The control is the French render, which must be caught: a check that finds
  nothing in French finds nothing at all.
- **`emailTemplates.test.ts`**, which holds the two halves of each email together.
- **The browser tests**, which open the English pages in a real build.

`frenchIn` looks for accented letters and a list of common French words. It misses
a French word that is in neither, so read the English page as well.

## Adding a third language

`LOCALES`, `LANGUAGE_TAG` and `LANGUAGE_NAME` in `src/i18n/locale.ts`, then the
compiler lists much of what is missing. It does not list everything: `localeOf`
knows a single prefix, `withRouteHead` rewrites the head for English alone, and
`defineMessages` names its two languages. The emails, the legal
pages and the opening names are written by hand.
