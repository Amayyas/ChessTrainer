import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

/**
 * - `ink`: earned, done, or first;
 * - `dashed`: still to be;
 * - `plain`: neither, a place in a list;
 * - `choice`: one option of a `seals` toggle group, inked by the item it
 *   stands in when that item is the chosen one.
 */
export type SealTone = 'ink' | 'dashed' | 'plain' | 'choice'

const TONES: Record<SealTone, string> = {
  ink: 'border-ink bg-ink text-paper',
  dashed: 'border-dashed border-ink-soft text-ink-soft',
  plain: 'border-ink/30 text-ink',
  choice: cn(
    'border-ink/30 text-ink transition-colors group-hover:border-ink',
    'group-data-[state=on]:border-ink group-data-[state=on]:bg-ink group-data-[state=on]:text-paper',
  ),
}

const SIZES = {
  sm: 'size-11 pt-1.5 text-[1.625rem]',
  // The face sets its pieces high in their box; the padding centres them.
  md: 'size-14 pt-2 text-[2.125rem]',
} as const

/**
 * A figurine as a printer's seal: solid ink once earned or chosen, an outline
 * until then. Decoration: the words beside it say the same, so it is hidden
 * from assistive tech.
 */
export default function Seal({
  children,
  tone,
  size = 'md',
  className,
}: {
  children: ReactNode
  tone: SealTone
  size?: keyof typeof SIZES
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center border font-figurine leading-none',
        SIZES[size],
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
