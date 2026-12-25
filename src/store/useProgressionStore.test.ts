import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XP_REWARDS, huntXp, rushXp } from '@/features/progression/levels'
import {
  CHALLENGE_POOL,
  dailyChallenges,
  emptyCounters,
  type ChallengeId,
} from '@/features/progression/challenges'
import { EMPTY_PROGRESS, dayKey } from '@/features/puzzle/progress'
import { EMPTY_STATS, useProgressionStore } from '@/store/useProgressionStore'
import { ENGINE_LEVELS, getLevel } from '@/engine/levels'
import { completeDailyChallenges } from '@/test/completeDailyChallenges'

const store = () => useProgressionStore.getState()

/** An empty server snapshot, so each test names only the field it is about. */
const blank = () => ({
  xp: 0,
  stats: EMPTY_STATS,
  unlockedBadges: [],
  huntScores: {},
  puzzleProgress: EMPTY_PROGRESS,
  accuracyHistory: [],
  daily: emptyCounters(),
  activities: [],
})

/** The metadata a battle handover carries; distinct times keep entries apart. */
const review = (playedAt: string) => ({ level: 'Maître', outcome: 'win' as const, playedAt })

describe('useProgressionStore', () => {
  beforeEach(() => {
    window.localStorage.clear()
    store().reset()
  })

  it('starts empty', () => {
    expect(store().xp).toBe(0)
    expect(store().stats.gamesPlayed).toBe(0)
    expect(store().activities).toEqual([])
  })

  it('awards XP for a win and records the checkmate', () => {
    completeDailyChallenges()
    store().recordBattle({ outcome: 'win', byCheckmate: true, levelId: 1 })

    expect(store().xp).toBe(XP_REWARDS.battleWin[1])
    expect(store().stats).toMatchObject({ gamesPlayed: 1, gamesWon: 1, checkmatesDelivered: 1 })
    expect(store().activities[0]?.label).toMatch(/Victoire/)
  })

  it.each(ENGINE_LEVELS)('pays a win by the level beaten: $label', ({ id }) => {
    completeDailyChallenges()
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: id })
    expect(store().xp).toBe(XP_REWARDS.battleWin[id])
  })

  it('pays a loss less than a win', () => {
    store().recordBattle({ outcome: 'loss', byCheckmate: false, levelId: 5 })
    // The feed keeps the French sentence the synced rows already hold, the
    // level named as ENGINE_LEVELS names it, whatever the page was read in.
    expect(store().activities[0]?.label).toBe(`Défaite contre l'IA (${getLevel(5).label})`)
    expect(store().xp).toBe(XP_REWARDS.battleLoss)
    expect(store().stats.gamesWon).toBe(0)
  })

  it('pays a bonus for a flawless puzzle', () => {
    store().recordPuzzle({ flawless: true, streak: 3 })
    expect(store().xp).toBe(XP_REWARDS.puzzleSolved + XP_REWARDS.puzzleFlawless)
    expect(store().stats).toMatchObject({
      puzzlesSolved: 1,
      flawlessPuzzles: 1,
      bestPuzzleStreak: 3,
    })
  })

  it('keeps the best hunt score and totals the captures', () => {
    completeDailyChallenges()
    store().recordHunt({ score: 250, captures: 6, champion: 'q' })
    store().recordHunt({ score: 120, captures: 4, champion: 'q' })

    expect(store().stats.bestHuntScore).toBe(250)
    expect(store().stats.huntCaptures).toBe(10)
    expect(store().xp).toBe(huntXp(250) + huntXp(120))
  })

  it('averages reviewed battle accuracy as a running mean', () => {
    store().recordCoachAnalysis({ battleAccuracy: 80, battle: review('2026-08-18T10:00:00.000Z') })
    expect(store().stats.battleAccuracy).toBe(80)

    store().recordCoachAnalysis({ battleAccuracy: 60, battle: review('2026-08-18T11:00:00.000Z') })
    expect(store().stats.battleAccuracy).toBe(70)
    expect(store().stats.battleAccuracySamples).toBe(2)
  })

  it('ignores a coach analysis with no accuracy but still pays the XP', () => {
    completeDailyChallenges()
    store().recordCoachAnalysis({ battleAccuracy: null })
    expect(store().stats.battleAccuracy).toBeNull()
    expect(store().xp).toBe(XP_REWARDS.coachGameAnalysed)
  })

  it('moves neither figure when the handover is incomplete', () => {
    // The mean and the history must advance on the same condition. Moving one
    // without the other puts two numbers on the profile that disagree, with
    // nothing to say which is wrong.
    store().recordCoachAnalysis({ battleAccuracy: 74 })
    expect(store().stats.battleAccuracySamples).toBe(0)
    expect(store().stats.battleAccuracy).toBeNull()
    expect(store().accuracyHistory).toHaveLength(0)
  })

  it('moves both when it is complete', () => {
    store().recordCoachAnalysis({
      battleAccuracy: 74,
      battle: { level: 'Maître', outcome: 'win', playedAt: '2026-08-18T10:00:00.000Z' },
    })
    expect(store().stats.battleAccuracySamples).toBe(1)
    expect(store().accuracyHistory).toHaveLength(1)
  })

  it('still counts the daily challenge for a game that carries no accuracy', () => {
    // A game played in the coach itself moves the challenge but must not move
    // the statistic: moves can be taken back there and hints asked for, on
    // the coach's advice, so it says nothing about how well they play alone.
    store().recordCoachAnalysis({ battleAccuracy: null })
    expect(store().daily.coachAnalyses).toBe(1)
    expect(store().stats.battleAccuracySamples).toBe(0)
  })

  it('keeps the running mean inside 0-100', () => {
    store().recordCoachAnalysis({ battleAccuracy: 100, battle: review('2026-08-18T10:00:00.000Z') })
    store().recordCoachAnalysis({ battleAccuracy: 0, battle: review('2026-08-18T11:00:00.000Z') })
    const { battleAccuracy } = store().stats
    expect(battleAccuracy).toBeGreaterThanOrEqual(0)
    expect(battleAccuracy).toBeLessThanOrEqual(100)
  })

  it('keeps the activity feed newest first and bounded', () => {
    for (let i = 0; i < 20; i += 1) {
      store().recordPuzzle({ flawless: false, streak: 1 })
    }
    expect(store().activities.length).toBeLessThanOrEqual(12)
    const times = store().activities.map((activity) => activity.at)
    expect([...times].sort().reverse()).toEqual(times)
  })

  it('unlocks a badge on its own when a stat crosses the threshold', () => {
    expect(store().unlockedBadges).toEqual([])

    // A win by checkmate earns both the first win and the first mate.
    store().recordBattle({ outcome: 'win', byCheckmate: true, levelId: 1 })

    expect(store().unlockedBadges).toEqual(expect.arrayContaining(['first-win', 'first-mate']))
    expect(store().pendingBadges).toEqual(expect.arrayContaining(['first-mate']))
  })

  it('advances the daily counters the challenges read', () => {
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 1 })
    store().recordPuzzle({ flawless: false, streak: 1 })
    store().recordHunt({ score: 180, captures: 5, champion: 'q' })
    store().recordCoachAnalysis({ battleAccuracy: 70 })

    expect(store().daily).toMatchObject({
      battleWins: 1,
      puzzlesSolved: 1,
      huntScore: 180,
      huntCaptures: 5,
      coachAnalyses: 1,
    })
  })

  it('keeps the best hunt score of the day, not the latest', () => {
    store().recordHunt({ score: 200, captures: 4, champion: 'r' })
    store().recordHunt({ score: 50, captures: 2, champion: 'r' })
    expect(store().daily.huntScore).toBe(200)
  })

  it('unlocks a badge once and queues it for announcement', () => {
    store().unlockBadges(['first-mate'])
    store().unlockBadges(['first-mate'])

    expect(store().unlockedBadges).toEqual(['first-mate'])
    expect(store().pendingBadges).toEqual(['first-mate'])

    store().acknowledgeBadges()
    expect(store().pendingBadges).toEqual([])
    expect(store().unlockedBadges).toEqual(['first-mate'])
  })
})

