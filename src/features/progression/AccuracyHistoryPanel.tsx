import {
  TREND_WINDOW,
  recentAccuracy,
  recentTrend,
  type AccuracyEntry,
} from '@/features/progression/accuracyHistory'
import { formatDate, formatPercent } from '@/utils/format'
import type { BattleOutcome } from '@/features/battle/useBattleGame'
import { levelLabelIn } from '@/engine/levelText'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import { useLocale, useMessages } from '@/i18n/locale'
import { cn } from '@/utils/cn'

/** Games drawn, a bar each. */
const DRAWN = 20
/** Games listed under the chart, once opened. */
const SHOWN = 10

const DATE_TIME: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}

/** The result, told by the ink: a win solid, a draw hatched as a dark square is, a loss empty. */
const FILL: Record<BattleOutcome, string> = {
  win: 'bg-ink',
  draw: 'bg-[repeating-linear-gradient(45deg,rgb(var(--color-ink))_0_1.5px,transparent_1.5px_5px)]',
  loss: 'bg-paper-bright',
}
const OUTCOMES: readonly BattleOutcome[] = ['win', 'draw', 'loss']

/**
 * The accuracy of each reviewed game, a bar each, the latest on the right.
 *
 * Drawn by hand rather than with a charting library: these are boxes over a
 * fixed scale, and the smallest library able to draw them weighs more than the
 * entire error-reporting SDK.
 */
function Bars({ entries }: { entries: readonly AccuracyEntry[] }) {
  const locale = useLocale()
  const t = useMessages(PROGRESSION_MESSAGES).accuracy
  // Oldest first, so the bars read left to right like the passage of time.
  const games = entries.slice(0, DRAWN).reverse()

  return (
    <div>
      {/* The scale is fixed to 0–100 rather than to the data. A run of scores
          between 71 and 74 auto-scaled would look like wild swings; against the
          full range it looks like what it is — level. */}
      <div className="flex gap-2">
        <div role="img" aria-label={t.chart(games.length)} className="relative h-44 flex-1">
          <div className="absolute inset-x-0 top-0 border-t border-ink/30" />
          <div className="absolute inset-x-0 top-1/2 border-t border-ink/30" />
          <div className="absolute inset-0 flex items-end justify-end gap-[3px] border-b border-ink sm:gap-1.5">
            {games.map((entry, index) => (
              <div
                key={`${entry.playedAt}-${index}`}
                data-outcome={entry.outcome}
                className={cn('max-w-7 flex-1 border border-ink', FILL[entry.outcome])}
                style={{ height: `${entry.accuracy}%` }}
              />
            ))}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="-my-2.5 flex flex-col justify-between text-right text-kicker tracking-normal tabular-nums lining-nums text-ink-soft"
        >
          {[100, 50, 0].map((mark) => (
            <span key={mark} className="leading-5">
              {formatPercent(mark, locale)}
            </span>
          ))}
        </div>
      </div>
      {games.length > 1 && <p className="mt-2 text-caption italic text-ink-soft">{t.order}</p>}
    </div>
  )
}

/**
 * How accurately the player has been moving: the last games in a sentence, each
 * game as a bar, and the games one by one for whoever asks. It was a line whose
 * peaks said nothing by themselves, over ten rows of figures.
 */
export default function AccuracyHistoryPanel({ entries }: { entries: readonly AccuracyEntry[] }) {
  const locale = useLocale()
  const t = useMessages(PROGRESSION_MESSAGES).accuracy
  const recent = recentAccuracy(entries)
  const trend = recentTrend(entries)

  return (
    <section aria-labelledby="t-accuracy">
      <h2 id="t-accuracy" className="mb-4 text-kicker font-semibold uppercase">
        {t.heading}
      </h2>
      {recent === null ? (
        <p className="max-w-2xl text-caption italic text-ink-soft">{t.empty}</p>
      ) : (
        <>
          <div className="grid gap-x-12 gap-y-7 md:grid-cols-2">
            <div>
              <p>
                <span className="block text-display font-medium tabular-nums lining-nums">
                  {formatPercent(recent.mean, locale)}
                </span>{' '}
                <span className="mt-1.5 block text-heading font-semibold">
                  {t.over(recent.games)}
                </span>
              </p>
              {trend !== null && <p className="mt-1.5">{t.trend(trend.delta, TREND_WINDOW)}</p>}
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-caption">
                {OUTCOMES.map((outcome) => (
                  <li key={outcome} className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn('size-3.5 border border-ink', FILL[outcome])}
                    />
                    {t.outcomes[outcome]}
                  </li>
                ))}
              </ul>
            </div>
            <Bars entries={entries} />
          </div>

          <details className="mt-5">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-kicker font-semibold uppercase underline decoration-1 underline-offset-[5px] transition-colors hover:text-rubric [&::-webkit-details-marker]:hidden">
              {t.details}
            </summary>
            <ul className="mt-2 border-t border-ink/30">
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
              <p className="mt-2 text-caption italic text-ink-soft">
                {t.lastOf(SHOWN, entries.length)}
              </p>
            )}
          </details>
        </>
      )}
    </section>
  )
}
