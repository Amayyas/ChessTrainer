# Design system: the chess column

The interface takes the chess column of a daily paper as its model: paper, ink,
one red, a news serif, rules instead of boxes, and the printed diagram. This
page states the rules. The values live in
[`src/lib/design-tokens.ts`](../src/lib/design-tokens.ts), which Tailwind reads;
nothing here restates a colour, a size or a duration, so it cannot drift from
them.

## Colour

- `paper`, `paper-bright`, `paper-deep` — the page; a sheet laid on it (light
  squares, fields, boxed asides); a flat tint for the rare place a rule alone
  does not separate.
- `ink`, `ink-soft`, `ink-faint` — text and rules; captions; metadata on the
  page only (it falls below AA on deep paper).
- `rubric` — the corrector's red. It marks what needs attention and nothing
  else: a wrong move, the coach's arrow, the current section, keyboard focus.
  It is never decoration and never a second accent.

- `diagram-light`, `diagram-ink` — the two sides, not the page: the diagram's
  squares, White's and Black's shares of the evaluation bar, the promotion
  picker's ground. Use them wherever a colour means a side; the page's paper
  and ink swap at night, and these do not.

Every text pair is held to WCAG AA by
[`design-tokens.test.ts`](../src/lib/design-tokens.test.ts). A new pair goes
into that test before it goes into a component.

### The evening edition

The same column, printed for reading at night: `nightprint` beside
`newsprint` in the tokens, a warm black page, cream ink, a lighter rubric, and
the same AA pairs held for both. Classes never name an edition — `bg-paper` is
the page's paper in either — because the palette reaches the page as custom
properties (`editionVariables`), which a Tailwind plugin swaps:

- by default, on the system's `prefers-color-scheme`;
- with `data-theme="night"` or `"day"` on `<html>`, for the edition the player
  picks in the footer (Auto, Day, Evening), kept on the device by
  `src/features/theme/edition.ts`.

The diagram dims its paper at night and keeps its ink, so the pieces, drawn
for a light ground, still read; the board is handed both editions' squares and
`.board-squares` in `src/index.css` picks one.

**Known limit:** a forced edition is applied by the app's script, so a player
who picked the opposite of their system sees the system's edition for the
moment before it runs. An inline script in the document's head would close
that gap, and the Content-Security-Policy allows no inline script.

## Type

- One family, Newsreader, self-hosted from
  [`src/lib/fonts.ts`](../src/lib/fonts.ts). The roman's optical-size axis
  follows the font size, so a headline gets the display cut without asking for
  it.
- Italic comes in the regular only, as the static regular declared in
  `src/index.css`: nothing is set in bold italic, which the browser would
  fake.
- The roman is preloaded, and the fallbacks are local serifs reshaped to its
  metrics (`fallbackFaces`), so the page does not move when it arrives. Their
  scales are measured at the sizes and weights the pages set: a new size can
  mean measuring them again, and a change of family always does.
- Medium is the headlines' weight and nothing else's: its fallback is scaled
  for their sizes, and would set text at body size too wide.
- The scale: `text-kicker`, `text-caption`, `text-body`, `text-lead`,
  `text-heading`, `text-title`, `text-headline`, `text-display`, and no other
  size: the theme offers none of Tailwind's own, and text that names no size is
  body text.
- Kickers are capitals with tracking: the served font has no true small caps.
- Figures that line up in a table use `tabular-nums lining-nums`.

## Surfaces

- No rounded corners, no shadows, no cards. Structure comes from rules: a
  section opens with a double rule, columns are separated by a hairline, an
  aside is a box with a one-pixel ink border on `paper-bright`.
- No gradients and no decorative backgrounds.

## The page

Every page is set the way the profile is, from shared pieces rather than by hand:

- `PageHeader` opens it: the page's figurine, the one the navigation gives it,
  beside the title and an italic standfirst. The legal pages have none.
- Key figures are a `BoxScore`: each under an ink rule of its own, its name above
  it. No hand-written copies; a test looks for them.
- A page with a board takes its columns from
  [`playLayout.ts`](../src/components/Board/playLayout.ts): the board at the left
  edge, the panel ruled off beside it, each part of the panel opened by a
  hairline.
- A list of settings or of texts is rows: the name at the left, the content at the
  right, a hairline between two rows. On a phone the name goes above.
- One boxed aside at most, for what the player needs first: the coach's word,
  what the puzzle asks, the result of a game.
- A figurine that stands for a choice, a level or a badge is a `Seal`: solid ink
  once chosen or earned, dashed while it is still to do, a thin outline
  otherwise. It is decoration, hidden from assistive tech, so the words beside it
  say its state too; what is said nowhere else, a rank for instance, is not a
  `Seal`.
- A player's photo keeps its own colours, square and framed by a hairline. It is
  the one thing on a page the palette does not decide: a face in grey, at the
  size a list gives it, is nobody in particular.

## Icons and notation

- No icon library. Chess figurines are the pictograms; actions are named in
  words.
- The mark is the figurine knight, ink on paper: the favicon draws it from the
  figurine face's own outline. The social image sets the masthead around the
  name; `scripts/render-social-image.mjs` renders it from the brand, the
  palette and the modes' titles, and a test fails when it no longer matches
  them.
- Moves are written in figurine notation. Grades use the chess annotation signs
  (`!`, `?!`, `?`, `??`), ★ for the best move, and ✓✓ and ✓ for very good and
  good moves.
- A state is told by ink, never by colour alone: an earned badge is a solid
  seal, one still to earn a dashed outline with how far along it is; in the
  accuracy chart a win is solid, a draw hatched, a loss empty. Each is said in
  words beside it.

## Motion

A piece glides to its square and the coach's arrow fades in, for the durations
in `durations`. Nothing else moves: nothing animates in on arrival and nothing
lifts under the pointer. Under `prefers-reduced-motion: reduce`, pieces jump
and nothing fades.

## Focus

Keyboard focus is a two-pixel `rubric` ring around a two-pixel `paper` band. On
the page the ring carries the contrast; on a dark surface, where the rubric
alone would not, the band does.

## The board

Every board is drawn by chessground and set as the column prints its diagram,
from the `board` tokens:

- The light squares are `paper-bright`; the dark ones are hatched in ink. A
  "Plain squares" toggle under each board the player plays on fills them with a
  plain grey instead, kept on the device and offered in the
  settings too. The landing's diagram is the page's
  figure and stays hatched.
- A double ink rule frames the squares; the coordinates stand outside it, in
  small italic.
- The pieces are the mpchess set, drawn in ink.
- What the board marks is in the rubric: the move just played, a king in check
  (with a rule), the coach's arrow, and in the Piece Hunt the enemies that can
  take the champion, and the champion while they can. The piece picked up is
  ringed in ink, and where it may go is an ink dot, or a ring round a piece it
  would take.
- Under each board the player plays on, a field takes a move from the keyboard:
  chessground answers the pointer alone.
- chessground draws one picture, so every board is also said in words: the
  position as its accessible description, and each move, or in the Piece Hunt
  the danger, in a live region as it happens.
