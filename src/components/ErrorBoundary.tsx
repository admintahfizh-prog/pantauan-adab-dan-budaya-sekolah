import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetCache = () => {
    try {
      // Clear session & navigation state but preserve credentials if possible
      sessionStorage.clear();
      localStorage.removeItem('alazhar21_active_menu');
      localStorage.removeItem('alazhar21_admin_class_filter');
    } catch {}
    window.location.href = '/';
  };

  private handleFullReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {}
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-800/90 border border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-white">
                  Aplikasi Mengalami Kendala Tampilan
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sistem mendeteksi galat dan melindungi data Anda agar tetap aman.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-300">
                Langkah Pemulihan yang Disarankan:
              </p>
              <ul className="text-xs text-slate-400 space-y-1 list-disc pl-4">
                <li>Klik tombol <strong>"Muat Ulang Halaman"</strong> di bawah.</li>
                <li>Jika masih berlanjut, klik <strong>"Segarkan Sesi Aplikasi"</strong> untuk memulihkan tampilan awal.</li>
              </ul>
              {this.state.error && (
                <div className="mt-2 pt-2 border-t border-slate-800">
                  <p className="text-[11px] font-mono text-rose-300 break-words">
                    {this.state.error.message}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 cursor-pointer transition-all active:scale-[0.98]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Muat Ulang Halaman</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetCache}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 font-bold text-xs text-slate-200 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Home className="w-4 h-4 text-emerald-400" />
                <span>Segarkan Sesi</span>
              </button>
            </div>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={this.handleFullReset}
                className="text-[11px] text-slate-500 hover:text-rose-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Bersihkan Seluruh Cache Lokal (Reset Total)</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
