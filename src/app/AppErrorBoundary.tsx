import { Component, type ErrorInfo, type ReactNode } from 'react'
import { recordSecurityEvent } from '../lib/securityMonitor.ts'
import { ErrorFallback } from './ErrorFallback.tsx'

interface AppErrorBoundaryProps {
  children: ReactNode
}

interface AppErrorBoundaryState {
  error: unknown
  hasError: boolean
}

/**
 * Last line of defence: catches a render crash anywhere below it (providers,
 * layouts, pages) and shows the friendly fallback instead of a blank screen.
 * Route-level crashes are handled by `RouteErrorPage`; this covers the rest.
 */
export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { error: null, hasError: false }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return { error, hasError: true }
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    // Nothing is logged to the console on purpose: a production console can
    // be read by anyone with the page open. Only the error's class name is kept.
    recordSecurityEvent('render_error', { errorName: error.name })
  }

  render() {
    return this.state.hasError ? (
      <ErrorFallback error={this.state.error} />
    ) : (
      this.props.children
    )
  }
}
