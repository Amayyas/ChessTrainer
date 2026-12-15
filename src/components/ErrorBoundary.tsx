import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Box, Button } from '@/components/UI'
import { ERROR_MESSAGES } from '@/components/errorMessages'
import { LocaleContext, type Locale } from '@/i18n/locale'
import { reportError } from '@/lib/monitoring'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * Catches errors thrown while rendering, which React otherwise answers by
 * unmounting the whole tree — leaving the player on a blank white page with no
 * indication that anything went wrong, and no way back.
 *
 * A class is required: there is no hook equivalent of componentDidCatch.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }
  static contextType = LocaleContext
  declare context: Locale

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // The component stack says which part of the tree failed, which the error
    // alone does not.
    reportError(Object.assign(error, { componentStack: info.componentStack }))
  }

  render() {
    if (!this.state.hasError) return this.props.children
    const t = ERROR_MESSAGES[this.context]

    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <Box className="max-w-md text-center">
          <h1 className="text-title font-semibold">{t.crashTitle}</h1>
          <p className="mt-2 text-caption italic text-ink-soft">{t.crashBody}</p>
          {/* A full reload rather than a state reset: whatever broke the render
              may well have left the rest of the app in the same bad state. */}
          <Button className="mt-6" onClick={() => window.location.reload()}>
            {t.reload}
          </Button>
        </Box>
      </div>
    )
  }
}
