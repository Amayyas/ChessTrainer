import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { create } from 'zustand'
import type { PhotoFailure } from '@/lib/photo'
import { isSupabaseConfigured, supabase, type AvatarPiece, type Profile } from '@/lib/supabase'
import type { UsernameStatus } from '@/lib/username'
import { PATHS, localeOf } from '@/routes'
import { isPhotoErrorCode } from '../../supabase/functions/profile-photo/rules'

interface AuthState {
  /** False until the stored session has been read, so guards do not flash. */
  isReady: boolean
  session: Session | null
  /**
   * The stored session could not be renewed because the server did not answer.
   * `session` is null then too, but the player has not left: nothing of theirs
   * may be cleared until the client knows, and says so with an event.
   */
  isUnreachable: boolean
  /**
   * Counts deliberate departures: signing out, or deleting the account.
   *
   * Watching the session go null is not enough to tell that the player left.
   * Supabase re-emits auth state around a token refresh and can report no
   * session in between, and reading that as a departure throws away everything
   * held only on this device — the day's challenge counters and the activity
   * feed — belonging to the player still sitting in front of it.
   */
  departures: number
  profile: Profile | null
  /** What went wrong, kept as a code: the page says it in its own language. */
  error: AuthError | null
  /**
   * Kept apart from `error`: the deletion panel would otherwise open showing a
   * stale failure from an avatar change, and keep showing its own after being
   * cancelled and reopened.
   */
  deleteError: DeleteError | null

  initialise: () => () => void
  signUp: (input: { email: string; password: string; username: string }) => Promise<SignUpOutcome>
  signIn: (input: { email: string; password: string }) => Promise<boolean>
  signInWithGoogle: () => Promise<void>
  /** Leaves this device. The account's other sessions go on. */
  signOut: () => Promise<void>
  /**
   * Emails a recovery link. Resolves true whether or not the address has an
   * account: telling the difference would turn this form into a way to test
   * which addresses are registered here.
   */
  requestPasswordReset: (email: string) => Promise<boolean>
  /** Sets a new password for the session the recovery link opened. */
  updatePassword: (password: string) => Promise<boolean>
  /**
   * True only between a recovery link opening a session and the new password
   * being set, or the account changing.
   *
   * Presence of a session is not enough to authorise the reset screen: everyone
   * already signed in has one, so gating on that alone would give every visitor
   * a hidden change-password page — including accounts that sign in through
   * Google and have no password to change.
   */
  isRecovering: boolean
  updateProfile: (patch: { username?: string; avatar_piece?: AvatarPiece }) => Promise<boolean>
  /**
   * Asks the database whether a name is free. Null when it cannot be asked —
   * no backend, or a network failure — and the caller goes ahead: the write is
   * still checked, so an unanswered question only costs the early warning.
   */
  checkUsername: (name: string) => Promise<UsernameStatus | null>
  /**
   * Sends a JPEG, already squared and re-encoded, to the profile-photo
   * function, which checks it before anyone sees it. Resolves to null once it
   * is on the profile, or to what went wrong.
   */
  setPhoto: (jpeg: Blob) => Promise<PhotoFailure | null>
  /** Takes the photo off the profile, and out of storage. Null on success. */
  removePhoto: () => Promise<PhotoFailure | null>
  /** Reports another player's current photo. */
  reportPhoto: (target: string) => Promise<boolean>
  /** Erases the account and everything filed under it. Irreversible. */
  deleteAccount: () => Promise<boolean>
  clearDeleteError: () => void
  clearError: () => void
}

/**
 * What became of a sign-up.
 *
 * Whether a session comes back depends on a project setting: with email
 * confirmation on, the account exists but nobody is signed in until the link is
 * followed. Sending everyone to their profile regardless is how a new player
 * ended up looking at the guest screen straight after registering.
 */
export type SignUpOutcome = 'signed-in' | 'awaiting-confirmation' | 'failed'

/**
 * What an account action failed on. `format` and `taken` are the username's
 * own problems, as the database reports them.
 */
export type AuthError =
  'credentials' | 'exists' | 'password' | 'email' | 'format' | 'taken' | 'unknown'

/** Why the deletion stopped: the photo could not be erased first, or the account itself. */
export type DeleteError = 'photo' | 'failed'

/** Supabase messages are technical and in English; this is what each one means for the player. */
function authError(message: string): AuthError {
  const text = message.toLowerCase()
  if (text.includes('invalid login credentials')) return 'credentials'
  if (text.includes('already registered')) return 'exists'
  if (text.includes('password')) return 'password'
  if (text.includes('email')) return 'email'
  // Before the duplicate test: the format check's name also starts
  // "profiles_username".
  if (text.includes('profiles_username_format')) return 'format'
  if (text.includes('duplicate key') || text.includes('profiles_username')) return 'taken'
  return 'unknown'
}

