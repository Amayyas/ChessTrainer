import { ENGINE_LEVELS } from '@/engine/levels'
import { BATTLE_CEILING, BATTLE_FLOOR, MODES, type ModeId } from '@/features/home/modes'
import { defineMessages } from '@/i18n/locale'
import { brand } from '@/lib/design-tokens'

const NBSP = '\u00a0'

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
        description:
          'Play an opponent at your level: the coach comments on every move and stops you on your mistakes.',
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

/**
 * The landing page, said in each language. Every figure is an argument, read
 * from the ladder by the page: neither language may state a count of its own.
 */
export const LANDING_MESSAGES = defineMessages({
  fr: {
    kicker: 'Le coach',
    tagline: brand.tagline,
    lead: (levels: number) =>
      `Analysez vos parties coup par coup avec Stockfish, affrontez une IA calibrée sur ${levels}${NBSP}niveaux et entraînez votre tactique — sans créer de compte.`,
    tryCoach: 'Essayer le coach',
    register: 'Créer un compte',
    diagram: 'Diagramme 1',
    diagramLink: 'diagramme 1',
    toMove: { w: 'Les Blancs jouent', b: 'Les Noirs jouent' },
    /** "Le coach a noté 12.♘f3 d’un « ?! » et propose 12…♛h4." */
    caption: { graded: 'Le coach a noté', open: 'd’un « ', close: ' »', proposes: 'et propose' },
    modesTitle: 'Les modes de jeu',
    modesAside: 'Chacun est accessible immédiatement, sans compte.',
    levelsTitle: 'Une IA qui joue à votre niveau, pas au sien',
    levelsBody: (levels: number, floor: number, ceiling: number) =>
      `Le mode Affrontement propose ${levels} adversaires, de ${floor} à ${ceiling} Elo. Chaque niveau s'appuie sur le modèle de force de Stockfish${NBSP}18 — pas sur des étiquettes posées au hasard.`,
    levelsNote: 'Des estimations pour se situer, pas un classement officiel.',
    gradingTitle: 'Le coach note chacun de vos coups',
    gradingBody:
      'Pendant la partie, il vous dit en une phrase ce que vaut le coup que vous venez de jouer, du meilleur coup à la gaffe. Sur une erreur, il vous laisse reprendre votre coup ou voir ce qu’il fallait jouer.',
    signs: 'Signes conventionnels',
  },
  en: {
    kicker: 'The coach',
    tagline: 'Learn chess with a smart coach',
    lead: (levels: number) =>
      `Analyze your games move by move with Stockfish, take on an AI calibrated across ${levels}${NBSP}levels and train your tactics — no account needed.`,
    tryCoach: 'Try the coach',
    register: 'Create an account',
    diagram: 'Diagram 1',
    diagramLink: 'diagram 1',
    toMove: { w: 'White to move', b: 'Black to move' },
    caption: { graded: 'The coach marked', open: 'with a “', close: '”', proposes: 'and suggests' },
    modesTitle: 'The game modes',
    modesAside: 'Each one opens straight away, no account needed.',
    levelsTitle: 'An AI that plays at your level, not its own',
    levelsBody: (levels: number, floor: number, ceiling: number) =>
      `Battle mode offers ${levels} opponents, from ${floor} to ${ceiling} Elo. Each level rests on Stockfish${NBSP}18’s own strength model — not on labels picked at random.`,
    levelsNote: 'Estimates to place yourself, not an official rating.',
    gradingTitle: 'The coach grades every move you play',
    gradingBody:
      'As you play, it tells you in a sentence what your last move is worth, from best move to blunder. On a mistake, you can take the move back or see what to play instead.',
    signs: 'Key to the signs',
  },
})
