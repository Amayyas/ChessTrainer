import type { Color } from '@/utils/chess'

export interface Puzzle {
  id: string
  /** Position to solve, with the solver to move. */
  fen: string
  /**
   * Solution in UCI, alternating solver and opponent and starting with the
   * solver's move. Even indexes are the solver's moves.
   */
  solution: string[]
  theme: string
  /** Estimated difficulty rating. */
  rating: number
  sideToMove: Color
}

export type Difficulty = 'debutant' | 'intermediaire' | 'avance' | 'expert'

/** Difficulty bands. */
export function difficultyOf(rating: number): Difficulty {
  if (rating < 1200) return 'debutant'
  if (rating <= 1800) return 'intermediaire'
  if (rating <= 2200) return 'avance'
  return 'expert'
}

/** The bands in order, easiest first — for a difficulty picker. */
export const DIFFICULTIES: Difficulty[] = ['debutant', 'intermediaire', 'avance', 'expert']

/**
 * A puzzle theme's name. The slugs are assigned by
 * scripts/import-lichess-puzzles.mjs, which maps a Lichess tag to one of the
 * names in PUZZLE_MESSAGES — mates keep the `mat-en-N` form, since the dataset
 * test reads N back out of it. `gain-materiel` is the catch-all for a tactic
 * with no sharper motif.
 */
export function themeLabel(
  theme: string,
  text: { themes: Record<string, string>; mateIn: (moves: string) => string },
): string {
  const mate = theme.match(/^mat-en-(\d+)$/)
  if (mate) return text.mateIn(mate[1]!)
  return text.themes[theme] ?? text.themes['gain-materiel']!
}