/**
 * The failure code the profile-photo function answered with. A response that
 * never arrived, or one in another shape, is a plain failure.
 */
async function photoFailure(error: unknown): Promise<PhotoFailure> {
  const context = (error as { context?: unknown }).context
  if (context instanceof Response) {
    try {
      const body: unknown = await context.json()
      const code = (body as { error?: unknown } | null)?.error
      if (isPhotoErrorCode(code)) return code
    } catch {
      // Not JSON: fall through.
    }
  }
  return 'failed'
}

/** True from a player asking to leave until the page has let them go. */
let isLeaving = false

/** Hands the page to a guest, and counts the departure. */
function depart() {
  isLeaving = false
  useAuthStore.setState((state) => ({
    session: null,
    profile: null,
    departures: state.departures + 1,
    isRecovering: false,
  }))
}

/**
 * Signs the player out of this device; the client's default is all of them.
 *
 * The page lets go on the client's event, not on the server's answer: a player
 * who signs in again in between would be shown out by the answer.
 */
async function leave(client: NonNullable<typeof supabase>) {
  isLeaving = true
  await client.auth.signOut({ scope: 'local' })
  if (isLeaving) depart()
}

/**
 * Authentication and the signed-in profile. Every action is
 * a no-op when no backend is configured, so guest play is never blocked.
 */
/**
 * The pages in the language the player is reading, for the addresses an email
 * or a provider sends them back to: an English player lands on English pages.
 */
