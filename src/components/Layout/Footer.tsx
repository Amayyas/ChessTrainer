import { Link, useLocation } from 'react-router-dom'
import DoubleRule from '@/components/UI/DoubleRule'
import EditionPicker from '@/features/theme/EditionPicker'
import { brand } from '@/lib/design-tokens'
import { usePaths } from '@/i18n/paths'
import { translatePath } from '@/routes'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { LANGUAGE_NAME, LOCALES, useLocale, useMessages } from '@/i18n/locale'

const LINK =
  'inline-block text-kicker font-semibold uppercase leading-[44px] underline-offset-4 transition-colors hover:text-rubric hover:underline'

/** The dot follows its link, so that a line that wraps never begins with one. */
const ITEM =
  "sm:after:mx-2.5 sm:after:font-bold sm:after:text-ink-faint sm:after:content-['·'] sm:last:after:content-none"

/**
 * The site footer, rendered once by AppLayout so every route carries the same
 * one — the legal notice has to be reachable from anywhere, and the AGPL wants
 * the source reachable with it. It used to live only on the landing, with the
 * other pages making do with a bare pair of links.
 *
 * Set as the foot of a paper: the double rule, the title, and the links in
 * capitals between middle dots, which become a plain list on a phone.
 */
export default function Footer() {
  const paths = usePaths()
  const t = useMessages(LAYOUT_MESSAGES)
  const locale = useLocale()
  const { pathname } = useLocation()
  return (
    <footer className="mt-12 sm:mt-[4.5rem]">
      <DoubleRule />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-3 pt-3.5 sm:pb-7">
        <p className="text-heading font-bold">{brand.fullName}</p>
        <nav aria-label={t.footer}>
          <ul className="flex flex-col items-start sm:flex-row sm:flex-wrap sm:items-center">
            <li className={ITEM}>
              <a
                href={`mailto:${brand.contactEmail}?subject=${encodeURIComponent(t.feedbackSubject)}`}
                className={LINK}
              >
                {t.feedback}
              </a>
            </li>
            <li className={ITEM}>
              <Link to={paths.legal} className={LINK}>
                {t.legal}
              </Link>
            </li>
            <li className={ITEM}>
              <Link to={paths.privacy} className={LINK}>
                {t.privacy}
              </Link>
            </li>
            <li className={ITEM}>
              <a href={brand.sourceUrl} target="_blank" rel="noreferrer" className={LINK}>
                {t.source}
              </a>
            </li>
            {/* The page being read, in each other language, named in that language. */}
            {LOCALES.filter((other) => other !== locale).map((other) => (
              <li key={other} className={ITEM}>
                <Link
                  to={translatePath(pathname, other)}
                  lang={other}
                  hrefLang={other}
                  className={LINK}
                >
                  {LANGUAGE_NAME[other]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <EditionPicker />
      </div>
    </footer>
  )
}
