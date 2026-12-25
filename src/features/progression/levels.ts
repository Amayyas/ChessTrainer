import type { LevelId } from '@/engine/levels'

/**
 * Experience and levels: XP is earned in every mode and
 * feeds a 1–30 ladder.
 */

export const MAX_LEVEL = 30
/** XP needed to leave level 1. Each level then costs a little more. */
const BASE_STEP = 100
const STEP_GROWTH = 40

/** XP required to go from `level` to the next one. */
export function xpForNextLevel(level: number): number {
  if (level >= MAX_LEVEL) return 0
  return BASE_STEP + (level - 1) * STEP_GROWTH
}

/** Total XP required to have reached `level`. */
export function totalXpForLevel(level: number): number {
  let total = 0
  for (let step = 1; step < Math.min(level, MAX_LEVEL); step += 1) {
    total += xpForNextLevel(step)
  }
  return total
}

export interface LevelProgress {
  level: number
  /** XP earned inside the current level. */
  xpIntoLevel: number
  /** XP the current level costs in total, or 0 at the cap. */
  xpForLevel: number
  /** Share of the current level completed, 0–1. */
  ratio: number
  isMaxLevel: boolean
}

/** Turns a total XP amount into a level and the progress inside it. */
export function levelFromXp(totalXp: number): LevelProgress {
  const xp = Math.max(0, Math.floor(totalXp))
  let level = 1
  let consumed = 0

  while (level < MAX_LEVEL && xp - consumed >= xpForNextLevel(level)) {
    consumed += xpForNextLevel(level)
    level += 1
  }

  const isMaxLevel = level >= MAX_LEVEL
  const xpForLevel = isMaxLevel ? 0 : xpForNextLevel(level)
  const xpIntoLevel = xp - consumed

  return {
    level,
    xpIntoLevel,
    xpForLevel,
    ratio: isMaxLevel ? 1 : Math.min(1, xpIntoLevel / xpForLevel),
    isMaxLevel,
  }
}

/** XP awarded by each mode, so the rewards stay comparable across the app. */
export const XP_REWARDS = {
  /** Beating the engine, by the level beaten: one price for all made the weakest pay best. */
  battleWin: { 1: 40, 2: 50, 3: 60, 4: 80, 5: 100, 6: 130 } satisfies Record<LevelId, number>,
  battleDraw: 30,
  battleLoss: 15,
  /** Solving a puzzle, before the flawless bonus. */
  puzzleSolved: 20,
  /** Solving one without a hint or a wrong move. */
  puzzleFlawless: 10,
  /** Every hundred points scored in the hunt. */
  huntPerHundredPoints: 1,
  /**
   * The most a single hunt round can be worth. A round takes a minute and can
   * be replayed at once, so it is capped near a battle win rather than letting
   * one lucky round outweigh every other mode — which a per-point reward did.
   */
  huntXpCap: 60,
  /** Each puzzle solved in a Rush run, and the most a run can be worth. */
  rushPerPuzzle: 3,
  rushXpCap: 60,
  /** Mastering an endgame, once each. */
  endgameMastered: 40,
  /** Getting one of your own mistakes right at its review. */
  mistakeSolved: 10,
  /** Completing one of the day's challenges, on top of what the play itself pays. */
  challengeDone: 20,
  /** Reviewing a finished game in the coach. */
  coachGameAnalysed: 25,
} as const

/** XP for a Rush run, from the puzzles it solved. */
export function rushXp(solved: number): number {
  return Math.min(solved * XP_REWARDS.rushPerPuzzle, XP_REWARDS.rushXpCap)
}

/** XP for a hunt round, from its score. */
export function huntXp(score: number): number {
  const raw = Math.floor(Math.max(0, score) / 100) * XP_REWARDS.huntPerHundredPoints
  return Math.min(raw, XP_REWARDS.huntXpCap)
}
