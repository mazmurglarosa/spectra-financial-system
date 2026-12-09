import React, { Suspense, lazy, useState } from 'react';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
import { Sidebar, ActiveTab } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { AuthGate } from './components/layout/AuthGate';
import { ModuleErrorBoundary } from './components/common/ModuleErrorBoundary';
import { isDemoModeActive } from './services/demoModeService';
import { TrainingProvider } from './context/TrainingContext';
import { BhumiWelcomeModal } from './components/training/BhumiWelcomeModal';
import { BhumiSpotlightOverlay } from './components/training/BhumiSpotlightOverlay';
import { BhumiFloatingGuide } from './components/training/BhumiFloatingGuide';
import { BhumiFreeFloatingStage } from './components/training/BhumiFreeFloatingStage';
import { BhumiVideoPlayerModal } from './components/training/BhumiVideoPlayerModal';

// Eager critical entry view + Modals
import { DashboardView } from './views/DashboardView';
import { TransactionModal } from './components/modals/TransactionModal';
import { Transaction, TransactionType, User } from './types/accounting';

// Lazy-loaded feature modules to minimize initial JS bundle for Free-Tier bandwidth
const QuickReportView = lazy(() => import('./views/QuickReportView').then(m => ({ default: m.QuickReportView })));
const AccountsView = lazy(() => import('./views/AccountsView').then(m => ({ default: m.AccountsView })));
const GeneralJournalView = lazy(() => import('./views/GeneralJournalView').then(m => ({ default: m.GeneralJournalView })));
const GeneralLedgerView = lazy(() => import('./views/GeneralLedgerView').then(m => ({ default: m.GeneralLedgerView })));
const SimpleReportsView = lazy(() => import('./views/SimpleReportsView').then(m => ({ default: m.SimpleReportsView })));
const FinancialRatiosView = lazy(() => import('./views/FinancialRatiosView').then(m => ({ default: m.FinancialRatiosView })));
const SettingsView = lazy(() => import('./views/SettingsView').then(m => ({ default: m.SettingsView })));
const AdminPanelView = lazy(() => import('./views/AdminPanelView').then(m => ({ default: m.AdminPanelView })));
const AuthorityPanelView = lazy(() => import('./views/AuthorityPanelView').then(m => ({ default: m.AuthorityPanelView })));
const ActivityLogsView = lazy(() => import('./views/ActivityLogsView').then(m => ({ default: m.ActivityLogsView })));
const PsakReportView = lazy(() => import('./views/PsakReportView').then(m => ({ default: m.PsakReportView })));
const FiscalReconciliationView = lazy(() => import('./views/FiscalReconciliationView').then(m => ({ default: m.FiscalReconciliationView })));
const FiscalOfficialReportView = lazy(() => import('./views/FiscalOfficialReportView').then(m => ({ default: m.FiscalOfficialReportView })));
const AutoRecordView = lazy(() => import('./views/AutoRecordView').then(m => ({ default: m.AutoRecordView })));
const AutoJournalView = lazy(() => import('./views/AutoJournalView').then(m => ({ default: m.AutoJournalView })));
const ProcurementOverviewView = lazy(() => import('./views/ProcurementOverviewView').then(m => ({ default: m.ProcurementOverviewView })));
const ProcurementInventoryView = lazy(() => import('./views/ProcurementInventoryView').then(m => ({ default: m.ProcurementInventoryView })));
const ProcurementTrackingView = lazy(() => import('./views/ProcurementTrackingView').then(m => ({ default: m.ProcurementTrackingView })));
const ProcurementBillingView = lazy(() => import('./views/ProcurementBillingView').then(m => ({ default: m.ProcurementBillingView })));
const TaxIntelligenceView = lazy(() => import('./views/TaxIntelligenceView').then(m => ({ default: m.TaxIntelligenceView })));
const LandedCostView = lazy(() => import('./views/LandedCostView').then(m => ({ default: m.LandedCostView })));
const LearningCenterView = lazy(() => import('./views/LearningCenterView').then(m => ({ default: m.LearningCenterView })));

