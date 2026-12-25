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
      centurion: { label: 'Centurion', description: "Disputer cent parties contre l'IA." },
      ladder: { label: "L'échelle", description: "Battre l'IA à chacun de ses niveaux." },
      blindfold: { label: "À l'aveugle", description: "Gagner une partie à l'aveugle." },
      'first-review': {
        label: 'Premier bilan',
        description: 'Analyser une partie terminée dans le Coach.',
      },
      'reviews-25': {
        label: 'Élève assidu',
        description: 'Analyser vingt-cinq parties dans le Coach.',
      },
      'lesson-learnt': {
        label: 'Leçon retenue',
        description: 'Réussir dix révisions de vos erreurs.',
      },
      'puzzles-500': {
        label: '500 puzzles',
        description: 'Résoudre cinq cents puzzles tactiques.',
      },
      'streak-30': {
        label: 'Série de 30 jours',
        description: 'Résoudre des puzzles trente jours de suite.',
      },
      'rush-15': { label: 'Rush de 15', description: 'Résoudre quinze puzzles en un seul Rush.' },
      endgames: { label: 'Finaliste', description: 'Réussir toutes les finales.' },
      champions: {
        label: 'Quatre champions',
        description: 'Jouer une manche de Chasse avec chaque champion.',
      },
      'hunter-500': {
        label: 'Grand chasseur',
        description: 'Capturer cinq cents pièces à la Chasse.',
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
    notice: {
      earned: (badges: string[]) =>
        badges.length > 1
          ? `${badges.length} badges obtenus : ${badges.join(', ')}.`
          : `Badge obtenu : ${badges[0]}.`,
      see: 'Voir mes badges',
      close: 'Fermer',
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
      centurion: { label: 'Centurion', description: 'Play a hundred games against the AI.' },
      ladder: { label: 'The ladder', description: 'Beat the AI at every one of its levels.' },
      blindfold: { label: 'Blindfold', description: 'Win a game blindfold.' },
      'first-review': {
        label: 'First review',
        description: 'Review a finished game in the Coach.',
      },
      'reviews-25': {
        label: 'Diligent student',
        description: 'Review twenty-five games in the Coach.',
      },
      'lesson-learnt': {
        label: 'Lesson learned',
        description: 'Get ten reviews of your own mistakes right.',
      },
      'puzzles-500': { label: '500 puzzles', description: 'Solve five hundred tactical puzzles.' },
      'streak-30': { label: '30-day streak', description: 'Solve puzzles thirty days in a row.' },
      'rush-15': { label: 'Rush of 15', description: 'Solve fifteen puzzles in a single Rush.' },
      endgames: { label: 'Endgame master', description: 'Master every endgame.' },
      champions: {
        label: 'Four champions',
        description: 'Play a round of the Hunt with each champion.',
      },
      'hunter-500': {
        label: 'Master hunter',
        description: 'Capture five hundred pieces in the Hunt.',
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
    notice: {
      earned: (badges: string[]) =>
        badges.length > 1
          ? `${badges.length} badges earned: ${badges.join(', ')}.`
          : `Badge earned: ${badges[0]}.`,
      see: 'See my badges',
      close: 'Close',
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
