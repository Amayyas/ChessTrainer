import { PageHeader } from '@/components/UI'
import BoxScore from '@/components/UI/BoxScore'
import DoubleRule from '@/components/UI/DoubleRule'
import Gauge from '@/components/UI/Gauge'
import Seal from '@/components/UI/Seal'
import ModeGrid from '@/features/home/ModeGrid'
import LevelBar from '@/features/progression/LevelBar'
import { challengeProgress } from '@/features/progression/challenges'
import { XP_REWARDS, levelFromXp } from '@/features/progression/levels'
import { MODE_GLYPHS } from '@/features/progression/modeGlyphs'
import { useProgressionStore } from '@/store/useProgressionStore'
import { formatPercent } from '@/utils/format'
import { HOME_MESSAGES } from '@/features/home/messages'
import { sayActivity } from '@/features/progression/activity'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import { useLocale, useMessages } from '@/i18n/locale'

/**
 * Dashboard: progression, the day's challenges, recent activity, and a way
 * into each mode — set as a paper's results page: the figures as a box score,
 * the day's business in a ruled column beside them.
 */
const COLUMN_HEAD = 'mb-5 text-kicker font-semibold uppercase'

export default function HomePage() {
  const locale = useLocale()
  const t = useMessages(HOME_MESSAGES)
  const challengeText = useMessages(PROGRESSION_MESSAGES).challenges
  const xp = useProgressionStore((state) => state.xp)
  const stats = useProgressionStore((state) => state.stats)
  const daily = useProgressionStore((state) => state.daily)
  const activities = useProgressionStore((state) => state.activities)

  const progress = levelFromXp(xp)
  const challenges = challengeProgress(daily)
  const figures = [
    { label: t.gamesPlayed, value: stats.gamesPlayed },
    { label: t.puzzlesSolved, value: stats.puzzlesSolved },
    {
      label: t.averageAccuracy,
      value: stats.battleAccuracy === null ? '—' : formatPercent(stats.battleAccuracy, locale),
    },
    { label: t.huntBest, value: stats.bestHuntScore },
  ]

  return (
    <div>
      <PageHeader glyph="♔" title={t.title} subtitle={t.subtitle} />

      <section aria-labelledby="t-progression" className="pb-10 sm:pb-12">
        <h2 id="t-progression" className="sr-only">
          {t.progression}
        </h2>
        <LevelBar progress={progress} />
        <p className="mt-2 text-caption italic text-ink-soft">{t.totalXp(xp)}</p>
        <BoxScore figures={figures} size="title" className="mt-10 sm:mt-12" />
      </section>

      <DoubleRule />
      <div className="grid grid-cols-1 gap-y-10 py-10 sm:py-12 lg:grid-cols-2">
        <section aria-labelledby="t-challenges" className="lg:pr-11">
          <h2 id="t-challenges" className={COLUMN_HEAD}>
            {t.challenges}
          </h2>
          <ul>
            {challenges.map(({ challenge, progress: done, isComplete }) => (
              <li
                key={challenge.id}
                className="flex items-center gap-3.5 border-t border-ink/30 py-3.5 first:border-t-0 first:pt-0"
              >
                <Seal tone={isComplete ? 'ink' : 'dashed'} size="sm">
                  {isComplete ? '✓' : MODE_GLYPHS[challenge.mode]}
                </Seal>
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{challengeText[challenge.id]}</span>
                    <span className="shrink-0 text-caption tabular-nums lining-nums text-ink-soft">
                      {done} / {challenge.target} · +{XP_REWARDS.challengeDone} XP
                    </span>
                  </div>
                  <Gauge
                    value={done / challenge.target}
                    label={challengeText[challenge.id]}
                    className="h-1.5"
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="t-activity" className="lg:border-l lg:border-ink/30 lg:pl-11">
          <h2 id="t-activity" className={COLUMN_HEAD}>
            {t.activity}
          </h2>
          {activities.length === 0 ? (
            <p className="text-caption italic text-ink-soft">{t.noActivity}</p>
          ) : (
            <ul>
              {activities.slice(0, 5).map((activity) => (
                <li
                  key={activity.id}
                  className="flex items-baseline justify-between gap-3 border-t border-ink/30 py-2 first:border-t-0 first:pt-0"
                >
                  <span className="flex min-w-0 items-baseline gap-2.5">
                    <span aria-hidden="true" className="font-figurine">
                      {MODE_GLYPHS[activity.kind]}
                    </span>
                    <span className="truncate">{sayActivity(activity.label, locale)}</span>
                  </span>
                  <span className="shrink-0 text-caption font-semibold tabular-nums lining-nums">
                    +{activity.xp} XP
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="t-modes" className="pb-2">
        <DoubleRule />
        <h2 id="t-modes" className="pt-4 text-title font-semibold sm:pt-[22px]">
          {t.chooseMode}
        </h2>
        <ModeGrid />
      </section>
    </div>
  )
}
