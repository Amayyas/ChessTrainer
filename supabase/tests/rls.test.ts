import { randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  isPlaceholderUsername,
  USERNAME_ACCENTED_LETTERS,
  USERNAME_MAX_LENGTH,
} from '../../src/lib/username'
import { ENGINE_LEVELS } from '@/engine/levels'
import { SCOREBOARD_SIZE } from '@/features/hunt/scoring'
import { HISTORY_LIMIT, MAX_LEVEL_LENGTH } from '@/features/progression/accuracyHistory'
import { BADGES } from '@/features/progression/badges'
import { snapshotToRow } from '@/features/progression/sync'
import { DAILY_COUNT } from '@/features/puzzle/dailySet'
import { ENDGAMES } from '@/features/puzzle/endgames'
import { MISTAKES_CAP, positionId } from '@/features/puzzle/mistakes'
import { RUSH_RANKING_SIZE, SEEN_CAP } from '@/features/puzzle/progress'
import { ACTIVITY_LIMIT, type ProgressionSnapshot } from '@/store/useProgressionStore'

/**
 * The policies in supabase/migrations, executed rather than read.
 *
 * This is the only security in the project that matters and the only one
 * nothing else covers: CodeQL does not read SQL, and the browser tests only
 * exercise code that has already been let through. A policy weakened by a later
 * migration would reach production silently.
 *
 * Every assertion here is written from the attacker's side — what a client
 * *cannot* do — because that is the side that has to hold.
 */

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://postgres:test@localhost:55432/chesstrainer'

let db: Client

/** Two players, so "only their own" can mean something. */
const alice = randomUUID()
const bob = randomUUID()

/**
 * Runs a statement as a signed-in player, exactly as PostgREST would: the role
 * carries the privileges, the JWT claim carries the identity that auth.uid()
 * reads. Reset afterwards so one test cannot leak its identity into the next.
 */
async function asUser<T>(userId: string, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query('set local role authenticated')
  await db.query(`set local request.jwt.claims = '${JSON.stringify({ sub: userId })}'`)
  const result = await db.query(sql, params)
  return result.rows as T[]
}

/** The same, for a visitor who has not signed in. */
async function asAnon<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query('set local role anon')
  await db.query(`set local request.jwt.claims = '{}'`)
  const result = await db.query(sql, params)
  return result.rows as T[]
}

/** The same, for the Edge Function: service_role, as its secret key gives it. */
async function asService<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query('set local role service_role')
  await db.query(`set local request.jwt.claims = '{}'`)
  const result = await db.query(sql, params)
  return result.rows as T[]
}

let savepoints = 0

/**
 * Asserts a statement is refused, and hands back the error to inspect.
 *
 * Wrapped in a savepoint because a failed statement aborts the whole
 * transaction: without one, the second refusal in a test reports "transaction
 * is aborted" instead of the reason, and the assertion passes or fails on the
 * wrong message entirely.
 */
async function refused(run: () => Promise<unknown>): Promise<Error> {
  const point = `attempt_${(savepoints += 1)}`
  await db.query(`savepoint ${point}`)
  try {
    await run()
  } catch (error) {
    await db.query(`rollback to savepoint ${point}`)
    return error as Error
  }
  await db.query(`release savepoint ${point}`)
  throw new Error('the statement was accepted where it should have been refused')
}

beforeAll(async () => {
  db = new Client({ connectionString })
  await db.connect()
})

afterAll(async () => {
  await db.end()
})