describe('the counters the badges read', () => {
  beforeEach(() => {
    window.localStorage.clear()
    store().reset()
  })

  it('keeps each level beaten once, and only when it is won', () => {
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 3 })
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 3 })
    store().recordBattle({ outcome: 'draw', byCheckmate: false, levelId: 4 })
    store().recordBattle({ outcome: 'loss', byCheckmate: true, levelId: 5 })
    expect(store().stats.levelsBeaten).toEqual([3])
  })

  it('counts a game won blindfold, and not one lost', () => {
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 1 })
    store().recordBattle({ outcome: 'loss', byCheckmate: false, levelId: 1, blindfold: true })
    expect(store().stats.blindfoldWins).toBe(0)
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 1, blindfold: true })
    expect(store().stats.blindfoldWins).toBe(1)
  })

  it('counts every review, on top of the battles reviewed before they were all counted', () => {
    useProgressionStore.setState({ stats: { ...EMPTY_STATS, battleAccuracySamples: 20 } })
    store().recordCoachAnalysis({ battleAccuracy: null })
    expect(store().stats.gamesAnalysed).toBe(21)
    store().recordCoachAnalysis({ battleAccuracy: 70, battle: review('2026-12-25T10:00:00.000Z') })
    expect(store().stats.gamesAnalysed).toBe(22)
  })

  it('grants a badge read from the Hunt’s rounds or the puzzle progress as soon as they move', () => {
    const playedAt = '2026-12-25T10:00:00.000Z'
    for (const champion of ['q', 'r', 'b', 'n'] as const) {
      expect(store().pendingBadges).not.toContain('champions')
      store().setHuntScores((board) => ({
        ...board,
        [champion]: [{ champion, score: 0, captures: 0, playedAt }],
      }))
    }
    expect(store().pendingBadges).toEqual(['champions'])

    store().setPuzzleProgress((progress) => ({
      ...progress,
      rushRuns: [{ score: 15, at: playedAt }],
    }))
    expect(store().unlockedBadges).toEqual(['champions', 'rush-15'])
  })

  it('counts a streak extended by a puzzle solved again, which pays nothing', () => {
    store().setPuzzleProgress((progress) => ({ ...progress, bestStreak: 7 }))
    expect(store().stats.bestPuzzleStreak).toBe(7)
    expect(store().pendingBadges).toEqual(['streak-7'])
    // A later, shorter streak takes nothing back.
    store().setPuzzleProgress((progress) => ({ ...progress, bestStreak: 0 }))
    expect(store().stats.bestPuzzleStreak).toBe(7)
  })

  it('stops announcing, at sign-in, a badge the account does not hold', () => {
    store().unlockBadges(['first-win', 'hunter'])
    store().hydrate({ ...blank(), unlockedBadges: ['hunter'] })
    expect(store().pendingBadges).toEqual(['hunter'])
  })

  it('keeps a level beaten on either side of a sign-in', () => {
    store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 3 })
    store().hydrate({ ...blank(), stats: { ...EMPTY_STATS, levelsBeaten: [1, 2] } })
    expect(store().stats.levelsBeaten).toEqual([1, 2, 3])
  })
})

