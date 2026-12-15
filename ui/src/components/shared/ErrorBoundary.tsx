import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unexpected application error', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          className="flex min-h-dvh items-center justify-center bg-off-white p-4 sm:p-8"
          id="main-content"
        >
          <section
            aria-labelledby="application-error-heading"
            className="w-full max-w-2xl border-2 border-text-main bg-white p-8 text-center shadow-hard"
            role="alert"
          >
            <p className="mb-2 text-sm font-bold uppercase tracking-widest text-accent">
              Error 500
            </p>
            <h1 className="font-heading text-4xl font-bold" id="application-error-heading">
              Something went wrong
            </h1>
            <p className="mt-4 text-muted">
              An unexpected error occurred. Reload the page to try again.
            </p>
            <button
              className="mt-6 border-2 border-text-main bg-primary px-6 py-3 font-bold uppercase tracking-wide text-white shadow-hard-hover hover:shadow-hard"
              onClick={() => window.location.reload()}
              type="button"
            >
              Reload page
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
