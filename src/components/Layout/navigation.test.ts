import { describe, expect, it } from 'vitest'
import { LAYOUT_MESSAGES } from '@/components/Layout/messages'
import { BOTTOM_BAR_ITEMS, NAV_ITEMS } from '@/components/Layout/navigation'
import { LOCALES } from '@/i18n/locale'
import { ROUTES } from '@/routes'

describe('navigation', () => {
  it('exposes one entry per navigable route', () => {
    // Reached from a guard, a link or an email, never from the menu: the public
    // landing on '/', the auth screens, the two recovery screens, the two
    // legal documents and the settings, a step from the profile. The masthead's nameplate links to '/'; the menu points at
    // the dashboard instead.
    const offMenu: string[] = [
      ROUTES.home,
      ROUTES.login,
      ROUTES.register,
      ROUTES.forgotPassword,
      ROUTES.resetPassword,
      ROUTES.legal,
      ROUTES.privacy,
      ROUTES.settings,
    ]
    const navigable = Object.values(ROUTES).filter((route) => !offMenu.includes(route))
    expect(NAV_ITEMS.map((item) => ROUTES[item.route]).sort()).toEqual(navigable.sort())
  })

  it('contains no duplicate route', () => {
    const paths = NAV_ITEMS.map((item) => ROUTES[item.route])
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('exposes the dashboard and the 4 modes in the bottom bar', () => {
    // Five, not six. The sixth column is the button that opens the sheet, and
    // it is not a route, so it is not in this list. The dashboard has to be
    // here — on mobile the bottom bar is the only chrome, and nothing else
    // links to it.
    expect(BOTTOM_BAR_ITEMS.map((item) => ROUTES[item.route])).toEqual([
      ROUTES.dashboard,
      ROUTES.coach,
      ROUTES.battle,
      ROUTES.puzzle,
      ROUTES.hunt,
    ])
  })

  it('leaves nothing reachable only from the section bar', () => {
    // What the sheet was added for. The leaderboard and the profile are not in
    // the bottom bar, and on a phone the section bar is hidden at every width, so
    // before the sheet existed the leaderboard could be reached from no mobile
    // screen at all. This asserts the gap rather than the fix: every navigable
    // route must be in NAV_ITEMS, which is exactly what the sheet renders.
    const inBar = new Set(BOTTOM_BAR_ITEMS.map((item) => ROUTES[item.route]))
    const onlyInSheet = NAV_ITEMS.filter((item) => !inBar.has(ROUTES[item.route])).map(
      (item) => ROUTES[item.route],
    )
    expect(onlyInSheet).toEqual([ROUTES.leaderboard, ROUTES.profile])
  })

  it.each(LOCALES)(
    'gives every bottom-bar entry a short label for the 375px layout (%s)',
    (locale) => {
      // A full label like "Tableau de bord" or "Affrontement" overflows its
      // ~62px column once there are six items.
      const sections = LAYOUT_MESSAGES[locale].sections
      for (const item of BOTTOM_BAR_ITEMS) {
        const { label, shortLabel } = sections[item.section]
        expect((shortLabel ?? label).length, item.section).toBeLessThanOrEqual(8)
      }
    },
  )

  it.each(LOCALES)('gives every entry a label and a description (%s, accessibility)', (locale) => {
    const sections = LAYOUT_MESSAGES[locale].sections
    for (const item of NAV_ITEMS) {
      expect(sections[item.section].label.trim()).not.toBe('')
      expect(sections[item.section].description.trim()).not.toBe('')
      expect(item.glyph.trim()).not.toBe('')
    }
  })
})
