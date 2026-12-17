import { Component, type ReactNode } from 'react'
import { recordSecurityEvent } from '../lib/securityMonitor.ts'

interface Props {
  /** The address: moving to another one clears the failure. It never remounts a working page. */
  resetKey: string
  children: ReactNode
}

/**
 * A crash in one module stays in that module: the sidebar and top bar keep working, so the person
 * can go elsewhere. Nothing about the error is shown or kept beyond its class name.
 */
export class ModuleErrorBoundary extends Component<
  Props,
  { failed: boolean; resetKey: string }
> {
  state = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: Props, state: { resetKey: string }) {
    return props.resetKey === state.resetKey
      ? null
      : { failed: false, resetKey: props.resetKey }
  }

  componentDidCatch(error: Error) {
    recordSecurityEvent('render_error', { errorName: error.name })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section
        role="alert"
        className="border-border bg-bg flex flex-col items-center gap-3 rounded-2xl border px-4 py-16 text-center"
      >
        <h1 className="text-lg font-semibold">This section stopped working</h1>
        <p className="text-text-muted m-0 text-[0.9rem]">
          The rest of the app still works. Try again, or choose another page.
        </p>
        <button
          type="button"
          onClick={() => this.setState({ failed: false })}
          className="bg-accent text-accent-contrast hover:bg-accent-hover cursor-pointer rounded-lg border-none px-4 py-2 text-[0.85rem] font-semibold"
        >
          Try again
        </button>
      </section>
    )
  }
}
