import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { Button, PageHeader } from '@/components/UI'
import PlayerAvatar from '@/components/UI/PlayerAvatar'
import { ToggleGroup, ToggleGroupItem } from '@/components/UI/ToggleGroup'
import { UNDERLINED_ITEM } from '@/components/UI/underlined'
import DeleteAccount from '@/features/profile/DeleteAccount'
import GuestInvitation from '@/features/profile/GuestInvitation'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import PhotoPicker from '@/features/profile/PhotoPicker'
import UsernameForm from '@/features/profile/UsernameForm'
import { EDITION_CHOICES, useEditionStore, type EditionChoice } from '@/features/theme/edition'
import { LANGUAGE_NAME, LOCALES, useLocale, useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import {
  AVATAR_GLYPHS,
  AVATAR_PIECES,
  isSupabaseConfigured,
  type AvatarPiece,
  type Profile,
} from '@/lib/supabase'
import { PATHS } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { useBoardStore } from '@/store/useBoardStore'
import { cn } from '@/utils/cn'

/** A part of the settings: what it is on the left, its controls on the right. */
function Part({
  id,
  title,
  note,
  children,
}: {
  id: string
  title: string
  note?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-x-12 gap-y-4 border-b border-ink/30 py-7 first:pt-0 last:border-b-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
    >
      <div>
        <h2 id={id} className="text-heading font-semibold">
          {title}
        </h2>
        {note && <p className="mt-1 text-caption text-ink-soft">{note}</p>}
      </div>
      <div className="flex min-w-0 max-w-md flex-col gap-5">{children}</div>
    </section>
  )
}

/** One display choice: its name, then the options as a row of words. */
function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-6">
      <span className="w-28 shrink-0 text-caption font-semibold">{label}</span>
      {children}
    </div>
  )
}

function Identity({ profile }: { profile: Profile }) {
  const t = useMessages(PROFILE_MESSAGES)
  const updateProfile = useAuthStore((state) => state.updateProfile)
  return (
    <>
      <UsernameForm current={profile.username} />
      <div className="flex items-start gap-4">
        <PlayerAvatar
          piece={profile.avatar_piece}
          photoPath={profile.photo_path}
          className="size-14"
          glyphClassName="text-[2.75rem] leading-none"
        />
        <PhotoPicker photoPath={profile.photo_path} />
      </div>
      <div>
        <p className="mb-1.5 text-caption font-semibold">
          {profile.photo_path ? t.pieceFallback : t.avatar}
        </p>
        <ToggleGroup
          type="single"
          variant="tiles"
          value={profile.avatar_piece}
          // Pressing the current avatar again would ask the server to store no
          // avatar at all.
          onValueChange={(next) => {
            if (next) void updateProfile({ avatar_piece: next as AvatarPiece })
          }}
          aria-label={t.chooseAvatar}
        >
          {AVATAR_PIECES.map((piece) => (
            <ToggleGroupItem key={piece} value={piece}>
              {AVATAR_GLYPHS[piece]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </>
  )
}

/**
 * What the device keeps, account or not. The edition is a toggle group here,
 * not the footer's radio buttons: the footer is on this page too, and two
 * radio groups of one name would uncheck each other.
 */
function Display() {
  const locale = useLocale()
  const t = useMessages(PROFILE_MESSAGES).settings
  const layout = useMessages(LAYOUT_MESSAGES)
  const edition = useEditionStore((state) => state.edition)
  const setEdition = useEditionStore((state) => state.setEdition)
  const squares = useBoardStore((state) => state.squares)
  const setSquares = useBoardStore((state) => state.setSquares)
  return (
    <>
      <Choice label={layout.edition}>
        <ToggleGroup
          type="single"
          value={edition}
          onValueChange={(next) => next && setEdition(next as EditionChoice)}
          aria-label={layout.edition}
          className="border-b-0"
        >
          {EDITION_CHOICES.map((choice) => (
            <ToggleGroupItem key={choice} value={choice}>
              {layout.editions[choice]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Choice>
      <Choice label={t.squares}>
        <ToggleGroup
          type="single"
          value={squares}
          onValueChange={(next) => next && setSquares(next as typeof squares)}
          aria-label={t.squares}
          className="border-b-0"
        >
          <ToggleGroupItem value="hatched">{t.squaresHatched}</ToggleGroupItem>
          <ToggleGroupItem value="plain">{t.squaresPlain}</ToggleGroupItem>
        </ToggleGroup>
      </Choice>
      <Choice label={t.language}>
        {/* Links, as in the footer: each language is an address of its own. */}
        {LOCALES.map((other) => (
          <Link
            key={other}
            to={PATHS[other].settings}
            lang={other}
            hrefLang={other}
            aria-current={other === locale ? 'true' : undefined}
            className={cn(
              UNDERLINED_ITEM,
              'aria-[current=true]:font-semibold aria-[current=true]:text-ink aria-[current=true]:underline',
            )}
          >
            {LANGUAGE_NAME[other]}
          </Link>
        ))}
      </Choice>
    </>
  )
}

/**
 * The settings: who the player is to others, how the site is shown on this
 * device, and leaving, for now or for good. They used to run down the profile,
 * between the player's name and their progress.
 */
export default function SettingsPage() {
  const paths = usePaths()
  const t = useMessages(PROFILE_MESSAGES)
  const isReady = useAuthStore((state) => state.isReady)
  const session = useAuthStore((state) => state.session)
  const stored = useAuthStore((state) => state.profile)
  const signOut = useAuthStore((state) => state.signOut)
  const profile = session ? stored : null

  return (
    <div>
      <Button asChild variant="quiet" size="sm" className="mb-1">
        <Link to={paths.profile}>{t.settings.back}</Link>
      </Button>
      <PageHeader glyph="♚" title={t.settings.title} />

      <Part id="t-identity" title={t.settings.identity} note={t.settings.identityNote}>
        {!isSupabaseConfigured ? (
          <p className="text-caption italic text-ink-soft">{t.noServer}</p>
        ) : !isReady || (session && !profile) ? (
          // The stored session, then the profile, are both fetched on start-up.
          // Falling through to the guest block meanwhile would invite a
          // signed-in player to create a second account.
          <p className="text-caption italic text-ink-soft">{t.loading}</p>
        ) : profile ? (
          <Identity profile={profile} />
        ) : (
          <GuestInvitation />
        )}
      </Part>

      <Part id="t-display" title={t.settings.display} note={t.settings.displayNote}>
        <Display />
      </Part>

      {profile && (
        <>
          <Part id="t-session" title={t.settings.session} note={t.settings.sessionNote}>
            <div>
              <Button variant="secondary" size="sm" onClick={() => void signOut()}>
                {t.signOut}
              </Button>
            </div>
          </Part>
          <Part id="t-deletion" title={t.settings.deletion} note={t.settings.deletionNote}>
            <div>
              <DeleteAccount username={profile.username} />
            </div>
          </Part>
        </>
      )}
    </div>
  )
}
