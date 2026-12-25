import { useState } from 'react'
import { Button } from '@/components/UI'
import Input from '@/components/UI/Input'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import { useMessages } from '@/i18n/locale'
import { useAuthStore } from '@/store/useAuthStore'

/**
 * Deleting the account: a quiet word, then the warning and the username to
 * type out. Deleting is irreversible and cascades, and a confirm dialog is
 * dismissed by reflex; this cannot be.
 */
export default function DeleteAccount({ username }: { username: string }) {
  const t = useMessages(PROFILE_MESSAGES)
  const deleteAccount = useAuthStore((state) => state.deleteAccount)
  const deleteError = useAuthStore((state) => state.deleteError)
  const clearDeleteError = useAuthStore((state) => state.clearDeleteError)
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  if (!confirming) {
    return (
      <Button
        variant="quiet"
        size="sm"
        onClick={() => {
          clearDeleteError()
          setConfirming(true)
        }}
        className="text-rubric hover:text-ink"
      >
        {t.deleteAccount}
      </Button>
    )
  }

  return (
    // The one destructive act on the site, so it is set apart in the rubric,
    // which marks what needs acting on.
    <div className="flex flex-col gap-3 border border-rubric bg-paper-bright p-4">
      <p className="text-caption">
        {t.deleteWarning.before}
        <strong>{t.deleteWarning.stressed}</strong>
        {t.deleteWarning.after}
      </p>
      <label className="text-caption">
        {t.typeToConfirm.before}
        <strong>{username}</strong>
        {t.typeToConfirm.after}
        <Input
          type="text"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          className="mt-1.5"
        />
      </label>
      {deleteError && (
        <p role="alert" className="text-caption font-semibold text-rubric">
          {t.deleteErrors[deleteError]}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setConfirming(false)
            setTyped('')
            clearDeleteError()
          }}
        >
          {t.cancel}
        </Button>
        <Button
          size="sm"
          disabled={typed !== username || isDeleting}
          isLoading={isDeleting}
          onClick={() => {
            setIsDeleting(true)
            void deleteAccount().finally(() => setIsDeleting(false))
          }}
          className="bg-rubric text-paper-bright hover:bg-ink"
        >
          {isDeleting ? t.deleting : t.deleteForGood}
        </Button>
      </div>
    </div>
  )
}
