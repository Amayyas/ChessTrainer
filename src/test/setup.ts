import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

// jsdom lacks ResizeObserver, which chessground uses to redraw a board resized.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub)

// usePrefersReducedMotion and the bottom bar read matchMedia. Stubbed even
// though jsdom 31 implements it: its window is 1024px wide, exactly the lg
// breakpoint, so every test would render a desktop and the bottom bar would
// close its menu as it opened. Here no query matches; a test that needs one
// answers it with its own spy.
vi.stubGlobal(
  'matchMedia',
  (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList,
)
