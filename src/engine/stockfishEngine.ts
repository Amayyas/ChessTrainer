import type { EngineLevel } from '@/engine/levels'
import { parseBestMove, parseInfo } from '@/engine/uci'
import type { Candidate } from '@/engine/weakening'

export interface Analysis {
  /** Best move in UCI notation (e.g. 'e2e4'), or null when there is none. */
  bestMove: string | null
  /** Centipawns from the side-to-move's perspective, or null on a forced mate. */
  scoreCp: number | null
  /** Mate distance (signed) from the side-to-move's perspective, or null. */
  scoreMate: number | null
  /** Depth actually reached. */
  depth: number
  /** Principal variation, UCI moves. */
  pv: string[]
  /**
   * Every `MultiPV` line's first move and score, best first. One entry unless
   * the level asked for more (see engine/weakening.ts).
   */
  candidates: Candidate[]
}

/** Same-origin path to the worker script; the CSP's worker-src is checked against it. */
export const DEFAULT_SCRIPT_URL = '/stockfish/stockfish.js'

/**
 * Downloads the engine's wasm into the HTTP cache, so the worker's own request
 * for it is answered from there.
 *
 * The file is ~5.5 MB on the wire. Left to the worker, its download counted
 * against the boot deadline: on a connection slower than ~4.4 Mbit/s the
 * deadline fired mid-download, the worker was terminated, the partial response
 * was never cached, and every later attempt started from zero against the same
 * deadline. Fetched here first, the download has no deadline of its own — a
 * slow network is not a wedged worker — and the worker's request comes from
 * the cache: measured in Chrome on production, a dedicated worker's fetch of a
 * URL the page had just downloaded reported a transferSize of 0, against
 * 5.5 MB for one the page had not.
 */
export async function downloadEngine(url: string): Promise<void> {
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`Stockfish could not be downloaded: HTTP ${response.status}`)
  // Read to the end: a response is cached once its body has arrived.
  await response.arrayBuffer()
}

/** The wasm beside a worker script, as the script itself locates it. */
function wasmUrlFor(scriptUrl: string): string {
  return scriptUrl.replace(/\.js$/i, '.wasm')
}

/**
 * How long a single search may run before the worker is presumed wedged.
 * Single-threaded Stockfish 18 (lite net) finishes the depths this app asks for
 * (the coach's 14, the battle's depth caps) in seconds, so this sits well clear
 * of a legitimate search while still bounding a stalled one.
 */
const DEFAULT_ANALYSIS_TIMEOUT_MS = 20_000
/**
 * How long the engine has to report readiness after it is booted. The download
 * is not part of it (see downloadEngine): what this times is the worker
 * compiling a cached wasm and answering the handshake.
 */
const DEFAULT_INIT_TIMEOUT_MS = 10_000

/**
 * Rejects if `promise` has not settled within `ms`. On timeout `onExpiry` runs
 * first — the engine uses it to discard the wedged worker — then the returned
 * promise rejects. A promise that settles in time clears the timer, so a late
 * expiry can never fire against a healthy engine.
 */
function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  onExpiry: () => void,
  message: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onExpiry()
      reject(new Error(message))
    }, ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}

/**
 * Thin wrapper around the Stockfish Web Worker. Communicates
 * over UCI, runs one search at a time (analyses are serialised so their output
 * never interleaves), and keeps the worker alive for reuse.
 *
 * Both boot and search are time-bounded: a worker that starts but never reports
 * readiness, or a search that never returns a `bestmove`, would otherwise leave
 * the queue pending for good — which the coach cannot tell apart from an
 * analysis still running. On a timeout the worker is discarded and the call
 * rejects, and the next call boots a fresh one.
 */
