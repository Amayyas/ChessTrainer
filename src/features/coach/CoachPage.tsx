import { useNavigate } from 'react-router-dom'
import { PANEL_PART, PLAY_COLUMNS } from '@/components/Board/playLayout'
import { BoardControls, ChessBoard, EvalBar, MoveHistory, MoveInput } from '@/components/Board'
import HintList from '@/components/HintList'
import { Button, PageHeader, Tag } from '@/components/UI'
import Input from '@/components/UI/Input'
import StatusLine from '@/components/UI/StatusLine'
import Notation from '@/components/UI/Notation'
import { ToggleGroup, ToggleGroupItem } from '@/components/UI/ToggleGroup'
import { getLevel } from '@/engine/levels'
import { LEVEL_TEXT } from '@/engine/levelText'
import CoachSays from '@/features/coach/CoachSays'
import CoachSetup from '@/features/coach/CoachSetup'
import GameSummary from '@/features/coach/GameSummary'
import LichessImport from '@/features/coach/LichessImport'
import OpeningNote from '@/features/coach/OpeningNote'
import QualityLegend from '@/features/coach/QualityLegend'
import ShareDiagram from '@/features/share/ShareDiagram'
import { COACH_MESSAGES } from '@/features/coach/messages'
import { useCoachPageState } from '@/features/coach/useCoachPageState'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { cn } from '@/utils/cn'
import { moveNumberIn } from '@/utils/notation'

/** The head of each block in the panel: capitals, as a paper heads a column. */
const PANEL_HEAD = 'text-kicker font-semibold uppercase'

/**
 * Coach mode: a game against an opponent, with a coach who comments on every
 * move and stops the game on a mistake. Beside it, free analysis moves both
 * sides. Either way: evaluation bar, best-move arrow, a grade per move,
 * progressive hints, an end-of-game summary and a move-by-move replay.
 *
 * Laid out as the newsprint column: the diagram and its gauge, and beside them
 * the panel, ruled off, its blocks headed in capitals and the hints boxed as
 * an aside.
 *
 * All of the orchestration lives in useCoachPageState; this file is the view.
 */
