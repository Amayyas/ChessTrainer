import { useLocale } from '@/i18n/locale'
import { PATHS, type RouteKey } from '@/routes'

/** The address of every page, in the language the page is being read in. */
export function usePaths(): Record<RouteKey, string> {
  return PATHS[useLocale()]
}
