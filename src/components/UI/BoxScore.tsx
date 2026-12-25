import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export interface BoxScoreFigure {
  label: string
  value: ReactNode
  /** Needs attention now — the last seconds on a clock — and is set in the rubric. */
  urgent?: boolean
}

interface BoxScoreProps {
  figures: readonly BoxScoreFigure[]
  /** Figures to a row from 640 px: as many as there are figures, up to four, unless given. */
  columns?: 2 | 3 | 4
  /** Figures to a row on a phone. */
  phoneColumns?: 2 | 3
  /** `title` for a page's own figures, `heading` for a panel's. */
  size?: 'heading' | 'title'
  className?: string
}

const GRID = {
  phone: { 2: 'max-sm:grid-cols-2', 3: 'max-sm:grid-cols-3' },
  wide: { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' },
} as const

/**
 * A box score, as a paper's results page sets one: each figure under its
 * name and an ink rule of its own, as the profile sets each mode's. The site's
 * figures — the dashboard's, a round's in the Piece Hunt, a puzzle's, the coach's summary —
 * all come from here, so they cannot drift apart again: five hand-written
 * copies had each picked their own size, padding and way of drawing the rules.
 */
export default function BoxScore({
  figures,
  columns = Math.min(Math.max(figures.length, 2), 4) as 2 | 3 | 4,
  phoneColumns = 2,
  size = 'heading',
  className,
}: BoxScoreProps) {
  return (
    <dl
      className={cn(
        'grid gap-x-5 gap-y-5 sm:gap-x-7',
        GRID.phone[phoneColumns],
        GRID.wide[columns],
        className,
      )}
    >
      {figures.map((figure) => (
        <div key={figure.label} className="border-t border-ink pt-3">
          <dt className="text-caption text-ink-soft">{figure.label}</dt>
          <dd
            className={cn(
              'font-semibold tabular-nums lining-nums',
              size === 'title' ? 'text-title' : 'text-heading',
              figure.urgent && 'text-rubric',
            )}
          >
            {figure.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
