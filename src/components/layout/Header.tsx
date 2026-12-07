import React, { useState } from 'react';
import { 
  CheckCircle2, 
  AlertTriangle, 
  Printer, 
  LogOut,
  Menu,
  RotateCcw,
  RefreshCw,
  FlaskConical,
  GraduationCap,
  Compass
} from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { useTraining } from '../../context/TrainingContext';
import { calculateBalanceSheet, formatRupiah } from '../../utils/accountingCalculations';

interface HeaderProps {
  openNewTransactionModal: (preset?: any) => void;
  onLogout?: () => void;
  onToggleMobileSidebar?: () => void;
  onOpenLearningCenter?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  openNewTransactionModal: _openNewTransactionModal, 
  onLogout,
  onToggleMobileSidebar,
  onOpenLearningCenter
}) => {
  const { 
    settings, 
    accounts, 
    transactions, 
    currentUser, 
    logout,
    isDemoMode,
    resetDemoData,
    reloadDemoSampleData
  } = useAccounting();
  const { isContextualGuideMode, setIsContextualGuideMode } = useTraining();
  const [isResettingDemo, setIsResettingDemo] = useState(false);

  // Global balance verification matching SIKEU
  const balanceSheet = calculateBalanceSheet(accounts, transactions);
  const isBalanced = balanceSheet.isBalanced;
  const balanceDiff = balanceSheet.difference;

  const handleLogoutClick = () => {
    if (confirm("Apakah Anda yakin ingin keluar (logout) dari SPECTRA?")) {
      logout();
      if (onLogout) onLogout();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <header 
        id="top-nav" 
        className="bg-white text-slate-800 border-b border-slate-200 sticky top-0 z-30 no-print"
      >
        {isDemoMode && (
          <div data-tour="demo-banner" className="bg-amber-50 border-b border-amber-200 px-2.5 sm:px-4 py-1 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-amber-900 font-semibold min-w-0">
              <FlaskConical className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="hidden sm:inline truncate">
                MODE SIMULASI / DEMO KLIEN — Data Sintetis Terisolasi (Tidak Terhubung ke Pembukuan Resmi)
              </span>
              <span className="sm:hidden text-[11px] truncate">
                Mode Demo Terisolasi
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenLearningCenter && (
                <button
                  type="button"
                  onClick={onOpenLearningCenter}
                  className="hidden md:inline-flex min-h-[32px] px-2.5 py-1 rounded-md bg-[#0F766E] hover:bg-teal-800 text-white font-semibold text-[11px] items-center gap-1 cursor-pointer transition-colors"
                  title="Buka SPECTRA Learning Center bersama BHUMI"
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  <span>Belajar (BHUMI)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsContextualGuideMode(!isContextualGuideMode)}
                className={`hidden sm:inline-flex min-h-[32px] px-2.5 py-1 rounded-md border font-semibold text-[11px] items-center gap-1 cursor-pointer transition-colors ${
                  isContextualGuideMode
                    ? 'bg-[#0369A1] text-white border-[#0369A1]'
                    : 'bg-white hover:bg-sky-50 text-[#0369A1] border-sky-200'
                }`}
                title="Mode Panduan Tombol Kontekstual BHUMI"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>{isContextualGuideMode ? 'Panduan Aktif' : 'Mode Panduan'}</span>
              </button>
              <button
                type="button"
                data-tour="btn-reset-demo"
                disabled={isResettingDemo}
                onClick={async () => {
                  setIsResettingDemo(true);
                  try {
                    await resetDemoData();
                  } finally {
                    setIsResettingDemo(false);
                  }
                }}
                className="min-h-[32px] px-2 sm:px-2.5 py-1 rounded-md bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                title="Reset Data Demo"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">{isResettingDemo ? 'Mereset...' : 'Reset Data Demo'}</span>
                <span className="sm:hidden">{isResettingDemo ? '...' : 'Reset Demo'}</span>
              </button>
              <button
                type="button"
                data-tour="btn-reload-demo"
                onClick={() => reloadDemoSampleData()}
                className="min-h-[32px] px-2 sm:px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                title="Muat Ulang Data Contoh"
              >
                <RefreshCw className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">Muat Ulang Data Contoh</span>
                <span className="sm:hidden">Muat Sampel</span>
              </button>
            </div>
          </div>
        )}
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2">
          
          {/* Breadcrumb & Mobile Menu Trigger */}
          <div className="flex items-center gap-2 min-w-0">
            {onToggleMobileSidebar && (
              <button
                type="button"
                onClick={onToggleMobileSidebar}
                className="md:hidden w-10 h-10 min-w-[40px] min-h-[40px] rounded-lg text-slate-700 hover:bg-slate-100 flex items-center justify-center border border-slate-200 cursor-pointer shrink-0"
                title="Buka Navigasi Menu"
                aria-label="Toggle Navigation"
              >
                <Menu className="w-5 h-5 text-sky-700" />
              </button>
            )}
            
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-semibold text-xs sm:text-sm text-slate-900 tracking-tight truncate max-w-[125px] sm:max-w-xs md:max-w-none">
                {isDemoMode ? settings.companyName : (settings.companyName || 'PT Nirwana Bhumi Energi')}
              </span>
              <span className="text-slate-300 font-light text-xs hidden sm:inline">/</span>
              <span className="text-xs font-medium text-slate-500 hidden sm:inline truncate">
                Dashboard &amp; Sistem Keuangan
              </span>
            </div>
          </div>

          {/* Action Bar & Indicators */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Balance Status Badge */}
            <div 
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold border ${
                isBalanced 
                  ? 'bg-sky-50 text-sky-800 border-sky-200' 
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {isBalanced ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                  <span className="hidden sm:inline">Neraca Seimbang</span>
                  <span className="sm:hidden">Seimbang</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span className="hidden sm:inline">Selisih: {formatRupiah(balanceDiff)}</span>
                  <span className="sm:hidden font-mono">-{formatRupiah(balanceDiff)}</span>
                </>
              )}
            </div>

            {/* Print Button */}
            <button 
              type="button"
              onClick={handlePrint}
              title="Cetak Halaman Ini" 
              className="hidden sm:flex bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-2.5 py-1.5 rounded-md items-center gap-1 border border-slate-300 transition-colors cursor-pointer min-h-[34px]"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Cetak</span>
            </button>

            <div className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5"></div>

            {/* User Profile Badge & Logout */}
            <div className="flex items-center gap-2 pl-0.5">
              <div className="text-right hidden md:block">
                <div className="text-xs font-semibold text-slate-900 leading-tight">
                  {currentUser ? currentUser.fullName : 'Admin'}
                </div>
                <div className="text-[11px] text-sky-700 font-medium leading-tight">
                  {currentUser?.position || (currentUser?.role === 'admin' ? 'Super Administrator' : 'Staf Akuntansi')}
                </div>
              </div>
              <button 
                type="button"
                onClick={handleLogoutClick}
                title="Keluar dari Akun" 
                aria-label="Keluar dari Akun"
                className="bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold px-2.5 py-1.5 rounded-md flex items-center gap-1 border border-rose-200 transition-colors cursor-pointer min-h-[40px] sm:min-h-[34px]"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="text-xs">Keluar</span>
              </button>
            </div>

          </div>
        </div>
      </header>
    </>
  );
};
