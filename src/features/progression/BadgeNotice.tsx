import { Link } from 'react-router-dom'
import { PAGE_WIDTH } from '@/components/Layout/pageWidth'
import { Button } from '@/components/UI'
import { BADGES_HASH, badgeById } from '@/features/progression/badges'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { useProgressionStore } from '@/store/useProgressionStore'
import { cn } from '@/utils/cn'

/**
 * Says which badges have just been earned, until the player has seen it. At the
 * foot of the screen, in every mode: above the page it would push the board
 * down in the middle of a move.
 */
export default function BadgeNotice() {
  const { notice: t, badges: text } = useMessages(PROGRESSION_MESSAGES)
  const paths = usePaths()
  const pending = useProgressionStore((state) => state.pendingBadges)
  const acknowledge = useProgressionStore((state) => state.acknowledgeBadges)

  const labels = pending.flatMap((id) => {
    const badge = badgeById(id)
    return badge ? [text[badge.id].label] : []
  })
  if (labels.length === 0) return null

  return (
    <div className="border-t border-ink bg-paper">
      <p
        className={cn(PAGE_WIDTH, 'flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-caption')}
      >
        <span>
          <span aria-hidden="true" className="font-figurine">
            ★
          </span>{' '}
          {t.earned(labels)}
        </span>
        {/* Kept together, so neither wraps to a line of its own. */}
        <span className="flex gap-x-4">
          <Button asChild variant="quiet" size="sm">
            <Link to={`${paths.profile}${BADGES_HASH}`} onClick={acknowledge}>
              {t.see}
            </Link>
          </Button>
          <Button variant="quiet" size="sm" onClick={acknowledge}>
            {t.close}
          </Button>
        </span>
      </p>
    </div>
  )
}
