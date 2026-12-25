import { useState } from 'react'
import { BOARD_COLUMN, PANEL, PANEL_PART, PLAY_GRID } from '@/components/Board/playLayout'
import { BoardControls, ChessBoard, MoveInput } from '@/components/Board'
import { Button, Tag } from '@/components/UI'
import Seal from '@/components/UI/Seal'
import StatusLine from '@/components/UI/StatusLine'
import { ENDGAMES, type Endgame } from '@/features/puzzle/endgames'
import PuzzleHeader from '@/features/puzzle/PuzzleHeader'
import SideBox from '@/features/puzzle/SideBox'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import { HOLD_MOVES, useEndgameSession, type Verdict } from '@/features/puzzle/useEndgameSession'
import { useProgressionStore } from '@/store/useProgressionStore'
import { describeStatus } from '@/utils/chess'
import { cn } from '@/utils/cn'
import { useLocale, useMessages } from '@/i18n/locale'

const PANEL_HEAD = 'text-kicker font-semibold uppercase'

type EndgameText = (typeof PUZZLE_MESSAGES)['fr']['endgames']

/** How the endgame ended, in the reader's language. */
function endingText(t: EndgameText, verdict: Verdict): string {
  switch (verdict.ending) {
    case 'draw-held':
    case 'draw-thrown':
      return t.endings[verdict.ending](t.draws[verdict.draw ?? 'draw'])
    case 'moves-held':
      return t.endings['moves-held'](HOLD_MOVES)
    default:
      return t.endings[verdict.ending]()
  }
}

/** The list: each endgame, its goal, and whether it is mastered. */
function EndgameList({
  mastered,
  onChoose,
}: {
  mastered: readonly string[]
  onChoose: (endgame: Endgame) => void
}) {
  const count = ENDGAMES.filter((endgame) => mastered.includes(endgame.id)).length
  const text = useMessages(PUZZLE_MESSAGES)
  const t = text.endgames
  return (
    <div>
      <PuzzleHeader subtitle={t.listSubtitle(count, ENDGAMES.length)} />
      <ol className="grid grid-cols-2 gap-x-5 gap-y-7 sm:gap-x-7 md:grid-cols-3">
        {ENDGAMES.map((endgame) => {
          const isMastered = mastered.includes(endgame.id)
          return (
            <li key={endgame.id}>
              <button
                type="button"
                onClick={() => onChoose(endgame)}
                className="group flex w-full flex-col gap-3 text-left sm:flex-row sm:gap-3.5"
              >
                <Seal tone={isMastered ? 'ink' : 'dashed'}>{endgame.glyph}</Seal>
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug transition-colors group-hover:text-rubric">
                    {t.text[endgame.id]?.title}
                  </span>
                  <span className="block text-caption text-ink-soft">{t.goals[endgame.goal]}</span>
                  <span
                    className={cn(
                      'block text-caption',
                      isMastered ? 'font-semibold' : 'italic text-ink-soft',
                    )}
                  >
                    {isMastered && (
                      <span aria-hidden="true" className="font-figurine">
                        ✓{' '}
                      </span>
                    )}
                    {isMastered ? t.mastered : t.toWork}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** One endgame on the board, against the engine. */
function EndgameBoard({ endgame, onBack }: { endgame: Endgame; onBack: () => void }) {
  const session = useEndgameSession(endgame)
  const locale = useLocale()
  const text = useMessages(PUZZLE_MESSAGES)
  const t = text.endgames
  const words = t.text[endgame.id]
  const { game, player, status } = session
  const playing = status === 'playing'
  const yourTurn = playing && game.turn === player && !session.isThinking

  return (
    <div>
      <PuzzleHeader
        subtitle={words?.title}
        actions={
          <StatusLine busy={session.isThinking || !session.isEngineReady}>
            {!session.isEngineReady
              ? t.loadingEngine
              : session.isThinking
                ? t.thinking
                : describeStatus(game.status, game.turn, locale)}
          </StatusLine>
        }
      />
      <div className={PLAY_GRID}>
        <div className={BOARD_COLUMN}>
          <ChessBoard
            fen={game.fen}
            turn={game.turn}
            orientation={player === 'w' ? 'white' : 'black'}
            interactive={yourTurn}
            onMove={session.playerMove}
            getLegalTargets={game.getLegalTargets}
            isPromotion={game.isPromotion}
            lastMove={game.lastMove}
            checkSquare={game.checkSquare}
            moves={game.history}
          />
          <BoardControls>
            <MoveInput
              fen={game.fen}
              turn={game.turn}
              enabled={yourTurn}
              onMove={session.playerMove}
              getLegalTargets={game.getLegalTargets}
              isPromotion={game.isPromotion}
              idleMessage={playing ? t.notYourTurn : t.over}
            />
          </BoardControls>
        </div>

        <div className={PANEL}>
          <SideBox side={player}>
            <h2 className={PANEL_HEAD}>{t.goalHeading}</h2>
            <p className="mt-1 text-body">
              {t.goal(player, t.goals[endgame.goal], endgame.goal === 'hold' ? HOLD_MOVES : null)}
            </p>
            {endgame.goal === 'hold' && playing && (
              <p className="mt-1 text-caption italic text-ink-soft">
                {t.held(Math.min(session.playerMoves, HOLD_MOVES), HOLD_MOVES)}
              </p>
            )}
          </SideBox>

          <section className={PANEL_PART}>
            <h2 className={cn(PANEL_HEAD, 'mb-2')}>{t.principle}</h2>
            <p className="text-body">{words?.principle}</p>
          </section>

          {!playing && (
            <div role="status" className="flex flex-col items-start gap-2">
              <Tag tone={status === 'won' ? 'ink' : 'alert'}>
                {status === 'won' ? t.masteredTag : t.notYet}
              </Tag>
              <p className="text-body italic">
                {session.verdict && endingText(t, session.verdict)}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <Button size="sm" variant={playing ? 'secondary' : 'primary'} onClick={session.restart}>
              {playing ? t.restart : t.replay}
            </Button>
            <Button size="sm" variant="quiet" onClick={onBack}>
              {t.all}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * The endgames to know: a list, then each one played against the engine until
 * it is won or held. The engine boots only once an endgame is opened.
 */
export default function EndgamesView() {
  const mastered = useProgressionStore((state) => state.puzzleProgress.endgamesMastered)
  const [current, setCurrent] = useState<Endgame | null>(null)

  if (!current) return <EndgameList mastered={mastered} onChoose={setCurrent} />
  return <EndgameBoard key={current.id} endgame={current} onBack={() => setCurrent(null)} />
}
