import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { PAGE_WIDTH } from '@/components/Layout/pageWidth'
import { Button } from '@/components/UI'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'
import { cn } from '@/utils/cn'

/** A renewal can report no session for an instant, which is nothing to announce. */
const SETTLE_MS = 1_000

/**
 * Says that the session ended without the player asking, while the page still
 * holds their progress. Nothing is sent from then on, and the next load empties
 * the device: signing in again before that is what saves it.
 */
export default function SessionNotice() {
  const t = useMessages(LAYOUT_MESSAGES)
  const paths = usePaths()
  const { pathname } = useLocation()
  const isSignedOut = useAuthStore(
    (state) => state.isReady && !state.isUnreachable && state.session === null,
  )
  // A player who signs out takes their progress with them: some left without a
  // session means that nobody did.
  const hasOwner = useProgressionStore((state) => state.ownerId !== null)
  const hasEnded = isSignedOut && hasOwner

  const [isSettled, setIsSettled] = useState(false)
  useEffect(() => {
    if (!hasEnded) return
    const timer = setTimeout(() => setIsSettled(true), SETTLE_MS)
    return () => {
      clearTimeout(timer)
      setIsSettled(false)
    }
  }, [hasEnded])

  if (!hasEnded || !isSettled || pathname === paths.login) return null

  return (
    <div className="border-t border-ink bg-paper">
      <p
        className={cn(PAGE_WIDTH, 'flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-caption')}
      >
        <span>{t.sessionEnded}</span>
        <Button asChild variant="quiet" size="sm">
          <Link to={paths.login} state={{ from: pathname }}>
            {t.signIn}
          </Link>
        </Button>
      </p>
    </div>
  )
}
