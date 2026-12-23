import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { LevelId } from '@/engine/levels'
import type { BattleConfig } from '@/features/battle/useBattleGame'
import { useProgressionStore } from '@/store/useProgressionStore'
import type { Color } from '@/utils/chess'

interface Kept {
  game: unknown
  /** Whose game it is, as the progression says: an account, or null for a guest. */
  ownerId: string | null
}

/** A battle left before its end. */
export interface SavedBattle {
  /** The settings it was started with, a random colour resolved to the one drawn. */
  config: BattleConfig & { colorChoice: 'white' | 'black' }
  pgn: string
  whiteMs: number
  blackMs: number
}

/** A game against the coach's opponent, left before its end. */
export interface SavedCoachGame {
  levelId: LevelId
  color: Color
  pgn: string
}

/**
 * The browser's storage, minus its refusals: a full one throws on writing, and
 * a game that cannot be kept must still be played.
 */
const storage = createJSONStorage<Kept>(() => {
  const device = localStorage
  return {
    getItem: (name) => device.getItem(name),
    removeItem: (name) => device.removeItem(name),
    setItem: (name, value) => {
      try {
        device.setItem(name, value)
      } catch {
        // The game goes on, and is only lost with the page.
      }
    },
  }
})

/**
 * One unfinished game, kept on the device. What comes back from storage is
 * unchecked, hence `unknown`: it is read through `utils/readSavedGame`. That
 * takes chess.js, which this file, loaded with every page, must not.
 */
const savedGame = <T>(name: string) => {
  const store = create<Kept>()(
    persist((): Kept => ({ game: null, ownerId: null }), { name, version: 1, storage }),
  )
  // Another tab may finish, replace or drop the game: this one must not go on
  // offering it. The home page is prerendered, where there is no window.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === name) void store.persist.rehydrate()
    })
  }
  return Object.assign(store, {
    keep: (game: T | null) =>
      store.setState({ game, ownerId: useProgressionStore.getState().ownerId }),
  })
}

/**
 * The game kept, unless it is another person's: a tab left open past a sign-out
 * made in another one still writes the last player's game.
 */
export function ownGame({ game, ownerId }: Kept): unknown {
  return ownerId === useProgressionStore.getState().ownerId ? game : null
}

// A key each: with one for both, a tab playing a battle and another playing the
// coach would write over each other's game.
export const useSavedBattle = savedGame<SavedBattle>('chesstrainer.battle.game')
export const useSavedCoachGame = savedGame<SavedCoachGame>('chesstrainer.coach.game')

/**
 * Settles the games kept when the browser passes from one owner to another, as
 * `adoptOwner` does the progression: a guest's follow them into their account,
 * and an account's go with it. Another owner's are left alone, since this tab
 * may be the last to hear of the change.
 */
export function handOverSavedGames(from: string | null, to: string | null): void {
  if (from === to) return
  for (const store of [useSavedBattle, useSavedCoachGame]) {
    if (store.getState().ownerId !== from) continue
    if (from === null) store.setState({ ownerId: to })
    else store.keep(null)
  }
}
