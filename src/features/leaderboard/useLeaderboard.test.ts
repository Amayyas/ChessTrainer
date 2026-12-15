import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  periodStart,
  useLeaderboard,
  type LeaderboardPeriod,
  type LeaderboardPiece,
} from '@/features/leaderboard/useLeaderboard'

const channelName = vi.fn()
const removeChannel = vi.fn()

/** What the leaderboard function answers: a server row, before the hook maps it. */
interface ServerRow {
  id: number
  user_id: string
  piece: string
  score: number
  captures: number
  played_at: string
  username: string
  avatar_piece: string
  photo_path: string | null
}

type Answer = { data: ServerRow[] | null; error: { message: string } | null }

/** Each call to the leaderboard, with the answer the test hands back when it chooses. */
const calls: { args: unknown; answer: (value: Answer) => void }[] = []

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (name: string, args: unknown) => {
      if (name !== 'leaderboard') throw new Error(`unexpected rpc ${name}`)
      return new Promise<Answer>((resolve) => calls.push({ args, answer: resolve }))
    },
    channel: (name: string) => {
      channelName(name)
      const channel = { on: () => channel, subscribe: () => channel }
      return channel
    },
    removeChannel: (...args: unknown[]) => removeChannel(...args),
  },
}))

const serverRow = (id: number, userId: string, score: number): ServerRow => ({
  id,
  user_id: userId,
  piece: 'q',
  score,
  captures: 3,
  played_at: '2026-07-11T10:00:00.000Z',
  username: userId,
  avatar_piece: 'n',
  photo_path: null,
})

beforeEach(() => {
  calls.length = 0
  channelName.mockClear()
  removeChannel.mockClear()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('periodStart', () => {
  const now = new Date('2026-07-11T15:30:00')

  it('has no lower bound for all time', () => {
    expect(periodStart('all', now)).toBeNull()
  })

  it('starts today at midnight', () => {
    const start = new Date(periodStart('today', now)!)
    expect(start.getDate()).toBe(11)
    expect(start.getHours()).toBe(0)
  })

  it('covers the last seven days for the week', () => {
    const start = new Date(periodStart('week', now)!)
    expect(start.getDate()).toBe(5)
    expect(start.getHours()).toBe(0)
  })
})

describe('useLeaderboard', () => {
  it('asks the server for each player’s best, filtered, ten at most', async () => {
    // The best row per player is chosen on the server, over every matching row.
    // The client used to take the 200 highest rows and pick among those, so a
    // player holding all 200 left nobody else on the board.
    const { result } = renderHook(() => useLeaderboard('q', 'all'))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.args).toStrictEqual({ p_piece: 'q', p_since: undefined, p_limit: 10 })

    calls[0]!.answer({ data: [serverRow(1, 'alice', 900), serverRow(2, 'bob', 40)], error: null })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.rows.map((row) => [row.userId, row.score])).toEqual([
      ['alice', 900],
      ['bob', 40],
    ])
  })

  it('asks for every piece and the period’s start when told to', async () => {
    renderHook(() => useLeaderboard('all', 'today'))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.args).toStrictEqual({
      p_piece: undefined,
      p_since: expect.any(String),
      p_limit: 10,
    })
  })

  it('ignores an answer that arrives after the filter has changed', async () => {
    const { result, rerender } = renderHook(
      ({ piece }: { piece: LeaderboardPiece }) => useLeaderboard(piece, 'all'),
      { initialProps: { piece: 'q' } },
    )
    await waitFor(() => expect(calls).toHaveLength(1))
    rerender({ piece: 'r' })
    await waitFor(() => expect(calls).toHaveLength(2))

    // The rook's board comes back first, then the queen's, late.
    calls[1]!.answer({ data: [serverRow(2, 'rook-player', 300)], error: null })
    await waitFor(() => expect(result.current.rows).toHaveLength(1))
    calls[0]!.answer({ data: [serverRow(1, 'queen-player', 500)], error: null })
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(result.current.rows.map((row) => row.userId)).toEqual(['rook-player'])
  })
})

describe('useLeaderboard realtime subscription', () => {
  it('holds one channel across filter changes, and still reloads on each', async () => {
    const { rerender } = renderHook(
      ({ piece, period }: { piece: LeaderboardPiece; period: LeaderboardPeriod }) =>
        useLeaderboard(piece, period),
      { initialProps: { piece: 'all', period: 'all' } },
    )

    await waitFor(() => expect(channelName).toHaveBeenCalledTimes(1))
    const queriesAfterMount = calls.length

    rerender({ piece: 'q', period: 'today' })
    rerender({ piece: 'r', period: 'week' })
    await waitFor(() => expect(calls.length).toBeGreaterThan(queriesAfterMount))

    // The board still refetched for the new filters...
    expect(calls.length).toBeGreaterThanOrEqual(queriesAfterMount + 2)
    // ...but the websocket was never resubscribed.
    expect(channelName).toHaveBeenCalledTimes(1)
    expect(removeChannel).not.toHaveBeenCalled()
  })

  it('removes the channel on unmount', async () => {
    const { unmount } = renderHook(() => useLeaderboard('all', 'all'))
    await waitFor(() => expect(channelName).toHaveBeenCalledTimes(1))
    unmount()
    expect(removeChannel).toHaveBeenCalledTimes(1)
  })
})
