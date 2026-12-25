import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  rowFingerprint,
  rowToSnapshot,
  snapshotKey,
  snapshotToRow,
  syncFingerprint,
} from '@/features/progression/sync'
import { emptyCounters } from '@/features/progression/challenges'
import { EMPTY_PROGRESS as EMPTY_PUZZLE_PROGRESS } from '@/features/puzzle/progress'
import type { ProgressionRow } from '@/lib/supabase'
import { EMPTY_STATS, type ProgressionSnapshot } from '@/store/useProgressionStore'

function row(overrides: Partial<ProgressionRow> = {}): ProgressionRow {
  return {
    user_id: 'u1',
    xp: 0,
    stats: {},
    unlocked_badges: [],
    hunt_scores: {},
    puzzle_progress: {},
    accuracy_history: [],
    daily_counters: {},
    activity_feed: [],
    updated_at: '2026-07-22T00:00:00Z',
    ...overrides,
  }
}

describe('rowToSnapshot', () => {
  it('folds the JSON stats onto the known shape', () => {
    const snapshot = rowToSnapshot(
      row({ xp: 250, stats: { puzzlesSolved: 4, gamesWon: 2 }, unlocked_badges: ['first-mate'] }),
    )
    expect(snapshot.xp).toBe(250)
    expect(snapshot.stats.puzzlesSolved).toBe(4)
    expect(snapshot.stats.gamesWon).toBe(2)
    // Absent fields fall back to the empty stats rather than undefined.
    expect(snapshot.stats.bestHuntScore).toBe(0)
    expect(snapshot.unlockedBadges).toEqual(['first-mate'])
  })

  it('ignores unknown or malformed fields from an untrusted row', () => {
    const snapshot = rowToSnapshot(
      row({ xp: -5, stats: { puzzlesSolved: 'lots', injected: 99 } as unknown as object }),
    )
    expect(snapshot.xp).toBe(0)
    expect(snapshot.stats.puzzlesSolved).toBe(0)
    expect(snapshot.stats).not.toHaveProperty('injected')
  })

  it('keeps the levels beaten it knows, each once', () => {
    const read = (levelsBeaten: unknown) =>
      rowToSnapshot(row({ stats: { levelsBeaten } as unknown as object })).stats.levelsBeaten
    expect(read([1, 1, 9, 'x'])).toEqual([1])
    expect(read([6, 2])).toEqual([2, 6])
    expect(read('123')).toEqual([])
    expect(read(undefined)).toEqual([])
  })

  it('keeps a null battleAccuracy but takes a numeric one', () => {
    expect(rowToSnapshot(row({ stats: { battleAccuracy: null } })).stats.battleAccuracy).toBeNull()
    expect(rowToSnapshot(row({ stats: { battleAccuracy: 82 } })).stats.battleAccuracy).toBe(82)
  })

  it('tolerates non-array badges', () => {
    expect(
      rowToSnapshot(row({ unlocked_badges: null as unknown as string[] })).unlockedBadges,
    ).toEqual([])
  })
})

describe('snapshotToRow', () => {
  it('shapes a snapshot for an upsert under the given user', () => {
    const snapshot: ProgressionSnapshot = {
      xp: 42,
      stats: { ...EMPTY_STATS, huntCaptures: 7 },
      unlockedBadges: ['hunter'],
      huntScores: {},
      puzzleProgress: EMPTY_PUZZLE_PROGRESS,
      accuracyHistory: [],
      daily: emptyCounters('2026-08-17'),
      activities: [],
    }
    expect(snapshotToRow('u9', snapshot)).toEqual({
      user_id: 'u9',
      xp: 42,
      stats: snapshot.stats,
      unlocked_badges: ['hunter'],
      hunt_scores: {},
      puzzle_progress: EMPTY_PUZZLE_PROGRESS,
      accuracy_history: [],
      daily_counters: emptyCounters('2026-08-17'),
      activity_feed: [],
    })
  })
})

describe('snapshotKey', () => {
  it('is stable for equal snapshots and independent of the user id', () => {
    const a: ProgressionSnapshot = {
      xp: 1,
      stats: EMPTY_STATS,
      unlockedBadges: [],
      huntScores: {},
      puzzleProgress: EMPTY_PUZZLE_PROGRESS,
      accuracyHistory: [],
      daily: emptyCounters('2026-08-17'),
      activities: [],
    }
    const b: ProgressionSnapshot = {
      xp: 1,
      stats: { ...EMPTY_STATS },
      unlockedBadges: [],
      huntScores: {},
      puzzleProgress: EMPTY_PUZZLE_PROGRESS,
      accuracyHistory: [],
      daily: emptyCounters('2026-08-17'),
      activities: [],
    }
    expect(snapshotKey(a)).toBe(snapshotKey(b))
  })

  it('changes when a synced field changes', () => {
    const base: ProgressionSnapshot = {
      xp: 1,
      stats: EMPTY_STATS,
      unlockedBadges: [],
      huntScores: {},
      puzzleProgress: EMPTY_PUZZLE_PROGRESS,
      accuracyHistory: [],
      daily: emptyCounters('2026-08-17'),
      activities: [],
    }
    expect(snapshotKey({ ...base, xp: 2 })).not.toBe(snapshotKey(base))
  })
})

