import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ENGINE_LEVELS } from '@/engine/levels'
import BattlePage from '@/features/battle/BattlePage'
import BattleSetup from '@/features/battle/BattleSetup'
import type { BattleEnding, UseBattleGame } from '@/features/battle/useBattleGame'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES, type Locale } from '@/i18n/locale'
import { frenchIn } from '@/test/frenchIn'

// The board and the move list are said in the next pull request; the page is
// read around them.
vi.mock('@/components/Board', () => ({
  BlindBoard: () => null,
  BoardControls: () => null,
  ChessBoard: () => null,
  MoveHistory: () => null,
  MoveInput: () => null,
}))

let battle: UseBattleGame
vi.mock('@/features/battle/useBattleGame', () => ({ useBattleGame: () => battle }))

const ENDINGS: BattleEnding[] = [
  'checkmate-win',
  'checkmate-loss',
  'stalemate',
  'draw',
  'time-draw',
  'time-loss',
  'time-win',
  'resigned',
]

function state(overrides: Partial<UseBattleGame> = {}): UseBattleGame {
  return {
    phase: 'playing',
    game: {
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      turn: 'b',
      history: [],
      sanHistory: ['e4'],
      status: { isOver: false, isCheck: true, reason: null, winner: null },
      pgn: '',
    },
    clock: { enabled: true, whiteMs: 9_400, blackMs: 300_000, active: 'w', flagged: null },
    level: ENGINE_LEVELS[5]!,
    playerColor: 'w',
    isThinking: false,
    isEngineReady: true,
    isEngineStalled: false,
    result: null,
    ...overrides,
  } as UseBattleGame
}

function renderIn(locale: Locale, node: ReactNode) {
  return render(
    <LocaleProvider locale={locale}>
      <MemoryRouter>{node}</MemoryRouter>
    </LocaleProvider>,
  )
}

describe.each(LOCALES)('Battle, in %s', (locale) => {
  /** In English nothing French, and something said; in French, French found (the control). */
  const check = (container: HTMLElement) => {
    expect(container.textContent?.trim()).toBeTruthy()
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  }

  beforeEach(() => {
    battle = state()
  })

  afterEach(() => {
    document.documentElement.lang = 'fr'
  })

  it('the setup, every level, colour and time control', () => {
    const { container } = renderIn(locale, <BattleSetup onStart={vi.fn()} />)
    check(container)
  })

  it('the setup of a game taken up, and of an engine that failed to load', () => {
    const resume = { fen: battle.game.fen, color: 'b' as const, san: 'e5', levelId: 2 as const }
    const { container } = renderIn(
      locale,
      <>
        <BattleSetup onStart={vi.fn()} resume={resume} />
        <BattleSetup onStart={vi.fn()} engineFailed />
        <BattleSetup onStart={vi.fn()} disabled />
        <BattleSetup
          onStart={vi.fn()}
          saved={{ levelId: 1, colorChoice: 'black', timeControlId: 'rapid' }}
        />
      </>,
    )
    check(container)
  })

  it('a game on the clock, the engine stalled', () => {
    battle = state({ isEngineStalled: true })
    const { container } = renderIn(locale, <BattlePage />)
    check(container)
  })

  it.each(ENDINGS)('a game that ended in %s', (ending) => {
    const outcome = ending.endsWith('win') ? 'win' : /loss|resigned/.test(ending) ? 'loss' : 'draw'
    battle = state({ phase: 'over', result: { outcome, ending } })
    const { container } = renderIn(locale, <BattlePage />)
    check(container)
  })
})
