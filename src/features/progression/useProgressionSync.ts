import { useEffect, useLayoutEffect, useRef } from 'react'
import {
  rowToSnapshot,
  snapshotKey,
  snapshotToRow,
  rowFingerprint,
  syncFingerprint,
} from '@/features/progression/sync'
import { type ProgressionRow, supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/useAuthStore'
import { handOverSavedGames } from '@/store/savedGames'
import {
  PROGRESSION_KEY,
  type ProgressionSnapshot,
  type ProgressionState,
  useProgressionStore,
} from '@/store/useProgressionStore'

/** Debounce so a burst of gains in one session becomes a single write. */
const WRITE_DELAY_MS = 1_000
/** After a failed read, doubled by each one that follows, up to the longest wait. */
const PULL_RETRY_MS = 500
/** The longest wait between two tries: an outage is never given up on. */
const MAX_RETRY_MS = 60_000
/** How long the row is taken to be as this page last saw it. */
const STALE_MS = 5 * 60_000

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

/** The record every tab shares, as text; null where the browser stores nothing. */
function storedRecord(): string | null {
  try {
    return localStorage.getItem(PROGRESSION_KEY)
  } catch {
    return null
  }
}

/** True while the store takes another tab's copy, which that tab sends itself. */
let isFollowing = false

/**
 * Takes the progress another tab has just stored, so that this one does not
 * write its older copy over it.
 *
 * Only the same player's. And for an account, only a copy that has met its row:
 * a tab that signs out and in again stores an empty one under the same name
 * until its read is done, and taken here it would be sent as the account's.
 *
 * A record that belongs to nobody means the player signed out elsewhere. It is
 * taken once this tab has lost its session too, which leaves nothing of theirs
 * on screen for the next person.
 */
function followOtherTab() {
  let stored: Pick<ProgressionState, 'ownerId' | 'syncedFingerprint'>
  try {
    stored = (JSON.parse(storedRecord() ?? '') as { state: typeof stored }).state
    if (!stored) return
  } catch {
    // Not one this page can read: the next change replaces it.
    return
  }
  const { ownerId, syncedFingerprint } = stored
  const isOurs =
    ownerId === null
      ? useAuthStore.getState().session === null
      : ownerId === useProgressionStore.getState().ownerId && syncedFingerprint !== null
  if (!isOurs) return

  isFollowing = true
  void useProgressionStore.persist.rehydrate()
  isFollowing = false
}

/**
 * Mirrors the progression store to Supabase for a signed-in account, so XP,
 * badges and statistics follow the player across devices.
 *
 * On sign-in it pulls the account's row; the first time an account has none, it
 * seeds one from whatever the player built as a guest, so that progress is kept
 * rather than dropped. After that the server is the source of truth: a later
 * sign-in — on any device — replaces the local copy. While signed in, every
 * change is written back, debounced into one request.
 *
 * A write sends the whole snapshot, so it must never send a stale one. Three
 * guards ensure that: writes stay disabled until the baseline row has actually
 * been read (a failed pull is retried, never assumed empty); at most one
 * upsert is ever in flight, with a re-run that always reads the latest state,
 * so the server converges on the newest snapshot and an older one cannot land
 * last; and the row is read again whenever another device may have written it —
 * when the page comes back into view, and before a write that follows a long
 * silence, for the page that never left it.
 *
 * Nor may a read replace a newer snapshot. The store keeps, across page loads,
 * the fingerprint of the copy the row last matched. When the pull finds the
 * row still at that copy and the store ahead of it, the store holds progress
 * this device made and never sent — the tab closed inside the debounce, a
 * write was rejected, the player was offline — and it is pushed rather than
 * read over. When the row has moved on, another device wrote it, and the row
 * wins as before.
 *
 * An outage is waited out, however long. A failed read is tried again less and
 * less often, a failed write after a minute, and both as soon as the browser
 * says the network is back. Each try starts with the read: nobody knows what
 * another device wrote meanwhile.
 *
 * Two devices playing at the very same second still resolve last-write-wins
 * on the whole row, which is the same trade-off as "server is the source
 * of truth on sign-in" and does not warrant per-field version vectors here.
 */
export function useProgressionSync(): void {
  // isReady guards the wipe below: until the stored session has been read,
  // "no user" only means "not known yet", and clearing then would throw away a
  // returning player's progression on every page load.
  const isReady = useAuthStore((state) => state.isReady)
  const isUnreachable = useAuthStore((state) => state.isUnreachable)
  const session = useAuthStore((state) => state.session)
  const departures = useAuthStore((state) => state.departures)
  const userId = session?.user.id ?? null

  // Whether an identity has been settled once since this page loaded, and how
  // many deliberate departures had happened by then.
  const settled = useRef(false)
  const seenDepartures = useRef(departures)

  // The last snapshot known to match the server, so an unchanged store — most
  // notably the pull's own hydrate — is never written straight back.
  const syncedKey = useRef<string | null>(null)

  // Ownership is reconciled before the browser paints: an effect would let the
  // dashboard show the previous account's XP for a frame after a sign-out or a
  // switch. Only this transition runs here — the network work stays in the
  // effect below, where it belongs.
  useLayoutEffect(() => {
    // Nor is it known while the server cannot be asked: no session is then an
    // outage, and the progress kept here is still the player's.
    if (!isReady || isUnreachable) return

    const left = departures !== seenDepartures.current
    seenDepartures.current = departures

    // The first settled reading decides whose progress this is. After that, a
    // missing session only means a change of person when they deliberately
    // left: Supabase re-emits auth state around a token refresh and reports no
    // session in between. Adopting that as a sign-out wiped the day's counters
    // and the activity feed of the player still sitting there — everything held
    // only on this device, since the server copy restored the rest and hid it.
    if (settled.current && userId === null && !left) return

    settled.current = true
    const { ownerId, adoptOwner } = useProgressionStore.getState()
    handOverSavedGames(ownerId, userId)
    adoptOwner(userId)
  }, [isReady, isUnreachable, userId, departures])

  // Before the effect below, so that a tab coming back into view knows what the
  // others did before it reads the row.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PROGRESSION_KEY) followOtherTab()
    }
    // A tab the browser had put to sleep may have missed the event. Only a
    // record that changed meanwhile is taken: when the storage is full, the one
    // there is older than what this page holds.
    let left = storedRecord()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') left = storedRecord()
      else if (storedRecord() !== left) followOtherTab()
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  // The record and the end of the session arrive in either order.
  useEffect(() => {
    if (userId === null) followOtherTab()
  }, [userId])

  useEffect(() => {
    if (!isReady) return

    const client = supabase
    if (!client || !userId) {
      syncedKey.current = null
      return
    }

    let active = true
    // Writes wait for the baseline, so a local change can never land on the
    // server before we know whether the account already has a row.
    let ready = false
    // The one thing planned next: a write, or another try.
    let timer: ReturnType<typeof setTimeout> | undefined
    const plan = (run: () => void, delay: number) => {
      clearTimeout(timer)
      timer = setTimeout(run, delay)
    }

    // Serialise writes: one upsert in flight at a time, and if the store moved
    // while it ran, loop once more reading the store afresh. The server then
    // always ends on the newest snapshot, never an older one that finished late.
    let writing = false
    let writeAgain = false
    // The fingerprints of the copies sent without an answer. The row may have
    // been written all the same: without these, it would pass for another
    // device's.
    const unanswered = new Set<string>()
    // When the row was last read or written from here.
    let lastExchange = 0

    const write = async () => {
      if (writing) {
        writeAgain = true
        return
      }
      if (Date.now() - lastExchange > STALE_MS) {
        readAgain()
        return
      }
      writing = true
      try {
        do {
          writeAgain = false
          const snapshot = currentSnapshot()
          const key = snapshotKey(snapshot)
          if (key === syncedKey.current) break
          const fingerprint = syncFingerprint(snapshot)
          unanswered.add(fingerprint)
          const { error } = await client
            .from('progression')
            .upsert(snapshotToRow(userId, snapshot), { onConflict: 'user_id' })
          if (!active) return
          if (error) {
            // Left silent, a rejected write loses everything the player earns
            // while the app keeps looking fine — which is exactly how a column
            // missing from the database went unnoticed until the profile and
            // the leaderboard disagreed. The key is left as it was, so the next
            // change retries, or this does when there is none. Both read the row
            // first, as after a long silence: another device may have written it.
            lastExchange = 0
            console.error('[progression] save failed:', error.message)
            plan(readAgain, MAX_RETRY_MS)
            break
          }
          syncedKey.current = key
          unanswered.clear()
          lastExchange = Date.now()
          useProgressionStore.getState().markSynced(fingerprint)
        } while (writeAgain)
      } finally {
        writing = false
      }
    }

    const scheduleWrite = () => {
      if (!active || !ready || isFollowing) return
      plan(() => void write(), WRITE_DELAY_MS)
    }

    // Pull, and keep trying: writes stay blocked until the row is read
    // (hydrate) or confirmed absent (seed). A failed pull must never enable
    // writes, or an unhydrated local snapshot could overwrite the server row.
    let attempt = 0
    // Counts the reads, so that only the last one started is listened to.
    let reading = 0
    const pull = async () => {
      const current = ++reading
      const knownBefore = useProgressionStore.getState().syncedFingerprint
      // The first request after sign-in can outrun the token; awaiting the
      // session first makes sure it is attached.
      await client.auth.getSession()
      const { data, error } = await client
        .from('progression')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()
      if (!active || current !== reading) return

      if (error) {
        plan(readAgain, Math.min(PULL_RETRY_MS * 2 ** attempt, MAX_RETRY_MS))
        attempt += 1
        return
      }
      attempt = 0
      // Another tab has saved since this was asked for: the answer may be from
      // before that, and would pass for news from another device.
      if (useProgressionStore.getState().syncedFingerprint !== knownBefore) {
        readAgain()
        return
      }
      lastExchange = Date.now()

      if (data) {
        const snapshot = rowToSnapshot(data as ProgressionRow)
        const pulledFingerprint = rowFingerprint(data as ProgressionRow)
        const store = useProgressionStore.getState()
        const fingerprint = syncFingerprint(currentSnapshot())
        const isOwnCopy =
          pulledFingerprint === store.syncedFingerprint || unanswered.has(pulledFingerprint)
        if (!isOwnCopy || fingerprint === pulledFingerprint) {
          store.hydrate(snapshot, fingerprint !== store.syncedFingerprint)
          store.markSynced(pulledFingerprint)
        }
        // Either way the row holds this snapshot, and the write below sends
        // whatever the store has beyond it: the unsent progress, or after a
        // hydrate only what it merged in (the solved-puzzle log), if anything.
        syncedKey.current = snapshotKey(snapshot)
      } else {
        // Genuinely no row: seed it from the current progress below. adoptOwner
        // has already made sure that is either this player's own guest work or
        // nothing at all, never another account's.
        syncedKey.current = null
      }
      ready = true
      // Flush now: a seed to send, or any change made while the pull was in
      // flight. After a hydrate this is a no-op, since the store matches.
      void write()
    }
    void pull()

    function readAgain() {
      // A write on the wire leaves the row known, or plans the next try itself.
      if (writing) return
      clearTimeout(timer)
      ready = false
      void pull()
    }

    const readInView = () => {
      if (document.visibilityState === 'visible') readAgain()
    }

    const unsubscribe = useProgressionStore.subscribe(scheduleWrite)
    window.addEventListener('online', readAgain)
    document.addEventListener('visibilitychange', readInView)

    return () => {
      active = false
      clearTimeout(timer)
      unsubscribe()
      window.removeEventListener('online', readAgain)
      document.removeEventListener('visibilitychange', readInView)
    }
  }, [isReady, userId])
}
