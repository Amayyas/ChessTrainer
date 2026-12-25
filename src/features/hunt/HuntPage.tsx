import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BOARD_COLUMN,
  PANEL,
  PANEL_BESIDE,
  PANEL_PART,
  PLAY_GRID,
} from '@/components/Board/playLayout'
import BoardControls from '@/components/Board/BoardControls'
import { Button, PageHeader, Tag } from '@/components/UI'
import Alert from '@/components/UI/Alert'
import Seal from '@/components/UI/Seal'
import BoxScore from '@/components/UI/BoxScore'
import { INLINE_LINK } from '@/components/UI/link'
import HuntBoard from '@/features/hunt/HuntBoard'
import SquareInput from '@/features/hunt/SquareInput'
import type { ChampionType } from '@/features/hunt/board'
import { HUNT_MESSAGES } from '@/features/hunt/messages'
import {
  ROUND_MS,
  STARTING_LIVES,
  addScore,
  encouragement,
  personalBest,
} from '@/features/hunt/scoring'
import { useHuntGame } from '@/features/hunt/useHuntGame'
import { supabase } from '@/lib/supabase'
import { usePaths } from '@/i18n/paths'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'
import { cn } from '@/utils/cn'
import { useLocale, useMessages } from '@/i18n/locale'
import { formatDate } from '@/utils/format'

const CHAMPIONS: ChampionType[] = ['q', 'r', 'b', 'n']
const GLYPHS: Record<ChampionType, string> = { q: '♛', r: '♜', b: '♝', n: '♞' }

const PANEL_HEAD = 'text-kicker font-semibold uppercase'

/**
 * Piece Hunt: capture as many enemies as possible in sixty
 * seconds with a single champion, without being taken.
 */
