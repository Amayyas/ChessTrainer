import { devices, type Locator, type Page } from '@playwright/test'
import { INLINE_LINK } from '@/components/UI/link'
import { RUBRIC_ALERT } from '@/components/UI/rubricBlock'
import { LICHESS_ORIGIN } from '@/features/coach/lichess'
import { newsprint } from '@/lib/design-tokens'
import { expect, test } from './csp'

/**
 * The board, the engine and a played move — none of it runs under jsdom, so
 * none of it is covered until here. Each test is one "does this actually work
 * in a browser" question, not a feature spec.
 */

test('the landing renders, then hydrates into a working SPA', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))

  await page.goto('/')
  // The h1 is in the prerendered HTML, so it is there before any script runs.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/coach intelligent/i)

  // Client-side navigation off a <Link> proves React hydrated and the router
  // took over — no full reload, no error boundary.
  await page.getByRole('link', { name: 'Mentions légales' }).first().click()
  await expect(page).toHaveURL(/\/mentions-legales$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/mentions légales/i)
  expect(errors).toEqual([])
})

/** A token's `#RRGGBB` as a computed style writes it. */
function rgbOf(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * Clicks a square on the board from its place on screen, as a player finds it:
 * chessground draws the pieces and the marks, not an element per square. The
 * board is taken to be turned to White.
 */
async function clickSquare(page: Page, square: string) {
  // The whole board in the window, measured again by chessground: it does so
  // on the scroll event, which the browser sends at the next frame.
  await page.locator('.cg-wrap').scrollIntoViewIfNeeded()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  const board = await page.locator('.cg-wrap').boundingBox()
  if (!board) throw new Error('No board on the page')
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const rank = Number(square[1])
  await page.mouse.click(
    board.x + ((file + 0.5) * board.width) / 8,
    board.y + ((8 - rank + 0.5) * board.height) / 8,
  )
}

test('a move in Affrontement gets a reply from the engine', async ({ page }) => {
  await page.goto('/battle')

  // Novice — a weakened level, so the reply goes through the MultiPV lines and
  // the draw among them (engine/weakening.ts), the path no unit test can run
  // against a real worker — then start. The start button only takes its
  // "Commencer" label once the engine has loaded.
  //
  // A radio, not a button: the three settings were rows of buttons carrying
  // aria-pressed and are toggle groups now, so the level is one option of a
  // radiogroup.
  await page.getByRole('radio', { name: /Niveau 1 —/ }).click()
  await page.getByRole('button', { name: 'Commencer la partie' }).click({ timeout: 30_000 })

  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
  await clickSquare(page, 'e2')
  await clickSquare(page, 'e4')

  // 1. e4 followed by a move from Black (the cells render with no whitespace
  // between them) = Stockfish ran a search and replied.
  await expect(page.getByTestId('move-history')).toContainText(/1\.\s*e4\S{2}/, {
    timeout: 30_000,
  })
})

test('the landing fetches the board’s code once the page has loaded', async ({ page }) => {
  // The frame draws the squares, so chessground is not needed for the first
  // paint; fetched beside the fonts, Lighthouse counted it in that paint.
  // The page is held from loading by its preloaded font, a second late: on a
  // server this close, a board fetched while the page renders would otherwise
  // still arrive after the load, and the test could not tell.
  await page.route(/\/assets\/newsreader-latin-opsz-normal[^/]*\.woff2$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    await route.continue()
  })
  await page.goto('/')
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
  const { loaded, fetched } = await page.evaluate(() => {
    const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    const chunk = performance
      .getEntriesByType('resource')
      .find((entry) => /\/assets\/ChessBoard-[^/]*\.js$/.test(entry.name))
    return { loaded: navigation!.loadEventEnd, fetched: chunk?.startTime ?? -1 }
  })
  // The control: the board's code was fetched, and found among the requests.
  expect(fetched).toBeGreaterThan(0)
  expect(fetched).toBeGreaterThanOrEqual(loaded)
})

