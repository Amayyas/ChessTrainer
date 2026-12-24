import { useId, type ReactNode } from 'react'
import { ToggleGroup } from '@/components/UI/ToggleGroup'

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
  children,
}: {
  title: string
  value: T
  onChange: (value: T) => void
  className?: string
  children: ReactNode
}) {
  const headingId = useId()

  return (
    <div>
      <h2 id={headingId} className="mb-3 text-kicker font-semibold uppercase">
        {title}
      </h2>
      <ToggleGroup
        type="single"
        variant="plain"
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
