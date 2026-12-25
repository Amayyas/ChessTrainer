import type { Session } from '@supabase/supabase-js'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ENGINE_LEVELS } from '@/engine/levels'
import HomePage from '@/features/home/HomePage'
import { HOME_MESSAGES } from '@/features/home/messages'
import ModeGrid from '@/features/home/ModeGrid'
import LeaderboardPage from '@/features/leaderboard/LeaderboardPage'
import { LEADERBOARD_MESSAGES } from '@/features/leaderboard/messages'
import type { LeaderboardRow } from '@/features/leaderboard/useLeaderboard'
import { ACTIVITY_TEXT } from '@/features/progression/activityText'
import AccuracyHistoryPanel from '@/features/progression/AccuracyHistoryPanel'
import type { AccuracyEntry } from '@/features/progression/accuracyHistory'
import BadgeAlbum from '@/features/progression/BadgeAlbum'
import BadgeNotice from '@/features/progression/BadgeNotice'
import { BADGES } from '@/features/progression/badges'
import { CHALLENGE_POOL } from '@/features/progression/challenges'
import LevelBar from '@/features/progression/LevelBar'
import { levelFromXp, totalXpForLevel, MAX_LEVEL } from '@/features/progression/levels'
import { PROGRESSION_MESSAGES } from '@/features/progression/messages'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { useAuthStore } from '@/store/useAuthStore'
import { EMPTY_PROGRESS } from '@/features/puzzle/progress'
import { EMPTY_STATS, useProgressionStore } from '@/store/useProgressionStore'
import { frenchIn } from '@/test/frenchIn'

const board = vi.hoisted(() => ({
  rows: [] as LeaderboardRow[],
  isLoading: false,
  failed: false,
}))
vi.mock('@/features/leaderboard/useLeaderboard', async (original) => ({
  ...(await original<typeof import('@/features/leaderboard/useLeaderboard')>()),
  useLeaderboard: () => board,
}))

const row = (id: number, userId: string, piece: string): LeaderboardRow => ({
  id,
  userId,
  username: `player${id}`,
  avatarPiece: 'n',
  photoPath: userId === 'me' ? null : `photos/${id}.jpg`,
  piece,
  score: 1000 - id,
  captures: id,
  playedAt: '2026-12-01T10:00:00Z',
})

/** Twelve reviewed games, so the trend and the "last ten of" line both show. */
const history: AccuracyEntry[] = Array.from({ length: 12 }, (_, index) => ({
  playedAt: new Date(Date.UTC(2026, 11, 12 - index, 18)).toISOString(),
  accuracy: 60 + index,
  level: ENGINE_LEVELS[index % ENGINE_LEVELS.length]!.label,
  outcome: (['win', 'loss', 'draw'] as const)[index % 3]!,
}))

