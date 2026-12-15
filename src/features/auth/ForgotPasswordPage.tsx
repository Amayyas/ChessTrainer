import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/UI'
import Input from '@/components/UI/Input'
import { INLINE_LINK } from '@/components/UI/link'
import AuthLayout from '@/features/auth/AuthLayout'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { useAuthStore } from '@/store/useAuthStore'

/**
 * Asks for an address and sends a recovery link to it.
 *
 * The confirmation is deliberately the same whether or not that address has an
 * account. Saying "no account with this email" would make the form a way for
 * anyone to test which addresses are registered, and the accounts here carry a
 * real name and a ranking.
 */
export default function ForgotPasswordPage() {
  const paths = usePaths()
  const t = useMessages(ACCOUNT_MESSAGES)
  const requestPasswordReset = useAuthStore((state) => state.requestPasswordReset)
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSent, setIsSent] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSubmitting(true)
    const ok = await requestPasswordReset(email)
    setIsSubmitting(false)
    if (ok) setIsSent(true)
  }

  return (
    <AuthLayout
      title={t.forgot.title}
      subtitle={t.forgot.subtitle}
      showGoogle={false}
      footer={
        <Link to={paths.login} className={INLINE_LINK}>
          {t.forgot.backToLogin}
        </Link>
      }
    >
      {isSent ? (
        <p role="status" className="border-y border-ink py-3 text-caption">
          {t.forgot.sent}
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="block">
            <span className="mb-1.5 block text-caption font-semibold">{t.email}</span>
            <Input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <Button type="submit" fullWidth isLoading={isSubmitting}>
            {t.forgot.submit}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
