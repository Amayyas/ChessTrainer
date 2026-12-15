import { ENGINE_LEVELS } from '@/engine/levels'
import { BATTLE_CEILING, BATTLE_FLOOR, MODES, type ModeId } from '@/features/home/modes'
import { defineMessages } from '@/i18n/locale'

interface ModeText {
  title: string
  description: string
  badge: string
}

/**
 * The dashboard and the mode cards, said in each language. The French cards
 * are read from MODES; the English battle card reads the same ladder figures,
 * so neither language can state a level count of its own.
 */
export const HOME_MESSAGES = defineMessages({
  fr: {
    modes: Object.fromEntries(
      MODES.map(({ id, title, description, badge }) => [id, { title, description, badge }]),
    ) as Record<ModeId, ModeText>,
    title: 'Tableau de bord',
    subtitle: 'Votre progression, les défis du jour et vos dernières parties.',
    gamesPlayed: 'Parties jouées',
    puzzlesSolved: 'Puzzles résolus',
    averageAccuracy: 'Précision moyenne',
    huntBest: 'Record Chasse',
    progression: 'Progression',
    totalXp: (xp: number) => `${xp} XP au total`,
    challenges: 'Défis du jour',
    activity: 'Activités récentes',
    noActivity: "Rien pour l'instant — lancez un mode et vos progrès s'afficheront ici.",
    chooseMode: 'Choisissez un mode',
  },
  en: {
    modes: {
      coach: {
        title: 'AI Coach',
        description: 'Review every move with Stockfish and improve at your own pace.',
        badge: 'Learning',
      },
      battle: {
        title: 'Battle',
        description: `Take on the AI across ${ENGINE_LEVELS.length} levels, from ${BATTLE_FLOOR} to ${BATTLE_CEILING} Elo.`,
        badge: `${ENGINE_LEVELS.length} levels`,
      },
      puzzle: {
        title: 'Puzzles',
        description:
          'Solve tactical positions sorted by theme, or race through them against the clock.',
        badge: 'Tactics',
      },
      hunt: {
        title: 'Piece Hunt',
        description: 'Capture as many pieces as you can in 60 seconds.',
        badge: 'Arcade',
      },
    },
    title: 'Dashboard',
    subtitle: 'Your progress, the day’s challenges and your latest games.',
    gamesPlayed: 'Games played',
    puzzlesSolved: 'Puzzles solved',
    averageAccuracy: 'Average accuracy',
    huntBest: 'Hunt best',
    progression: 'Progress',
    totalXp: (xp: number) => `${xp} XP in total`,
    challenges: 'Today’s challenges',
    activity: 'Recent activity',
    noActivity: 'Nothing yet — start a mode and your progress will show here.',
    chooseMode: 'Choose a mode',
  },
})
