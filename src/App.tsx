import { Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { lazyWithRetry } from '@/components/lazyWithRetry'
import AppLayout from '@/components/Layout/AppLayout'
import RouteFallback from '@/components/Layout/RouteFallback'
import RequireAuth from '@/features/auth/RequireAuth'
import HomeRoute from '@/features/home/HomeRoute'
import { useProgressionSync } from '@/features/progression/useProgressionSync'
import { useFreshPage } from '@/hooks/useFreshPage'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { PATHS, localeOf, type RouteKey } from '@/routes'
import AuthLinkLanding from '@/features/auth/AuthLinkLanding'
import DocumentHead from '@/features/seo/DocumentHead'
import { useEdition } from '@/features/theme/useEdition'
import { useAuthStore } from '@/store/useAuthStore'

// HomeRoute (and the LandingPage it renders) stays eager so the first paint on
// '/' — the one Lighthouse measures — needs no extra chunk. Every other route is
// split out, the dashboard included: it is behind a visit to '/dashboard', not
// the address a new visitor or a crawler lands on, so it has no claim on the
// initial bundle.
const DashboardPage = lazyWithRetry(() => import('@/features/home/HomePage'))
const CoachPage = lazyWithRetry(() => import('@/features/coach/CoachPage'))
const BattlePage = lazyWithRetry(() => import('@/features/battle/BattlePage'))
const PuzzlePage = lazyWithRetry(() => import('@/features/puzzle/PuzzlePage'))
const HuntPage = lazyWithRetry(() => import('@/features/hunt/HuntPage'))
const LeaderboardPage = lazyWithRetry(() => import('@/features/leaderboard/LeaderboardPage'))
const ProfilePage = lazyWithRetry(() => import('@/features/profile/ProfilePage'))
const SettingsPage = lazyWithRetry(() => import('@/features/profile/SettingsPage'))
const LoginPage = lazyWithRetry(() => import('@/features/auth/LoginPage'))
const RegisterPage = lazyWithRetry(() => import('@/features/auth/RegisterPage'))
const ForgotPasswordPage = lazyWithRetry(() => import('@/features/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazyWithRetry(() => import('@/features/auth/ResetPasswordPage'))
const NotFoundPage = lazyWithRetry(() => import('@/features/NotFoundPage'))
const LegalPage = lazyWithRetry(() => import('@/features/legal/LegalPage'))
const PrivacyPage = lazyWithRetry(() => import('@/features/legal/PrivacyPage'))

/** A page split out of the first bundle, with the fallback shown while its chunk loads. */
function withFallback(Page: ComponentType) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Page />
    </Suspense>
  )
}

const notFound = withFallback(NotFoundPage)

/** Every page, by route; each is mounted at its address in every language. */
const PAGES: [RouteKey, ReactNode][] = [
  ['home', <HomeRoute key="home" />],
  ['dashboard', withFallback(DashboardPage)],
  ['coach', withFallback(CoachPage)],
  ['battle', withFallback(BattlePage)],
  ['puzzle', withFallback(PuzzlePage)],
  ['hunt', withFallback(HuntPage)],
  ['leaderboard', <RequireAuth key="leaderboard">{withFallback(LeaderboardPage)}</RequireAuth>],
  ['login', withFallback(LoginPage)],
  ['register', withFallback(RegisterPage)],
  ['forgotPassword', withFallback(ForgotPasswordPage)],
  ['resetPassword', withFallback(ResetPasswordPage)],
  ['profile', withFallback(ProfilePage)],
  ['settings', withFallback(SettingsPage)],
  ['legal', withFallback(LegalPage)],
  ['privacy', withFallback(PrivacyPage)],
]

export default function App() {
  const { pathname } = useLocation()
  const initialise = useAuthStore((state) => state.initialise)

  // Restores the stored session and follows sign-in/sign-out for the whole app.
  useEffect(() => initialise(), [initialise])

  // Mirrors the progression to Supabase for a signed-in account (deliverable 5).
  useProgressionSync()

  // Brings a page left open for long onto the version in production.
  useFreshPage()

  // Prints the page in the edition the player chose, or the system's.
  useEdition()

  return (
    <LocaleProvider locale={localeOf(pathname)}>
      {/* Redirects an emailed link to the screen it was for, wherever Supabase
          happened to land it. Renders nothing. */}
      <AuthLinkLanding />
      {/* Keeps the title and canonical in step with the route. Renders nothing. */}
      <DocumentHead />
      <Routes>
        <Route element={<AppLayout />}>
          {LOCALES.flatMap((lang) =>
            PAGES.map(([key, page]) => (
              <Route key={`${lang}:${key}`} path={PATHS[lang][key]} element={page} />
            )),
          )}
          {/* In the language of its address, like every page. */}
          <Route path="*" element={notFound} />
        </Route>
      </Routes>
    </LocaleProvider>
  )
}
