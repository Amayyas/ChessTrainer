import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chooseEnemyMove } from '@/features/hunt/board'
import { useHuntGame } from '@/features/hunt/useHuntGame'
import {
  CAPTURE_PENALTY_MS,
  DANGER_GRACE_MS,
  RESPAWN_DELAY_MS,
  ROUND_MS,
  STARTING_LIVES,
} from '@/features/hunt/scoring'

describe('useHuntGame', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('starts in setup with no champion', () => {
    const { result } = renderHook(() => useHuntGame())
    expect(result.current.phase).toBe('setup')
    expect(result.current.champion).toBeNull()
  })

  it('deals a full round when a champion is chosen', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))

    expect(result.current.phase).toBe('playing')
    expect(result.current.champion).toBe('q')
    expect(result.current.lives).toBe(STARTING_LIVES)
    expect(result.current.timeLeftMs).toBe(ROUND_MS)
    expect(result.current.enemies.size).toBeGreaterThan(0)
    expect(result.current.moves.length).toBeGreaterThan(0)
  })

  it('never starts the champion in danger', () => {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const { result, unmount } = renderHook(() => useHuntGame())
      act(() => result.current.start('n'))
      expect(result.current.threats).toEqual([])
      unmount()
    }
  })

  it('hands over the same squares from one tick to the next while nothing moves', () => {
    // The clock renders the hook ten times a second; the board must not be
    // handed a new position each time.
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))
    const { moves, threats, enemies } = result.current
    act(() => vi.advanceTimersByTime(300))
    expect(result.current.timeLeftMs).toBeLessThan(ROUND_MS)
    expect(result.current.moves).toBe(moves)
    expect(result.current.threats).toBe(threats)
    expect(result.current.enemies).toBe(enemies)

    // The control: a move hands over new ones.
    act(() => {
      result.current.moveTo(moves.find((square) => !enemies.has(square))!)
    })
    expect(result.current.moves).not.toBe(moves)
  })

  it('counts down the clock', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('r'))
    act(() => vi.advanceTimersByTime(3_000))
    expect(result.current.timeLeftMs).toBeLessThanOrEqual(ROUND_MS - 2_900)
  })

  it('refuses a move the champion cannot make', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('r'))

    const illegal = ['a1', 'b2', 'c3', 'e5'].find(
      (square) => !result.current.moves.includes(square),
    )!
    const before = result.current.championSquare
    let applied = true
    act(() => {
      applied = result.current.moveTo(illegal)
    })
    expect(applied).toBe(false)
    expect(result.current.championSquare).toBe(before)
  })

  it('moves the champion and scores a capture', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))

    const target = result.current.moves.find((square) => result.current.enemies.has(square))
    if (!target) return // no enemy reachable on this deal

    act(() => {
      result.current.moveTo(target)
    })

    expect(result.current.championSquare).toBe(target)
    // The captured enemy is gone from that square - the champion stands there -
    // but the board refills, so the count stays at the floor rather than drop.
    expect(result.current.enemies.has(target)).toBe(false)
    expect(result.current.enemies.size).toBeGreaterThanOrEqual(3)
    expect(result.current.captures).toBe(1)
    expect(result.current.score).toBeGreaterThan(0)
    expect(result.current.combo).toBe(1)
  })

  it('keeps at least three enemies on the board, refilling after a capture', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))
    expect(result.current.enemies.size).toBeGreaterThanOrEqual(3)

    const target = result.current.moves.find((square) => result.current.enemies.has(square))
    if (!target) return // no enemy reachable on this deal

    act(() => {
      result.current.moveTo(target)
    })
    // The captured piece is replaced at once, so there is always prey.
    expect(result.current.enemies.size).toBeGreaterThanOrEqual(3)
    expect(result.current.captures).toBe(1)
  })

  it('never refills the board onto the square the champion has just taken', () => {
    // The refill picked its square before the champion stood on the emptied
    // one, so about one capture in a hundred and fifty put an enemy under the
    // champion. Many deals, so a regression shows every run rather than now
    // and then.
    let captures = 0
    for (let deal = 0; deal < 1500; deal += 1) {
      const { result, unmount } = renderHook(() => useHuntGame())
      act(() => result.current.start('q'))
      const target = result.current.moves.find((square) => result.current.enemies.has(square))
      if (target) {
        captures += 1
        act(() => {
          result.current.moveTo(target)
        })
        expect(result.current.championSquare).toBe(target)
        expect([...result.current.enemies.keys()]).not.toContain(target)
      }
      unmount()
    }
    // The control: enough captures were played for the check to mean something.
    expect(captures).toBeGreaterThan(500)
  })

  it('leaves the enemies alone while the champion stands still', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('n'))
    const before = [...result.current.enemies.keys()].sort().join(',')

    act(() => vi.advanceTimersByTime(3_000))

    // Only the periodic spawn may add a piece; nothing should have relocated.
    const after = [...result.current.enemies.keys()]
    expect(before.split(',').every((square) => after.includes(square))).toBe(true)
  })

  it('gives the enemies exactly one reply to each champion move', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))
    const before = new Map(result.current.enemies)
    const target = result.current.moves.find((square) => !before.has(square))!
    // A deal can leave every enemy boxed in once the champion has landed, and
    // then there is no reply to give. Asserting one regardless failed on CI
    // with three pawns on a1, a2 and d1: two on the last rank, one behind
    // them. Rare — none in 3,000 deals measured locally — but not impossible.
    const canReply = [...before.keys()].some(
      (from) => chooseEnemyMove(from, before, target) !== null,
    )

    act(() => {
      result.current.moveTo(target)
    })

    const after = result.current.enemies
    const left = [...before.keys()].filter((square) => !after.has(square))
    const arrived = [...after.keys()].filter((square) => !before.has(square))
    expect(after.size).toBe(before.size)
    expect(left).toHaveLength(canReply ? 1 : 0)
    expect(arrived).toHaveLength(canReply ? 1 : 0)
    if (canReply) expect(after.get(arrived[0]!)).toBe(before.get(left[0]!))
  })

  it('adds enemies over time to keep the pressure up', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('b'))
    const initial = result.current.enemies.size
    act(() => vi.advanceTimersByTime(8_000))
    expect(result.current.enemies.size).toBeGreaterThan(initial)
  })

  it('takes a life and five seconds when the champion stays in danger', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('b'))

    // Let enemies accumulate until the champion is threatened, then wait it out.
    let guard = 0
    while (result.current.threats.length === 0 && guard < 40) {
      act(() => vi.advanceTimersByTime(1_000))
      guard += 1
    }
    if (result.current.threats.length === 0) return // never threatened in this deal

    const livesBefore = result.current.lives
    const timeBefore = result.current.timeLeftMs
    act(() => vi.advanceTimersByTime(DANGER_GRACE_MS + 300))

    expect(result.current.lives).toBe(livesBefore - 1)
    expect(result.current.timeLeftMs).toBeLessThanOrEqual(timeBefore - CAPTURE_PENALTY_MS)
  })

  it('has the threatening enemy take the champion, then respawns it elsewhere', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('b'))

    // Wait until an enemy threatens the champion.
    let guard = 0
    while (result.current.threats.length === 0 && guard < 40) {
      act(() => vi.advanceTimersByTime(1_000))
      guard += 1
    }
    if (result.current.threats.length === 0) return // never threatened in this deal

    const eatenSquare = result.current.championSquare!
    const attacker = result.current.threats[0]!

    // Stay put past the grace period: the attacker moves in and eats it.
    act(() => vi.advanceTimersByTime(DANGER_GRACE_MS + 200))
    expect(result.current.isRespawning).toBe(true)
    expect(result.current.championSquare).toBeNull()
    expect(result.current.enemies.get(eatenSquare)).toBeDefined()
    expect(result.current.enemies.has(attacker)).toBe(false)

    // After the pause the champion is back, somewhere else.
    act(() => vi.advanceTimersByTime(RESPAWN_DELAY_MS + 200))
    expect(result.current.isRespawning).toBe(false)
    expect(result.current.championSquare).not.toBeNull()
    expect(result.current.championSquare).not.toBe(eatenSquare)
  })

  it("never leaves an enemy bishop out of the bishop champion's reach", () => {
    // Played idle, so enemies keep spawning: where a bishop on the other colour
    // used to appear. The respawn's colour is covered in board.test.ts, since
    // an idle champion is never threatened and so never eaten here.
    const colourOf = (square: string) => (square.charCodeAt(0) + Number(square[1])) % 2
    const { result } = renderHook(() => useHuntGame())

    let checked = 0
    // Several rounds, since each is dealt at random and one may meet few bishops.
    for (let round = 0; round < 6; round += 1) {
      act(() => result.current.start('b'))
      for (let second = 0; second < 50 && result.current.phase === 'playing'; second += 1) {
        act(() => vi.advanceTimersByTime(1_000))
        const champion = result.current.championSquare
        if (!champion) continue
        for (const [square, type] of result.current.enemies) {
          if (type !== 'b') continue
          expect(colourOf(square), square).toBe(colourOf(champion))
          checked += 1
        }
      }
    }
    // The control: a run that never met an enemy bishop proved nothing.
    expect(checked).toBeGreaterThan(0)
  })

  it('ends the round when the clock runs out', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('b'))
    act(() => vi.advanceTimersByTime(ROUND_MS + 500))
    expect(result.current.phase).toBe('over')
  })

  it('never leaves the champion stuck off the board once the round is over', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))
    act(() => vi.advanceTimersByTime(ROUND_MS + 500))

    // A round that ends mid-respawn used to report the champion as gone for good.
    expect(result.current.phase).toBe('over')
    expect(result.current.isRespawning).toBe(false)
    expect(result.current.championSquare).not.toBeNull()
  })

  it('goes back to the picker on reset', () => {
    const { result } = renderHook(() => useHuntGame())
    act(() => result.current.start('q'))
    act(() => result.current.reset())
    expect(result.current.phase).toBe('setup')
    expect(result.current.score).toBe(0)
  })
})
