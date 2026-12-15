import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDecimal,
  formatPercent,
  formatSigned,
  formatSignedWhole,
} from '@/utils/format'

describe('format', () => {
  it('writes a decimal comma, never a point', () => {
    expect(formatSigned(1.3, 'fr')).toBe('+1,3')
    expect(formatDecimal(9.5, 'fr')).toBe('9,5')
    for (const value of [0.1, 2.25, 12.8, -3.4]) {
      expect(formatSigned(value, 'fr'), String(value)).not.toContain('.')
      expect(formatDecimal(value, 'fr'), String(value)).not.toContain('.')
    }
  })

  it('signs with a plus and a true minus', () => {
    expect(formatSigned(2, 'fr')).toBe('+2,0')
    expect(formatSigned(-0.4, 'fr')).toBe('\u22120,4')
    expect(formatSigned(-0.4, 'fr')).not.toContain('-')
  })

  it('rounds both signs alike', () => {
    // Evaluations arrive in centipawns, so halves are common: ±25 is ±0.25.
    for (const cp of [5, 25, 125, 250, 1, 49]) {
      const plus = formatSigned(cp / 100, 'fr')
      const minus = formatSigned(-cp / 100, 'fr')
      expect(minus.replace('\u2212', '+'), `${cp}`).toBe(plus)
    }
    expect(formatSigned(-0.25, 'fr')).toBe('\u22120,3')
    expect(formatSigned(-0.05, 'fr')).toBe('\u22120,1')
  })

  it('signs whole numbers the same way', () => {
    expect(formatSignedWhole(3, 'fr')).toBe('+3')
    expect(formatSignedWhole(-3, 'fr')).toBe('\u22123')
    expect(formatSignedWhole(0, 'fr')).toBe('0')
    expect(formatSignedWhole(-0.4, 'fr')).toBe('0')
  })

  it('leaves zero unsigned, even when a tiny negative rounds to it', () => {
    expect(formatSigned(0, 'fr')).toBe('0,0')
    expect(formatSigned(-0.04, 'fr')).toBe('0,0')
    expect(formatSigned(0.04, 'fr')).toBe('0,0')
  })

  it('keeps the percent sign on the line of its number', () => {
    // A plain space would let the sign wrap onto a line of its own.
    expect(formatPercent(91, 'fr')).toMatch(/^91[\u00a0\u202f]%$/)
    expect(formatPercent(0, 'fr')).toMatch(/^0[\u00a0\u202f]%$/)
  })

  it('sets English figures as English does: a decimal point, the percent sign close up', () => {
    expect(formatSigned(1.3, 'en')).toBe('+1.3')
    expect(formatSigned(-0.4, 'en')).toBe('\u22120.4')
    expect(formatSignedWhole(-3, 'en')).toBe('\u22123')
    expect(formatDecimal(9.5, 'en')).toBe('9.5')
    expect(formatPercent(91, 'en')).toBe('91%')
  })

  it('writes a date in the reader’s language', () => {
    // Midday, so no time zone the tests run in moves it to another day.
    const day = '2026-12-15T12:00:00'
    expect(formatDate(day, 'fr')).toBe('15/12/2026')
    expect(formatDate(day, 'en')).toBe('12/15/2026')
    const long = { day: 'numeric', month: 'long' } as const
    expect(formatDate(day, 'fr', long)).toBe('15 décembre')
    expect(formatDate(day, 'en', long)).toBe('December 15')
  })
})
