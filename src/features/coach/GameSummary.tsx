import { Box, Tag } from '@/components/UI'
import BoxScore from '@/components/UI/BoxScore'
import Notation from '@/components/UI/Notation'
import type { GameSummary as GameSummaryData } from '@/features/coach/useCoachAnalysis'
import { COACH_MESSAGES } from '@/features/coach/messages'
import type { MoveQuality } from '@/utils/evaluation'
import { GRADE_TEXT } from '@/utils/gradeText'
import { formatPercent } from '@/utils/format'
import { useLocale, useMessages, type Locale } from '@/i18n/locale'

interface GameSummaryProps {
  summary: GameSummaryData
  /** Final status line, e.g. "Échec et mat — les blancs gagnent". */
  statusLabel: string
}

/** One side's accuracy, or a dash while there is none. */
function accuracy(value: number | null, locale: Locale): string {
  return value === null ? '—' : formatPercent(value, locale)
}

/** End-of-game report: accuracy, mistake counts, best move. */
export default function GameSummary({ summary, statusLabel }: GameSummaryProps) {
  const locale = useLocale()
  const t = useMessages(COACH_MESSAGES).summary
  // The tier's name counted, in the language's own rule for the singular. Both
  // forms come from GRADE_TEXT, so renaming a tier renames it here too.
  const grades = useMessages(GRADE_TEXT)
  // The three tiers the summary counts, worst last. Not derived from
  // MOVE_QUALITY_ORDER: the approving tiers are not worth counting, and which
  // ones are is an editorial choice rather than a property of the table.
  const counted: { quality: MoveQuality; count: number }[] = [
    { quality: 'inaccuracy', count: summary.inaccuracies },
    { quality: 'mistake', count: summary.mistakes },
    { quality: 'blunder', count: summary.blunders },
  ]

  return (
    <Box className="flex flex-col gap-4">
      <div>
        <h2 className="text-kicker font-semibold uppercase">{t.heading}</h2>
        <p className="mt-1 text-body italic">{statusLabel}</p>
      </div>

      <BoxScore
        size="title"
        figures={[
          { label: t.accuracy.w, value: accuracy(summary.accuracyWhite, locale) },
          { label: t.accuracy.b, value: accuracy(summary.accuracyBlack, locale) },
        ]}
      />

      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {counted.map(({ quality, count }) => (
          <Tag key={quality} tone={quality !== 'inaccuracy' && count > 0 ? 'accent' : 'muted'}>
            {grades.counted(count, grades.names[quality])}
          </Tag>
        ))}
      </div>

      {summary.bestMove && (
        <p className="text-caption text-ink-soft">
          {t.bestMove}
          <span className="font-semibold text-ink">
            <Notation san={summary.bestMove.san} /> ({t.side[summary.bestMove.color]})
          </span>
        </p>
      )}
    </Box>
  )
}
