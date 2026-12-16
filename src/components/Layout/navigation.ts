import type { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import type { RouteKey } from '@/routes'

/** A section's key in LAYOUT_MESSAGES, where its name and description are written. */
export type SectionKey = keyof (typeof LAYOUT_MESSAGES)['fr']['sections']

export interface NavItem {
  /** The page it opens, at its address in the language being read. */
  route: RouteKey
  /** Its name, short name and description, in each language. */
  section: SectionKey
  /** Unicode chess-piece glyph — avoids pulling in an icon dependency. */
  glyph: string
  /**
   * The mobile bottom bar exposes the dashboard and the 4 game modes, and
   * spends its sixth and last column on the button that opens the full menu.
   *
   * It used to spend that column on the profile, which left the leaderboard
   * reachable from no mobile screen at all — there is no header on small
   * widths, so the bar is the only chrome. Everything now lives in the sheet
   * behind that sixth column, the profile included.
   */
  inBottomBar: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', section: 'dashboard', glyph: '♔', inBottomBar: true },
  { route: 'coach', section: 'coach', glyph: '♞', inBottomBar: true },
  { route: 'battle', section: 'battle', glyph: '♜', inBottomBar: true },
  { route: 'puzzle', section: 'puzzle', glyph: '♝', inBottomBar: true },
  { route: 'hunt', section: 'hunt', glyph: '♟', inBottomBar: true },
  { route: 'leaderboard', section: 'leaderboard', glyph: '♛', inBottomBar: false },
  { route: 'profile', section: 'profile', glyph: '♚', inBottomBar: false },
]

export const BOTTOM_BAR_ITEMS = NAV_ITEMS.filter((item) => item.inBottomBar)
