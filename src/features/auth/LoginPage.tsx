import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/UI'
import Input from '@/components/UI/Input'
import { INLINE_LINK, INLINE_LINK_PLAIN } from '@/components/UI/link'
import AuthLayout from '@/features/auth/AuthLayout'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import { useMessages } from '@/i18n/locale'
import { usePaths } from '@/i18n/paths'
import { useAuthStore } from '@/store/useAuthStore'
import { cn } from '@/utils/cn'

export default function LoginPage() {
  const paths = usePaths()
  const t = useMessages(ACCOUNT_MESSAGES)
  const signIn = useAuthStore((state) => state.signIn)
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Send the player back where the guard intercepted them.
  const redirectTo = (location.state as { from?: string } | null)?.from ?? paths.leaderboard

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSubmitting(true)
    const ok = await signIn({ email, password })
    setIsSubmitting(false)
    if (ok) navigate(redirectTo, { replace: true })
  }

  return (
    <AuthLayout
      title={t.login.title}
      subtitle={t.login.subtitle}
      footer={
        <>
          {t.login.noAccount}{' '}
          <Link to={paths.register} className={INLINE_LINK}>
            {t.login.register}
          </Link>
        </>
      }
    >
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
        <label className="block">
          <span className="mb-1.5 block text-caption font-semibold">{t.password}</span>
          <Input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <Button type="submit" fullWidth isLoading={isSubmitting}>
          {t.login.submit}
        </Button>
        <Link
          to={paths.forgotPassword}
          className={cn(INLINE_LINK_PLAIN, 'text-center text-caption')}
        >
          {t.login.forgot}
        </Link>
      </form>
    </AuthLayout>
  )
}
