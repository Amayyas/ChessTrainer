import { Link } from 'react-router-dom'
import { Button } from '@/components/UI'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'

/** What an account adds, and the two ways to one: said to a guest on the profile and in the settings. */
export default function GuestInvitation() {
  const paths = usePaths()
  const t = useMessages(PROFILE_MESSAGES)
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-2xl text-caption italic text-ink-soft">{t.guest}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button asChild>
          <Link to={paths.register}>{t.register}</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to={paths.login}>{t.login}</Link>
        </Button>
      </div>
    </div>
  )
}
