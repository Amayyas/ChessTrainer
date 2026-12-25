import { defineMessages } from '@/i18n/locale'
import { USERNAME_TEXT } from '@/lib/username'
import type { AuthError } from '@/store/useAuthStore'

/** The sign-in, sign-up and recovery screens, in each language. */
export const ACCOUNT_MESSAGES = defineMessages({
  fr: {
    unavailable: {
      title: 'Comptes indisponibles',
      body: "Aucun serveur n'est configuré sur cette installation. Tous les modes restent jouables en invité ; seul le classement mondial demande un compte.",
      home: "Retour à l'accueil",
    },
    or: 'ou',
    google: 'Continuer avec Google',
    email: 'Email',
    password: 'Mot de passe',
    errors: {
      credentials: 'Email ou mot de passe incorrect.',
      exists: 'Un compte existe déjà avec cet email.',
      password: 'Le mot de passe doit faire au moins 6 caractères.',
      email: 'Adresse email invalide.',
      format: USERNAME_TEXT.fr.format,
      taken: USERNAME_TEXT.fr.taken,
      unknown: 'Une erreur est survenue. Réessayez dans un instant.',
    } as Record<AuthError, string>,
    login: {
      title: 'Connexion',
      subtitle: 'Retrouvez votre progression et le classement mondial.',
      noAccount: 'Pas encore de compte ?',
      register: 'Créer un compte',
      submit: 'Se connecter',
      forgot: 'Mot de passe oublié ?',
    },
    register: {
      title: 'Créer un compte',
      subtitle: 'Pour figurer au classement mondial et retrouver vos progrès partout.',
      already: 'Déjà inscrit ?',
      login: 'Se connecter',
      created: 'Votre compte est créé. Une dernière étape :',
      /** Around the address: "Nous venons d'envoyer un message à x@y.fr. Ouvrez-le…" */
      sent: {
        before: "Nous venons d'envoyer un message à ",
        after:
          '. Ouvrez-le et suivez le lien pour confirmer votre adresse — vous serez alors connecté et amené à votre profil.',
      },
      spam: 'Rien reçu ? Regardez vos spams, le message part de ',
      username: 'Pseudo',
      usernameNote: 'Modifiable ensuite depuis vos réglages.',
      passwordNote: 'Six caractères au minimum.',
      submit: 'Créer mon compte',
    },
    forgot: {
      title: 'Mot de passe oublié',
      subtitle: 'Nous vous envoyons un lien pour en choisir un nouveau.',
      backToLogin: 'Retour à la connexion',
      sent: "Si un compte existe avec cette adresse, un lien vient d'être envoyé. Pensez à regarder vos spams, et gardez cette page ouverte : le lien s'ouvre dans le même navigateur.",
      submit: 'Envoyer le lien',
    },
    reset: {
      title: 'Nouveau mot de passe',
      subtitle: 'Choisissez un mot de passe, vous serez connecté aussitôt.',
      tooShort: (min: number) => `Le mot de passe doit faire au moins ${min} caractères.`,
      mismatch: 'Les deux mots de passe ne correspondent pas.',
      /** Before the link: "Ce lien n'est plus valide. … : demandez-en un nouveau." */
      expired:
        "Ce lien n'est plus valide. Les liens de récupération expirent au bout d'une heure et ne servent qu'une fois : ",
      askAgain: 'demandez-en un nouveau',
      newPassword: 'Nouveau mot de passe',
      confirmation: 'Confirmation',
      submit: 'Enregistrer',
    },
  },
  en: {
    unavailable: {
      title: 'Accounts unavailable',
      body: 'No server is set up on this installation. Every mode can still be played as a guest; only the worldwide leaderboard needs an account.',
      home: 'Back to the home page',
    },
    or: 'or',
    google: 'Continue with Google',
    email: 'Email',
    password: 'Password',
    errors: {
      credentials: 'Wrong email or password.',
      exists: 'An account already exists with this email.',
      password: 'The password must be at least 6 characters.',
      email: 'Invalid email address.',
      format: USERNAME_TEXT.en.format,
      taken: USERNAME_TEXT.en.taken,
      unknown: 'Something went wrong. Try again in a moment.',
    },
    login: {
      title: 'Sign in',
      subtitle: 'Get back your progress and the worldwide leaderboard.',
      noAccount: 'No account yet?',
      register: 'Create an account',
      submit: 'Sign in',
      forgot: 'Forgot your password?',
    },
    register: {
      title: 'Create an account',
      subtitle: 'To appear on the worldwide leaderboard and find your progress anywhere.',
      already: 'Already registered?',
      login: 'Sign in',
      created: 'Your account is created. One last step:',
      sent: {
        before: 'We have just sent a message to ',
        after:
          '. Open it and follow the link to confirm your address — you will then be signed in and taken to your profile.',
      },
      spam: 'Nothing arrived? Check your spam folder; the message comes from ',
      username: 'Username',
      usernameNote: 'You can change it later from your settings.',
      passwordNote: 'Six characters at least.',
      submit: 'Create my account',
    },
    forgot: {
      title: 'Forgot your password',
      subtitle: 'We will send you a link to choose a new one.',
      backToLogin: 'Back to sign in',
      sent: 'If an account exists with this address, a link has just been sent. Check your spam folder, and keep this page open: the link opens in the same browser.',
      submit: 'Send the link',
    },
    reset: {
      title: 'New password',
      subtitle: 'Choose a password, and you will be signed in at once.',
      tooShort: (min: number) => `The password must be at least ${min} characters.`,
      mismatch: 'The two passwords do not match.',
      expired:
        'This link is no longer valid. Recovery links expire after an hour and work only once: ',
      askAgain: 'ask for a new one',
      newPassword: 'New password',
      confirmation: 'Confirm',
      submit: 'Save',
    },
  },
})
