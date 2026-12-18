import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF3EF] px-4">
          <div className="max-w-md rounded-3xl border border-[#E5D7CE] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF3EF] text-xl font-bold text-[#C6522C]">
              !
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-600">An unexpected error occurred while loading this page. Please refresh to continue.</p>
            <div className="mt-5 flex justify-center gap-3">
              <button type="button" onClick={() => window.location.reload()} className="btn-primary px-5 py-2.5 text-xs font-bold">
                Reload page
              </button>
              <a href="/" className="btn-outline px-5 py-2.5 text-xs font-bold">
                Go to Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
