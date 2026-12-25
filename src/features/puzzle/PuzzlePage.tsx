import { useState, type ReactNode } from 'react'
import { PANEL, PANEL_BESIDE, PANEL_PART, PLAY_GRID } from '@/components/Board/playLayout'
import { Box, Button, Tag } from '@/components/UI'
import BoxScore from '@/components/UI/BoxScore'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/UI/Tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/UI/ToggleGroup'
import { DAILY_COUNT } from '@/features/puzzle/dailySet'
import PuzzleBoardColumn from '@/features/puzzle/PuzzleBoardColumn'
import EndgamesView from '@/features/puzzle/EndgamesView'
import MistakesView from '@/features/puzzle/MistakesView'
import RushView from '@/features/puzzle/RushView'
import { HINT_COST, scorePuzzle, type PuzzleRunner } from '@/features/puzzle/usePuzzleRunner'
import { usePuzzleSession } from '@/features/puzzle/usePuzzleSession'
import { usePracticeSession } from '@/features/puzzle/usePracticeSession'
import { DIFFICULTIES, difficultyOf, themeLabel } from '@/features/puzzle/types'
import type { Puzzle } from '@/features/puzzle/types'
import { cn } from '@/utils/cn'
import HintList from '@/components/HintList'
import PuzzleHeader from '@/features/puzzle/PuzzleHeader'
import { PuzzleHeaderSlot } from '@/features/puzzle/headerSlot'
import SideBox from '@/features/puzzle/SideBox'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import { useMessages } from '@/i18n/locale'

/** Seconds, or minutes and seconds once past a minute. */
function formatDuration(ms: number, t: PuzzleText): string {
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return t.seconds(seconds)
  return t.minutes(Math.floor(seconds / 60), String(seconds % 60).padStart(2, '0'))
}

type PuzzleText = (typeof PUZZLE_MESSAGES)['fr']

const PANEL_HEAD = 'text-kicker font-semibold uppercase'

