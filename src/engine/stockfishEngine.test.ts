import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StockfishEngine } from '@/engine/stockfishEngine'
import { ENGINE_LEVELS, getLevel, type EngineLevel } from '@/engine/levels'

/**
 * The engine's failure modes, not its happy path (uci.ts covers the parsing).
 *
 * A worker that boots but never answers, or a search that never returns a
 * `bestmove`, used to leave the promise — and every analyse queued behind it —
 * pending for good. Nothing surfaced it: a stalled coach looks exactly like a
 * coach still working. These assert the timeouts that bound both, and that the
 * engine comes back on the next call rather than staying dead.
 */

/** What the fake worker does with the commands it is sent. */
type Behaviour = 'ready' | 'silent' | 'no-bestmove' | 'multipv'
let behaviour: Behaviour = 'ready'
let workers: FakeWorker[] = []

/**
 * Stands in for the Stockfish Web Worker. jsdom has no Worker at all, so the
 * engine would otherwise be untestable here.
 */
class FakeWorker {
  onmessage: ((event: { data: string }) => void) | null = null
  readonly posted: string[] = []
  terminated = false

  constructor(readonly url: string) {
    workers.push(this)
  }

  postMessage(command: string): void {
    this.posted.push(command)
    if (behaviour === 'silent') return
    if (command === 'uci') this.reply('uciok')
    else if (command === 'isready') this.reply('readyok')
    else if (command.startsWith('go')) {
      if (behaviour === 'no-bestmove') return
      if (behaviour === 'multipv') {
        // Two iterations of three lines each, as MultiPV 3 reports them.
        this.reply('info depth 5 multipv 1 score cp 20 pv d2d4')
        this.reply('info depth 5 multipv 2 score cp 10 pv e2e4')
        this.reply('info depth 5 multipv 3 score cp 0 pv g1f3')
        this.reply('info depth 6 multipv 1 score cp 40 pv e2e4 e7e5')
        this.reply('info depth 6 multipv 2 score cp 25 pv d2d4')
        this.reply('info depth 6 multipv 3 score mate -2 pv f2f3')
        this.reply('bestmove e2e4')
        return
      }
      this.reply('info depth 12 score cp 30 pv e2e4 e7e5')
      this.reply('bestmove e2e4')
    }
  }

  terminate(): void {
    this.terminated = true
  }

  /** Engine output arrives asynchronously, as it would from a real worker. */
  private reply(line: string): void {
    queueMicrotask(() => this.onmessage?.({ data: line }))
  }
}

/** The options a level should set on a fresh worker. */
function calibrationFor(level: EngineLevel): string[] {
  return level.uciElo !== null
    ? [
        'setoption name UCI_LimitStrength value true',
        `setoption name UCI_Elo value ${level.uciElo}`,
        'setoption name MultiPV value 1',
      ]
    : [
        'setoption name UCI_LimitStrength value false',
        `setoption name MultiPV value ${level.weakening!.candidates}`,
      ]
}

const RATED = ENGINE_LEVELS.find((level) => level.uciElo !== null)!
const WEAKENED = ENGINE_LEVELS.find((level) => level.weakening !== null)!

/** The engine file's download, as the page makes it before booting a worker. */
const download = vi.fn<(url: string) => Promise<Response>>()

