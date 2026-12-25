import { createContext } from 'react'

/**
 * Where a view's header goes: a place above the tabs for the open one, null
 * for the others, and undefined for a view rendered outside the page.
 */
export const PuzzleHeaderSlot = createContext<HTMLElement | null | undefined>(undefined)
