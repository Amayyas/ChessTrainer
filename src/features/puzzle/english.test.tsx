import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ENDGAMES } from '@/features/puzzle/endgames'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import { addDays, type MistakePuzzle } from '@/features/puzzle/mistakes'
import { dayKey } from '@/features/puzzle/progress'
import PuzzlePage from '@/features/puzzle/PuzzlePage'
import { PUZZLES } from '@/features/puzzle/puzzles'
import { RUSH_MAX_STRIKES } from '@/features/puzzle/rushSet'
import { DEFAULT_DIFFICULTY } from '@/features/puzzle/usePracticeSession'
import {
  HOLD_MOVES,
  type EndgameEnding,
  type UseEndgameSession,
  type Verdict,
} from '@/features/puzzle/useEndgameSession'
import type { UseMistakeSession } from '@/features/puzzle/useMistakeSession'
import type { UsePracticeSession } from '@/features/puzzle/usePracticeSession'
import type { UsePuzzleSession } from '@/features/puzzle/usePuzzleSession'
import type { UseRushSession } from '@/features/puzzle/useRushSession'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import { useProgressionStore } from '@/store/useProgressionStore'
import { frenchIn } from '@/test/frenchIn'

// The board is said in the next pull request; the page is read around it.
vi.mock('@/components/Board', () => ({
  BoardControls: () => null,
  ChessBoard: () => null,
  MoveInput: () => null,
}))
vi.mock('@/engine/useStockfish', () => ({
  useStockfish: () => ({
    isReady: true,
    isAnalyzing: false,
    analyze: vi.fn(),
    configureLevel: vi.fn(),
  }),
}))

// Each session runs for real; a test lays the state it needs over it.
const patch: {
  daily?: Partial<UsePuzzleSession>
  practice?: Partial<UsePracticeSession>
  rush?: Partial<UseRushSession>
  endgame?: Partial<UseEndgameSession>
  mistake?: Partial<UseMistakeSession>
} = {}
vi.mock('@/features/puzzle/usePuzzleSession', async (original) => {
  const real = await original<typeof import('@/features/puzzle/usePuzzleSession')>()
  return { ...real, usePuzzleSession: () => ({ ...real.usePuzzleSession(), ...patch.daily }) }
})
vi.mock('@/features/puzzle/usePracticeSession', async (original) => {
  const real = await original<typeof import('@/features/puzzle/usePracticeSession')>()
  return {
    ...real,
    usePracticeSession: () => ({ ...real.usePracticeSession(), ...patch.practice }),
  }
})
vi.mock('@/features/puzzle/useRushSession', async (original) => {
  const real = await original<typeof import('@/features/puzzle/useRushSession')>()
  return { ...real, useRushSession: () => ({ ...real.useRushSession(), ...patch.rush }) }
})
vi.mock('@/features/puzzle/useEndgameSession', async (original) => {
  const real = await original<typeof import('@/features/puzzle/useEndgameSession')>()
  return {
    ...real,
    useEndgameSession: (endgame: Parameters<typeof real.useEndgameSession>[0]) => ({
      ...real.useEndgameSession(endgame),
      ...patch.endgame,
    }),
  }
})
vi.mock('@/features/puzzle/useMistakeSession', async (original) => {
  const real = await original<typeof import('@/features/puzzle/useMistakeSession')>()
  return {
    ...real,
    useMistakeSession: (puzzle: MistakePuzzle | null) => ({
      ...real.useMistakeSession(puzzle),
      ...patch.mistake,
    }),
  }
})

const VERDICTS: Verdict[] = (
  [
    'defence-broke',
    'promoted',
    'promotion-lost',
    'no-longer-winning',
    'mated',
    'got-mated',
    'moves-held',
  ] satisfies EndgameEnding[]
)
  .map((ending): Verdict => ({ won: ending === 'promoted' || ending === 'mated', ending }))
  .concat(
    (['stalemate', 'threefold', 'fifty-move', 'insufficient', 'draw'] as const).flatMap((draw) => [
      { won: true, ending: 'draw-held', draw },
      { won: false, ending: 'draw-thrown', draw },
    ]),
  )

const mistake = (overrides: Partial<MistakePuzzle> = {}): MistakePuzzle => ({
  id: 'm1',
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
  best: 'g7g6',
  bestEval: { cp: 120, mate: null },
  played: 'Nf6',
  createdAt: '2026-11-20T10:00:00.000Z',
  due: dayKey(),
  streak: 0,
  ...overrides,
})

const hold = (mistakes: MistakePuzzle[]) =>
  useProgressionStore.getState().setPuzzleProgress((p) => ({ ...p, mistakes }))

