import { describe, expect, it } from 'vitest'
import {
  BADGES,
  badgeById,
  earnedBadgeIds,
  isEarned,
  nearestBadge,
} from '@/features/progression/badges'
import { EMPTY_STATS, type ProgressionStats } from '@/store/useProgressionStore'

const stats = (overrides: Partial<ProgressionStats> = {}): ProgressionStats => ({
  ...EMPTY_STATS,
  ...overrides,
})

describe('BADGES', () => {
  it('has unique ids and includes the four core badges', () => {
    const ids = BADGES.map((badge) => badge.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      expect.arrayContaining(['first-mate', 'streak-7', 'puzzles-100', 'perfect-score']),
    )
  })

  it('earns nothing on a fresh account', () => {
    expect(earnedBadgeIds(stats())).toEqual([])
  })

  it('looks a badge up by id', () => {
    expect(badgeById('first-mate')?.glyph).toBe('♚')
    expect(badgeById('nope')).toBeUndefined()
  })
})

describe('badge conditions', () => {
  it('awards the first checkmate', () => {
    expect(earnedBadgeIds(stats({ checkmatesDelivered: 1 }))).toContain('first-mate')
  })

  it('awards the seven-day streak only at seven', () => {
    expect(earnedBadgeIds(stats({ bestPuzzleStreak: 6 }))).not.toContain('streak-7')
    expect(earnedBadgeIds(stats({ bestPuzzleStreak: 7 }))).toContain('streak-7')
  })

  it('awards the hundredth puzzle only at a hundred', () => {
    expect(earnedBadgeIds(stats({ puzzlesSolved: 99 }))).not.toContain('puzzles-100')
    expect(earnedBadgeIds(stats({ puzzlesSolved: 100 }))).toContain('puzzles-100')
  })

  it('awards a perfect score for a flawless puzzle', () => {
    expect(earnedBadgeIds(stats({ flawlessPuzzles: 1 }))).toContain('perfect-score')
  })

  it('requires enough analysed games before rewarding accuracy', () => {
    expect(earnedBadgeIds(stats({ battleAccuracy: 95, battleAccuracySamples: 2 }))).not.toContain(
      'precision',
    )
    expect(earnedBadgeIds(stats({ battleAccuracy: 95, battleAccuracySamples: 3 }))).toContain(
      'precision',
    )
  })
})

describe('nearestBadge', () => {
  const nearest = (overrides: Partial<ProgressionStats>) => {
    const now = stats(overrides)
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
    expect(nearest({ battleAccuracy: 79, battleAccuracySamples: 5, huntCaptures: 1 })).toBe(
      'hunter',
    )
  })

  it('is nothing before a badge is begun', () => {
    expect(nearest({})).toBeNull()
  })
})
