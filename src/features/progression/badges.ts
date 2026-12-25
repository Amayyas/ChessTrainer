import type { ActivityKind, ProgressionStats } from '@/store/useProgressionStore'

export type BadgeId =
  | 'first-mate'
  | 'streak-7'
  | 'puzzles-100'
  | 'perfect-score'
  | 'first-win'
  | 'veteran'
  | 'hunter'
  | 'precision'

/** A badge; what it is called and asks for is in messages.ts. */
export interface Badge {
  id: BadgeId
  glyph: string
  /** The mode it is earned in, which the profile groups the badges by. */
  mode: ActivityKind
  /** What `valueOf` has to reach. */
  target: number
  /** A percentage is a level to hold, not a count that only grows. */
  unit?: '%'
  /** How far the player has got; null while it cannot be told yet. */
  valueOf: (stats: ProgressionStats) => number | null
}

/**
 * Unlockable badges, spread across the four game modes.
 *
 * Each is marked with a sign from the figurine face — a piece, ★ or ✓ — as
 * every pictogram in the interface is: a mode's badge carries that mode's
 * figurine. They were emoji, drawn in each platform's own colours and style.
 */
export const BADGES: readonly Badge[] = [
  {
    id: 'first-win',
    glyph: '♔',
    mode: 'battle',
    target: 1,
    valueOf: (stats) => stats.gamesWon,
  },
  {
    id: 'first-mate',
    glyph: '♚',
    mode: 'battle',
    target: 1,
    valueOf: (stats) => stats.checkmatesDelivered,
  },
  {
    id: 'veteran',
    glyph: '♜',
    mode: 'battle',
    target: 25,
    valueOf: (stats) => stats.gamesPlayed,
  },
  {
    id: 'precision',
    glyph: '♞',
    mode: 'coach',
    target: 80,
    unit: '%',
    valueOf: (stats) => (stats.battleAccuracySamples >= 3 ? stats.battleAccuracy : null),
  },
  {
    id: 'perfect-score',
    glyph: '★',
    mode: 'puzzle',
    target: 1,
    valueOf: (stats) => stats.flawlessPuzzles,
  },
  {
    id: 'streak-7',
    glyph: '✓',
    mode: 'puzzle',
    target: 7,
    valueOf: (stats) => stats.bestPuzzleStreak,
  },
  {
    id: 'puzzles-100',
    glyph: '♝',
    mode: 'puzzle',
    target: 100,
    valueOf: (stats) => stats.puzzlesSolved,
  },
  {
    id: 'hunter',
    glyph: '♟',
    mode: 'hunt',
    target: 50,
    valueOf: (stats) => stats.huntCaptures,
  },
]

/** Whether the player's stats have earned `badge`. */
export function isEarned(badge: Badge, stats: ProgressionStats): boolean {
  return (badge.valueOf(stats) ?? 0) >= badge.target
}

/**
 * The badge to go for: of those not earned, the one furthest along. Only counts
 * compete — an average at 68 % of the 80 asked is not nearly there — and only
 * once begun. On a tie, the first in the list.
 */
export function nearestBadge(
  stats: ProgressionStats,
  isDone: (badge: Badge) => boolean,
): Badge | null {
  let nearest: Badge | null = null
  let furthest = 0
  for (const badge of BADGES) {
    if (badge.unit || isDone(badge)) continue
    const share = (badge.valueOf(stats) ?? 0) / badge.target
    if (share > furthest) [nearest, furthest] = [badge, share]
  }
  return nearest
}

export function badgeById(id: string): Badge | undefined {
  return BADGES.find((badge) => badge.id === id)
}

/** Every badge the stats currently earn, unlocked or not. */
export function earnedBadgeIds(stats: ProgressionStats): string[] {
  return BADGES.filter((badge) => isEarned(badge, stats)).map((badge) => badge.id)
}
