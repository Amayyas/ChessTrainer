import { Tag } from '@/components/UI'
import {
  TREND_WINDOW,
  recentTrend,
  type AccuracyEntry,
} from '@/features/progression/accuracyHistory'
import { formatDate, formatPercent, formatSignedWhole } from '@/utils/format'
import { levelLabelIn } from '@/engine/levelText'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import { useLocale, useMessages } from '@/i18n/locale'

/** Games listed under the line. */
const SHOWN = 10

const DATE_TIME: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}

/**
 * The accuracy of each reviewed game, oldest on the left.
 *
 * Drawn by hand rather than with a charting library: this is one polyline over
 * a fixed scale, and the smallest library able to produce it weighs more than
 * the entire error-reporting SDK.
 */
function Sparkline({ entries }: { entries: readonly AccuracyEntry[] }) {
  const t = useMessages(PROGRESSION_MESSAGES).accuracy
  // Oldest first, so the line reads left to right like the passage of time.
  const points = [...entries].reverse()
  const width = 100
  const height = 32

  // The scale is fixed to 0–100 rather than to the data. A run of scores between
  // 71 and 74 auto-scaled would look like wild swings; against the full range it
  // looks like what it is — a flat line.
  const path = points
    .map((entry, index) => {
      const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width
      const y = height - (entry.accuracy / 100) * height
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-16 w-full"
      role="img"
      aria-label={t.chart(points.length)}
    >
      <line x1="0" y1={height / 2} x2={width} y2={height / 2} className="stroke-ink/20" />
      <path
        d={path}
        fill="none"
        className="stroke-ink"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

export default function AccuracyHistoryPanel({ entries }: { entries: readonly AccuracyEntry[] }) {
  const locale = useLocale()
  const t = useMessages(PROGRESSION_MESSAGES).accuracy
  if (entries.length === 0) {
    return (
      <section aria-labelledby="t-accuracy">
        <h2 id="t-accuracy" className="mb-2 text-kicker font-semibold uppercase">
          {t.heading}
        </h2>
        <p className="text-caption italic text-ink-soft">{t.empty}</p>
      </section>
    )
  }

  const trend = recentTrend(entries)

  return (
    <section aria-labelledby="t-accuracy">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="t-accuracy" className="text-kicker font-semibold uppercase">
          {t.heading}
        </h2>
        {trend !== null && (
          <Tag tone={trend.delta > 0 ? 'ink' : trend.delta < 0 ? 'accent' : 'muted'}>
            {t.trend(formatSignedWhole(trend.delta, locale), TREND_WINDOW)}
          </Tag>
        )}
      </div>

      <Sparkline entries={entries} />

      <ul className="mt-3 border-t border-ink/30">
        {entries.slice(0, SHOWN).map((entry, index) => (
          // The timestamp alone is not unique: two games can land in the same
          // millisecond, and a hydrated row can carry a duplicate.
          <li
            key={`${entry.playedAt}-${index}`}
            className="flex items-baseline justify-between gap-3 border-b border-ink/30 py-2 text-caption"
          >
            <span className="tabular-nums lining-nums text-ink-soft">
              {formatDate(entry.playedAt, locale, DATE_TIME)}
            </span>
            <span className="min-w-0 flex-1 truncate">
              {levelLabelIn(entry.level, locale)} — {t.outcomes[entry.outcome]}
            </span>
            <span className="shrink-0 font-semibold tabular-nums lining-nums">
              {formatPercent(entry.accuracy, locale)}
            </span>
          </li>
        ))}
      </ul>

      {entries.length > SHOWN && (
        <p className="mt-2 text-caption italic text-ink-soft">{t.lastOf(SHOWN, entries.length)}</p>
      )}
    </section>
  )
}
