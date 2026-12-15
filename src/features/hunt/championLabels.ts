import type { ChampionType } from '@/features/hunt/board'

/**
 * The champions' French names, which the activity feed records a round under.
 * What the player reads, in either language, is in messages.ts. Kept apart from
 * the board's rules, so the progression store can name a champion without
 * loading the Hunt.
 */
export const CHAMPION_LABELS: Record<ChampionType, string> = {
  q: 'Dame',
  r: 'Tour',
  b: 'Fou',
  n: 'Cavalier',
}