export default function HuntPage() {
  const paths = usePaths()
  const locale = useLocale()
  const t = useMessages(HUNT_MESSAGES)
  const game = useHuntGame()
  // Held in the progression store rather than a localStorage key of its own, so
  // the board follows the account instead of the browser.
  const scoreboard = useProgressionStore((state) => state.huntScores)
  const setScoreboard = useProgressionStore((state) => state.setHuntScores)
  const recordHunt = useProgressionStore((state) => state.recordHunt)
  const session = useAuthStore((state) => state.session)

  // The server's own handle on the round in progress. It is opened when play
  // starts, so the submission below can be checked against how long the round
  // actually lasted rather than against the two numbers it reports.
  const roundId = useRef<string | null>(null)
  // 'none' when no round was asked for: a guest, or a session restored only
  // after play began. Opening one late would understate how long it lasted.
  const [roundStatus, setRoundStatus] = useState<'none' | 'opening' | 'open' | 'failed'>('none')

  const startRound = useCallback(
    (champion: ChampionType) => {
      roundId.current = null
      setRoundStatus('none')
      game.start(champion)
      const client = supabase
      if (!client || !session) return // a guest plays, nothing is filed
      setRoundStatus('opening')
      void client.rpc('start_hunt_round').then(({ data, error }) => {
        if (error || typeof data !== 'string') {
          console.error('[hunt] could not open the round:', error?.message ?? 'no round id')
          setRoundStatus('failed')
          return
        }
        roundId.current = data
        setRoundStatus('open')
      })
    },
    [game, session],
  )

  // Record the round once, when it ends.
  const recorded = useRef(false)
  // The best from before this round: `scoreboard` gains the fresh score
  // asynchronously, so reading it directly would flash a stale record and the
  // wrong encouragement on the first frame of the results screen.
  const bestBeforeRound = useRef(0)
  useEffect(() => {
    if (game.phase !== 'over') {
      recorded.current = false
      return
    }
    if (recorded.current || !game.champion) return
    recorded.current = true
    bestBeforeRound.current = personalBest(scoreboard, game.champion)
    recordHunt({ score: game.score, captures: game.captures, champion: game.champion })
    setScoreboard((board) =>
      addScore(board, {
        champion: game.champion!,
        score: game.score,
        captures: game.captures,
        playedAt: new Date().toISOString(),
      }),
    )
  }, [game.phase, game.champion, game.score, game.captures, scoreboard, setScoreboard, recordHunt])

  // Submitting to the worldwide table is tracked apart from the local record,
  // and only once the round is over and its server round is open. A refused
  // score keeps its round open on the server, so it can be sent again as is.
  const [filing, setFiling] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  const submitScore = useCallback(() => {
    const client = supabase
    const round = roundId.current
    if (!client || !round || !game.champion) return
    setFiling('sending')
    // Through the database function rather than a direct insert: the client can
    // no longer write to `scores` at all, so the round is checked against what
    // the rules allow before it reaches the leaderboard. The author comes from
    // the session on the server side, never from here.
    void client
      .rpc('submit_hunt_score', {
        p_round: round,
        p_piece: game.champion,
        p_score: game.score,
        p_captures: game.captures,
      })
      .then(({ error }) => {
        if (error) console.error('[hunt] score submission refused:', error.message)
        setFiling(error ? 'failed' : 'sent')
      })
  }, [game.champion, game.score, game.captures])

  useEffect(() => {
    if (game.phase !== 'over') {
      setFiling('idle')
      return
    }
    if (filing !== 'idle' || !session || game.score <= 0 || roundStatus !== 'open') return
    submitScore()
  }, [game.phase, game.score, session, roundStatus, filing, submitScore])

  // A signed-in player's round that the server never opened: its score cannot
  // be filed, and the player would otherwise believe it was.
  const unfiled =
    game.phase === 'over' &&
    !!session &&
    game.score > 0 &&
    (roundStatus === 'failed' || roundStatus === 'none')

  if (game.phase === 'setup') {
    return (
      <div>
        <PageHeader
          glyph="♟"
          title={t.title}
          subtitle={t.setupSubtitle(ROUND_MS / 1000, STARTING_LIVES)}
        />
        <h2 className={cn(PANEL_HEAD, 'mb-5')}>{t.chooseChampion}</h2>
        <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {CHAMPIONS.map((champion) => (
            <button
              key={champion}
              type="button"
              onClick={() => startRound(champion)}
              className="group flex items-start gap-3.5 border-t border-ink pt-4 text-left lg:flex-col"
            >
              <Seal
                tone="plain"
                className="transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-paper lg:size-24 lg:pt-3 lg:text-[3.75rem]"
              >
                {GLYPHS[champion]}
              </Seal>
              <span>
                <span className="block text-heading font-semibold">
                  {t.champions[champion].name}
                </span>
                <span className="block text-caption text-ink-soft">
                  {t.champions[champion].moves}
                </span>
                <span className="mt-1 block text-caption font-semibold">
                  {t.record(personalBest(scoreboard, champion))}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const champion = game.champion!

  if (game.phase === 'over') {
    const rows = scoreboard[champion] ?? []
    const previousBest = bestBeforeRound.current
    const displayedBest = Math.max(previousBest, game.score)
    return (
      <div>
        <PageHeader glyph="♟" title={t.title} subtitle={t.overSubtitle} />
        <div className={PLAY_GRID}>
          <div className="flex flex-col gap-6 lg:pr-12">
            <BoxScore
              phoneColumns={3}
              figures={[
                { label: t.score, value: String(game.score) },
                { label: t.captures, value: String(game.captures) },
                { label: t.best, value: String(displayedBest) },
              ]}
            />

            <p className="text-body italic">
              {t.encouragements[encouragement(game.score, previousBest, game.captures)]}
            </p>

            {filing === 'failed' && (
              <>
                <Alert>{t.sendFailed}</Alert>
                <div>
                  <Button variant="secondary" size="sm" onClick={submitScore}>
                    {t.retrySend}
                  </Button>
                </div>
              </>
            )}

            {unfiled && <Alert>{t.unfiled}</Alert>}

            {!session && game.score > 0 && (
              <p className="text-caption">
                {t.guestBefore}
                <Link to={paths.register} className={INLINE_LINK}>
                  {t.guestLink}
                </Link>
                {t.guestAfter}
              </p>
            )}

            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => startRound(champion)}>{t.playAgain}</Button>
              <Button variant="secondary" onClick={game.reset}>
                {t.changePiece}
              </Button>
            </div>
          </div>

          <div className={PANEL_BESIDE}>
            <h2 className={cn(PANEL_HEAD, 'mb-2')}>{t.bestScores(t.champions[champion].name)}</h2>
            {rows.length === 0 ? (
              <p className="text-caption italic text-ink-soft">{t.noScore}</p>
            ) : (
              <ol>
                {rows.map((row, index) => (
                  <li
                    key={row.playedAt}
                    className="flex justify-between gap-3 border-t border-ink/30 py-1.5 text-caption first:border-t-0"
                  >
                    <span className="text-ink-soft">
                      {index + 1}. {formatDate(row.playedAt, locale)}
                    </span>
                    <span className="tabular-nums lining-nums">
                      {t.scoreRow(row.score, row.captures)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    )
  }

  const seconds = Math.ceil(game.timeLeftMs / 1000)
  const inDanger = game.threats.length > 0

  return (
    <div>
      <PageHeader
        glyph="♟"
        title={t.title}
        subtitle={t.playSubtitle(t.champions[champion].name)}
        actions={
          inDanger ? (
            <Tag tone="alert">{t.inDanger}</Tag>
          ) : (
            <Tag tone="muted">{t.champions[champion].tagline}</Tag>
          )
        }
      />

      <div className={PLAY_GRID}>
        <div className={BOARD_COLUMN}>
          <HuntBoard
            champion={champion}
            championSquare={game.championSquare}
            enemies={game.enemies}
            moves={game.moves}
            threats={game.threats}
            onMove={game.moveTo}
          />
          <BoardControls>
            <SquareInput
              moves={game.moves}
              championSquare={game.championSquare}
              onMove={game.moveTo}
            />
          </BoardControls>
        </div>

        <div className={PANEL}>
          <BoxScore
            figures={[
              { label: t.time, value: t.seconds(seconds), urgent: seconds <= 10 },
              { label: t.score, value: String(game.score) },
              { label: t.captures, value: String(game.captures) },
              { label: t.combo, value: game.combo > 1 ? `×${game.combo}` : '—' },
            ]}
          />

          <div className={cn(PANEL_PART, 'flex items-baseline justify-between')}>
            <span className={PANEL_HEAD}>{t.lives}</span>
            <span aria-label={t.livesLeft(game.lives)} className="text-heading">
              {'♥'.repeat(Math.max(0, game.lives))}
              <span className="text-ink/20">
                {'♥'.repeat(Math.max(0, STARTING_LIVES - game.lives))}
              </span>
            </span>
          </div>

          <p className={cn(PANEL_PART, 'text-caption italic text-ink-soft')}>{t.howTo}</p>

          <div>
            <Button variant="quiet" size="sm" onClick={game.reset}>
              {t.abandon}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