const MainContent: React.FC = () => {
  const { currentUser, isDemoMode } = useAccounting();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalPresetType, setModalPresetType] = useState<TransactionType>('general');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // If no user is logged in, show AuthGate (preserve Demo session across browser refresh)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      if (isDemoModeActive()) return true;
      const session = sessionStorage.getItem('spectra_auth_session_v1') || localStorage.getItem('spectra_auth_session_v1');
      if (session && session !== 'null' && session !== 'undefined') {
        const parsed = JSON.parse(session);
        return Boolean(parsed && parsed.username);
      }
    } catch (e) {
      console.warn('Session parse error:', e);
    }
    return false;
  });

  const handleOpenNewTransaction = (preset: TransactionType = 'general') => {
    setEditingTransaction(null);
    setModalPresetType(preset || 'general');
    setIsModalOpen(true);
  };

  const handleEditTransaction = (trx: Transaction) => {
    setEditingTransaction(trx);
    setModalPresetType(trx.type || 'general');
    setIsModalOpen(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  if ((!isAuthenticated && !isDemoMode) || (!currentUser && !isDemoMode)) {
    return (
      <AuthGate 
        onAuthenticated={(_user: User) => setIsAuthenticated(true)}
      />
    );
  }

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardView 
            setActiveTab={setActiveTab} 
            openNewTransactionModal={handleOpenNewTransaction} 
          />
        );
      case 'quick-report':
      case 'cashbank':
      case 'sales':
      case 'purchases':
        return (
          <QuickReportView 
            initialTab={activeTab === 'quick-report' ? 'cashbank' : (activeTab as any)}
            onTabChange={(tab) => setActiveTab(tab)}
            openNewTransactionModal={handleOpenNewTransaction}
          />
        );
      case 'auto-record':
        return (
          <AutoRecordView 
            setActiveTab={setActiveTab} 
            openNewTransactionModal={handleOpenNewTransaction} 
          />
        );
      case 'auto-journal':
        return (
          <AutoJournalView 
            setActiveTab={setActiveTab} 
            openNewTransactionModal={handleOpenNewTransaction} 
          />
        );
      case 'coa':
        return <AccountsView />;
      case 'journals':
        return (
          <GeneralJournalView 
            openNewTransactionModal={handleOpenNewTransaction} 
            onEditTransaction={handleEditTransaction} 
          />
        );
      case 'ledger':
        return <GeneralLedgerView />;
      case 'simple-reports':
      case 'trial-balance':
      case 'worksheet':
      case 'profit-loss':
      case 'balance-sheet':
      case 'capital-changes':
      case 'cash-flow':
        return (
          <SimpleReportsView 
            initialTab={activeTab === 'simple-reports' ? 'trial-balance' : (activeTab as any)} 
            onTabChange={(tab) => setActiveTab(tab)}
          />
        );
      case 'ratios':
        return <FinancialRatiosView />;
      case 'psak-report':
        return <PsakReportView setActiveTab={setActiveTab} />;
      case 'fiscal-reconciliation':
        return <FiscalReconciliationView setActiveTab={setActiveTab} />;
      case 'fiscal-reports':
        return <FiscalOfficialReportView setActiveTab={setActiveTab} />;
      case 'procurement-overview':
        return (
          <ModuleErrorBoundary
            moduleName="Procurement & Inventory Overview"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <ProcurementOverviewView setActiveTab={setActiveTab} />
          </ModuleErrorBoundary>
        );
      case 'procurement-inventory':
        return (
          <ModuleErrorBoundary
            moduleName="Pengadaan Barang"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <ProcurementInventoryView setActiveTab={setActiveTab} />
          </ModuleErrorBoundary>
        );
      case 'procurement-tracking':
        return (
          <ModuleErrorBoundary
            moduleName="Tracking & Gudang"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <ProcurementTrackingView />
          </ModuleErrorBoundary>
        );
      case 'procurement-billing':
        return (
          <ModuleErrorBoundary
            moduleName="Penagihan & Serah Terima"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <ProcurementBillingView setActiveTab={setActiveTab} />
          </ModuleErrorBoundary>
        );
      case 'tax-intelligence':
        return (
          <ModuleErrorBoundary
            moduleName="Automated Tax Intelligence"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <TaxIntelligenceView setActiveTab={setActiveTab} />
          </ModuleErrorBoundary>
        );
      case 'landed-cost':
        return (
          <ModuleErrorBoundary
            moduleName="Kalkulator Harga & Pajak"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <LandedCostView setActiveTab={setActiveTab} />
          </ModuleErrorBoundary>
        );
      case 'settings':
        return <SettingsView />;
      case 'admin-panel':
        return <AdminPanelView />;
      case 'authority-panel':
        return <AuthorityPanelView />;
      case 'web-appearance':
        return <AdminPanelView initialTab="appearance" />;
      case 'activity-logs':
        return <ActivityLogsView />;
      case 'learning-center':
        return (
          <ModuleErrorBoundary
            moduleName="SPECTRA Learning Center (BHUMI)"
            onFallbackToDashboard={() => setActiveTab('dashboard')}
          >
            <LearningCenterView setActiveTab={setActiveTab} />
          </ModuleErrorBoundary>
        );
      default:
        return (
          <DashboardView 
            setActiveTab={setActiveTab} 
            openNewTransactionModal={handleOpenNewTransaction} 
          />
        );
    }
  };

  return (
    <TrainingProvider activeTab={activeTab} setActiveTab={setActiveTab}>
      <div className="flex w-full min-h-screen bg-slate-100 text-slate-900">
        {/* Accurate Dark Navigation Sidebar */}
        <Sidebar 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          openNewTransactionModal={handleOpenNewTransaction} 
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
          {/* Top Bar Header */}
          <Header 
            openNewTransactionModal={handleOpenNewTransaction}
            onLogout={handleLogout}
            onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)}
            onOpenLearningCenter={() => setActiveTab('learning-center')}
          />

          {/* Dynamic View Container */}
          <main id="main-content" className="flex-1 bg-slate-100 pb-24 md:pb-8 min-w-0">
            <Suspense
              fallback={
                <div className="flex items-center justify-center min-h-[240px] text-xs font-medium text-slate-500">
                  Memuat modul akuntansi...
                </div>
              }
            >
              {renderActiveView()}
            </Suspense>
          </main>

          {/* Mobile Thumb-Friendly Bottom Navigation (Phones & Small Tablets) */}
          <MobileBottomNav 
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          />
        </div>

        {/* Accurate Multi-row Transaction Voucher Modal */}
        <TransactionModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          transactionToEdit={editingTransaction}
          presetType={modalPresetType}
        />

        {/* SPECTRA Learning Center — BHUMI Interactive Components (Active in Demo Mode Only) */}
        <BhumiWelcomeModal />
        <BhumiSpotlightOverlay />
        <BhumiFreeFloatingStage />
        <BhumiFloatingGuide />
        <BhumiVideoPlayerModal />
      </div>
    </TrainingProvider>
  );
};

export default function App() {
  return (
    <AccountingProvider>
      <MainContent />
    </AccountingProvider>
  );
}
