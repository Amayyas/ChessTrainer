import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button, PageHeader } from '@/components/UI'
import DoubleRule from '@/components/UI/DoubleRule'
import PlayerAvatar from '@/components/UI/PlayerAvatar'
import GuestInvitation from '@/features/profile/GuestInvitation'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import ModeFigures from '@/features/profile/ModeFigures'
import AccuracyHistoryPanel from '@/features/progression/AccuracyHistoryPanel'
import BadgeAlbum from '@/features/progression/BadgeAlbum'
import { BADGES_HASH } from '@/features/progression/badges'
import LevelBar from '@/features/progression/LevelBar'
import { levelFromXp } from '@/features/progression/levels'
import { useLocale, useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { isSupabaseConfigured } from '@/lib/supabase'
import { isPlaceholderUsername } from '@/lib/username'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'
import { formatDate } from '@/utils/format'

/**
 * The profile: who the player is, how far they have come, how accurately they
 * play and what they have earned. Changing any of it is on the settings page.
 */
export default function ProfilePage() {
  const paths = usePaths()
  const locale = useLocale()
  const t = useMessages(PROFILE_MESSAGES)
  const xp = useProgressionStore((state) => state.xp)
  const stats = useProgressionStore((state) => state.stats)
  const huntScores = useProgressionStore((state) => state.huntScores)
  const puzzleProgress = useProgressionStore((state) => state.puzzleProgress)
  const unlocked = useProgressionStore((state) => state.unlockedBadges)
  const accuracyHistory = useProgressionStore((state) => state.accuracyHistory)
  const isReady = useAuthStore((state) => state.isReady)
  const session = useAuthStore((state) => state.session)
  const stored = useAuthStore((state) => state.profile)
  const profile = session ? stored : null

  // The badge notice links straight to the collection, at the foot of the page.
  // The router leaves the scroll to the page, which arrives after the address.
  const { hash, key } = useLocation()
  useEffect(() => {
    if (hash === BADGES_HASH) document.querySelector(BADGES_HASH)?.scrollIntoView()
  }, [hash, key])

  const progress = levelFromXp(xp)
  const settings = (
    <Button asChild variant="secondary">
      <Link to={paths.settings}>{t.settings.title}</Link>
    </Button>
  )

  return (
    <div>
      {profile ? (
        <header className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 border-b border-ink pb-6">
          <div className="flex min-w-0 items-center gap-5">
            <PlayerAvatar
              piece={profile.avatar_piece}
              photoPath={profile.photo_path}
              className="size-[4.5rem] sm:size-24"
              glyphClassName="text-[3.5rem] leading-none sm:text-[5rem]"
            />
            <div className="min-w-0">
              <h1 className="break-words text-title font-medium sm:text-headline">
                {profile.username}
              </h1>
              <p className="mt-1 text-caption italic text-ink-soft">
                {t.joined(formatDate(profile.created_at, locale, { dateStyle: 'long' }))}
              </p>
              {isPlaceholderUsername(profile) && (
                <p className="mt-1 text-caption">{t.placeholderUsername}</p>
              )}
            </div>
          </div>
          {settings}
        </header>
      ) : (
        <>
          <PageHeader glyph="♚" title={t.title} actions={settings} />
          <div className="mb-10">
            {!isSupabaseConfigured ? (
              <p className="text-caption italic text-ink-soft">{t.noServer}</p>
            ) : !isReady || session ? (
              // The stored session, then the profile, are both fetched on
              // start-up. Falling through to the guest block meanwhile would
              // invite a signed-in player to create a second account.
              <p className="text-caption italic text-ink-soft">{t.loading}</p>
            ) : (
              <GuestInvitation />
            )}
          </div>
        </>
      )}

      <div className="flex flex-col gap-10 sm:gap-12">
        <section aria-label={t.progression}>
          <LevelBar progress={progress} />
          <p className="mt-2 text-caption italic text-ink-soft">
            {!progress.isMaxLevel &&
              `${t.toNextLevel(progress.xpForLevel - progress.xpIntoLevel, progress.level + 1)} `}
            {t.totalXp(xp)}
          </p>
        </section>
        <ModeFigures stats={stats} />
        <DoubleRule />
        <AccuracyHistoryPanel entries={accuracyHistory} />
        <DoubleRule />
        <BadgeAlbum source={{ stats, huntScores, puzzleProgress }} unlocked={unlocked} />
      </div>
    </div>
  )
}
