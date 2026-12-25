import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import type { ComponentType } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import LegalPage from '@/features/legal/LegalPage'
import PrivacyPage from '@/features/legal/PrivacyPage'
import { PATHS } from '@/routes'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import type { ProgressionSnapshot, ProgressionStats } from '@/store/useProgressionStore'
import { frenchIn } from '@/test/frenchIn'

// Reporting on, so the section that only shows when Sentry is configured is read too.
vi.mock('@/lib/monitoring', () => ({ isMonitoringEnabled: true }))

const PAGES: [string, ComponentType][] = [
  ['legal notice', LegalPage],
  ['privacy policy', PrivacyPage],
]

const renderIn = (Page: ComponentType, locale: Locale) =>
  render(
    <LocaleProvider locale={locale}>
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    </LocaleProvider>,
  )

const BINDING = /Only the French version is legally binding/

describe.each(PAGES)('The %s', (_, Page) => {
  it.each(LOCALES)('is written whole in %s', (locale) => {
    const { container } = renderIn(Page, locale)
    expect(container.textContent).not.toBe('')
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  })

  it('says, in English only, that the French text is the one that binds', () => {
    renderIn(Page, 'en')
    expect(screen.getByText(BINDING)).toBeInTheDocument()
    renderIn(Page, 'fr')
    expect(screen.getAllByText(BINDING)).toHaveLength(1)
  })

  it('has as many sections in English as in French', () => {
    const sections = (locale: Locale) => {
      const { unmount } = renderIn(Page, locale)
      const count = screen.getAllByRole('heading', { level: 2 }).length
      unmount()
      return count
    }
    expect(sections('en')).toBe(sections('fr'))
  })
})

// A processor added to one language and forgotten in the other would leave half
// the players uninformed.
it.each(LOCALES)('names in %s every company that receives player data', (locale) => {
  const { container } = renderIn(PrivacyPage, locale)
  for (const processor of ['Supabase', 'OVHcloud', 'OpenAI', 'Sentry']) {
    expect(container).toHaveTextContent(processor)
  }
})

it.each(LOCALES)('sends a player in %s to the page that deletes an account', (locale) => {
  renderIn(PrivacyPage, locale)
  expect(screen.getByRole('link', { name: /^(réglages|settings)$/ })).toHaveAttribute(
    'href',
    PATHS[locale].settings,
  )
})

it('promises to keep a backup for as long as the script does', () => {
  const days = /^KEEP_DAYS=(\d+)$/m.exec(readFileSync('scripts/db-backup.sh', 'utf8'))?.[1]
  expect(days).toBeDefined()
  const { container: french } = renderIn(PrivacyPage, 'fr')
  expect(french).toHaveTextContent(`${days} jours au plus`)
  const { container: english } = renderIn(PrivacyPage, 'en')
  expect(english).toHaveTextContent(`${days} days at most`)
})

// The policy lists what an account holds. A field of the synced row it does not
// speak of is data taken without saying so, as the mistakes' positions were.
const RECORDED: Record<keyof ProgressionSnapshot, Record<Locale, RegExp>> = {
  xp: { fr: /points d'expérience/, en: /experience points/ },
  stats: { fr: /statistiques/, en: /statistics/ },
  unlockedBadges: { fr: /badges débloqués/, en: /unlocked badges/ },
  huntScores: { fr: /scores de la Chasse/, en: /Piece Hunt scores/ },
  puzzleProgress: { fr: /la position, le coup que vous aviez joué/, en: /the position, the move/ },
  accuracyHistory: { fr: /historique de votre précision/, en: /history of your accuracy/ },
  daily: { fr: /challenges du jour/, en: /today’s challenges/ },
  activities: { fr: /dernières actions/, en: /most recent actions/ },
}

// The statistics it keeps, one by one: a counter added is data taken too.
const COUNTED: Record<keyof ProgressionStats, Record<Locale, RegExp>> = {
  gamesPlayed: { fr: /parties jouées/, en: /games played/ },
  gamesWon: { fr: /jouées, gagnées/, en: /played, won/ },
  battleAccuracy: { fr: /précision moyenne/, en: /average accuracy/ },
  battleAccuracySamples: { fr: /et analysées/, en: /and reviewed/ },
  puzzlesSolved: { fr: /puzzles résolus/, en: /puzzles solved/ },
  flawlessPuzzles: { fr: /puzzles résolus/, en: /puzzles solved/ },
  bestHuntScore: { fr: /scores de la Chasse/, en: /Piece Hunt scores/ },
  huntCaptures: { fr: /captures/, en: /captures/ },
  checkmatesDelivered: { fr: /mats/, en: /checkmates/ },
  bestPuzzleStreak: { fr: /série de puzzles/, en: /puzzle streak/ },
  gamesAnalysed: { fr: /et analysées/, en: /and reviewed/ },
  mistakesSolved: { fr: /erreurs corrigées/, en: /mistakes corrected/ },
  blindfoldWins: { fr: /gagnées à l'aveugle/, en: /won blindfold/ },
  levelsBeaten: { fr: /niveaux battus/, en: /levels beaten/ },
}

it.each(LOCALES)('says in %s everything an account keeps of the progression', (locale) => {
  const { container } = renderIn(PrivacyPage, locale)
  for (const words of [...Object.values(RECORDED), ...Object.values(COUNTED)])
    expect(container).toHaveTextContent(words[locale])
})
