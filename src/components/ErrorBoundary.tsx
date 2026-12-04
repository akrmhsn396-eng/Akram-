import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in WhatsApp Akram:', error, errorInfo);
  }

  private handleReset = () => {
    try {
      localStorage.clear();
    } catch {
      // ignore
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-screen bg-[#0b141a] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-500 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold mb-2">عذراً، حدث خطأ غير متوقع</h2>
          <p className="text-sm text-[#8696a0] max-w-sm mb-6">
            {this.state.error?.message || 'تعذر تحميل واجهة التطبيق'}
          </p>
          <button
            onClick={this.handleReset}
            className="px-6 py-2.5 bg-[#00a884] hover:bg-[#008f6f] text-white rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-lg active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة تشغيل التطبيق</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