export default function CoachPage() {
  const paths = usePaths()
  const coach = useCoachPageState()
  const t = useMessages(COACH_MESSAGES)
  const levels = useMessages(LEVEL_TEXT)
  const navigate = useNavigate()
  const { game, analysis } = coach
  const resume = coach.resumeFromMistake

  const inReplay = coach.inReplay
  // The move that led to the position on the board.
  const shownMove = inReplay
    ? coach.replayPly > 0
      ? game.history[coach.replayPly - 1]
      : undefined
    : game.history.at(-1)
  const statusLabel = coach.statusLabel
  const isVersus = coach.mode === 'game'
  const hasMoved = game.history.length > 0
  // What the coach says when it has no move to speak of.
  const idle = inReplay
    ? coach.replayPly > 0
      ? t.says.looking
      : t.says.review
    : !isVersus
      ? hasMoved
        ? t.says.looking
        : t.says.freeAnalysis
      : coach.isSettingUp
        ? t.says.welcome
        : coach.canTakeBack
          ? t.says.looking
          : t.says.firstMove

  return (
    <div>
      <PageHeader
        glyph="♞"
        title={t.title}
        subtitle={t.subtitle}
        actions={
          coach.hasFailed ? (
            // Said in the rubric, with the way out beside it: left on
            // "loading", the page would wait for an engine that is not coming.
            <span className="inline-flex items-center gap-3">
              <StatusLine alert>{t.engineFailed}</StatusLine>
              <Button variant="secondary" size="sm" onClick={coach.retryEngines}>
                {t.retry}
              </Button>
            </span>
          ) : analysis.isAnalyzing ? (
            <StatusLine busy>{t.analysing}</StatusLine>
          ) : analysis.isReady ? (
            <StatusLine>{t.engineReady}</StatusLine>
          ) : (
            <StatusLine busy>{t.loadingEngine}</StatusLine>
          )
        }
      />

      {/* Two columns on a wide screen. On a phone they dissolve into one, where
          the coach's word comes straight under the board: the game stops on it,
          and below the keyboard field it was off the screen. */}
      <div className={cn('flex flex-col gap-y-8', PLAY_COLUMNS)}>
        {/* self-start keeps the gauge tied to the board height instead of
            stretching to the (taller) side panel as the move list grows; the
            controls sit below the two, so the gauge does not stretch down
            beside them either. On a phone the gauge lies across the top of
            the board. */}
        <div className="contents w-full max-w-[600px] self-start lg:block lg:max-w-none lg:pr-12">
          <div className="order-1 mx-auto flex w-full max-w-[600px] flex-col gap-4 sm:flex-row sm:gap-3.5 lg:max-w-none">
            <EvalBar evaluation={coach.insight.eval} orientation={coach.orientation} />
            <div className="min-w-0 flex-1">
              <ChessBoard
                fen={coach.viewFen}
                turn={game.turn}
                orientation={coach.orientation}
                interactive={coach.canPlay}
                onMove={coach.play}
                getLegalTargets={game.getLegalTargets}
                isPromotion={game.isPromotion}
                lastMove={coach.viewLastMove}
                checkSquare={inReplay ? null : game.checkSquare}
                arrows={coach.arrows}
                moves={inReplay ? game.history.slice(0, coach.replayPly) : game.history}
              />
            </div>
          </div>
          <div className="order-3 mx-auto w-full max-w-[600px] lg:max-w-none">
            <BoardControls>
              <MoveInput
                fen={game.fen}
                turn={game.turn}
                enabled={coach.canPlay}
                onMove={coach.play}
                getLegalTargets={game.getLegalTargets}
                isPromotion={game.isPromotion}
                idleMessage={
                  inReplay ? t.inReview : game.status.isOver ? t.gameOver : coach.statusLabel
                }
              />
            </BoardControls>
          </div>
        </div>

        <div className="contents gap-[22px] lg:flex lg:flex-col lg:border-l lg:border-ink/30 lg:pl-11">
          {game.status.isOver && !inReplay && (
            <div className="order-2">
              <GameSummary summary={analysis.summary} statusLabel={statusLabel} />
            </div>
          )}

          {!inReplay && (
            <div className="order-4 lg:order-2">
              <ToggleGroup
                type="single"
                value={coach.mode}
                // The coach is in one mode or the other. Radix would let the
                // chosen one be pressed off, leaving neither.
                onValueChange={(next) => {
                  if (next) coach.selectMode(next as 'game' | 'analysis')
                }}
                aria-label={t.modeLabel}
                className="flex-nowrap"
              >
                {(['game', 'analysis'] as const).map((value) => (
                  <ToggleGroupItem key={value} value={value}>
                    {t.modes[value]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>

              {coach.mode === 'analysis' && (
                <div className="mt-4">
                  <label htmlFor="fen-input" className="text-caption font-semibold">
                    {t.fenLabel}
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <Input
                      id="fen-input"
                      value={coach.fenInput}
                      onChange={(event) => coach.setFenInput(event.target.value)}
                      onKeyDown={(event) => event.key === 'Enter' && coach.loadFen()}
                      placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
                      aria-invalid={coach.fenError ? true : undefined}
                      aria-describedby={coach.fenError ? 'fen-error' : undefined}
                      className="min-w-0 flex-1 text-caption"
                    />
                    <Button onClick={coach.loadFen}>{t.load}</Button>
                  </div>
                  {coach.fenError && (
                    <p id="fen-error" className="mt-1.5 text-caption text-rubric">
                      {coach.fenError}
                    </p>
                  )}
                  <LichessImport />
                </div>
              )}
            </div>
          )}

          <div className="order-2 flex flex-col gap-[22px]">
            <CoachSays
              comment={coach.comment}
              idle={coach.cannotJudge ? t.says.cannotJudge : idle}
              isBestShown={coach.isBestShown}
              decision={
                coach.isHolding && !inReplay
                  ? {
                      takeBack: coach.takeBack,
                      showBest: coach.revealBest,
                      playOn: coach.playOn,
                    }
                  : null
              }
            />

            {coach.isSettingUp && (
              <CoachSetup
                color={coach.playerColor}
                onColor={coach.chooseColor}
                levelId={coach.levelId}
                onLevel={coach.setLevelId}
                onStart={coach.startGame}
              />
            )}
          </div>

          <div className="order-5 flex flex-col gap-[22px]">
            {!game.status.isOver && (
              <section aria-labelledby="t-state" className={PANEL_PART}>
                <h2 id="t-state" className={PANEL_HEAD}>
                  {t.state}
                </h2>
                {/* A check needs answering, so it is set as an alert; the
                    rest of the time the state is a line of italic. Both sit in
                    one live region that stays put, so a screen reader hears a
                    check arrive as it hears the turn change: a line swapped for
                    a tag outside one was never said. */}
                <div role="status" className={coach.statusTone === 'alert' ? 'mt-2' : 'mt-1'}>
                  {coach.statusTone === 'alert' ? (
                    <Tag tone="alert">{statusLabel}</Tag>
                  ) : (
                    <p className="text-body italic">{statusLabel}</p>
                  )}
                </div>
                {isVersus && !coach.isSettingUp && (
                  <p className="text-caption text-ink-soft">
                    {t.setup.facing(levels[coach.levelId].label, getLevel(coach.levelId).elo)}
                  </p>
                )}
              </section>
            )}

            {coach.opening && (
              <OpeningNote reading={coach.opening} sanMoves={coach.viewMoves.map((m) => m.san)} />
            )}

            <section aria-labelledby="t-moves" className={PANEL_PART}>
              <div className="mb-1 flex items-center justify-between gap-4">
                <h2 id="t-moves" className={PANEL_HEAD}>
                  {t.movesPlayed}
                </h2>
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={coach.toggleArrow}
                  aria-pressed={coach.showArrow}
                >
                  {coach.showArrow ? t.hideArrow : t.showArrow}
                </Button>
              </div>
              <MoveHistory
                moves={game.sanHistory}
                startFen={game.history[0]?.before}
                qualities={analysis.qualities}
                activeIndex={inReplay ? coach.replayPly - 1 : undefined}
              />
              <div className="mt-3">
                <QualityLegend />
              </div>
            </section>

            {inReplay ? (
              <section aria-labelledby="t-replay" className={PANEL_PART}>
                <h2 id="t-replay" className={cn(PANEL_HEAD, 'mb-2')}>
                  {t.replay}
                </h2>
                <div className="flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t.toStart}
                    disabled={coach.replayPly === 0}
                    onClick={coach.goToStart}
                  >
                    «
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t.previous}
                    disabled={coach.replayPly === 0}
                    onClick={coach.stepBack}
                  >
                    ‹
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t.next}
                    disabled={coach.replayPly >= coach.lastPly}
                    onClick={coach.stepForward}
                  >
                    ›
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t.toEnd}
                    disabled={coach.replayPly >= coach.lastPly}
                    onClick={coach.goToEnd}
                  >
                    »
                  </Button>
                  <Button variant="quiet" size="sm" className="ml-auto" onClick={coach.exitReplay}>
                    {t.leave}
                  </Button>
                </div>
                <p className="mt-2 text-caption italic text-ink-soft">
                  {t.ply(coach.replayPly, coach.lastPly)}
                </p>
                {resume && (
                  <div className="mt-3">
                    <Button size="sm" onClick={() => navigate(paths.battle, { state: { resume } })}>
                      {t.replayBefore}
                    </Button>
                    <p className="mt-1.5 text-caption italic text-ink-soft">
                      {t.takeUp.before}
                      {moveNumberIn(resume.fen)}
                      <Notation san={resume.san} />
                      {t.takeUp.after}
                    </p>
                  </div>
                )}
              </section>
            ) : (
              <>
                {coach.canAskHint && (
                  <section className={PANEL_PART}>
                    <h2 className={cn(PANEL_HEAD, 'mb-2.5')}>{t.hints}</h2>
                    {coach.hintLevel === 0 ? (
                      <p className="text-caption italic text-ink-soft">{t.hintsIntro}</p>
                    ) : (
                      <HintList hints={coach.hintMessages.slice(0, coach.hintLevel)} />
                    )}
                    <Button
                      variant="quiet"
                      size="sm"
                      className="mt-1.5"
                      disabled={!coach.canRevealHint}
                      onClick={coach.revealHint}
                    >
                      {coach.hintLevel === 0
                        ? t.askHint
                        : coach.hintLevel >= coach.maxHintLevel
                          ? t.fullHint
                          : t.nextHint}
                    </Button>
                  </section>
                )}

                <div
                  className={cn(
                    PANEL_PART,
                    'grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2.5',
                  )}
                >
                  {/* While the game is held, the coach offers this itself. */}
                  {!coach.isHolding && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={coach.takeBack}
                      disabled={!coach.canTakeBack}
                    >
                      {t.undo}
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={coach.newGame}>
                    {t.newGame}
                  </Button>
                  <Button variant="quiet" size="sm" onClick={coach.flipBoard}>
                    {t.flip}
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={game.sanHistory.length === 0}
                    onClick={coach.enterReplay}
                  >
                    {t.review}
                  </Button>
                </div>
              </>
            )}

            {/* The position on the board, as it is shown: in review, the
                one being looked at. */}
            <ShareDiagram
              request={{
                fen: coach.viewFen,
                orientation: coach.orientation === 'white' ? 'w' : 'b',
                lastMove: shownMove ? { san: shownMove.san, before: shownMove.before } : null,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
