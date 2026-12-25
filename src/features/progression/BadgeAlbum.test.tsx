import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import BadgeAlbum from '@/features/progression/BadgeAlbum'
import { EMPTY_PROGRESS } from '@/features/puzzle/progress'
import { EMPTY_STATS, type ProgressionStats } from '@/store/useProgressionStore'

const show = (stats: Partial<ProgressionStats>, unlocked: string[] = []) =>
  render(
    <BadgeAlbum
      source={{
        stats: { ...EMPTY_STATS, ...stats },
        huntScores: {},
        puzzleProgress: EMPTY_PROGRESS,
      }}
      unlocked={unlocked}
    />,
  )

/** The badge in its mode's row: the nearest one is named twice. */
const tile = (label: string) =>
  screen.getAllByRole('listitem').find((item) => within(item).queryByText(label) !== null)!

describe('BadgeAlbum', () => {
  it('says in words which badges are earned, not only in ink', () => {
    show({ gamesWon: 1 })
    expect(tile('Première victoire')).toHaveTextContent('Obtenu')
    expect(tile('Premier mat')).toHaveTextContent('À obtenir')
    expect(tile('Premier mat')).not.toHaveTextContent('Obtenu')
  })

  it('says how far along a badge is', () => {
    show({ gamesPlayed: 5 })
    expect(tile('Vétéran')).toHaveTextContent('5 / 25')
    expect(within(tile('Vétéran')).getByRole('progressbar', { name: 'Vétéran' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    )
  })

  it('gives no accuracy before enough games to tell it', () => {
    show({ battleAccuracy: 68, battleAccuracySamples: 2 })
    expect(tile('Précision')).toHaveTextContent('À obtenir')
    expect(within(tile('Précision')).queryByRole('progressbar')).toBeNull()
  })

  it('keeps a badge earned once, though the average has fallen since', () => {
    show({ battleAccuracy: 60, battleAccuracySamples: 9 }, ['precision'])
    expect(tile('Précision')).toHaveTextContent('Obtenu')
  })

  it('counts them, in all and by mode', () => {
    show({ gamesWon: 1, checkmatesDelivered: 1, huntCaptures: 50 })
    expect(screen.getByText('3 obtenus sur 20')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Affrontement' })).toHaveTextContent('2 sur 6')
    expect(screen.getByRole('region', { name: 'Chasse' })).toHaveTextContent('1 sur 3')
  })

  it('shows as earned a badge deserved before it existed', () => {
    show({ puzzlesSolved: 600 })
    expect(tile('500 puzzles')).toHaveTextContent('Obtenu')
  })

  it('names the nearest badge, and none before one is begun', () => {
    const { unmount } = show({ bestPuzzleStreak: 5 })
    expect(screen.getByText('Le plus proche').parentElement).toHaveTextContent('Série de 7 jours')
    unmount()
    show({})
    expect(screen.queryByText('Le plus proche')).toBeNull()
  })
})
