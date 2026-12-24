import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import BoardControls from '@/components/Board/BoardControls'
import { Box, Button, PageHeader, Tag } from '@/components/UI'
import Alert from '@/components/UI/Alert'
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
        <PageHeader title={t.title} subtitle={t.setupSubtitle(ROUND_MS / 1000, STARTING_LIVES)} />
        <Box className="mx-auto flex max-w-2xl flex-col gap-4">
          <h2 className={PANEL_HEAD}>{t.chooseChampion}</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {CHAMPIONS.map((champion) => (
              <button
                key={champion}
                type="button"
                onClick={() => startRound(champion)}
                className="flex items-start gap-3.5 border border-ink/30 p-3 text-left transition-colors hover:border-ink"
              >
                <span
                  aria-hidden="true"
                  className="w-10 shrink-0 text-center font-figurine text-[2.25rem] leading-none"
                >
                  {GLYPHS[champion]}
                </span>
                <span>
                  <span className="block text-heading font-semibold">
                    {t.champions[champion].name}
                  </span>
                  <span className="block text-caption">{t.champions[champion].moves}</span>
                  <span className="mt-1 block text-caption italic text-ink-soft">
                    {t.record(personalBest(scoreboard, champion))}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </Box>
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
        <PageHeader title={t.title} subtitle={t.overSubtitle} />
        <Box className="mx-auto flex max-w-xl flex-col gap-4">
          <BoxScore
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

          <div>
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

          <div className="flex flex-wrap gap-2.5">
            <Button onClick={() => startRound(champion)}>{t.playAgain}</Button>
            <Button variant="secondary" onClick={game.reset}>
              {t.changePiece}
            </Button>
          </div>
        </Box>
      </div>
    )
  }

  const seconds = Math.ceil(game.timeLeftMs / 1000)
  const inDanger = game.threats.length > 0

  return (
    <div>
      <PageHeader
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

      <div className="grid gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div className="mx-auto w-full max-w-[600px] self-start lg:pr-12">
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

        <div className="flex flex-col gap-[22px] lg:border-l lg:border-ink/30 lg:pl-11">
          <BoxScore
            figures={[
              { label: t.time, value: t.seconds(seconds), urgent: seconds <= 10 },
              { label: t.score, value: String(game.score) },
              { label: t.captures, value: String(game.captures) },
              { label: t.combo, value: game.combo > 1 ? `×${game.combo}` : '—' },
            ]}
          />

          <div className="flex items-baseline justify-between">
            <span className={PANEL_HEAD}>{t.lives}</span>
            <span aria-label={t.livesLeft(game.lives)} className="text-heading">
              {'♥'.repeat(Math.max(0, game.lives))}
              <span className="text-ink/20">
                {'♥'.repeat(Math.max(0, STARTING_LIVES - game.lives))}
              </span>
            </span>
          </div>

          <p className="text-caption italic text-ink-soft">{t.howTo}</p>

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
