import { PageHeader } from '@/components/UI'
import BoxScore from '@/components/UI/BoxScore'
import DoubleRule from '@/components/UI/DoubleRule'
import Gauge from '@/components/UI/Gauge'
import ModeGrid from '@/features/home/ModeGrid'
import LevelBar from '@/features/progression/LevelBar'
import { challengeProgress } from '@/features/progression/challenges'
import { levelFromXp } from '@/features/progression/levels'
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
const ACTIVITY_GLYPHS: Record<string, string> = {
  battle: '♜',
  puzzle: '♝',
  hunt: '♟',
  coach: '♞',
}

const COLUMN_HEAD = 'mb-3 text-kicker font-semibold uppercase'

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
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <div className="grid grid-cols-1 gap-y-12 pb-14 sm:pb-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section aria-labelledby="t-progression" className="lg:pr-14">
          <h2 id="t-progression" className={COLUMN_HEAD}>
            {t.progression}
          </h2>
          <LevelBar progress={progress} />
          <p className="mt-2 text-caption italic text-ink-soft">{t.totalXp(xp)}</p>

          <BoxScore figures={figures} size="title" rule="ink" className="mt-9" />
        </section>

        <div className="flex flex-col gap-10 lg:border-l lg:border-ink/30 lg:pl-11">
          <section aria-labelledby="t-challenges">
            <h2 id="t-challenges" className={COLUMN_HEAD}>
              {t.challenges}
            </h2>
            <ul>
              {challenges.map(({ challenge, progress: done, isComplete }) => (
                <li
                  key={challenge.id}
                  className="border-t border-ink/30 py-3 first:border-t-0 first:pt-0"
                >
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className={isComplete ? 'text-ink-soft line-through' : undefined}>
                      {challengeText[challenge.id]}
                    </span>
                    <span className="shrink-0 text-caption tabular-nums lining-nums text-ink-soft">
                      {done} / {challenge.target}
                    </span>
                  </div>
                  <Gauge value={done / challenge.target} label={challengeText[challenge.id]} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="t-activity">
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
                        {ACTIVITY_GLYPHS[activity.kind]}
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