describe('hunt board and puzzle streak now travel with the account', () => {
  const entry = {
    champion: 'q',
    score: 4860,
    captures: 20,
    playedAt: '2026-08-12T10:00:00Z',
  } as const

  it('reads a stored hunt board back', () => {
    const snapshot = rowToSnapshot(row({ hunt_scores: { q: [entry] } }))
    expect(snapshot.huntScores.q).toEqual([entry])
  })

  it('drops entries that are not shaped like a round', () => {
    const snapshot = rowToSnapshot(
      row({ hunt_scores: { q: [entry, { champion: 'q' }, 'nonsense', null], k: [entry] } }),
    )
    // Only the well-formed round survives, and 'k' is not a playable champion.
    expect(snapshot.huntScores.q).toEqual([entry])
    expect(snapshot.huntScores).not.toHaveProperty('k')
  })

  it('falls back to an empty board on a malformed document', () => {
    expect(rowToSnapshot(row({ hunt_scores: 'oops' })).huntScores).toEqual({})
    expect(rowToSnapshot(row({ hunt_scores: [1, 2] })).huntScores).toEqual({})
  })

  it('reads the puzzle streak back, and repairs a partial one', () => {
    const full = rowToSnapshot(
      row({
        puzzle_progress: {
          lastSolvedDay: '2026-08-12',
          streak: 3,
          bestStreak: 5,
          totalSolved: 11,
          seenPuzzleIds: ['ct-0007', 42, 'ct-0009'],
          dailySeries: { day: '2026-08-12', ids: ['ct-0007', 3, 'ct-0011'] },
        },
      }),
    )
    expect(full.puzzleProgress).toEqual({
      lastSolvedDay: '2026-08-12',
      streak: 3,
      bestStreak: 5,
      totalSolved: 11,
      // non-strings dropped from both lists
      seenPuzzleIds: ['ct-0007', 'ct-0009'],
      dailySeries: { day: '2026-08-12', ids: ['ct-0007', 'ct-0011'] },
      rushRuns: [],
      endgamesMastered: [],
      mistakes: [],
    })

    const partial = rowToSnapshot(row({ puzzle_progress: { streak: 2, dailySeries: 'nope' } }))
    expect(partial.puzzleProgress).toEqual({
      lastSolvedDay: null,
      streak: 2,
      bestStreak: 0,
      totalSolved: 0,
      seenPuzzleIds: [],
      dailySeries: null,
      rushRuns: [],
      endgamesMastered: [],
      mistakes: [],
    })
  })

  it('reads the Puzzle Rush ranking back, keeping only runs that hold together', () => {
    const snapshot = rowToSnapshot(
      row({
        puzzle_progress: {
          rushRuns: [
            { score: 12, at: '2026-11-01T10:00:00.000Z' },
            { score: -3, at: '2026-11-02T10:00:00.000Z' },
            { score: 20, at: 'yesterday' },
            'nope',
            { score: 18, at: '2026-11-03T10:00:00.000Z' },
          ],
        },
      }),
    )
    // Malformed runs dropped, the rest best first.
    expect(snapshot.puzzleProgress.rushRuns).toEqual([
      { score: 18, at: '2026-11-03T10:00:00.000Z' },
      { score: 12, at: '2026-11-01T10:00:00.000Z' },
    ])
  })

  it('reads the endgames mastered back as ids, each once', () => {
    const snapshot = rowToSnapshot(
      row({ puzzle_progress: { endgamesMastered: ['lucena', 3, 'lucena', null, 'philidor'] } }),
    )
    expect(snapshot.puzzleProgress.endgamesMastered).toEqual(['lucena', 'philidor'])
  })

  it('reads the mistake puzzles back, keeping only the ones that hold together', () => {
    const good = {
      id: 'p1',
      fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
      best: 'g7g6',
      bestEval: { cp: 120, mate: null },
      played: 'Nf6',
      createdAt: '2026-11-20T10:00:00.000Z',
      due: '2026-11-21',
      streak: 0,
    }
    const snapshot = rowToSnapshot(
      row({
        puzzle_progress: {
          mistakes: [
            good,
            { ...good, id: 'p2', best: 'not a move' },
            { ...good, id: 'p3', bestEval: 'big' },
            7,
          ],
        },
      }),
    )
    expect(snapshot.puzzleProgress.mistakes).toEqual([good])
  })

  it('sends both documents up to the server', () => {
    const rowOut = snapshotToRow('u1', {
      xp: 10,
      stats: EMPTY_STATS,
      unlockedBadges: [],
      huntScores: { q: [entry] },
      puzzleProgress: {
        lastSolvedDay: '2026-08-12',
        streak: 3,
        bestStreak: 5,
        totalSolved: 11,
        seenPuzzleIds: [],
        dailySeries: null,
        rushRuns: [],
        endgamesMastered: [],
        mistakes: [],
      },
      accuracyHistory: [],
      daily: emptyCounters('2026-08-17'),
      activities: [],
    })
    expect(rowOut.hunt_scores).toEqual({ q: [entry] })
    expect(rowOut.puzzle_progress).toMatchObject({ streak: 3, totalSolved: 11 })
  })
})

