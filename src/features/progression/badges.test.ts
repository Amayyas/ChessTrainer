import { describe, expect, it } from 'vitest'
import {
  BADGES,
  badgeById,
  earnedBadgeIds,
  isEarned,
  nearestBadge,
  type BadgeId,
  type BadgeSource,
} from '@/features/progression/badges'
import { ENDGAMES } from '@/features/puzzle/endgames'
import { EMPTY_PROGRESS } from '@/features/puzzle/progress'
import { EMPTY_STATS, type ProgressionStats } from '@/store/useProgressionStore'

const doing = (
  overrides: Partial<ProgressionStats> = {},
  rest: Partial<BadgeSource> = {},
): BadgeSource => ({
  stats: { ...EMPTY_STATS, ...overrides },
  huntScores: {},
  puzzleProgress: EMPTY_PROGRESS,
  ...rest,
})

describe('BADGES', () => {
  it('has unique ids and includes the four core badges', () => {
    const ids = BADGES.map((badge) => badge.id)
    expect(ids).toHaveLength(20)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      expect.arrayContaining(['first-mate', 'streak-7', 'puzzles-100', 'perfect-score']),
    )
  })

  it('earns nothing on a fresh account', () => {
    expect(earnedBadgeIds(doing())).toEqual([])
  })

  it('looks a badge up by id', () => {
    expect(badgeById('first-mate')?.glyph).toBe('♚')
    expect(badgeById('nope')).toBeUndefined()
  })
})

describe('badge conditions', () => {
  it('awards the first checkmate', () => {
    expect(earnedBadgeIds(doing({ checkmatesDelivered: 1 }))).toContain('first-mate')
  })

  it('awards the seven-day streak only at seven', () => {
    expect(earnedBadgeIds(doing({ bestPuzzleStreak: 6 }))).not.toContain('streak-7')
    expect(earnedBadgeIds(doing({ bestPuzzleStreak: 7 }))).toContain('streak-7')
  })

  it('awards the hundredth puzzle only at a hundred', () => {
    expect(earnedBadgeIds(doing({ puzzlesSolved: 99 }))).not.toContain('puzzles-100')
    expect(earnedBadgeIds(doing({ puzzlesSolved: 100 }))).toContain('puzzles-100')
  })

  it('awards a perfect score for a flawless puzzle', () => {
    expect(earnedBadgeIds(doing({ flawlessPuzzles: 1 }))).toContain('perfect-score')
  })

  it('requires enough analysed games before rewarding accuracy', () => {
    expect(earnedBadgeIds(doing({ battleAccuracy: 95, battleAccuracySamples: 2 }))).not.toContain(
      'precision',
    )
    expect(earnedBadgeIds(doing({ battleAccuracy: 95, battleAccuracySamples: 3 }))).toContain(
      'precision',
    )
  })
})

describe('the badges added with the redesigned profile', () => {
  const round = (champion: 'q' | 'r' | 'b' | 'n') => [
    { champion, score: 10, captures: 1, playedAt: '2026-12-25T10:00:00.000Z' },
  ]
  const three = { q: round('q'), r: round('r'), b: round('b') }
  const rush = (score: number) => ({
    puzzleProgress: { ...EMPTY_PROGRESS, rushRuns: [{ score, at: '2026-12-25T10:00:00.000Z' }] },
  })
  const mastered = (count: number) => ({
    puzzleProgress: {
      ...EMPTY_PROGRESS,
      endgamesMastered: ENDGAMES.slice(0, count).map((endgame) => endgame.id),
    },
  })

  it.each<[BadgeId, just: BadgeSource, enough: BadgeSource]>([
    ['centurion', doing({ gamesPlayed: 99 }), doing({ gamesPlayed: 100 })],
    [
      'ladder',
      doing({ levelsBeaten: [1, 2, 3, 4, 5] }),
      doing({ levelsBeaten: [6, 2, 3, 4, 5, 1] }),
    ],
    ['blindfold', doing({ gamesWon: 9 }), doing({ blindfoldWins: 1 })],
    ['first-review', doing(), doing({ gamesAnalysed: 1 })],
    ['reviews-25', doing({ gamesAnalysed: 24 }), doing({ gamesAnalysed: 25 })],
    ['lesson-learnt', doing({ mistakesSolved: 9 }), doing({ mistakesSolved: 10 })],
    ['puzzles-500', doing({ puzzlesSolved: 499 }), doing({ puzzlesSolved: 500 })],
    ['streak-30', doing({ bestPuzzleStreak: 29 }), doing({ bestPuzzleStreak: 30 })],
    ['rush-15', doing({}, rush(14)), doing({}, rush(15))],
    ['endgames', doing({}, mastered(ENDGAMES.length - 1)), doing({}, mastered(ENDGAMES.length))],
    [
      'champions',
      doing({}, { huntScores: { ...three, n: [] } }),
      doing({}, { huntScores: { ...three, n: round('n') } }),
    ],
    ['hunter-500', doing({ huntCaptures: 499 }), doing({ huntCaptures: 500 })],
  ])('awards %s at its mark and not just below', (id, just, enough) => {
    expect(earnedBadgeIds(just)).not.toContain(id)
    expect(earnedBadgeIds(enough)).toContain(id)
  })

  it('counts the battles reviewed before every review was counted', () => {
    expect(earnedBadgeIds(doing({ battleAccuracySamples: 25 }))).toContain('reviews-25')
  })
})

describe('nearestBadge', () => {
  const nearest = (overrides: Partial<ProgressionStats>) => {
    const now = doing(overrides)
    return nearestBadge(now, (badge) => isEarned(badge, now))?.id ?? null
  }

  it('is the badge furthest along, not the one with the largest count', () => {
    expect(nearest({ puzzlesSolved: 40, bestPuzzleStreak: 5 })).toBe('streak-7')
  })

  it('passes over a badge already earned', () => {
    expect(nearest({ puzzlesSolved: 40, bestPuzzleStreak: 7 })).toBe('puzzles-100')
  })

  it('takes the first in the list on a tie', () => {
    expect(nearest({ puzzlesSolved: 20, huntCaptures: 10 })).toBe('puzzles-100')
  })

  it('leaves out an average, which is held and not counted up', () => {
    expect(nearest({ battleAccuracy: 79, battleAccuracySamples: 3, huntCaptures: 20 })).toBe(
      'hunter',
    )
  })

  it('is nothing before a badge is begun', () => {
    expect(nearest({})).toBeNull()
  })
})
