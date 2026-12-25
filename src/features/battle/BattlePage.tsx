import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BOARD_COLUMN, PANEL, PANEL_PART, PLAY_GRID } from '@/components/Board/playLayout'
import { BlindBoard, BoardControls, ChessBoard, MoveHistory, MoveInput } from '@/components/Board'
import { Box, Button, PageHeader } from '@/components/UI'
import Seal from '@/components/UI/Seal'
import StatusLine from '@/components/UI/StatusLine'
import BattleSetup from '@/features/battle/BattleSetup'
import ClockDisplay from '@/features/battle/ClockDisplay'
import { readResume } from '@/features/battle/resume'
import { useBattleGame, type BattleConfig } from '@/features/battle/useBattleGame'
import { usePaths } from '@/i18n/paths'
import { ownGame, useSavedBattle } from '@/store/savedGames'
import { useProgressionStore } from '@/store/useProgressionStore'
import { describeStatus } from '@/utils/chess'
import { readSavedBattle } from '@/utils/readSavedGame'
import { LEVEL_TEXT } from '@/engine/levelText'
import { BATTLE_MESSAGES } from '@/features/battle/messages'
import { useLocale, useMessages } from '@/i18n/locale'

/**
 * Battle mode: play Stockfish at one of five calibrated
 * levels, with your chosen colour and an optional clock.
 */
