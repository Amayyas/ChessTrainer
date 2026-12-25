import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import Gauge from '@/components/UI/Gauge'
import {
  BADGES,
  isEarned,
  nearestBadge,
  type Badge,
  type BadgeSource,
} from '@/features/progression/badges'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import { useLocale, useMessages } from '@/i18n/locale'
import type { ActivityKind } from '@/store/useProgressionStore'
import { cn } from '@/utils/cn'
import { formatPercent } from '@/utils/format'

const MODES: readonly ActivityKind[] = ['battle', 'coach', 'puzzle', 'hunt']

/** A badge as a printer's seal: solid ink once earned, a dashed outline until then. */
function Seal({ badge, earned }: { badge: Badge; earned: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        // The face sets its pieces high in their box; the padding centres them.
        'flex size-14 shrink-0 items-center justify-center border pt-2 font-figurine text-[2.125rem] leading-none',
        earned ? 'border-ink bg-ink text-paper' : 'border-dashed border-ink-soft text-ink-soft',
      )}
    >
      {badge.glyph}
    </span>
  )
}

/** How far along a badge is, as a bar and as figures. */
function Progress({ badge, value, wide }: { badge: Badge; value: number; wide?: boolean }) {
  const locale = useLocale()
  const name = useMessages(PROGRESSION_MESSAGES).badges[badge.id].label
  const say = (count: number) => (badge.unit ? formatPercent(count, locale) : String(count))
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <Gauge
        value={value / badge.target}
        label={name}
        className={cn('h-1.5', wide ? 'w-40 sm:w-56' : 'w-20 lg:w-28')}
      />
      <span className="whitespace-nowrap text-caption tabular-nums lining-nums">
        {say(value)} / {say(badge.target)}
      </span>
    </span>
  )
}

/**
 * The badge collection, a row for each mode. An earned badge says so in words
 * as well as in ink, and any other says how far along it is: they were one
 * list, told apart by two shades of grey.
 */
export default function BadgeAlbum({
  source,
  unlocked,
}: {
  source: BadgeSource
  unlocked: readonly string[]
}) {
  const { album: t, badges: text } = useMessages(PROGRESSION_MESSAGES)
  const sections = useMessages(LAYOUT_MESSAGES).sections
  // Earned once is earned for good, though an average can fall back; and one
  // just earned, or added since, is granted at the next event, but shown now.
  const isDone = (badge: Badge) => unlocked.includes(badge.id) || isEarned(badge, source)
  const nearest = nearestBadge(source, isDone)

  return (
    <section aria-labelledby="t-badges">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="t-badges" className="scroll-mt-6 text-kicker font-semibold uppercase">
          {t.heading}
        </h2>
        <p className="text-caption tabular-nums lining-nums">
          {t.count(BADGES.filter(isDone).length, BADGES.length)}
        </p>
      </div>

      {nearest && (
        <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 border border-ink bg-paper-bright px-5 py-4">
          <Seal badge={nearest} earned={false} />
          <div className="min-w-0 flex-1 basis-48">
            <p className="text-caption italic text-ink-soft">{t.nearest}</p>
            <p className="font-semibold">{text[nearest.id].label}</p>
            <p className="text-caption text-ink-soft">{text[nearest.id].description}</p>
          </div>
          <Progress badge={nearest} value={nearest.valueOf(source) ?? 0} wide />
        </div>
      )}

      {MODES.map((mode) => {
        const badges = BADGES.filter((badge) => badge.mode === mode)
        return (
          <section
            key={mode}
            aria-labelledby={`t-badges-${mode}`}
            className="grid gap-x-10 gap-y-4 border-t border-ink/30 py-6 lg:grid-cols-[9.5rem_minmax(0,1fr)]"
          >
            <div className="flex items-baseline justify-between gap-4 lg:block">
              <h3 id={`t-badges-${mode}`} className="text-heading font-semibold">
                {sections[mode].label}
              </h3>
              <p className="text-caption tabular-nums lining-nums text-ink-soft">
                {t.inMode(badges.filter(isDone).length, badges.length)}
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-x-5 gap-y-7 sm:gap-x-7 md:grid-cols-3">
              {badges.map((badge) => {
                const earned = isDone(badge)
                const value = badge.valueOf(source)
                return (
                  <li key={badge.id} className="flex flex-col gap-3 sm:flex-row sm:gap-3.5">
                    <Seal badge={badge} earned={earned} />
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{text[badge.id].label}</p>
                      <p className="text-caption text-ink-soft">{text[badge.id].description}</p>
                      {earned ? (
                        <p className="text-caption font-semibold">
                          <span aria-hidden="true" className="font-figurine">
                            ✓
                          </span>{' '}
                          {t.earned}
                        </p>
                      ) : value === null || badge.target === 1 ? (
                        <p className="text-caption italic text-ink-soft">{t.toEarn}</p>
                      ) : (
                        <Progress badge={badge} value={value} />
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </section>
  )
}
