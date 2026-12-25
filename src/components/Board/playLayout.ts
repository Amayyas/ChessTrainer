/**
 * How every page with a board is laid out: the board at the page's left edge,
 * its panel ruled off beside it. One copy, so the five pages that play on a
 * board cannot drift apart. Below `lg` the panel falls under the board, which
 * keeps the width a phone or a tablet gives it.
 */
/** The two columns alone, for the coach, whose phone order needs a flex column. */
export const PLAY_COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,13fr)_minmax(0,10fr)]'
export const PLAY_GRID = `grid gap-y-8 ${PLAY_COLUMNS}`
export const BOARD_COLUMN = 'mx-auto w-full max-w-[600px] self-start lg:max-w-none lg:pr-12'
/** What stands beside the main column, ruled off from it. */
export const PANEL_BESIDE = 'lg:border-l lg:border-ink/30 lg:pl-11'
export const PANEL = `flex flex-col gap-[22px] ${PANEL_BESIDE}`
/** A part of the panel, opened by a hairline. */
export const PANEL_PART = 'border-t border-ink/30 pt-4'