export default function BattlePage() {
  const paths = usePaths()
  const battle = useBattleGame()
  const navigate = useNavigate()
  const location = useLocation()
  const { game, clock, level, playerColor, phase, result } = battle
  const locale = useLocale()
  const t = useMessages(BATTLE_MESSAGES)
  const levels = useMessages(LEVEL_TEXT)
  const levelName = t.levelName(level.id, levels[level.id].label)

  // A position taken up from the coach. It stays offered after the game, so
  // "Nouvelle partie" means another try at the same moment, until the player
  // drops it for the opening position.
  const [resume, setResume] = useState(() => readResume(location.state))
  const dropResume = () => {
    setResume(null)
    // Out of the history entry too, or a reload would bring it back.
    navigate(paths.battle, { replace: true, state: null })
  }
  // Whether the game on the board started from a resume: such a game is
  // practice, and starting from a won position must not earn a win.
  const [isResumed, setIsResumed] = useState(false)
  // A blindfold game hides the board until it ends. A glance is allowed — it
  // is training, not an exam — and is put away again with the same button.
  const [isBlindfold, setIsBlindfold] = useState(false)
  const [peeking, setPeeking] = useState(false)
  const sitDown = (config: BattleConfig) => {
    setIsResumed(config.startFen !== undefined)
    setIsBlindfold(config.blindfold === true)
    setPeeking(false)
  }
  const start = (config: BattleConfig) => {
    sitDown(config)
    battle.start(config)
  }
  const kept = useSavedBattle(ownGame)
  const saved = useMemo(() => (phase === 'setup' ? readSavedBattle(kept) : null), [phase, kept])
  const boardHidden = isBlindfold && phase === 'playing' && !peeking

  // Stamped the moment the game ends, so reviewing it later does not move it.
  const endedAt = useRef<string | null>(null)
  useEffect(() => {
    if (result && endedAt.current === null) endedAt.current = new Date().toISOString()
    if (!result) endedAt.current = null
  }, [result])
  const recordBattle = useProgressionStore((state) => state.recordBattle)

  // Award XP once, when the game ends.
  const recorded = useRef(false)
  useEffect(() => {
    if (phase !== 'over') {
      recorded.current = false
      return
    }
    if (recorded.current || !result) return
    recorded.current = true
    if (isResumed) return
    recordBattle({
      outcome: result.outcome,
      byCheckmate: game.status.reason === 'checkmate',
      levelId: level.id,
      blindfold: isBlindfold,
    })
  }, [phase, result, game.status.reason, level.id, recordBattle, isResumed, isBlindfold])

  const stalled = !battle.isThinking && battle.isEngineStalled && phase === 'playing'
  const playerLabel = t.you[playerColor]
  const engineLabel = t.engine[playerColor === 'w' ? 'b' : 'w']
  const playerMs = playerColor === 'w' ? clock.whiteMs : clock.blackMs
  const engineMs = playerColor === 'w' ? clock.blackMs : clock.whiteMs

  if (phase === 'setup') {
    return (
      <div>
        <PageHeader
          glyph="♜"
          title={t.title}
          subtitle={resume ? t.resumeSubtitle : t.setupSubtitle}
        />
        <BattleSetup
          // Remounted when the resume changes, so its level is the one it brings.
          key={resume ? resume.fen : 'opening'}
          onStart={start}
          saved={saved?.config}
          onContinue={() => {
            if (!saved) return
            sitDown(saved.config)
            battle.continueGame(saved)
          }}
          disabled={!battle.isEngineReady}
          resume={resume}
          onDropResume={dropResume}
          engineFailed={battle.isEngineFailed}
          onRetry={battle.retryEngine}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        glyph="♜"
        title={t.title}
        subtitle={t.gameSubtitle(`${levelName} (~${level.elo} Elo)`, isResumed, isBlindfold)}
        actions={
          // One status line whatever it says, so a screen reader hears each
          // change, the stall included.
          <StatusLine busy={battle.isThinking} alert={stalled}>
            {battle.isThinking
              ? t.thinking
              : stalled
                ? t.stalled
                : describeStatus(game.status, game.turn, locale)}
          </StatusLine>
        }
      />

      <div className={PLAY_GRID}>
        <div className={BOARD_COLUMN}>
          {boardHidden ? (
            <BlindBoard moves={game.history} turn={game.turn} />
          ) : (
            <ChessBoard
              fen={game.fen}
              turn={game.turn}
              orientation={playerColor === 'w' ? 'white' : 'black'}
              interactive={phase === 'playing' && game.turn === playerColor}
              onMove={battle.playerMove}
              getLegalTargets={game.getLegalTargets}
              isPromotion={game.isPromotion}
              lastMove={game.lastMove}
              checkSquare={game.checkSquare}
              moves={game.history}
            />
          )}
          <BoardControls>
            <MoveInput
              fen={game.fen}
              turn={game.turn}
              enabled={phase === 'playing' && game.turn === playerColor}
              onMove={battle.playerMove}
              getLegalTargets={game.getLegalTargets}
              isPromotion={game.isPromotion}
              idleMessage={phase === 'playing' ? t.notYourTurn : t.gameOver}
            />
          </BoardControls>
          {isBlindfold && phase === 'playing' && (
            <Button
              variant="quiet"
              size="sm"
              className="mt-3"
              aria-pressed={peeking}
              onClick={() => setPeeking((shown) => !shown)}
            >
              {peeking ? t.hideBoard : t.peekBoard}
            </Button>
          )}
        </div>

        <div className={PANEL}>
          {result && (
            <Box className="flex flex-col gap-4 px-5 py-4">
              <div className="flex items-center gap-4">
                <Seal tone={result.outcome === 'win' ? 'ink' : 'plain'}>♚</Seal>
                <div className="min-w-0">
                  <h2 className="text-caption italic text-ink-soft">{t.finished}</h2>
                  <p className="text-lead font-semibold">{t.outcomes[result.outcome]}</p>
                  <p className="text-body">{t.endings[result.ending]}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  size="sm"
                  disabled={game.sanHistory.length === 0}
                  onClick={() =>
                    // The colour travels with the game: the coach grades only
                    // the side the player actually chose, never the engine's.
                    navigate(paths.coach, {
                      state: {
                        pgn: game.pgn,
                        playerColor,
                        // The level and the result travel too: 60% against
                        // Maître and 60% against Novice are not the same 60%.
                        // Not for a resumed game: it is practice, and the
                        // coach would record it as a battle played.
                        ...(isResumed ? {} : { levelLabel: level.label, outcome: result?.outcome }),
                        // The level alone always does, for taking it up again.
                        levelId: level.id,
                      },
                    })
                  }
                >
                  {t.analyse}
                </Button>
                <Button variant="secondary" size="sm" onClick={battle.backToSetup}>
                  {t.newGame}
                </Button>
              </div>
            </Box>
          )}

          <div className="flex flex-col gap-[22px]">
            {clock.enabled && (
              <div className="flex flex-col gap-2">
                <ClockDisplay
                  label={engineLabel}
                  ms={engineMs}
                  isActive={clock.active !== null && clock.active !== playerColor}
                />
                <ClockDisplay
                  label={playerLabel}
                  ms={playerMs}
                  isActive={clock.active === playerColor}
                />
              </div>
            )}

            <section aria-labelledby="t-moves" className={PANEL_PART}>
              <h2 id="t-moves" className="mb-1 text-kicker font-semibold uppercase">
                {t.movesPlayed}
              </h2>
              <MoveHistory moves={game.sanHistory} startFen={game.history[0]?.before} />
            </section>

            {/* Only while a game is still on: once it has a verdict, the card
                above says so, and two panels offering a new game is one too
                many. */}
            {battle.isEngineStalled && phase === 'playing' && (
              <div className="flex flex-col gap-2">
                <p className="text-caption italic text-ink-soft">{t.stalledBody}</p>
                <Button variant="secondary" size="sm" onClick={battle.backToSetup}>
                  {t.newGame}
                </Button>
              </div>
            )}

            {phase === 'playing' && (
              <div className={PANEL_PART}>
                <Button variant="secondary" size="sm" onClick={battle.resign}>
                  {t.resign}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
