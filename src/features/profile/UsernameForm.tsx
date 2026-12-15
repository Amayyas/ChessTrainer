import { useState, type FormEvent } from 'react'
import { Button } from '@/components/UI'
import Input from '@/components/UI/Input'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import { useUsernameCheck } from '@/features/auth/useUsernameCheck'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import { useMessages } from '@/i18n/locale'
import {
  normalizeUsername,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_TEXT,
} from '@/lib/username'
import { useAuthStore, type AuthError } from '@/store/useAuthStore'

/**
 * Renaming, from the profile. The same checks as on the sign-up form, then the
 * write; the database checks again, so a name taken between the question and
 * the write still comes back as a message rather than a silent failure.
 */
export default function UsernameForm({ current }: { current: string }) {
  const t = useMessages(PROFILE_MESSAGES).username
  const errors = useMessages(ACCOUNT_MESSAGES).errors
  const usernameText = useMessages(USERNAME_TEXT)
  const updateProfile = useAuthStore((state) => state.updateProfile)
  const usernameCheck = useUsernameCheck()
  const [draft, setDraft] = useState(current)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<AuthError | null>(null)
  const [saved, setSaved] = useState(false)

  const unchanged = normalizeUsername(draft) === current
  const problem = usernameCheck.problem ?? (saveError && errors[saveError])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (unchanged) return
    setIsSaving(true)
    // A retry without editing keeps the field as it was, so the last
    // attempt's outcome would otherwise outlive this one.
    setSaveError(null)
    setSaved(false)
    const name = await usernameCheck.validate(draft)
    if (name && (await updateProfile({ username: name }))) {
      setDraft(name)
      setSaved(true)
    } else if (name) {
      setSaveError(useAuthStore.getState().error)
    }
    setIsSaving(false)
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="profile-username" className="mb-1.5 block text-caption font-semibold">
        {t.label}
      </label>
      <div className="flex gap-2.5">
        <Input
          id="profile-username"
          type="text"
          required
          minLength={USERNAME_MIN_LENGTH}
          maxLength={USERNAME_MAX_LENGTH}
          autoComplete="nickname"
          value={draft}
          aria-invalid={problem !== null}
          aria-describedby="profile-username-note"
          onChange={(event) => {
            setDraft(event.target.value)
            usernameCheck.clear()
            setSaveError(null)
            setSaved(false)
          }}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={unchanged || isSaving}
          isLoading={isSaving}
        >
          {t.save}
        </Button>
      </div>
      {problem ? (
        <p
          id="profile-username-note"
          role="alert"
          className="mt-1.5 text-caption font-semibold text-rubric"
        >
          {problem}
        </p>
      ) : saved ? (
        <p id="profile-username-note" role="status" className="mt-1.5 text-caption italic">
          {t.saved}
        </p>
      ) : (
        <p id="profile-username-note" className="mt-1.5 text-caption italic text-ink-soft">
          {usernameText.format}
        </p>
      )}
    </form>
  )
}
