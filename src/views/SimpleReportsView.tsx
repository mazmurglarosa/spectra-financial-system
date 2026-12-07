import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Printer, 
  Calendar, 
  Scale, 
  Table, 
  TrendingUp, 
  PieChart, 
  RefreshCw, 
  DollarSign 
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { TrialBalanceView } from './TrialBalanceView';
import { WorksheetView } from './WorksheetView';
import { IncomeStatementView } from './IncomeStatementView';
import { BalanceSheetView } from './BalanceSheetView';
import { CapitalStatementView } from './CapitalStatementView';
import { CashFlowView } from './CashFlowView';
import { formatPeriodDisplay } from '../utils/formatPeriod';

export type SimpleReportSubTab = 
  | 'trial-balance'
  | 'worksheet'
  | 'profit-loss'
  | 'balance-sheet'
  | 'capital-changes'
  | 'cash-flow';

interface SimpleReportsViewProps {
  initialTab?: SimpleReportSubTab;
  onTabChange?: (tab: any) => void;
}

export const SimpleReportsView: React.FC<SimpleReportsViewProps> = ({
  initialTab = 'trial-balance',
  onTabChange
}) => {
  const { settings } = useAccounting();
  const [activeSubTab, setActiveSubTab] = useState<SimpleReportSubTab>(initialTab);

  useEffect(() => {
    if (initialTab && initialTab !== activeSubTab) {
      setActiveSubTab(initialTab);
    }
  }, [initialTab]);

  const handleSelectTab = (tab: SimpleReportSubTab) => {
    setActiveSubTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const renderSelectedReport = () => {
    switch (activeSubTab) {
      case 'trial-balance':
        return <TrialBalanceView embedded={true} />;
      case 'worksheet':
        return <WorksheetView embedded={true} />;
      case 'profit-loss':
        return <IncomeStatementView embedded={true} onNavigateTab={onTabChange} />;
      case 'balance-sheet':
        return <BalanceSheetView embedded={true} />;
      case 'capital-changes':
        return <CapitalStatementView embedded={true} />;
      case 'cash-flow':
        return <CashFlowView embedded={true} />;
      default:
        return <TrialBalanceView embedded={true} />;
    }
  };

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Top Header Section (no-print) */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 md:p-6 rounded-xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-700 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">Laporan Sederhana</h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl leading-relaxed">
              Pusat laporan keuangan operasional lengkap: Neraca Saldo, Neraca Lajur, Laba Rugi, Posisi Keuangan, Perubahan Modal, dan Arus Kas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 md:flex-initial min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-[#0a192f] hover:bg-[#11243e] text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
            title="Cetak laporan"
          >
            <Printer className="w-4 h-4 text-slate-300" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Tab Selection Bar */}
      <div data-tour="simple-reports-tabs" className="no-print flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-xl border border-slate-200/90 shadow-xs md:sticky md:top-4 z-20">
        <div className="flex items-center gap-1.5 overflow-x-auto touch-scroll-x no-scrollbar w-full">
          <button
            type="button"
            onClick={() => handleSelectTab('trial-balance')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeSubTab === 'trial-balance'
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Neraca Saldo</span>
          </button>

          <button
            onClick={() => handleSelectTab('worksheet')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeSubTab === 'worksheet'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Neraca Lajur 10 Kolom</span>
          </button>

          <button
            onClick={() => handleSelectTab('profit-loss')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeSubTab === 'profit-loss'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Laporan Laba Rugi</span>
          </button>

          <button
            onClick={() => handleSelectTab('balance-sheet')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeSubTab === 'balance-sheet'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <PieChart className="w-3.5 h-3.5" />
            <span>Laporan Posisi Keuangan</span>
          </button>

          <button
            onClick={() => handleSelectTab('capital-changes')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeSubTab === 'capital-changes'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Perubahan Modal</span>
          </button>

          <button
            onClick={() => handleSelectTab('cash-flow')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeSubTab === 'cash-flow'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Laporan Arus Kas</span>
          </button>
        </div>

        {/* Right side fiscal period indicator */}
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 shrink-0">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>Periode: <strong className="text-slate-700">{formatPeriodDisplay(settings.fiscalPeriod, settings.fiscalYear)}</strong></span>
        </div>
      </div>

      {/* Selected Report Content */}
      <div className="w-full">
        {renderSelectedReport()}
      </div>
    </div>
  );
};