beforeEach(async () => {
  // Every test runs inside a transaction that is rolled back, so the database
  // starts each one identical and the order of tests cannot matter.
  await db.query('begin')
  await db.query('set local role postgres')
  await db.query('delete from auth.users')
  // Inserting a user is what a sign-up does, and the trigger on this table
  // creates the profile from it — so the tests never insert a profile by hand.
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data)
     values ($1, $2, '{"username":"alice"}'), ($3, $4, '{"username":"bob"}')`,
    [alice, 'alice@example.test', bob, 'bob@example.test'],
  )
})

afterEach(async () => {
  await db.query('rollback')
})

describe('what a visitor without an account can reach', () => {
  it('reads the public profile of a player, since the leaderboard shows it', async () => {
    // Asserted on a named row, not on count(*). An aggregate returns a row even
    // when the policy has filtered every profile away, so the count form passed
    // whatever the policy said — a test that could not fail.
    const rows = await asAnon<{ id: string }>('select id from profiles where id = $1', [alice])
    expect(rows).toHaveLength(1)
  })

  it("cannot read anyone's progression", async () => {
    // Refused outright rather than filtered to nothing: the grant is missing as
    // well as the policy, so this never reaches the row-level check at all.
    const error = await refused(() => asAnon('select * from progression'))
    expect(error.message).toMatch(/permission denied/i)
  })

  it('cannot reach a hunt round', async () => {
    const error = await refused(() => asAnon('select * from hunt_rounds'))
    expect(error.message).toMatch(/permission denied/i)
  })

  it('cannot post a score', async () => {
    const error = await refused(() =>
      asAnon('insert into scores (user_id, piece, score, captures) values ($1, $2, $3, $4)', [
        alice,
        'q',
        999999,
        1,
      ]),
    )
    expect(error.message).toMatch(/permission denied/i)
  })

  it('cannot open a round, submit one, or delete an account', async () => {
    // The three functions that carry SECURITY DEFINER. PostgreSQL grants EXECUTE
    // to PUBLIC by default, so these were reachable until the grants were
    // revoked from PUBLIC rather than from anon — the distinction this checks.
    // Each with its own arguments: Postgres rejects a wrong parameter count
    // before it ever checks privileges, which would pass this test for entirely
    // the wrong reason.
    const calls: [string, unknown[]][] = [
      ['select start_hunt_round()', []],
      ['select submit_hunt_score($1, $2, $3, $4)', [randomUUID(), 'q', 10, 1]],
      ['select delete_my_account()', []],
    ]
    for (const [call, params] of calls) {
      const error = await refused(() => asAnon(call, params))
      expect(error.message).toMatch(/permission denied/i)
    }
  })
})

describe('what one player can reach of another', () => {
  beforeEach(async () => {
    await db.query('set local role postgres')
    await db.query('insert into progression (user_id, xp) values ($1, 500), ($2, 900)', [
      alice,
      bob,
    ])
  })

  it('sees only their own progression', async () => {
    const mine = await asUser<{ xp: number }>(alice, 'select xp from progression')
    expect(mine).toHaveLength(1)
    expect(mine[0]!.xp).toBe(500)
  })

  it("cannot write into another account's progression", async () => {
    await asUser(alice, 'update progression set xp = 99999 where user_id = $1', [bob])
    await db.query('set local role postgres')
    const { rows } = await db.query('select xp from progression where user_id = $1', [bob])
    expect(rows[0].xp).toBe(900)
  })

  it('cannot create a progression row under another account', async () => {
    const error = await refused(() =>
      asUser(alice, 'insert into progression (user_id, xp) values ($1, 1)', [randomUUID()]),
    )
    expect(error.message).toMatch(/row-level security/i)
  })

  it('cannot rename another player', async () => {
    await asUser(alice, 'update profiles set username = $1 where id = $2', ['pirate', bob])
    await db.query('set local role postgres')
    const { rows } = await db.query('select username from profiles where id = $1', [bob])
    expect(rows[0].username).toBe('bob')
  })
})

describe('the columns a player may write', () => {
  it('lets them change their own name and avatar', async () => {
    await asUser(alice, 'update profiles set username = $1, avatar_piece = $2 where id = $3', [
      'alice2',
      'n',
      alice,
    ])
    await db.query('set local role postgres')
    const { rows } = await db.query('select username, avatar_piece from profiles where id = $1', [
      alice,
    ])
    expect(rows[0]).toEqual({ username: 'alice2', avatar_piece: 'n' })
  })

  it('refuses a column outside that grant', async () => {
    // A policy alone would allow this: the row is theirs. Only the column-level
    // grant stops it, which is why this is worth asserting separately.
    const error = await refused(() =>
      asUser(alice, 'update profiles set created_at = now() where id = $1', [alice]),
    )
    expect(error.message).toMatch(/permission denied/i)
  })
})

describe('the name a player may take', () => {
  /** Alice renames herself; resolves to the error, or null when it went through. */
  async function rename(name: string): Promise<Error | null> {
    const point = `rename_${(savepoints += 1)}`
    await db.query(`savepoint ${point}`)
    try {
      await asUser(alice, 'update profiles set username = $1 where id = $2', [name, alice])
      await db.query(`release savepoint ${point}`)
      return null
    } catch (error) {
      await db.query(`rollback to savepoint ${point}`)
      return error as Error
    }
  }

  it("refuses another player's name with a different accent or case", async () => {
    // Bob is "bob". Each of these would pass for him on the leaderboard.
    for (const lookalike of ['Bob', 'BÓB', 'bôb']) {
      const error = await rename(lookalike)
      expect(error?.message, lookalike).toMatch(/profiles_username_key/)
    }
  })

  it('refuses what the format does not allow', async () => {
    for (const name of ['al ice', 'al', 'a'.repeat(25), 'alice!', 'cœur', 'e\u0301ric']) {
      const error = await rename(name)
      // "al" trips the original length check before the format one; either
      // way the row is refused by a constraint, which is what matters.
      expect(error?.message, name).toMatch(/violates check constraint "profiles_username_/)
    }
  })

  it('accepts every accented letter the client offers', async () => {
    // The client checks the format before asking the server; a letter it
    // allows and the database refuses would fail only after the player
    // submitted, with a message that contradicts the form.
    for (const letter of USERNAME_ACCENTED_LETTERS) {
      expect(await rename(`ab${letter}`), letter).toBeNull()
    }
  })

  it('tells a visitor whether a name is free, ignoring accents and case', async () => {
    const [row] = await asAnon<{ taken: string; free: string; bad: string }>(
      `select username_status('BÖB') as taken, username_status('zoé') as free,
              username_status('a b') as bad`,
    )
    expect(row).toEqual({ taken: 'taken', free: 'available', bad: 'invalid' })
  })

  it("does not count a player's own name as taken by them", async () => {
    const [row] = await asUser<{ status: string }>(
      alice,
      "select username_status('Alîce') as status",
    )
    expect(row.status).toBe('available')
  })

  it('keeps the accents a player signs up with', async () => {
    const zoe = randomUUID()
    // Decomposed on purpose: "e" followed by a combining acute, as some
    // keyboards send it. Stripped character by character, it would become "Zoe".
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
      zoe,
      'zoe@example.test',
      { username: 'Zoe\u0301' },
    ])
    const { rows } = await db.query('select username from profiles where id = $1', [zoe])
    expect(rows[0].username).toBe('Zoé')
  })

  it.each([
    [
      'Google sends none',
      { name: 'Ana Lopez', full_name: 'Ana Lopez', email: 'ana.lopez@example.test' },
    ],
    ['nothing is sent at all', {}],
  ])('gives a neutral name when %s', async (_, metadata) => {
    const id = randomUUID()
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
      id,
      'ana.lopez@example.test',
      metadata,
    ])
    const [profile] = await asAnon<{ id: string; username: string }>(
      'select id, username from profiles where id = $1',
      [id],
    )
    expect(profile.username).toBe(`joueur${id.slice(0, 6)}`)
    // The profile page recognises this name to suggest choosing another.
    expect(isPlaceholderUsername(profile)).toBe(true)
  })
})

describe('the profile photo', () => {
  const photoOf = (player: string) => `${player}/${randomUUID()}.jpg`

  it('cannot be set by the player, only by the function that checks it', async () => {
    // Writable from the client, the column would let anyone point their
    // profile at an image the moderation never saw.
    const error = await refused(() =>
      asUser(alice, 'update profiles set photo_path = $1 where id = $2', [photoOf(alice), alice]),
    )
    expect(error.message).toMatch(/permission denied/i)
  })

  it("keeps the function's own entry points out of a client's reach", async () => {
    const calls: Array<[string, unknown[]]> = [
      ['select begin_photo_upload($1)', [alice]],
      ['select set_profile_photo($1, $2)', [alice, photoOf(alice)]],
      ['select clear_profile_photo($1)', [bob]],
    ]
    for (const [call, params] of calls) {
      expect((await refused(() => asUser(alice, call, params))).message, call).toMatch(
        /permission denied/i,
      )
      expect((await refused(() => asAnon(call, params))).message, call).toMatch(
        /permission denied/i,
      )
    }
  })

  it('grants those entry points to no client role at all', async () => {
    // Asked of the catalogue, not by calling: a call by a player also fails on
    // the column grant inside, which would hide an EXECUTE left in place.
    await db.query('set local role postgres')
    for (const fn of [
      'begin_photo_upload(uuid)',
      'set_profile_photo(uuid, text)',
      'clear_profile_photo(uuid)',
    ]) {
      for (const role of ['anon', 'authenticated']) {
        const { rows } = await db.query('select has_function_privilege($1, $2, $3) as ok', [
          role,
          fn,
          'execute',
        ])
        expect(rows[0].ok, `${role} ${fn}`).toBe(false)
      }
    }
  })

  it('keeps the moderation tables out of every client', async () => {
    for (const table of ['photo_attempts', 'photo_reports', 'hidden_photos']) {
      const error = await refused(() => asUser(alice, `select * from ${table}`))
      expect(error.message, table).toMatch(/permission denied/i)
    }
  })

  it("refuses a path outside the player's own folder", async () => {
    // Deleting a player's photos means removing their folder; a file filed
    // under someone else's would survive their account.
    const error = await refused(() =>
      asService('select set_profile_photo($1, $2)', [alice, photoOf(bob)]),
    )
    expect(error.message).toMatch(/violates check constraint/i)
  })

  it('hands back the photo it replaces, for the function to delete', async () => {
    const first = photoOf(alice)
    await asService('select set_profile_photo($1, $2)', [alice, first])
    const [row] = await asService<{ old: string }>('select set_profile_photo($1, $2) as old', [
      alice,
      photoOf(alice),
    ])
    expect(row?.old).toBe(first)
  })

  it('refuses another attempt once the hourly allowance is spent', async () => {
    const [limit] = await asService<{ n: number }>('select max_photo_attempts_per_hour() as n')
    for (let i = 0; i < limit!.n; i += 1) {
      await asService('select begin_photo_upload($1)', [alice])
    }
    const error = await refused(() => asService('select begin_photo_upload($1)', [alice]))
    expect((error as Error & { hint?: string }).hint).toBe('rate_limited')
  })
})

describe('reporting a photo', () => {
  let threshold = 0
  let bobsPhoto = ''
  /** Players beyond alice and bob, enough to reach the threshold. */
  let reporters: string[] = []

  beforeEach(async () => {
    await db.query('set local role postgres')
    threshold = (await db.query('select photo_report_threshold() as n')).rows[0].n
    reporters = Array.from({ length: threshold }, () => randomUUID())
    for (const [index, id] of reporters.entries()) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [
        id,
        `reporter${index}@example.test`,
      ])
    }
    bobsPhoto = `${bob}/${randomUUID()}.jpg`
    await db.query('update profiles set photo_path = $1 where id = $2', [bobsPhoto, bob])
  })

  async function bobsPhotoNow(): Promise<string | null> {
    await db.query('set local role postgres')
    return (await db.query('select photo_path from profiles where id = $1', [bob])).rows[0]
      .photo_path
  }

  it('is refused to a visitor without an account', async () => {
    const error = await refused(() => asAnon('select report_photo($1)', [bob]))
    expect(error.message).toMatch(/permission denied/i)
  })

  it("is refused for the player's own photo", async () => {
    await db.query('set local role postgres')
    await db.query('update profiles set photo_path = $1 where id = $2', [
      `${alice}/${randomUUID()}.jpg`,
      alice,
    ])
    const error = await refused(() => asUser(alice, 'select report_photo($1)', [alice]))
    expect(error.message).toMatch(/own photo/)
  })

  it('counts one player once, however often they report', async () => {
    for (let i = 0; i < threshold + 1; i += 1) {
      await asUser(alice, 'select report_photo($1)', [bob])
    }
    expect(await bobsPhotoNow()).toBe(bobsPhoto)
  })

  it('leaves the photo up one report short of the threshold', async () => {
    for (const reporter of reporters.slice(1)) {
      await asUser(reporter, 'select report_photo($1)', [bob])
    }
    expect(await bobsPhotoNow()).toBe(bobsPhoto)
  })

  it('takes the photo down at the threshold and files it for review', async () => {
    for (const reporter of reporters) {
      await asUser(reporter, 'select report_photo($1)', [bob])
    }
    expect(await bobsPhotoNow()).toBeNull()
    const { rows } = await db.query('select photo_path from hidden_photos where user_id = $1', [
      bob,
    ])
    expect(rows).toEqual([{ photo_path: bobsPhoto }])
  })

  it('starts a new photo with no reports', async () => {
    for (const reporter of reporters.slice(1)) {
      await asUser(reporter, 'select report_photo($1)', [bob])
    }
    const next = `${bob}/${randomUUID()}.jpg`
    await asService('select set_profile_photo($1, $2)', [bob, next])
    await asUser(reporters[0]!, 'select report_photo($1)', [bob])
    expect(await bobsPhotoNow()).toBe(next)
  })

  it('stops the player sending another photo until the review releases them', async () => {
    for (const reporter of reporters) {
      await asUser(reporter, 'select report_photo($1)', [bob])
    }
    const error = await refused(() => asService('select begin_photo_upload($1)', [bob]))
    expect((error as Error & { hint?: string }).hint).toBe('under_review')

    await db.query('set local role postgres')
    await db.query('update hidden_photos set released_at = now() where user_id = $1', [bob])
    await asService('select begin_photo_upload($1)', [bob])
  })

  async function takeDownBobsPhoto(): Promise<void> {
    for (const reporter of reporters) {
      await asUser(reporter, 'select report_photo($1)', [bob])
    }
  }

  it('restores a photo the review clears, and forgets the reports against it', async () => {
    await takeDownBobsPhoto()
    await db.query('set local role postgres')
    await db.query('select restore_photo($1, $2)', [bob, bobsPhoto])
    expect(await bobsPhotoNow()).toBe(bobsPhoto)
    await asService('select begin_photo_upload($1)', [bob])

    // Had the old reports been kept, this one alone would take it down again.
    await asUser(reporters[0]!, 'select report_photo($1)', [bob])
    expect(await bobsPhotoNow()).toBe(bobsPhoto)
  })

  it('puts a restored photo back in the review queue when it is taken down again', async () => {
    await takeDownBobsPhoto()
    await db.query('set local role postgres')
    await db.query('select restore_photo($1, $2)', [bob, bobsPhoto])
    await takeDownBobsPhoto()

    expect(await bobsPhotoNow()).toBeNull()
    const { rows } = await db.query(
      'select count(*)::int as n from hidden_photos where user_id = $1 and released_at is null',
      [bob],
    )
    expect(rows[0].n).toBe(1)
    const error = await refused(() => asService('select begin_photo_upload($1)', [bob]))
    expect((error as Error & { hint?: string }).hint).toBe('under_review')
  })

  it('refuses to restore a photo to an account that no longer exists', async () => {
    await takeDownBobsPhoto()
    await asUser(bob, 'select delete_my_account()')
    await db.query('set local role postgres')
    const error = await refused(() => db.query('select restore_photo($1, $2)', [bob, bobsPhoto]))
    expect(error.message).toMatch(/no longer exists/)
  })

  it('leaves restoring a photo to the owner of the site', async () => {
    await takeDownBobsPhoto()
    for (const attempt of [
      () => asUser(bob, 'select restore_photo($1, $2)', [bob, bobsPhoto]),
      () => asService('select restore_photo($1, $2)', [bob, bobsPhoto]),
    ]) {
      const error = await refused(attempt)
      expect(error.message).toMatch(/permission denied/i)
    }
  })

  it('keeps the review record when the player deletes their account', async () => {
    // The record is the only pointer left to a file still in the bucket.
    for (const reporter of reporters) {
      await asUser(reporter, 'select report_photo($1)', [bob])
    }
    await asUser(bob, 'select delete_my_account()')
    await db.query('set local role postgres')
    const { rows } = await db.query('select count(*)::int as n from hidden_photos')
    expect(rows[0].n).toBe(1)
  })
})

describe('the leaderboard cannot be written to directly', () => {
  it('refuses an insert from a signed-in player', async () => {
    // The whole anti-cheat rests on this. If a client could insert here, every
    // plausibility check in submit_hunt_score would be decoration.
    const error = await refused(() =>
      asUser(alice, 'insert into scores (user_id, piece, score, captures) values ($1,$2,$3,$4)', [
        alice,
        'q',
        999999,
        1,
      ]),
    )
    expect(error.message).toMatch(/permission denied/i)
  })

  it('refuses an update of a score already recorded', async () => {
    await db.query('set local role postgres')
    await db.query('insert into scores (user_id, piece, score, captures) values ($1,$2,$3,$4)', [
      alice,
      'q',
      100,
      2,
    ])
    const error = await refused(() =>
      asUser(alice, 'update scores set score = 999999 where user_id = $1', [alice]),
    )
    expect(error.message).toMatch(/permission denied/i)
  })
})

describe('the leaderboard as it is read', () => {
  /** Files `count` scores for a player straight into the table, as postgres. */
  async function file(userId: string, piece: string, scores: number[]): Promise<void> {
    await db.query('set local role postgres')
    await db.query(
      'insert into scores (user_id, piece, score, captures) select $1, $2, s, 1 from unnest($3::int[]) s',
      [userId, piece, scores],
    )
  }

  it('cannot be filled by one player holding every top row', async () => {
    // The client used to take the 200 highest rows and keep each player's best
    // among them, so a player holding all 200 left nobody else on the board.
    await file(
      alice,
      'q',
      Array.from({ length: 210 }, (_, i) => 1000 + i),
    )
    await file(bob, 'q', [10])

    const rows = await asAnon<{ user_id: string; score: number }>(
      'select user_id, score from leaderboard($1)',
      ['q'],
    )
    expect(rows.map((row) => row.user_id)).toEqual([alice, bob])
    expect(rows[0]!.score).toBe(1209)
  })

  it('keeps to the piece and the period it is asked for', async () => {
    await file(alice, 'q', [500])
    await file(bob, 'r', [400])
    await db.query("update scores set played_at = now() - interval '30 days' where user_id = $1", [
      bob,
    ])

    const queens = await asAnon<{ user_id: string }>('select user_id from leaderboard($1)', ['q'])
    expect(queens.map((row) => row.user_id)).toEqual([alice])
    const lastWeek = await asAnon<{ user_id: string }>(
      "select user_id from leaderboard(null, now() - interval '7 days')",
    )
    expect(lastWeek.map((row) => row.user_id)).toEqual([alice])
  })

  it('hands out a hundred players at most, whatever is asked for', async () => {
    await db.query(
      `insert into auth.users (id, email)
       select gen_random_uuid(), 'player' || g || '@example.test' from generate_series(1, 110) g`,
    )
    await db.query(
      `insert into scores (user_id, piece, score, captures) select id, 'q', 100, 1 from profiles`,
    )
    const rows = await asAnon('select * from leaderboard(null, null, 100000)')
    expect(rows).toHaveLength(100)
  })

  it('reads with the caller’s rights, and is not open to PUBLIC', async () => {
    // A definer function would read past row-level security for whoever calls
    // it. And EXECUTE granted to PUBLIC would outlive any role revoked by name.
    const [fn] = await asAnon<{ definer: boolean; acl: string }>(
      `select prosecdef as definer, proacl::text as acl
       from pg_proc where proname = 'leaderboard' and pronamespace = 'public'::regnamespace`,
    )
    expect(fn!.definer).toBe(false)
    expect(fn!.acl).not.toMatch(/(^|[{,])=X/)
  })
})

describe('the score a round is allowed to claim', () => {
  /** Opens a round and backdates it, so a plausible duration can be tested. */
  async function openRound(secondsAgo: number): Promise<string> {
    const [{ start_hunt_round: id }] = await asUser<{ start_hunt_round: string }>(
      alice,
      'select start_hunt_round()',
    )
    await db.query('set local role postgres')
    await db.query(
      `update hunt_rounds set started_at = now() - ($1 || ' seconds')::interval where id = $2`,
      [secondsAgo, id],
    )
    return id
  }

  it('accepts a round that was actually played', async () => {
    const round = await openRound(60)
    const rows = await asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [
      round,
      'q',
      600,
      5,
    ])
    expect(rows).toHaveLength(1)
    await db.query('set local role postgres')
    const { rows: scores } = await db.query('select score from scores where user_id = $1', [alice])
    expect(scores[0].score).toBe(600)
  })

  it('refuses more points than the captures could have earned', async () => {
    const round = await openRound(60)
    const error = await refused(() =>
      asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 999999, 1]),
    )
    expect(error.message).toMatch(/not reachable with/i)
  })

  it('refuses a round finished too fast to have been played', async () => {
    const round = await openRound(1)
    const error = await refused(() =>
      asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 600, 5]),
    )
    expect(error.message).toMatch(/faster than it can be played/i)
  })

  it('refuses a round belonging to someone else', async () => {
    const round = await openRound(60)
    const error = await refused(() =>
      asUser(bob, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 100, 2]),
    )
    expect(error.message).toMatch(/no open round of yours/i)
  })

  it('refuses a champion that is not one of the four', async () => {
    const round = await openRound(60)
    const error = await refused(() =>
      asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'k', 100, 2]),
    )
    expect(error.message).toMatch(/unknown champion/i)
  })

  it('refuses a negative score or a negative capture count', async () => {
    for (const [score, captures] of [
      [-1, 2],
      [100, -2],
    ]) {
      const round = await openRound(60)
      const error = await refused(() =>
        asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', score, captures]),
      )
      expect(error.message).toMatch(/negative score or capture count/i)
    }
  })

  it('refuses more captures than a sixty-second round can hold', async () => {
    const round = await openRound(60)
    const error = await refused(() =>
      asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 100, 151]),
    )
    expect(error.message).toMatch(/sixty-second round allows/i)
  })

  it('refuses more captures than the elapsed seconds allow', async () => {
    // Distinct from the cap above: a round open for ten seconds cannot have
    // produced a hundred captures, even though a hundred is under the ceiling.
    const round = await openRound(10)
    const error = await refused(() =>
      asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 100, 100]),
    )
    expect(error.message).toMatch(/seconds allow/i)
  })

  it('refuses to bank the same round twice', async () => {
    const round = await openRound(60)
    await asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 300, 3])
    const error = await refused(() =>
      asUser(alice, 'select submit_hunt_score($1, $2, $3, $4)', [round, 'q', 300, 3]),
    )
    expect(error.message).toMatch(/no open round of yours/i)
  })
})

/**
 * The largest progression an honest client can hold: every list the client
 * caps filled to its cap, and every string as long as the read guard in
 * sync.ts lets through. Built from the constants, so raising a cap in the app
 * makes this row grow with it and fail here before it fails in production.
 */
function largestHonestSnapshot(): ProgressionSnapshot {
  const at = '2026-12-21T23:59:59.999Z'
  const big = Number.MAX_SAFE_INTEGER
  // A FEN with no two empty squares side by side spells every square: the longest a board gets.
  const fen = `${Array(8).fill('r1n1b1q1').join('/')} w KQkq e3 99 100`
  const champions = ['q', 'r', 'b', 'n'] as const
  return {
    // An integer column, so the largest it holds.
    xp: 2 ** 31 - 1,
    stats: {
      gamesPlayed: big,
      gamesWon: big,
      battleAccuracy: 100 / 3,
      battleAccuracySamples: big,
      puzzlesSolved: big,
      flawlessPuzzles: big,
      bestHuntScore: big,
      huntCaptures: big,
      checkmatesDelivered: big,
      bestPuzzleStreak: big,
      gamesAnalysed: big,
      mistakesSolved: big,
      blindfoldWins: big,
      levelsBeaten: ENGINE_LEVELS.map((level) => level.id),
    },
    unlockedBadges: BADGES.map((badge) => badge.id),
    huntScores: Object.fromEntries(
      champions.map((champion) => [
        champion,
        Array.from({ length: SCOREBOARD_SIZE }, () => ({
          champion,
          score: big,
          captures: big,
          playedAt: at,
        })),
      ]),
    ),
    puzzleProgress: {
      lastSolvedDay: '2026-12-21',
      streak: big,
      bestStreak: big,
      totalSolved: big,
      seenPuzzleIds: Array.from({ length: SEEN_CAP }, (_, i) => `ct-${String(i).padStart(4, '0')}`),
      dailySeries: { day: '2026-12-21', ids: Array(DAILY_COUNT).fill('ct-0000') },
      rushRuns: Array.from({ length: RUSH_RANKING_SIZE }, () => ({ score: big, at })),
      endgamesMastered: ENDGAMES.map((endgame) => endgame.id),
      mistakes: Array.from({ length: MISTAKES_CAP }, (_, i) => {
        const position = fen.replace('99', String(i))
        return {
          id: positionId(position),
          fen: position,
          best: 'e7d8q',
          bestEval: { cp: -123456, mate: null },
          played: 'exd8=Q#',
          createdAt: at,
          due: '2026-12-21',
          streak: big,
        }
      }),
    },
    accuracyHistory: Array.from({ length: HISTORY_LIMIT }, () => ({
      playedAt: at,
      accuracy: 100 / 3,
      level: 'é'.repeat(MAX_LEVEL_LENGTH),
      outcome: 'draw' as const,
    })),
    daily: {
      day: '2026-12-21',
      battleWins: big,
      puzzlesSolved: big,
      huntScore: big,
      huntCaptures: big,
      coachAnalyses: big,
    },
    // The read guard's bounds: 64 for an id, 200 for a label, 40 for a date.
    activities: Array.from({ length: ACTIVITY_LIMIT }, () => ({
      id: 'x'.repeat(64),
      kind: 'battle' as const,
      label: 'é'.repeat(200),
      xp: big,
      at,
    })),
  }
}

/** The client's own upsert, with its documents as JSON: pg would send a JS array as a Postgres array. */
function upsertProgression(userId: string, row: ReturnType<typeof snapshotToRow>) {
  return asUser(
    userId,
    `insert into progression (user_id, xp, unlocked_badges, stats, hunt_scores, puzzle_progress,
       accuracy_history, daily_counters, activity_feed)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (user_id) do update set xp = excluded.xp,
       unlocked_badges = excluded.unlocked_badges, stats = excluded.stats,
       hunt_scores = excluded.hunt_scores, puzzle_progress = excluded.puzzle_progress,
       accuracy_history = excluded.accuracy_history, daily_counters = excluded.daily_counters,
       activity_feed = excluded.activity_feed`,
    [
      row.user_id,
      row.xp,
      row.unlocked_badges,
      JSON.stringify(row.stats),
      JSON.stringify(row.hunt_scores),
      JSON.stringify(row.puzzle_progress),
      JSON.stringify(row.accuracy_history),
      JSON.stringify(row.daily_counters),
      JSON.stringify(row.activity_feed),
    ],
  )
}

describe('the size of a progression row', () => {
  // RLS checks whose row it is, not what is in it. The client caps its lists,
  // but the anon key is public: unbounded, a script could write megabytes per
  // account, and a few dozen accounts would fill the free-tier database and
  // put the whole project read-only.
  it('accepts the largest row an honest client writes', async () => {
    await upsertProgression(alice, snapshotToRow(alice, largestHonestSnapshot()))
    // Twice: the second write is the update every later sync makes.
    await upsertProgression(alice, snapshotToRow(alice, largestHonestSnapshot()))
    await db.query('set local role postgres')
    const { rows } = await db.query('select xp from progression where user_id = $1', [alice])
    expect(rows).toHaveLength(1)
  })

  it('refuses a document of megabytes in the player’s own row', async () => {
    await upsertProgression(alice, snapshotToRow(alice, largestHonestSnapshot()))
    const bloated = largestHonestSnapshot()
    bloated.activities[0]!.label = 'x'.repeat(1_000_000)
    for (const userId of [alice, bob]) {
      // Alice's row exists, so hers is the update; Bob has none, so his is the insert.
      const error = await refused(() => upsertProgression(userId, snapshotToRow(userId, bloated)))
      expect(error.message).toMatch(/progression_size/)
    }
  })

  it('refuses an oversized badge list as well, since it is not a JSON column', async () => {
    const error = await refused(() =>
      upsertProgression(alice, {
        ...snapshotToRow(alice, largestHonestSnapshot()),
        unlocked_badges: Array(1_000).fill('x'.repeat(1_000)),
      }),
    )
    expect(error.message).toMatch(/progression_size/)
  })
})

describe('the size of the account metadata', () => {
  // Written by the auth server, which connects as its own role: no policy or
  // grant applies, so these run as the owner and not as a player.
  const LIMIT = 16 * 1024

  const signUp = (metadata: object) =>
    db.query('insert into auth.users (email, raw_user_meta_data) values ($1, $2)', [
      `${randomUUID()}@example.test`,
      metadata,
    ])

  /** Adds keys to what is stored, as the auth server does. */
  const addMetadata = (metadata: object) =>
    db.query(
      'update auth.users set raw_user_meta_data = raw_user_meta_data || $2::jsonb where id = $1',
      [alice, metadata],
    )

  const stored = async (): Promise<unknown> => {
    const { rows } = await db.query('select raw_user_meta_data from auth.users where id = $1', [
      alice,
    ])
    return rows[0].raw_user_meta_data
  }

  it('refuses an oversized document at sign-up', async () => {
    const error = await refused(() => signUp({ note: 'x'.repeat(LIMIT) }))
    expect(error.message).toMatch(/metadata is too large/)
  })

  it('keeps what is stored when an update would take it past the limit', async () => {
    const half = { first: 'x'.repeat(LIMIT / 2) }
    await addMetadata(half)
    await addMetadata({ second: 'x'.repeat(LIMIT / 2) })
    await addMetadata({ third: 'x'.repeat(LIMIT) })
    expect(await stored()).toEqual({ username: 'alice', ...half })
  })

  it('lets a Google sign-in through on an account near the limit', async () => {
    // The auth server adds Google's document to the stored one, then may
    // replace the whole. An error on the first write would end the sign-in.
    const google = { full_name: 'x'.repeat(200), email_verified: true }
    await addMetadata({ note: 'x'.repeat(LIMIT - 100) })
    await addMetadata(google)
    await db.query('update auth.users set raw_user_meta_data = $2 where id = $1', [alice, google])
    expect(await stored()).toEqual(google)
  })

  it('accepts what the sign-up form and Google send', async () => {
    const picture = `https://lh3.googleusercontent.com/a/${'x'.repeat(200)}=s96-c`
    await signUp({ username: 'é'.repeat(USERNAME_MAX_LENGTH), avatar_piece: 'q' })
    await signUp({
      iss: 'https://accounts.google.com',
      sub: '1'.repeat(21),
      name: 'x'.repeat(200),
      full_name: 'x'.repeat(200),
      email: `${'x'.repeat(60)}@example.test`,
      picture,
      avatar_url: picture,
      provider_id: '1'.repeat(21),
      email_verified: true,
      phone_verified: false,
    })
    const { rows } = await db.query('select id from auth.users')
    expect(rows).toHaveLength(4)
  })
})

