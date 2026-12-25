import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import { gamesAnalysed } from '@/features/progression/badges'
import { MODE_GLYPHS } from '@/features/progression/modeGlyphs'
import { useLocale, useMessages } from '@/i18n/locale'
import type { ActivityKind, ProgressionStats } from '@/store/useProgressionStore'
import { formatPercent } from '@/utils/format'

/** The figure that sums up each mode, with what stands behind it. */
export default function ModeFigures({ stats }: { stats: ProgressionStats }) {
  const locale = useLocale()
  const t = useMessages(PROFILE_MESSAGES).figures
  const sections = useMessages(LAYOUT_MESSAGES).sections
  const { gamesPlayed, gamesWon, battleAccuracy } = stats

  const figures: { mode: ActivityKind; figure: string; detail: string }[] = [
    {
      mode: 'battle',
      figure: t.wins(gamesWon),
      detail:
        gamesPlayed > 0
          ? t.gamesWon(gamesPlayed, formatPercent((gamesWon / gamesPlayed) * 100, locale))
          : t.games(0),
    },
    {
      mode: 'coach',
      figure: battleAccuracy === null ? '—' : t.accuracy(formatPercent(battleAccuracy, locale)),
      detail: t.reviewed(gamesAnalysed(stats)),
    },
    {
      mode: 'puzzle',
      figure: t.solved(stats.puzzlesSolved),
      detail: t.bestStreak(stats.bestPuzzleStreak),
    },
    {
      mode: 'hunt',
      figure: t.best(stats.bestHuntScore),
      detail: t.captures(stats.huntCaptures),
    },
  ]

  return (
    <ul
      aria-label={t.heading}
      className="grid grid-cols-2 gap-x-5 gap-y-6 sm:gap-x-7 lg:grid-cols-4"
    >
      {figures.map(({ mode, figure, detail }) => (
        <li key={mode} className="border-t border-ink pt-4">
          <p className="text-caption text-ink-soft">
            <span aria-hidden="true" className="font-figurine text-body text-ink">
              {MODE_GLYPHS[mode]}
            </span>{' '}
            {sections[mode].label}
          </p>
          <p className="text-heading font-semibold tabular-nums lining-nums">{figure}</p>
          <p className="mt-1 text-caption tabular-nums lining-nums text-ink-soft">{detail}</p>
        </li>
      ))}
    </ul>
  )
}
