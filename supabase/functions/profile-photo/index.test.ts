// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_PHOTO_BYTES, statusFor } from './rules'

/*
 * The handler itself, run with the real Supabase library against a network that
 * answers from a table. Only Deno and fetch are stood in for, so what is
 * checked is what would leave the function: which requests, in which order,
 * under which key.
 */

const PROJECT = 'https://project.supabase.test'
const ADMIN_KEY = 'sb_secret_default'
const PLAYER = '11111111-1111-4111-8111-111111111111'
const TOKEN = 'the-player-token'

interface Call {
  /** Method and path, without the query string. */
  route: string
  url: URL
  headers: Headers
  body: unknown
}

type Answer = { status?: number; body: unknown }

const env = new Map<string, string>()
const calls: Call[] = []
let answers: Record<string, Answer>
let handler: (request: Request) => Promise<Response>

const MODERATION = 'POST /v1/moderations'
const STORE = `POST /storage/v1/object/avatars/${PLAYER}/*`
const LIST = 'POST /storage/v1/object/list/avatars'
const REMOVE = 'DELETE /storage/v1/object/avatars'
const BEGIN = 'POST /rest/v1/rpc/begin_photo_upload'
const SET = 'POST /rest/v1/rpc/set_profile_photo'
const CLEAR = 'POST /rest/v1/rpc/clear_profile_photo'
const HELD = 'GET /rest/v1/hidden_photos'
const USER = 'GET /auth/v1/user'

/** The name of a stored file is random, so its route ends in a star. */
const routeOf = (method: string, url: URL) =>
  `${method} ${url.pathname}`.replace(
    new RegExp(`^(POST /storage/v1/object/avatars/${PLAYER}/).+$`),
    '$1*',
  )

async function network(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init)
  const url = new URL(request.url)
  const route = routeOf(request.method, url)
  const text = await request.text()
  let body: unknown = text
  try {
    body = JSON.parse(text)
  } catch {
    // Not JSON: a photo, or nothing.
  }
  calls.push({ route, url, headers: request.headers, body })

  // Auth knows one token; any other is a stranger's.
  if (route === USER && request.headers.get('Authorization') !== `Bearer ${TOKEN}`) {
    return Response.json({ code: 'bad_jwt', message: 'invalid JWT' }, { status: 403 })
  }
  const answer = answers[route]
  if (!answer) throw new Error(`The function made a request nobody expected: ${route}`)
  return Response.json(answer.body, { status: answer.status ?? 200 })
}

const routes = () => calls.map((call) => call.route)
const bodyOf = (route: string) => calls.find((call) => call.route === route)?.body

function jpeg(length = 16): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length)
  bytes.set([0xff, 0xd8, 0xff], 0)
  bytes.set([0xff, 0xd9], length - 2)
  return bytes
}

function ask(method: string, body?: BodyInit, token: string | null = TOKEN) {
  return handler(
    new Request(`${PROJECT}/functions/v1/profile-photo`, {
      method,
      body,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
  )
}

const expectFailure = async (response: Response, code: Parameters<typeof statusFor>[0]) => {
  expect(await response.json()).toEqual({ error: code })
  expect(response.status).toBe(statusFor(code))
}

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: (name: string) => env.get(name) },
    serve: (serve: typeof handler) => {
      handler = serve
    },
  })
  vi.stubGlobal('fetch', network)
  await import('./index')
})

beforeEach(() => {
  calls.length = 0
  env.clear()
  env.set('SUPABASE_URL', PROJECT)
  // Supabase hands a function every secret key by name, and the legacy one until
  // it is retired.
  env.set('SUPABASE_SECRET_KEYS', JSON.stringify({ other: 'sb_secret_other', default: ADMIN_KEY }))
  env.set('SUPABASE_SERVICE_ROLE_KEY', 'legacy-service-role-key')
  env.set('OPENAI_API_KEY', 'openai-key')
  answers = {
    [USER]: { body: { id: PLAYER, aud: 'authenticated' } },
    [MODERATION]: { body: { results: [{ flagged: false }] } },
    [BEGIN]: { body: null },
    [STORE]: { body: { Id: 'file', Key: 'avatars/file' } },
    [SET]: { body: null },
    [LIST]: { body: [] },
    [HELD]: { body: [] },
    [REMOVE]: { body: [] },
    [CLEAR]: { body: null },
  }
})

