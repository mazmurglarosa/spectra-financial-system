import React from 'react';
import { AlertTriangle, RefreshCw, LayoutDashboard } from 'lucide-react';

interface ModuleErrorBoundaryProps {
  moduleName: string;
  onFallbackToDashboard?: () => void;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * ErrorBoundary terisolasi untuk modul tambahan (Procurement, Tax Intelligence, Landed Cost).
 * Menjamin gangguan pada satu modul baru tidak pernah mengganggu Dashboard, Auto Record, Jurnal, atau Laporan inti.
 */
export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi gangguan tak terduga pada modul ini.'
    };
  }

  componentDidCatch(error: Error) {
    console.warn(`[ModuleErrorBoundary:${this.props.moduleName}]`, error?.message || error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl border border-amber-300 shadow-xs p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-900">
                  Modul {this.props.moduleName} sedang mengalami gangguan sementara
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Seluruh fitur inti SPECTRA (Dashboard, Auto Record, Jurnal Otomatis, Buku Besar, dan Laporan Keuangan) tetap aman dan berjalan normal.
                </p>
                <p className="text-[11px] font-mono text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                  {this.state.errorMessage}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Muat Ulang Modul</span>
              </button>
              {this.props.onFallbackToDashboard && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, errorMessage: '' });
                    this.props.onFallbackToDashboard?.();
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Kembali ke Dashboard</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
