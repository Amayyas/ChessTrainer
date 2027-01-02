import { act, render } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFreshPage } from '@/hooks/useFreshPage'
import { PATHS } from '@/routes'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgressionStore } from '@/store/useProgressionStore'

const HOUR = 60 * 60_000
const reload = vi.fn()
const fetched = vi.fn<(address: string) => Promise<Response>>()
const shell = (script: string) =>
  new Response(`<head><script type="module" crossorigin src="${script}"></script></head>`)

let navigate: NavigateFunction
function Page() {
  navigate = useNavigate()
  useFreshPage()
  return null
}
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Page />
    </MemoryRouter>,
  )

/** Leaves the tab for a while, then comes back to it. */
async function leaveFor(ms: number) {
  const visibility = vi.spyOn(document, 'visibilityState', 'get')
  for (const [state, wait] of [
    ['hidden', ms],
    ['visible', 0],
  ] as const) {
    visibility.mockReturnValue(state)
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.advanceTimersByTimeAsync(wait)
    })
  }
}

let script: HTMLScriptElement
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('location', { ...window.location, reload })
  vi.stubGlobal('fetch', fetched)
  reload.mockReset()
  fetched.mockReset().mockImplementation(() => Promise.resolve(shell('/assets/index-new.js')))
  script = document.createElement('script')
  script.type = 'module'
  script.setAttribute('src', '/assets/index-old.js')
  document.head.append(script)
  useProgressionStore.getState().reset()
  useAuthStore.setState({ session: null })
})

afterEach(() => {
  script.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  useProgressionStore.getState().reset()
  useAuthStore.setState({ session: null })
})

describe('useFreshPage', () => {
  it.each([PATHS.fr.home, PATHS.en.dashboard, PATHS.fr.leaderboard, PATHS.en.profile])(
    'loads the new version at once on %s, where nothing is being played',
    async (path) => {
      open(path)
      await leaveFor(HOUR)
      expect(fetched).toHaveBeenCalledWith('/app.html')
      expect(reload).toHaveBeenCalledOnce()
    },
  )

  it('waits for the next page where a game or a form may be open', async () => {
    open(PATHS.fr.coach)
    await leaveFor(HOUR)
    expect(reload).not.toHaveBeenCalled()

    act(() => void navigate(PATHS.fr.puzzle))
    expect(reload).toHaveBeenCalledOnce()
  })

  it('leaves a page that is up to date alone', async () => {
    fetched.mockImplementation(() => Promise.resolve(shell('/assets/index-old.js')))
    open(PATHS.fr.home)
    await leaveFor(HOUR)
    expect(fetched).toHaveBeenCalledOnce()
    act(() => void navigate(PATHS.fr.coach))
    expect(reload).not.toHaveBeenCalled()
  })

  it.each([
    ['there is no network', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server is in trouble', () => Promise.resolve(new Response('Oops', { status: 502 }))],
  ])('leaves the page alone when %s', async (_, respond) => {
    fetched.mockImplementation(respond)
    open(PATHS.fr.home)
    await leaveFor(HOUR)
    expect(fetched).toHaveBeenCalledOnce()
    expect(reload).not.toHaveBeenCalled()
  })

  it('asks nothing after a short absence', async () => {
    open(PATHS.fr.home)
    await leaveFor(HOUR / 2)
    expect(fetched).not.toHaveBeenCalled()
  })

  it('never reloads over progress whose session has ended', async () => {
    // The load would find no session and empty the device. Signed in again, the
    // progress is safe, and the next page may be the new one.
    useProgressionStore.getState().adoptOwner('player-1')
    open(PATHS.fr.home)
    await leaveFor(HOUR)
    act(() => void navigate(PATHS.fr.login))
    expect(fetched).toHaveBeenCalledOnce()
    expect(reload).not.toHaveBeenCalled()

    act(() => useAuthStore.setState({ session: { user: { id: 'player-1' } } as Session }))
    act(() => void navigate(PATHS.fr.home))
    expect(reload).toHaveBeenCalledOnce()
  })
})