describe.each(LOCALES)('Progression, the dashboard and the leaderboard, in %s', (locale) => {
  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: HTMLElement) => {
    expect(container.textContent?.trim()).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  const renderIn = (node: ReactNode) =>
    render(
      <LocaleProvider locale={locale}>
        <MemoryRouter>{node}</MemoryRouter>
      </LocaleProvider>,
    )

  const initialAuth = useAuthStore.getState()

  beforeEach(() => {
    useProgressionStore.getState().reset()
    useAuthStore.setState(initialAuth, true)
    Object.assign(board, { rows: [], isLoading: false, failed: false })
  })

  afterEach(() => {
    document.documentElement.lang = 'fr'
  })

  it('says an empty dashboard', () => {
    const { container } = renderIn(<HomePage />)
    expect(screen.getByText(HOME_MESSAGES[locale].noActivity)).toBeInTheDocument()
    check(container)
  })

  it('says a dashboard with every kind of activity', () => {
    const fr = ACTIVITY_TEXT.fr
    const at = '2026-12-01T10:00:00Z'
    useProgressionStore.setState({
      xp: 1234,
      activities: [
        { id: '1', kind: 'battle', label: fr.battle.win(ENGINE_LEVELS[5]!.label), xp: 60, at },
        { id: '2', kind: 'puzzle', label: fr.flawlessPuzzle, xp: 30, at },
        { id: '3', kind: 'hunt', label: fr.hunt(340, 'Cavalier'), xp: 3, at },
        { id: '4', kind: 'coach', label: fr.coach, xp: 25, at },
        { id: '5', kind: 'battle', label: fr.battle.loss(ENGINE_LEVELS[0]!.label), xp: 15, at },
      ],
    })
    const { container } = renderIn(<HomePage />)
    expect(screen.getByText(ACTIVITY_TEXT[locale].coach)).toBeInTheDocument()
    check(container)
  })

  it('says every mode card', () => {
    const { container } = renderIn(<ModeGrid />)
    for (const mode of Object.values(HOME_MESSAGES[locale].modes)) {
      expect(screen.getByRole('heading', { name: mode.title })).toBeInTheDocument()
    }
    check(container)
  })

  it('says the level bar, and the top of the ladder', () => {
    const view = renderIn(<LevelBar progress={levelFromXp(150)} />)
    check(view.container)
    view.unmount()
    const top = renderIn(<LevelBar progress={levelFromXp(totalXpForLevel(MAX_LEVEL))} />)
    expect(screen.getByText(PROGRESSION_MESSAGES[locale].maxLevel)).toBeInTheDocument()
    check(top.container)
  })

  it('says the accuracy history, empty and full', () => {
    const empty = renderIn(<AccuracyHistoryPanel entries={[]} />)
    check(empty.container)
    empty.unmount()
    const full = renderIn(<AccuracyHistoryPanel entries={history} />)
    expect(screen.getByRole('img')).toBeInTheDocument()
    check(full.container)
  })

  it('says the badges: earned, begun and not begun', () => {
    const t = PROGRESSION_MESSAGES[locale].album
    const { container } = renderIn(
      <BadgeAlbum
        source={{
          stats: { ...EMPTY_STATS, gamesWon: 1, puzzlesSolved: 40 },
          huntScores: {},
          puzzleProgress: EMPTY_PROGRESS,
        }}
        unlocked={[]}
      />,
    )
    for (const words of [t.earned, t.nearest]) expect(screen.getByText(words)).toBeInTheDocument()
    expect(screen.getAllByText(t.toEarn)).not.toHaveLength(0)
    check(container)
  })

  it.each([['first-win'], ['first-win', 'streak-30']])('announces %s and %s', (...ids) => {
    useProgressionStore.setState({ pendingBadges: ids.filter(Boolean) })
    const { container } = renderIn(<BadgeNotice />)
    check(container)
  })

  it('names every badge and every challenge', () => {
    const t = PROGRESSION_MESSAGES[locale]
    const list = document.createElement('ul')
    for (const badge of BADGES) {
      const item = document.createElement('li')
      item.textContent = `${t.badges[badge.id].label}. ${t.badges[badge.id].description}`
      list.append(item)
    }
    for (const challenge of CHALLENGE_POOL) {
      const item = document.createElement('li')
      item.textContent = t.challenges[challenge.id]
      list.append(item)
    }
    check(list)
  })

  it('says the leaderboard: loading, failed, empty and full', async () => {
    const t = LEADERBOARD_MESSAGES[locale]
    board.isLoading = true
    const view = renderIn(<LeaderboardPage />)
    check(view.container)

    Object.assign(board, { isLoading: false, failed: true })
    view.rerender(
      <LocaleProvider locale={locale}>
        <MemoryRouter>
          <LeaderboardPage />
        </MemoryRouter>
      </LocaleProvider>,
    )
    expect(screen.getByText(t.loadFailed)).toBeInTheDocument()
    expect(screen.getByText(t.empty)).toBeInTheDocument()
    check(view.container)
    view.unmount()

    useAuthStore.setState({
      session: { user: { id: 'me' } } as Session,
      reportPhoto: vi.fn(async () => false),
    })
    Object.assign(board, {
      failed: false,
      rows: [row(1, 'other', 'q'), row(2, 'me', 'n'), row(3, 'third', 'b')],
    })
    const full = renderIn(<LeaderboardPage />)
    expect(screen.getByText(t.you)).toBeInTheDocument()
    check(full.container)

    // The report, asked and refused.
    await userEvent.click(screen.getByRole('button', { name: t.report.reportOf('player1') }))
    // The page text is matched with its spaces collapsed; the French has a non-breaking one.
    expect(screen.getByText(t.report.confirm.replace(/\s+/g, ' '))).toBeInTheDocument()
    check(full.container)
    await userEvent.click(screen.getByRole('button', { name: t.report.send }))
    expect(await screen.findByText(t.report.failed)).toBeInTheDocument()
    check(full.container)
  })
})