describe.each(LOCALES)('Puzzles, in %s', (locale) => {
  const t = PUZZLE_MESSAGES[locale]

  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: HTMLElement) => {
    expect(container.textContent?.trim()).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  const renderPage = () =>
    render(
      <LocaleProvider locale={locale}>
        <PuzzlePage />
      </LocaleProvider>,
    )

  /** The panel of the tab now shown. */
  const panel = () => screen.getByRole('tabpanel')

  const open = async (tab: keyof typeof t.tabs) =>
    userEvent.click(screen.getByRole('tab', { name: t.tabs[tab] }))

  beforeEach(() => {
    useProgressionStore.getState().reset()
    for (const key of Object.keys(patch)) delete patch[key as keyof typeof patch]
  })

  afterEach(() => {
    document.documentElement.lang = 'fr'
  })

  it('says the daily puzzle, then every hint', async () => {
    const { container } = renderPage()
    check(container)
    for (let level = 0; level < 3; level += 1) {
      await userEvent.click(within(panel()).getAllByRole('button').at(-1)!)
      check(panel())
    }
    expect(within(panel()).getByRole('button', { name: t.allHints })).toBeDisabled()
  })

  it('says a right and a wrong move under the board', () => {
    patch.daily = { feedback: 'correct' }
    const view = renderPage()
    expect(screen.getByText(t.goodMove)).toBeInTheDocument()
    patch.daily = { feedback: 'wrong' }
    view.rerender(
      <LocaleProvider locale={locale}>
        <PuzzlePage />
      </LocaleProvider>,
    )
    expect(screen.getByText(t.wrongMove)).toBeInTheDocument()
    check(panel())
  })

  it('says a solved puzzle and the summary of the series', () => {
    patch.daily = { isSolved: true }
    const view = renderPage()
    check(panel())

    patch.daily = {
      isSessionOver: true,
      scores: [{ puzzleId: 'a', points: 80, errors: 1, hints: 1, elapsedMs: 75_000 }],
      totalPoints: 80,
    }
    view.rerender(
      <LocaleProvider locale={locale}>
        <PuzzlePage />
      </LocaleProvider>,
    )
    expect(screen.getByText(t.dailySummary)).toBeInTheDocument()
    check(panel())
  })

  it('says free practice, and a band run dry', async () => {
    renderPage()
    await open('practice')
    check(panel())

    patch.practice = { puzzle: null }
    await open('daily')
    await open('practice')
    expect(
      screen.getByText(t.practiceExhausted(t.difficulties[DEFAULT_DIFFICULTY])),
    ).toBeInTheDocument()
    check(panel())
  })

  it('says the Rush before, during and after a run', async () => {
    const runs = [
      { score: 14, at: '2026-11-12T10:00:00.000Z' },
      { score: 9, at: '2026-11-15T10:00:00.000Z' },
    ]
    patch.rush = { ranking: runs }
    const view = renderPage()
    await open('rush')
    check(panel())

    const rerender = () =>
      view.rerender(
        <LocaleProvider locale={locale}>
          <PuzzlePage />
        </LocaleProvider>,
      )
    const puzzle = PUZZLES[0]!
    patch.rush = { phase: 'running', puzzle, isPaused: true, solved: 3, strikes: 1, ranking: runs }
    rerender()
    expect(screen.getByText(t.rush.runSubtitle(3))).toBeInTheDocument()
    check(panel())

    for (const strikes of [1, RUSH_MAX_STRIKES]) {
      patch.rush = {
        phase: 'over',
        puzzle,
        ranking: runs,
        lastRun: runs[0]!,
        isNewBest: true,
        solved: 14,
        strikes,
      }
      rerender()
      expect(screen.getByText(t.rush.summary)).toBeInTheDocument()
      check(panel())
    }
  })

  it('says the list of endgames, each one, and every way one ends', async () => {
    renderPage()
    await open('endgames')
    check(panel())

    for (const endgame of ENDGAMES) {
      await userEvent.click(
        screen.getByRole('button', { name: new RegExp(t.endgames.text[endgame.id]!.title) }),
      )
      check(panel())
      await userEvent.click(screen.getByRole('button', { name: t.endgames.all }))
    }
  })

  it.each(VERDICTS.map((verdict) => [`${verdict.ending} ${verdict.draw ?? ''}`, verdict] as const))(
    'says the ending %s',
    async (_name, verdict) => {
      patch.endgame = { status: verdict.won ? 'won' : 'failed', verdict }
      renderPage()
      await open('endgames')
      await userEvent.click(within(panel()).getAllByRole('button')[0]!)
      const e = t.endgames
      const said =
        verdict.ending === 'draw-held' || verdict.ending === 'draw-thrown'
          ? e.endings[verdict.ending](e.draws[verdict.draw!])
          : verdict.ending === 'moves-held'
            ? e.endings['moves-held'](HOLD_MOVES)
            : e.endings[verdict.ending]()
      expect(screen.getByText(said)).toBeInTheDocument()
      check(panel())
    },
  )

  it('says the mistakes tab with nothing held, nothing due, and one to answer', async () => {
    const view = renderPage()
    await open('mistakes')
    check(panel())

    act(() => hold([mistake({ due: addDays(dayKey(), 3) })]))
    check(panel())

    act(() => hold([mistake()]))
    check(panel())
    view.unmount()
  })

  it.each(['checking', 'right', 'wrong', 'unchecked'] as const)(
    'says a mistake answered: %s',
    async (status) => {
      hold([mistake()])
      patch.mistake = { status, answer: 'g6' }
      renderPage()
      await open('mistakes')
      check(panel())
    },
  )
})

// English counts zero in the plural, French in the singular: "0 days", "0 jour".
it('counts in the plural of each language', () => {
  const counted = (locale: Locale, count: number) => {
    const t = PUZZLE_MESSAGES[locale]
    return [
      t.streak(count),
      t.scoreLine(100, '1 s', count),
      t.rush.puzzles(count),
      t.rush.runSubtitle(count),
      t.rush.yourRecord(count),
    ].map((line) => /\b(jour|erreur|puzzle|day|error)(s?)\b/.exec(line)?.[2])
  }
  const singular = Array(5).fill('')
  const plural = Array(5).fill('s')
  expect([0, 1, 2].map((count) => counted('en', count))).toEqual([plural, singular, plural])
  expect([0, 1, 2].map((count) => counted('fr', count))).toEqual([singular, singular, plural])
})
