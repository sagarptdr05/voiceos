import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  inline?: boolean;
}
interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('VOICEOS error boundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className={this.props.inline ? 'py-16' : 'grid min-h-dvh place-items-center bg-[#08090b] p-6 text-[#e8eaee]'}>
        <div className="mx-auto max-w-md text-center">
          <p className="text-sm font-semibold">Something went wrong on this screen.</p>
          <p className="mt-2 text-sm text-[#9aa2ae]">{this.state.error.message}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button onClick={() => this.setState({ error: null })} className="rounded-lg border border-[#2c3139] px-3 py-1.5 text-sm hover:bg-white/5">
              Try again
            </button>
            <button
              onClick={() => {
                window.location.hash = '#/';
                window.location.reload();
              }}
              className="rounded-lg bg-[#4fd1b5] px-3 py-1.5 text-sm font-medium text-[#04130f]"
            >
              Reload app
            </button>
          </div>
        </div>
      </div>
    );
  }
}
