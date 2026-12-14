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
}))

vi.mock('@/engine/stockfishEngine', () => ({
  StockfishEngine: class {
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
})
