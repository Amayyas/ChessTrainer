import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { syncFingerprint } from '@/features/progression/sync'
import { LOCALES } from '@/i18n/locale'
import { PATHS } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'

/** An absence long enough for a release to be worth asking about. */
const ABSENCE_MS = 60 * 60_000

/** The pages with no game and no form, which a reload takes nothing from. */
const IDLE_PATHS = LOCALES.flatMap((locale) => {
  const { home, dashboard, leaderboard, profile } = PATHS[locale]
  return [home, dashboard, leaderboard, profile]
})

/**
 * Whether the site now serves another build than the one running here. Each
 * names its own entry script, and app.html, the shell of every page, is served
 * without being cached.
 */
async function hasNewerBuild(): Promise<boolean> {
  const running = document.querySelector('script[type="module"][src]')?.getAttribute('src')
  try {
    const html = await (await fetch('/app.html')).text()
    const shell = new DOMParser().parseFromString(html, 'text/html')
    const served = shell.querySelector('script[type="module"][src]')?.getAttribute('src')
    // An error page names no script: nothing is known then, and nothing done.
    return Boolean(running && served && served !== running)
  } catch {
    // No network: the next long absence asks again.
    return false
  }
}

function reload() {
  // A session that ended leaves its progress on the page alone, and a load
  // without a session empties the device.
  const userId = useAuthStore.getState().session?.user.id ?? null
  const progression = useProgressionStore.getState()
  if (progression.ownerId !== userId) return
  // An account's has to be sent first: only this page knows which of its saves
  // were never answered, and the next one could take them for another device's.
  if (userId && syncFingerprint(progression) !== progression.syncedFingerprint) return
  window.location.reload()
}

/**
 * Brings a tab left open for days onto the version in production, which a fix
 * otherwise never reaches. Looked for when the player comes back after a long
 * absence, and loaded at once on a page that holds nothing, or else when they
 * change pages.
 */
export function useFreshPage(): void {
  const { pathname } = useLocation()
  const currentPath = useRef(pathname)
  const isOutdated = useRef(false)

  useEffect(() => {
    currentPath.current = pathname
    if (isOutdated.current) reload()
  }, [pathname])

  useEffect(() => {
    let leftAt = Date.now()
    const onVisibility = async () => {
      if (document.visibilityState === 'hidden') {
        leftAt = Date.now()
        return
      }
      if (Date.now() - leftAt < ABSENCE_MS || !(await hasNewerBuild())) return
      isOutdated.current = true
      if (IDLE_PATHS.includes(currentPath.current)) reload()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
}
