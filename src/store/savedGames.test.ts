import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handOverSavedGames, ownGame, useSavedBattle, useSavedCoachGame } from '@/store/savedGames'
import { useProgressionStore } from '@/store/useProgressionStore'

const BATTLE_KEY = 'chesstrainer.battle.game'
const COACH_KEY = 'chesstrainer.coach.game'
const coachGame = { levelId: 2, color: 'b', pgn: '1. d4 *' } as const
const battle = {
  config: { levelId: 4, colorChoice: 'black', timeControlId: 'rapid' },
  pgn: '1. e4 *',
  whiteMs: 412_300,
  blackMs: 598_000,
} as const

const stored = (key: string) => JSON.parse(localStorage.getItem(key)!) as unknown

beforeEach(() => {
  useProgressionStore.setState({ ownerId: null })
  useSavedBattle.keep(null)
  useSavedCoachGame.keep(null)
})

it('keeps each mode’s game under a versioned key of its own', () => {
  useSavedBattle.keep(battle)
  useSavedCoachGame.keep(coachGame)
  expect(stored(BATTLE_KEY)).toEqual({ state: { game: battle, ownerId: null }, version: 1 })
  expect(stored(COACH_KEY)).toEqual({ state: { game: coachGame, ownerId: null }, version: 1 })
})

it('finds the game again when the page loads', async () => {
  localStorage.setItem(BATTLE_KEY, JSON.stringify({ state: { game: battle }, version: 1 }))
  await useSavedBattle.persist.rehydrate()
  expect(useSavedBattle.getState().game).toEqual(battle)
})

it('lets the game go on when the device has no room left to keep it', () => {
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  try {
    expect(() => useSavedBattle.keep(battle)).not.toThrow()
    expect(full).toHaveBeenCalled()
  } finally {
    full.mockRestore()
  }
})

it('follows what another tab does with the game', () => {
  useSavedBattle.keep(battle)
  localStorage.setItem(BATTLE_KEY, JSON.stringify({ state: { game: null }, version: 1 }))
  // Another key's change is none of its business.
  window.dispatchEvent(new StorageEvent('storage', { key: COACH_KEY }))
  expect(useSavedBattle.getState().game).toEqual(battle)
  window.dispatchEvent(new StorageEvent('storage', { key: BATTLE_KEY }))
  expect(useSavedBattle.getState().game).toBeNull()
})

describe('when the browser passes to another owner', () => {
  const offered = () => ownGame(useSavedBattle.getState())
  /** What the sync does: the games first, then the progression. */
  const settle = (ownerId: string | null) => {
    handOverSavedGames(useProgressionStore.getState().ownerId, ownerId)
    useProgressionStore.setState({ ownerId })
  }

  it('hands a guest’s game to the account they sign in to, and drops it with that account', () => {
    useSavedBattle.keep(battle)
    settle('player-1')
    expect(offered()).toEqual(battle)
    settle('player-1')
    expect(offered()).toEqual(battle)
    settle(null)
    expect(offered()).toBeNull()
  })

  it('does not offer a game another tab still writes for the last player', () => {
    useProgressionStore.setState({ ownerId: 'player-1' })
    useSavedBattle.keep(battle)
    useProgressionStore.setState({ ownerId: null })
    expect(offered()).toBeNull()
  })

  it('leaves the next player’s game alone when a tab hears of the change late', () => {
    useSavedBattle.setState({ game: battle, ownerId: 'player-2' })
    handOverSavedGames('player-1', 'player-2')
    expect(useSavedBattle.getState().game).toEqual(battle)
  })
})
