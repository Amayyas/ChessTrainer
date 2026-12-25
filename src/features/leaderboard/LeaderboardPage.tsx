import { useState } from 'react'
import { PageHeader, Spinner, Tag } from '@/components/UI'
import Alert from '@/components/UI/Alert'
import PlayerAvatar from '@/components/UI/PlayerAvatar'
import { ToggleGroup, ToggleGroupItem } from '@/components/UI/ToggleGroup'
import type { ChampionType } from '@/features/hunt/board'
import { HUNT_MESSAGES } from '@/features/hunt/messages'
import { LEADERBOARD_MESSAGES } from '@/features/leaderboard/messages'
import ReportPhoto from '@/features/leaderboard/ReportPhoto'
import {
  useLeaderboard,
  type LeaderboardPeriod,
  type LeaderboardPiece,
} from '@/features/leaderboard/useLeaderboard'
import { useAuthStore } from '@/store/useAuthStore'
import { cn } from '@/utils/cn'
import { useLocale, useMessages } from '@/i18n/locale'
import { formatDate } from '@/utils/format'

const CHAMPIONS: ChampionType[] = ['q', 'r', 'b', 'n']
const PERIODS: LeaderboardPeriod[] = ['today', 'week', 'all']

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      // Radix lets a single-value group be emptied by pressing the option that
      // is already on. A filter has no empty state — there is no "no period" —
      // so the deselection is dropped rather than passed on.
      onValueChange={(next) => {
        if (next) onChange(next as T)
      }}
      aria-label={label}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/**
 * Worldwide Piece Hunt leaderboard: top ten per piece or
 * overall, filtered by period, refreshed live, with the signed-in player
 * highlighted.
 *
 * Set as a paper's results table: ruled rows, the rank and the score in
 * figures, the player's own row on the deep paper tint, the one place a rule
 * alone would not set it apart.
 */
export default function LeaderboardPage() {
  const locale = useLocale()
  const t = useMessages(LEADERBOARD_MESSAGES)
  const champions = useMessages(HUNT_MESSAGES).champions
  const [piece, setPiece] = useState<LeaderboardPiece>('all')
  const [period, setPeriod] = useState<LeaderboardPeriod>('all')
  const { rows, isLoading, failed } = useLeaderboard(piece, period)
  const session = useAuthStore((state) => state.session)
  const pieces: { value: LeaderboardPiece; label: string }[] = [
    { value: 'all', label: t.allPieces },
    ...CHAMPIONS.map((champion) => ({ value: champion, label: champions[champion].name })),
  ]
  const periods = PERIODS.map((value) => ({ value, label: t.periods[value] }))

  return (
    <div>
      <PageHeader glyph="♛" title={t.title} subtitle={t.subtitle} actions={<Tag>{t.live}</Tag>} />

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b border-ink/30 [&>*]:border-b-0">
          <Segmented options={pieces} value={piece} onChange={setPiece} label={t.byPiece} />
          <Segmented options={periods} value={period} onChange={setPeriod} label={t.byPeriod} />
        </div>

        {failed && <Alert>{t.loadFailed}</Alert>}

        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner size="lg" label={t.loading} />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center italic text-ink-soft">{t.empty}</p>
        ) : (
          <ol className="border-b border-ink/30">
            {rows.map((row, index) => {
              const isMe = session?.user.id === row.userId
              return (
                <li
                  key={row.id}
                  className={cn(
                    'flex items-center gap-2.5 border-t border-ink/30 px-1 py-3 first:border-t-0 sm:gap-3.5 sm:px-2',
                    isMe && 'bg-paper-deep',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center border text-heading font-semibold tabular-nums lining-nums sm:size-11',
                      index < 3 ? 'border-ink bg-ink text-paper' : 'border-ink/30',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="flex w-10 shrink-0 justify-center sm:w-11">
                    <PlayerAvatar
                      piece={row.avatarPiece}
                      photoPath={row.photoPath}
                      className="size-10 sm:size-11"
                      // The face sets its pieces high in their box; the padding
                      // brings them level with the rank.
                      glyphClassName="pt-2.5 text-[2rem] leading-none sm:pt-3 sm:text-[2.25rem]"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2.5">
                      <span className="truncate font-semibold">{row.username}</span>
                      {isMe && <Tag tone="ink">{t.you}</Tag>}
                    </span>
                    <span className="block text-caption italic text-ink-soft">
                      {champions[row.piece as ChampionType]?.name ?? row.piece} ·{' '}
                      {t.captures(row.captures)} · {formatDate(row.playedAt, locale)}
                    </span>
                    {/* Only a signed-in player may report, and not their own. */}
                    {session && !isMe && row.photoPath && (
                      <ReportPhoto
                        // A new photo is a new thing to report.
                        key={row.photoPath}
                        target={row.userId}
                        username={row.username}
                      />
                    )}
                  </span>
                  <span className="shrink-0 text-title font-semibold tabular-nums lining-nums">
                    {row.score}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </div>
  )
}