describe('counts read from an untrusted document', () => {
  it('rejects NaN, Infinity, negatives and fractions in a hunt entry', () => {
    const bad = (over: Record<string, unknown>) => ({
      champion: 'q',
      score: 100,
      captures: 4,
      playedAt: '2026-08-12',
      ...over,
    })
    const board = (entry: unknown) => rowToSnapshot(row({ hunt_scores: { q: [entry] } })).huntScores

    expect(board(bad({ score: Number.NaN }))).toEqual({ q: [] })
    expect(board(bad({ score: Number.POSITIVE_INFINITY }))).toEqual({ q: [] })
    expect(board(bad({ score: -50 }))).toEqual({ q: [] })
    expect(board(bad({ captures: 2.5 }))).toEqual({ q: [] })
    // A well-formed round still gets through.
    expect(board(bad({})).q).toHaveLength(1)
  })

  it('falls back to zero for an unusable puzzle count', () => {
    const read = (over: Record<string, unknown>) =>
      rowToSnapshot(row({ puzzle_progress: over })).puzzleProgress

    expect(read({ streak: Number.NaN }).streak).toBe(0)
    expect(read({ bestStreak: Number.POSITIVE_INFINITY }).bestStreak).toBe(0)
    expect(read({ totalSolved: -3 }).totalSolved).toBe(0)
    expect(read({ totalSolved: 7 }).totalSolved).toBe(7)
  })
})

describe('dates and champion keys in a stored hunt board', () => {
  const round = (over: Record<string, unknown> = {}) => ({
    champion: 'q',
    score: 100,
    captures: 4,
    playedAt: '2026-08-12T10:00:00Z',
    ...over,
  })

  it('drops an entry filed under a champion it does not name', () => {
    // The board is read by key, so a rook round under 'q' would otherwise be
    // shown as a queen record.
    const board = rowToSnapshot(
      row({ hunt_scores: { q: [round({ champion: 'r' }), round()] } }),
    ).huntScores
    expect(board.q).toHaveLength(1)
    expect(board.q?.[0]?.champion).toBe('q')
  })

  it('drops an entry whose date could not be shown', () => {
    const board = (playedAt: unknown) =>
      rowToSnapshot(row({ hunt_scores: { q: [round({ playedAt })] } })).huntScores
    expect(board('pas une date')).toEqual({ q: [] })
    expect(board(20260812)).toEqual({ q: [] })
    expect(board('2026-08-12T10:00:00Z').q).toHaveLength(1)
  })

  it('clears a last solved day that is not a calendar day', () => {
    const read = (lastSolvedDay: unknown) =>
      rowToSnapshot(row({ puzzle_progress: { lastSolvedDay } })).puzzleProgress.lastSolvedDay
    expect(read('hier')).toBeNull()
    expect(read('2026-13-45')).toBeNull()
    expect(read('2026-08-12T10:00:00Z')).toBeNull()
    expect(read('2026-08-12')).toBe('2026-08-12')
  })
})

describe('normalising the accuracy history', () => {
  const good = {
    playedAt: '2026-08-17T12:00:00.000Z',
    accuracy: 72,
    level: 'Maître',
    outcome: 'win',
  }

  it('returns it newest first whatever order it arrives in', () => {
    const older = { ...good, playedAt: '2026-08-10T12:00:00.000Z', accuracy: 50 }
    const history = rowToSnapshot(row({ accuracy_history: [older, good] })).accuracyHistory
    expect(history.map((entry) => entry.accuracy)).toEqual([72, 50])
  })

  it('drops an entry whose level string is absurdly long', () => {
    // Uncapped, a tampered row would ride along in every future save and sit in
    // localStorage forever.
    const bloated = { ...good, level: 'x'.repeat(500) }
    expect(rowToSnapshot(row({ accuracy_history: [bloated] })).accuracyHistory).toEqual([])
  })

  it('drops entries that are not entries at all', () => {
    const rubbish = [null, 42, {}, { ...good, accuracy: 'beaucoup' }, { ...good, outcome: 'nope' }]
    expect(rowToSnapshot(row({ accuracy_history: rubbish })).accuracyHistory).toEqual([])
  })

  it('reads a missing or malformed document as empty', () => {
    expect(rowToSnapshot(row({ accuracy_history: null })).accuracyHistory).toEqual([])
    expect(rowToSnapshot(row({ accuracy_history: 'nope' })).accuracyHistory).toEqual([])
  })
})

