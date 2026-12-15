import type { ProgressionStats } from '@/store/useProgressionStore'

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
  /** Whether the player's stats have earned it. */
  isEarned: (stats: ProgressionStats) => boolean
}

/**
 * Unlockable badges. The first four are the core set; the rest spread the
 * collection across the four game modes.
 *
 * Each is marked with a sign from the figurine face — a piece, ★ or ✓ — as
 * every pictogram in the interface is: a mode's badge carries that mode's
 * figurine. They were emoji, drawn in each platform's own colours and style.
 */
export const BADGES: readonly Badge[] = [
  {
    id: 'first-mate',
    glyph: '♚',
    isEarned: (stats) => stats.checkmatesDelivered >= 1,
  },
  {
    id: 'streak-7',
    glyph: '✓',
    isEarned: (stats) => stats.bestPuzzleStreak >= 7,
  },
  {
    id: 'puzzles-100',
    glyph: '♝',
    isEarned: (stats) => stats.puzzlesSolved >= 100,
  },
  {
    id: 'perfect-score',
    glyph: '★',
    isEarned: (stats) => stats.flawlessPuzzles >= 1,
  },
  {
    id: 'first-win',
    glyph: '♔',
    isEarned: (stats) => stats.gamesWon >= 1,
  },
  {
    id: 'veteran',
    glyph: '♜',
    isEarned: (stats) => stats.gamesPlayed >= 25,
  },
  {
    id: 'hunter',
    glyph: '♟',
    isEarned: (stats) => stats.huntCaptures >= 50,
  },
  {
    id: 'precision',
    glyph: '♞',
    isEarned: (stats) => stats.battleAccuracySamples >= 3 && (stats.battleAccuracy ?? 0) >= 80,
  },
]

export function badgeById(id: string): Badge | undefined {
  return BADGES.find((badge) => badge.id === id)
}

/** Every badge the stats currently earn, unlocked or not. */
export function earnedBadgeIds(stats: ProgressionStats): string[] {
  return BADGES.filter((badge) => badge.isEarned(stats)).map((badge) => badge.id)
}
