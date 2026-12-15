import { defineMessages } from '@/i18n/locale'
import type { DeleteError } from '@/store/useAuthStore'

/** The profile page, its account block and its two forms, in each language. */
export const PROFILE_MESSAGES = defineMessages({
  fr: {
    title: 'Profil',
    subtitle: 'Votre progression, vos statistiques et vos badges.',
    level: (level: number) => `Niveau ${level}`,
    account: 'Compte',
    noServer:
      "Aucun serveur n'est configuré : vous jouez en invité et votre progression reste sur cet appareil.",
    loading: 'Chargement de votre compte…',
    joined: (date: string) => `Inscrit le ${date}`,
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
    totalXp: (xp: number) => `${xp} XP au total`,
    figures: {
      gamesPlayed: 'Parties jouées',
      wins: 'Victoires',
      accuracy: 'Précision moyenne',
      puzzlesSolved: 'Puzzles résolus',
      bestStreak: 'Meilleure série',
      huntBest: 'Record Chasse',
    },
    days: (days: number) => `${days} j`,
    badges: 'Badges',
    unlockedCount: (unlocked: number, total: number) => `${unlocked} sur ${total} débloqués`,
    unlocked: 'Débloqué',
    locked: 'Verrouillé',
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
    subtitle: 'Your progress, your statistics and your badges.',
    level: (level: number) => `Level ${level}`,
    account: 'Account',
    noServer:
      'No server is set up: you are playing as a guest and your progress stays on this device.',
    loading: 'Loading your account…',
    joined: (date: string) => `Joined ${date}`,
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
    totalXp: (xp: number) => `${xp} XP in total`,
    figures: {
      gamesPlayed: 'Games played',
      wins: 'Wins',
      accuracy: 'Average accuracy',
      puzzlesSolved: 'Puzzles solved',
      bestStreak: 'Best streak',
      huntBest: 'Hunt best',
    },
    days: (days: number) => `${days} d`,
    badges: 'Badges',
    unlockedCount: (unlocked: number, total: number) => `${unlocked} of ${total} unlocked`,
    unlocked: 'Unlocked',
    locked: 'Locked',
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
