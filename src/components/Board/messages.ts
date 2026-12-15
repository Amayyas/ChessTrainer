import { defineMessages } from '@/i18n/locale'

/** The boards and their controls, said in each language. */
export const BOARD_MESSAGES = defineMessages({
  fr: {
    board: 'Échiquier',
    keyboard: 'Jouer au clavier',
    play: 'Jouer',
    notYourTurn: 'Ce n’est pas à vous de jouer.',
    noMoveExpected: 'Aucun coup n’est attendu pour l’instant.',
    noMoves: "Aucun coup joué pour l'instant.",
    plainSquares: 'Cases unies',
    promotion: 'Promotion : choisissez une pièce',
    promotionPieces: { q: 'Dame', r: 'Tour', b: 'Fou', n: 'Cavalier' },
    evaluation: (value: string) => `Évaluation ${value}`,
    noEvaluation: 'Évaluation indisponible',
    checkmate: 'échec et mat',
    blind: {
      heading: 'Partie à l’aveugle',
      lastMove: 'Dernier coup',
      noMove: (turn: 'w' | 'b') =>
        `Aucun coup joué. Trait aux ${turn === 'w' ? 'blancs' : 'noirs'}.`,
      howTo: 'Suivez la position de tête, et jouez en tapant votre coup ci-dessous.',
    },
  },
  en: {
    board: 'Chessboard',
    keyboard: 'Play by keyboard',
    play: 'Play',
    notYourTurn: 'It is not your move.',
    noMoveExpected: 'No move is expected right now.',
    noMoves: 'No moves played yet.',
    plainSquares: 'Plain squares',
    promotion: 'Promotion: choose a piece',
    promotionPieces: { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' },
    evaluation: (value: string) => `Evaluation ${value}`,
    noEvaluation: 'Evaluation unavailable',
    checkmate: 'checkmate',
    blind: {
      heading: 'Blindfold game',
      lastMove: 'Last move',
      noMove: (turn: 'w' | 'b') => `No moves played. ${turn === 'w' ? 'White' : 'Black'} to move.`,
      howTo: 'Follow the position in your head, and play by typing your move below.',
    },
  },
})
