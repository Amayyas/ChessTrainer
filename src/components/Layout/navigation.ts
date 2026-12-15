import type { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { ROUTES, type RoutePath } from '@/routes'

/** A section's key in LAYOUT_MESSAGES, where its name and description are written. */
export type SectionKey = keyof (typeof LAYOUT_MESSAGES)['fr']['sections']

export interface NavItem {
  path: RoutePath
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
  { path: ROUTES.dashboard, section: 'dashboard', glyph: '♔', inBottomBar: true },
  { path: ROUTES.coach, section: 'coach', glyph: '♞', inBottomBar: true },
  { path: ROUTES.battle, section: 'battle', glyph: '♜', inBottomBar: true },
  { path: ROUTES.puzzle, section: 'puzzle', glyph: '♝', inBottomBar: true },
  { path: ROUTES.hunt, section: 'hunt', glyph: '♟', inBottomBar: true },
  { path: ROUTES.leaderboard, section: 'leaderboard', glyph: '♛', inBottomBar: false },
  { path: ROUTES.profile, section: 'profile', glyph: '♚', inBottomBar: false },
]

export const BOTTOM_BAR_ITEMS = NAV_ITEMS.filter((item) => item.inBottomBar)
