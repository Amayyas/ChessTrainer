import Spinner from '@/components/UI/Spinner'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { useMessages } from '@/i18n/locale'

/**
 * Shown while a lazily loaded route chunk is fetched. It reserves a tall,
 * centred area so swapping it for the page causes no jarring layout shift.
 *
 * `data-route-fallback` is what the layout keys on to keep the footer out of
 * sight meanwhile; see AppLayout.
 */
export default function RouteFallback() {
  const t = useMessages(LAYOUT_MESSAGES)
  return (
    <div data-route-fallback="" className="flex min-h-[60vh] items-center justify-center">
      <Spinner size="lg" className="text-ink" label={t.loadingPage} />
    </div>
  )
}