/** The board and its side panel — shared by the daily series and free practice. */
function PuzzleBoard({
  runner,
  puzzle,
  solvedActions,
}: {
  runner: PuzzleRunner
  puzzle: Puzzle
  solvedActions: ReactNode
}) {
  const difficulty = difficultyOf(puzzle.rating)
  const t = useMessages(PUZZLE_MESSAGES)

  return (
    <div className={PLAY_GRID}>
      <PuzzleBoardColumn
        runner={runner}
        interactive={!runner.isSolved}
        idleMessage={t.solvedIdle}
      />

      <div className={PANEL}>
        <SideBox side={runner.solverColor}>
          <p className="text-body font-semibold">{t.toPlay(runner.solverColor)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Tag>{themeLabel(puzzle.theme, t)}</Tag>
            <Tag>{t.difficulties[difficulty]}</Tag>
            <Tag>{puzzle.rating} Elo</Tag>
          </div>
        </SideBox>

        <BoxScore
          phoneColumns={3}
          figures={[
            { label: t.time, value: formatDuration(runner.elapsedMs, t) },
            { label: t.errors, value: runner.errors },
            { label: t.points, value: scorePuzzle(runner.errors, runner.hintLevel) },
          ]}
        />

        {runner.isSolved ? (
          <div className="flex flex-col items-start gap-3">
            <Tag tone="ink">{t.solvedTag}</Tag>
            {solvedActions}
          </div>
        ) : (
          <section className={PANEL_PART}>
            <h2 className={cn(PANEL_HEAD, 'mb-2.5')}>{t.hintsHeading}</h2>
            {runner.hintLevel === 0 ? (
              <p className="text-caption italic text-ink-soft">{t.hintCost(HINT_COST)}</p>
            ) : (
              <HintList hints={runner.hintMessages.slice(0, runner.hintLevel)} />
            )}
            <Button
              variant="quiet"
              size="sm"
              className="mt-1.5"
              disabled={runner.hintLevel >= 3}
              onClick={runner.revealHint}
            >
              {runner.hintLevel === 0
                ? t.askHint
                : runner.hintLevel >= 3
                  ? t.allHints
                  : t.nextHint(HINT_COST)}
            </Button>
          </section>
        )}
      </div>
    </div>
  )
}

function DailyView() {
  const session = usePuzzleSession()
  const { puzzle, progress } = session
  const t = useMessages(PUZZLE_MESSAGES)

  const streakBadge = (
    <Tag tone={progress.streak > 0 ? 'ink' : 'muted'}>{t.streak(progress.streak)}</Tag>
  )

  if (session.isSessionOver || !puzzle) {
    const solved = session.scores.length
    return (
      <div>
        <PuzzleHeader subtitle={t.dailyOver} actions={streakBadge} />
        <div className={PLAY_GRID}>
          <div className="flex flex-col items-start gap-6 lg:pr-12">
            <h2 className={PANEL_HEAD}>{t.dailySummary}</h2>
            <BoxScore
              className="w-full"
              phoneColumns={3}
              figures={[
                { label: t.points, value: session.totalPoints },
                { label: t.solved, value: `${solved}/${DAILY_COUNT}` },
                { label: t.bestStreak, value: progress.bestStreak },
              ]}
            />

            <Button onClick={session.restart}>{t.replaySeries}</Button>
          </div>
          <ol className={PANEL_BESIDE}>
            {session.scores.map((score, index) => (
              <li
                key={score.puzzleId}
                className="flex items-baseline justify-between gap-3 border-t border-ink/30 py-2 text-caption first:border-t-0"
              >
                <span className="text-ink-soft">{t.puzzleNumber(index + 1)}</span>
                <span className="tabular-nums lining-nums">
                  {t.scoreLine(score.points, formatDuration(score.elapsedMs, t), score.errors)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PuzzleHeader
        subtitle={t.dailySubtitle(session.index + 1, session.puzzles.length)}
        actions={streakBadge}
      />
      <PuzzleBoard
        runner={session}
        puzzle={puzzle}
        solvedActions={
          <Button onClick={session.next}>
            {session.index + 1 >= session.puzzles.length ? t.seeSummary : t.nextPuzzle}
          </Button>
        }
      />
    </div>
  )
}

function PracticeView() {
  const session = usePracticeSession()
  const t = useMessages(PUZZLE_MESSAGES)

  const picker = (
    <ToggleGroup
      type="single"
      variant="plain"
      value={session.difficulty}
      // There is no "no difficulty": pressing the chosen band again would leave
      // the practice session with nothing to draw puzzles from.
      onValueChange={(next) => {
        if (next) session.setDifficulty(next as (typeof DIFFICULTIES)[number])
      }}
      aria-label={t.difficulty}
      className="mb-6 flex flex-wrap gap-2"
    >
      {DIFFICULTIES.map((band) => (
        <ToggleGroupItem key={band} value={band} className="min-h-11 py-1 text-center">
          {t.difficulties[band]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )

  return (
    <div>
      <PuzzleHeader subtitle={t.practiceSubtitle(session.solved, session.totalPoints)} />
      {picker}
      {session.puzzle ? (
        <PuzzleBoard
          runner={session}
          puzzle={session.puzzle}
          solvedActions={<Button onClick={session.next}>{t.nextPuzzle}</Button>}
        />
      ) : (
        <Box className="max-w-xl">
          <p className="italic text-ink-soft">
            {t.practiceExhausted(t.difficulties[session.difficulty])}
          </p>
        </Box>
      )}
    </div>
  )
}

type PuzzleTab = 'daily' | 'practice' | 'rush' | 'endgames' | 'mistakes'

/**
 * Puzzle mode: a daily series that feeds the streak, a free-practice tab with
 * no daily cap — both sharing the board, hints and scoring — and Puzzle Rush,
 * against the clock, which shares the board alone — and the endgames to know,
 * played against the engine — and the player's own mistakes, set again on a
 * review schedule.
 */
export default function PuzzlePage() {
  const [tab, setTab] = useState<PuzzleTab>('daily')
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null)
  const slotFor = (view: PuzzleTab) => (tab === view ? headerSlot : null)
  const t = useMessages(PUZZLE_MESSAGES)
  // Mount practice and the Rush the first time their tab is opened, then keep
  // every view alive so switching tabs never throws away a series, a practice
  // run or a Rush in progress — a Rush's clock keeps running meanwhile.
  const [practiceOpened, setPracticeOpened] = useState(false)
  const [rushOpened, setRushOpened] = useState(false)
  const [endgamesOpened, setEndgamesOpened] = useState(false)
  const [mistakesOpened, setMistakesOpened] = useState(false)
  if (tab === 'practice' && !practiceOpened) setPracticeOpened(true)
  if (tab === 'rush' && !rushOpened) setRushOpened(true)
  if (tab === 'endgames' && !endgamesOpened) setEndgamesOpened(true)
  if (tab === 'mistakes' && !mistakesOpened) setMistakesOpened(true)

  return (
    <Tabs value={tab} onValueChange={(next) => setTab(next as PuzzleTab)} className="flex flex-col">
      <div ref={setHeaderSlot} />
      <TabsList aria-label={t.tabs.label} className="mb-8">
        <TabsTrigger value="daily">{t.tabs.daily}</TabsTrigger>
        <TabsTrigger value="practice">{t.tabs.practice}</TabsTrigger>
        <TabsTrigger value="rush">{t.tabs.rush}</TabsTrigger>
        <TabsTrigger value="endgames">{t.tabs.endgames}</TabsTrigger>
        <TabsTrigger value="mistakes">{t.tabs.mistakes}</TabsTrigger>
      </TabsList>

      {/* forceMount and hidden together, and both are needed. Radix unmounts an
          inactive panel by default, which is what the flag above exists to
          prevent: switching tabs would throw away a series or a practice run in
          progress. But forceMount also stops Radix setting hidden — it computes
          it from the same flag — so without the explicit one here both panels
          would be on screen at once. The caller's props are spread after its
          own, so this wins. */}
      <TabsContent value="daily" forceMount hidden={tab !== 'daily'}>
        <PuzzleHeaderSlot.Provider value={slotFor('daily')}>
          <DailyView />
        </PuzzleHeaderSlot.Provider>
      </TabsContent>
      {/* The panel is always rendered, and only the view inside it waits for
          the first visit. Gating the panel itself left the trigger's
          aria-controls pointing at an element that did not exist, because Radix
          emits that attribute whether or not the panel is there. */}
      <TabsContent value="practice" forceMount hidden={tab !== 'practice'}>
        <PuzzleHeaderSlot.Provider value={slotFor('practice')}>
          {practiceOpened && <PracticeView />}
        </PuzzleHeaderSlot.Provider>
      </TabsContent>
      <TabsContent value="rush" forceMount hidden={tab !== 'rush'}>
        <PuzzleHeaderSlot.Provider value={slotFor('rush')}>
          {rushOpened && <RushView />}
        </PuzzleHeaderSlot.Provider>
      </TabsContent>
      <TabsContent value="endgames" forceMount hidden={tab !== 'endgames'}>
        <PuzzleHeaderSlot.Provider value={slotFor('endgames')}>
          {endgamesOpened && <EndgamesView />}
        </PuzzleHeaderSlot.Provider>
      </TabsContent>
      <TabsContent value="mistakes" forceMount hidden={tab !== 'mistakes'}>
        <PuzzleHeaderSlot.Provider value={slotFor('mistakes')}>
          {mistakesOpened && <MistakesView />}
        </PuzzleHeaderSlot.Provider>
      </TabsContent>
    </Tabs>
  )
}
