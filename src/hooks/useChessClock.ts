import { useCallback, useEffect, useRef, useState } from 'react'
import type { Color } from '@/utils/chess'
import type { Locale } from '@/i18n/locale'
import { formatDecimal } from '@/utils/format'

export type TimeControlId = 'bullet' | 'blitz' | 'rapid' | 'unlimited'

export interface TimeControl {
  id: TimeControlId
  /** Starting time per side, in ms. Zero means no clock. */
  initialMs: number
  /** Added to a player's clock after each of their moves, in ms. */
  incrementMs: number
}

/** The optional time controls. */
export const TIME_CONTROLS: readonly TimeControl[] = [
  { id: 'bullet', initialMs: 60_000, incrementMs: 0 },
  { id: 'blitz', initialMs: 300_000, incrementMs: 0 },
  { id: 'rapid', initialMs: 600_000, incrementMs: 5_000 },
  { id: 'unlimited', initialMs: 0, incrementMs: 0 },
]

export function getTimeControl(id: TimeControlId): TimeControl {
  return TIME_CONTROLS.find((control) => control.id === id) ?? TIME_CONTROLS[3]!
}

/** mm:ss, switching to tenths of a second under ten seconds. */
export function formatClock(ms: number, locale: Locale): string {
  const safe = Math.max(0, ms)
  // Truncate rather than round, so 9 999 ms reads 9,9 and never 10,0.
  if (safe < 10_000) return formatDecimal(Math.floor(safe / 100) / 10, locale)
  const totalSeconds = Math.ceil(safe / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export interface ClockTimes {
  whiteMs: number
  blackMs: number
}

export interface UseChessClock {
  enabled: boolean
  whiteMs: number
  blackMs: number
  /** Side whose clock is currently running, or null when stopped. */
  active: Color | null
  /** Side that ran out of time, or null. */
  flagged: Color | null
  /** Runs `color`'s clock, from the times given when a game is taken up again. */
  start: (color: Color, times?: ClockTimes) => void
  stop: () => void
  reset: () => void
  /** Called after `mover` played: adds their increment and hands the clock over. */
  press: (mover: Color) => void
  /** Whether `mover`'s time is already gone, counting what has run since the last tick. */
  expired: (mover: Color) => boolean
  /** Both times as of now, counting what has run since the last tick. */
  times: () => ClockTimes
}

const TICK_MS = 100

/**
 * Two-sided chess clock with increment. Counts down from
 * real timestamps rather than tick counts, so it stays accurate if the tab
 * throttles the interval.
 */
export function useChessClock(control: TimeControl): UseChessClock {
  const enabled = control.initialMs > 0
  const [whiteMs, setWhiteMs] = useState(control.initialMs)
  const [blackMs, setBlackMs] = useState(control.initialMs)
  const [active, setActive] = useState<Color | null>(null)
  const [flagged, setFlagged] = useState<Color | null>(null)
  const lastTick = useRef(0)

  // Latest values mirrored into refs so `press` can settle the clock without
  // depending on the times. A `press` that changed identity on every tick would
  // restart its consumers' effects ten times a second.
  const latest = useRef({ whiteMs, blackMs, active })
  useEffect(() => {
    latest.current = { whiteMs, blackMs, active }
  }, [whiteMs, blackMs, active])

  // Reset during render (not in an effect) when the time control changes.
  // An effect would leave one render where `enabled` is already true but the
  // clocks still hold the previous control's time — long enough for a clock
  // switched from "no limit" (0 ms) to raise a false flag.
  const [appliedControl, setAppliedControl] = useState(control)
  if (appliedControl !== control) {
    setAppliedControl(control)
    setWhiteMs(control.initialMs)
    setBlackMs(control.initialMs)
    setActive(null)
    setFlagged(null)
  }

  useEffect(() => {
    if (!enabled || !active || flagged) return

    lastTick.current = Date.now()
    const id = setInterval(() => {
      const now = Date.now()
      const elapsed = now - lastTick.current
      lastTick.current = now
      const tick = (ms: number) => Math.max(0, ms - elapsed)
      if (active === 'w') setWhiteMs(tick)
      else setBlackMs(tick)
    }, TICK_MS)

    return () => clearInterval(id)
  }, [enabled, active, flagged])

  // Raise the flag as soon as the *running* clock hits zero. Only the side to
  // move can lose on time, so a stopped clock never flags.
  useEffect(() => {
    if (!enabled || flagged || !active) return
    if (active === 'w' && whiteMs <= 0) {
      setFlagged('w')
      setActive(null)
    } else if (active === 'b' && blackMs <= 0) {
      setFlagged('b')
      setActive(null)
    }
  }, [whiteMs, blackMs, enabled, flagged, active])

  const start = useCallback(
    (color: Color, times?: ClockTimes) => {
      if (!enabled) return
      if (times) {
        setWhiteMs(times.whiteMs)
        setBlackMs(times.blackMs)
      }
      setActive(color)
    },
    [enabled],
  )

  const stop = useCallback(() => setActive(null), [])

  const reset = useCallback(() => {
    setWhiteMs(control.initialMs)
    setBlackMs(control.initialMs)
    setActive(null)
    setFlagged(null)
  }, [control.initialMs])

  // The mover's time at `now`: the interval only ticks every 100 ms, so the
  // time since the last tick is deducted here rather than left to the next one.
  const remaining = useCallback((mover: Color, now: number) => {
    const { whiteMs: white, blackMs: black, active: running } = latest.current
    const elapsed = running === mover ? Math.max(0, now - lastTick.current) : 0
    return Math.max(0, (mover === 'w' ? white : black) - elapsed)
  }, [])

  const expired = useCallback(
    (mover: Color) => enabled && remaining(mover, Date.now()) <= 0,
    [enabled, remaining],
  )

  const times = useCallback(() => {
    const now = Date.now()
    return { whiteMs: remaining('w', now), blackMs: remaining('b', now) }
  }, [remaining])

  const press = useCallback(
    (mover: Color) => {
      if (!enabled) return

      // Settle the mover's clock at the moment of the move, before crediting
      // the increment. Otherwise a fast move gives back free time.
      const now = Date.now()
      const settled = remaining(mover, now)
      lastTick.current = now
      const setMoverMs = mover === 'w' ? setWhiteMs : setBlackMs

      // Running out while moving flags immediately — no increment, no handover.
      if (settled <= 0) {
        setMoverMs(0)
        setFlagged(mover)
        setActive(null)
        return
      }

      setMoverMs(settled + control.incrementMs)
      setActive(mover === 'w' ? 'b' : 'w')
    },
    [enabled, control.incrementMs, remaining],
  )

  return { enabled, whiteMs, blackMs, active, flagged, start, stop, reset, press, expired, times }
}
