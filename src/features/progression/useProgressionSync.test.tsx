import { render } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { snapshotToRow } from '@/features/progression/sync'
import { useProgressionSync } from '@/features/progression/useProgressionSync'
import { useAuthStore } from '@/store/useAuthStore'
import { useSavedBattle, useSavedCoachGame } from '@/store/savedGames'
import { type ProgressionSnapshot, useProgressionStore } from '@/store/useProgressionStore'
import type { MistakePuzzle } from '@/features/puzzle/mistakes'
import { completeDailyChallenges } from '@/test/completeDailyChallenges'

type QueryResult = { data: unknown; error: { message: string } | null }

// The network half talks to a fake client. `pull` answers the read of the
// account's row and `upsert` the write; each test decides what they return.
// `client` is swapped per suite: the ownership tests run with no backend at all,
// so only the decision that once wiped progress is exercised there.
const net = vi.hoisted(() => {
  const pull = vi.fn<(userId: unknown) => Promise<QueryResult>>()
  const upsert = vi.fn<(row: unknown, options: unknown) => Promise<QueryResult>>()
  const fake = {
    auth: { getSession: () => Promise.resolve({ data: { session: null }, error: null }) },
    from: (table: string) => {
      if (table !== 'progression') throw new Error(`unexpected table ${table}`)
      return {
        select: () => ({
          eq: (_column: string, value: unknown) => ({ maybeSingle: () => pull(value) }),
        }),
        upsert: (row: unknown, options: unknown) => upsert(row, options),
      }
    },
  }
  return { pull, upsert, fake, client: null as typeof fake | null }
})

