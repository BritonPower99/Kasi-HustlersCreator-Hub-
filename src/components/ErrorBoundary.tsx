import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected studio error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0B0E] text-[#F4F3EE] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#12141A] border border-[#242834] rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-[#F2B705]">
              Studio Session Interrupted
            </h2>
            <p className="text-sm text-[#A5A9B6] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-sm font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#eab308] transition-colors"
            >
              Restore Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