describe('the puzzle mode beyond the series', () => {
  beforeEach(() => {
    window.localStorage.clear()
    store().reset()
  })

  it('ranks a Rush run and pays it by the puzzle', () => {
    const run = { score: 11, at: '2026-12-25T10:00:00.000Z' }
    store().recordRush(run)
    expect(store().puzzleProgress.rushRuns).toEqual([run])
    expect(store().xp).toBe(rushXp(11))
    expect(store().activities[0]).toMatchObject({
      kind: 'puzzle',
      label: 'Rush terminé : 11 puzzles',
      xp: rushXp(11),
    })
  })

  it('leaves no trace of a run that solved nothing', () => {
    store().recordRush({ score: 0, at: '2026-12-25T10:00:00.000Z' })
    expect(store().puzzleProgress.rushRuns).toEqual([])
    expect(store().activities).toEqual([])
  })

  it('pays an endgame the first time it is mastered, and never again', () => {
    store().recordEndgame('lucena')
    store().recordEndgame('lucena')
    expect(store().puzzleProgress.endgamesMastered).toEqual(['lucena'])
    expect(store().xp).toBe(XP_REWARDS.endgameMastered)
    expect(store().activities).toHaveLength(1)
  })

  it('pays a mistake got right, and only reschedules one missed', () => {
    const mistake = {
      id: 'm1',
      fen: '7k/8/6K1/8/8/8/8/Q7 w - - 0 1',
      best: 'a1a8',
      bestEval: { cp: 300, mate: null },
      played: 'Qa2',
      createdAt: '2026-12-20T10:00:00.000Z',
      due: '2026-12-25',
      streak: 0,
    }
    store().setPuzzleProgress((progress) => ({ ...progress, mistakes: [mistake] }))
    store().recordMistakeReview({ id: 'm1', solved: false, day: '2026-12-25' })
    expect(store().xp).toBe(0)
    expect(store().activities).toEqual([])
    expect(store().puzzleProgress.mistakes[0]?.due).toBe('2026-12-26')
    expect(store().stats.mistakesSolved).toBe(0)

    store().recordMistakeReview({ id: 'm1', solved: true, day: '2026-12-26' })
    expect(store().xp).toBe(XP_REWARDS.mistakeSolved)
    expect(store().puzzleProgress.mistakes[0]?.streak).toBe(1)

    expect(store().stats.mistakesSolved).toBe(1)

    // Already reviewed, as when another device did it first: not due any more.
    store().recordMistakeReview({ id: 'm1', solved: true, day: '2026-12-26' })
    expect(store().xp).toBe(XP_REWARDS.mistakeSolved)
    expect(store().puzzleProgress.mistakes[0]?.streak).toBe(1)
  })
})