describe('normalising the day and the feed', () => {
  it('keeps counters that name a valid day', () => {
    const counters = { day: '2026-08-18', battleWins: 1, puzzlesSolved: 3, huntScore: 890 }
    const daily = rowToSnapshot(row({ daily_counters: counters })).daily
    expect(daily.day).toBe('2026-08-18')
    expect(daily.puzzlesSolved).toBe(3)
    expect(daily.huntScore).toBe(890)
    // A field the row never carried still lands on its known shape.
    expect(daily.coachAnalyses).toBe(0)
  })

  it('starts the day again when the row names no valid one', () => {
    // Counters without a day cannot be placed in time, so they are worth nothing.
    expect(rowToSnapshot(row({ daily_counters: { battleWins: 9 } })).daily.battleWins).toBe(0)
    expect(rowToSnapshot(row({ daily_counters: { day: 'hier' } })).daily.day).not.toBe('hier')
  })

  it('refuses counts that are not counts', () => {
    const nonsense = { day: '2026-08-18', battleWins: -3, puzzlesSolved: 1.5, huntScore: NaN }
    const daily = rowToSnapshot(row({ daily_counters: nonsense })).daily
    expect(daily.battleWins).toBe(0)
    expect(daily.puzzlesSolved).toBe(0)
    expect(daily.huntScore).toBe(0)
  })

  it('returns the feed newest first and drops what is not an entry', () => {
    const older = { id: 'a', kind: 'hunt', label: 'Manche', xp: 10, at: '2026-08-17T10:00:00Z' }
    const newer = { id: 'b', kind: 'battle', label: 'Victoire', xp: 40, at: '2026-08-18T10:00:00Z' }
    const feed = rowToSnapshot(
      row({ activity_feed: [older, null, { id: 'c' }, { ...newer, kind: 'inventé' }, newer] }),
    ).activities
    expect(feed.map((entry) => entry.id)).toEqual(['b', 'a'])
  })
})

describe('syncFingerprint', () => {
  /** Every object's keys in reverse order, as jsonb may hand them back. */
  function reorder(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(reorder)
    if (typeof value !== 'object' || value === null) return value
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .reverse()
        .map((key) => [key, reorder((value as Record<string, unknown>)[key])]),
    )
  }

  const snapshot: ProgressionSnapshot = {
    xp: 420,
    stats: { ...EMPTY_STATS, gamesWon: 3 },
    unlockedBadges: ['first-win'],
    huntScores: {
      q: [{ champion: 'q', score: 300, captures: 5, playedAt: '2026-10-01T10:00:00.000Z' }],
    },
    puzzleProgress: { ...EMPTY_PUZZLE_PROGRESS, streak: 2, seenPuzzleIds: ['a', 'b'] },
    accuracyHistory: [],
    daily: emptyCounters(),
    activities: [],
  }

  it('matches the row that snapshot reads back as, whatever order jsonb keeps', () => {
    const stored = reorder(snapshotToRow('player-1', snapshot)) as ProgressionRow
    // The control: spelled differently, so the plain key cannot see they agree.
    expect(snapshotKey(rowToSnapshot(stored))).not.toBe(snapshotKey(snapshot))
    expect(syncFingerprint(rowToSnapshot(stored))).toBe(syncFingerprint(snapshot))
  })

  it('tells a changed snapshot apart', () => {
    expect(syncFingerprint({ ...snapshot, xp: 421 })).not.toBe(syncFingerprint(snapshot))
  })
})

describe('rowFingerprint', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('agrees with syncFingerprint for a row that carries its day', () => {
    const dated = row({ xp: 50, daily_counters: { ...emptyCounters(), day: '2026-12-01' } })
    expect(rowFingerprint(dated)).toBe(syncFingerprint(rowToSnapshot(dated)))
  })

  it('stays the same across days for a row with no valid day', () => {
    const undated = row({ xp: 50, daily_counters: {} })
    vi.useFakeTimers({ now: new Date('2026-12-01T12:00:00') })
    const before = rowFingerprint(undated)
    const readBefore = syncFingerprint(rowToSnapshot(undated))
    vi.setSystemTime(new Date('2026-12-02T12:00:00'))
    // The control: what the row reads as did move with the date.
    expect(syncFingerprint(rowToSnapshot(undated))).not.toBe(readBefore)
    expect(rowFingerprint(undated)).toBe(before)
  })
})
