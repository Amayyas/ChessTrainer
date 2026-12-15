import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Box, Button } from '@/components/UI'
import Alert from '@/components/UI/Alert'
import { ACCOUNT_MESSAGES } from '@/features/auth/messages'
import { useMessages } from '@/i18n/locale'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useAuthStore } from '@/store/useAuthStore'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
  /** The recovery screens have nothing to offer a Google account. */
  showGoogle?: boolean
}

/** Shell shared by the sign-in and sign-up screens. */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  showGoogle = true,
}: AuthLayoutProps) {
  const t = useMessages(ACCOUNT_MESSAGES)
  const error = useAuthStore((state) => state.error)
  const signInWithGoogle = useAuthStore((state) => state.signInWithGoogle)

  if (!isSupabaseConfigured) {
    return (
      <Box className="mx-auto max-w-md text-center">
        <span aria-hidden="true" className="font-figurine text-[2.5rem] leading-none">
          ♜
        </span>
        <h1 className="mt-3 text-title font-semibold">{t.unavailable.title}</h1>
        <p className="mt-2 text-caption italic text-ink-soft">{t.unavailable.body}</p>
        <Button asChild className="mt-5">
          <Link to="/">{t.unavailable.home}</Link>
        </Button>
      </Box>
    )
  }

  return (
    <Box className="mx-auto flex max-w-md flex-col gap-5">
      <div className="text-center">
        <h1 className="text-title font-semibold">{title}</h1>
        <p className="mt-1 text-caption italic text-ink-soft">{subtitle}</p>
      </div>

      {error && <Alert>{t.errors[error]}</Alert>}

      {children}

      {showGoogle && (
        <>
          <div className="flex items-center gap-3 text-caption italic text-ink-soft">
            <span className="h-px flex-1 bg-ink/30" />
            {t.or}
            <span className="h-px flex-1 bg-ink/30" />
          </div>

          <Button variant="secondary" fullWidth onClick={() => void signInWithGoogle()}>
            {t.google}
          </Button>
        </>
      )}

      <p className="text-center text-caption">{footer}</p>
    </Box>
  )
}
