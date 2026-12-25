import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AccuracyHistoryPanel from '@/features/progression/AccuracyHistoryPanel'
import type { AccuracyEntry } from '@/features/progression/accuracyHistory'
import LocaleProvider from '@/i18n/LocaleProvider'
import type { Locale } from '@/i18n/locale'

const game = (accuracy: number, outcome: AccuracyEntry['outcome'] = 'win'): AccuracyEntry => ({
  playedAt: '2026-08-01T12:00:00.000Z',
  accuracy,
  level: 'Intermédiaire',
  outcome,
})
const games = (count: number, accuracy: number) =>
  Array.from({ length: count }, () => game(accuracy))

const show = (entries: AccuracyEntry[], locale: Locale = 'fr') =>
  render(
    <LocaleProvider locale={locale}>
      <AccuracyHistoryPanel entries={entries} />
    </LocaleProvider>,
  )

const bars = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[data-outcome]'),
]

describe('AccuracyHistoryPanel', () => {
  it('says what to do before a first game, and draws nothing', () => {
    const { container } = show([])
    expect(screen.getByText(/^Jouez une partie en Affrontement/)).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
    expect(container).not.toHaveTextContent('%')
  })

  it.each<[Locale, number, string]>([
    ['fr', 1, '64 % sur votre dernière partie'],
    ['fr', 3, '64 % sur vos 3 dernières parties'],
    ['en', 1, '64% in your last game'],
    ['en', 3, '64% over your last 3 games'],
  ])('sums up, in %s, %i game(s) without comparing them', (locale, count, sentence) => {
    const { container } = show(games(count, 64), locale)
    expect(container).toHaveTextContent(sentence)
    expect(container).not.toHaveTextContent(/d'avant|before/)
  })

  it.each<[Locale, number, number, string]>([
    ['fr', 80, 73, "C'est 7 points de mieux que les 5 d'avant : vous progressez."],
    ['fr', 73, 80, "C'est 7 points de moins que les 5 d'avant."],
    ['fr', 71, 70, "C'est 1 point de mieux que les 5 d'avant : vous progressez."],
    ['fr', 70, 70, "Comme les 5 d'avant."],
    ['en', 80, 73, 'That is 7 points better than the 5 before: you are improving.'],
    ['en', 73, 80, 'That is 7 points lower than the 5 before.'],
    ['en', 71, 70, 'That is 1 point better than the 5 before: you are improving.'],
    ['en', 70, 70, 'The same as the 5 before.'],
  ])('compares, in %s, %i % with the %i % before', (locale, recent, previous, sentence) => {
    const { container } = show([...games(5, recent), ...games(5, previous)], locale)
    expect(container).toHaveTextContent(sentence)
  })

  it('draws the last twenty games, the latest on the right', () => {
    const { container } = show(Array.from({ length: 25 }, (_, index) => game(90 - index)))
    const heights = bars(container).map((bar) => bar.style.height)
    expect(heights).toHaveLength(20)
    expect(heights[0]).toBe('71%')
    expect(heights.at(-1)).toBe('90%')
  })

  it('tells a win, a draw and a loss apart by their ink', () => {
    const { container } = show([game(50, 'win'), game(50, 'draw'), game(50, 'loss')])
    expect(new Set(bars(container).map((bar) => bar.className)).size).toBe(3)
  })

  it('keeps the games one by one folded away', () => {
    const { container } = show(games(12, 70))
    expect(container.querySelector('details')).not.toHaveAttribute('open')
    expect(container.querySelectorAll('details li')).toHaveLength(10)
  })
})