export class StockfishEngine {
  private worker: Worker | null = null
  private listeners = new Set<(line: string) => void>()
  private readyPromise: Promise<void> | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private readonly initTimeoutMs: number
  private readonly analysisTimeoutMs: number
  /**
   * The difficulty last asked for, re-sent to every worker this engine boots.
   * A worker recycled on a timeout starts at full strength; without this the
   * battle would silently switch to an unlimited opponent after one hiccup,
   * since nothing upstream re-runs configureLevel. `applied` tracks whether the
   * *current* worker has had it, so a level that has not changed is sent once.
   */
  private level: EngineLevel | null = null
  private levelApplied = false
  /**
   * Bumped every time the worker is discarded. A timeout started against one
   * worker must not tear down its replacement: when dispose() or an earlier
   * timeout has already recycled, the stale timer's expiry finds a newer
   * generation and does nothing but reject its own promise.
   */
  private generation = 0
  private readonly download: (url: string) => Promise<void>
  /**
   * The download, once it has succeeded. Kept across recycled workers, since
   * the file is in the cache by then; dropped when it fails, so the next
   * attempt fetches again.
   */
  private downloaded: Promise<void> | null = null

  constructor(
    private readonly scriptUrl: string = DEFAULT_SCRIPT_URL,
    options: {
      initTimeoutMs?: number
      analysisTimeoutMs?: number
      download?: (url: string) => Promise<void>
    } = {},
  ) {
    this.initTimeoutMs = options.initTimeoutMs ?? DEFAULT_INIT_TIMEOUT_MS
    this.analysisTimeoutMs = options.analysisTimeoutMs ?? DEFAULT_ANALYSIS_TIMEOUT_MS
    this.download = options.download ?? downloadEngine
  }

  /** Discards the worker and any pending readiness, so the next call boots afresh. */
  private recycleWorker(): void {
    this.generation += 1
    if (this.worker) {
      this.worker.terminate()
      this.worker = null
    }
    this.listeners.clear()
    this.readyPromise = null
    // The replacement worker is a blank Stockfish: its calibration is owed again.
    this.levelApplied = false
  }

