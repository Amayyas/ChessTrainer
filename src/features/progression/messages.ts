import type { BattleOutcome } from '@/features/battle/useBattleGame'
import type { BadgeId } from '@/features/progression/badges'
import type { ChallengeId } from '@/features/progression/challenges'
import { defineMessages } from '@/i18n/locale'

interface BadgeText {
  label: string
  description: string
}

/** Levels, badges, the day's challenges and the accuracy history, said in each language. */
export const PROGRESSION_MESSAGES = defineMessages({
  fr: {
    level: (level: number) => `Niveau ${level}`,
    maxLevel: 'Niveau maximum atteint',
    levelGauge: (level: number) => `Progression du niveau ${level}`,
    badges: {
      'first-mate': {
        label: 'Premier mat',
        description: "Gagner une partie par échec et mat contre l'IA.",
      },
      'streak-7': {
        label: 'Série de 7 jours',
        description: 'Résoudre des puzzles sept jours de suite.',
      },
      'puzzles-100': { label: '100 puzzles', description: 'Résoudre cent puzzles tactiques.' },
      'perfect-score': {
        label: 'Score parfait',
        description: 'Résoudre un puzzle sans indice ni erreur.',
      },
      'first-win': {
        label: 'Première victoire',
        description: "Battre l'IA pour la première fois.",
      },
      veteran: { label: 'Vétéran', description: "Disputer vingt-cinq parties contre l'IA." },
      hunter: { label: 'Chasseur', description: 'Capturer cinquante pièces à la Chasse.' },
      precision: {
        label: 'Précision',
        description: 'Tenir 80 % de précision sur au moins trois parties analysées.',
      },
    } satisfies Record<BadgeId, BadgeText>,
    challenges: {
      'puzzles-3': 'Résoudre 3 puzzles',
      'battle-win': "Gagner une partie contre l'IA",
      'hunt-150': 'Marquer 150 points à la Chasse',
      'hunt-captures-15': 'Capturer 15 pièces à la Chasse',
      'coach-analysis': 'Analyser une partie dans le Coach',
      'puzzles-5': 'Terminer la série de 5 puzzles',
    } satisfies Record<ChallengeId, string>,
    accuracy: {
      heading: 'Précision par partie',
      empty:
        "Jouez une partie en Affrontement, puis analysez-la dans le Coach : sa précision s'affichera ici, et vous pourrez suivre vos progrès d'une partie à l'autre.",
      trend: (delta: string, games: number) => `${delta} pts sur vos ${games} dernières`,
      chart: (games: number) =>
        `Évolution de la précision sur les ${games} dernières parties analysées`,
      outcomes: { win: 'Victoire', loss: 'Défaite', draw: 'Nulle' } satisfies Record<
        BattleOutcome,
        string
      >,
      lastOf: (shown: number, total: number) =>
        `Les ${shown} dernières parties sur ${total} enregistrées.`,
    },
  },
  en: {
    level: (level: number) => `Level ${level}`,
    maxLevel: 'Top level reached',
    levelGauge: (level: number) => `Progress through level ${level}`,
    badges: {
      'first-mate': { label: 'First mate', description: 'Win a game against the AI by checkmate.' },
      'streak-7': {
        label: '7-day streak',
        description: 'Solve puzzles seven days in a row.',
      },
      'puzzles-100': { label: '100 puzzles', description: 'Solve a hundred tactical puzzles.' },
      'perfect-score': {
        label: 'Perfect score',
        description: 'Solve a puzzle without a hint or a mistake.',
      },
      'first-win': { label: 'First win', description: 'Beat the AI for the first time.' },
      veteran: { label: 'Veteran', description: 'Play twenty-five games against the AI.' },
      hunter: { label: 'Hunter', description: 'Capture fifty pieces in the Hunt.' },
      precision: {
        label: 'Precision',
        description: 'Hold 80% accuracy over at least three reviewed games.',
      },
    },
    challenges: {
      'puzzles-3': 'Solve 3 puzzles',
      'battle-win': 'Win a game against the AI',
      'hunt-150': 'Score 150 points in the Hunt',
      'hunt-captures-15': 'Capture 15 pieces in the Hunt',
      'coach-analysis': 'Review a game in the Coach',
      'puzzles-5': 'Finish the series of 5 puzzles',
    },
    accuracy: {
      heading: 'Accuracy by game',
      empty:
        'Play a game in Battle, then review it in the Coach: its accuracy will show here, and you can follow your progress from one game to the next.',
      trend: (delta: string, games: number) => `${delta} pts over your last ${games}`,
      chart: (games: number) => `Accuracy over the last ${games} reviewed games`,
      outcomes: { win: 'Win', loss: 'Loss', draw: 'Draw' },
      lastOf: (shown: number, total: number) => `The last ${shown} games of ${total} recorded.`,
    },
  },
})
