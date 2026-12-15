import { defineMessages } from '@/i18n/locale'

/** What the two error boundaries and the 404 say. */
export const ERROR_MESSAGES = defineMessages({
  fr: {
    crashTitle: 'Une erreur est survenue',
    crashBody: "Quelque chose s'est mal passé de notre côté. Votre progression est conservée.",
    reload: 'Recharger la page',
    routeTitle: "Cette page n'a pas pu s'ouvrir",
    routeBody:
      'Le chargement a échoué, souvent une simple coupure réseau. Votre progression est conservée.',
    retry: 'Réessayer',
    backHome: "Retour à l'accueil",
    notFoundTitle: 'Page introuvable',
    notFoundBody: "Ce coup n'est pas légal. Retour à la case départ.",
  },
  en: {
    crashTitle: 'Something went wrong',
    crashBody: 'Something broke on our side. Your progress is safe.',
    reload: 'Reload the page',
    routeTitle: 'This page could not open',
    routeBody: 'It failed to load, often just a dropped connection. Your progress is safe.',
    retry: 'Try again',
    backHome: 'Back to the home page',
    notFoundTitle: 'Page not found',
    notFoundBody: 'That move is not legal. Back to square one.',
  },
})