vi.mock('@/lib/supabase', async () => ({
  ...(await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase')),
  get supabase() {
    return net.client
  },
  isSupabaseConfigured: true,
}))

const player = { user: { id: 'player-1' } } as unknown as Session
const other = { user: { id: 'player-2' } } as unknown as Session

function Harness() {
  useProgressionSync()
  return null
}

/** The state that only ever lives on this device, and that the server cannot restore. */
function localOnly() {
  const { daily, activities } = useProgressionStore.getState()
  return { huntScore: daily.huntScore, activities: activities.length }
}

describe('useProgressionSync — ownership', () => {
  beforeEach(() => {
    net.client = null
    useProgressionStore.getState().reset()
    useAuthStore.setState({ isReady: true, session: player, departures: 0 })
  })

  it('keeps the day of a signed-in player across a re-render', () => {
    render(<Harness />)
    act(() => {
      completeDailyChallenges()
      useProgressionStore.getState().recordHunt({ score: 890, captures: 12, champion: 'q' })
    })
    expect(localOnly()).toEqual({ huntScore: 890, activities: 1 })

    render(<Harness />)
    expect(localOnly()).toEqual({ huntScore: 890, activities: 1 })
  })

  it('survives a session that momentarily reports nothing', () => {
    // The bug this covers. Supabase re-emits auth state around a token refresh
    // and can report no session in between. That was read as a sign-out, which
    // wiped everything — and the server copy then restored the synced fields,
    // hiding the loss everywhere except the day's challenges and the feed.
    render(<Harness />)
    act(() => {
      completeDailyChallenges()
      useProgressionStore.getState().recordHunt({ score: 890, captures: 12, champion: 'q' })
    })

    act(() => useAuthStore.setState({ session: null }))
    act(() => useAuthStore.setState({ session: player }))

    expect(localOnly()).toEqual({ huntScore: 890, activities: 1 })
  })

  it('still clears everything when the player actually signs out', () => {
    // The blip above must not be bought at the price of the leak this prevents:
    // the next person on this browser must not inherit the last one's progress.
    render(<Harness />)
    act(() => {
      useProgressionStore.getState().recordHunt({ score: 890, captures: 12, champion: 'q' })
    })

    act(() => useAuthStore.setState({ session: null, departures: 1 }))

    expect(localOnly()).toEqual({ huntScore: 0, activities: 0 })
  })

  it('still clears everything when a different account signs in', () => {
    render(<Harness />)
    act(() => {
      useProgressionStore.getState().recordHunt({ score: 890, captures: 12, champion: 'q' })
    })

    act(() => useAuthStore.setState({ session: other }))

    expect(localOnly()).toEqual({ huntScore: 0, activities: 0 })
  })
})

describe('useProgressionSync — unfinished games', () => {
  const coachGame = { levelId: 2, color: 'w', pgn: '1. e4 *' } as const
  const battle = {
    config: { levelId: 2, colorChoice: 'white', timeControlId: 'unlimited' },
    pgn: '1. e4 *',
    whiteMs: 0,
    blackMs: 0,
  } as const
  const kept = () => [useSavedBattle.getState().game, useSavedCoachGame.getState().game]

  beforeEach(() => {
    net.client = null
    useProgressionStore.getState().reset()
    useSavedBattle.keep(null)
    useSavedCoachGame.keep(null)
  })

  /** Leaves both games as `before`, then settles on `after`. */
  function change(before: Session | null, after: Session | null, departures: number) {
    useAuthStore.setState({ isReady: true, session: before, departures: 0 })
    render(<Harness />)
    act(() => {
      useSavedBattle.keep(battle)
      useSavedCoachGame.keep(coachGame)
    })
    act(() => useAuthStore.setState({ session: after, departures }))
  }

  it('drops them when the player signs out', () => {
    change(player, null, 1)
    expect(kept()).toEqual([null, null])
  })

  it('drops them when another account signs in', () => {
    change(player, other, 0)
    expect(kept()).toEqual([null, null])
  })

  it('keeps a guest’s when they sign in, and through a session that blinks', () => {
    change(null, player, 0)
    expect(kept()).toEqual([battle, coachGame])
    act(() => useAuthStore.setState({ session: null }))
    act(() => useAuthStore.setState({ session: player }))
    expect(kept()).toEqual([battle, coachGame])
  })
})

/** A promise the test settles by hand, to hold a request in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((settle) => (resolve = settle))
  return { promise, resolve }
}

const ok = (data: unknown): QueryResult => ({ data, error: null })
const failed: QueryResult = { data: null, error: { message: 'network down' } }

/** The account's row as the server holds it, built through the hook's own mapping. */
function serverRow(xp: number) {
  const snapshot: ProgressionSnapshot = { ...currentSnapshot(), xp }
  return { ...snapshotToRow(player.user.id, snapshot), updated_at: '2026-10-01T00:00:00Z' }
}

function currentSnapshot(): ProgressionSnapshot {
  const {
    xp,
    stats,
    unlockedBadges,
    huntScores,
    puzzleProgress,
    accuracyHistory,
    daily,
    activities,
  } = useProgressionStore.getState()
  return {
    xp,
    stats,
    unlockedBadges,
    huntScores,
    puzzleProgress,
    accuracyHistory,
    daily,
    activities,
  }
}

/** The xp carried by each upsert, in the order they were sent. */
function writtenXp() {
  return net.upsert.mock.calls.map(([row]) => (row as { xp: number }).xp)
}

function gain() {
  act(() => {
    useProgressionStore.getState().recordPuzzle({ flawless: false, streak: 1 })
  })
}

/** Lets pending promises settle and moves the fake clock forward. */
async function advance(ms = 0) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

/** Far past any debounce or retry delay the hook could use. */
const LONG_AFTER = 60_000

describe('useProgressionSync — network', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    net.client = net.fake
    net.pull.mockReset()
    net.upsert.mockReset().mockResolvedValue(ok(null))
    useProgressionStore.getState().reset()
    useAuthStore.setState({ isReady: true, session: null, departures: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('seeds a new account from the progress built as a guest', async () => {
    // Played as a guest, then signed in for the first time: the account has no
    // row yet, and the guest's work becomes its first one instead of being lost.
    gain()
    const guestXp = useProgressionStore.getState().xp
    expect(guestXp).toBeGreaterThan(0)
    net.pull.mockResolvedValue(ok(null))

    render(<Harness />)
    act(() => useAuthStore.setState({ session: player }))
    await advance()

    expect(net.pull).toHaveBeenCalledWith(player.user.id)
    expect(net.upsert).toHaveBeenCalledTimes(1)
    expect(net.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: player.user.id, xp: guestXp }),
      {
        onConflict: 'user_id',
      },
    )
    expect(useProgressionStore.getState().xp).toBe(guestXp)
  })

  it('lets the server copy replace the local one once the account has a row', async () => {
    gain()
    expect(useProgressionStore.getState().xp).not.toBe(500)
    net.pull.mockResolvedValue(ok(serverRow(500)))

    render(<Harness />)
    act(() => useAuthStore.setState({ session: player }))
    await advance()

    expect(useProgressionStore.getState().xp).toBe(500)
  })

  it('does not write back the snapshot it has just read', async () => {
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })

    render(<Harness />)
    await advance(LONG_AFTER)

    expect(useProgressionStore.getState().xp).toBe(500)
    expect(net.upsert).not.toHaveBeenCalled()
  })

  it('does not write a store change that leaves the synced snapshot as it was', async () => {
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    // A store update that touches nothing the row carries.
    act(() => useProgressionStore.setState({}))
    await advance(LONG_AFTER)

    expect(net.upsert).not.toHaveBeenCalled()
  })

  it('retries a failed read and hydrates once it succeeds', async () => {
    net.pull.mockResolvedValueOnce(failed).mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })

    render(<Harness />)
    await advance()
    expect(net.pull).toHaveBeenCalledTimes(1)
    expect(useProgressionStore.getState().xp).toBe(0)

    await advance(LONG_AFTER)
    expect(net.pull).toHaveBeenCalledTimes(2)
    expect(useProgressionStore.getState().xp).toBe(500)
  })

  it('never takes a read that keeps failing for an empty account', async () => {
    // Read as "no row", a failure would seed the server with this device's
    // unhydrated copy and overwrite the account's real progress.
    net.pull.mockResolvedValue(failed)
    useAuthStore.setState({ session: player })

    render(<Harness />)
    gain()
    await advance(10 * LONG_AFTER)
    expect(net.upsert).not.toHaveBeenCalled()

    // Nor does it give up, though it asks no more than once a minute by then.
    const attempts = net.pull.mock.calls.length
    await advance(5 * LONG_AFTER)
    expect(net.pull).toHaveBeenCalledTimes(attempts + 5)

    net.pull.mockResolvedValue(ok(serverRow(500)))
    await advance(LONG_AFTER)
    expect(useProgressionStore.getState().xp).toBe(500)
  })

  it('holds every write until the baseline row has been read', async () => {
    const read = deferred<QueryResult>()
    net.pull.mockReturnValue(read.promise)
    useAuthStore.setState({ session: player })

    render(<Harness />)
    await advance()
    gain()
    gain()
    await advance(LONG_AFTER)
    expect(net.upsert).not.toHaveBeenCalled()

    // Confirmed absent: now the seed goes, carrying what was earned meanwhile.
    read.resolve(ok(null))
    await advance()
    expect(writtenXp()).toEqual([useProgressionStore.getState().xp])
  })

  it('folds a burst of gains into a single write', async () => {
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    gain()
    gain()
    gain()
    await advance()
    expect(net.upsert).not.toHaveBeenCalled()

    await advance(LONG_AFTER)
    expect(writtenXp()).toEqual([useProgressionStore.getState().xp])
  })

  it('keeps one write in flight and finishes on the newest snapshot', async () => {
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    const first = deferred<QueryResult>()
    net.upsert.mockReturnValueOnce(first.promise)

    gain()
    await advance(LONG_AFTER)
    const firstXp = useProgressionStore.getState().xp
    expect(writtenXp()).toEqual([firstXp])

    // A change lands while the first write is still on the wire: it must wait,
    // not race it.
    gain()
    await advance(LONG_AFTER)
    expect(net.upsert).toHaveBeenCalledTimes(1)

    first.resolve(ok(null))
    await advance()
    const latestXp = useProgressionStore.getState().xp
    expect(latestXp).toBeGreaterThan(firstXp)
    expect(writtenXp()).toEqual([firstXp, latestXp])
  })

  it('does not read the row while a write is on the wire', async () => {
    // Read before the write lands and heard after it, the older row would pass
    // for another device's and take the gain back.
    const row = serverRow(500)
    net.pull.mockResolvedValue(ok(row))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    const write = deferred<QueryResult>()
    net.upsert.mockReturnValueOnce(write.promise)
    gain()
    await advance(2_000)
    const earned = useProgressionStore.getState().xp
    const read = deferred<QueryResult>()
    net.pull.mockReturnValue(read.promise)
    act(() => void window.dispatchEvent(new Event('online')))
    await advance()

    write.resolve(ok(null))
    await advance()
    read.resolve(ok(row))
    await advance()
    expect(useProgressionStore.getState().xp).toBe(earned)
  })

  it('listens only to the last read it started', async () => {
    const slow = deferred<QueryResult>()
    net.pull.mockReturnValueOnce(slow.promise).mockResolvedValue(ok(serverRow(800)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()
    act(() => void window.dispatchEvent(new Event('online')))
    await advance()
    expect(useProgressionStore.getState().xp).toBe(800)

    slow.resolve(ok(serverRow(500)))
    await advance(LONG_AFTER)
    expect(useProgressionStore.getState().xp).toBe(800)
  })

  it('reads the row again when the page comes into view, not when it leaves it', async () => {
    // A read holds back the writes: started on the way out, it would keep the
    // last gain from leaving before the page is closed.
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()
    const visibility = vi.spyOn(document, 'visibilityState', 'get')

    visibility.mockReturnValue('hidden')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await advance()
    expect(net.pull).toHaveBeenCalledTimes(1)

    visibility.mockReturnValue('visible')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await advance()
    expect(net.pull).toHaveBeenCalledTimes(2)
  })

  it('leaves it to another tab to send what was earned there', async () => {
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    const { name } = useProgressionStore.persist.getOptions()
    const record = JSON.parse(localStorage.getItem(name!)!) as { state: { xp: number } }
    record.state.xp = 520
    localStorage.setItem(name!, JSON.stringify(record))
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: name })))
    await advance(LONG_AFTER)
    expect(useProgressionStore.getState().xp).toBe(520)
    expect(net.upsert).not.toHaveBeenCalled()
  })

  it('lets a mistake learnt on another device go, unless this one has news of its own', async () => {
    const mistake: MistakePuzzle = {
      id: 'position',
      fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
      best: 'e1e2',
      bestEval: { cp: 0, mate: null },
      played: 'Kd1',
      createdAt: '2027-01-01T10:00:00Z',
      due: '2027-01-02',
      streak: 0,
    }
    const learnt = serverRow(600)
    useProgressionStore
      .getState()
      .setPuzzleProgress((progress) => ({ ...progress, mistakes: [mistake] }))
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()
    const mistakes = () => useProgressionStore.getState().puzzleProgress.mistakes
    expect(mistakes()).toHaveLength(1)

    net.pull.mockResolvedValue(ok(learnt))
    act(() => void window.dispatchEvent(new Event('online')))
    await advance(LONG_AFTER)
    expect(useProgressionStore.getState().xp).toBe(600)
    expect(mistakes()).toEqual([])
    expect(net.upsert).not.toHaveBeenCalled()

    // The control: collected here and never sent, it is kept and sent.
    act(() =>
      useProgressionStore
        .getState()
        .setPuzzleProgress((progress) => ({ ...progress, mistakes: [mistake] })),
    )
    net.pull.mockResolvedValue(ok({ ...learnt, xp: 700 }))
    act(() => void window.dispatchEvent(new Event('online')))
    await advance(LONG_AFTER)
    expect(mistakes()).toHaveLength(1)
    expect(writtenXp()).toEqual([700])
  })

  it('reports a rejected write and still counts the snapshot as unsent', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    net.upsert.mockResolvedValueOnce({ data: null, error: { message: 'column missing' } })
    gain()
    await advance(LONG_AFTER)
    expect(consoleError).toHaveBeenCalledWith('[progression] save failed:', 'column missing')

    // Any later store update retries it — even one that changes nothing the row
    // carries, because the failed snapshot was never marked as synchronised.
    const unsentXp = useProgressionStore.getState().xp
    act(() => useProgressionStore.setState({}))
    await advance(LONG_AFTER)
    expect(writtenXp()).toEqual([unsentXp, unsentXp])
  })

  it('sends nothing for a guest', async () => {
    render(<Harness />)
    gain()
    await advance(LONG_AFTER)

    expect(net.pull).not.toHaveBeenCalled()
    expect(net.upsert).not.toHaveBeenCalled()
  })

  it('drops a pending write when the player signs out', async () => {
    net.pull.mockResolvedValue(ok(serverRow(500)))
    useAuthStore.setState({ session: player })
    render(<Harness />)
    await advance()

    gain()
    act(() => useAuthStore.setState({ session: null, departures: 1 }))
    await advance(LONG_AFTER)

    expect(net.upsert).not.toHaveBeenCalled()
  })
})

