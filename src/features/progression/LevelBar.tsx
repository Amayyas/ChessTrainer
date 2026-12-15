import Gauge from '@/components/UI/Gauge'
import type { LevelProgress } from '@/features/progression/levels'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import { useMessages } from '@/i18n/locale'
import { cn } from '@/utils/cn'

interface LevelBarProps {
  progress: LevelProgress
  className?: string
}

/** Level and progress towards the next one: the level as a heading, the XP beside, the gauge under. */
export default function LevelBar({ progress, className }: LevelBarProps) {
  const t = useMessages(PROGRESSION_MESSAGES)
  const label = progress.isMaxLevel
    ? t.maxLevel
    : `${progress.xpIntoLevel} / ${progress.xpForLevel} XP`

  return (
    <div className={cn('w-full', className)}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-heading font-semibold">{t.level(progress.level)}</span>
        <span className="text-caption tabular-nums lining-nums text-ink-soft">{label}</span>
      </div>
      <Gauge value={progress.ratio} label={t.levelGauge(progress.level)} />
    </div>
  )
}
