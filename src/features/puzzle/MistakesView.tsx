import { Chess } from 'chess.js'
import { useState } from 'react'
import { BOARD_COLUMN, PANEL, PLAY_GRID } from '@/components/Board/playLayout'
import { BoardControls, ChessBoard, MoveInput } from '@/components/Board'
import { Box, Button, Tag } from '@/components/UI'
import Notation from '@/components/UI/Notation'
import { isPlayable } from '@/features/puzzle/collectMistakes'
import { duePuzzles, type MistakePuzzle } from '@/features/puzzle/mistakes'
import { dayKey } from '@/features/puzzle/progress'
import { useMistakeSession } from '@/features/puzzle/useMistakeSession'
import { useProgressionStore } from '@/store/useProgressionStore'
import type { Square } from '@/utils/chess'
import PuzzleHeader from '@/features/puzzle/PuzzleHeader'
import SideBox from '@/features/puzzle/SideBox'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import { useLocale, useMessages } from '@/i18n/locale'
import { formatDate } from '@/utils/format'

const PANEL_HEAD = 'text-kicker font-semibold uppercase'
const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }

/** A move's number in the score, from the position it is played in: "12." or "12…". */
function numberIn(fen: string): string {
  const [, turn, , , , fullmove] = fen.split(' ')
  return `${fullmove ?? '1'}${turn === 'b' ? '…' : '.'}`
}

/**
 * A UCI move as SAN, or null when it is not a legal move in `fen`: the list
 * comes back from the server, and a corrupt entry must not break the page.
 */
function sanOf(fen: string, uci: string): string | null {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      .san
  } catch {
    return null
  }
}

const VERDICT_TONES = { right: 'ink', wrong: 'alert', unchecked: 'muted' } as const

function MistakeBoard({ puzzle, onNext }: { puzzle: MistakePuzzle; onNext: () => void }) {
  const session = useMistakeSession(puzzle)
  const t = useMessages(PUZZLE_MESSAGES).mistakes
  const side = puzzle.fen.split(' ')[1] === 'b' ? 'b' : 'w'
  const solving = session.status === 'solving'
  const verdict =
    session.status === 'solving' || session.status === 'checking'
      ? null
      : { tone: VERDICT_TONES[session.status], ...t.verdicts[session.status] }
  const decided = verdict !== null
  const best = [puzzle.best.slice(0, 2), puzzle.best.slice(2, 4)] as [Square, Square]
  const bestSan = sanOf(puzzle.fen, puzzle.best)

  return (
    <div className={PLAY_GRID}>
      <div className={BOARD_COLUMN}>
        <ChessBoard
          fen={session.fen}
          turn={side}
          orientation={side === 'w' ? 'white' : 'black'}
          interactive={solving}
          onMove={session.attempt}
          getLegalTargets={session.getLegalTargets}
          isPromotion={session.isPromotion}
          arrows={session.status === 'wrong' ? [best] : []}
        />
        <BoardControls>
          <MoveInput
            fen={session.fen}
            turn={side}
            enabled={solving}
            onMove={session.attempt}
            getLegalTargets={session.getLegalTargets}
            isPromotion={session.isPromotion}
            idleMessage={t.answered}
          />
        </BoardControls>
      </div>

      <div className={PANEL}>
        <SideBox side={side}>
          <h2 className={PANEL_HEAD}>{t.heading}</h2>
          <p className="mt-1 text-body">
            {t.playedBefore(numberIn(puzzle.fen))}
            <Notation san={puzzle.played} />
            {t.playedAfter}
          </p>
        </SideBox>

        <div role="status" className="flex flex-col items-start gap-2">
          {session.status === 'checking' && (
            <p className="text-caption italic text-ink-soft">{t.checking}</p>
          )}
          {verdict && (
            <>
              <Tag tone={verdict.tone}>{verdict.label}</Tag>
              <p className="text-body italic">{verdict.text}</p>
              {session.status === 'wrong' && (
                <p className="text-caption">
                  {t.engineMove(numberIn(puzzle.fen))}
                  {bestSan ? <Notation san={bestSan} /> : `${best[0]}–${best[1]}`}
                  {t.arrowed}
                </p>
              )}
            </>
          )}
        </div>

        {decided && (
          <div>
            <Button size="sm" onClick={onNext}>
              {t.next}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * The player's own mistakes, set again on their review schedule. The one on
 * the board stays until the player moves on, even once its review has moved it
 * off today's list.
 */
export default function MistakesView() {
  const locale = useLocale()
  const text = useMessages(PUZZLE_MESSAGES)
  const t = text.mistakes
  const mistakes = useProgressionStore((state) => state.puzzleProgress.mistakes)
  const due = duePuzzles(mistakes, dayKey()).filter(isPlayable)
  const [current, setCurrent] = useState<MistakePuzzle | null>(null)
  const shown = current ?? due[0] ?? null
  // Pinned as soon as it is shown. Answering it reschedules it off today's
  // list, and read from the list it would be swapped for the next one before
  // its verdict is seen.
  if (shown && current === null) setCurrent(shown)

  const subtitle = mistakes.length === 0 ? t.none : t.count(due.length, mistakes.length)

  if (!shown) {
    const next = [...mistakes].sort((a, b) => a.due.localeCompare(b.due))[0]
    return (
      <div>
        <PuzzleHeader subtitle={subtitle} />
        <Box className="max-w-xl">
          <p className="text-body">
            {mistakes.length === 0
              ? t.empty
              : t.nothingToday(formatDate(`${next!.due}T12:00:00`, locale, DAY))}
          </p>
        </Box>
      </div>
    )
  }

  return (
    <div>
      <PuzzleHeader subtitle={subtitle} />
      <MistakeBoard
        key={shown.id}
        puzzle={shown}
        onNext={() => setCurrent(due.find((puzzle) => puzzle.id !== shown.id) ?? null)}
      />
    </div>
  )
}
