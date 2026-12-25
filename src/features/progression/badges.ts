import { ENGINE_LEVELS } from '@/engine/levels'
import { CHAMPION_LABELS } from '@/features/hunt/championLabels'
import type {
  ActivityKind,
  ProgressionSnapshot,
  ProgressionStats,
} from '@/store/useProgressionStore'

export type BadgeId =
  | 'first-mate'
  | 'streak-7'
  | 'puzzles-100'
  | 'perfect-score'
  | 'first-win'
  | 'veteran'
  | 'hunter'
  | 'precision'
  | 'centurion'
  | 'ladder'
  | 'blindfold'
  | 'first-review'
  | 'reviews-25'
  | 'lesson-learnt'
  | 'puzzles-500'
  | 'streak-30'
  | 'rush-15'
  | 'endgames'
  | 'champions'
  | 'hunter-500'

/** What the badges read. */
export type BadgeSource = Pick<ProgressionSnapshot, 'stats' | 'huntScores' | 'puzzleProgress'>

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
  valueOf: (source: BadgeSource) => number | null
}

/**
 * The games the coach has reviewed. Reviewed battles were counted for the mean
 * accuracy before every review was, so the larger of the two is the count.
 */
export function gamesAnalysed(stats: ProgressionStats): number {
  return Math.max(stats.gamesAnalysed, stats.battleAccuracySamples)
}

/**
 * Unlockable badges, spread across the four game modes.
 *
 * Each is marked with a sign from the figurine face — a piece, ★ or ✓ — as
 * every pictogram in the interface is. The face has fourteen, so a sign is one
 * badge's own within its mode, not in the whole collection.
 */
export const BADGES: readonly Badge[] = [
  {
    id: 'first-win',
    glyph: '♔',
    mode: 'battle',
    target: 1,
    valueOf: ({ stats }) => stats.gamesWon,
  },
  {
    id: 'first-mate',
    glyph: '♚',
    mode: 'battle',
    target: 1,
    valueOf: ({ stats }) => stats.checkmatesDelivered,
  },
  {
    id: 'veteran',
    glyph: '♜',
    mode: 'battle',
    target: 25,
    valueOf: ({ stats }) => stats.gamesPlayed,
  },
  {
    id: 'centurion',
    glyph: '♖',
    mode: 'battle',
    target: 100,
    valueOf: ({ stats }) => stats.gamesPlayed,
  },
  {
    id: 'ladder',
    glyph: '♛',
    mode: 'battle',
    target: ENGINE_LEVELS.length,
    valueOf: ({ stats }) => stats.levelsBeaten.length,
  },
  {
    id: 'blindfold',
    glyph: '♙',
    mode: 'battle',
    target: 1,
    valueOf: ({ stats }) => stats.blindfoldWins,
  },
  {
    id: 'first-review',
    glyph: '♘',
    mode: 'coach',
    target: 1,
    valueOf: ({ stats }) => gamesAnalysed(stats),
  },
  {
    id: 'reviews-25',
    glyph: '♝',
    mode: 'coach',
    target: 25,
    valueOf: ({ stats }) => gamesAnalysed(stats),
  },
  {
    id: 'precision',
    glyph: '♞',
    mode: 'coach',
    target: 80,
    unit: '%',
    valueOf: ({ stats }) => (stats.battleAccuracySamples >= 3 ? stats.battleAccuracy : null),
  },
  {
    id: 'lesson-learnt',
    glyph: '✓',
    mode: 'coach',
    target: 10,
    valueOf: ({ stats }) => stats.mistakesSolved,
  },
  {
    id: 'perfect-score',
    glyph: '★',
    mode: 'puzzle',
    target: 1,
    valueOf: ({ stats }) => stats.flawlessPuzzles,
  },
  {
    id: 'streak-7',
    glyph: '✓',
    mode: 'puzzle',
    target: 7,
    valueOf: ({ stats }) => stats.bestPuzzleStreak,
  },
  {
    id: 'puzzles-100',
    glyph: '♝',
    mode: 'puzzle',
    target: 100,
    valueOf: ({ stats }) => stats.puzzlesSolved,
  },
  {
    id: 'puzzles-500',
    glyph: '♗',
    mode: 'puzzle',
    target: 500,
    valueOf: ({ stats }) => stats.puzzlesSolved,
  },
  {
    id: 'streak-30',
    glyph: '♖',
    mode: 'puzzle',
    target: 30,
    valueOf: ({ stats }) => stats.bestPuzzleStreak,
  },
  {
    id: 'rush-15',
    glyph: '♞',
    mode: 'puzzle',
    target: 15,
    // The ranking is kept best first.
    valueOf: ({ puzzleProgress }) => puzzleProgress.rushRuns[0]?.score ?? 0,
  },
  {
    id: 'endgames',
    glyph: '♔',
    mode: 'puzzle',
    // Written out: importing ENDGAMES would load every position with the first
    // page. badges.test.ts fails when the two differ.
    target: 7,
    valueOf: ({ puzzleProgress }) => puzzleProgress.endgamesMastered.length,
  },
  {
    id: 'hunter',
    glyph: '♟',
    mode: 'hunt',
    target: 50,
    valueOf: ({ stats }) => stats.huntCaptures,
  },
  {
    id: 'champions',
    glyph: '♛',
    mode: 'hunt',
    target: Object.keys(CHAMPION_LABELS).length,
    valueOf: ({ huntScores }) => Object.values(huntScores).filter((runs) => runs.length > 0).length,
  },
  {
    id: 'hunter-500',
    glyph: '♙',
    mode: 'hunt',
    target: 500,
    valueOf: ({ stats }) => stats.huntCaptures,
  },
]

/** Whether what the player has done earns `badge`. */
export function isEarned(badge: Badge, source: BadgeSource): boolean {
  return (badge.valueOf(source) ?? 0) >= badge.target
}

/** Where the collection stands on the profile. */
export const BADGES_HASH = '#t-badges'

/**
 * The badge to go for: of those not earned, the one furthest along. Only counts
 * compete — an average at 68 % of the 80 asked is not nearly there — and only
 * once begun. On a tie, the first in the list.
 */
export function nearestBadge(source: BadgeSource, isDone: (badge: Badge) => boolean): Badge | null {
  let nearest: Badge | null = null
  let furthest = 0
  for (const badge of BADGES) {
    if (badge.unit || isDone(badge)) continue
    const share = (badge.valueOf(source) ?? 0) / badge.target
    if (share > furthest) [nearest, furthest] = [badge, share]
  }
  return nearest
}

export function badgeById(id: string): Badge | undefined {
  return BADGES.find((badge) => badge.id === id)
}

/** Every badge `source` currently earns, unlocked or not. */
export function earnedBadgeIds(source: BadgeSource): string[] {
  return BADGES.filter((badge) => isEarned(badge, source)).map((badge) => badge.id)
}
