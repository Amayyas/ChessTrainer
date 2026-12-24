import { useCallback, useEffect, useRef, useState } from 'react'
import type { EngineLevel } from '@/engine/levels'
import { StockfishEngine, type Analysis } from '@/engine/stockfishEngine'

export interface UseStockfishOptions {
  /** Only boot the engine when true, so the ~7 MB engine wasm loads on demand. */
  enabled?: boolean
  /** Search depth; 4–14 spans the battle ladder and the coach's fixed depth. */
  depth?: number
}

export interface UseStockfish {
  isReady: boolean
  /**
   * True when the engine could not be loaded: its download failed, or it never
   * answered, at first or after a stuck search had it replaced. Nothing tries again by itself, so a page says so and offers
   * {@link UseStockfish.retry} rather than showing "loading" for good.
   */
  hasFailed: boolean
  /** Loads the engine again after a failure. A no-op otherwise. */
  retry: () => void
  isAnalyzing: boolean
  analyze: (fen: string, depth?: number) => Promise<Analysis | null>
  /** Calibrates playing strength for the battle mode. */
  configureLevel: (level: EngineLevel) => Promise<void>
}

/**
 * React binding for {@link StockfishEngine}. Creates the worker lazily, reports
 * readiness and busy state, and disposes the worker on unmount.
 */
export function useStockfish({
  enabled = true,
  depth = 14,
}: UseStockfishOptions = {}): UseStockfish {
  const engineRef = useRef<StockfishEngine | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  /** Searches still running: the coach can start one before the last has answered. */
  const [searches, setSearches] = useState(0)
  /** Bumped on every mount of the engine, so a late answer from an old one is ignored. */
  const mounted = useRef(0)

  /** Starts loading `engine` and reports how it went, unless it has since been replaced. */
  const load = useCallback((engine: StockfishEngine) => {
    const mount = mounted.current
    setHasFailed(false)
    engine
      .init()
      .then(() => {
        if (mounted.current === mount && engineRef.current === engine) setIsReady(true)
      })
      .catch(() => {
        // Said, not swallowed: a page left on "loading" looks like one still
        // working, and nothing else will ever try again.
        if (mounted.current === mount && engineRef.current === engine) setHasFailed(true)
      })
  }, [])

  useEffect(() => {
    // No Worker in this environment (e.g. jsdom tests): stay gracefully idle.
    if (!enabled || typeof Worker === 'undefined') return

    const engine = new StockfishEngine()
    engineRef.current = engine
    mounted.current += 1
    load(engine)

    return () => {
      mounted.current += 1
      engine.dispose()
      engineRef.current = null
      setIsReady(false)
      setHasFailed(false)
      setSearches(0)
    }
  }, [enabled, load])

  const retry = useCallback(() => {
    const engine = engineRef.current
    if (engine && hasFailed) load(engine)
  }, [hasFailed, load])

  const analyze = useCallback(
    async (fen: string, overrideDepth?: number): Promise<Analysis | null> => {
      const engine = engineRef.current
      if (!engine) return null

      const mount = mounted.current
      setSearches((n) => n + 1)
      try {
        try {
          // Resolves at once while the worker lives. After a timeout recycled
          // it, this boots the replacement, and a replacement that never
          // answers means the engine is down, not that this search failed.
          await engine.init()
        } catch {
          if (mounted.current === mount && engineRef.current === engine) {
            setIsReady(false)
            setHasFailed(true)
          }
          return null
        }
        return await engine.analyze(fen, overrideDepth ?? depth)
      } catch {
        return null
      } finally {
        // A search from a disposed engine was already cleared by the cleanup.
        if (mounted.current === mount) setSearches((n) => n - 1)
      }
    },
    [depth],
  )

  const configureLevel = useCallback(async (level: EngineLevel) => {
    await engineRef.current?.configureLevel(level)
  }, [])

  return { isReady, hasFailed, retry, isAnalyzing: searches > 0, analyze, configureLevel }
}
