import { useEffect, useRef } from 'react'
import { Box, Button } from '@/components/UI'
import Seal from '@/components/UI/Seal'
import GradeSign from '@/components/UI/GradeSign'
import Notation from '@/components/UI/Notation'
import type { Comment } from '@/features/coach/commentary'
import { COACH_MESSAGES } from '@/features/coach/messages'
import { useMessages } from '@/i18n/locale'
import { GRADE_TEXT } from '@/utils/gradeText'
import { moveNumberIn } from '@/utils/notation'

interface CoachSaysProps {
  /** What the coach thinks of a move, or null when there is none to speak of. */
  comment: Comment | null
  /** What it says instead of a comment. */
  idle: string
  /** Whether the better move may be named, or is still the player's to find. */
  isBestShown: boolean
  /** Set while the game is held on a poor move: what the player can do about it. */
  decision?: { takeBack: () => void; showBest: () => void; playOn: () => void } | null
}

/**
 * The coach's word on a move: the move and its grade, the reason in a sentence,
 * and the better move once it may be told. The words sit in a live region, so a
 * screen reader hears each comment as it comes; the buttons stay out of it.
 */
export default function CoachSays({ comment, idle, isBestShown, decision = null }: CoachSaysProps) {
  const messages = useMessages(COACH_MESSAGES)
  const t = messages.says
  const grades = useMessages(GRADE_TEXT).names

  // The game waits on these buttons: on a small screen, bring them into view.
  const box = useRef<HTMLDivElement>(null)
  const isDeciding = decision !== null
  useEffect(() => {
    // jsdom has no scrollIntoView.
    if (isDeciding) box.current?.scrollIntoView?.({ block: 'nearest' })
  }, [isDeciding])

  return (
    <Box
      ref={box}
      className="flex scroll-mb-24 items-start gap-4 px-5 py-4 lg:scroll-mb-4"
      role="region"
      aria-labelledby="t-coach"
    >
      <Seal tone="ink">♞</Seal>
      <div className="min-w-0 flex-1">
        <h2 id="t-coach" className="mb-1 text-caption italic text-ink-soft">
          {t.heading}
        </h2>
        <div role="status">
          {comment ? (
            <>
              <p className="text-lead font-semibold">
                {moveNumberIn(comment.before)}
                <Notation san={comment.san} />
                <GradeSign quality={comment.quality} className="ml-[0.28em]" />{' '}
                <span className="font-normal italic">{grades[comment.quality].label}</span>
              </p>
              <p className="mt-1 text-body">
                {comment.reason ? t.reason(comment.reason) : t.unexplained[comment.quality]}
              </p>
              {comment.reply && (
                <p className="mt-1 text-body">
                  {t.reply}
                  <Notation san={comment.reply} />.
                </p>
              )}
              {comment.best && isBestShown && (
                <p className="mt-1 text-body">
                  {t.best}
                  <Notation san={comment.best.san} />
                  {t.bestInWords(comment.best, messages.hint.pieces[comment.best.piece])}
                </p>
              )}
            </>
          ) : (
            <p className="text-body italic">{idle}</p>
          )}
        </div>
        {decision && (
          <div className="mt-4 flex flex-col items-start gap-2">
            <Button size="sm" onClick={decision.takeBack}>
              {t.takeBack}
            </Button>
            {!isBestShown && comment?.best && (
              <Button variant="secondary" size="sm" onClick={decision.showBest}>
                {t.showBest}
              </Button>
            )}
            <Button variant="quiet" size="sm" onClick={decision.playOn}>
              {t.playOn}
            </Button>
          </div>
        )}
      </div>
    </Box>
  )
}