  /** Recycles only if nothing has replaced the worker this timeout was watching. */
  private recycleIfCurrent(generation: number): void {
    if (this.generation === generation) this.recycleWorker()
  }

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(this.scriptUrl)
      this.worker.onmessage = (event: MessageEvent) => {
        const line = typeof event.data === 'string' ? event.data : String(event.data)
        for (const listener of this.listeners) listener(line)
      }
    }
    return this.worker
  }

  private send(command: string): void {
    this.ensureWorker().postMessage(command)
  }

  /**
   * Calibrates playing strength to a difficulty level, and remembers it so a
   * recycled worker is calibrated the same way rather than left unlimited.
   *
   * A rated level hands its `uciElo` to Stockfish 18's own model. `Skill Level`
   * is not sent: under `UCI_LimitStrength` Stockfish derives its internal skill
   * from `UCI_Elo` alone and ignores the option (see engine/levels.ts). A level
   * below the engine's floor runs unlimited and asks for several lines instead,
   * one of which the battle draws (engine/weakening.ts). `MultiPV` is sent
   * either way, so a level change on the same worker never inherits the last
   * level's lines. Idempotent: re-running it on a level change resets it.
   */
  async configureLevel(level: EngineLevel): Promise<void> {
    this.level = level
    this.levelApplied = false
    await this.init()
    this.applyLevel()
  }

  /** Sends the remembered calibration, once per worker. A no-op with no level. */
  private applyLevel(): void {
    if (!this.level || this.levelApplied) return
    this.levelApplied = true
    const { uciElo, weakening } = this.level
    if (uciElo !== null) {
      this.send('setoption name UCI_LimitStrength value true')
      this.send(`setoption name UCI_Elo value ${uciElo}`)
    } else {
      this.send('setoption name UCI_LimitStrength value false')
    }
    this.send(`setoption name MultiPV value ${weakening?.candidates ?? 1}`)
  }

  /** The engine file, downloaded once per engine and again after a failure. */
  private ensureDownloaded(): Promise<void> {
    if (!this.downloaded) {
      const attempt = this.download(wasmUrlFor(this.scriptUrl))
      this.downloaded = attempt
      attempt.catch(() => {
        if (this.downloaded === attempt) this.downloaded = null
      })
    }
    return this.downloaded
  }

  /**
   * Downloads the engine, boots it, and resolves once it reports readiness
   * (uciok + readyok). Rejects when the download fails or the handshake runs
   * past its deadline; either way the next call starts afresh, which is how a
   * page offers to try again.
   */
  init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise
    const generation = this.generation
    const booting = this.ensureDownloaded().then(() => {
      // Disposed or recycled while the file was on its way: booting a worker
      // now would leave one running that nothing owns.
      if (this.generation !== generation) throw new Error('Stockfish was shut down while loading')
      return this.boot(generation)
    })
    this.readyPromise = booting
    booting.catch(() => {
      if (this.readyPromise === booting) this.readyPromise = null
    })
    return booting
  }

  /** Starts the worker and times its handshake. */
  private boot(generation: number): Promise<void> {
    this.ensureWorker()

    const ready = new Promise<void>((resolve) => {
      const onLine = (line: string) => {
        if (line.startsWith('uciok')) {
          this.send('isready')
        } else if (line.startsWith('readyok')) {
          this.listeners.delete(onLine)
          // Re-arm strength on a freshly booted worker before anyone searches.
          this.applyLevel()
          resolve()
        }
      }
      this.listeners.add(onLine)
      this.send('uci')
    })

    // A worker that boots but never reports readiness would hang every
    // analyze() at `await this.init()`. Discard it on timeout so a retry — the
    // coach makes several — gets a fresh one instead of the same dead worker.
    return withTimeout(
      ready,
      this.initTimeoutMs,
      () => this.recycleIfCurrent(generation),
      `Stockfish did not report readiness within ${this.initTimeoutMs}ms`,
    )
  }

  /**
   * Analyses a position to the given depth and resolves with the final evaluation
   * once Stockfish reports its best move. Calls are serialised.
   */
  analyze(fen: string, depth: number): Promise<Analysis> {
    const run = async (): Promise<Analysis> => {
      await this.init()
      const search = new Promise<Analysis>((resolve) => {
        let scoreCp: number | null = null
        let scoreMate: number | null = null
        let pv: string[] = []
        let reachedDepth = 0
        // By MultiPV index: each completed iteration reports every line, so at
        // `bestmove` all of them come from the deepest one.
        const candidates = new Map<number, Candidate>()

        const onLine = (line: string) => {
          const info = parseInfo(line)
          if (info) {
            const move = info.pv[0]
            if (move) {
              candidates.set(info.multipv, {
                move,
                scoreCp: info.scoreCp,
                scoreMate: info.scoreMate,
              })
            }
            // The other lines are alternatives; the evaluation is the best one's.
            if (info.multipv !== 1) return
            reachedDepth = info.depth
            if (info.scoreCp !== null) {
              scoreCp = info.scoreCp
              scoreMate = null
            }
            if (info.scoreMate !== null) {
              scoreMate = info.scoreMate
              scoreCp = null
            }
            if (info.pv.length > 0) pv = info.pv
            return
          }

          const best = parseBestMove(line)
          if (best !== null) {
            this.listeners.delete(onLine)
            resolve({
              bestMove: best === '(none)' ? null : best,
              scoreCp,
              scoreMate,
              depth: reachedDepth,
              pv,
              candidates: [...candidates.entries()]
                .sort(([a], [b]) => a - b)
                .map(([, candidate]) => candidate),
            })
          }
        }

        this.listeners.add(onLine)
        this.send(`position fen ${fen}`)
        this.send(`go depth ${depth}`)
      })

      // A search that never reports `bestmove` — a crashed worker, a wedged
      // engine — would leave this promise, and the whole queue behind it,
      // pending for good, which the coach cannot tell from an analysis still
      // running. On timeout the worker is discarded and the rejection reaches
      // useStockfish as a null result, which the coach already treats as a
      // refusal and retries.
      const generation = this.generation
      return withTimeout(
        search,
        this.analysisTimeoutMs,
        () => this.recycleIfCurrent(generation),
        `Stockfish analysis timed out after ${this.analysisTimeoutMs}ms`,
      )
    }

    // Chain onto the queue so only one search is ever in flight.
    const result = this.queue.then(run, run)
    this.queue = result.catch(() => undefined)
    return result
  }

  /** Frees the worker. A later analyze() will transparently boot a new one. */
  dispose(): void {
    // A clean shutdown, unlike recycleWorker's: say goodbye to a live worker
    // and clear the queue too, since nothing is expected to run after this.
    if (this.worker) this.send('quit')
    this.recycleWorker()
    this.queue = Promise.resolve()
    this.level = null
  }
}