describe('the daily challenges', () => {
  /** Moves the clock to a day whose draw holds every one of `ids`. */
  const onADayOffering = (...ids: ChallengeId[]) => {
    for (let day = 1; day <= 365; day += 1) {
      const noon = new Date(2027, 0, day, 12)
      const offered = dailyChallenges(dayKey(noon)).map((challenge) => challenge.id)
      if (ids.every((id) => offered.includes(id))) return vi.setSystemTime(noon)
    }
    throw new Error(`no day offers ${ids.join(' and ')}`)
  }
  const paid = () => store().activities.filter((line) => line.label === 'Défi du jour réussi')

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    window.localStorage.clear()
    store().reset()
  })
  afterEach(() => vi.useRealTimers())

  it('pays a challenge on the action that completes it, and only then', () => {
    onADayOffering('puzzles-3')
    const solve = () => store().recordPuzzle({ flawless: false, streak: 1 })
    solve()
    solve()
    expect(paid()).toHaveLength(0)
    solve()
    expect(paid()).toHaveLength(1)
    expect(store().xp).toBe(3 * XP_REWARDS.puzzleSolved + XP_REWARDS.challengeDone)
    solve()
    expect(paid()).toHaveLength(1)
    expect(store().xp).toBe(4 * XP_REWARDS.puzzleSolved + XP_REWARDS.challengeDone)
  })

  it('pays each of two challenges one round completes', () => {
    onADayOffering('hunt-150', 'hunt-captures-15')
    store().recordHunt({ score: 200, captures: 15, champion: 'q' })
    expect(paid()).toHaveLength(2)
    expect(paid().every((line) => line.kind === 'hunt')).toBe(true)
    expect(store().xp).toBe(huntXp(200) + 2 * XP_REWARDS.challengeDone)
  })

  it('pays nothing for a challenge the day does not offer', () => {
    onADayOffering('puzzles-3')
    const offered = dailyChallenges().map((challenge) => challenge.id)
    expect(offered).not.toContain('puzzles-5')
    for (let i = 0; i < 5; i += 1) store().recordPuzzle({ flawless: false, streak: 1 })
    expect(paid()).toHaveLength(1)
  })

  it('counts nothing carried over from the day before', () => {
    onADayOffering('puzzles-3')
    useProgressionStore.setState({
      daily: { ...emptyCounters('2026-01-01'), puzzlesSolved: 2 },
    })
    store().recordPuzzle({ flawless: false, streak: 1 })
    expect(paid()).toHaveLength(0)
  })

  it('offers every challenge of the pool on some day, so each can be paid', () => {
    for (const { id } of CHALLENGE_POOL) expect(() => onADayOffering(id)).not.toThrow()
  })
})