test('the landing’s diagram holds its squares before chessground arrives', async ({ page }) => {
  // The diagram is the page's largest paint. Its frame draws the squares from
  // the first paint, so the page does not wait for the board's script to show
  // it: measured on a slowed phone, waiting cost the landing 1.6 s.
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/assets\/ChessBoard-[^/]*\.js$/, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/')

  const frame = page.locator('#diagramme-1 .aspect-square')
  const squares = () =>
    frame.evaluate((element) => decodeURIComponent(getComputedStyle(element).backgroundImage))
  await expect.poll(squares).toContain('pattern id="hatch"')
  // The control: chessground has not arrived, so the squares are the frame's.
  await expect(page.locator('.cg-wrap')).toHaveCount(0)

  release()
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
})

/** The coach's free analysis, where both sides are the player's and nobody answers. */
async function openFreeAnalysis(page: Page) {
  await page.goto('/coach')
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
  await page.getByRole('radio', { name: 'Analyse libre' }).click()
}

test('the coach’s opponent answers, and a mistake stops the game', async ({ page }) => {
  await page.goto('/coach')
  await expect(page.getByText('Coach prêt')).toBeVisible({ timeout: 30_000 })
  const field = page.getByRole('textbox', { name: 'Jouer au clavier' })
  const moves = page.getByTestId('move-history')
  const coach = page.getByRole('region', { name: 'Le coach' })
  const play = async (move: string) => {
    await field.fill(move)
    await field.press('Enter')
  }

  // 1.g4 is held: the opponent waits, and the coach says what it thinks.
  await play('g4')
  const takeBack = coach.getByRole('button', { name: 'Reprendre mon coup' })
  await expect(takeBack).toBeVisible({ timeout: 30_000 })
  await expect(coach.getByRole('status')).toContainText('1.g4')
  await takeBack.click()
  await expect(page.locator('.cg-wrap square.last-move:visible')).toHaveCount(0)
  await expect(moves).toHaveCount(0)

  // Played again and played on: Black answers, and it is the player's turn.
  await play('g4')
  await coach.getByRole('button', { name: 'Continuer quand même' }).click({ timeout: 30_000 })
  await expect(page.getByText('À vous de jouer.')).toBeVisible({ timeout: 30_000 })
  await expect(moves).toContainText(/g4\D+\S*[a-h][1-8]/)

  // A sound move is answered without a word from the player.
  await page.getByRole('button', { name: 'Nouvelle partie' }).click()
  await play('e4')
  await expect(page.getByText('À vous de jouer.')).toBeVisible({ timeout: 30_000 })
  await expect(moves).toContainText(/e4\D+\S*[a-h][1-8]/)
  await expect(takeBack).toHaveCount(0)
})

