import KeyboardField from '@/components/Board/KeyboardField'
import { HUNT_MESSAGES } from '@/features/hunt/messages'
import { useMessages } from '@/i18n/locale'

export interface SquareInputProps {
  /** The squares the champion can reach; none while it reappears. */
  moves: string[]
  /** Null while the champion has been eaten and has not reappeared yet. */
  championSquare: string | null
  /** Sends the champion to a square. True if it went. */
  onMove: (square: string) => boolean
  className?: string
}

/**
 * The Hunt's keyboard: the champion has one piece to move, so the field takes
 * only the square to go to, in either case.
 */
export default function SquareInput({
  moves,
  championSquare,
  onMove,
  className,
}: SquareInputProps) {
  const t = useMessages(HUNT_MESSAGES).keyboard
  return (
    <KeyboardField
      label={t.label}
      example={t.example}
      enabled={moves.length > 0}
      position={championSquare ?? ''}
      className={className}
      onSubmit={(text) => {
        if (!championSquare) {
          return { message: t.reappearing, invalid: false }
        }
        const square = text.trim().toLowerCase()
        if (!/^[a-h][1-8]$/.test(square)) {
          return { message: t.notASquare(text.trim()), invalid: true }
        }
        if (!moves.includes(square)) {
          return { message: t.unreachable(square), invalid: true }
        }
        return onMove(square) ? 'played' : 'refused'
      }}
    />
  )
}
