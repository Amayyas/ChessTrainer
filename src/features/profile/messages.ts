import { defineMessages } from '@/i18n/locale'
import type { DeleteError } from '@/store/useAuthStore'

/** A count and its noun: French keeps zero in the singular, English does not. */
const inFrench = (count: number, noun: string) => `${count} ${noun}${count > 1 ? 's' : ''}`
const inEnglish = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

/** The profile, the settings and their forms, in each language. */
export const PROFILE_MESSAGES = defineMessages({
  fr: {
    title: 'Profil',
    noServer:
      "Aucun serveur n'est configuré : vous jouez en invité et votre progression reste sur cet appareil.",
    loading: 'Chargement de votre compte…',
    joined: (date: string) => `Inscrit le ${date}`,
    placeholderUsername: 'Ce pseudo est provisoire. Choisissez le vôtre dans les réglages.',
    pieceFallback: 'Pièce, affichée si la photo est retirée',
    avatar: 'Avatar',
    chooseAvatar: 'Choisir un avatar',
    signOut: 'Se déconnecter',
    deleteAccount: 'Supprimer mon compte',
    /** Around the stressed word: "Cette action est définitive. Votre compte…" */
    deleteWarning: {
      before: 'Cette action est ',
      stressed: 'définitive',
      after:
        ". Votre compte, vos scores du classement, votre progression et vos badges seront effacés. Il n'y a pas de retour en arrière.",
    },
    /** Around the username: "Saisissez rémi pour confirmer :" */
    typeToConfirm: { before: 'Saisissez ', after: ' pour confirmer :' },
    deleteErrors: {
      photo:
        "Votre photo n'a pas pu être effacée, la suppression est interrompue. Réessayez dans un instant.",
      failed: 'La suppression a échoué. Réessayez dans un instant.',
    } as Record<DeleteError, string>,
    cancel: 'Annuler',
    deleting: 'Suppression…',
    deleteForGood: 'Supprimer définitivement',
    guest:
      'Vous jouez en invité. Un compte vous ouvre le classement mondial et retrouve vos progrès sur tous vos appareils.',
    register: 'Créer un compte',
    login: 'Se connecter',
    progression: 'Progression',
    totalXp: (xp: number) => `${xp} XP au total.`,
    toNextLevel: (xp: number, next: number) => `Encore ${xp} XP avant le niveau ${next}.`,
    figures: {
      heading: 'Vos chiffres par mode',
      wins: (count: number) => inFrench(count, 'victoire'),
      games: (count: number) => inFrench(count, 'partie'),
      gamesWon: (count: number, share: string) => `${inFrench(count, 'partie')}, ${share} gagnées`,
      accuracy: (accuracy: string) => `${accuracy} de précision`,
      reviewed: (count: number) =>
        `${inFrench(count, 'partie')} ${count > 1 ? 'analysées' : 'analysée'}`,
      solved: (count: number) => `${count} ${count > 1 ? 'résolus' : 'résolu'}`,
      bestStreak: (days: number) => `Meilleure série : ${inFrench(days, 'jour')}`,
      best: (score: number) => `Record : ${score}`,
      captures: (count: number) =>
        `${inFrench(count, 'pièce')} ${count > 1 ? 'capturées' : 'capturée'}`,
    },
    settings: {
      title: 'Réglages',
      back: 'Retour au profil',
      identity: 'Identité',
      identityNote: 'Ce que les autres joueurs voient au classement.',
      display: 'Affichage',
      displayNote: 'Gardé sur cet appareil.',
      squares: 'Cases noires',
      squaresHatched: 'Hachurées',
      squaresPlain: 'Unies',
      language: 'Langue',
      session: 'Session',
      sessionNote: 'Votre progression reste enregistrée dans votre compte.',
      deletion: 'Suppression',
      deletionNote: 'Efface le compte, les scores, la progression et les badges.',
    },
    username: {
      label: 'Pseudo',
      save: 'Enregistrer',
      saved: 'Pseudo enregistré.',
    },
    photo: {
      label: 'Photo',
      change: 'Changer de photo',
      choose: 'Choisir une photo',
      remove: 'Retirer la photo',
      checking: 'Vérification de la photo…',
      published: 'Photo publiée.',
      removed: 'Photo retirée.',
      note: "Vérifiée automatiquement avant d'être publiée, elle remplace votre pièce partout, classement compris. Les autres joueurs peuvent la signaler.",
    },
  },
  en: {
    title: 'Profile',
    noServer:
      'No server is set up: you are playing as a guest and your progress stays on this device.',
    loading: 'Loading your account…',
    joined: (date: string) => `Joined ${date}`,
    placeholderUsername: 'This username is temporary. Choose your own in the settings.',
    pieceFallback: 'Piece, shown if the photo is removed',
    avatar: 'Avatar',
    chooseAvatar: 'Choose an avatar',
    signOut: 'Sign out',
    deleteAccount: 'Delete my account',
    deleteWarning: {
      before: 'This action is ',
      stressed: 'permanent',
      after:
        '. Your account, your leaderboard scores, your progress and your badges will be erased. There is no going back.',
    },
    typeToConfirm: { before: 'Type ', after: ' to confirm:' },
    deleteErrors: {
      photo: 'Your photo could not be erased, so the deletion has stopped. Try again in a moment.',
      failed: 'The deletion failed. Try again in a moment.',
    },
    cancel: 'Cancel',
    deleting: 'Deleting…',
    deleteForGood: 'Delete for good',
    guest:
      'You are playing as a guest. An account opens the worldwide leaderboard to you and keeps your progress on all your devices.',
    register: 'Create an account',
    login: 'Sign in',
    progression: 'Progress',
    totalXp: (xp: number) => `${xp} XP in total.`,
    toNextLevel: (xp: number, next: number) => `${xp} XP to go before level ${next}.`,
    figures: {
      heading: 'Your figures by mode',
      wins: (count: number) => inEnglish(count, 'win'),
      games: (count: number) => inEnglish(count, 'game'),
      gamesWon: (count: number, share: string) => `${inEnglish(count, 'game')}, ${share} won`,
      accuracy: (accuracy: string) => `${accuracy} accuracy`,
      reviewed: (count: number) => `${inEnglish(count, 'game')} reviewed`,
      solved: (count: number) => `${count} solved`,
      bestStreak: (days: number) => `Best streak: ${inEnglish(days, 'day')}`,
      best: (score: number) => `Best: ${score}`,
      captures: (count: number) => `${inEnglish(count, 'piece')} captured`,
    },
    settings: {
      title: 'Settings',
      back: 'Back to the profile',
      identity: 'Identity',
      identityNote: 'What other players see on the leaderboard.',
      display: 'Display',
      displayNote: 'Kept on this device.',
      squares: 'Dark squares',
      squaresHatched: 'Hatched',
      squaresPlain: 'Plain',
      language: 'Language',
      session: 'Session',
      sessionNote: 'Your progress stays saved in your account.',
      deletion: 'Deletion',
      deletionNote: 'Erases the account, the scores, the progress and the badges.',
    },
    username: {
      label: 'Username',
      save: 'Save',
      saved: 'Username saved.',
    },
    photo: {
      label: 'Photo',
      change: 'Change photo',
      choose: 'Choose a photo',
      remove: 'Remove the photo',
      checking: 'Checking the photo…',
      published: 'Photo published.',
      removed: 'Photo removed.',
      note: 'Checked automatically before it is published, it replaces your piece everywhere, the leaderboard included. Other players can report it.',
    },
  },
})