test('a game left before its end is found again, in both modes', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Jouer au clavier' })
  const moves = page.getByTestId('move-history')
  /** Where each move went, without its grade: that is worked out again. */
  const squares = async () => (await moves.innerText()).match(/[a-h][1-8]/g)

  // The coach opens on it.
  await page.goto('/coach')
  await field.fill('e4')
  await field.press('Enter')
  await expect(page.getByText('À vous de jouer.')).toBeVisible({ timeout: 30_000 })
  const coachMoves = await squares()
  expect(coachMoves!.length).toBeGreaterThan(1)
  await page.reload()
  await expect(moves).toBeVisible({ timeout: 30_000 })
  expect(await squares()).toEqual(coachMoves)

  // Battle offers it, and picks up the clock where it stood.
  await page.goto('/battle')
  await page.getByRole('radio', { name: 'Rapide (10+5)' }).click()
  await page.getByRole('radio', { name: 'Noirs' }).click()
  await page.getByRole('button', { name: 'Commencer la partie' }).click({ timeout: 30_000 })
  await expect(moves).toBeVisible({ timeout: 30_000 })
  const battleMoves = await squares()
  expect(battleMoves).not.toBeNull()
  const clock = page.getByLabel(/^Vous \(noirs\) :/)
  await expect(clock).toHaveAccessibleName(/9:5\d$/, { timeout: 10_000 })
  await page.reload()
  await page.getByRole('button', { name: 'Continuer cette partie' }).click({ timeout: 30_000 })
  expect(await squares()).toEqual(battleMoves)
  await expect(clock).toHaveAccessibleName(/9:5\d$/)
  await page.getByRole('button', { name: 'Abandonner' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Commencer la partie' })).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByText('Partie en cours')).toHaveCount(0)
})

test('two tabs of a guest keep each other’s progress', async ({ context, page }) => {
  // Only a browser sends one tab's writes to the other. The badge to close is
  // what makes the second tab write, and the experience what it must not undo.
  const key = 'chesstrainer.progression'
  const read = () => page.evaluate((name) => JSON.parse(localStorage.getItem(name)!), key)
  await page.goto('/dashboard')
  await page.evaluate((name) => {
    const state = { xp: 0, unlockedBadges: ['veteran'], pendingBadges: ['veteran'] }
    localStorage.setItem(name, JSON.stringify({ state, version: 8 }))
  }, key)
  await page.reload()
  const other = await context.newPage()
  await other.goto('/dashboard')
  const notice = /Badge obtenu/
  await expect(page.getByText(notice)).toBeVisible()
  await expect(other.getByText(notice)).toBeVisible()

  const record = await read()
  record.state.xp = 120
  await page.evaluate(
    ([name, value]) => localStorage.setItem(name!, value!),
    [key, JSON.stringify(record)],
  )
  await expect(other.getByText('120 XP au total')).toBeVisible()
  await other.getByRole('status').getByRole('button', { name: 'Fermer' }).click()

  await expect(page.getByText(notice)).toBeHidden()
  expect((await read()).state).toMatchObject({ xp: 120, pendingBadges: [] })
})

test('the coach boots the engine and shows the board', async ({ page }) => {
  await page.goto('/coach')
  await expect(page.getByText('Coach prêt')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('img', { name: 'Échiquier' })).toBeVisible()
  // Every piece of the starting position; chessground also keeps a hidden ghost
  // piece for dragging, which is not one.
  await expect(page.locator('.cg-wrap piece:not(.ghost)')).toHaveCount(32)
})

test('a Lichess game imports into the coach, under the policy', async ({ page }) => {
  // Lichess itself is stood in for; the policy is the served one. The browser
  // enforces connect-src before the request reaches the route below, so a
  // policy that did not name lichess.org would block it and fail this test.
  let asked: URL | null = null
  await page.route(`${LICHESS_ORIGIN}/api/games/user/**`, async (route) => {
    asked = new URL(route.request().url())
    await route.fulfill({
      status: 200,
      contentType: 'application/x-ndjson',
      headers: { 'access-control-allow-origin': '*' },
      body:
        JSON.stringify({
          id: 'e2e00001',
          variant: 'standard',
          speed: 'blitz',
          createdAt: Date.UTC(2026, 10, 18),
          winner: 'black',
          players: { white: { user: { name: 'alice' } }, black: { user: { name: 'bob' } } },
          pgn: '[White "alice"]\n[Black "bob"]\n\n1. f3 e5 2. g4 Qh4# 0-1\n',
        }) + '\n',
    })
  })

  await page.goto('/coach')
  await page.getByRole('radio', { name: 'Analyse libre' }).click()
  await page.getByLabel('Pseudo Lichess').fill('alice')
  await page.getByRole('button', { name: 'Chercher' }).click()
  await page.getByRole('button', { name: /alice – bob/ }).click()

  expect(asked!.pathname).toBe('/api/games/user/alice')
  // In review at its first move, as a game handed over opens; at its end, mate.
  await page.getByRole('button', { name: 'Fin' }).click()
  await expect(page.getByTestId('move-history')).toContainText('h4#')
})

test('a promotion taken back leaves the board playable', async ({ page }) => {
  // chessground hands the turn over as soon as a piece is down. A move the
  // board then takes back has to give the turn and the moves back too, or no
  // piece can be picked up again — after a puzzle's wrong answer as well.
  await page.goto('/coach')
  await page.getByText('Analyse libre', { exact: true }).click()
  await page.getByLabel('Position de départ (FEN)').fill('8/4P3/8/8/8/8/k7/4K3 w - - 0 1')
  await page.getByRole('button', { name: 'Charger' }).click()
  await expect(page.locator('.cg-wrap piece.white.pawn').first()).toBeVisible({ timeout: 30_000 })

  await clickSquare(page, 'e7')
  await clickSquare(page, 'e8')
  const choice = page.getByRole('group', { name: 'Promotion : choisissez une pièce' })
  await expect(choice).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(choice).toHaveCount(0)

  // The king can be picked up again: its five squares are dotted.
  await clickSquare(page, 'e1')
  await expect(page.locator('.cg-wrap square.move-dest:visible')).toHaveCount(5)
})

test('a square keeps its marks under the ones a selection adds', async ({ page }) => {
  await openFreeAnalysis(page)
  const field = page.getByRole('textbox', { name: 'Jouer au clavier' })
  /** A square's computed style, found by the marks it carries. */
  const styleOf = (marks: string, property: 'backgroundColor' | 'boxShadow') =>
    page
      .locator(`.cg-wrap square${marks}:visible`)
      .evaluate((square, property) => getComputedStyle(square)[property], property)

  // 1.e4 d5: d5 is the last move's, and the e4 pawn picked up can take there.
  // The ring round the pawn to take must leave the last move's tint under it.
  await field.fill('e4')
  await field.press('Enter')
  await field.fill('d5')
  await field.press('Enter')
  await clickSquare(page, 'e4')
  expect(await styleOf('.last-move.move-dest', 'backgroundColor')).not.toBe('rgba(0, 0, 0, 0)')

  // A king in check picked up shows the check's rule and the ring inside it.
  await page.getByLabel('Position de départ (FEN)').fill('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1')
  await page.getByRole('button', { name: 'Charger' }).click()
  await clickSquare(page, 'e1')
  const rings = await styleOf('.check.selected', 'boxShadow')
  expect(rings).toContain(rgbOf(newsprint.rubric))
  expect(rings).toContain(rgbOf(newsprint.ink.DEFAULT))
})

test('the board reads to a screen reader: the position, then each move', async ({ page }) => {
  // chessground draws one picture; the words are what assistive technology has.
  await openFreeAnalysis(page)
  const board = page.getByRole('img', { name: 'Échiquier' })
  await expect(board).toHaveAccessibleDescription(
    /^Blancs : Roi e1 ; Dame d1 .* Trait aux blancs\.$/,
  )

  const field = page.getByRole('textbox', { name: 'Jouer au clavier' })
  await field.fill('Cf3')
  await field.press('Enter')
  await expect(page.getByText('Les blancs jouent Cavalier de g1 en f3.')).toBeAttached()
  await expect(board).toHaveAccessibleDescription(/Cavaliers b1 et f3 .* Trait aux noirs\.$/)
})

test('a move typed into the field under the board is played on it', async ({ page }) => {
  // chessground answers the pointer alone; the field is the keyboard's way in.
  await openFreeAnalysis(page)
  const field = page.getByRole('textbox', { name: 'Jouer au clavier' })

  await field.fill('e4')
  await field.press('Enter')
  await field.fill('Cf6')
  await field.press('Enter')

  // Both moves in the list, and on the board the rubric on the last one's
  // squares; the field is empty and still has the focus for the next.
  await expect(page.getByTestId('move-history')).toContainText(/1\.\s*e4.*f6/)
  // Shown ones only: chessground hides the marks it is done with, to reuse.
  await expect(page.locator('.cg-wrap square.last-move:visible')).toHaveCount(2)
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()

  // A move the position does not allow is said, not played.
  await field.fill('Dh4')
  await field.press('Enter')
  await expect(page.getByText(/Dh4.+n’est pas un coup possible ici/)).toBeVisible()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
})

test('the squares turn plain on the button under the board, and stay so', async ({ page }) => {
  /** The squares the board draws, as the data URI its frame is handed. */
  const squares = () =>
    page
      .locator('.cg-wrap')
      .evaluate((wrap) =>
        decodeURIComponent(
          getComputedStyle(wrap.parentElement!).getPropertyValue('--board-squares'),
        ),
      )

  await page.goto('/coach')
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
  // The control: hatched to begin with, so the change below is the button's.
  expect(await squares()).toContain('pattern id="hatch"')

  const toggle = page.getByRole('button', { name: 'Cases unies' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  expect(await squares()).not.toContain('pattern')

  // Kept on the device: still plain after a reload.
  await page.reload()
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
  expect(await squares()).not.toContain('pattern')

  // The landing's diagram is the printed figure, hatched whatever the choice.
  await page.goto('/')
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible({ timeout: 30_000 })
  expect(await squares()).toContain('pattern id="hatch"')
})

test('the Piece Hunt sends its champion where it is clicked, or typed', async ({ page }) => {
  await page.goto('/hunt')
  await expect(page.getByRole('heading', { level: 1, name: 'Chasse aux Pièces' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Choisissez votre championne/i })).toBeVisible()
  await page.getByRole('button', { name: /^Dame/ }).click()

  const board = page.locator('.cg-wrap')
  /**
   * The first square carrying a mark, by name and by the middle of its place
   * on the board turned to White. Read in one go in the page, and among the
   * squares shown only: chessground hides a mark it no longer needs rather
   * than removing it, to reuse the element at the next move.
   */
  const marked = (selector: string) =>
    board.evaluate((wrap, selector) => {
      const square = [...wrap.querySelectorAll(selector)]
        .map((element) => element.getBoundingClientRect())
        .find((rect) => rect.width > 0)
      if (!square) return null
      const frame = wrap.getBoundingClientRect()
      const file = Math.round((square.x - frame.x) / (frame.width / 8))
      const rank = 8 - Math.round((square.y - frame.y) / (frame.height / 8))
      return {
        name: `${'abcdefgh'[file]}${rank}`,
        x: square.x + square.width / 2,
        y: square.y + square.height / 2,
      }
    }, selector)
  const championSquare = async () => (await marked('square.hunt-champion'))?.name
  await expect.poll(championSquare).toBe('d4')

  // The whole board in the window: at 720 px its bottom rank sits below the
  // fold, and a click there would land on nothing. chessground measures the
  // board again on the scroll event, which the browser sends at the next
  // frame; a click before it is read against where the board used to be.
  await board.scrollIntoViewIfNeeded()
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )

  // A click on a dotted square sends the champion there, at one click.
  const dotted = (await marked('square.hunt-reach'))!
  await page.mouse.click(dotted.x, dotted.y)
  await expect.poll(championSquare).toBe(dotted.name)

  // And so does a square typed into the field under the board: one next to
  // the queen, which she always reaches, empty or held by an enemy to take.
  const [file, rank] = [dotted.name[0]!, Number(dotted.name[1])]
  const typed = `${file}${rank < 8 ? rank + 1 : rank - 1}`
  const field = page.getByRole('textbox', { name: 'Jouer au clavier' })
  await field.fill(typed)
  await field.press('Enter')
  await expect.poll(championSquare).toBe(typed)
})

test('the puzzle page switches to free practice and serves a board', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))

  await page.goto('/puzzle')
  // The daily series is the default view; its board renders in a browser.
  await expect(page.getByRole('heading', { level: 1, name: 'Puzzles' })).toBeVisible()
  await expect(page.locator('.cg-wrap piece').first()).toBeVisible()

  // A tab, not a button. The two views are a tablist now: each control owns a
  // panel, which a pair of pressed buttons never expressed.
  await page.getByRole('tab', { name: 'Entraînement libre' }).click()
  await expect(page.getByText(/Entraînement libre —/)).toBeVisible()

  // The difficulty picker actually drives the session: the checked state moves.
  // aria-checked rather than aria-pressed, for the same reason as the battle
  // settings — a choice among several is a radiogroup.
  const debutant = page.getByRole('radio', { name: 'Débutant' })
  await debutant.click()
  await expect(debutant).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: 'Intermédiaire' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  expect(errors).toEqual([])
})

