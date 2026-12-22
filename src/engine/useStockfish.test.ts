import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStockfish } from '@/engine/useStockfish'

/**
 * The page's side of a failed boot. The engine used to swallow it, so the
 * coach and the battle sat on "Chargement de l'IA…" for good: no message, and
 * nothing that would ever try again.
 */
const engines = vi.hoisted(() => ({
  /** What each init() call does, in order; the last answer repeats. */
  answers: [] as ('ready' | 'fail')[],
  calls: 0,
  /** When set, analyze() waits here for the test to answer it, in order. */
  held: null as (() => void)[] | null,
}))

vi.mock('@/engine/stockfishEngine', () => ({
  StockfishEngine: class {
    analyze() {
      const held = engines.held
      if (!held) return Promise.resolve({ bestMove: 'e2e4' })
      return new Promise((resolve) => held.push(() => resolve({ bestMove: 'e2e4' })))
    }
    init() {
      const answer = engines.answers[Math.min(engines.calls, engines.answers.length - 1)]
      engines.calls += 1
      return answer === 'ready' ? Promise.resolve() : Promise.reject(new Error('no engine'))
    }
    dispose() {}
  },
}))

beforeEach(() => {
  engines.answers = []
  engines.calls = 0
  engines.held = null
  // jsdom has no Worker, and the hook stays idle without one.
  vi.stubGlobal('Worker', class {})
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useStockfish', () => {
  it('reports a boot that failed instead of loading for good', async () => {
    engines.answers = ['fail']
    const { result } = renderHook(() => useStockfish())

    await waitFor(() => expect(result.current.hasFailed).toBe(true))
    expect(result.current.isReady).toBe(false)
  })

  it('loads again on retry, and is ready once that works', async () => {
    engines.answers = ['fail', 'ready']
    const { result } = renderHook(() => useStockfish())
    await waitFor(() => expect(result.current.hasFailed).toBe(true))

    act(() => result.current.retry())

    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(result.current.hasFailed).toBe(false)
    expect(engines.calls).toBe(2)
  })

  it('does not reload an engine that has not failed', async () => {
    engines.answers = ['ready']
    const { result } = renderHook(() => useStockfish())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    act(() => result.current.retry())

    expect(engines.calls).toBe(1)
  })

  it('reports a replacement worker that never answered, and offers the retry', async () => {
    // A stuck search has the worker recycled; the next analyze() boots its
    // replacement. When that one fails, the page used to keep showing a ready
    // engine with nothing to try again.
    engines.answers = ['ready', 'fail', 'ready']
    const { result } = renderHook(() => useStockfish())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    await act(async () => {
      expect(await result.current.analyze('fen')).toBeNull()
    })
    expect(result.current.hasFailed).toBe(true)
    expect(result.current.isReady).toBe(false)

    act(() => result.current.retry())
    await waitFor(() => expect(result.current.isReady).toBe(true))
  })

  it('stays analysing until the last of several searches has answered', async () => {
    // The coach starts a second search before the first answers. The flag used
    // to drop with the first, so the page said the engine was ready while a
    // search was still running.
    engines.answers = ['ready']
    engines.held = []
    const { result } = renderHook(() => useStockfish())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    let first: Promise<unknown> = Promise.resolve()
    let second: Promise<unknown> = Promise.resolve()
    act(() => {
      first = result.current.analyze('a')
      second = result.current.analyze('b')
    })
    await waitFor(() => expect(engines.held).toHaveLength(2))
    expect(result.current.isAnalyzing).toBe(true)

    await act(async () => {
      engines.held?.[0]?.()
      await first
    })
    expect(result.current.isAnalyzing).toBe(true)

    await act(async () => {
      engines.held?.[1]?.()
      await second
    })
    expect(result.current.isAnalyzing).toBe(false)
  })

  it('ignores a search from a disposed engine when it answers late', async () => {
    // Counted against the new engine, its answer would end that engine's
    // running search in the page's eyes.
    engines.answers = ['ready']
    engines.held = []
    const { result, rerender } = renderHook(({ enabled }) => useStockfish({ enabled }), {
      initialProps: { enabled: true },
    })
    await waitFor(() => expect(result.current.isReady).toBe(true))

    let stale: Promise<unknown> = Promise.resolve()
    act(() => {
      stale = result.current.analyze('a')
    })
    await waitFor(() => expect(engines.held).toHaveLength(1))

    rerender({ enabled: false })
    expect(result.current.isAnalyzing).toBe(false)
    rerender({ enabled: true })
    await waitFor(() => expect(result.current.isReady).toBe(true))

    act(() => {
      void result.current.analyze('b')
    })
    await waitFor(() => expect(engines.held).toHaveLength(2))

    await act(async () => {
      engines.held?.[0]?.()
      await stale
    })
    expect(result.current.isAnalyzing).toBe(true)
  })
})