describe('the dropped achievements table', () => {
  // It was readable by anyone and writable by any player under their own id,
  // a free-text badge_id of any length, while nothing in the game used it. It
  // is gone; these hold it gone.
  it('gives a player nothing to write into', async () => {
    const error = await refused(() =>
      asUser(alice, 'insert into achievements (user_id, badge_id) values ($1, $2)', [
        alice,
        'x'.repeat(10_000),
      ]),
    )
    expect(error.message).toMatch(/does not exist/i)
  })

  it('gives a visitor nothing to read', async () => {
    const error = await refused(() => asAnon('select * from achievements'))
    expect(error.message).toMatch(/does not exist/i)
  })
})

describe('deleting an account', () => {
  it('removes the caller and nobody else', async () => {
    await asUser(alice, 'select delete_my_account()')
    await db.query('set local role postgres')
    const { rows } = await db.query('select id from auth.users order by id')
    expect(rows.map((row) => row.id)).toEqual([bob])
  })

  it('takes the profile with it, so nothing is left orphaned', async () => {
    await asUser(alice, 'select delete_my_account()')
    await db.query('set local role postgres')
    const { rows } = await db.query('select count(*)::int as n from profiles where id = $1', [
      alice,
    ])
    expect(rows[0].n).toBe(0)
  })
})
