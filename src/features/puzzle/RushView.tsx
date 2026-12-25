import { PANEL, PANEL_BESIDE, PLAY_GRID } from '@/components/Board/playLayout'
import { Button, Tag } from '@/components/UI'
import BoxScore from '@/components/UI/BoxScore'
import PuzzleBoardColumn from '@/features/puzzle/PuzzleBoardColumn'
import type { RushRun } from '@/features/puzzle/progress'
import { RUSH_DURATION_MS, RUSH_MAX_STRIKES } from '@/features/puzzle/rushSet'
import { difficultyOf } from '@/features/puzzle/types'
import { useRushSession } from '@/features/puzzle/useRushSession'
import PuzzleHeader from '@/features/puzzle/PuzzleHeader'
import SideBox from '@/features/puzzle/SideBox'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import { useLocale, useMessages } from '@/i18n/locale'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'

const PANEL_HEAD = 'text-kicker font-semibold uppercase'

/** A clock reading: m:ss. */
function formatClock(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }

/** The player's best runs, the one just ended set in bold. */
function Ranking({ runs, current }: { runs: readonly RushRun[]; current: RushRun | null }) {
  const locale = useLocale()
  const t = useMessages(PUZZLE_MESSAGES).rush
  return (
    <section aria-labelledby="t-ranking">
      <h2 id="t-ranking" className={cn(PANEL_HEAD, 'mb-1')}>
        {t.ranking}
      </h2>
      {runs.length === 0 ? (
        <p className="text-caption italic text-ink-soft">{t.noRun}</p>
      ) : (
        <ol>
          {runs.map((run, index) => {
            const isCurrent = current !== null && run.at === current.at
            return (
              <li
                key={`${run.at}|${run.score}`}
                aria-current={isCurrent ? 'true' : undefined}
                className={cn(
                  'flex items-baseline justify-between gap-3 border-t border-ink/30 py-2 text-caption first:border-t-0',
                  isCurrent && 'font-semibold',
                )}
              >
                <span className="tabular-nums lining-nums">
                  {index + 1}. {t.puzzles(run.score)}
                </span>
                <span className="text-ink-soft">{formatDate(run.at, locale, DAY)}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

/**
 * Puzzle Rush: the rules and the ranking, then the run against the clock,
 * then the result. The board column is the one every puzzle mode shares.
 */
export default function RushView() {
  const rush = useRushSession()
  const best = rush.ranking[0]?.score ?? 0
  const text = useMessages(PUZZLE_MESSAGES)
  const t = text.rush

  if (rush.phase === 'ready' || !rush.puzzle) {
    return (
      <div>
        <PuzzleHeader subtitle={t.readySubtitle} />
        <div className={PLAY_GRID}>
          <div className="flex flex-col items-start gap-6 lg:pr-12">
            {/* The rules, read from the constants that enforce them. */}
            <p className="text-lead">{t.rules(RUSH_DURATION_MS / 60_000, RUSH_MAX_STRIKES)}</p>
            <Button size="lg" className="max-sm:w-full" onClick={rush.start}>
              {t.start}
            </Button>
          </div>
          <div className={PANEL_BESIDE}>
            <Ranking runs={rush.ranking} current={null} />
          </div>
        </div>
      </div>
    )
  }

  if (rush.phase === 'over') {
    const outOfStrikes = rush.strikes >= RUSH_MAX_STRIKES
    return (
      <div>
        <PuzzleHeader subtitle={t.overSubtitle} />
        <div className={PLAY_GRID}>
          <div className="flex flex-col items-start gap-6 lg:pr-12">
            <div>
              <h2 className={PANEL_HEAD}>{t.summary}</h2>
              <p className="mt-1 text-body italic">
                {outOfStrikes ? t.outOfStrikes(RUSH_MAX_STRIKES) : t.timeUp}
              </p>
            </div>
            <BoxScore
              className="w-full"
              phoneColumns={3}
              figures={[
                { label: text.solved, value: rush.solved },
                { label: t.record, value: Math.max(best, rush.solved) },
                { label: text.errors, value: `${rush.strikes}/${RUSH_MAX_STRIKES}` },
              ]}
            />
            {rush.isNewBest && (
              <div>
                <Tag tone="ink">{t.newRecord}</Tag>
              </div>
            )}
            <Button size="lg" className="max-sm:w-full" onClick={rush.start}>
              {t.again}
            </Button>
          </div>
          <div className={PANEL_BESIDE}>
            <Ranking runs={rush.ranking} current={rush.lastRun} />
          </div>
        </div>
      </div>
    )
  }

  const puzzle = rush.puzzle
  return (
    <div>
      <PuzzleHeader subtitle={t.runSubtitle(rush.solved)} />
      <div className={PLAY_GRID}>
        <PuzzleBoardColumn
          runner={rush}
          interactive={!rush.isSolved && !rush.isPaused}
          idleMessage={t.nextIdle}
        />
        <div className={PANEL}>
          <BoxScore
            phoneColumns={3}
            figures={[
              { label: text.time, value: formatClock(rush.remainingMs) },
              { label: text.solved, value: rush.solved },
              { label: text.errors, value: `${rush.strikes}/${RUSH_MAX_STRIKES}` },
            ]}
          />
          <SideBox side={rush.solverColor}>
            <p className="text-body font-semibold">{text.toPlay(rush.solverColor)}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Tag>{text.difficulties[difficultyOf(puzzle.rating)]}</Tag>
              <Tag>{puzzle.rating} Elo</Tag>
            </div>
          </SideBox>
          {best > 0 && <p className="text-caption italic text-ink-soft">{t.yourRecord(best)}</p>}
        </div>
      </div>
    </div>
  )
}
