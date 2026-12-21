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
      message: error?.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#111B2E] border border-[#24324A] p-6 space-y-4 shadow-xl">
            <h1 className="font-serif-display text-xl font-bold text-[#F8FAFC]">
              Có sự cố kết nối hoặc phân quyền
            </h1>
            <p className="text-sm text-[#94A3B8] break-words leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] w-full rounded-xl bg-[#D4A437] hover:bg-[#E5BC5E] text-[#0B1220] text-sm font-semibold transition"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
