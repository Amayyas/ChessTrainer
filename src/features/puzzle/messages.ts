import { ENDGAMES, type EndgameGoal } from '@/features/puzzle/endgames'
import type { Difficulty } from '@/features/puzzle/types'
import type { EndgameEnding } from '@/features/puzzle/useEndgameSession'
import { defineMessages } from '@/i18n/locale'
import type { GameOverReason } from '@/utils/chess'

type Side = 'w' | 'b'
type DrawReason = Exclude<GameOverReason, 'checkmate'>

/** Zero is singular in French and plural in English: "0 puzzle", "0 puzzles". */
const puzzles = (count: number) => `${count} puzzle${count > 1 ? 's' : ''}`
const inEnglish = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

/** Puzzle mode's words: the five tabs, the board's side panel, hints and verdicts. */
export const PUZZLE_MESSAGES = defineMessages({
  fr: {
    title: 'Puzzles',
    tabs: {
      label: 'Mode de jeu',
      daily: 'Série du jour',
      practice: 'Entraînement libre',
      rush: 'Rush',
      endgames: 'Finales',
      mistakes: 'Mes erreurs',
    },
    toPlay: (side: Side) =>
      side === 'w' ? 'Les blancs jouent et gagnent.' : 'Les noirs jouent et gagnent.',
    time: 'Temps',
    errors: 'Erreurs',
    points: 'Points',
    solvedTag: 'Résolu !',
    solvedIdle: 'Ce puzzle est résolu.',
    goodMove: 'Bon coup.',
    wrongMove: 'Ce n’est pas le coup attendu.',
    hintsHeading: 'Indices',
    hintCost: (cost: number) => `Bloqué ? Chaque indice coûte ${cost} points.`,
    askHint: 'Demander un indice',
    allHints: 'Tous les indices révélés',
    nextHint: (cost: number) => `Indice suivant (−${cost} pts)`,
    hints: {
      piece: (piece: string) => `Cherchez un coup de votre ${piece}.`,
      from: (square: string) => `La pièce à jouer est en ${square}.`,
      moveLead: 'Le coup à jouer est',
      move: (from: string, to: string) => `Jouez ${from}–${to}.`,
      pieces: { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' },
      somePiece: 'pièce',
    },
    seconds: (seconds: number) => `${seconds} s`,
    minutes: (minutes: number, seconds: string) => `${minutes} min ${seconds}`,
    nextPuzzle: 'Puzzle suivant',
    streak: (days: number) => `Série : ${days} jour${days > 1 ? 's' : ''}`,
    dailyOver: 'Série du jour terminée.',
    dailySummary: 'Bilan de la série',
    solved: 'Résolus',
    bestStreak: 'Meilleure série',
    puzzleNumber: (index: number) => `Puzzle ${index}`,
    scoreLine: (points: number, time: string, errors: number) =>
      `${points} pts · ${time} · ${errors} erreur${errors > 1 ? 's' : ''}`,
    replaySeries: 'Rejouer la série',
    dailySubtitle: (index: number, count: number) =>
      `Puzzle ${index} sur ${count} — trouvez le meilleur coup.`,
    seeSummary: 'Voir le bilan',
    difficulty: 'Difficulté',
    practiceSubtitle: (solved: number, points: number) =>
      `Entraînement libre — ${solved} résolu${solved > 1 ? 's' : ''}, ${points} pts.`,
    practiceExhausted: (band: string) =>
      `Vous avez résolu tous les puzzles ${band.toLowerCase()} de cette session. Changez de difficulté pour continuer.`,
    difficulties: {
      debutant: 'Débutant',
      intermediaire: 'Intermédiaire',
      avance: 'Avancé',
      expert: 'Expert',
    } satisfies Record<Difficulty, string>,
    themes: {
      fourchette: 'Fourchette',
      clouage: 'Clouage',
      enfilade: 'Enfilade',
      'attaque-decouverte': 'Attaque à la découverte',
      'echec-double': 'Échec double',
      sacrifice: 'Sacrifice',
      deviation: 'Déviation',
      attraction: 'Attraction',
      'piece-en-prise': 'Pièce en prise',
      'gain-materiel': 'Gain de matériel',
    } as Record<string, string>,
    mateIn: (moves: string) => `Mat en ${moves}`,
    rush: {
      rules: (minutes: number, strikes: number) =>
        `${minutes} minutes pour résoudre le plus de puzzles possible, chacun un peu plus difficile que le précédent. Un mauvais coup coûte une erreur et passe au puzzle suivant ; à ${strikes} erreurs, le Rush s’arrête.`,
      ranking: 'Vos meilleurs Rush',
      noRun: 'Aucun Rush pour l’instant : le premier fixera votre record.',
      puzzles,
      readySubtitle: 'Puzzle Rush — contre la montre.',
      start: 'Lancer le Rush',
      overSubtitle: 'Puzzle Rush terminé.',
      summary: 'Bilan du Rush',
      outOfStrikes: (strikes: number) => `${strikes} erreurs : le Rush s’arrête.`,
      timeUp: 'Temps écoulé.',
      record: 'Record',
      newRecord: 'Nouveau record !',
      again: 'Relancer un Rush',
      runSubtitle: (solved: number) =>
        `Puzzle Rush — ${puzzles(solved)} résolu${solved > 1 ? 's' : ''}.`,
      nextIdle: 'Puzzle suivant…',
      yourRecord: (best: number) => `Votre record : ${puzzles(best)}.`,
    },
    endgames: {
      listSubtitle: (count: number, total: number) =>
        `Finales à connaître — ${count} sur ${total} maîtrisée${count > 1 ? 's' : ''}.`,
      mastered: 'Maîtrisée',
      toWork: 'À travailler',
      loadingEngine: 'Chargement de l’IA…',
      thinking: 'L’IA réfléchit…',
      notYourTurn: 'Ce n’est pas à vous de jouer.',
      over: 'La finale est terminée.',
      goalHeading: 'Objectif',
      goal: (side: Side, goal: string, holdMoves: number | null) =>
        `Vous jouez ${side === 'w' ? 'les blancs' : 'les noirs'}. ${goal}${holdMoves === null ? '' : ` pendant ${holdMoves} coups`}, contre l’IA à pleine force.`,
      held: (held: number, total: number) => `Coups tenus : ${held} / ${total}`,
      principle: 'Le principe',
      masteredTag: 'Finale maîtrisée',
      notYet: 'Pas encore',
      restart: 'Recommencer',
      replay: 'Rejouer cette finale',
      all: 'Toutes les finales',
      goals: {
        mate: 'Matez',
        promote: 'Promouvez',
        hold: 'Tenez la nulle',
      } satisfies Record<EndgameGoal, string>,
      draws: {
        stalemate: 'pat',
        threefold: 'triple répétition',
        'fifty-move': 'règle des cinquante coups',
        insufficient: 'matériel insuffisant',
        draw: 'nulle',
      } satisfies Record<DrawReason, string>,
      endings: {
        'defence-broke': () => 'La défense a cédé : la position est perdue.',
        promoted: () => 'Pion promu, et la partie reste gagnée.',
        'promotion-lost': () => 'La promotion ne gagne pas : la nouvelle pièce est perdue.',
        'no-longer-winning': () => 'La position n’est plus gagnante.',
        mated: () => 'Échec et mat !',
        'got-mated': () => 'Échec et mat : la finale est perdue.',
        'draw-held': (why: string) => `Partie nulle (${why}) : la défense a tenu.`,
        'draw-thrown': (why: string) => `Partie nulle (${why}) : la victoire s’est envolée.`,
        'moves-held': (moves: number) => `${moves} coups tenus : la défense est solide.`,
      } satisfies Record<EndgameEnding, (detail: never) => string>,
      text: Object.fromEntries(
        ENDGAMES.map(({ id, title, principle }) => [id, { title, principle }]),
      ) as Record<string, { title: string; principle: string }>,
    },
    mistakes: {
      answered: 'Réponse jouée.',
      heading: 'Votre erreur',
      playedBefore: (number: string) => `Dans cette position, vous aviez joué ${number}`,
      playedAfter: '. Trouvez mieux.',
      checking: 'L’IA examine votre coup…',
      verdicts: {
        right: { label: 'Bien trouvé', text: 'Ce coup tient la position. À revoir plus tard.' },
        wrong: { label: 'Pas encore', text: 'Ce coup perd encore trop. À revoir demain.' },
        unchecked: {
          label: 'Non vérifié',
          text: 'L’IA n’a pas pu juger ce coup. Cette erreur reste à revoir.',
        },
      },
      engineMove: (number: string) => `Le coup de l’IA : ${number}`,
      arrowed: ', fléché sur le plateau.',
      next: 'Erreur suivante',
      none: 'Mes erreurs — aucune pour l’instant.',
      count: (due: number, total: number) =>
        `Mes erreurs — ${due} à revoir aujourd’hui, ${total} en tout.`,
      empty:
        'Les erreurs et les gaffes que le Coach relève dans vos parties analysées arrivent ici, pour être rejouées jusqu’à ce que le bon coup vienne tout seul.',
      nothingToday: (day: string) =>
        `Rien à revoir aujourd’hui. Prochaine erreur à revoir le ${day}.`,
    },
  },
  en: {
    title: 'Puzzles',
    tabs: {
      label: 'Game mode',
      daily: 'Daily series',
      practice: 'Free practice',
      rush: 'Rush',
      endgames: 'Endgames',
      mistakes: 'My mistakes',
    },
    toPlay: (side: Side) => (side === 'w' ? 'White to play and win.' : 'Black to play and win.'),
    time: 'Time',
    errors: 'Errors',
    points: 'Points',
    solvedTag: 'Solved!',
    solvedIdle: 'This puzzle is solved.',
    goodMove: 'Good move.',
    wrongMove: 'That is not the expected move.',
    hintsHeading: 'Hints',
    hintCost: (cost: number) => `Stuck? Each hint costs ${cost} points.`,
    askHint: 'Ask for a hint',
    allHints: 'All hints revealed',
    nextHint: (cost: number) => `Next hint (−${cost} pts)`,
    hints: {
      piece: (piece: string) => `Look for a move with your ${piece}.`,
      from: (square: string) => `The piece to move is on ${square}.`,
      moveLead: 'The move to play is',
      move: (from: string, to: string) => `Play ${from}–${to}.`,
      pieces: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' },
      somePiece: 'piece',
    },
    seconds: (seconds: number) => `${seconds} s`,
    minutes: (minutes: number, seconds: string) => `${minutes} min ${seconds}`,
    nextPuzzle: 'Next puzzle',
    streak: (days: number) => `Streak: ${inEnglish(days, 'day')}`,
    dailyOver: 'Daily series complete.',
    dailySummary: 'Series summary',
    solved: 'Solved',
    bestStreak: 'Best streak',
    puzzleNumber: (index: number) => `Puzzle ${index}`,
    scoreLine: (points: number, time: string, errors: number) =>
      `${points} pts · ${time} · ${inEnglish(errors, 'error')}`,
    replaySeries: 'Play the series again',
    dailySubtitle: (index: number, count: number) =>
      `Puzzle ${index} of ${count} — find the best move.`,
    seeSummary: 'See the summary',
    difficulty: 'Difficulty',
    practiceSubtitle: (solved: number, points: number) =>
      `Free practice — ${solved} solved, ${points} pts.`,
    practiceExhausted: (band: string) =>
      `You have solved every ${band.toLowerCase()} puzzle in this session. Change the difficulty to go on.`,
    difficulties: {
      debutant: 'Beginner',
      intermediaire: 'Intermediate',
      avance: 'Advanced',
      expert: 'Expert',
    },
    themes: {
      fourchette: 'Fork',
      clouage: 'Pin',
      enfilade: 'Skewer',
      'attaque-decouverte': 'Discovered attack',
      'echec-double': 'Double check',
      sacrifice: 'Sacrifice',
      deviation: 'Deflection',
      attraction: 'Attraction',
      'piece-en-prise': 'Hanging piece',
      'gain-materiel': 'Material gain',
    },
    mateIn: (moves: string) => `Mate in ${moves}`,
    rush: {
      rules: (minutes: number, strikes: number) =>
        `${minutes} minutes to solve as many puzzles as you can, each a little harder than the last. A wrong move costs a strike and moves on to the next puzzle; at ${strikes} strikes, the Rush stops.`,
      ranking: 'Your best Rushes',
      noRun: 'No Rush yet: the first one will set your record.',
      puzzles: (count: number) => inEnglish(count, 'puzzle'),
      readySubtitle: 'Puzzle Rush — against the clock.',
      start: 'Start the Rush',
      overSubtitle: 'Puzzle Rush over.',
      summary: 'Rush summary',
      outOfStrikes: (strikes: number) => `${strikes} strikes: the Rush stops.`,
      timeUp: 'Time is up.',
      record: 'Record',
      newRecord: 'New record!',
      again: 'Run another Rush',
      runSubtitle: (solved: number) => `Puzzle Rush — ${inEnglish(solved, 'puzzle')} solved.`,
      nextIdle: 'Next puzzle…',
      yourRecord: (best: number) => `Your record: ${inEnglish(best, 'puzzle')}.`,
    },
    endgames: {
      listSubtitle: (count: number, total: number) =>
        `Endgames to know — ${count} of ${total} mastered.`,
      mastered: 'Mastered',
      toWork: 'To work on',
      loadingEngine: 'Loading the AI…',
      thinking: 'The AI is thinking…',
      notYourTurn: 'It is not your move.',
      over: 'The endgame is over.',
      goalHeading: 'Goal',
      goal: (side: Side, goal: string, holdMoves: number | null) =>
        `You play ${side === 'w' ? 'White' : 'Black'}. ${goal}${holdMoves === null ? '' : ` for ${holdMoves} moves`}, against the AI at full strength.`,
      held: (held: number, total: number) => `Moves held: ${held} / ${total}`,
      principle: 'The idea',
      masteredTag: 'Endgame mastered',
      notYet: 'Not yet',
      restart: 'Start over',
      replay: 'Play this endgame again',
      all: 'All endgames',
      goals: { mate: 'Mate', promote: 'Promote', hold: 'Hold the draw' },
      draws: {
        stalemate: 'stalemate',
        threefold: 'threefold repetition',
        'fifty-move': 'fifty-move rule',
        insufficient: 'insufficient material',
        draw: 'draw',
      },
      endings: {
        'defence-broke': () => 'The defense gave way: the position is lost.',
        promoted: () => 'Pawn promoted, and the game is still won.',
        'promotion-lost': () => 'The promotion does not win: the new piece is lost.',
        'no-longer-winning': () => 'The position is no longer winning.',
        mated: () => 'Checkmate!',
        'got-mated': () => 'Checkmate: the endgame is lost.',
        'draw-held': (why: string) => `A draw (${why}): the defense held.`,
        'draw-thrown': (why: string) => `A draw (${why}): the win slipped away.`,
        'moves-held': (moves: number) => `${moves} moves held: the defense is solid.`,
      },
      text: {
        'mat-dame': {
          title: 'Mate with the queen',
          principle:
            'Drive the king to an edge with the queen, a knight’s jump away from it, without ever stalemating it. Then bring your king over, and mate.',
        },
        'mat-escalier': {
          title: 'The ladder mate',
          principle:
            'The two rooks advance one after the other, each cutting the king off from a rank, up to the edge. Your king does not need to take part.',
        },
        'mat-tour': {
          title: 'Mate with the rook',
          principle:
            'The rook shuts the king in a box; your king comes to face it, and the rook shrinks the box or gives check. Keep the rook far from the enemy king.',
        },
        'pion-roi-devant': {
          title: 'King and pawn: the king in front',
          principle:
            'Your king on the sixth rank, in front of its pawn, wins whoever is to move. Win the squares in front of the pawn with the king, then push it to promotion.',
        },
        opposition: {
          title: 'King and pawn: defending with the opposition',
          principle:
            'Stay in front of the pawn and take the opposition: to each step of the enemy king, answer with the one that sets you face to face again. Let it get past you, and the pawn goes through.',
        },
        lucena: {
          title: 'The Lucena position',
          principle:
            'First cut the enemy king off with the rook, then “build the bridge”: the rook on the fourth rank will shelter your king from checks when it steps out in front of its pawn.',
        },
        philidor: {
          title: 'The Philidor defense',
          principle:
            'Keep your rook on your third rank to bar the king’s way. As soon as the pawn steps onto it, go behind it and check from behind, without end.',
        },
      },
    },
    mistakes: {
      answered: 'Answer played.',
      heading: 'Your mistake',
      playedBefore: (number: string) => `In this position, you played ${number}`,
      playedAfter: '. Find better.',
      checking: 'The AI is checking your move…',
      verdicts: {
        right: { label: 'Well found', text: 'This move holds the position. Up again later.' },
        wrong: { label: 'Not yet', text: 'This move still loses too much. Up again tomorrow.' },
        unchecked: {
          label: 'Not checked',
          text: 'The AI could not judge this move. This mistake stays up for review.',
        },
      },
      engineMove: (number: string) => `The AI’s move: ${number}`,
      arrowed: ', arrowed on the board.',
      next: 'Next mistake',
      none: 'My mistakes — none yet.',
      count: (due: number, total: number) =>
        `My mistakes — ${due} to review today, ${total} in all.`,
      empty:
        'The mistakes and blunders the Coach finds in your reviewed games arrive here, to be played again until the right move comes by itself.',
      nothingToday: (day: string) => `Nothing to review today. Next mistake up on ${day}.`,
    },
  },
})