describe('adoptOwner — progression must never cross accounts', () => {
  beforeEach(() => {
    window.localStorage.clear()
    store().reset()
  })

  /** Builds some progress and marks it as belonging to `owner`. */
  const progressOwnedBy = (owner: string | null) => {
    store().adoptOwner(owner)
    store().recordPuzzle({ flawless: true, streak: 3 })
    store().recordHunt({ score: 4860, captures: 20, champion: 'r' })
  }

  it('clears an account progression on sign-out', () => {
    progressOwnedBy('user-a')
    expect(store().xp).toBeGreaterThan(0)

    store().adoptOwner(null)

    // Signing out must leave a guest with nothing of the account behind.
    expect(store().xp).toBe(0)
    expect(store().stats.puzzlesSolved).toBe(0)
    expect(store().stats.bestHuntScore).toBe(0)
    expect(store().unlockedBadges).toEqual([])
    expect(store().activities).toEqual([])
    expect(store().ownerId).toBeNull()
  })

  it("never carries one account's sync fingerprint to the next", () => {
    // The fingerprint vouches that the row still holds what this device saved.
    // Kept across a change of owner, it would vouch for the wrong account's row.
    progressOwnedBy('user-a')
    store().markSynced('fingerprint-of-user-a')

    store().adoptOwner(null)
    expect(store().syncedFingerprint).toBeNull()

    progressOwnedBy('user-b')
    expect(store().syncedFingerprint).toBeNull()
  })

  it('keeps the fingerprint across a reload by the same player', () => {
    progressOwnedBy('user-a')
    store().markSynced('fingerprint-of-user-a')

    store().adoptOwner('user-a')

    expect(store().syncedFingerprint).toBe('fingerprint-of-user-a')
  })

  it('clears one account progression when another signs in', () => {
    progressOwnedBy('user-a')
    const before = store().xp

    store().adoptOwner('user-b')

    expect(before).toBeGreaterThan(0)
    expect(store().xp).toBe(0)
    expect(store().stats.bestHuntScore).toBe(0)
    expect(store().ownerId).toBe('user-b')
  })

  it('keeps guest progress when the account signing in adopts it', () => {
    progressOwnedBy(null)
    const guestXp = store().xp
    const guestBest = store().stats.bestHuntScore

    store().adoptOwner('user-a')

    // A guest's own work follows them into the account they create.
    expect(store().xp).toBe(guestXp)
    expect(store().stats.bestHuntScore).toBe(guestBest)
    expect(store().ownerId).toBe('user-a')
  })

  it('leaves everything untouched when the same account is adopted again', () => {
    progressOwnedBy('user-a')
    const snapshot = { xp: store().xp, activities: store().activities.length }

    // A reload, or a second visit by the same player.
    store().adoptOwner('user-a')

    expect(store().xp).toBe(snapshot.xp)
    expect(store().activities).toHaveLength(snapshot.activities)
  })

  it('adopts only what the guest earned after the previous account left', () => {
    progressOwnedBy('user-a')
    const accountXp = store().xp
    store().adoptOwner(null) // user-a signs out
    store().recordPuzzle({ flawless: false, streak: 1 }) // a guest plays a little
    const guestXp = store().xp

    store().adoptOwner('user-b') // a different player signs in on the device

    // The guest's own work follows them, but user-a's total must be nowhere in
    // it — that is what used to leak into the new account's row.
    expect(guestXp).toBe(XP_REWARDS.puzzleSolved)
    expect(accountXp).toBeGreaterThan(guestXp)
    expect(store().xp).toBe(XP_REWARDS.puzzleSolved)
    expect(store().stats.bestHuntScore).toBe(0)
    expect(store().ownerId).toBe('user-b')
  })
})

