import type { BattleOutcome } from '@/features/battle/useBattleGame'
import { defineMessages } from '@/i18n/locale'

/**
 * The activity feed's lines. The store writes the French one, as every client
 * has since the feed began: the feed is synced with the account, and a 2.7
 * client reading it back must find the sentences it knows. The dashboard reads
 * each stored sentence back and says it again in the reader's language.
 */
export const ACTIVITY_TEXT = defineMessages({
  fr: {
    battle: {
      win: (level: string) => `Victoire contre l'IA (${level})`,
      draw: (level: string) => `Nulle contre l'IA (${level})`,
      loss: (level: string) => `Défaite contre l'IA (${level})`,
    } satisfies Record<BattleOutcome, (level: string) => string>,
    puzzle: 'Puzzle résolu',
    flawlessPuzzle: 'Puzzle résolu sans faute',
    rush: (solved: number) => `Rush terminé : ${solved} puzzle${solved > 1 ? 's' : ''}`,
    endgame: 'Finale réussie',
    mistake: 'Erreur corrigée',
    challenge: 'Défi du jour réussi',
    hunt: (score: number, champion: string) => `Chasse terminée : ${score} pts (${champion})`,
    coach: 'Partie analysée dans le Coach',
  },
  en: {
    battle: {
      win: (level: string) => `Win against the AI (${level})`,
      draw: (level: string) => `Draw against the AI (${level})`,
      loss: (level: string) => `Loss to the AI (${level})`,
    },
    puzzle: 'Puzzle solved',
    flawlessPuzzle: 'Puzzle solved without a mistake',
    rush: (solved: number) => `Rush over: ${solved} puzzle${solved === 1 ? '' : 's'}`,
    endgame: 'Endgame mastered',
    mistake: 'Mistake corrected',
    challenge: 'Daily challenge completed',
    hunt: (score: number, champion: string) => `Hunt over: ${score} pts (${champion})`,
    coach: 'Game reviewed in the Coach',
  },
})
