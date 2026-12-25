import { useContext } from 'react'
import { createPortal } from 'react-dom'
import PageHeader, { type PageHeaderProps } from '@/components/UI/PageHeader'
import { PuzzleHeaderSlot } from '@/features/puzzle/headerSlot'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import { useMessages } from '@/i18n/locale'

/**
 * The page's header, as the open view words it. The title stands above the
 * tabs, as on every page, but its line and its status belong to the view, which
 * is inside its panel below them: so the view writes the header, and the page
 * places it.
 */
export default function PuzzleHeader({
  subtitle,
  actions,
}: Pick<PageHeaderProps, 'subtitle' | 'actions'>) {
  const slot = useContext(PuzzleHeaderSlot)
  const title = useMessages(PUZZLE_MESSAGES).title
  if (slot === null) return null
  const header = (
    <PageHeader
      glyph="♝"
      title={title}
      subtitle={subtitle}
      // Kept even empty: on a phone the status is a line of its own, and the
      // tabs would move under the finger from one view to the next.
      actions={actions ?? <span />}
      className="mb-3"
    />
  )
  return slot ? createPortal(header, slot) : header
}
