import { defineMessages } from '@/i18n/locale'

/**
 * The guard before the leaderboard, in each language. Apart from
 * ACCOUNT_MESSAGES because the guard ships in the first bundle and the account
 * screens do not: importing their phrases here would carry them all up front.
 */
export const GUARD_MESSAGES = defineMessages({
  fr: {
    title: 'Classement indisponible',
    body: "Le classement mondial a besoin d'un serveur, qui n'est pas configuré ici. Vos scores restent enregistrés localement dans le mode Chasse.",
    checking: 'Vérification de la session',
  },
  en: {
    title: 'Leaderboard unavailable',
    body: 'The worldwide leaderboard needs a server, which is not set up here. Your scores stay saved on this device in the Hunt mode.',
    checking: 'Checking your session',
  },
})
