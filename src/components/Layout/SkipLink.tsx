import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { useMessages } from '@/i18n/locale'

/** Keyboard skip link: the first stop on every page, straight to its content. */
export default function SkipLink() {
  const t = useMessages(LAYOUT_MESSAGES)
  return (
    <a
      href="#contenu"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-ink focus:px-[18px] focus:py-3 focus:font-semibold focus:text-paper"
    >
      {t.skipToContent}
    </a>
  )
}
