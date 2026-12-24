import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ENGINE_LEVELS } from '@/engine/levels'
import { LEVEL_TEXT } from '@/engine/levelText'
import LandingPage from '@/features/home/LandingPage'
import { LANDING_MESSAGES } from '@/features/home/messages'
import LocaleProvider from '@/i18n/LocaleProvider'
import { LOCALES } from '@/i18n/locale'
import { frenchIn } from '@/test/frenchIn'
import { MOVE_QUALITY_ORDER } from '@/utils/evaluation'
import { GRADE_TEXT } from '@/utils/gradeText'

vi.mock('@/hooks/useAfterLoad', () => ({ useAfterLoad: () => false }))

describe.each(LOCALES)('The landing page, in %s', (locale) => {
  const t = LANDING_MESSAGES[locale]

  const renderIn = () =>
    render(
      <LocaleProvider locale={locale}>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </LocaleProvider>,
    )

  it('says the whole page in the reader’s language', () => {
    const { container } = renderIn()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t.tagline)
    if (locale === 'en') expect(frenchIn(container)).toEqual([])
    else expect(frenchIn(container)).not.toEqual([])
  })

  it('quotes the ladder that ships, in either language', () => {
    renderIn()
    const floor = ENGINE_LEVELS[0]!.elo
    const ceiling = ENGINE_LEVELS[ENGINE_LEVELS.length - 1]!.elo
    expect(
      screen.getByText(t.levelsBody(ENGINE_LEVELS.length, floor, ceiling).replace(/\s+/g, ' ')),
    ).toBeInTheDocument()
    for (const level of ENGINE_LEVELS) {
      expect(screen.getByText(LEVEL_TEXT[locale][level.id].label)).toBeInTheDocument()
    }
  })

  it('names every grade in the key', () => {
    renderIn()
    const key = screen.getByRole('list', { name: GRADE_TEXT[locale].key })
    const rows = within(key).getAllByRole('listitem')
    rows.forEach((row, index) => {
      expect(row).toHaveTextContent(GRADE_TEXT[locale].names[MOVE_QUALITY_ORDER[index]!].label)
    })
  })
})