type ShiftScope = {
  layoutShift: number
  shifts: PerformanceObserver
  addShifts: (entries: PerformanceEntryList) => void
}

/**
 * Loads `path` on a slow connection and returns the layout shift it causes.
 *
 * The route's chunk is held until the spinner has been seen, so the slow path
 * runs on every run, and the held requests are counted, so a renamed chunk
 * cannot skip it unnoticed. Shifts are summed until `ready`, and a second
 * after it, so whatever the page does once it is up falls inside the window.
 * Before returning, a shift caused on purpose has to register: the control
 * that tells a zero from an observer that saw nothing.
 */
async function shiftWhileArriving(
  page: Page,
  path: string,
  chunk: RegExp,
  ready: () => Promise<void>,
): Promise<number> {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  let heldRequests = 0
  await page.route(chunk, async (route) => {
    heldRequests += 1
    await held
    await route.continue()
  })
  await page.addInitScript(() => {
    // Every entry counts, hadRecentInput included: nothing here gives input,
    // and Chromium under automation was measured flagging shifts as following
    // input when none had come.
    const scope = window as unknown as ShiftScope
    scope.layoutShift = 0
    scope.addShifts = (entries) => {
      for (const entry of entries)
        scope.layoutShift += (entry as PerformanceEntry & { value: number }).value
    }
    scope.shifts = new PerformanceObserver((list) => scope.addShifts(list.getEntries()))
    scope.shifts.observe({ type: 'layout-shift', buffered: true })
  })

  await page.goto(path, { waitUntil: 'commit' })
  await expect(page.getByRole('status', { name: 'Chargement de la page' })).toBeVisible()
  await expect(page.locator('footer')).toHaveCSS('visibility', 'hidden')
  expect(heldRequests).toBeGreaterThan(0)
  release()

  await ready()
  await expect(page.locator('footer')).toHaveCSS('visibility', 'visible')
  await page.waitForTimeout(1000)

  // A shift is reported after the frame that made it, and the observer hands
  // its entries over later still. So each reading lets a frame paint, then
  // takes what the observer has queued but not yet delivered.
  const readShift = () =>
    page.evaluate(async () => {
      const scope = window as unknown as ShiftScope
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      scope.addShifts(scope.shifts.takeRecords())
      return scope.layoutShift
    })
  const shift = await readShift()

  await page.evaluate(() => {
    const block = document.createElement('div')
    block.style.height = '200px'
    document.querySelector('main')?.prepend(block)
  })
  await expect.poll(readShift).toBeGreaterThan(shift + 0.01)
  return shift
}

