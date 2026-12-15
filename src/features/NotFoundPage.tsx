import { Link } from 'react-router-dom'
import { Box, Button } from '@/components/UI'
import { ERROR_MESSAGES } from '@/components/errorMessages'
import { useMessages } from '@/i18n/locale'
import { ROUTES } from '@/routes'

export default function NotFoundPage() {
  const t = useMessages(ERROR_MESSAGES)
  return (
    <Box className="mx-auto max-w-xl text-center">
      <span
        aria-hidden="true"
        className="mx-auto mb-4 block font-figurine text-[4rem] leading-none"
      >
        ♘
      </span>
      <h1 className="text-title font-semibold">{t.notFoundTitle}</h1>
      <p className="mt-3 italic text-ink-soft">{t.notFoundBody}</p>
      <Button asChild className="mt-6">
        <Link to={ROUTES.home}>{t.backHome}</Link>
      </Button>
    </Box>
  )
}
