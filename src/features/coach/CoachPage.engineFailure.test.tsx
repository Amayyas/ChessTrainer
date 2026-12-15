import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import CoachPage from '@/features/coach/CoachPage'

// Apart from CoachPage.test.tsx, which runs the real hook: under jsdom there
// is no Worker, so that engine never gets far enough to fail.
const engine = vi.hoisted(() => ({ retry: vi.fn() }))

vi.mock('@/engine/useStockfish', () => ({
  useStockfish: () => ({
    isReady: false,
    hasFailed: true,
    retry: engine.retry,
    isAnalyzing: false,
    analyze: () => Promise.resolve(null),
    configureLevel: () => Promise.resolve(),
  }),
}))

describe('CoachPage when the engine could not be loaded', () => {
  it('says so in place of "loading", and offers to try again', async () => {
    render(
      <MemoryRouter>
        <CoachPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('IA indisponible')).toBeInTheDocument()
    expect(screen.queryByText(/Chargement de l.IA/)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(engine.retry).toHaveBeenCalledTimes(1)
  })
})