test.describe('on a phone, while a slow page arrives', () => {
  // The shift was measured by Lighthouse's phone run, so a phone it is: a
  // Pixel 7's screen, less its browser type, which a group may not set.
  const phone = devices['Pixel 7']
  test.use({
    viewport: phone.viewport,
    userAgent: phone.userAgent,
    deviceScaleFactor: phone.deviceScaleFactor,
    isMobile: phone.isMobile,
    hasTouch: phone.hasTouch,
  })

  test('nothing moves on a long page, nor when its engine comes up', async ({ page }) => {
    // /coach is taller than the screen. Under the spinner the footer used to sit
    // in view and be pushed off it by the page — 0.17 — and the coach's header
    // changed height when the engine came up.
    const shift = await shiftWhileArriving(page, '/coach', /\/assets\/CoachPage-[\w-]+\.js$/, () =>
      expect(page.getByText('Coach prêt')).toBeVisible({ timeout: 30_000 }),
    )
    expect(shift).toBeLessThan(0.001)
  })

  test('nothing moves on a short page', async ({ page }) => {
    // /login fits on the screen. A spinner made a screen tall, the first fix
    // tried, kept the footer out of view on a long page and then let it rise
    // into view here: 0.08.
    const shift = await shiftWhileArriving(page, '/login', /\/assets\/LoginPage-[\w-]+\.js$/, () =>
      expect(page.getByRole('heading', { level: 1 })).toBeVisible(),
    )
    expect(shift).toBeLessThan(0.001)
  })
})

