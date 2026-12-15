import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Box, Button } from '@/components/UI'
import { ERROR_MESSAGES } from '@/components/errorMessages'
import { LocaleContext, type Locale } from '@/i18n/locale'
import { reportError } from '@/lib/monitoring'
import { PATHS } from '@/routes'

interface Props {
  children: ReactNode
}

interface State {
  /** Bumped by "Réessayer" to remount the subtree — and re-run a lazy import. */
  attempt: number
  failed: boolean
}

/**
 * Catches a failure inside one route without taking the app down with it.
 *
 * The root ErrorBoundary answers a render error by offering a full reload,
 * which is right when the whole tree may be in a bad state. A chunk that
 * failed to load, or one page that threw, is narrower than that: this sits
 * inside the layout, so the masthead and navigation stay, and "Réessayer"
 * remounts just the page — which re-runs the dynamic import behind a lazy
 * route rather than reloading everything.
 */
export default class RouteErrorBoundary extends Component<Props, State> {
  state: State = { attempt: 0, failed: false }
  static contextType = LocaleContext
  declare context: Locale

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(Object.assign(error, { componentStack: info.componentStack }))
  }

  private retry = () => {
    this.setState((state) => ({ attempt: state.attempt + 1, failed: false }))
  }

  render() {
    if (!this.state.failed) {
      // Keyed on the attempt count: changing it throws the failed subtree away
      // and builds a fresh one, so a lazy route starts its import over.
      return <div key={this.state.attempt}>{this.props.children}</div>
    }
    const t = ERROR_MESSAGES[this.context]

    return (
      <Box className="mx-auto max-w-md text-center">
        <h1 className="text-title font-semibold">{t.routeTitle}</h1>
        <p className="mt-2 text-caption italic text-ink-soft">{t.routeBody}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={this.retry}>{t.retry}</Button>
          <Button asChild variant="quiet">
            <Link to={PATHS[this.context].home}>{t.backHome}</Link>
          </Button>
        </div>
      </Box>
    )
  }
}
