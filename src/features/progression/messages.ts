import type { BattleOutcome } from '@/features/battle/useBattleGame'
import type { BadgeId } from '@/features/progression/badges'
import type { ChallengeId } from '@/features/progression/challenges'
import { defineMessages } from '@/i18n/locale'

interface BadgeText {
  label: string
  description: string
}

const points = (count: number) => `${count} ${count > 1 ? 'points' : 'point'}`
const pointsEn = (count: number) => `${count} ${count === 1 ? 'point' : 'points'}`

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
    album: {
      heading: 'Badges',
      count: (earned: number, total: number) =>
        `${earned} ${earned > 1 ? 'obtenus' : 'obtenu'} sur ${total}`,
      inMode: (earned: number, total: number) => `${earned} sur ${total}`,
      nearest: 'Le plus proche',
      earned: 'Obtenu',
      toEarn: 'À obtenir',
    },
    challenges: {
      'puzzles-3': 'Résoudre 3 puzzles',
      'battle-win': "Gagner une partie contre l'IA",
      'hunt-150': 'Marquer 150 points à la Chasse',
      'hunt-captures-15': 'Capturer 15 pièces à la Chasse',
      'coach-analysis': 'Analyser une partie dans le Coach',
      'puzzles-5': 'Terminer la série de 5 puzzles',
    } satisfies Record<ChallengeId, string>,
    accuracy: {
      heading: 'Précision de vos parties',
      empty:
        "Jouez une partie en Affrontement, puis analysez-la dans le Coach : sa précision s'affichera ici, et vous pourrez suivre vos progrès d'une partie à l'autre.",
      over: (games: number) =>
        games === 1 ? 'sur votre dernière partie' : `sur vos ${games} dernières parties`,
      trend: (delta: number, games: number) =>
        delta === 0
          ? `Comme les ${games} d'avant.`
          : delta > 0
            ? `C'est ${points(delta)} de mieux que les ${games} d'avant : vous progressez.`
            : `C'est ${points(-delta)} de moins que les ${games} d'avant.`,
      chart: (games: number) =>
        games === 1
          ? 'Précision de la dernière partie analysée'
          : `Évolution de la précision sur les ${games} dernières parties analysées`,
      order: 'De la plus ancienne à la plus récente',
      details: 'Voir le détail des parties',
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
    album: {
      heading: 'Badges',
      count: (earned: number, total: number) => `${earned} earned of ${total}`,
      inMode: (earned: number, total: number) => `${earned} of ${total}`,
      nearest: 'The nearest',
      earned: 'Earned',
      toEarn: 'To earn',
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
      heading: 'Accuracy of your games',
      empty:
        'Play a game in Battle, then review it in the Coach: its accuracy will show here, and you can follow your progress from one game to the next.',
      over: (games: number) =>
        games === 1 ? 'in your last game' : `over your last ${games} games`,
      trend: (delta: number, games: number) =>
        delta === 0
          ? `The same as the ${games} before.`
          : delta > 0
            ? `That is ${pointsEn(delta)} better than the ${games} before: you are improving.`
            : `That is ${pointsEn(-delta)} lower than the ${games} before.`,
      chart: (games: number) =>
        games === 1
          ? 'Accuracy of the last reviewed game'
          : `Accuracy over the last ${games} reviewed games`,
      order: 'From the oldest to the most recent',
      details: 'See the games one by one',
      outcomes: { win: 'Win', loss: 'Loss', draw: 'Draw' },
      lastOf: (shown: number, total: number) => `The last ${shown} games of ${total} recorded.`,
    },
  },
})