test('the evaluation gauge stands centred over its figures', async ({ page }) => {
  // A fixed-width bar told to stretch across its column falls back to the
  // column's start: the bar hugged the left edge of the gauge, under centred
  // figures, and its middle tick stuck out past the column. jsdom has no
  // layout, so only here can it be measured.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/coach')
  const gauge = page.getByRole('img', { name: /^Évaluation/ })
  await expect(gauge).toBeVisible()

  const { column, bar, figures } = await gauge.evaluate((element) => {
    const centre = (target: Element) => {
      const box = target.getBoundingClientRect()
      return (box.left + box.right) / 2
    }
    return {
      column: centre(element),
      bar: centre(element.querySelector('div')!),
      figures: centre(element.querySelector('span')!),
    }
  })
  // The control: the figures are centred, so the column is measured right.
  expect(Math.abs(figures - column)).toBeLessThan(0.5)
  expect(Math.abs(bar - column)).toBeLessThan(0.5)
})

test('a link in an alert stays readable under the pointer', async ({ page }) => {
  // An inline link turns to the rubric under the pointer, the ground of an
  // alert: on the expired-link screen, the link to ask for a new one vanished
  // when pointed at. Hover is a browser's to compute, so it is checked here, on
  // an alert set with the classes Alert and the inline links use. The screens
  // that show one need an account server, which a build without its keys —
  // this job's — does not have, so the alert is laid on a page that is always
  // there.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/mentions-legales')
  const rubric = rgbOf(newsprint.rubric)

  // The colour eases over 150 ms, and a reading taken mid-way passes whatever
  // it eases to: wait for the transition to run out, then read it once.
  const colourUnderPointer = async (link: Locator) => {
    await link.hover()
    await link.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    )
    return link.evaluate((element) => getComputedStyle(element).color)
  }

  // The control: an inline link on the page does turn to the rubric under the
  // pointer, so hover applies in this browser and a pass below means something.
  expect(
    await colourUnderPointer(page.getByRole('link', { name: 'contact@chesstrainer.fr' })),
  ).toBe(rubric)

  await page.evaluate(
    ([alertClasses, linkClasses]) => {
      const alert = document.createElement('p')
      alert.setAttribute('role', 'alert')
      alert.className = alertClasses!
      const link = document.createElement('a')
      link.href = '/mot-de-passe-oublie'
      link.className = linkClasses!
      link.textContent = 'demandez-en un nouveau'
      alert.append('Ce lien n’est plus valide : ', link, '.')
      document.querySelector('main')!.prepend(alert)
    },
    [RUBRIC_ALERT, INLINE_LINK],
  )
  const alert = page.getByRole('alert')
  expect(await alert.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(rubric)
  expect(await colourUnderPointer(alert.getByRole('link'))).not.toBe(rubric)
})

test('the footer sits at the bottom of a short page, not under its content', async ({ page }) => {
  // jsdom has no layout, so the unit suite can assert the footer exists but not
  // where it lands. The Piece Hunt's chooser is short enough that the page does
  // not scroll — which is exactly where a footer that merely follows the content
  // floats up to the middle, the bug this checks for.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/hunt')
  await expect(page.getByRole('heading', { level: 1, name: 'Chasse aux Pièces' })).toBeVisible()

  const gap = await page.evaluate(() => {
    const footer = document.querySelector('footer')!.getBoundingClientRect()
    return {
      fromBottom: window.innerHeight - footer.bottom,
      scrolls: document.documentElement.scrollHeight > window.innerHeight + 2,
    }
  })

  // The control: if the page scrolled, a footer at the end of the content would
  // pass this for the wrong reason, so the premise is asserted too.
  expect(gap.scrolls).toBe(false)
  // Only the layout's own bottom padding separates it from the viewport edge.
  expect(gap.fromBottom).toBeLessThanOrEqual(48)
  expect(gap.fromBottom).toBeGreaterThanOrEqual(0)
})