describe('persisted storage migration', () => {
  it('drops a pre-ownership record instead of passing it off as guest progress', async () => {
    // What a browser holds from before progression had an owner: real totals,
    // no ownerId. Zustand merges these over the initial state, so without a
    // migration the account's XP would come back looking like a guest's.
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({
        state: {
          xp: 838,
          stats: { ...EMPTY_STATS, puzzlesSolved: 11, bestHuntScore: 4860 },
          daily: { day: '2026-08-12' },
          activities: [{ id: 'a', kind: 'hunt', label: 'Chasse', xp: 3, at: '2026-08-12' }],
          unlockedBadges: ['hunter'],
          pendingBadges: [],
        },
        version: 0,
      }),
    )

    await useProgressionStore.persist.rehydrate()

    expect(store().xp).toBe(0)
    expect(store().stats.puzzlesSolved).toBe(0)
    expect(store().stats.bestHuntScore).toBe(0)
    expect(store().unlockedBadges).toEqual([])
    expect(store().activities).toEqual([])
    expect(store().ownerId).toBeNull()
  })

  it('gives an older record the counters it lacks, and does not announce its old badges', async () => {
    const { gamesAnalysed, mistakesSolved, blindfoldWins, levelsBeaten, ...older } = EMPTY_STATS
    void [gamesAnalysed, mistakesSolved, blindfoldWins, levelsBeaten]
    for (const version of [3, 7]) {
      window.localStorage.setItem(
        'chesstrainer.progression',
        JSON.stringify({
          state: {
            ownerId: null,
            xp: 838,
            stats: { ...older, gamesPlayed: 30, gamesWon: 12, checkmatesDelivered: 4 },
            daily: emptyCounters(),
            activities: [],
            unlockedBadges: ['first-win', 'first-mate', 'veteran'],
            pendingBadges: ['first-win', 'first-mate', 'veteran'],
            huntScores: {},
            puzzleProgress: EMPTY_PROGRESS,
          },
          version,
        }),
      )
      await useProgressionStore.persist.rehydrate()
      expect(store().xp).toBe(838)
      expect(store().pendingBadges).toEqual([])
      expect(store().unlockedBadges).toEqual(['first-win', 'first-mate', 'veteran'])

      completeDailyChallenges()
      store().recordBattle({ outcome: 'win', byCheckmate: false, levelId: 1, blindfold: true })
      store().recordCoachAnalysis({ battleAccuracy: null })
      expect(store().stats).toEqual({
        ...EMPTY_STATS,
        gamesPlayed: 31,
        gamesWon: 13,
        checkmatesDelivered: 4,
        gamesAnalysed: 1,
        blindfoldWins: 1,
        levelsBeaten: [1],
      })
      expect(store().pendingBadges).toEqual(['blindfold', 'first-review'])
    }
  })

  it('keeps a record that already carries its owner', async () => {
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({
        state: {
          xp: 250,
          stats: { ...EMPTY_STATS, puzzlesSolved: 4 },
          daily: { day: '2026-08-12' },
          activities: [],
          unlockedBadges: [],
          pendingBadges: [],
          ownerId: 'user-a',
        },
        version: 1,
      }),
    )

    await useProgressionStore.persist.rehydrate()

    expect(store().xp).toBe(250)
    expect(store().ownerId).toBe('user-a')
  })

  it('adds the solved-puzzle list to a version-2 record, keeping the streak', async () => {
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({
        state: {
          xp: 400,
          stats: EMPTY_STATS,
          daily: { day: '2026-08-12' },
          activities: [],
          unlockedBadges: [],
          pendingBadges: [],
          huntScores: {},
          puzzleProgress: {
            lastSolvedDay: '2026-08-12',
            streak: 4,
            bestStreak: 6,
            totalSolved: 20,
          },
          ownerId: 'user-a',
        },
        version: 2,
      }),
    )

    await useProgressionStore.persist.rehydrate()

    expect(store().puzzleProgress).toEqual({
      lastSolvedDay: '2026-08-12',
      streak: 4,
      bestStreak: 6,
      totalSolved: 20,
      seenPuzzleIds: [],
      dailySeries: null,
      rushRuns: [],
      endgamesMastered: [],
      mistakes: [],
    })
    expect(store().xp).toBe(400)
  })
})

