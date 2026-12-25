import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PUZZLE_MESSAGES } from '@/features/puzzle/messages'
import PuzzleHeader from '@/features/puzzle/PuzzleHeader'
import PuzzlePage from '@/features/puzzle/PuzzlePage'

vi.mock('@/engine/useStockfish', () => ({
  useStockfish: () => ({
    isReady: true,
    isAnalyzing: false,
    analyze: vi.fn(),
    configureLevel: vi.fn(),
  }),
}))

const t = PUZZLE_MESSAGES.fr

describe('the puzzle page header', () => {
  it('stands above the tabs, though the view that words it is below them', () => {
    render(<PuzzlePage />)
    const title = screen.getByRole('heading', { level: 1, name: t.title })
    const tabs = screen.getByRole('tablist')
    expect(title.compareDocumentPosition(tabs)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('is the open view’s, and only its own, once several have been opened', async () => {
    // The views stay mounted when their tab closes, so each one's header would
    // pile up above the tabs.
    render(<PuzzlePage />)
    await userEvent.click(screen.getByRole('tab', { name: t.tabs.practice }))
    await userEvent.click(screen.getByRole('tab', { name: t.tabs.rush }))
    expect(screen.getAllByRole('heading', { level: 1, hidden: true })).toHaveLength(1)
    expect(screen.getByRole('banner')).toHaveTextContent(t.rush.readySubtitle)
  })

  it('is written in place by a view shown outside the page', () => {
    render(<PuzzleHeader subtitle="Seul" />)
    expect(screen.getByRole('heading', { level: 1, name: t.title })).toBeInTheDocument()
    expect(screen.getByText('Seul')).toBeInTheDocument()
  })
})
