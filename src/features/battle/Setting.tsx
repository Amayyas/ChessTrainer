import { useId, type ReactNode } from 'react'
import { ToggleGroup } from '@/components/UI/ToggleGroup'
import { cn } from '@/utils/cn'

/**
 * One setting: a heading, and the group of choices it names.
 *
 * The heading labels the group through aria-labelledby rather than merely
 * sitting above it. Before, a screen reader met three unnamed collections of
 * pressed buttons, and which setting it was in was prose beside them.
 */
export default function Setting<T extends string>({
  title,
  value,
  onChange,
  className,
  variant = 'plain',
  isStacked = false,
  children,
}: {
  title: string
  value: T
  onChange: (value: T) => void
  className?: string
  variant?: 'plain' | 'seals'
  /** The heading over the choices, for a panel too narrow to set it beside them. */
  isStacked?: boolean
  children: ReactNode
}) {
  const headingId = useId()

  return (
    <div
      className={cn(
        'grid gap-x-10 border-t border-ink/30',
        isStacked ? 'gap-y-3 pt-4' : 'gap-y-3.5 py-6 lg:grid-cols-[9.5rem_minmax(0,1fr)]',
      )}
    >
      <h2
        id={headingId}
        className={cn('font-semibold', isStacked ? 'text-kicker uppercase' : 'text-heading')}
      >
        {title}
      </h2>
      <ToggleGroup
        type="single"
        variant={variant}
        value={value}
        // A setting has no empty state, and Radix would give it one: pressing
        // the option already on deselects it. The colour would become neither
        // white nor black, and the game would start on whatever that means.
        onValueChange={(next) => {
          if (next) onChange(next as T)
        }}
        aria-labelledby={headingId}
        className={className}
      >
        {children}
      </ToggleGroup>
    </div>
  )
}
