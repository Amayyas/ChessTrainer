import { defineMessages } from '@/i18n/locale'
import type { BetterMove, PieceCount, Reason } from '@/features/coach/commentary'
import type { Merit } from '@/features/coach/strategy'
import type { MoveQuality } from '@/utils/evaluation'
import type { LichessError } from '@/features/coach/lichess'
import type { PieceSymbol } from '@/utils/chess'

type Side = 'w' | 'b'

/** The pieces that can change hands, dearest first, as a sentence lists them. */
const DEAREST_FIRST = ['q', 'r', 'b', 'n', 'p'] as const
type Counted = Record<(typeof DEAREST_FIRST)[number], readonly [one: string, many: string]>

/** "un cavalier et deux pions": pieces counted, with the language's own words. */
function countPieces(
  pieces: PieceCount,
  names: Counted,
  numbers: Record<number, string>,
  and: string,
): string {
  const items = DEAREST_FIRST.flatMap((type) => {
    const count = pieces[type] ?? 0
    if (count === 0) return []
    return [count === 1 ? names[type][0] : `${numbers[count] ?? count} ${names[type][1]}`]
  })
  return items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`
}

const piecesFr = (pieces: PieceCount) =>
  countPieces(
    pieces,
    {
      q: ['une dame', 'dames'],
      r: ['une tour', 'tours'],
      b: ['un fou', 'fous'],
      n: ['un cavalier', 'cavaliers'],
      p: ['un pion', 'pions'],
    },
    { 2: 'deux', 3: 'trois', 4: 'quatre' },
    'et',
  )

const piecesEn = (pieces: PieceCount) =>
  countPieces(
    pieces,
    {
      q: ['a queen', 'queens'],
      r: ['a rook', 'rooks'],
      b: ['a bishop', 'bishops'],
      n: ['a knight', 'knights'],
      p: ['a pawn', 'pawns'],
    },
    { 2: 'two', 3: 'three', 4: 'four' },
    'and',
  )

/** What one side gives for what it gets: "un cavalier contre un pion". */
const tradeFr = (given: PieceCount, got: PieceCount) =>
  [piecesFr(given), piecesFr(got)].filter(Boolean).join(' contre ')
const tradeEn = (given: PieceCount, got: PieceCount) =>
  [piecesEn(given), piecesEn(got)].filter(Boolean).join(' for ')

const isCastling = ({ piece, san }: BetterMove) => piece === 'k' && san.startsWith('O-O')

/** What a sound move does well. */
function meritFr(merit: Merit): string {
  switch (merit.kind) {
    case 'castles':
      return 'Le roque met le roi à l’abri et fait entrer la tour en jeu.'
    case 'develops':
      return `Ce coup fait entrer ${piecesFr({ [merit.piece]: 1 })} en jeu.`
    case 'centre':
      return 'Ce pion prend sa place au centre.'
    case 'passedPawn':
      return `Le pion ${merit.square} est passé : plus aucun pion adverse ne lui barre la route.`
    case 'openFile':
      return `La tour s’installe sur la colonne ${merit.file}, qui est ouverte.`
  }
}

function meritEn(merit: Merit): string {
  switch (merit.kind) {
    case 'castles':
      return 'Castling puts the king in safety and brings the rook into play.'
    case 'develops':
      return `This move brings ${piecesEn({ [merit.piece]: 1 })} into play.`
    case 'centre':
      return 'This pawn takes its place in the center.'
    case 'passedPawn':
      return `The ${merit.square} pawn is passed: no enemy pawn stands in its way any more.`
    case 'openFile':
      return `The rook settles on the ${merit.file}-file, which is open.`
  }
}

/** What the better move would have done, without giving the move away. */
function insteadFr(merit: Merit): string {
  switch (merit.kind) {
    case 'castles':
      return 'Mieux valait roquer, pour mettre le roi à l’abri.'
    case 'develops':
      return `Mieux valait faire entrer ${piecesFr({ [merit.piece]: 1 })} en jeu.`
    case 'centre':
      return 'Mieux valait occuper le centre avec un pion.'
    case 'passedPawn':
      return 'Mieux valait se créer un pion passé.'
    case 'openFile':
      return 'Mieux valait placer une tour sur une colonne ouverte.'
  }
}

function insteadEn(merit: Merit): string {
  switch (merit.kind) {
    case 'castles':
      return 'It was better to castle and put the king in safety.'
    case 'develops':
      return `It was better to bring ${piecesEn({ [merit.piece]: 1 })} into play.`
    case 'centre':
      return 'It was better to take the center with a pawn.'
    case 'passedPawn':
      return 'It was better to create a passed pawn.'
    case 'openFile':
      return 'It was better to put a rook on an open file.'
  }
}

/**
 * Why a move earned its grade. Said of the move, never of "you": the same words
 * serve the player's game, a review where either side may be theirs, and free
 * analysis, where both are.
 */
function reasonFr(reason: Reason): string {
  const inMoves = (count: number) => `en ${count} coup${count > 1 ? 's' : ''}`
  switch (reason.kind) {
    case 'mates':
      return 'Échec et mat : la partie est gagnée.'
    case 'allowsMate':
      return `Ce coup permet à l’adversaire de mater ${inMoves(reason.moves)}.`
    case 'hastensMate':
      return `Le mat était inévitable, mais ce coup l’accélère : mat ${inMoves(reason.moves)}.`
    case 'missesMate':
      return `Il y avait un mat ${inMoves(reason.moves)}.`
    case 'slowsMate':
      return `Ce coup gagne toujours, mais il y avait un mat ${inMoves(reason.moves)}.`
    case 'loses':
      return `Ce coup perd ${tradeFr(reason.lost, reason.won)}.`
    case 'missesGain':
      return `Il y avait mieux : gagner ${tradeFr(reason.won, reason.lost)}.`
    case 'wins':
      return `Ce coup gagne ${tradeFr(reason.won, reason.lost)}.`
    case 'recaptures':
      return 'Ce coup reprend ce qui venait d’être pris.'
    case 'missesRecapture':
      return 'Il fallait reprendre la pièce qui venait de prendre.'
    case 'promotes':
      return 'Le pion arrive au bout et est promu.'
    case 'allowsPromotion':
      return 'Ce coup laisse un pion adverse arriver au bout.'
    case 'missesPromotion':
      return 'Il y avait un pion à mener au bout.'
    case 'losesCastling':
      return 'Ce coup fait perdre le droit de roquer. Roquez avant de bouger le roi et les tours.'
    case 'losesEdge':
      return 'Ce coup laisse filer l’avantage.'
    case 'givesEdge':
      return 'Ce coup donne l’avantage à l’adversaire.'
    case 'instead':
      return insteadFr(reason.merit)
    default:
      return meritFr(reason)
  }
}

function reasonEn(reason: Reason): string {
  const inMoves = (count: number) => `in ${count}`
  switch (reason.kind) {
    case 'mates':
      return 'Checkmate: the game is won.'
    case 'allowsMate':
      return `This move lets the opponent mate ${inMoves(reason.moves)}.`
    case 'hastensMate':
      return `Mate could not be avoided, but this move hastens it: mate ${inMoves(reason.moves)}.`
    case 'missesMate':
      return `There was a mate ${inMoves(reason.moves)}.`
    case 'slowsMate':
      return `This move still wins, but there was a mate ${inMoves(reason.moves)}.`
    case 'loses':
      return `This move loses ${tradeEn(reason.lost, reason.won)}.`
    case 'missesGain':
      return `There was better: winning ${tradeEn(reason.won, reason.lost)}.`
    case 'wins':
      return `This move wins ${tradeEn(reason.won, reason.lost)}.`
    case 'recaptures':
      return 'This move takes back what was just taken.'
    case 'missesRecapture':
      return 'The piece that had just captured was there to take back.'
    case 'promotes':
      return 'The pawn gets through and is promoted.'
    case 'allowsPromotion':
      return 'This move lets an enemy pawn through.'
    case 'missesPromotion':
      return 'There was a pawn to bring through.'
    case 'losesCastling':
      return 'This move gives up the right to castle. Castle before moving the king and the rooks.'
    case 'losesEdge':
      return 'This move lets the advantage slip.'
    case 'givesEdge':
      return 'This move hands the opponent the advantage.'
    case 'instead':
      return insteadEn(reason.merit)
    default:
      return meritEn(reason)
  }
}

/** The coach, its summary, its opening note and the Lichess import, said in each language. */
export const COACH_MESSAGES = defineMessages({
  fr: {
    title: 'Coach',
    subtitle: 'Jouez contre un adversaire à votre niveau : le coach commente chacun de vos coups.',
    engineFailed: 'IA indisponible',
    retry: 'Réessayer',
    analysing: 'Analyse…',
    engineReady: 'Coach prêt',
    loadingEngine: 'Chargement de l’IA…',
    inReview: 'Vous revoyez la partie : quittez la revue pour jouer.',
    gameOver: 'La partie est terminée.',
    modeLabel: 'Mode du coach',
    modes: { game: 'Jouer avec le coach', analysis: 'Analyse libre' },
    fenLabel: 'Position de départ (FEN)',
    load: 'Charger',
    invalidFen: 'FEN invalide.',
    says: {
      heading: 'Le coach',
      welcome:
        'Je commente chacun de vos coups, et je vous arrête quand vous faites une erreur. Choisissez votre adversaire, puis jouez.',
      firstMove: 'Jouez votre premier coup, je vous dirai ce que j’en pense.',
      looking: 'Je regarde ce coup…',
      cannotJudge: 'Je n’ai pas réussi à juger ce coup.',
      freeAnalysis:
        'Pas d’adversaire ici : vous déplacez les deux camps, et je commente chaque coup.',
      review: 'Avancez dans la partie : je commente chaque coup.',
      reason: reasonFr,
      /** When nothing concrete explains the grade: no more than the grade says. */
      unexplained: {
        best: 'C’est le meilleur coup de la position.',
        excellent: 'Difficile de faire mieux.',
        veryGood: 'Tout près du meilleur coup.',
        good: 'Un coup solide.',
        inaccuracy: 'Il y avait un peu mieux.',
        mistake: 'Ce coup affaiblit nettement la position.',
        blunder: 'Ce coup abîme gravement la position.',
      } as Record<MoveQuality, string>,
      reply: 'Réponse à craindre : ',
      best: 'Le meilleur coup était ',
      /** After the move in notation, the same in words, for who does not read it. */
      bestInWords: (move: BetterMove, piece: string) =>
        isCastling(move)
          ? ` (${move.san.startsWith('O-O-O') ? 'grand' : 'petit'} roque).`
          : ` (${piece} de\u00a0${move.from} en\u00a0${move.to}).`,
      takeBack: 'Reprendre mon coup',
      showBest: 'Voir le meilleur coup',
      playOn: 'Continuer quand même',
    },
    setup: {
      color: 'Votre couleur',
      colors: { w: 'Blancs', b: 'Noirs' } as Record<Side, string>,
      level: 'Votre adversaire',
      start: 'Commencer la partie',
      facing: (level: string, elo: number) => `Adversaire : ${level} (~${elo} Elo)`,
    },
    state: 'État de la partie',
    turn: {
      yours: 'À vous de jouer.',
      start: 'L’adversaire attend que vous commenciez.',
      opponent: 'L’adversaire réfléchit…',
      grading: 'L’adversaire attend l’avis du coach.',
      decide: 'L’adversaire attend votre décision.',
    },
    movesPlayed: 'Coups joués',
    hideArrow: 'Masquer la flèche',
    showArrow: 'Afficher la flèche',
    replay: 'Rejouer',
    toStart: 'Début',
    previous: 'Coup précédent',
    next: 'Coup suivant',
    toEnd: 'Fin',
    leave: 'Quitter',
    ply: (ply: number, last: number) => `Coup ${ply} / ${last}`,
    replayBefore: 'Rejouer avant ce coup',
    /** Around the move: "Reprenez la position d’avant 12.♘f3 contre l’IA, et cherchez mieux." */
    takeUp: { before: 'Reprenez la position d’avant ', after: ' contre l’IA, et cherchez mieux.' },
    hints: 'Indices',
    hintsIntro: 'Bloqué ? Révélez un indice à la fois, sans dévoiler tout le coup.',
    askHint: 'Demander un indice',
    fullHint: 'Indice complet',
    nextHint: 'Indice suivant',
    undo: 'Annuler',
    newGame: 'Nouvelle partie',
    flip: 'Retourner le plateau',
    review: 'Revoir la partie',
    hint: {
      pieces: {
        p: 'pion',
        n: 'cavalier',
        b: 'fou',
        r: 'tour',
        q: 'dame',
        k: 'roi',
      } as Record<PieceSymbol, string>,
      somePiece: 'pièce',
      lookFor: (piece: string) => `Cherchez le meilleur coup pour votre ${piece}.`,
      moveFrom: (piece: string, square: string) => `Déplacez votre ${piece} depuis ${square}.`,
      best: 'Le meilleur coup est',
      analysing: 'Analyse en cours…',
    },
    summary: {
      heading: 'Résumé de la partie',
      accuracy: { w: 'Précision blancs', b: 'Précision noirs' } as Record<Side, string>,
      bestMove: 'Meilleur coup de la partie : ',
      side: { w: 'blancs', b: 'noirs' } as Record<Side, string>,
    },
    opening: {
      heading: 'Ouverture',
      inTheory: 'Toujours dans la théorie.',
      leftTheory: (moveNumber: string) => `Sortie de la théorie au coup ${moveNumber}`,
    },
    lichess: {
      heading: 'Importer une partie depuis Lichess',
      username: 'Pseudo Lichess',
      placeholder: 'Votre pseudo Lichess',
      searching: 'Recherche…',
      search: 'Chercher',
      noGames: 'Aucune partie récente à importer.',
      privacy: 'Votre pseudo est envoyé à Lichess pour lire vos parties publiques, rien d’autre.',
      results: { draw: 'Nulle', win: 'Victoire', loss: 'Défaite' },
      errors: {
        invalid: 'Ce pseudo n’est pas un pseudo Lichess valide.',
        unknown: 'Aucun joueur de ce nom sur Lichess.',
        'rate-limited': 'Lichess limite les demandes : réessayez dans une minute.',
        unreachable: 'Lichess ne répond pas. Réessayez plus tard.',
      } as Record<LichessError, string>,
    },
  },
  en: {
    title: 'Coach',
    subtitle: 'Play an opponent at your level: the coach comments on every move you make.',
    engineFailed: 'AI unavailable',
    retry: 'Try again',
    analysing: 'Analyzing…',
    engineReady: 'Coach ready',
    loadingEngine: 'Loading the AI…',
    inReview: 'You are reviewing the game: leave the review to play.',
    gameOver: 'The game is over.',
    modeLabel: 'Coach mode',
    modes: { game: 'Play with the coach', analysis: 'Free analysis' },
    fenLabel: 'Starting position (FEN)',
    load: 'Load',
    invalidFen: 'Invalid FEN.',
    says: {
      heading: 'The coach',
      welcome:
        'I comment on every move you make, and stop you when you make a mistake. Choose your opponent, then play.',
      firstMove: 'Play your first move, and I will tell you what I think of it.',
      looking: 'I am looking at this move…',
      cannotJudge: 'I could not judge this move.',
      freeAnalysis: 'No opponent here: you move both sides, and I comment on every move.',
      review: 'Step through the game: I comment on every move.',
      reason: reasonEn,
      unexplained: {
        best: 'This is the best move in the position.',
        excellent: 'Hard to do better.',
        veryGood: 'Very close to the best move.',
        good: 'A solid move.',
        inaccuracy: 'There was something slightly better.',
        mistake: 'This move clearly weakens the position.',
        blunder: 'This move badly damages the position.',
      },
      reply: 'The reply to fear: ',
      best: 'The best move was ',
      bestInWords: (move: BetterMove, piece: string) =>
        isCastling(move)
          ? ` (castling ${move.san.startsWith('O-O-O') ? 'queenside' : 'kingside'}).`
          : ` (${piece} from\u00a0${move.from} to\u00a0${move.to}).`,
      takeBack: 'Take my move back',
      showBest: 'Show the best move',
      playOn: 'Play on anyway',
    },
    setup: {
      color: 'Your color',
      colors: { w: 'White', b: 'Black' },
      level: 'Your opponent',
      start: 'Start the game',
      facing: (level: string, elo: number) => `Opponent: ${level} (~${elo} Elo)`,
    },
    state: 'Game status',
    turn: {
      yours: 'Your move.',
      start: 'Your opponent is waiting for you to start.',
      opponent: 'Your opponent is thinking…',
      grading: 'Your opponent is waiting for the coach.',
      decide: 'Your opponent is waiting for your decision.',
    },
    movesPlayed: 'Moves played',
    hideArrow: 'Hide the arrow',
    showArrow: 'Show the arrow',
    replay: 'Replay',
    toStart: 'Start',
    previous: 'Previous move',
    next: 'Next move',
    toEnd: 'End',
    leave: 'Leave',
    ply: (ply: number, last: number) => `Move ${ply} / ${last}`,
    replayBefore: 'Replay before this move',
    takeUp: { before: 'Take up the position before ', after: ' against the AI, and find better.' },
    hints: 'Hints',
    hintsIntro: 'Stuck? Reveal one hint at a time, without giving the whole move away.',
    askHint: 'Ask for a hint',
    fullHint: 'Full hint',
    nextHint: 'Next hint',
    undo: 'Undo',
    newGame: 'New game',
    flip: 'Flip the board',
    review: 'Review the game',
    hint: {
      pieces: {
        p: 'pawn',
        n: 'knight',
        b: 'bishop',
        r: 'rook',
        q: 'queen',
        k: 'king',
      },
      somePiece: 'piece',
      lookFor: (piece: string) => `Look for the best move for your ${piece}.`,
      moveFrom: (piece: string, square: string) => `Move your ${piece} from ${square}.`,
      best: 'The best move is',
      analysing: 'Analyzing…',
    },
    summary: {
      heading: 'Game summary',
      accuracy: { w: 'White’s accuracy', b: 'Black’s accuracy' },
      bestMove: 'Best move of the game: ',
      side: { w: 'White', b: 'Black' },
    },
    opening: {
      heading: 'Opening',
      inTheory: 'Still in theory.',
      leftTheory: (moveNumber: string) => `Left theory at move ${moveNumber}`,
    },
    lichess: {
      heading: 'Import a game from Lichess',
      username: 'Lichess username',
      placeholder: 'Your Lichess username',
      searching: 'Searching…',
      search: 'Search',
      noGames: 'No recent games to import.',
      privacy: 'Your username is sent to Lichess to read your public games, nothing else.',
      results: { draw: 'Draw', win: 'Win', loss: 'Loss' },
      errors: {
        invalid: 'That is not a valid Lichess username.',
        unknown: 'No player by that name on Lichess.',
        'rate-limited': 'Lichess is limiting requests: try again in a minute.',
        unreachable: 'Lichess is not responding. Try again later.',
      },
    },
  },
})
