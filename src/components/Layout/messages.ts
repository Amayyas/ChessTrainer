import { defineMessages } from '@/i18n/locale'
import { brand } from '@/lib/design-tokens'

/** A section of the menu: its name, a shorter one for the bottom bar, and what it holds. */
interface Section {
  label: string
  /** Fallback for the bottom bar: at 375px an item only gets about 75px. */
  shortLabel?: string
  /** Read by screen readers in place of the figurine. */
  description: string
}

/** Types the menu's sections once, so every one may or may not carry a short label. */
const sections = <K extends string>(entries: Record<K, Section>) => entries

/** The words of the page's frame: masthead, menus, footer, and what wraps every page. */
export const LAYOUT_MESSAGES = defineMessages({
  fr: {
    sections: sections({
      dashboard: {
        label: 'Tableau de bord',
        shortLabel: 'Tableau',
        description: 'Progression, défis du jour et activité récente',
      },
      coach: { label: 'Coach', description: 'Une partie commentée coup par coup' },
      battle: { label: 'Affrontement', shortLabel: 'Duel', description: "Jouer contre l'IA" },
      puzzle: { label: 'Puzzle', description: 'Puzzles tactiques' },
      hunt: { label: 'Chasse', description: 'Mode arcade Chasse aux Pièces' },
      leaderboard: { label: 'Classement', description: 'Classement mondial' },
      profile: { label: 'Profil', description: 'Profil et progression' },
    }),
    mainNavigation: 'Navigation principale',
    allSections: 'Toutes les sections',
    more: 'Plus',
    moreDescription: 'Profil, classement et toutes les sections',
    // The brand's own words, which the social preview image is drawn from too.
    promise: brand.promise,
    signIn: 'Se connecter',
    sessionEnded: 'Votre session est terminée. Reconnectez-vous pour garder vos derniers gains.',
    myProfile: 'Mon profil',
    footer: 'Pied de page',
    feedback: 'Donner mon avis',
    feedbackSubject: 'Mon avis sur ChessTrainer',
    legal: 'Mentions légales',
    privacy: 'Confidentialité',
    source: 'Code source (AGPL)',
    edition: 'Édition',
    editions: { auto: 'Auto', day: 'Jour', night: 'Soir' },
    skipToContent: 'Aller au contenu principal',
    loadingPage: 'Chargement de la page',
    close: 'Fermer',
  },
  en: {
    sections: {
      dashboard: {
        label: 'Dashboard',
        shortLabel: 'Stats',
        description: 'Progress, daily challenges and recent activity',
      },
      coach: { label: 'Coach', description: 'A game with comments on every move' },
      battle: { label: 'Battle', description: 'Play against the AI' },
      puzzle: { label: 'Puzzles', description: 'Tactical puzzles' },
      hunt: { label: 'Hunt', description: 'The Piece Hunt, an arcade mode' },
      leaderboard: { label: 'Leaderboard', description: 'Worldwide leaderboard' },
      profile: { label: 'Profile', description: 'Profile and progress' },
    },
    mainNavigation: 'Main navigation',
    allSections: 'All sections',
    more: 'More',
    moreDescription: 'Profile, leaderboard and every section',
    promise: 'Free, no account required',
    signIn: 'Sign in',
    sessionEnded: 'Your session has ended. Sign in again to keep your latest progress.',
    myProfile: 'My profile',
    footer: 'Footer',
    feedback: 'Give feedback',
    feedbackSubject: 'My feedback on ChessTrainer',
    legal: 'Legal notice',
    privacy: 'Privacy',
    source: 'Source code (AGPL)',
    edition: 'Edition',
    editions: { auto: 'Auto', day: 'Day', night: 'Evening' },
    skipToContent: 'Skip to main content',
    loadingPage: 'Loading the page',
    close: 'Close',
  },
})