describe('the Puzzle Rush ranking', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useProgressionStore.getState().reset()
  })

  it('is seeded empty on a version-3 record, keeping the rest of the puzzle progress', async () => {
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({
        state: {
          xp: 120,
          stats: EMPTY_STATS,
          daily: { day: '2026-11-01' },
          activities: [],
          unlockedBadges: [],
          pendingBadges: [],
          huntScores: {},
          puzzleProgress: {
            lastSolvedDay: '2026-11-01',
            streak: 2,
            bestStreak: 3,
            totalSolved: 9,
            seenPuzzleIds: ['ct-0001'],
            dailySeries: null,
          },
          ownerId: null,
        },
        version: 3,
      }),
    )

    await useProgressionStore.persist.rehydrate()

    expect(store().puzzleProgress.rushRuns).toEqual([])
    expect(store().puzzleProgress.seenPuzzleIds).toEqual(['ct-0001'])
    expect(store().puzzleProgress.streak).toBe(2)
  })

  it('keeps the runs of both sides on sign-in', () => {
    const local = { score: 14, at: '2026-11-18T10:00:00.000Z' }
    const server = { score: 9, at: '2026-11-10T10:00:00.000Z' }
    store().setPuzzleProgress((progress) => ({ ...progress, rushRuns: [local] }))

    store().hydrate({ ...blank(), puzzleProgress: { ...EMPTY_PROGRESS, rushRuns: [server] } })

    expect(store().puzzleProgress.rushRuns).toEqual([local, server])
  })
})

describe('the endgames mastered', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useProgressionStore.getState().reset()
  })

  it('is seeded empty on a version-4 record, keeping the Rush ranking', async () => {
    const run = { score: 7, at: '2026-11-19T10:00:00.000Z' }
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({
        state: {
          xp: 50,
          stats: EMPTY_STATS,
          daily: { day: '2026-11-19' },
          activities: [],
          unlockedBadges: [],
          pendingBadges: [],
          huntScores: {},
          puzzleProgress: { ...EMPTY_PROGRESS, endgamesMastered: undefined, rushRuns: [run] },
          ownerId: null,
        },
        version: 4,
      }),
    )

    await useProgressionStore.persist.rehydrate()

    expect(store().puzzleProgress.endgamesMastered).toEqual([])
    expect(store().puzzleProgress.rushRuns).toEqual([run])
  })

  it('keeps an endgame mastered on either side on sign-in, once', () => {
    store().setPuzzleProgress((progress) => ({
      ...progress,
      endgamesMastered: ['lucena', 'mat-dame'],
    }))
    store().hydrate({
      ...blank(),
      puzzleProgress: { ...EMPTY_PROGRESS, endgamesMastered: ['mat-dame', 'philidor'] },
    })
    expect([...store().puzzleProgress.endgamesMastered].sort()).toEqual([
      'lucena',
      'mat-dame',
      'philidor',
    ])
  })
})
describe('the mistake puzzles', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useProgressionStore.getState().reset()
  })

  it('are seeded empty on a version-5 record, keeping the endgames mastered', async () => {
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({
        state: {
          xp: 10,
          stats: EMPTY_STATS,
          daily: { day: '2026-11-20' },
          activities: [],
          unlockedBadges: [],
          pendingBadges: [],
          huntScores: {},
          puzzleProgress: { ...EMPTY_PROGRESS, mistakes: undefined, endgamesMastered: ['lucena'] },
          ownerId: null,
        },
        version: 5,
      }),
    )

    await useProgressionStore.persist.rehydrate()

    expect(store().puzzleProgress.mistakes).toEqual([])
    expect(store().puzzleProgress.endgamesMastered).toEqual(['lucena'])
  })

  it('keep the mistakes of both sides on sign-in', () => {
    const mistake = (id: string) => ({
      id,
      fen: `${id} w - - 0 1`,
      best: 'e2e4',
      bestEval: { cp: 0, mate: null },
      played: 'a3',
      createdAt: '2026-11-20T10:00:00.000Z',
      due: '2026-11-21',
      streak: 0,
    })
    store().setPuzzleProgress((progress) => ({ ...progress, mistakes: [mistake('here')] }))
    store().hydrate({
      ...blank(),
      puzzleProgress: { ...EMPTY_PROGRESS, mistakes: [mistake('there')] },
    })
    expect(
      store()
        .puzzleProgress.mistakes.map((m) => m.id)
        .sort(),
    ).toEqual(['here', 'there'])
  })
})

