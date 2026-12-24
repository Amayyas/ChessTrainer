import type { ChampionType } from '@/features/hunt/board'
import { CHAMPION_LABELS } from '@/features/hunt/championLabels'
import type { Encouragement } from '@/features/hunt/scoring'
import { defineMessages } from '@/i18n/locale'

const NBSP = ' '

/** What a champion is called, how it moves, and the short form for the tag in play. */
interface ChampionText {
  name: string
  moves: string
  tagline: string
}

/**
 * The Piece Hunt, said in each language. The French names are read from
 * CHAMPION_LABELS rather than written again: the activity feed records a round
 * under that name, so it stays where the feed finds it.
 */
export const HUNT_MESSAGES = defineMessages({
  fr: {
    title: 'Chasse aux Pièces',
    setupSubtitle: (seconds: number, lives: number) =>
      `Capturez un maximum de pièces en ${seconds} secondes, avec une seule pièce et ${lives} vies.`,
    chooseChampion: 'Choisissez votre championne',
    champions: {
      q: {
        name: CHAMPION_LABELS.q,
        moves: 'Se déplace en ligne droite et en diagonale, sur toute la longueur du plateau.',
        tagline: 'Se déplace en ligne droite et en diagonale',
      },
      r: {
        name: CHAMPION_LABELS.r,
        moves: 'Se déplace en ligne droite, horizontalement et verticalement.',
        tagline: 'Se déplace en ligne droite',
      },
      b: {
        name: CHAMPION_LABELS.b,
        moves: 'Se déplace en diagonale, et reste donc sur ses cases de départ.',
        tagline: 'Se déplace en diagonale',
      },
      n: {
        name: CHAMPION_LABELS.n,
        moves: 'Saute en L : deux cases puis une, en passant par-dessus les autres pièces.',
        tagline: 'Saute en L : deux cases puis une',
      },
    } satisfies Record<ChampionType, ChampionText>,
    record: (points: number) => `Record : ${points} pts`,
    overSubtitle: 'Manche terminée.',
    score: 'Score',
    captures: 'Captures',
    best: 'Record',
    encouragements: {
      'first-steps': 'Prenez le temps de repérer les cases atteignables, puis foncez !',
      'new-best': 'Nouveau record personnel — impressionnant !',
      close: 'Tout près de votre record, la prochaine est la bonne.',
      'keep-going': 'Belle chasse ! Enchaînez les captures rapides pour faire grimper le combo.',
    } satisfies Record<Encouragement, string>,
    sendFailed:
      'Ce score n’a pas pu être envoyé au classement mondial. Il reste enregistré sur cet appareil ; réessayez l’envoi avant de lancer une autre manche.',
    retrySend: 'Réessayer l’envoi',
    unfiled:
      'Cette manche n’a pas pu être ouverte auprès du serveur : son score reste enregistré sur cet appareil, mais ne figurera pas au classement mondial.',
    guestBefore: 'Ce score pourrait figurer au classement mondial — ',
    guestLink: 'créez un compte',
    guestAfter: " pour l'y inscrire.",
    bestScores: (champion: string) => `Meilleurs scores — ${champion}`,
    noScore: 'Aucun score enregistré.',
    scoreRow: (points: number, captures: number) => `${points} pts · ${captures} captures`,
    playAgain: 'Rejouer',
    changePiece: 'Changer de pièce',
    playSubtitle: (champion: string) => `${champion} — capturez sans vous faire prendre.`,
    inDanger: 'En danger — bougez !',
    time: 'Temps',
    seconds: (seconds: number) => `${seconds} s`,
    combo: 'Combo',
    lives: 'Vies',
    livesLeft: (lives: number) =>
      `${lives} vie${lives > 1 ? 's' : ''} restante${lives > 1 ? 's' : ''}`,
    howTo:
      'Cliquez une case atteignable pour vous y rendre, ou tapez-la sous le plateau. Une pièce sur une case rougie peut vous capturer.',
    abandon: 'Abandonner la manche',
    keyboard: {
      label: 'Jouer au clavier',
      example: 'Tapez la case où aller, par exemple d5.',
      reappearing: 'Votre pièce reparaît dans un instant.',
      notASquare: (text: string) =>
        `«${NBSP}${text}${NBSP}» n’est pas une case${NBSP}: tapez sa colonne puis sa rangée, par exemple d5.`,
      unreachable: (square: string) => `Votre pièce ne peut pas aller en ${square}.`,
    },
  },
  en: {
    title: 'Piece Hunt',
    setupSubtitle: (seconds: number, lives: number) =>
      `Capture as many pieces as you can in ${seconds} seconds, with a single piece and ${lives} lives.`,
    chooseChampion: 'Choose your champion',
    champions: {
      q: {
        name: 'Queen',
        moves: 'Moves in straight lines and diagonally, the whole length of the board.',
        tagline: 'Moves straight and diagonally',
      },
      r: {
        name: 'Rook',
        moves: 'Moves in straight lines, across and up and down.',
        tagline: 'Moves in straight lines',
      },
      b: {
        name: 'Bishop',
        moves: 'Moves diagonally, and so keeps to the squares of its colour.',
        tagline: 'Moves diagonally',
      },
      n: {
        name: 'Knight',
        moves: 'Jumps in an L: two squares then one, leaping over the other pieces.',
        tagline: 'Jumps in an L: two squares then one',
      },
    },
    record: (points: number) => `Best: ${points} pts`,
    overSubtitle: 'Round over.',
    score: 'Score',
    captures: 'Captures',
    best: 'Best',
    encouragements: {
      'first-steps': 'Take a moment to spot the squares you can reach, then go for it!',
      'new-best': 'A new personal best — impressive!',
      close: 'Close to your best: the next one is it.',
      'keep-going': 'Good hunting! Chain quick captures to push the combo up.',
    },
    sendFailed:
      'This score could not be sent to the worldwide leaderboard. It is still saved on this device; try sending it again before you start another round.',
    retrySend: 'Try sending again',
    unfiled:
      'This round could not be opened with the server: its score is saved on this device, but it will not appear on the worldwide leaderboard.',
    guestBefore: 'This score could make the worldwide leaderboard — ',
    guestLink: 'create an account',
    guestAfter: ' to enter it.',
    bestScores: (champion: string) => `Best scores — ${champion}`,
    noScore: 'No score yet.',
    scoreRow: (points: number, captures: number) =>
      `${points} pts · ${captures} capture${captures === 1 ? '' : 's'}`,
    playAgain: 'Play again',
    changePiece: 'Change piece',
    playSubtitle: (champion: string) => `${champion} — capture without being taken.`,
    inDanger: 'In danger — move!',
    time: 'Time',
    seconds: (seconds: number) => `${seconds} s`,
    combo: 'Combo',
    lives: 'Lives',
    livesLeft: (lives: number) => `${lives} ${lives === 1 ? 'life' : 'lives'} left`,
    howTo:
      'Click a square you can reach to go there, or type it under the board. A piece on a red square can capture you.',
    abandon: 'Abandon the round',
    keyboard: {
      label: 'Play by keyboard',
      example: 'Type the square to go to, for example d5.',
      reappearing: 'Your piece reappears in a moment.',
      notASquare: (text: string) =>
        `“${text}” is not a square: type its file then its rank, for example d5.`,
      unreachable: (square: string) => `Your piece cannot go to ${square}.`,
    },
  },
})
