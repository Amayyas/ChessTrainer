import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { ENGINE_LEVELS } from '@/engine/levels'
import type { SavedBattle, SavedCoachGame } from '@/store/savedGames'
import { readSavedBattle, readSavedCoachGame } from '@/utils/readSavedGame'

function pgnOf(moves: string[], fen?: string): string {
  const chess = new Chess(fen)
  for (const move of moves) chess.move(move)
  return chess.pgn()
}

const MIDGAME = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'

const battle: SavedBattle = {
  config: { levelId: 4, colorChoice: 'black', timeControlId: 'rapid', blindfold: true },
  pgn: pgnOf(['e4', 'e5']),
  whiteMs: 412_300,
  blackMs: 598_000,
}
const coach: SavedCoachGame = { levelId: 2, color: 'b', pgn: pgnOf(['d4']) }

describe('reading a saved game', () => {
  it('reads both back as they were kept', () => {
    expect(readSavedBattle(battle)).toEqual(battle)
    expect(readSavedCoachGame(coach)).toEqual(coach)
  })

  it('reads back a game that started from a position', () => {
    const practice = {
      ...battle,
      config: { ...battle.config, startFen: MIDGAME },
      pgn: pgnOf(['g6'], MIDGAME),
    }
    expect(readSavedBattle(practice)).toEqual(practice)
  })

  it.each([
    ['no game', null],
    [
      'a level the ladder lacks',
      { ...battle, config: { ...battle.config, levelId: ENGINE_LEVELS.length + 1 } },
    ],
    ['a colour not drawn yet', { ...battle, config: { ...battle.config, colorChoice: 'random' } }],
    ['an unknown time control', { ...battle, config: { ...battle.config, timeControlId: 'x' } }],
    [
      'a start it did not start from',
      { ...battle, config: { ...battle.config, startFen: MIDGAME } },
    ],
    ['a time that is not one', { ...battle, whiteMs: '60000' }],
    ['a negative time', { ...battle, blackMs: -1 }],
    ['moves that cannot be read', { ...battle, pgn: '1. e4 e4' }],
    ['no move', { ...battle, pgn: '' }],
    ['a game already over', { ...battle, pgn: pgnOf(['f3', 'e5', 'g4', 'Qh4#']) }],
  ])('drops a battle with %s', (_name, game) => {
    expect(readSavedBattle(game)).toBeNull()
  })

  it.each([
    ['an unknown level', { ...coach, levelId: '2' }],
    ['an unknown side', { ...coach, color: 'white' }],
    ['a game already over', { ...coach, pgn: pgnOf(['f3', 'e5', 'g4', 'Qh4#']) }],
  ])('drops a coach game with %s', (_name, game) => {
    expect(readSavedCoachGame(game)).toBeNull()
  })
})
