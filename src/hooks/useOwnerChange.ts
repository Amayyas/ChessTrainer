import { useEffect, useRef } from 'react'
import { useProgressionStore } from '@/store/useProgressionStore'

/**
 * Runs `onChange` when another person takes over the browser: a session found
 * expired, or an account changed in another tab. A guest signing in is the same
 * person, and changes nothing.
 */
export function useOwnerChange(onChange: () => void): void {
  const ownerId = useProgressionStore((state) => state.ownerId)
  const seen = useRef(ownerId)
  useEffect(() => {
    const left = seen.current
    seen.current = ownerId
    if (left !== null && left !== ownerId) onChange()
  })
}
