import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/UI'
import Alert from '@/components/UI/Alert'
import Input from '@/components/UI/Input'
import { INLINE_LINK } from '@/components/UI/link'
import AuthLayout from '@/features/auth/AuthLayout'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { useAuthStore } from '@/store/useAuthStore'

/** Supabase's minimum, mirrored here so the check happens before the round trip. */
const MIN_LENGTH = 6

/**
 * Where the recovery link lands.
 *
 * The link carries a token that the Supabase client exchanges for a session on
 * load, which raises a recovery flag in the store. That flag is what admits
 * someone here, not the mere presence of a session: everyone already signed in
 * has one of those, and gating on it would hand every visitor a hidden
 * change-password page — including Google accounts with no password to change.
 */
export default function ResetPasswordPage() {
  const paths = usePaths()
  const t = useMessages(ACCOUNT_MESSAGES)
  const updatePassword = useAuthStore((state) => state.updatePassword)
  const isReady = useAuthStore((state) => state.isReady)
  const isRecovering = useAuthStore((state) => state.isRecovering)
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [localError, setLocalError] = useState<'tooShort' | 'mismatch' | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (password.length < MIN_LENGTH) {
      setLocalError('tooShort')
      return
    }
    if (password !== confirmation) {
      setLocalError('mismatch')
      return
    }
    setLocalError(null)
    setIsSubmitting(true)
    const ok = await updatePassword(password)
    setIsSubmitting(false)
    if (ok) navigate(paths.profile, { replace: true })
  }

  return (
    <AuthLayout
      title={t.reset.title}
      subtitle={t.reset.subtitle}
      showGoogle={false}
      footer={
        <Link to={paths.login} className={INLINE_LINK}>
          {t.forgot.backToLogin}
        </Link>
      }
    >
      {isReady && !isRecovering ? (
        <Alert>
          {t.reset.expired}
          <Link to={paths.forgotPassword} className={INLINE_LINK}>
            {t.reset.askAgain}
          </Link>
          .
        </Alert>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          {localError && (
            <Alert>
              {localError === 'tooShort' ? t.reset.tooShort(MIN_LENGTH) : t.reset.mismatch}
            </Alert>
          )}
          <label className="block">
            <span className="mb-1.5 block text-caption font-semibold">{t.reset.newPassword}</span>
            <Input
              type="password"
              required
              minLength={MIN_LENGTH}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-caption font-semibold">{t.reset.confirmation}</span>
            <Input
              type="password"
              required
              minLength={MIN_LENGTH}
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </label>
          <Button type="submit" fullWidth isLoading={isSubmitting} disabled={!isReady}>
            {t.reset.submit}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
