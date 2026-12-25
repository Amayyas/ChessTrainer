import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import AppLayout from '@/components/Layout/AppLayout'
import { BADGES_HASH } from '@/features/progression/badges'
import { PATHS } from '@/routes'
import { useProgressionStore } from '@/store/useProgressionStore'

const store = () => useProgressionStore.getState()

function Address() {
  const { pathname, hash } = useLocation()
  return <pre data-testid="address">{pathname + hash}</pre>
}

// The whole shell: it is what holds the live region and decides to fetch the notice.
const show = () =>
  render(
    <MemoryRouter initialEntries={[PATHS.fr.battle]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="*" element={<Address />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
const region = () => screen.getByRole('status')
const winByMate = () =>
  act(() => store().recordBattle({ outcome: 'win', byCheckmate: true, levelId: 1 }))

beforeEach(() => {
  window.localStorage.clear()
  store().reset()
})

describe('BadgeNotice', () => {
  it('says nothing while no badge waits', () => {
    show()
    expect(region()).toBeEmptyDOMElement()
  })

  it('says a badge just earned, in a region already there to be heard', async () => {
    show()
    const before = region()
    act(() => store().unlockBadges(['veteran']))
    expect(await screen.findByText('Badge obtenu : Vétéran.')).toBeInTheDocument()
    expect(region()).toBe(before)
    expect(before).toHaveTextContent('Badge obtenu : Vétéran.')
  })

  it('says several in one sentence', async () => {
    show()
    winByMate()
    expect(
      await screen.findByText('2 badges obtenus : Première victoire, Premier mat.'),
    ).toBeInTheDocument()
  })

  it('is gone once closed, and does not come back on the next visit', async () => {
    const { unmount } = show()
    winByMate()
    await userEvent.click(await screen.findByRole('button', { name: 'Fermer' }))
    expect(region()).toBeEmptyDOMElement()
    unmount()

    await useProgressionStore.persist.rehydrate()
    show()
    expect(region()).toBeEmptyDOMElement()
    expect(store().unlockedBadges).toContain('first-win')
  })

  it('waits for a player who left before reading it', async () => {
    winByMate()
    await useProgressionStore.persist.rehydrate()
    show()
    expect(await screen.findByText(/^2 badges obtenus/)).toBeInTheDocument()
  })

  it('leads to the collection, and counts as read', async () => {
    show()
    winByMate()
    await userEvent.click(await screen.findByRole('link', { name: 'Voir mes badges' }))
    expect(screen.getByTestId('address')).toHaveTextContent(PATHS.fr.profile + BADGES_HASH)
    expect(store().pendingBadges).toEqual([])
  })
})
