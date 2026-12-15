import { useState } from 'react'
import { Button } from '@/components/UI'
import type { DiagramRequest } from '@/features/share/renderDiagram'
import { SHARE_MESSAGES } from '@/features/share/messages'
import { useLocale, useMessages } from '@/i18n/locale'

type State = 'idle' | 'working' | 'shared' | 'downloaded' | 'failed'

/**
 * Turns the position on the board into a printed diagram, an image to post or
 * send. The drawing code is fetched on the first press, so a page that never
 * shares never loads it.
 */
export default function ShareDiagram({ request }: { request: DiagramRequest }) {
  const locale = useLocale()
  const t = useMessages(SHARE_MESSAGES)
  const [state, setState] = useState<State>('idle')

  const share = async () => {
    setState('working')
    try {
      const [{ renderDiagram }, { shareImage }] = await Promise.all([
        import('@/features/share/renderDiagram'),
        import('@/features/share/shareImage'),
      ])
      const image = await renderDiagram(request, locale)
      const outcome = await shareImage(image, t.fileName, t.shareText)
      setState(outcome === 'cancelled' ? 'idle' : outcome)
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="quiet" size="sm" disabled={state === 'working'} onClick={share}>
        {state === 'working' ? t.working : t.button}
      </Button>
      <p role="status" className="text-caption italic text-ink-soft">
        {state === 'idle' || state === 'working' ? '' : t.said[state]}
      </p>
    </div>
  )
}