describe('useProgressionSync — progress this device never sent', () => {
  // A mount stands for a page load: the hook's refs start afresh, while the
  // store keeps what localStorage would have restored.
  beforeEach(() => {
    vi.useFakeTimers()
    net.client = net.fake
    net.pull.mockReset()
    net.upsert.mockReset().mockResolvedValue(ok(null))
    useProgressionStore.getState().reset()
    useAuthStore.setState({ isReady: true, session: player, departures: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** One page load that reads `row`, then leaves the store with one gain unsent. */
  async function loadThenCloseInsideTheDebounce(row: ReturnType<typeof serverRow>) {
    net.pull.mockResolvedValue(ok(row))
    const page = render(<Harness />)
    await advance()
    expect(useProgressionStore.getState().xp).toBe(row.xp)

    gain()
    // Closed before WRITE_DELAY_MS: the gain lives only on this device.
    page.unmount()
    await advance(LONG_AFTER)
    expect(net.upsert).not.toHaveBeenCalled()
    return useProgressionStore.getState().xp
  }

  it('keeps and sends the progress when the row is still the copy it last saved', async () => {
    const row = serverRow(500)
    const earned = await loadThenCloseInsideTheDebounce(row)
    expect(earned).toBeGreaterThan(500)

    // Next load: the row has not moved, so the store is simply ahead of it.
    render(<Harness />)
    await advance()

    expect(useProgressionStore.getState().xp).toBe(earned)
    expect(writtenXp()).toEqual([earned])
  })

  it('keeps and sends progress whose write was rejected', async () => {
    const row = serverRow(500)
    net.pull.mockResolvedValue(ok(row))
    net.upsert.mockResolvedValue(failed)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const page = render(<Harness />)
    await advance()
    gain()
    await advance(LONG_AFTER)
    expect(net.upsert).toHaveBeenCalledTimes(1)
    const earned = useProgressionStore.getState().xp
    page.unmount()

    net.upsert.mockReset().mockResolvedValue(ok(null))
    render(<Harness />)
    await advance()

    expect(useProgressionStore.getState().xp).toBe(earned)
    expect(writtenXp()).toEqual([earned])
  })

  it('lets the row win when another device has written it since', async () => {
    // The control: the same unsent gain, but the row moved on meanwhile. Both
    // copies changed, and the account's row is the one kept, as before.
    await loadThenCloseInsideTheDebounce(serverRow(500))

    net.pull.mockResolvedValue(ok(serverRow(800)))
    render(<Harness />)
    await advance(LONG_AFTER)

    expect(useProgressionStore.getState().xp).toBe(800)
    expect(net.upsert).not.toHaveBeenCalled()
  })

  it('reads the row over a store that has never synced on this device', async () => {
    // No fingerprint, as on a device upgraded from before it was kept: the
    // store cannot vouch for anything, so the row is read as it always was.
    gain()
    net.pull.mockResolvedValue(ok(serverRow(500)))
    render(<Harness />)
    await advance(LONG_AFTER)

    expect(useProgressionStore.getState().xp).toBe(500)
    expect(net.upsert).not.toHaveBeenCalled()
  })
})