function here() {
  return PATHS[localeOf(window.location.pathname)]
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  isReady: !isSupabaseConfigured,
  session: null,
  isUnreachable: false,
  departures: 0,
  profile: null,
  error: null,
  deleteError: null,
  isRecovering: false,

  initialise: () => {
    // Captured once so the closures below keep the non-null narrowing.
    const client = supabase
    if (!client) {
      set({ isReady: true })
      return () => {}
    }

    // Sign-out, then sign-in, can overlap: without this token a slow first
    // request could land last and hand the new session the old profile.
    let latestRequest = 0

    const loadProfile = async (session: Session | null) => {
      const request = ++latestRequest
      if (!session) {
        set({ profile: null })
        return
      }
      // Straight after sign-in the request can outrun the token attachment and
      // be rejected; awaiting the session first makes sure it is in place.
      await client.auth.getSession()
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle()
      if (request !== latestRequest) return
      // Keep any existing profile on a failed fetch rather than blanking it.
      if (error) return
      set({ profile: (data as Profile | null) ?? null })
    }

    void client.auth.getSession().then(async ({ data, error }) => {
      set({ session: data.session, isUnreachable: isAuthRetryableFetchError(error) })
      await loadProfile(data.session)
      set({ isReady: true })
    })

    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      // Every later event is the client's answer. The initial one only repeats
      // what it found in storage, with no session during an outage.
      if (event !== 'INITIAL_SESSION') set({ isUnreachable: false })
      if (event === 'SIGNED_OUT' && isLeaving) depart()
      // The only signal that this session came from a recovery link rather than
      // an ordinary sign-in.
      if (event === 'PASSWORD_RECOVERY') set({ isRecovering: true })
      // Drop the profile as soon as the account changes. The fetch below is
      // asynchronous and deliberately keeps what it has when it fails, so
      // without this the previous player's name and avatar would stay on screen
      // under the new session — briefly on a switch, indefinitely on an error.
      const previous = get().session?.user.id ?? null
      const next = session?.user.id ?? null
      if (previous !== next) {
        set({ session, profile: null, isRecovering: event === 'PASSWORD_RECOVERY' })
      } else set({ session })
      void loadProfile(session)
    })

    return () => subscription.subscription.unsubscribe()
  },

  signUp: async ({ email, password, username }) => {
    if (!supabase) return 'failed'
    set({ error: null })
    // The username travels in the metadata; a database trigger creates the
    // profile, so an account can never exist without one.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
        emailRedirectTo: `${window.location.origin}${here().profile}`,
      },
    })
    if (error) {
      set({ error: authError(error.message) })
      return 'failed'
    }
    // No session means the project asks for the address to be confirmed first.
    return data.session ? 'signed-in' : 'awaiting-confirmation'
  },

  signIn: async ({ email, password }) => {
    if (!supabase) return false
    set({ error: null })
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      set({ error: authError(error.message) })
      return false
    }
    return true
  },

  signInWithGoogle: async () => {
    if (!supabase) return
    set({ error: null })
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${here().profile}` },
    })
    if (error) set({ error: authError(error.message) })
  },

  requestPasswordReset: async (email) => {
    if (!supabase) return false
    set({ error: null })
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${here().resetPassword}`,
    })
    // No filtering on the message: Supabase already answers an unknown address
    // with success, so anything that comes back here is a real failure — a bad
    // redirect URL, a misconfigured key, a network problem. Swallowing those
    // would show a confirmation for an email that was never sent.
    if (error) {
      set({ error: authError(error.message) })
      return false
    }
    return true
  },

  updatePassword: async (password) => {
    if (!supabase) return false
    set({ error: null })
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      set({ error: authError(error.message) })
      return false
    }
    // Spent: the link worked once and must not leave the screen reachable.
    set({ isRecovering: false })
    return true
  },

  signOut: async () => {
    if (!supabase) return
    await leave(supabase)
  },

  deleteAccount: async () => {
    const client = supabase
    const userId = get().session?.user.id
    if (!client || !userId) return false
    set({ deleteError: null })
    // The photo first: storage is not Postgres, so the account's cascade does
    // not reach it, and once the account is gone nobody could ask for it to
    // be removed. Stopping here keeps the erasure whole rather than partial.
    //
    // Asked every time, whatever this tab believes about the photo. The local
    // profile can be stale — a photo set from another device after it loaded —
    // and the folder can hold a replaced photo whose deletion failed at the
    // time. The function lists the folder itself, so it finds both; gated on
    // the local photo_path, both outlived the account in a public bucket.
    // Called directly rather than through removePhoto, which needs a loaded
    // profile: one that failed to load must not block the erasure.
    const { error: photoError } = await client.functions.invoke('profile-photo', {
      method: 'DELETE',
    })
    if (photoError) {
      set({ deleteError: 'photo' })
      return false
    }
    // The photo is gone from the server now, whatever happens to the account.
    // Should its deletion fail below, the player stays, and their profile must
    // show the piece rather than offer to change or remove a photo that no
    // longer exists. Only on the profile of the player who asked.
    set((state) =>
      state.profile?.id === userId ? { profile: { ...state.profile, photo_path: null } } : {},
    )
    // The server takes the account from the session and cascades the delete,
    // so nothing is left behind and nobody can aim this at another account.
    const { error } = await client.rpc('delete_my_account')

    if (error) {
      // A rejection and a reply lost on the way back look identical from here,
      // and the second one means the account is already gone. Telling someone
      // their erasure failed when it succeeded is the wrong way round, so ask
      // the database which it was: the profile row goes with the account.
      const { data, error: lookupFailed } = await client
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle()

      if (!lookupFailed && data === null) {
        await leave(client)
        return true
      }

      // Either the account is still there, or the network is down and there is
      // no honest answer. Report the failure; a retry is harmless, since
      // deleting an account that has already gone succeeds quietly.
      set({ deleteError: 'failed' })
      return false
    }
    // The account is gone; the session that outlived it would only produce
    // confusing failures, so it goes too. The progression store clears itself
    // when it sees the session disappear.
    await leave(client)
    return true
  },

  updateProfile: async (patch) => {
    const { session } = get()
    if (!supabase || !session) return false
    set({ error: null })
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', session.user.id)
      .select()
      .single()

    if (error) {
      set({ error: authError(error.message) })
      return false
    }
    set({ profile: data as Profile })
    return true
  },

  checkUsername: async (name) => {
    if (!supabase) return null
    const { data, error } = await supabase.rpc('username_status', { candidate: name })
    if (error) return null
    return data === 'invalid' || data === 'taken' || data === 'available' ? data : null
  },

  setPhoto: async (jpeg) => {
    const { session, profile } = get()
    if (!supabase || !session || !profile) return 'failed'
    const { data, error } = await supabase.functions.invoke<{ photo_path: string | null }>(
      'profile-photo',
      { body: jpeg, headers: { 'Content-Type': 'image/jpeg' } },
    )
    if (error || !data) return photoFailure(error)
    // The upload waits on the analysis, long enough for the player to change
    // their piece or sign out meanwhile: write the photo alone, and only onto
    // the profile that sent it.
    const photo_path = data.photo_path
    set((state) =>
      state.profile?.id === profile.id ? { profile: { ...state.profile, photo_path } } : {},
    )
    return null
  },

  removePhoto: async () => {
    const { session, profile } = get()
    if (!supabase || !session || !profile) return 'failed'
    const { error } = await supabase.functions.invoke('profile-photo', { method: 'DELETE' })
    if (error) return photoFailure(error)
    set((state) =>
      state.profile?.id === profile.id ? { profile: { ...state.profile, photo_path: null } } : {},
    )
    return null
  },

  reportPhoto: async (target) => {
    if (!supabase || !get().session) return false
    const { error } = await supabase.rpc('report_photo', { p_target: target })
    return !error
  },

  clearError: () => set({ error: null }),

  clearDeleteError: () => set({ deleteError: null }),
}))
