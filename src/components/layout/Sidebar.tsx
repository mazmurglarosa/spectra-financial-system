import React, { useEffect, useState } from 'react';
import { 
  LayoutDashboard, 
  ListTree, 
  BookOpen, 
  Bookmark, 
  Gauge, 
  Settings, 
  ShieldAlert, 
  ShieldCheck,
  AlertTriangle, 
  AlertCircle, 
  Activity, 
  Award, 
  X, 
  FileText, 
  Zap, 
  ChevronRight, 
  LogOut,
  Scan,
  Layers,
  Landmark,
  FileCheck2,
  Package,
  Calculator,
  Briefcase,
  Truck,
  Receipt,
  GraduationCap
} from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import { useSystemHealth } from '../../hooks/useSystemHealth';
import { SystemDiagnosticsModal } from '../modals/SystemDiagnosticsModal';

export type ActiveTab = 
  | 'dashboard'
  | 'quick-report'
  | 'cashbank'
  | 'sales'
  | 'purchases'
  | 'auto-record'
  | 'auto-journal'
  | 'coa'
  | 'journals'
  | 'ledger'
  | 'simple-reports'
  | 'trial-balance'
  | 'worksheet'
  | 'profit-loss'
  | 'balance-sheet'
  | 'capital-changes'
  | 'cash-flow'
  | 'ratios'
  | 'psak-report'
  | 'fiscal-reconciliation'
  | 'fiscal-reports'
  | 'procurement-overview'
  | 'procurement-inventory'
  | 'procurement-tracking'
  | 'procurement-billing'
  | 'tax-intelligence'
  | 'landed-cost'
  | 'learning-center'
  | 'settings'
  | 'admin-panel'
  | 'authority-panel'
  | 'web-appearance'
  | 'activity-logs';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  openNewTransactionModal: (preset?: any) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  activeTab, 
  setActiveTab: setParentActiveTab,
  isMobileOpen = false,
  onCloseMobile
}) => {
  const { currentUser, logout, isDemoMode } = useAccounting();
  const { healthState, recheckHealth, autoRepair } = useSystemHealth();
  const [isDiagnosticsModalOpen, setIsDiagnosticsModalOpen] = useState(false);

  const isAdmin = currentUser?.role === 'admin';
  const isAuthority = currentUser?.isAuthority || isAdmin;

  const setActiveTab = (tab: ActiveTab) => {
    setParentActiveTab(tab);
    if (onCloseMobile) onCloseMobile();
  };

  const isQuickReportActive = 
    activeTab === 'quick-report' || 
    activeTab === 'cashbank' || 
    activeTab === 'sales' || 
    activeTab === 'purchases';

  const isSimpleReportsActive = 
    activeTab === 'simple-reports' ||
    ['trial-balance', 'worksheet', 'profit-loss', 'balance-sheet', 'capital-changes', 'cash-flow'].includes(activeTab);

  useEffect(() => {
    if (!isMobileOpen || !onCloseMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 md:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside 
        id="sidebar" 
        className={`fixed md:sticky top-0 left-0 z-50 h-screen w-72 sm:w-80 md:w-64 bg-white text-slate-700 flex flex-col shrink-0 border-r border-slate-200/90 shadow-xs no-print select-none transition-transform duration-200 ease-in-out ${
          isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header Matching Reference Image */}
        <div className="p-4 border-b border-slate-100 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            {/* Seamless Logo & Company Button - Returns to Dashboard */}
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 text-left bg-transparent border-0 p-0 m-0 cursor-pointer select-none focus:outline-hidden"
              title="Kembali ke Dashboard"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center p-1 shrink-0">
                {isDemoMode ? (
                  <ShieldCheck className="w-5 h-5 text-amber-600" />
                ) : (
                  <img 
                    src="./assets/NBE.png" 
                    alt="NBE" 
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = './NBE.png';
                    }}
                  />
                )}
              </div>
              <div>
                <div className="text-xs font-bold tracking-tight text-slate-900 uppercase leading-tight">
                  {isDemoMode ? 'PT NUSANTARA SOLUSI' : 'PT NIRWANA BHUMI'}
                </div>
                <div className="text-[11px] font-bold tracking-tight text-slate-700 uppercase leading-tight">
                  {isDemoMode ? 'DIGITAL (DEMO)' : 'ENERGI'}
                </div>
                <div className={`text-[10px] font-semibold tracking-wide uppercase mt-0.5 ${isDemoMode ? 'text-amber-700' : 'text-sky-700'}`}>
                  {isDemoMode ? 'Client Demo Sandbox' : 'Financial Control System'}
                </div>
              </div>
            </button>

            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup menu navigasi"
                className="md:hidden w-10 h-10 min-w-[40px] min-h-[40px] text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg flex items-center justify-center transition-colors cursor-pointer active:scale-95"
                title="Tutup Menu"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Realtime Connection Health Status Button */}
          <button
            type="button"
            onClick={() => setIsDiagnosticsModalOpen(true)}
            title={`Status Koneksi: ${healthState.buttonText}. Klik untuk membuka laporan diagnostik & solusi otomatis.`}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold w-fit mt-1 transition cursor-pointer ${
              healthState.severity === 'error'
                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300'
                : healthState.severity === 'warning'
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              healthState.severity === 'error'
                ? 'bg-rose-500'
                : healthState.severity === 'warning'
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}></span>
            <span>{healthState.buttonText}</span>
          </button>
        </div>

        {/* Scrollable Navigation Area */}
        <nav data-tour="sidebar-nav" aria-label="Navigasi utama" className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          
          {isDemoMode && (
            <button
              type="button"
              data-tour="nav-learning-center"
              onClick={() => setActiveTab('learning-center')}
              aria-current={activeTab === 'learning-center' ? 'page' : undefined}
              className={`nav-item w-full text-left ${activeTab === 'learning-center' ? 'active' : 'bg-teal-50/70 border border-teal-200/80 text-[#0F766E] hover:bg-teal-100/70'}`}
            >
              <GraduationCap className={`w-4 h-4 shrink-0 ${activeTab === 'learning-center' ? 'text-white' : 'text-[#0F766E]'}`} />
              <span className="font-semibold text-xs">Learning Center</span>
              <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded ${activeTab === 'learning-center' ? 'bg-white/20 text-white' : 'bg-[#0F766E] text-white'}`}>
                BHUMI
              </span>
              {activeTab === 'learning-center' && <ChevronRight className="w-3.5 h-3.5 ml-1 text-white/90" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'dashboard' ? 'active' : ''}`}
          >
            <LayoutDashboard className={`w-4 h-4 shrink-0 ${activeTab === 'dashboard' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Dashboard</span>
            {activeTab === 'dashboard' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('quick-report')}
            aria-current={isQuickReportActive ? 'page' : undefined}
            className={`nav-item w-full text-left ${isQuickReportActive ? 'active' : ''}`}
          >
            <Zap className={`w-4 h-4 shrink-0 ${isQuickReportActive ? 'text-white' : 'text-amber-600'}`} />
            <span className="font-medium text-xs">Quick Report</span>
            {isQuickReportActive && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          {/* Buku Besar & Jurnal */}
          <div className="px-3 pt-3 pb-1 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
            Buku Besar &amp; Jurnal
          </div>

          <button
            type="button"
            data-tour="nav-auto-record"
            onClick={() => setActiveTab('auto-record')}
            aria-current={activeTab === 'auto-record' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'auto-record' ? 'active' : ''}`}
          >
            <Scan className={`w-4 h-4 shrink-0 ${activeTab === 'auto-record' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Auto Record</span>
            <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded ${activeTab === 'auto-record' ? 'bg-white/20 text-white' : 'bg-sky-50 text-sky-700 border border-sky-200'}`}>
              BUKTI
            </span>
            {activeTab === 'auto-record' && <ChevronRight className="w-3.5 h-3.5 ml-1 text-white/90" />}
          </button>

          <button
            type="button"
            data-tour="nav-auto-journal"
            onClick={() => setActiveTab('auto-journal')}
            aria-current={activeTab === 'auto-journal' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'auto-journal' ? 'active' : ''}`}
          >
            <Layers className={`w-4 h-4 shrink-0 ${activeTab === 'auto-journal' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Jurnal Otomatis</span>
            <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded ${activeTab === 'auto-journal' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
              SAK
            </span>
            {activeTab === 'auto-journal' && <ChevronRight className="w-3.5 h-3.5 ml-1 text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coa')}
            aria-current={activeTab === 'coa' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'coa' ? 'active' : ''}`}
          >
            <ListTree className={`w-4 h-4 shrink-0 ${activeTab === 'coa' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Daftar Akun (COA)</span>
            {activeTab === 'coa' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            data-tour="nav-journals"
            onClick={() => setActiveTab('journals')}
            aria-current={activeTab === 'journals' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'journals' ? 'active' : ''}`}
          >
            <BookOpen className={`w-4 h-4 shrink-0 ${activeTab === 'journals' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Jurnal Umum &amp; AJP</span>
            {activeTab === 'journals' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            aria-current={activeTab === 'ledger' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'ledger' ? 'active' : ''}`}
          >
            <Bookmark className={`w-4 h-4 shrink-0 ${activeTab === 'ledger' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Buku Besar (Ledger)</span>
            {activeTab === 'ledger' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          {/* Laporan Keuangan */}
          <div className="px-3 pt-3 pb-1 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
            Laporan Keuangan
          </div>

          <button
            type="button"
            data-tour="nav-simple-reports"
            onClick={() => setActiveTab('simple-reports')}
            aria-current={isSimpleReportsActive ? 'page' : undefined}
            className={`nav-item w-full text-left ${isSimpleReportsActive ? 'active' : ''}`}
          >
            <FileText className={`w-4 h-4 shrink-0 ${isSimpleReportsActive ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Laporan Sederhana</span>
            {isSimpleReportsActive && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            data-tour="nav-psak"
            onClick={() => setActiveTab('psak-report')}
            aria-current={activeTab === 'psak-report' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'psak-report' ? 'active' : ''}`}
          >
            <Award className={`w-4 h-4 shrink-0 ${activeTab === 'psak-report' ? 'text-white' : 'text-amber-600'}`} />
            <span className="font-medium text-xs">Laporan Resmi (PSAK)</span>
            <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded ${activeTab === 'psak-report' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
              PUBLIK
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ratios')}
            aria-current={activeTab === 'ratios' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'ratios' ? 'active' : ''}`}
          >
            <Gauge className={`w-4 h-4 shrink-0 ${activeTab === 'ratios' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Analisis Rasio &amp; Status</span>
            {activeTab === 'ratios' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fiscal-reconciliation')}
            aria-current={activeTab === 'fiscal-reconciliation' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'fiscal-reconciliation' ? 'active' : ''}`}
          >
            <Landmark className={`w-4 h-4 shrink-0 ${activeTab === 'fiscal-reconciliation' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Koreksi Fiskal Pajak</span>
            <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded ${activeTab === 'fiscal-reconciliation' ? 'bg-white/20 text-white' : 'bg-sky-50 text-sky-700 border border-sky-200'}`}>
              1771
            </span>
            {activeTab === 'fiscal-reconciliation' && <ChevronRight className="w-3.5 h-3.5 ml-1 text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fiscal-reports')}
            aria-current={activeTab === 'fiscal-reports' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'fiscal-reports' ? 'active' : ''}`}
          >
            <FileCheck2 className={`w-4 h-4 shrink-0 ${activeTab === 'fiscal-reports' ? 'text-white' : 'text-emerald-600'}`} />
            <span className="font-medium text-xs">Lap. Keuangan Fiskal</span>
            <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded ${activeTab === 'fiscal-reports' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
              PASCA KOREKSI
            </span>
            {activeTab === 'fiscal-reports' && <ChevronRight className="w-3.5 h-3.5 ml-1 text-white/90" />}
          </button>

          {/* Satu Kelompok Menu: Procurement & Inventory (6 Submenu Sesuai Persetujuan) */}
          <div className="px-3 pt-3 pb-1 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
            Procurement &amp; Inventory
          </div>

          <button
            type="button"
            data-tour="nav-proc-overview"
            onClick={() => setActiveTab('procurement-overview')}
            aria-current={activeTab === 'procurement-overview' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'procurement-overview' ? 'active' : ''}`}
          >
            <Briefcase className={`w-4 h-4 shrink-0 ${activeTab === 'procurement-overview' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Overview</span>
            {activeTab === 'procurement-overview' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            data-tour="nav-proc-inventory"
            onClick={() => setActiveTab('procurement-inventory')}
            aria-current={activeTab === 'procurement-inventory' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'procurement-inventory' ? 'active' : ''}`}
          >
            <Package className={`w-4 h-4 shrink-0 ${activeTab === 'procurement-inventory' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Pengadaan Barang</span>
            {activeTab === 'procurement-inventory' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('procurement-tracking')}
            aria-current={activeTab === 'procurement-tracking' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'procurement-tracking' ? 'active' : ''}`}
          >
            <Truck className={`w-4 h-4 shrink-0 ${activeTab === 'procurement-tracking' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Tracking &amp; Gudang</span>
            {activeTab === 'procurement-tracking' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('procurement-billing')}
            aria-current={activeTab === 'procurement-billing' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'procurement-billing' ? 'active' : ''}`}
          >
            <Receipt className={`w-4 h-4 shrink-0 ${activeTab === 'procurement-billing' ? 'text-white' : 'text-emerald-600'}`} />
            <span className="font-medium text-xs">Penagihan &amp; Serah Terima</span>
            {activeTab === 'procurement-billing' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tax-intelligence')}
            aria-current={activeTab === 'tax-intelligence' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'tax-intelligence' ? 'active' : ''}`}
          >
            <ShieldCheck className={`w-4 h-4 shrink-0 ${activeTab === 'tax-intelligence' ? 'text-white' : 'text-sky-600'}`} />
            <span className="font-medium text-xs">Tax Intelligence</span>
            {activeTab === 'tax-intelligence' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('landed-cost')}
            aria-current={activeTab === 'landed-cost' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'landed-cost' ? 'active' : ''}`}
          >
            <Calculator className={`w-4 h-4 shrink-0 ${activeTab === 'landed-cost' ? 'text-white' : 'text-amber-600'}`} />
            <span className="font-medium text-xs">Kalkulator Harga &amp; Pajak</span>
            {activeTab === 'landed-cost' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          {/* Akses Khusus Otoritas & Administrator */}
          {!isDemoMode && (isAdmin || isAuthority) && (
            <div className="pt-2">
              <div className="px-3 pt-2 pb-1 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Akses Khusus</span>
                <ShieldAlert className="w-3.5 h-3.5 text-sky-600" />
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin-panel')}
                  aria-current={activeTab === 'admin-panel' || activeTab === 'web-appearance' ? 'page' : undefined}
                  className={`nav-item w-full text-left ${activeTab === 'admin-panel' || activeTab === 'web-appearance' ? 'active' : ''}`}
                >
                  <AlertTriangle className={`w-4 h-4 shrink-0 ${activeTab === 'admin-panel' || activeTab === 'web-appearance' ? 'text-white' : 'text-rose-500'}`} />
                  <span className="font-medium text-xs">Administrator</span>
                  <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded ${activeTab === 'admin-panel' || activeTab === 'web-appearance' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-600 border border-rose-200'}`}>
                    SUPER
                  </span>
                  {(activeTab === 'admin-panel' || activeTab === 'web-appearance') && <ChevronRight className="w-3.5 h-3.5 ml-1 text-white/90" />}
                </button>
              )}

              {isAuthority && (
                <button
                  type="button"
                  onClick={() => setActiveTab('authority-panel')}
                  aria-current={activeTab === 'authority-panel' ? 'page' : undefined}
                  className={`nav-item w-full text-left ${activeTab === 'authority-panel' ? 'active' : ''}`}
                >
                  <AlertCircle className={`w-4 h-4 shrink-0 ${activeTab === 'authority-panel' ? 'text-white' : 'text-amber-500'}`} />
                  <span className="font-medium text-xs">Otoritas</span>
                  {activeTab === 'authority-panel' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
                </button>
              )}
            </div>
          )}

        </nav>

        {/* Footer Area with Activity, Settings, Logout */}
        <div 
          className="p-3 border-t border-slate-100 bg-slate-50/60 space-y-1"
          style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom, 1.5rem))' }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('activity-logs')}
            aria-current={activeTab === 'activity-logs' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'activity-logs' ? 'active' : ''}`}
          >
            <Activity className={`w-4 h-4 shrink-0 ${activeTab === 'activity-logs' ? 'text-white' : 'text-slate-500'}`} />
            <span className="text-xs">Log Aktivitas</span>
            {activeTab === 'activity-logs' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`nav-item w-full text-left ${activeTab === 'settings' ? 'active' : ''}`}
          >
            <Settings className={`w-4 h-4 shrink-0 ${activeTab === 'settings' ? 'text-white' : 'text-slate-500'}`} />
            <span className="text-xs">Pengaturan Akun</span>
            {activeTab === 'settings' && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/90" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (confirm("Apakah Anda yakin ingin keluar (logout) dari SPECTRA?")) {
                logout();
              }
            }}
            className="nav-item w-full text-left text-rose-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0 text-rose-500" />
            <span className="font-semibold text-xs">Keluar</span>
          </button>
        </div>
      </aside>

      {/* System Diagnostics & Auto-Repair Modal */}
      <SystemDiagnosticsModal 
        isOpen={isDiagnosticsModalOpen}
        onClose={() => setIsDiagnosticsModalOpen(false)}
        healthState={healthState}
        onRecheck={recheckHealth}
        onAutoRepair={autoRepair}
      />
    </>
  );
};