beforeEach(() => {
  behaviour = 'ready'
  workers = []
  vi.stubGlobal('Worker', FakeWorker)
  download.mockReset().mockImplementation(async () => new Response(new Uint8Array(4)))
  vi.stubGlobal('fetch', download)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('StockfishEngine', () => {
  it('resolves with the evaluation when the worker answers', async () => {
    const engine = new StockfishEngine('/x/stockfish.js')
    const analysis = await engine.analyze('fen', 12)
    expect(analysis).toMatchObject({ bestMove: 'e2e4', scoreCp: 30, depth: 12 })
  })

  it('calibrates a rated level with UCI_LimitStrength and its UCI_Elo, on one line', async () => {
    // Stockfish 18 plays at full strength until UCI_LimitStrength is on, and
    // rejects a UCI_Elo it never got a limit flag for. It must send the flag
    // and the level's own number — and must not send `Skill Level`, which
    // Stockfish ignores while UCI_LimitStrength is on (engine/levels.ts).
    const engine = new StockfishEngine('/x/stockfish.js')
    await engine.configureLevel(RATED)

    const options = workers[0]?.posted.filter((c) => c.startsWith('setoption')) ?? []
    expect(options).toEqual([
      'setoption name UCI_LimitStrength value true',
      `setoption name UCI_Elo value ${RATED.uciElo}`,
      'setoption name MultiPV value 1',
    ])
  })

  it('runs a level below the floor unlimited, asking for its candidate lines', async () => {
    const engine = new StockfishEngine('/x/stockfish.js')
    await engine.configureLevel(WEAKENED)

    const options = workers[0]?.posted.filter((c) => c.startsWith('setoption')) ?? []
    expect(options).toEqual([
      'setoption name UCI_LimitStrength value false',
      `setoption name MultiPV value ${WEAKENED.weakening!.candidates}`,
    ])
  })

  it('drops the extra lines when a rated level follows a weakened one', async () => {
    // Same worker, new level: left at MultiPV N, a rated level would search N
    // lines for nothing, N times slower against the battle's deadline.
    const engine = new StockfishEngine('/x/stockfish.js')
    await engine.configureLevel(WEAKENED)
    await engine.configureLevel(RATED)

    const options = workers[0]?.posted.filter((c) => c.startsWith('setoption')) ?? []
    expect(options.at(-1)).toBe('setoption name MultiPV value 1')
  })

  it('reports every line of the deepest iteration, and scores the first', async () => {
    behaviour = 'multipv'
    const engine = new StockfishEngine('/x/stockfish.js')
    const analysis = await engine.analyze('fen', 6)

    expect(analysis.candidates).toEqual([
      { move: 'e2e4', scoreCp: 40, scoreMate: null },
      { move: 'd2d4', scoreCp: 25, scoreMate: null },
      { move: 'f2f3', scoreCp: null, scoreMate: -2 },
    ])
    // The evaluation is line 1's — not the mate the third line reported last.
    expect(analysis).toMatchObject({ scoreCp: 40, scoreMate: null, pv: ['e2e4', 'e7e5'] })
  })

  it('re-sends the calibration to a worker booted to replace a wedged one', async () => {
    // A recycled worker is a blank Stockfish. Nothing upstream re-runs
    // configureLevel, so without this the battle plays the rest of the game
    // against a full-strength engine after a single timeout.
    behaviour = 'no-bestmove'
    const engine = new StockfishEngine('/x/stockfish.js', { analysisTimeoutMs: 30 })
    const level = getLevel(3)
    await engine.configureLevel(level)
    await expect(engine.analyze('fen', 6)).rejects.toThrow(/timed out/)
    expect(workers[0]?.terminated).toBe(true)

    behaviour = 'ready'
    await engine.analyze('fen', 6)

    const replacement = workers[1]?.posted.filter((c) => c.startsWith('setoption')) ?? []
    expect(replacement).toEqual(calibrationFor(level))
  })

  it('rejects init() when the worker never reports readiness', async () => {
    behaviour = 'silent'
    const engine = new StockfishEngine('/x/stockfish.js', { initTimeoutMs: 30 })
    await expect(engine.init()).rejects.toThrow(/readiness within 30ms/)
  })

  it('rejects analyze() when the search never returns a best move', async () => {
    behaviour = 'no-bestmove'
    const engine = new StockfishEngine('/x/stockfish.js', { analysisTimeoutMs: 30 })
    await expect(engine.analyze('fen', 12)).rejects.toThrow(/timed out after 30ms/)
  })

  it('discards the wedged worker and boots a fresh one on the next call', async () => {
    behaviour = 'no-bestmove'
    const engine = new StockfishEngine('/x/stockfish.js', { analysisTimeoutMs: 30 })

    await expect(engine.analyze('fen', 12)).rejects.toThrow(/timed out/)
    expect(workers).toHaveLength(1)
    expect(workers[0]?.terminated).toBe(true)

    // The engine has recovered: the next analyse gets a new worker, not the
    // dead one, and completes.
    behaviour = 'ready'
    const analysis = await engine.analyze('fen', 12)
    expect(analysis.bestMove).toBe('e2e4')
    expect(workers).toHaveLength(2)
    expect(workers[1]?.terminated).toBe(false)
  })

  it('does not fire a timeout against a healthy, slow-started engine', async () => {
    // The timer must be cleared when the search resolves in time, or a late
    // expiry would tear down a worker that is doing nothing wrong.
    const engine = new StockfishEngine('/x/stockfish.js', { analysisTimeoutMs: 40 })
    await engine.analyze('fen', 12)
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(workers).toHaveLength(1)
    expect(workers[0]?.terminated).toBe(false)
  })

  it('a timeout left over from a disposed worker does not tear down its replacement', async () => {
    behaviour = 'no-bestmove'
    const engine = new StockfishEngine('/x/stockfish.js', {
      analysisTimeoutMs: 50,
      initTimeoutMs: 50,
    })

    const first = engine.analyze('fen', 12)
    const firstRejects = expect(first).rejects.toThrow(/timed out/)
    // Let the worker boot and the search start before pulling it out.
    await new Promise((resolve) => setTimeout(resolve, 10))

    engine.dispose()
    expect(workers[0]?.terminated).toBe(true)

    // A fresh analyse gets a new worker while the first timeout is still armed.
    behaviour = 'ready'
    const analysis = await engine.analyze('fen', 12)
    expect(analysis.bestMove).toBe('e2e4')
    expect(workers).toHaveLength(2)

    // Let the stale timeout fire: it must leave the replacement alone.
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(workers[1]?.terminated).toBe(false)

    await firstRejects
  })

  it('boots no worker for a search still queued when it was disposed', async () => {
    // Nobody owns the engine any more: a worker started then is never stopped.
    behaviour = 'no-bestmove'
    const engine = new StockfishEngine('/x/stockfish.js', { analysisTimeoutMs: 40 })
    const running = expect(engine.analyze('fen', 12)).rejects.toThrow(/timed out/)
    const queued = expect(engine.analyze('other', 12)).rejects.toThrow(/shut down/)
    await new Promise((resolve) => setTimeout(resolve, 10))

    engine.dispose()
    await running
    await queued
    expect(workers).toHaveLength(1)
  })
})

describe('StockfishEngine — downloading the engine', () => {
  /** A download held open until the test lets it finish. */
  function heldDownload() {
    let finish!: () => void
    download.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          finish = () => resolve(new Response(new Uint8Array(4)))
        }),
    )
    return () => finish()
  }

  it('fetches the wasm beside the worker script, before any worker starts', async () => {
    const finish = heldDownload()
    const engine = new StockfishEngine('/x/stockfish.js', { initTimeoutMs: 30 })
    const ready = engine.init()

    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(download).toHaveBeenCalledWith('/x/stockfish.wasm', { credentials: 'same-origin' })
    expect(workers).toHaveLength(0)

    finish()
    await ready
    expect(workers).toHaveLength(1)
  })

  it('does not count a slow download against the boot deadline', async () => {
    // The download outlasts initTimeoutMs several times over, as 5.5 MB does
    // on a slow connection against the real 10 s. Only the handshake is timed.
    const finish = heldDownload()
    const engine = new StockfishEngine('/x/stockfish.js', { initTimeoutMs: 30 })
    const ready = engine.init()

    await new Promise((resolve) => setTimeout(resolve, 100))
    finish()

    await expect(ready).resolves.toBeUndefined()
    expect(workers[0]?.terminated).toBe(false)
  })

  it('rejects at once when the download fails, and downloads again on the next call', async () => {
    download.mockResolvedValueOnce(new Response(null, { status: 503 }))
    const engine = new StockfishEngine('/x/stockfish.js')

    await expect(engine.init()).rejects.toThrow(/could not be downloaded: HTTP 503/)
    expect(workers).toHaveLength(0)

    await expect(engine.init()).resolves.toBeUndefined()
    expect(download).toHaveBeenCalledTimes(2)
    expect(workers).toHaveLength(1)
  })

  it('fetches the file again before the worker that replaces a timed-out one', async () => {
    behaviour = 'silent'
    const engine = new StockfishEngine('/x/stockfish.js', { initTimeoutMs: 30 })
    await expect(engine.init()).rejects.toThrow(/readiness within 30ms/)

    behaviour = 'ready'
    await expect(engine.init()).resolves.toBeUndefined()

    expect(workers).toHaveLength(2)
    // The cache serves the second fetch; the worker must not be the one to make it.
    expect(download).toHaveBeenCalledTimes(2)
  })

  it('starts no worker when it is disposed while the file is on its way', async () => {
    const finish = heldDownload()
    const engine = new StockfishEngine('/x/stockfish.js')
    const ready = engine.init()

    engine.dispose()
    finish()

    await expect(ready).rejects.toThrow(/shut down while loading/)
    expect(workers).toHaveLength(0)
  })
})