describe('who is asking', () => {
  it('answers a browser preflight without touching the project', async () => {
    const response = await ask('OPTIONS', undefined, null)
    expect(response.ok).toBe(true)
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('DELETE')
    expect(routes()).toEqual([])
  })

  it('refuses a request without a token', async () => {
    await expectFailure(await ask('DELETE', undefined, null), 'unauthenticated')
    expect(routes()).toEqual([])
  })

  it('refuses a token Auth does not recognise, and goes no further', async () => {
    await expectFailure(await ask('DELETE', undefined, 'forged'), 'unauthenticated')
    expect(routes()).toEqual([USER])
  })

  it('refuses any other method', async () => {
    expect((await ask('PUT', jpeg())).status).toBe(405)
    expect(routes()).toEqual([USER])
  })
})

describe('the key it works under', () => {
  it("is the project's default secret key, on every request to the project", async () => {
    await ask('POST', jpeg())
    await ask('DELETE')
    const toProject = calls.filter((call) => call.url.origin === PROJECT)
    expect(toProject.length).toBeGreaterThan(5)
    expect(new Set(toProject.map((call) => call.headers.get('apikey')))).toEqual(
      new Set([ADMIN_KEY]),
    )
  })

  it('never reaches the service that analyses the photo', async () => {
    await ask('POST', jpeg())
    const analysis = calls.find((call) => call.route === MODERATION)!
    expect(analysis.headers.get('Authorization')).toBe('Bearer openai-key')
    expect(JSON.stringify([...analysis.headers])).not.toContain(ADMIN_KEY)
  })
})

describe('adding a photo', () => {
  it('analyses it, stores it in the player’s folder, then sets it', async () => {
    const response = await ask('POST', jpeg())
    const { photo_path } = (await response.json()) as { photo_path: string }
    expect(response.status).toBe(200)
    expect(photo_path).toMatch(new RegExp(`^${PLAYER}/[0-9a-f-]+\\.jpg$`))
    expect(routes()).toEqual([USER, BEGIN, MODERATION, STORE, SET])
    expect(bodyOf(SET)).toEqual({ p_user: PLAYER, p_path: photo_path })
  })

  it('deletes the photo it replaces', async () => {
    answers[SET] = { body: `${PLAYER}/old.jpg` }
    expect((await ask('POST', jpeg())).status).toBe(200)
    expect(bodyOf(REMOVE)).toEqual({ prefixes: [`${PLAYER}/old.jpg`] })
  })

  it('refuses an oversized body before counting it as an attempt', async () => {
    await expectFailure(await ask('POST', jpeg(MAX_PHOTO_BYTES + 1)), 'too_large')
    expect(routes()).toEqual([USER])
  })

  it.each(['rate_limited', 'under_review'] as const)(
    'passes on the database’s refusal: %s',
    async (hint) => {
      answers[BEGIN] = { status: 400, body: { message: 'no', code: 'P0001', hint } }
      await expectFailure(await ask('POST', jpeg()), hint)
      expect(routes()).toEqual([USER, BEGIN])
    },
  )

  it('stores nothing the analysis refused', async () => {
    answers[MODERATION] = { body: { results: [{ flagged: true }] } }
    await expectFailure(await ask('POST', jpeg()), 'refused')
    expect(routes()).not.toContain(STORE)
  })

  it('stores nothing when the analysis cannot be reached', async () => {
    answers[MODERATION] = { status: 500, body: {} }
    await expectFailure(await ask('POST', jpeg()), 'unavailable')
    expect(routes()).not.toContain(STORE)
  })

  it('takes the file back when the profile could not be changed', async () => {
    answers[SET] = { status: 500, body: { message: 'down' } }
    await expectFailure(await ask('POST', jpeg()), 'failed')
    const { p_path } = bodyOf(SET) as { p_path: string }
    expect(bodyOf(REMOVE)).toEqual({ prefixes: [p_path] })
  })
})

describe('removing the photo', () => {
  it('deletes every file but the one under review, then clears the profile', async () => {
    answers[LIST] = { body: [{ name: 'a.jpg' }, { name: 'held.jpg' }, { name: 'b.jpg' }] }
    answers[HELD] = { body: [{ photo_path: `${PLAYER}/held.jpg` }] }
    const response = await ask('DELETE')
    expect(await response.json()).toEqual({ photo_path: null })
    expect(bodyOf(REMOVE)).toEqual({ prefixes: [`${PLAYER}/a.jpg`, `${PLAYER}/b.jpg`] })
    expect(routes().slice(-2)).toEqual([REMOVE, CLEAR])
  })

  it.each([LIST, HELD, REMOVE])('leaves the profile alone when %s fails', async (route) => {
    answers[LIST] = { body: [{ name: 'a.jpg' }] }
    answers[route] = { status: 500, body: { message: 'down' } }
    await expectFailure(await ask('DELETE'), 'failed')
    expect(routes()).not.toContain(CLEAR)
  })
})
