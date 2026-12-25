import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export interface PageHeaderProps {
  title: string
  subtitle?: string
  /** Optional actions rendered on the right (buttons, filters). */
  actions?: ReactNode
  className?: string
  /** The page's figurine, standing beside the title as the player's does. */
  glyph?: string
}

/**
 * The heading every page opens with: the page's figurine, the title, a
 * standfirst under it, and a rule that closes the head of the page the way a column's head is ruled off.
 *
 * The actions slot keeps a minimum height, the height of the tallest status
 * the pages set there: a spinner beside a line of text. A status changes form
 * as it goes — loading, then a tag, sometimes an alert — and on a narrow
 * screen, where the slot sits under the title, a slot sized by its content
 * moved everything below it each time, the board included.
 */
export default function PageHeader({
  title,
  subtitle,
  actions,
  className,
  glyph,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'mb-8 flex flex-col gap-4 border-b border-ink pb-6',
        'sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-5">
        {glyph && (
          <span
            aria-hidden="true"
            className="flex size-[4.5rem] shrink-0 items-center justify-center pt-2 font-figurine text-[3.5rem] leading-none sm:size-24 sm:text-[5rem]"
          >
            {glyph}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-title font-medium text-ink sm:text-headline">{title}</h1>
          {subtitle && (
            <p className="mt-1 max-w-2xl text-caption italic text-ink-soft sm:mt-1.5 sm:text-body">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex min-h-5 shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
