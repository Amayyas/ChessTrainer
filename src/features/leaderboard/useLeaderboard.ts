import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

export type LeaderboardPeriod = 'today' | 'week' | 'all'
/** 'all' shows the best score whatever the piece. */
export type LeaderboardPiece = 'all' | 'q' | 'r' | 'b' | 'n'

export interface LeaderboardRow {
  id: number
  userId: string
  username: string
  avatarPiece: string
  photoPath: string | null
  piece: string
  score: number
  captures: number
  playedAt: string
}

/** Oldest timestamp a period accepts, or null for all time. */
export function periodStart(period: LeaderboardPeriod, now: Date = new Date()): string | null {
  if (period === 'all') return null
  const start = new Date(now)
  if (period === 'today') {
    start.setHours(0, 0, 0, 0)
  } else {
    // "This week" counts the last seven days, midnight-aligned.
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - 6)
  }
  return start.toISOString()
}

/**
 * The worldwide Piece Hunt leaderboard: top ten per piece or
 * overall, filtered by period, and refreshed live through Supabase Realtime.
 */
export function useLeaderboard(piece: LeaderboardPiece, period: LeaderboardPeriod) {
  const [rows, setRows] = useState<LeaderboardRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  // Whether the last load failed; the page says so in the reader's language.
  const [failed, setFailed] = useState(false)

  // Bumped by each load, so an answer for a filter no longer selected, which
  // can come back after the current one, is dropped rather than shown.
  const latest = useRef(0)

  const load = useCallback(async () => {
    if (!supabase) {
      setIsLoading(false)
      return
    }
    const request = (latest.current += 1)
    setIsLoading(true)

    // Each player's best row is chosen on the server, over every row that
    // matches, and only then is the table cut to ten: limiting rows first let
    // one player who held them all fill the board alone.
    const { data, error: queryError } = await supabase.rpc('leaderboard', {
      // Left out rather than null: the function's defaults mean "any".
      p_piece: piece === 'all' ? undefined : piece,
      p_since: periodStart(period) ?? undefined,
      p_limit: 10,
    })
    if (request !== latest.current) return
    if (queryError) {
      setFailed(true)
      setIsLoading(false)
      return
    }

    setFailed(false)
    setRows(
      (data ?? []).map((row) => ({
        id: row.id,
        userId: row.user_id,
        username: row.username,
        avatarPiece: row.avatar_piece,
        photoPath: row.photo_path,
        piece: row.piece,
        score: row.score,
        captures: row.captures,
        playedAt: row.played_at,
      })),
    )
    setIsLoading(false)
  }, [piece, period])

  useEffect(() => {
    void load()
  }, [load])

  // The subscription below wants the current loader without being torn down
  // and rebuilt — a websocket round trip — every time the piece or period
  // filter changes. It reads this ref instead of closing over `load`.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  }, [load])

  // Live updates: any new score reloads the board. One channel for the life of
  // the hook, so switching filters costs a query, not a resubscribe.
  useEffect(() => {
    if (!supabase) return
    const channel = supabase
      .channel('scores-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'scores' }, () => {
        void loadRef.current()
      })
      .subscribe()

    return () => {
      void supabase?.removeChannel(channel)
    }
  }, [])

  return { rows, isLoading, failed, reload: load }
}
