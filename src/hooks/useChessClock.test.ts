import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TIME_CONTROLS, formatClock, getTimeControl, useChessClock } from '@/hooks/useChessClock'

describe('TIME_CONTROLS', () => {
  it('matches the documented list', () => {
    expect(TIME_CONTROLS.map((c) => c.id)).toEqual(['bullet', 'blitz', 'rapid', 'unlimited'])
    expect(getTimeControl('rapid')).toMatchObject({ initialMs: 600_000, incrementMs: 5_000 })
    expect(getTimeControl('unlimited').initialMs).toBe(0)
  })
})

describe('formatClock', () => {
  it('shows minutes and seconds above ten seconds', () => {
    expect(formatClock(600_000, 'fr')).toBe('10:00')
    expect(formatClock(65_000, 'fr')).toBe('1:05')
  })

  it('shows tenths under ten seconds', () => {
    expect(formatClock(9_400, 'fr')).toBe('9,4')
  })

  it('truncates instead of rounding, so it never shows 10,0', () => {
    expect(formatClock(9_999, 'fr')).toBe('9,9')
    expect(formatClock(10_000, 'fr')).toBe('0:10')
  })

  it('sets its tenths with the reader’s decimal mark', () => {
    expect(formatClock(9_400, 'en')).toBe('9.4')
  })

  it('never goes negative', () => {
    expect(formatClock(-500, 'fr')).toBe('0,0')
  })
})

describe('useChessClock', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('is disabled without a time limit', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('unlimited')))
    expect(result.current.enabled).toBe(false)
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current.active).toBeNull()
  })

  it('counts down the running side only', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('blitz')))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(3_000))

    expect(result.current.whiteMs).toBeLessThanOrEqual(297_100)
    expect(result.current.whiteMs).toBeGreaterThan(296_000)
    expect(result.current.blackMs).toBe(300_000)
  })

  it('adds the increment and hands over on press', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('rapid')))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(2_000))
    act(() => result.current.press('w'))

    // 10:00 minus ~2s plus the 5s increment.
    expect(result.current.whiteMs).toBeGreaterThan(602_000)
    expect(result.current.active).toBe('b')
  })

  it('deducts the time elapsed since the last tick when the clock is pressed', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('rapid')))
    act(() => result.current.start('w'))
    // 2 350 ms is not a multiple of the 100 ms tick: the trailing 50 ms would be
    // lost if press credited the increment from stale state.
    act(() => vi.advanceTimersByTime(2_350))
    act(() => result.current.press('w'))

    // 600 000 - 2 350 + 5 000 increment.
    expect(result.current.whiteMs).toBe(602_650)
  })

  it('reads the times as of now, between two ticks', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('blitz')))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(1_050))
    expect(result.current.whiteMs).toBe(299_000)
    expect(result.current.times()).toEqual({ whiteMs: 298_950, blackMs: 300_000 })
  })

  it('flags a player who runs out of time while making their move', () => {
    // 50 ms on the clock, pressed after 80 ms: the 100 ms interval has not
    // fired yet, so only press's own settling can catch the expiry. The
    // generous increment must not be credited to a player who already flagged.
    const control = {
      id: 'bullet' as const,
      label: 'Test (50 ms)',
      initialMs: 50,
      incrementMs: 5_000,
    }
    const { result } = renderHook(() => useChessClock(control))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(80))
    act(() => result.current.press('w'))

    expect(result.current.flagged).toBe('w')
    expect(result.current.whiteMs).toBe(0)
    expect(result.current.active).toBeNull()
  })

  it('knows a clock has run out before its next tick does', () => {
    // 50 ms on the clock and the 100 ms interval not yet fired: only the
    // settling in `expired` can tell the time is gone.
    const control = { id: 'bullet' as const, label: 'Test (50 ms)', initialMs: 50, incrementMs: 0 }
    const { result } = renderHook(() => useChessClock(control))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(30))
    expect(result.current.expired('w')).toBe(false)

    act(() => vi.advanceTimersByTime(50))
    expect(result.current.expired('w')).toBe(true)
    // Asking raises no flag and spares the side whose clock is not running.
    expect(result.current.flagged).toBeNull()
    expect(result.current.expired('b')).toBe(false)
  })

  it('flags the side that runs out of time', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('bullet')))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(61_000))

    expect(result.current.whiteMs).toBe(0)
    expect(result.current.flagged).toBe('w')
    expect(result.current.active).toBeNull()
  })

  it('resets both clocks', () => {
    const { result } = renderHook(() => useChessClock(getTimeControl('blitz')))
    act(() => result.current.start('w'))
    act(() => vi.advanceTimersByTime(4_000))
    act(() => result.current.reset())

    expect(result.current.whiteMs).toBe(300_000)
    expect(result.current.blackMs).toBe(300_000)
    expect(result.current.active).toBeNull()
  })
})
