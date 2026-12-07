import React from 'react';
import { 
  LayoutDashboard, 
  Scan, 
  Zap, 
  BookOpen, 
  Menu
} from 'lucide-react';
import { ActiveTab } from './Sidebar';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenMobileSidebar: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  onOpenMobileSidebar
}) => {
  const isQuickReportActive = 
    activeTab === 'quick-report' || 
    activeTab === 'cashbank' || 
    activeTab === 'sales' || 
    activeTab === 'purchases';

  const isJournalActive = 
    activeTab === 'journals' || 
    activeTab === 'ledger' || 
    activeTab === 'coa';

  return (
    <nav 
      aria-label="Navigasi Bawah Ponsel"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 no-print"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-5 h-14 max-w-lg mx-auto px-1 items-center">
        
        {/* 1. Dashboard */}
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] border-t-2 transition-colors cursor-pointer ${
            activeTab === 'dashboard' ? 'border-sky-700 text-sky-700 font-semibold bg-sky-50/40' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
          title="Buka Dashboard"
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[11px] tracking-tight mt-0.5 leading-none">Beranda</span>
        </button>

        {/* 2. Auto Record */}
        <button
          type="button"
          onClick={() => setActiveTab('auto-record')}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] border-t-2 transition-colors cursor-pointer ${
            activeTab === 'auto-record' ? 'border-sky-700 text-sky-700 font-semibold bg-sky-50/40' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
          title="Buka Auto Record (Scan Bukti)"
        >
          <Scan className="w-5 h-5" />
          <span className="text-[11px] tracking-tight mt-0.5 leading-none">Auto Record</span>
        </button>

        {/* 3. Quick Report */}
        <button
          type="button"
          onClick={() => setActiveTab('quick-report')}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] border-t-2 transition-colors cursor-pointer ${
            isQuickReportActive ? 'border-sky-700 text-sky-700 font-semibold bg-sky-50/40' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
          title="Buka Quick Report (Kas, Piutang, Hutang)"
        >
          <Zap className="w-5 h-5" />
          <span className="text-[11px] tracking-tight mt-0.5 leading-none">Quick Report</span>
        </button>

        {/* 4. Jurnal Umum */}
        <button
          type="button"
          onClick={() => setActiveTab('journals')}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] border-t-2 transition-colors cursor-pointer ${
            isJournalActive ? 'border-sky-700 text-sky-700 font-semibold bg-sky-50/40' : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
          title="Buka Jurnal Umum & Transaksi"
        >
          <BookOpen className="w-5 h-5" />
          <span className="text-[11px] tracking-tight mt-0.5 leading-none">Jurnal</span>
        </button>

        {/* 5. Menu Lengkap Drawer */}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="flex flex-col items-center justify-center h-full min-h-[44px] border-t-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          title="Buka Semua Menu Sistem"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[11px] tracking-tight mt-0.5 leading-none">Menu</span>
        </button>

      </div>
    </nav>
  );
};

