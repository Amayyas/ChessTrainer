import { dayKey } from '@/features/puzzle/progress'
import type { ActivityKind } from '@/store/useProgressionStore'

/** Counters that reset every calendar day, feeding the daily challenges. */
export interface DailyCounters {
  day: string
  battleWins: number
  puzzlesSolved: number
  huntScore: number
  huntCaptures: number
  coachAnalyses: number
}

/**
 * The counters as they apply today. A set carried over from yesterday — off the
 * server, or out of storage after midnight — counts for nothing towards today's
 * challenges, and saying so in one place keeps every reader honest.
 */
export function countersForToday(counters: DailyCounters, day: string = dayKey()): DailyCounters {
  return counters.day === day ? counters : emptyCounters(day)
}

/**
 * Two tallies of the same day, reconciled.
 *
 * Each counter only ever rises while the day lasts, so the higher of the two is
 * never behind either side and never double counts — which taking one outright
 * would (losing the other's work) and summing would (on any re-sync).
 *
 * Days that disagree are not two views of one tally: whichever is today wins,
 * and if neither is, the day starts again.
 */
export function mergeCounters(
  local: DailyCounters,
  server: DailyCounters,
  day: string = dayKey(),
): DailyCounters {
  const a = countersForToday(local, day)
  const b = countersForToday(server, day)
  return {
    day,
    battleWins: Math.max(a.battleWins, b.battleWins),
    puzzlesSolved: Math.max(a.puzzlesSolved, b.puzzlesSolved),
    huntScore: Math.max(a.huntScore, b.huntScore),
    huntCaptures: Math.max(a.huntCaptures, b.huntCaptures),
    coachAnalyses: Math.max(a.coachAnalyses, b.coachAnalyses),
  }
}

export function emptyCounters(day: string = dayKey()): DailyCounters {
  return { day, battleWins: 0, puzzlesSolved: 0, huntScore: 0, huntCaptures: 0, coachAnalyses: 0 }
}

export type ChallengeId =
  'puzzles-3' | 'battle-win' | 'hunt-150' | 'hunt-captures-15' | 'coach-analysis' | 'puzzles-5'

/** A daily challenge; what it asks for is said in messages.ts. */
export interface Challenge {
  id: ChallengeId
  /** The mode it is met in. */
  mode: ActivityKind
  target: number
  /** Reads how far the day has got. */
  progressOf: (counters: DailyCounters) => number
}

/** The pool the day's challenges are drawn from. */
export const CHALLENGE_POOL: readonly Challenge[] = [
  {
    id: 'puzzles-3',
    mode: 'puzzle',
    target: 3,
    progressOf: (counters) => counters.puzzlesSolved,
  },
  {
    id: 'battle-win',
    mode: 'battle',
    target: 1,
    progressOf: (counters) => counters.battleWins,
  },
  {
    id: 'hunt-150',
    mode: 'hunt',
    target: 150,
    progressOf: (counters) => counters.huntScore,
  },
  {
    id: 'hunt-captures-15',
    mode: 'hunt',
    target: 15,
    progressOf: (counters) => counters.huntCaptures,
  },
  {
    id: 'coach-analysis',
    mode: 'coach',
    target: 1,
    progressOf: (counters) => counters.coachAnalyses,
  },
  {
    id: 'puzzles-5',
    mode: 'puzzle',
    target: 5,
    progressOf: (counters) => counters.puzzlesSolved,
  },
]

/** Challenges offered per day. */
export const DAILY_CHALLENGE_COUNT = 3

function seedFromDay(key: string): number {
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return Math.abs(hash) || 1
}

function mulberry32(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The day's challenges: a stable draw for that date, spread across modes. */
export function dailyChallenges(
  day: string = dayKey(),
  pool: readonly Challenge[] = CHALLENGE_POOL,
  count: number = DAILY_CHALLENGE_COUNT,
): Challenge[] {
  const random = mulberry32(seedFromDay(day))
  const indices = pool.map((_, index) => index)

  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[indices[i], indices[j]] = [indices[j]!, indices[i]!]
  }

  const picked: Challenge[] = []
  const seenMetrics = new Set<string>()
  for (const index of indices) {
    const challenge = pool[index]!
    // Two challenges reading the same counter would advance together, which
    // reads as a bug to the player.
    const metric = challenge.id.replace(/-\d+$/, '')
    if (seenMetrics.has(metric)) continue
    seenMetrics.add(metric)
    picked.push(challenge)
    if (picked.length >= count) break
  }

  return picked
}

export interface ChallengeProgress {
  challenge: Challenge
  progress: number
  isComplete: boolean
}

export function challengeProgress(
  counters: DailyCounters,
  day: string = dayKey(),
): ChallengeProgress[] {
  // Yesterday's counters must not count towards today's challenges.
  const fresh = countersForToday(counters, day)
  return dailyChallenges(day).map((challenge) => {
    const progress = Math.min(challenge.target, challenge.progressOf(fresh))
    return { challenge, progress, isComplete: progress >= challenge.target }
  })
}