describe('legacy keys are cleared whichever version is migrated', () => {
  const seedLegacyKeys = () => {
    window.localStorage.setItem('chesstrainer.hunt.scores', JSON.stringify({ q: [] }))
    window.localStorage.setItem('chesstrainer.puzzle.progress', JSON.stringify(EMPTY_PROGRESS))
  }
  const legacyKeysGone = () =>
    window.localStorage.getItem('chesstrainer.hunt.scores') === null &&
    window.localStorage.getItem('chesstrainer.puzzle.progress') === null

  it('clears them when migrating a version-0 record', async () => {
    // This branch returns early, so it used to leave the keys behind for good.
    seedLegacyKeys()
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({ state: { xp: 500 }, version: 0 }),
    )
    await useProgressionStore.persist.rehydrate()
    expect(legacyKeysGone()).toBe(true)
  })

  it('clears them when migrating a version-1 record', async () => {
    seedLegacyKeys()
    window.localStorage.setItem(
      'chesstrainer.progression',
      JSON.stringify({ state: { xp: 500, ownerId: 'user-a' }, version: 1 }),
    )
    await useProgressionStore.persist.rehydrate()
    expect(legacyKeysGone()).toBe(true)
  })
})

describe('hydrating the day and the feed', () => {
  beforeEach(() => useProgressionStore.getState().reset())

  it('keeps an increment made before the pull landed', () => {
    // A same-device loss, distinct from the cross-device race this row accepts:
    // a genuine local action, taken before any conflicting write, was erased by
    // the server copy and then persisted stale.
    store().recordHunt({ score: 500, captures: 4, champion: 'q' })
    store().hydrate({ ...blank(), daily: { ...emptyCounters(dayKey()), huntScore: 200 } })
    expect(store().daily.huntScore).toBe(500)
  })

  it("takes the account's figure when it is ahead of this device", () => {
    store().recordHunt({ score: 200, captures: 2, champion: 'q' })
    store().hydrate({ ...blank(), daily: { ...emptyCounters(dayKey()), huntScore: 900 } })
    expect(store().daily.huntScore).toBe(900)
  })

  it("takes the account's counters when they are today's", () => {
    // The point of the whole change: a different browser must not empty the day.
    const today = dayKey()
    store().hydrate({
      ...blank(),
      daily: { ...emptyCounters(today), huntScore: 890, battleWins: 1 },
    })
    expect(store().daily.huntScore).toBe(890)
    expect(store().daily.battleWins).toBe(1)
  })

  it('ignores counters left over from another day', () => {
    store().hydrate({
      ...blank(),
      daily: { ...emptyCounters('2026-01-01'), huntScore: 890 },
    })
    expect(store().daily.huntScore).toBe(0)
    expect(store().daily.day).toBe(dayKey())
  })

  it('unions the solved-puzzle list rather than taking the server copy', () => {
    // A log, not a total: a guest's solves must survive sign-in, and neither
    // device should clobber the other's.
    store().setPuzzleProgress((p) => ({ ...p, seenPuzzleIds: ['ct-0001', 'ct-0002'] }))
    store().hydrate({
      ...blank(),
      puzzleProgress: { ...EMPTY_PROGRESS, seenPuzzleIds: ['ct-0002', 'ct-0009'] },
    })
    expect(store().puzzleProgress.seenPuzzleIds.sort()).toEqual(['ct-0001', 'ct-0002', 'ct-0009'])
  })

  it('keeps two different events that happen to share an id', () => {
    // Ids used to combine a millisecond with a per-process counter, so two
    // devices could mint the same one. Merging on the id alone then discarded a
    // genuinely different event.
    store().hydrate({
      ...blank(),
      activities: [
        { id: 'x', kind: 'battle', label: 'Victoire', xp: 40, at: '2026-08-18T10:00:00Z' },
      ],
    })
    store().hydrate({
      ...blank(),
      activities: [
        { id: 'x', kind: 'puzzle', label: 'Puzzle', xp: 10, at: '2026-08-18T11:00:00Z' },
      ],
    })
    expect(store().activities).toHaveLength(2)
  })

  it('merges the feed rather than replacing it', () => {
    // A game finished while the pull was in flight must survive it.
    store().recordHunt({ score: 100, captures: 2, champion: 'q' })
    const localId = store().activities[0]!.id
    store().hydrate({
      ...blank(),
      activities: [
        { id: 'serveur-1', kind: 'battle', label: 'Victoire', xp: 40, at: '2026-08-17T10:00:00Z' },
      ],
    })
    const ids = store().activities.map((entry) => entry.id)
    expect(ids).toContain(localId)
    expect(ids).toContain('serveur-1')
  })
})
