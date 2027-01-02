import type { Session } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROGRESSION_KEY } from '@/store/useProgressionStore'

/**
 * Progress across outages, devices and tabs, with the real Supabase client and
 * a fake server behind `fetch`. What the client does with a status is half of
 * each loss covered here, so a fake client would prove nothing.
 */

const SESSION_KEY = 'sb-project-auth-token'

/** How one half of the server answers: a status, or no answer at all. */
type Answer = number | 'down'

/** The one server every device talks to. */
const server = {
  auth: 200 as Answer,
  rest: 200 as Answer,
  row: null as Record<string, unknown> | null,
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** A session of the one account, whose access token has `seconds` left. */
function sessionFor(seconds: number) {
  const encode = (part: object) => btoa(JSON.stringify(part)).replace(/=+$/, '')
  const expires_at = Math.floor(Date.now() / 1000) + seconds
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'player-1', exp: expires_at })}.c2ln`,
    refresh_token: `refresh-${expires_at}`,
    token_type: 'bearer',
    expires_in: seconds,
    expires_at,
    user: { id: 'player-1', aud: 'authenticated' },
  }
}

async function answer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = input instanceof Request ? input.url : String(input)
  const isAuth = url.includes('/auth/v1/')
  const how = isAuth ? server.auth : server.rest
  if (how === 'down') throw new TypeError('Failed to fetch')
  if (how !== 200) return json({ code: 'refresh_token_not_found', message: 'no' }, how)
  if (url.includes('/logout')) {
    // Only this scope spares the account's other sessions.
    if (!url.includes('scope=local')) server.auth = 400
    return new Response(null, { status: 204 })
  }
  if (isAuth) return json(sessionFor(3600))
  if (!url.includes('/progression')) return json([])
  if (init?.method !== 'POST') return json(server.row ? [server.row] : [])
  server.row = JSON.parse(String(init.body)) as Record<string, unknown>
  return new Response(null, { status: 201 })
}

/** A browser's storage: what two tabs share, and two devices do not. */
class Device implements Storage {
  private items = new Map<string, string>()
  get length() {
    return this.items.size
  }
  clear = () => this.items.clear()
  key = (index: number) => [...this.items.keys()][index] ?? null
  getItem = (name: string) => this.items.get(name) ?? null
  setItem = (name: string, value: string) => void this.items.set(name, String(value))
  removeItem = (name: string) => void this.items.delete(name)

  signIn(seconds = 3600) {
    this.setItem(SESSION_KEY, JSON.stringify(sessionFor(seconds)))
    return this
  }
}

/** Carries a message to the other pages of the browser, as the real one does. */
class Channel extends EventTarget {
  static open = new Set<Channel>()
  constructor() {
    super()
    Channel.open.add(this)
  }
  postMessage(data: unknown) {
    for (const other of Channel.open) {
      if (other !== this) other.dispatchEvent(new MessageEvent('message', { data }))
    }
  }
  close() {
    Channel.open.delete(this)
  }
}

const turn = globalThis.setImmediate
const STEP_MS = 250

/** One page load: its own copy of every module, on the device's storage. */
async function open(device: Device | null) {
  vi.resetModules()
  vi.stubGlobal('localStorage', device)
  if (!device) {
    // Blocked, the very name throws. Undone with the other stubs.
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
  }
  const { act, render } = await import('@testing-library/react')
  const react = await import('react')
  const { useAuthStore } = await import('@/store/useAuthStore')
  const { useProgressionStore } = await import('@/store/useProgressionStore')
  const { useSavedBattle } = await import('@/store/savedGames')
  const { useProgressionSync } = await import('@/features/progression/useProgressionSync')

  function Page() {
    const initialise = useAuthStore((state) => state.initialise)
    react.useEffect(() => initialise(), [initialise])
    useProgressionSync()
    return null
  }
  const view = render(react.createElement(Page))

  /**
   * Small steps, each with a real turn of the event loop and an act of its own:
   * one long jump would pass before the first request left, and one act around
   * the whole wait would hold every render back to its end.
   */
  const wait = async (ms = STEP_MS) => {
    for (let waited = 0; waited < ms; waited += STEP_MS) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(STEP_MS)
        await new Promise<void>((resolve) => turn(resolve))
      })
    }
  }
  await wait()

  return {
    wait,
    battle: useSavedBattle,
    isReady: () => useAuthStore.getState().isReady,
    session: (): Session | null => useAuthStore.getState().session,
    signIn: () =>
      act(() => useAuthStore.getState().signIn({ email: 'a@example.com', password: 'secret' })),
    signOut: () => act(() => useAuthStore.getState().signOut()),
    deleteAccount: () => act(() => useAuthStore.getState().deleteAccount()),
    /** Signs out without waiting to be told that it is done. */
    leave: () => void useAuthStore.getState().signOut(),
    xp: () => useProgressionStore.getState().xp,
    owner: () => useProgressionStore.getState().ownerId,
    gain: () =>
      act(() => useProgressionStore.getState().recordPuzzle({ flawless: false, streak: 1 })),
    close: () => view.unmount(),
  }
}

/** Tells the page something the browser would, and lets it act on it. */
async function tell(page: { wait: () => Promise<void> }, target: EventTarget, event: Event) {
  target.dispatchEvent(event)
  await page.wait()
}

const SECOND = 1_000
const MINUTE = 60 * SECOND

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-02T10:00:00Z') })
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon')
  vi.stubGlobal('fetch', answer)
  // Node's would carry one page's session to the next, as tabs do; here each
  // page hears only of what its test tells it.
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  Object.assign(server, { auth: 200, rest: 200, row: null })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  Channel.open.clear()
})

describe('a page opened with an expired key', () => {
  /** A player with progress and an unfinished game comes back an hour later. */
  async function comeBack(auth: Answer) {
    const device = new Device().signIn()
    const before = await open(device)
    await before.gain()
    await before.wait(2 * SECOND)
    before.battle.setState({ game: 'unfinished', ownerId: before.owner() })
    before.close()
    expect(server.row?.xp).toBe(before.xp())

    device.signIn(-3600)
    server.auth = auth
    const page = await open(device)
    await page.wait(MINUTE)
    expect(page.isReady()).toBe(true)
    expect(page.session()).toBeNull()
    return { page, earned: before.xp() }
  }

  it.each<Answer>(['down', 429, 503, 540])(
    'keeps everything while the server answers %s, and goes on once it is back',
    async (auth) => {
      const { page, earned } = await comeBack(auth)
      expect(page.xp()).toBe(earned)
      expect(page.battle.getState().game).toBe('unfinished')

      await page.gain()
      server.auth = 200
      await page.wait(2 * MINUTE)
      expect(page.session()).not.toBeNull()
      expect(page.xp()).toBeGreaterThan(earned)
      expect(server.row?.xp).toBe(page.xp())
    },
  )

  it('empties the device when the session is over', async () => {
    // The control: the next person here must find nothing of the last one's.
    const { page } = await comeBack(400)
    expect(page.xp()).toBe(0)
    expect(page.owner()).toBeNull()
    expect(page.battle.getState().game).toBeNull()
  })

  it('empties it too when the server comes back only to say so', async () => {
    const { page } = await comeBack(503)
    server.auth = 400
    await page.wait(2 * MINUTE)
    expect(page.xp()).toBe(0)
    expect(page.owner()).toBeNull()
    expect(page.battle.getState().game).toBeNull()
  })
})

describe('a server that stops answering for a while', () => {
  it.each(['the browser says the network is back', 'nothing says so'])(
    'saves what was earned after it was down at the opening, when %s',
    async (how) => {
      const device = new Device().signIn()
      const before = await open(device)
      await before.gain()
      await before.wait(2 * SECOND)
      before.close()

      server.rest = 'down'
      const page = await open(device)
      await page.wait(5 * MINUTE)
      await page.gain()
      await page.wait(MINUTE)
      expect(server.row?.xp).toBe(before.xp())

      server.rest = 200
      if (how === 'nothing says so') await page.wait(2 * MINUTE)
      else await tell(page, window, new Event('online'))
      expect(page.xp()).toBeGreaterThan(before.xp())
      expect(server.row?.xp).toBe(page.xp())
    },
  )

  it('saves a gain it refused, without waiting for another one', async () => {
    const page = await open(new Device().signIn())
    server.rest = 503
    await page.gain()
    await page.wait(MINUTE)
    expect(server.row?.xp).toBe(0)

    server.rest = 200
    await page.wait(2 * MINUTE)
    expect(server.row?.xp).toBe(page.xp())
    expect(page.xp()).toBeGreaterThan(0)
  })

  it('does not take its own save, whose answer was lost, for another device’s', async () => {
    const page = await open(new Device().signIn())
    vi.stubGlobal('fetch', async (...request: Parameters<typeof answer>) => {
      const response = await answer(...request)
      if (request[1]?.method === 'POST') throw new TypeError('Failed to fetch')
      return response
    })
    await page.gain()
    await page.wait(2 * SECOND)
    const landed = page.xp()
    expect(server.row?.xp).toBe(landed)

    // Earned on top of a row this page does not know it wrote.
    await page.gain()
    vi.stubGlobal('fetch', answer)
    await tell(page, window, new Event('online'))
    await page.wait(2 * MINUTE)
    expect(page.xp()).toBeGreaterThan(landed)
    expect(server.row?.xp).toBe(page.xp())
  })
})

describe('a connection that comes and goes', () => {
  it('knows its own save again after a later one never left', async () => {
    const page = await open(new Device().signIn())
    const fetchWhen = (reaches: boolean) =>
      vi.stubGlobal('fetch', async (...request: Parameters<typeof answer>) => {
        if (request[1]?.method !== 'POST') return answer(...request)
        if (reaches) await answer(...request)
        throw new TypeError('Failed to fetch')
      })
    fetchWhen(true)
    await page.gain()
    await page.wait(2 * SECOND)
    expect(server.row?.xp).toBe(page.xp())

    fetchWhen(false)
    await page.gain()
    await page.wait(2 * SECOND)
    const earned = page.xp()
    expect(server.row?.xp).toBeLessThan(earned)

    vi.stubGlobal('fetch', answer)
    await tell(page, window, new Event('online'))
    await page.wait(2 * SECOND)
    expect(page.xp()).toBe(earned)
    expect(server.row?.xp).toBe(earned)
  })
})

describe('two devices', () => {
  /** A page left open on the computer while the player goes on with the phone. */
  async function phonePlaysMeanwhile() {
    const computer = await open(new Device().signIn())
    await computer.gain()
    await computer.wait(2 * SECOND)

    const phone = await open(new Device().signIn())
    expect(phone.xp()).toBe(computer.xp())
    for (let puzzle = 0; puzzle < 3; puzzle++) await phone.gain()
    await phone.wait(2 * SECOND)
    phone.close()
    expect(server.row?.xp).toBe(phone.xp())
    await computer.wait(10 * MINUTE)
    return { computer, phoneXp: phone.xp() }
  }

  it('reads what the other one saved when the player comes back to the page', async () => {
    const { computer, phoneXp } = await phonePlaysMeanwhile()
    await tell(computer, document, new Event('visibilitychange'))
    expect(computer.xp()).toBe(phoneXp)

    await computer.gain()
    await computer.wait(2 * SECOND)
    expect(computer.xp()).toBeGreaterThan(phoneXp)
    expect(server.row?.xp).toBe(computer.xp())
  })

  it('reads what the other one saved before the gain that follows a refused save', async () => {
    const computer = await open(new Device().signIn())
    server.rest = 503
    await computer.gain()
    await computer.wait(2 * SECOND)

    server.rest = 200
    const phone = await open(new Device().signIn())
    for (let puzzle = 0; puzzle < 3; puzzle++) await phone.gain()
    await phone.wait(2 * SECOND)
    phone.close()
    expect(server.row?.xp).toBe(phone.xp())

    // Within the minute the computer waits before it tries again.
    await computer.gain()
    await computer.wait(2 * SECOND)
    expect(server.row?.xp).toBe(phone.xp())
    expect(computer.xp()).toBe(phone.xp())
  })

  it('never writes over it from a page that stayed in view', async () => {
    // Nothing tells this page that time has passed: no event is fired.
    const { computer, phoneXp } = await phonePlaysMeanwhile()
    await computer.gain()
    await computer.wait(2 * SECOND)
    expect(server.row?.xp).toBe(phoneXp)
    expect(computer.xp()).toBe(phoneXp)
  })
})

describe('signing out', () => {
  /** A player with progress and an unfinished game, and a server slow to answer a sign-out. */
  async function leaveSlowly() {
    const page = await open(new Device().signIn())
    await page.gain()
    await page.wait(2 * SECOND)
    page.battle.setState({ game: 'unfinished', ownerId: page.owner() })
    const earned = page.xp()

    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.stubGlobal('fetch', async (...request: Parameters<typeof answer>) => {
      if (String(request[0]).includes('/logout')) await held
      return answer(...request)
    })
    page.leave()
    await page.wait(2 * SECOND)
    return { page, earned, release }
  }

  it('is not what a session that ends by itself does', async () => {
    const page = await open(new Device().signIn(120))
    await page.gain()
    await page.wait(2 * SECOND)
    const earned = page.xp()
    server.auth = 400
    await page.wait(3 * MINUTE)
    expect(page.session()).toBeNull()
    expect(page.xp()).toBe(earned)
    expect(page.owner()).toBe('player-1')
  })

  it('leaves the other devices signed in', async () => {
    const computer = await open(new Device().signIn())
    await computer.gain()
    await computer.wait(2 * SECOND)
    const earned = computer.xp()
    await computer.signOut()
    expect(computer.session()).toBeNull()
    computer.close()

    // Its key has run out, so the server is asked whether the session goes on.
    const phone = await open(new Device().signIn(-3600))
    await phone.wait(2 * SECOND)
    expect(phone.session()).not.toBeNull()
    expect(phone.xp()).toBe(earned)
  })

  it('empties the page without waiting for the answer', async () => {
    const { page } = await leaveSlowly()
    expect(page.session()).toBeNull()
    expect(page.owner()).toBeNull()
    expect(page.xp()).toBe(0)
    expect(page.battle.getState().game).toBeNull()
  })

  it('lets the player back in before the answer, and keeps them in after it', async () => {
    const { page, earned, release } = await leaveSlowly()
    await page.signIn()
    await page.wait(2 * SECOND)
    release()
    await page.wait(2 * SECOND)
    expect(page.session()).not.toBeNull()
    expect(page.xp()).toBe(earned)
    expect(server.row?.xp).toBe(earned)
  })

  it.each(
    (['signing out', 'deleting the account'] as const).flatMap((how) =>
      (['down', 429, 500, 503] as const).map((auth) => ({ how, auth })),
    ),
  )('leaves nothing on the device after $how, when the server answers $auth', async (trial) => {
    const device = new Device().signIn()
    const page = await open(device)
    await page.gain()
    await page.wait(2 * SECOND)

    server.auth = trial.auth
    if (trial.how === 'signing out') await page.signOut()
    else expect(await page.deleteAccount()).toBe(true)
    await page.wait()
    expect(device.getItem(SESSION_KEY)).toBeNull()

    // Nor once the server is back, in this page or the next.
    server.auth = 200
    await page.wait(2 * MINUTE)
    expect(page.session()).toBeNull()
    page.close()
    const next = await open(device)
    expect(next.session()).toBeNull()
    expect(next.xp()).toBe(0)
  })
})

describe('two tabs', () => {
  const stored = (device: Device) =>
    (JSON.parse(device.getItem(PROGRESSION_KEY)!) as { state: Record<string, unknown> }).state
  /** What the browser tells every other tab after one has written. */
  const written = () => new StorageEvent('storage', { key: PROGRESSION_KEY })

  it('count together for a guest', async () => {
    const device = new Device()
    const first = await open(device)
    const second = await open(device)
    await first.gain()
    await tell(second, window, written())
    expect(second.xp()).toBe(first.xp())

    await second.gain()
    await tell(first, window, written())
    expect(stored(device).xp).toBe(second.xp())
    expect(first.xp()).toBe(second.xp())
    expect(second.xp()).toBeGreaterThan(0)
  })

  it('count together when the browser told the one in the background nothing', async () => {
    const device = new Device()
    const first = await open(device)
    const second = await open(device)
    await first.gain()
    await tell(second, document, new Event('visibilitychange'))
    expect(second.xp()).toBe(first.xp())
  })

  it('keep a gain saved by one while the other was reading the row', async () => {
    const device = new Device().signIn()
    const first = await open(device)
    await first.gain()
    const earned = first.xp()

    // The second tab opens before that is saved: the row it is sent is the one
    // from before the save, and arrives after it.
    const before = server.row
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.stubGlobal('fetch', async (...request: Parameters<typeof answer>) => {
      const url = String(request[0])
      if (request[1]?.method === 'POST' || !url.includes('/progression')) return answer(...request)
      await held
      return json(before ? [before] : [])
    })
    const second = await open(device)
    await first.wait(2 * SECOND)
    expect(server.row?.xp).toBe(earned)
    vi.stubGlobal('fetch', answer)
    await tell(second, window, written())
    release()
    await second.wait(5 * SECOND)
    expect(second.xp()).toBe(earned)
    expect(server.row?.xp).toBe(earned)
  })

  it('leave what a full storage refused on the page that holds it', async () => {
    const device = new Device()
    const page = await open(device)
    await page.gain()
    const full = device.setItem
    device.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
    expect(() => page.gain()).toThrow('full')
    device.setItem = full
    const earned = page.xp()

    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    for (const state of ['hidden', 'visible'] as const) {
      visibility.mockReturnValue(state)
      await tell(page, document, new Event('visibilitychange'))
    }
    expect(page.xp()).toBe(earned)
    expect(stored(device).xp).toBeLessThan(earned)
  })

  // Taken by this tab, the record another one leaves would be sent as this
  // account's: an empty one would erase it, another player's would replace it.
  it.each([
    ['belongs to nobody, while this tab is still signed in', null, null],
    ['is not filled yet, after signing out and in again', 'player-1', null],
    ['belongs to another account', 'player-2', 'synced'],
  ])('never send a copy that %s', async (_, ownerId, syncedFingerprint) => {
    const device = new Device().signIn()
    const page = await open(device)
    await page.gain()
    await page.wait(2 * SECOND)
    const earned = page.xp()

    const record = JSON.parse(device.getItem(PROGRESSION_KEY)!) as { state: object }
    Object.assign(record.state, { xp: 0, ownerId, syncedFingerprint })
    device.setItem(PROGRESSION_KEY, JSON.stringify(record))
    await tell(page, window, written())
    await page.wait(MINUTE)
    expect(server.row?.xp).toBe(earned)
    expect(page.xp()).toBe(earned)
  })

  it.each(['before', 'after'])(
    'both let go of the player who signs out in one, told of the record %s the session',
    async (order) => {
      vi.stubGlobal('BroadcastChannel', Channel)
      const device = new Device().signIn()
      const here = await open(device)
      await here.gain()
      await here.wait(2 * SECOND)
      const there = await open(device)
      expect(there.xp()).toBeGreaterThan(0)

      if (order === 'after') {
        await there.signOut()
        await tell(here, window, written())
      } else {
        // The record first: nobody's, but this tab still has its session.
        const channels = [...Channel.open]
        Channel.open.clear()
        await there.signOut()
        await tell(here, window, written())
        expect(here.owner()).toBe('player-1')
        for (const channel of channels) {
          channel.dispatchEvent(
            new MessageEvent('message', { data: { event: 'SIGNED_OUT', session: null } }),
          )
        }
        await here.wait()
      }
      expect(here.session()).toBeNull()
      expect(here.owner()).toBeNull()
      expect(here.xp()).toBe(0)
      expect(server.row?.xp).toBeGreaterThan(0)
    },
  )
})

it.each([
  ['in a browser that lets the site store nothing', () => null],
  [
    'over a record that cannot be read',
    () => {
      const device = new Device()
      device.setItem(PROGRESSION_KEY, '{')
      return device
    },
  ],
])('plays on %s', async (_, device) => {
  const page = await open(device())
  await page.gain()
  expect(page.xp()).toBeGreaterThan(0)
})
