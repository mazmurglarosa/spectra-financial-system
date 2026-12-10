import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  Account, 
  Transaction, 
  TransactionLine,
  CompanySettings, 
  User, 
  ActivityLog, 
  Complaint, 
  Contact, 
  TransactionType,
  AccountCategory,
  ReportType,
  NormalBalance
} from '../types/accounting';
import { defaultAccounts, defaultTransactions, initialCompanySettings } from '../data/defaultAccounts';
import { resetAutoRecordState } from '../services/autoRecordService';
import { resetExternalSpreadsheetAndDrive } from '../services/googleSpreadsheetBot';
import { TaxRegimeType } from '../data/fiscalTaxRules';
import {
  buildFiscalReconciliation,
  calculateCorporateTax,
  CorporateTaxCalculation,
  CustomFiscalAdjustment,
  FiscalAccountOverride,
  FiscalReconciliationSummary
} from '../utils/fiscalReconciliation';
import { 
  SupabaseConfig, 
  getSupabaseConfig, 
  saveSupabaseConfig, 
  testSupabaseConnection, 
  syncPushAllToSupabase, 
  syncPullAllFromSupabase,
  pushTransactionToSupabase,
  deleteTransactionFromSupabase,
  deleteAllTransactionsFromSupabase,
  pushSettingsToSupabase,
  pushAccountToSupabase,
  pushMultipleAccountsToSupabase,
  deleteAccountFromSupabase
} from '../lib/supabase';
import {
  isDemoModeActive,
  setDemoModeActive,
  DEMO_STORAGE_KEYS,
  DEMO_USER,
  DEMO_COMPANY_SETTINGS,
  createDemoAccounts,
  createDemoContacts,
  createDemoTransactions,
  createDemoInitialLogs,
  initializeDemoStorage,
  clearDemoWorkspaceData
} from '../services/demoModeService';

export interface SyncStatus {
  isLive: boolean;
  lastSyncedAt: Date;
  statusText: string;
  source: string;
  convexConnected: boolean;
  supabaseConnected: boolean;
  supabaseUrl?: string;
}

export interface FiscalState {
  overrides: Record<string, FiscalAccountOverride>;
  customAdjustments: CustomFiscalAdjustment[];
  regime: TaxRegimeType;
  lossCarryForward: number;
  prepaidTaxCredits: number;
}

export const DEFAULT_FISCAL_STATE: FiscalState = {
  overrides: {},
  customAdjustments: [],
  regime: 'pasal31e',
  lossCarryForward: 0,
  prepaidTaxCredits: 0
};

export const DEFAULT_SUPERADMIN: User = {
  id: "usr-admin-master",
  username: "admin",
  password: "",
  fullName: "Administrator",
  position: "Administrator Sistem",
  specialCode: "MASTER-SPECTRA-2026",
  role: "admin",
  isAuthority: true,
  status: "active",
  registeredAt: "24/09/2026, 00.00"
};

export const DEFAULT_CONTACTS: Contact[] = [
  { id: "c-001", code: "CUST-001", name: "Andi Transport Service", type: "customer", phone: "08123456789", balance: 500000 },
  { id: "c-002", code: "CUST-002", name: "CV Mitra Sejati", type: "customer", phone: "08198765432", balance: 0 },
  { id: "v-001", code: "VEND-001", name: "Toko ATK Sejahtera", type: "vendor", phone: "08561234567", balance: 0 },
  { id: "v-002", code: "VEND-002", name: "PT Sumber Perlengkapan", type: "vendor", phone: "08771122334", balance: 0 }
];

interface AccountingContextType {
  accounts: Account[];
  transactions: Transaction[];
  settings: CompanySettings;
  contacts: Contact[];
  syncStatus: SyncStatus;
  users: User[];
  currentUser: User | null;
  securityPin: string;
  activityLogs: ActivityLog[];
  complaints: Complaint[];
  
  // Transaction CRUD
  addTransaction: (trx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => Promise<{ success: boolean; transaction?: Transaction; error?: string }>;
  updateTransaction: (id: string, trx: Partial<Transaction>) => Promise<{ success: boolean; transaction?: Transaction; error?: string }>;
  deleteTransaction: (id: string) => Promise<{ success: boolean; error?: string }>;
  getNextRefNumber: (type: TransactionType) => string;

  // Account CRUD
  addAccount: (acc: Omit<Account, 'id'>) => Account;
  updateAccount: (id: string, acc: Partial<Account>) => void;
  deleteAccount: (id: string) => { success: boolean; message?: string };
  batchUpdateAccounts: (updatedList: Account[]) => Promise<void>;

  // Settings & DB
  updateSettings: (newSettings: Partial<CompanySettings>) => void;
  resetToDefault: () => void;
  resetWithPin: (pin: string, options?: { confirmCode?: string; clearDrive?: boolean; zeroAccounts?: boolean; onStageChange?: (stage: number) => void }) => Promise<{
    success: boolean;
    status?: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED';
    message: string;
    error?: string;
    errorCode?: string;
    remediation?: string;
    deletedTransactionsCount?: number;
    spreadsheetReset?: boolean;
    recoveryProcedure?: string;
  }>;
  resetAllTransactions: (options?: { pin?: string; clearDrive?: boolean; zeroAccounts?: boolean }) => Promise<{
    success: boolean;
    status?: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED';
    message: string;
    error?: string;
    driveFilesDeleted?: number;
    spreadsheetReset?: boolean;
    recoveryProcedure?: string;
  }>;
  changePin: (oldPin: string, newPin: string) => { success: boolean; message: string };
  exportDatabaseJson: () => string;
  importDatabaseJson: (jsonStr: string) => { success: boolean; message: string };
  triggerManualSync: () => void;
  
  // Supabase Cloud Integration
  supabaseConfig: SupabaseConfig;
  saveSupabaseSettings: (url: string, key: string) => void;
  testSupabase: () => Promise<{ success: boolean; message: string; tableCount?: number }>;
  syncToSupabase: () => Promise<{ success: boolean; message: string }>;
  syncFromSupabase: () => Promise<{ success: boolean; message: string }>;

  // Auth & User Management
  login: (username: string, pass: string) => Promise<{ success: boolean; message: string; user?: User; isPending?: boolean }>;
  register: (user: Omit<User, 'id' | 'role' | 'isAuthority' | 'status' | 'registeredAt'>) => Promise<{ success: boolean; message: string }>;
  logout: () => Promise<void>;
  approveUser: (userId: string) => void;
  rejectUser: (userId: string) => void;
  deleteUser: (userId: string) => void;
  toggleAuthority: (userId: string) => void;

  // Logs & Complaints
  logActivity: (action: string, detail: string) => void;
  submitComplaint: (subject: string, message: string) => void;
  respondComplaint: (complaintId: string, response: string) => void;

  // Fiscal Reconciliation (Rekonsiliasi & Laporan Keuangan Fiskal)
  fiscalState: FiscalState;
  fiscalSummary: FiscalReconciliationSummary;
  fiscalTaxCalc: CorporateTaxCalculation;
  updateFiscalState: (updater: Partial<FiscalState> | ((prev: FiscalState) => FiscalState)) => void;
  resetFiscalState: () => void;

  // Client Demo Mode (Isolated Sandbox)
  isDemoMode: boolean;
  enterDemoMode: () => User;
  exitDemoMode: () => Promise<void>;
  resetDemoData: () => Promise<{ success: boolean; status?: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED'; message: string; deletedTransactionsCount?: number; spreadsheetReset?: boolean; recoveryProcedure?: string }>;
  reloadDemoSampleData: () => void;
}

const STORAGE_KEYS = {
  ACCOUNTS: 'spectra_accounts_v1',
  TRANSACTIONS: 'spectra_transactions_v1',
  SETTINGS: 'spectra_settings_v1',
  USERS: 'spectra_users_v1',
  SESSION: 'spectra_auth_session_v1',
  PIN: 'spectra_security_pin_v1',
  LOGS: 'spectra_activity_logs_v1',
  COMPLAINTS: 'spectra_complaints_v1',
  CONTACTS: 'spectra_contacts_v1',
  FISCAL: 'spectra_fiscal_reconciliation_v1'
};

const DEMO_KEY_MAP: Record<string, string> = {
  [STORAGE_KEYS.ACCOUNTS]: DEMO_STORAGE_KEYS.ACCOUNTS,
  [STORAGE_KEYS.TRANSACTIONS]: DEMO_STORAGE_KEYS.TRANSACTIONS,
  [STORAGE_KEYS.CONTACTS]: DEMO_STORAGE_KEYS.CONTACTS,
  [STORAGE_KEYS.SETTINGS]: DEMO_STORAGE_KEYS.SETTINGS,
  [STORAGE_KEYS.LOGS]: DEMO_STORAGE_KEYS.LOGS,
  [STORAGE_KEYS.FISCAL]: 'spectra_demo_fiscal_v1',
  [STORAGE_KEYS.COMPLAINTS]: 'spectra_demo_complaints_v1'
};

const activeStorageKey = (prodKey: string): string =>
  isDemoModeActive() ? (DEMO_KEY_MAP[prodKey] || `spectra_demo_${prodKey}`) : prodKey;

const SPECTRA_DELETED_TOMBSTONES_KEY = 'spectra_deleted_tx_ids';
const SPECTRA_RESET_EPOCH_KEY = 'spectra_reset_epoch_v1';
const SPECTRA_LAST_LOCAL_WRITE_AT_KEY = 'spectra_last_local_write_at_v1';

function markLocalDataWrite() {
  if (typeof window === 'undefined' || isDemoModeActive()) return;
  try {
    localStorage.setItem(SPECTRA_LAST_LOCAL_WRITE_AT_KEY, String(Date.now()));
  } catch {}
}

function markLocalResetEpoch(epochMs = Date.now()) {
  if (typeof window === 'undefined' || isDemoModeActive()) return;
  try {
    localStorage.setItem(SPECTRA_RESET_EPOCH_KEY, String(epochMs));
    localStorage.setItem(SPECTRA_LAST_LOCAL_WRITE_AT_KEY, String(epochMs));
  } catch {}
}

function getDeletedTxTombstones(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(SPECTRA_DELETED_TOMBSTONES_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {}
  return new Set();
}

function recordDeletedTxTombstone(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const set = getDeletedTxTombstones();
    set.add(id);
    localStorage.setItem(SPECTRA_DELETED_TOMBSTONES_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

const BROADCAST_CHANNEL_NAME = 'spectra_realtime_sync_channel';

const AccountingContext = createContext<AccountingContextType | undefined>(undefined);

function normalizeAccount(raw: any, index: number): Account {
  if (!raw || typeof raw !== 'object') {
    return defaultAccounts[index % defaultAccounts.length];
  }
  const code = String(raw.code || (10000 + index));
  const name = String(raw.name || 'Akun');
  const pos: ReportType = raw.pos === 'Lr' ? 'Lr' : 'Nrc';
  const sn: NormalBalance = raw.sn === 'Kr' ? 'Kr' : 'Db';
  const debetAwal = Number(raw.debetAwal ?? raw.debit ?? 0) || 0;
  const kreditAwal = Number(raw.kreditAwal ?? raw.credit ?? 0) || 0;
  const isHeader = raw.isHeader !== undefined ? Boolean(raw.isHeader) : raw.type === 'header';
  
  let category: AccountCategory = raw.category;
  let categoryName = raw.categoryName || '';
  
  const num = parseInt(code, 10);
  if (!category || typeof category !== 'string' || !category.includes('_')) {
    if (num < 11000) { category = 'HARTA_LANCAR'; categoryName = 'Harta Lancar'; }
    else if (num < 20000) { category = 'HARTA_TETAP'; categoryName = 'Harta Tetap'; }
    else if (num < 21000) { category = 'UTANG_LANCAR'; categoryName = 'Utang Lancar'; }
    else if (num < 30000) { category = 'UTANG_JANGKA_PANJANG'; categoryName = 'Utang Jangka Panjang'; }
    else if (num < 40000) { category = 'EKUITAS'; categoryName = 'Modal / Ekuitas'; }
    else if (num < 41000) { category = 'PENDAPATAN_OPERASIONAL'; categoryName = 'Pendapatan Operasional'; }
    else if (num < 50000) { category = 'PENDAPATAN_NON_OPERASIONAL'; categoryName = 'Pendapatan Non Operasional'; }
    else if (num < 60000) { category = 'BEBAN_OPERASIONAL'; categoryName = 'Beban Operasional'; }
    else { category = 'BEBAN_NON_OPERASIONAL'; categoryName = 'Beban Lain-lain'; }
  }

  let effectiveSn: NormalBalance = raw.sn === 'Kr' ? 'Kr' : 'Db';
  if (category === 'UTANG_LANCAR' || category === 'UTANG_JANGKA_PANJANG' || (num >= 20000 && num < 30000)) {
    effectiveSn = 'Kr';
  }

  return {
    id: raw.id || code,
    code,
    name,
    category,
    categoryName: categoryName || 'Akun',
    pos,
    sn: effectiveSn,
    debetAwal,
    kreditAwal,
    description: raw.description || '',
    isHeader
  };
}

function normalizeTransaction(raw: any, index: number): Transaction {
  if (!raw || typeof raw !== 'object') {
    return {
      id: `tx-empty-${index}`,
      date: new Date().toISOString().split('T')[0],
      refNumber: `JU-${index + 1}`,
      type: 'general',
      description: '',
      lines: [],
      totalDebit: 0,
      totalCredit: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      partner: '-'
    };
  }
  const rawLines = Array.isArray(raw.lines) ? raw.lines : Array.isArray(raw.items) ? raw.items : [];
  const lines = rawLines.map((l: any, lIdx: number) => ({
    id: l.id || `line-${lIdx}`,
    accountId: l.accountId || l.accountCode || '',
    accountCode: l.accountCode || '',
    accountName: l.accountName || '',
    debit: Number(l.debit) || 0,
    credit: Number(l.credit) || 0,
    memo: l.memo || ''
  }));

  const totalDebit = Number(raw.totalDebit) || lines.reduce((s: number, l: any) => s + l.debit, 0);
  const totalCredit = Number(raw.totalCredit) || lines.reduce((s: number, l: any) => s + l.credit, 0);

  return {
    id: raw.id || `tx-${Date.now()}-${index}`,
    date: raw.date || new Date().toISOString().split('T')[0],
    refNumber: raw.refNumber || raw.ref || `JU-${index + 1}`,
    type: raw.type || 'general',
    description: raw.description || '',
    lines,
    totalDebit,
    totalCredit,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
    partner: raw.partner || raw.contact || '-'
  };
}

export const AccountingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => isDemoModeActive());

  // 1. Initialize State with safe fallbacks and normalization
  const [accounts, setAccounts] = useState<Account[]>(() => {
    try {
      if (isDemoModeActive()) {
        const savedDemo = localStorage.getItem(DEMO_STORAGE_KEYS.ACCOUNTS);
        if (savedDemo) {
          const parsedDemo = JSON.parse(savedDemo);
          if (Array.isArray(parsedDemo) && parsedDemo.length > 0) {
            return parsedDemo.map((acc, idx) => normalizeAccount(acc, idx)).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
          }
        }
        return createDemoAccounts();
      }
      const dummyCleared = localStorage.getItem('sikeu_mock_cleared_v1');
      const saved = localStorage.getItem(STORAGE_KEYS.ACCOUNTS) || localStorage.getItem('sikeu_coa_v3');
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const list = parsed
            .map((acc, idx) => {
              const item = normalizeAccount(acc, idx);
              // Clean out dummy initial balances if previously saved from old templates
              if (!dummyCleared && ['10001', '10003', '30000', '40005', '50001'].includes(item.code)) {
                item.debetAwal = 0;
                item.kreditAwal = 0;
              }
              return item;
            })
            .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

          if (!dummyCleared) {
            localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(list));
            localStorage.setItem('sikeu_coa_v3', JSON.stringify(list));
          }
          return list;
        }
      }
    } catch (e) {
      console.error('Failed to load accounts from storage:', e);
    }
    return defaultAccounts.slice().sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      if (isDemoModeActive()) {
        const savedDemo = localStorage.getItem(DEMO_STORAGE_KEYS.TRANSACTIONS);
        if (savedDemo) {
          const parsedDemo = JSON.parse(savedDemo);
          if (Array.isArray(parsedDemo)) return parsedDemo;
        }
        return createDemoTransactions();
      }
      const dummyCleared = localStorage.getItem('sikeu_mock_cleared_v1');
      const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || localStorage.getItem('sikeu_transactions_v3');
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Filter out dummy template transactions
          const filtered = parsed
            .filter((trx: any) => {
              if (!trx) return false;
              const id = String(trx.id || '');
              const ref = String(trx.refNumber || trx.ref || '');
              const desc = String(trx.description || '');
              if (id.startsWith('trx_00') || ['BKM-001', 'BKM-002', 'BKK-001', 'BKK-002', 'BM-001'].includes(ref)) {
                return false;
              }
              if (desc.includes('Penerimaan pendapatan jasa produksi video') || desc.includes('Pembayaran beban listrik, air, dan internet kantor')) {
                return false;
              }
              return true;
            })
            .map((trx, idx) => normalizeTransaction(trx, idx));

          if (!dummyCleared) {
            localStorage.setItem('sikeu_mock_cleared_v1', 'true');
            localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(filtered));
          }
          return filtered;
        }
      }
      localStorage.setItem('sikeu_mock_cleared_v1', 'true');
    } catch (e) {
      console.error('Failed to load transactions from storage:', e);
    }
    return defaultTransactions;
  });

  const [settings, setSettings] = useState<CompanySettings>(() => {
    try {
      if (isDemoModeActive()) {
        const savedDemo = localStorage.getItem(DEMO_STORAGE_KEYS.SETTINGS);
        if (savedDemo) {
          const parsedDemo = JSON.parse(savedDemo);
          if (parsedDemo && typeof parsedDemo === 'object') return { ...DEMO_COMPANY_SETTINGS, ...parsedDemo };
        }
        return DEMO_COMPANY_SETTINGS;
      }
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS) || localStorage.getItem('sikeu_company_v3');
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const loaded = { ...initialCompanySettings, ...parsed };
          if (loaded.accountantName === 'Chief Financial Officer' || !loaded.accountantName) {
            loaded.accountantName = 'Direktur Keuangan';
          }
          // Self-heal fiscalYear if fiscalPeriod specifies a 4-digit year (e.g. "Oktober 2026")
          const yearMatch = loaded.fiscalPeriod?.match(/\b(20\d\d)\b/);
          if (yearMatch) {
            loaded.fiscalYear = parseInt(yearMatch[1], 10);
          }
          return loaded;
        }
      }
    } catch (e) {
      console.error('Failed to load settings from storage:', e);
    }
    return initialCompanySettings;
  });

  const [contacts, setContacts] = useState<Contact[]>(() => {
    try {
      if (isDemoModeActive()) {
        const savedDemo = localStorage.getItem(DEMO_STORAGE_KEYS.CONTACTS);
        if (savedDemo) {
          const parsedDemo = JSON.parse(savedDemo);
          if (Array.isArray(parsedDemo)) return parsedDemo;
        }
        return createDemoContacts();
      }
      const saved = localStorage.getItem(STORAGE_KEYS.CONTACTS) || localStorage.getItem('sikeu_contacts_v3');
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Failed to load contacts:', e);
    }
    return DEFAULT_CONTACTS;
  });

  const [users, setUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USERS) || localStorage.getItem('sikeu_users_v3');
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (!parsed.some(u => u && (u.username === 'admin' || u.username === 'administrator'))) {
            parsed.unshift(DEFAULT_SUPERADMIN);
          }
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load users:', e);
    }
    return [DEFAULT_SUPERADMIN];
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      if (isDemoModeActive()) {
        return DEMO_USER;
      }
      const saved = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && parsed.username) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load current session:', e);
    }
    return null;
  });

  const [securityPin, setSecurityPin] = useState<string>(() => {
    if (isDemoModeActive()) return localStorage.getItem(STORAGE_KEYS.PIN) || 'DEMO';
    return '';
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    try {
      if (isDemoModeActive()) {
        const savedDemo = localStorage.getItem(DEMO_STORAGE_KEYS.LOGS);
        if (savedDemo) return JSON.parse(savedDemo);
        return createDemoInitialLogs();
      }
      const saved = localStorage.getItem(STORAGE_KEYS.LOGS) || localStorage.getItem('sikeu_activity_logs_v3');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load activity logs:', e);
    }
    return [
      {
        id: "log-init",
        timestamp: new Date().toLocaleString("id-ID", { dateStyle: "short", timeStyle: "medium" }),
        username: "admin",
        fullName: "Administrator",
        position: "Administrator Sistem",
        action: "Inisialisasi Sistem",
        detail: "Sistem SPECTRA Accurate Edition aktif dan tersinkronisasi."
      }
    ];
  });

  const [complaints, setComplaints] = useState<Complaint[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.COMPLAINTS) || localStorage.getItem('sikeu_complaints_v3');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load complaints:', e);
    }
    return [];
  });

  const [fiscalState, setFiscalState] = useState<FiscalState>(() => {
    try {
      const saved = localStorage.getItem(activeStorageKey(STORAGE_KEYS.FISCAL));
      if (saved && saved !== 'null' && saved !== 'undefined') {
        const parsed = JSON.parse(saved);
        return {
          overrides: parsed.overrides || {},
          customAdjustments: Array.isArray(parsed.customAdjustments) ? parsed.customAdjustments : [],
          regime: parsed.regime || 'pasal31e',
          lossCarryForward: Number(parsed.lossCarryForward) || 0,
          prepaidTaxCredits: Number(parsed.prepaidTaxCredits) || 0
        };
      }
    } catch (e) {
      console.warn('Failed to load fiscal reconciliation state:', e);
    }
    return DEFAULT_FISCAL_STATE;
  });

  const [supabaseConfig, setSupabaseConfigState] = useState<SupabaseConfig>(() => getSupabaseConfig());
  const resetGenerationRef = useRef<number>(0);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    const sbConfig = getSupabaseConfig();
    return {
      isLive: true,
      lastSyncedAt: new Date(),
      statusText: sbConfig.isConfigured ? 'Tersinkron Supabase Cloud' : 'Tersinkron Cloud Online (Real-time)',
      source: 'SPECTRA Cloud Engine (Vercel Production, Supabase & Convex Ready)',
      convexConnected: !!import.meta.env.VITE_CONVEX_URL,
      supabaseConnected: sbConfig.isConfigured,
      supabaseUrl: sbConfig.url
    };
  });

  // 2. Broadcast Channel for Real-time multi-tab synchronization
  const broadcastChannel = useMemo(() => {
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        return new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      }
    } catch (e) {
      console.warn('BroadcastChannel not supported:', e);
    }
    return null;
  }, []);

  const broadcastChange = useCallback((type: string, payload: any) => {
    if (isDemoModeActive()) {
      setSyncStatus(prev => ({
        ...prev,
        lastSyncedAt: new Date(),
        statusText: 'Simulasi Demo Terisolasi'
      }));
      return;
    }
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({ type, payload, timestamp: Date.now() });
      } catch (e) {
        console.error('Broadcast message failed:', e);
      }
    }
    setSyncStatus(prev => ({
      ...prev,
      lastSyncedAt: new Date(),
      statusText: 'Tersinkron Otomatis'
    }));
  }, [broadcastChannel]);

  // Listen to remote changes from other browser tabs
  useEffect(() => {
    if (!broadcastChannel) return;

    const handleMessage = (event: MessageEvent) => {
      if (isDemoModeActive()) return;
      const { type, payload } = event.data || {};
      if (type === 'ACCOUNTS' && Array.isArray(payload)) {
        setAccounts(payload);
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(payload));
      } else if (type === 'TRANSACTIONS' && Array.isArray(payload)) {
        setTransactions(payload);
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(payload));
      } else if (type === 'SETTINGS' && payload) {
        setSettings(payload);
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(payload));
      } else if (type === 'USERS' && Array.isArray(payload)) {
        setUsers(payload);
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(payload));
      } else if (type === 'LOGS' && Array.isArray(payload)) {
        setActivityLogs(payload);
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(payload));
      } else if (type === 'COMPLAINTS' && Array.isArray(payload)) {
        setComplaints(payload);
        localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(payload));
      } else if (type === 'CONTACTS' && Array.isArray(payload)) {
        setContacts(payload);
        localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(payload));
      } else if (type === 'FISCAL_STATE' && payload) {
        setFiscalState(payload);
        localStorage.setItem(STORAGE_KEYS.FISCAL, JSON.stringify(payload));
      } else if (type === 'RESET_FULL') {
        const msgEpoch = Number(event.data?.timestamp) || Date.now();
        resetGenerationRef.current += 1;
        markLocalResetEpoch(msgEpoch);
        setTransactions([]);
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
        localStorage.setItem('sikeu_transactions_v3', JSON.stringify([]));
        localStorage.setItem('sikeu_transactions', JSON.stringify([]));
        localStorage.setItem('sikeu_mock_cleared_v1', 'true');
        localStorage.removeItem(SPECTRA_DELETED_TOMBSTONES_KEY);
        setFiscalState(DEFAULT_FISCAL_STATE);
        localStorage.removeItem(STORAGE_KEYS.FISCAL);
        if (payload?.accounts) {
          setAccounts(payload.accounts);
          localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(payload.accounts));
          localStorage.setItem('sikeu_coa_v3', JSON.stringify(payload.accounts));
          localStorage.setItem('sikeu_accounts_v3', JSON.stringify(payload.accounts));
        }
        if (payload?.contacts) {
          setContacts(payload.contacts);
          localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(payload.contacts));
          localStorage.setItem('sikeu_contacts_v3', JSON.stringify(payload.contacts));
        }
        resetAutoRecordState().catch(console.error);
      } else if (type === 'ALL' && payload) {
        if (payload.accounts) {
          setAccounts(payload.accounts);
          localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(payload.accounts));
        }
        if (payload.transactions) {
          setTransactions(payload.transactions);
          localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(payload.transactions));
        }
        if (payload.contacts) {
          setContacts(payload.contacts);
          localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(payload.contacts));
        }
        if (payload.settings) {
          setSettings(payload.settings);
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(payload.settings));
        }
      }
      setSyncStatus(prev => ({
        ...prev,
        lastSyncedAt: new Date(),
        statusText: 'Diperbarui dari sesi lain'
      }));
    };

    broadcastChannel.addEventListener('message', handleMessage);
    return () => {
      broadcastChannel.removeEventListener('message', handleMessage);
    };
  }, [broadcastChannel]);

  // Ensure local accounts are always sorted by code ascending (1xxxx to 5xxxx)
  useEffect(() => {
    setAccounts(prev => {
      const isOutOfOrder = prev.some((acc, idx) => idx > 0 && acc.code.localeCompare(prev[idx - 1].code, undefined, { numeric: true }) < 0);
      if (isOutOfOrder) {
        const sorted = [...prev].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
        localStorage.setItem(activeStorageKey(STORAGE_KEYS.ACCOUNTS), JSON.stringify(sorted));
        return sorted;
      }
      return prev;
    });
  }, []);

  // 2B. Sinkronisasi Branding Publik Login/Booting dari Server (sebelum login & saat logout/keluar Demo)
  useEffect(() => {
    if (isDemoModeActive() || isDemoMode || currentUser) return;
    if (typeof window === 'undefined') return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/system/branding', {
          method: 'GET',
          cache: 'no-store'
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json') || cancelled || isDemoModeActive()) return;
        const json = await res.json();
        const branding = json?.branding;
        if (!branding || typeof branding !== 'object' || cancelled || isDemoModeActive()) return;

        setSettings(prev => {
          const merged: CompanySettings = {
            ...prev,
            companyName: branding.companyName || prev.companyName,
            loginBgImage: branding.loginBgImage ?? prev.loginBgImage,
            loginQuote: branding.loginQuote ?? prev.loginQuote,
            loginSubtitle: branding.loginSubtitle ?? prev.loginSubtitle,
            loginOverlayDarkness: branding.loginOverlayDarkness ?? prev.loginOverlayDarkness,
            loginBgPosX: branding.loginBgPosX ?? prev.loginBgPosX,
            loginBgPosY: branding.loginBgPosY ?? prev.loginBgPosY,
            loginBgZoom: branding.loginBgZoom ?? prev.loginBgZoom,
            bootingBgImage: branding.bootingBgImage ?? prev.bootingBgImage,
            bootingOverlayDarkness: branding.bootingOverlayDarkness ?? prev.bootingOverlayDarkness,
            bootingBgPosX: branding.bootingBgPosX ?? prev.bootingBgPosX,
            bootingBgPosY: branding.bootingBgPosY ?? prev.bootingBgPosY,
            bootingBgZoom: branding.bootingBgZoom ?? prev.bootingBgZoom,
            loginLogoUrl: branding.loginLogoUrl ?? prev.loginLogoUrl,
            loginLogoHeight: branding.loginLogoHeight ?? prev.loginLogoHeight
          };
          try {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      } catch {
        // Fallback aman ke localStorage / defaultAccounts jika offline
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser, isDemoMode]);

  // 3. Automatic Initial Sync from Supabase Cloud after authentication (With Non-Destructive Auto-Preservation)
  useEffect(() => {
    if (isDemoModeActive() || isDemoMode || !currentUser) return;
    let isCancelled = false;
    const fetchCloudData = async () => {
      if (isDemoModeActive() || !currentUser) return;
      const cfg = getSupabaseConfig();
      if (!cfg.isConfigured) return;
      const startResetGen = resetGenerationRef.current;
      try {
        const res = await syncPullAllFromSupabase();
        if (isCancelled || resetGenerationRef.current !== startResetGen) return;
        if (res.success && res.data) {
          const cloudLastResetAt = Number(res.data.lastResetAt) || 0;
          const localResetEpoch = Number(localStorage.getItem(SPECTRA_RESET_EPOCH_KEY) || '0') || 0;
          const localLastWriteAt = Number(localStorage.getItem(SPECTRA_LAST_LOCAL_WRITE_AT_KEY) || '0') || 0;
          const cloudAccountsRaw = Array.isArray(res.data.accounts) ? res.data.accounts : [];
          const cloudTxRaw = Array.isArray(res.data.transactions) ? res.data.transactions : [];
          const cloudHasAnyBalances = cloudAccountsRaw.some(a => (Number(a.debetAwal) || 0) > 0 || (Number(a.kreditAwal) || 0) > 0);

          // ANTI-RESURRECTION GUARD: Jika Cloud memiliki epoch Reset atomik lebih baru daripada cache perangkat ini
          if (cloudLastResetAt > localResetEpoch) {
            markLocalResetEpoch(cloudLastResetAt);
            localStorage.setItem('sikeu_mock_cleared_v1', 'true');
            localStorage.removeItem(SPECTRA_DELETED_TOMBSTONES_KEY);
            setFiscalState(DEFAULT_FISCAL_STATE);
            localStorage.removeItem(STORAGE_KEYS.FISCAL);
            await resetAutoRecordState();

            if (cloudTxRaw.length === 0 && !cloudHasAnyBalances) {
              const zeroedLocalAccounts = (cloudAccountsRaw.length > 0 ? cloudAccountsRaw : defaultAccounts)
                .map(a => ({ ...a, debetAwal: 0, kreditAwal: 0 }))
                .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
              const zeroedLocalContacts = (Array.isArray(res.data.contacts) ? res.data.contacts : DEFAULT_CONTACTS)
                .map(c => ({ ...c, balance: 0 }));

              setTransactions([]);
              setAccounts(zeroedLocalAccounts);
              setContacts(zeroedLocalContacts);
              localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
              localStorage.setItem('sikeu_transactions_v3', JSON.stringify([]));
              localStorage.setItem('sikeu_transactions', JSON.stringify([]));
              localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(zeroedLocalAccounts));
              localStorage.setItem('sikeu_coa_v3', JSON.stringify(zeroedLocalAccounts));
              localStorage.setItem('sikeu_accounts_v3', JSON.stringify(zeroedLocalAccounts));
              localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(zeroedLocalContacts));
              localStorage.setItem('sikeu_contacts_v3', JSON.stringify(zeroedLocalContacts));
              return;
            }
          }

          // A. Accounts Smart Sync (Protects User's Entered Initial Balances)
          if (res.data.accounts && res.data.accounts.length > 0) {
            const cloudAccounts = res.data.accounts.slice().sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
            setAccounts(prevLocal => {
              const localHasBalances = prevLocal.some(a => (Number(a.debetAwal) || 0) > 0 || (Number(a.kreditAwal) || 0) > 0);
              const cloudHasBalances = cloudAccounts.some(a => (Number(a.debetAwal) || 0) > 0 || (Number(a.kreditAwal) || 0) > 0);

              if (cloudLastResetAt > localResetEpoch) {
                try { localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(cloudAccounts)); } catch (e) {}
                return cloudAccounts;
              }

              // CASE 1: Local user has entered initial balances, but cloud has 0 balances!
              // Hanya unggah jika TIDAK ada reset Cloud lebih baru yang membatalkan saldo lokal
              if (localHasBalances && !cloudHasBalances && cloudLastResetAt <= localLastWriteAt) {
                console.log('[Auto-Sync] Mempertahankan saldo akun lokal pengguna dan mengunggah otomatis ke Cloud...');
                pushMultipleAccountsToSupabase(prevLocal);
                return prevLocal;
              }

              // CASE 2: Merge if both have data
              if (localHasBalances && cloudHasBalances) {
                const merged = cloudAccounts.map(ca => {
                  const localMatch = prevLocal.find(la => la.code === ca.code);
                  if (localMatch && (!ca.debetAwal && !ca.kreditAwal) && (localMatch.debetAwal || localMatch.kreditAwal)) {
                    return { ...ca, debetAwal: localMatch.debetAwal, kreditAwal: localMatch.kreditAwal };
                  }
                  return ca;
                });
                try { localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(merged)); } catch (e) {}
                return merged;
              }

              // CASE 3: Standard cloud sync
              try { localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(cloudAccounts)); } catch (e) {}
              return cloudAccounts;
            });
          }

          // B. Transactions Smart Sync dengan Resolusi Konflik (Timestamp-Based)
          if (Array.isArray(res.data.transactions)) {
            const cloudTx = res.data.transactions;
            setTransactions(prevLocal => {
              if (prevLocal.length === 0 || cloudLastResetAt > localResetEpoch) {
                try { localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(cloudTx)); } catch (e) {}
                return cloudTx;
              }

              // Peta transaksi berdasarkan ID
              const cloudMap = new Map(cloudTx.map(t => [t.id, t]));
              const localMap = new Map(prevLocal.map(t => [t.id, t]));
              const merged: Transaction[] = [];

              // Transaksi dari cloud
              cloudTx.forEach(ct => {
                const lt = localMap.get(ct.id);
                if (!lt) {
                  merged.push(ct);
                } else {
                  // Bandingkan timestamp updatedAt
                  const cloudTime = Number(ct.updatedAt) || 0;
                  const localTime = Number(lt.updatedAt) || 0;
                  if (cloudTime >= localTime) {
                    // Cloud lebih baru atau sama: gunakan cloud
                    merged.push(ct);
                  } else {
                    // Local lebih baru: pertahankan local dan push ke cloud
                    merged.push(lt);
                    pushTransactionToSupabase(lt, true).catch(console.error);
                  }
                }
              });

              // Transaksi lokal yang belum ada di cloud (dengan proteksi tombstone anti-resurrection)
              const tombstones = getDeletedTxTombstones();
              prevLocal.forEach(lt => {
                // 1. Jika transaksi telah dihapus (tombstone), jangan dibangkitkan kembali!
                if (tombstones.has(lt.id)) {
                  return;
                }
                // 2. Jika tidak ada di cloud, hanya sinkronkan jika memang draft offline baru (isPendingSync)
                if (!cloudMap.has(lt.id)) {
                  if ((lt as any).isPendingSync) {
                    merged.push(lt);
                    pushTransactionToSupabase(lt, false).catch(console.error);
                  }
                }
              });

              try { localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(merged)); } catch (e) {}
              return merged;
            });
          }

          // C. Contacts Smart Sync
          if (res.data.contacts && res.data.contacts.length > 0) {
            setContacts(res.data.contacts);
            try { localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(res.data.contacts)); } catch (e) {}
          }

          // D. Settings Smart Sync (Protects Custom Backgrounds & Logos)
          if (res.data.settings) {
            const cloudSettings = res.data.settings;
            setSettings(prevLocal => {
              const merged = { ...cloudSettings, ...prevLocal };
              if (cloudSettings.loginBgImage && cloudSettings.loginBgImage.trim() !== '') {
                merged.loginBgImage = cloudSettings.loginBgImage;
              }
              if (cloudSettings.bootingBgImage && cloudSettings.bootingBgImage.trim() !== '') {
                merged.bootingBgImage = cloudSettings.bootingBgImage;
              }
              if (cloudSettings.bootingOverlayDarkness) {
                merged.bootingOverlayDarkness = cloudSettings.bootingOverlayDarkness;
              }
              if (cloudSettings.bootingBgPosX !== undefined) {
                merged.bootingBgPosX = cloudSettings.bootingBgPosX;
              }
              if (cloudSettings.bootingBgPosY !== undefined) {
                merged.bootingBgPosY = cloudSettings.bootingBgPosY;
              }
              if (cloudSettings.bootingBgZoom !== undefined) {
                merged.bootingBgZoom = cloudSettings.bootingBgZoom;
              }
              if (cloudSettings.loginLogoUrl && cloudSettings.loginLogoUrl.trim() !== '') {
                merged.loginLogoUrl = cloudSettings.loginLogoUrl;
              }
              try { localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged)); } catch (e) {}
              return merged;
            });
          }

          setSyncStatus(prev => ({
            ...prev,
            lastSyncedAt: new Date(),
            statusText: 'Data tersinkron otomatis dari Supabase Cloud'
          }));
        }
      } catch (e) {
        console.warn('Initial cloud sync warning:', e);
      }
    };
    fetchCloudData();
    return () => { isCancelled = true; };
  }, [currentUser?.username, isDemoMode]);

  // Helper to log activities
  const logActivity = useCallback((action: string, detail: string) => {
    const newLog: ActivityLog = {
      id: "log-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toLocaleString("id-ID", { dateStyle: "short", timeStyle: "medium" }),
      username: currentUser ? currentUser.username : "admin",
      fullName: currentUser ? currentUser.fullName : "Administrator",
      position: currentUser ? currentUser.position : "Administrator Sistem",
      action,
      detail
    };
    setActivityLogs(prev => {
      const updated = [newLog, ...prev.slice(0, 499)];
      localStorage.setItem(activeStorageKey(STORAGE_KEYS.LOGS), JSON.stringify(updated));
      broadcastChange('LOGS', updated);
      return updated;
    });
  }, [currentUser, broadcastChange]);

  // Transaction CRUD
  const getNextRefNumber = useCallback((type: TransactionType) => {
    const prefix = 
      type === 'adjustment' ? 'AP-' :
      type === 'cash_in' ? 'KM-' :
      type === 'cash_out' ? 'KK-' :
      type === 'sales' ? 'FP-' :
      type === 'purchase' ? 'FB-' : 'JU-';
    
    // Cari angka terbesar dari seluruh transaksi yang memiliki prefix yang sama (kebal tabrakan paralel)
    let maxNum = 0;
    const escapedPrefix = prefix.replace('-', '\\-');
    const regex = new RegExp(`^${escapedPrefix}(\\d+)`, 'i');
    transactions.forEach(t => {
      const match = (t.refNumber || '').match(regex);
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxNum) maxNum = val;
      }
    });
    const nextNum = maxNum + 1;
    return `${prefix}${nextNum}`;
  }, [transactions]);

  const addTransaction = useCallback(async (trx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<{ success: boolean; transaction?: Transaction; error?: string }> => {
    // 1. Validasi persamaan debit-kredit
    const diff = Math.abs((Number(trx.totalDebit) || 0) - (Number(trx.totalCredit) || 0));
    if (diff > 0.01) {
      return {
        success: false,
        error: `Transaksi tidak seimbang: Total Debit (Rp ${Number(trx.totalDebit || 0).toLocaleString('id-ID')}) tidak sama dengan Total Kredit (Rp ${Number(trx.totalCredit || 0).toLocaleString('id-ID')}).`
      };
    }

    if (!trx.lines || trx.lines.length < 2) {
      return {
        success: false,
        error: 'Transaksi akuntansi wajib memiliki minimal 2 baris jurnal berpasangan.'
      };
    }

    // 2. Tentukan nomor referensi yang unik & tolak duplikasi
    let finalRefNumber = (trx.refNumber || '').trim();
    if (!finalRefNumber) {
      finalRefNumber = getNextRefNumber(trx.type || 'general');
    } else {
      // Tolak jika transaksi dengan nomor referensi yang sama sudah ada di pembukuan
      const isDuplicate = transactions.some(
        t => t.refNumber && t.refNumber.trim().toLowerCase() === finalRefNumber.toLowerCase()
      );
      if (isDuplicate) {
        return {
          success: false,
          error: `Transaksi dengan nomor referensi/berkas "${finalRefNumber}" sudah terdaftar dalam pembukuan. Duplikasi transaksi ditolak.`
        };
      }
    }

    const newTx: Transaction = {
      ...trx,
      refNumber: finalRefNumber,
      id: 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      type: trx.type || 'general',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    try {
      const demoActive = isDemoModeActive();
      // 3. Simpan jurnal melalui operasi asynchronous yang menunggu konfirmasi commit backend (dilewati pada Demo Mode)
      if (!demoActive) {
        await pushTransactionToSupabase(newTx, false);
      }

      // 4. Status BERHASIL hanya setelah database mengonfirmasi commit (atau Demo Sandbox lokal)
      if (!demoActive) markLocalDataWrite();
      setTransactions(prev => {
        const exists = prev.some(t => t.id === newTx.id);
        const updated = exists ? prev.map(t => t.id === newTx.id ? newTx : t) : [...prev, newTx];
        try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.TRANSACTIONS), JSON.stringify(updated)); } catch (e) {
          console.error('[StorageError] Gagal menyimpan transaksi ke localStorage:', e);
        }
        broadcastChange('TRANSACTIONS', updated);
        return updated;
      });

      logActivity('Input Jurnal', `${demoActive ? '[DEMO] ' : ''}Transaksi ${newTx.refNumber} (${newTx.type}): ${newTx.description} - Rp ${newTx.totalDebit.toLocaleString('id-ID')}`);
      return { success: true, transaction: newTx };
    } catch (err: any) {
      console.error('[TransactionSaveError] Gagal menyimpan transaksi:', err?.message || err);
      return {
        success: false,
        error: err?.message || 'Gagal menyimpan transaksi ke database cloud.'
      };
    }
  }, [getNextRefNumber, broadcastChange, logActivity]);

  const updateTransaction = useCallback(async (id: string, trx: Partial<Transaction>): Promise<{ success: boolean; transaction?: Transaction; error?: string }> => {
    const existing = transactions.find(t => t.id === id);
    if (!existing) {
      return { success: false, error: `Transaksi dengan ID ${id} tidak ditemukan.` };
    }

    const merged: Transaction = {
      ...existing,
      ...trx,
      updatedAt: Date.now()
    };

    const diff = Math.abs((Number(merged.totalDebit) || 0) - (Number(merged.totalCredit) || 0));
    if (diff > 0.01) {
      return {
        success: false,
        error: `Transaksi tidak seimbang: Total Debit tidak sama dengan Total Kredit.`
      };
    }

    try {
      const demoActive = isDemoModeActive();
      if (!demoActive) {
        await pushTransactionToSupabase(merged, true, existing.updatedAt);
      }

      setTransactions(prev => {
        const updated = prev.map(t => t.id === id ? merged : t);
        try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.TRANSACTIONS), JSON.stringify(updated)); } catch (e) {
          console.error('[StorageError] Gagal menyimpan transaksi ke localStorage:', e);
        }
        broadcastChange('TRANSACTIONS', updated);
        return updated;
      });

      logActivity('Edit Jurnal', `${demoActive ? '[DEMO] ' : ''}Memperbarui transaksi ID: ${id} (${merged.refNumber})`);
      return { success: true, transaction: merged };
    } catch (err: any) {
      console.error('[TransactionUpdateError] Gagal memperbarui transaksi:', err?.message || err);
      return {
        success: false,
        error: err?.message || 'Gagal memperbarui transaksi ke database cloud.'
      };
    }
  }, [transactions, broadcastChange, logActivity]);

  const deleteTransaction = useCallback(async (id: string): Promise<{ success: boolean; error?: string }> => {
    const target = transactions.find(t => t.id === id);
    try {
      const demoActive = isDemoModeActive();
      if (!demoActive) {
        await deleteTransactionFromSupabase(id);
        recordDeletedTxTombstone(id);
      }

      setTransactions(prev => {
        const updated = prev.filter(t => t.id !== id);
        try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.TRANSACTIONS), JSON.stringify(updated)); } catch (e) {
          console.error('[StorageError] Gagal menyimpan transaksi ke localStorage:', e);
        }
        broadcastChange('TRANSACTIONS', updated);
        return updated;
      });

      logActivity('Hapus Jurnal', `${demoActive ? '[DEMO] ' : ''}Menghapus transaksi: ${target?.refNumber || id} (${target?.description || ''})`);
      return { success: true };
    } catch (err: any) {
      console.error('[TransactionDeleteError] Gagal menghapus transaksi:', err?.message || err);
      return {
        success: false,
        error: err?.message || 'Gagal menghapus transaksi dari database cloud.'
      };
    }
  }, [transactions, broadcastChange, logActivity]);

  // Account CRUD (With Real-Time Supabase Auto-Save)
  const addAccount = useCallback((acc: Omit<Account, 'id'>): Account => {
    const newAcc: Account = {
      ...acc,
      id: 'acc-' + acc.code
    };
    setAccounts(prev => {
      const updated = [...prev, newAcc].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
      try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.ACCOUNTS), JSON.stringify(updated)); } catch (e) {}
      broadcastChange('ACCOUNTS', updated);
      return updated;
    });
    // Auto-save new account to Supabase Cloud (skip in Demo Mode)
    if (!isDemoModeActive()) {
      pushAccountToSupabase(newAcc);
    }
    logActivity('Tambah Akun', `Menambah akun baru: ${newAcc.code} - ${newAcc.name}`);
    return newAcc;
  }, [broadcastChange, logActivity]);

  const updateAccount = useCallback((id: string, acc: Partial<Account>) => {
    let targetAcc: Account | undefined;
    setAccounts(prev => {
      const updated = prev
        .map(a => {
          if (a.id === id) {
            targetAcc = { ...a, ...acc };
            return targetAcc;
          }
          return a;
        })
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
      try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.ACCOUNTS), JSON.stringify(updated)); } catch (e) {}
      broadcastChange('ACCOUNTS', updated);
      return updated;
    });
    // Auto-save updated account & balances to Supabase Cloud (skip in Demo Mode)
    if (targetAcc && !isDemoModeActive()) {
      pushAccountToSupabase(targetAcc);
    }
    logActivity('Edit Akun', `Memperbarui akun ID: ${id}`);
  }, [broadcastChange, logActivity]);

  const deleteAccount = useCallback((id: string): { success: boolean; message?: string } => {
    const target = accounts.find(a => a.id === id);
    if (!target) return { success: false, message: 'Akun tidak ditemukan' };

    // Check if account has transactions
    const hasTransactions = transactions.some(t => 
      t.lines.some(l => l.accountId === id || l.accountCode === target.code)
    );
    if (hasTransactions) {
      return { success: false, message: `Akun ${target.code} - ${target.name} tidak dapat dihapus karena sudah memiliki riwayat mutasi jurnal!` };
    }

    setAccounts(prev => {
      const updated = prev.filter(a => a.id !== id);
      try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.ACCOUNTS), JSON.stringify(updated)); } catch (e) {}
      broadcastChange('ACCOUNTS', updated);
      return updated;
    });
    // Auto-delete from Supabase Cloud (skip in Demo Mode)
    if (!isDemoModeActive()) {
      deleteAccountFromSupabase(id);
    }
    logActivity('Hapus Akun', `Menghapus akun: ${target.code} - ${target.name}`);
    return { success: true };
  }, [accounts, transactions, broadcastChange, logActivity]);

  const batchUpdateAccounts = useCallback(async (updatedList: Account[]): Promise<void> => {
    const sorted = [...updatedList].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
    setAccounts(sorted);
    try { localStorage.setItem(activeStorageKey(STORAGE_KEYS.ACCOUNTS), JSON.stringify(sorted)); } catch (e) {}
    broadcastChange('ACCOUNTS', sorted);
    if (!isDemoModeActive()) {
      await pushMultipleAccountsToSupabase(sorted);
    }
    logActivity('Batch Update Akun', `Memperbarui massal ${sorted.length} akun dan saldo`);
  }, [broadcastChange, logActivity]);

  // Settings & Reset (With Safe Storage Quota Handling & Real-time Auto-Save)
  const updateSettings = useCallback((newSettings: Partial<CompanySettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      // Keep fiscalYear in sync with fiscalPeriod if it contains a 4-digit year
      const yearMatch = updated.fiscalPeriod?.match(/\b(20\d\d)\b/);
      if (yearMatch) {
        updated.fiscalYear = parseInt(yearMatch[1], 10);
      }
      try {
        localStorage.setItem(activeStorageKey(STORAGE_KEYS.SETTINGS), JSON.stringify(updated));
      } catch (storageErr) {
        console.warn('LocalStorage quota warning for settings, pushing to cloud directly:', storageErr);
      }
      broadcastChange('SETTINGS', updated);
      // Auto-sync company settings to Supabase in background (skip in Demo Mode)
      if (!isDemoModeActive()) {
        pushSettingsToSupabase(updated);
      }
      return updated;
    });
    logActivity('Pengaturan Perusahaan', 'Memperbarui profil atau konfigurasi entitas');
  }, [broadcastChange, logActivity]);

  const reloadDemoSampleData = useCallback(() => {
    setDemoModeActive(true);
    setIsDemoMode(true);
    const seeded = initializeDemoStorage(true);
    localStorage.setItem(DEMO_STORAGE_KEYS.DOC_SEQ, '0');
    localStorage.removeItem(DEMO_STORAGE_KEYS.RECEIPTS);
    localStorage.removeItem(DEMO_STORAGE_KEYS.PENDING_DRAFT);
    localStorage.removeItem('spectra_demo_fiscal_v1');

    setAccounts(seeded.accounts);
    setTransactions(seeded.transactions);
    setContacts(seeded.contacts);
    setSettings(seeded.settings);
    setActivityLogs(seeded.logs);
    setFiscalState(DEFAULT_FISCAL_STATE);
    setCurrentUser(DEMO_USER);
    setSyncStatus({
      isLive: true,
      lastSyncedAt: new Date(),
      statusText: 'Data Contoh Demo Dimuat Ulang',
      source: 'SPECTRA Client Demo Sandbox (100% Terisolasi)',
      convexConnected: false,
      supabaseConnected: false
    });
  }, []);

  const enterDemoMode = useCallback((): User => {
    reloadDemoSampleData();
    return DEMO_USER;
  }, [reloadDemoSampleData]);

  const resetDemoData = useCallback(async () => {
    const prevTxCount = transactions.length;
    const zeroedAccounts = accounts.map(a => ({
      ...a,
      debetAwal: 0,
      kreditAwal: 0
    }));
    const zeroedContacts = contacts.map(c => ({
      ...c,
      balance: 0
    }));

    setTransactions([]);
    setAccounts(zeroedAccounts);
    setContacts(zeroedContacts);
    setFiscalState(DEFAULT_FISCAL_STATE);

    try {
      localStorage.setItem(DEMO_STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
      localStorage.setItem(DEMO_STORAGE_KEYS.ACCOUNTS, JSON.stringify(zeroedAccounts));
      localStorage.setItem(DEMO_STORAGE_KEYS.CONTACTS, JSON.stringify(zeroedContacts));
      localStorage.removeItem('spectra_demo_fiscal_v1');
    } catch {}

    await resetAutoRecordState();

    const demoResetLog: ActivityLog = {
      id: 'log-demo-reset-' + Date.now(),
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' }),
      username: DEMO_USER.username,
      fullName: DEMO_USER.fullName,
      position: DEMO_USER.position,
      action: 'Reset Data Demo',
      detail: `Berhasil mengosongkan ${prevTxCount} transaksi simulasi & menolkan saldo demo tanpa menyentuh Production.`
    };
    setActivityLogs(prev => {
      const updated = [demoResetLog, ...prev.slice(0, 100)];
      try { localStorage.setItem(DEMO_STORAGE_KEYS.LOGS, JSON.stringify(updated)); } catch {}
      return updated;
    });

    return {
      success: true,
      status: 'SUCCESS' as const,
      message: 'SUKSES (Mode Demo): Seluruh data simulasi dibersihkan (0 transaksi, saldo Rp 0, kode berkas BT/0001/). Data perusahaan Production tetap aman 100%.',
      deletedTransactionsCount: prevTxCount,
      spreadsheetReset: true
    };
  }, [accounts, contacts, transactions.length]);

  const exitDemoMode = useCallback(async () => {
    clearDemoWorkspaceData();
    setDemoModeActive(false);
    setIsDemoMode(false);
    setCurrentUser(null);
    sessionStorage.removeItem(STORAGE_KEYS.SESSION);
    localStorage.removeItem(STORAGE_KEYS.SESSION);

    try {
      const savedAcc = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
      const parsedAcc = savedAcc ? JSON.parse(savedAcc) : defaultAccounts;
      setAccounts(Array.isArray(parsedAcc) && parsedAcc.length > 0 ? parsedAcc : defaultAccounts);
    } catch {
      setAccounts(defaultAccounts);
    }
    try {
      const savedTx = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      const parsedTx = savedTx ? JSON.parse(savedTx) : [];
      setTransactions(Array.isArray(parsedTx) ? parsedTx : []);
    } catch {
      setTransactions([]);
    }
    try {
      const savedContacts = localStorage.getItem(STORAGE_KEYS.CONTACTS);
      const parsedContacts = savedContacts ? JSON.parse(savedContacts) : DEFAULT_CONTACTS;
      setContacts(Array.isArray(parsedContacts) ? parsedContacts : DEFAULT_CONTACTS);
    } catch {
      setContacts(DEFAULT_CONTACTS);
    }
    try {
      const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      const parsedSettings = savedSettings ? JSON.parse(savedSettings) : initialCompanySettings;
      setSettings(parsedSettings && typeof parsedSettings === 'object' ? { ...initialCompanySettings, ...parsedSettings } : initialCompanySettings);
    } catch {
      setSettings(initialCompanySettings);
    }
  }, []);

  const resetToDefault = useCallback(() => {
    if (isDemoModeActive()) {
      resetDemoData().catch(console.error);
      return;
    }
    resetGenerationRef.current += 1;
    markLocalResetEpoch(Date.now());
    const zeroedDefaultAccounts = defaultAccounts.map(a => ({
      ...a,
      debetAwal: 0,
      kreditAwal: 0
    }));
    const zeroedContacts = DEFAULT_CONTACTS.map(c => ({
      ...c,
      balance: 0
    }));

    setAccounts(zeroedDefaultAccounts);
    setTransactions([]);
    setContacts(zeroedContacts);
    setSettings(initialCompanySettings);

    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(zeroedDefaultAccounts));
    localStorage.setItem('sikeu_coa_v3', JSON.stringify(zeroedDefaultAccounts));
    localStorage.setItem('sikeu_accounts_v3', JSON.stringify(zeroedDefaultAccounts));

    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
    localStorage.setItem('sikeu_transactions_v3', JSON.stringify([]));
    localStorage.setItem('sikeu_transactions', JSON.stringify([]));

    localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(zeroedContacts));
    localStorage.setItem('sikeu_contacts_v3', JSON.stringify(zeroedContacts));

    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(initialCompanySettings));

    broadcastChange('TRANSACTIONS', []);
    broadcastChange('ACCOUNTS', zeroedDefaultAccounts);
    broadcastChange('CONTACTS', zeroedContacts);
    broadcastChange('ALL', { 
      accounts: zeroedDefaultAccounts, 
      transactions: [], 
      contacts: zeroedContacts, 
      settings: initialCompanySettings 
    });

    // Auto-wipe Supabase cloud transactions and zero accounts
    syncPushAllToSupabase({ 
      accounts: zeroedDefaultAccounts, 
      transactions: [], 
      contacts: zeroedContacts, 
      settings: initialCompanySettings 
    });

    // Reset Auto Record sequence counter, recorded receipts, pending drafts, and fiscal adjustments
    resetAutoRecordState();
    setFiscalState(DEFAULT_FISCAL_STATE);
    localStorage.removeItem(STORAGE_KEYS.FISCAL);

    // Reset external Spreadsheet (Row A6:K) & Google Drive (Data Hasil Transaksi) via Webhook
    resetExternalSpreadsheetAndDrive().catch(console.error);

    logActivity('Reset Sistem', 'Mengosongkan seluruh jurnal (0 transaksi), menolkan seluruh saldo perkiraan akun, dan me-reset kode bukti transaksi ke BT/0001/.');
  }, [broadcastChange, logActivity]);

  const resetWithPin = useCallback(async (
    pin: string,
    options?: { confirmCode?: string; clearDrive?: boolean; zeroAccounts?: boolean; onStageChange?: (stage: number) => void }
  ): Promise<{
    success: boolean;
    status?: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED';
    message: string;
    error?: string;
    errorCode?: string;
    remediation?: string;
    deletedTransactionsCount?: number;
    spreadsheetReset?: boolean;
    recoveryProcedure?: string;
  }> => {
    if (isDemoModeActive()) {
      return resetDemoData();
    }
    const trimmedPin = String(pin || '').trim();
    if (!trimmedPin || trimmedPin.length < 4 || trimmedPin.length > 16) {
      return {
        success: false,
        status: 'FAILED',
        errorCode: 'MISSING_OR_INVALID_PIN',
        message: 'PIN otorisasi keamanan wajib diisi (4-16 karakter) sesuai SPECTRA_RESET_PIN server.'
      };
    }

    const notifyStage = (stage: number) => {
      try { options?.onStageChange?.(stage); } catch {}
    };

    notifyStage(1);
    notifyStage(2);

    // 1. Verifikasi Data & Buat Cadangan Terverifikasi (Verified Pre-Reset Backup)
    const verifiedBackup = {
      version: 'SPECTRA_BACKUP_V1',
      timestamp: new Date().toISOString(),
      companyName: settings.companyName,
      totalTransactions: transactions.length,
      transactions: transactions.map(t => ({ ...t })),
      accounts: accounts.map(a => ({ ...a })),
      contacts: contacts.map(c => ({ ...c })),
      settings: { ...settings }
    };

    let serializedBackup = '';
    try {
      serializedBackup = JSON.stringify(verifiedBackup);
      const testParse = JSON.parse(serializedBackup);
      if (!testParse || !Array.isArray(testParse.transactions) || testParse.transactions.length !== transactions.length) {
        return {
          success: false,
          status: 'FAILED',
          message: 'Validasi integritas data cadangan gagal. Operasi reset dibatalkan demi keamanan data (Fail-Closed).'
        };
      }
      localStorage.setItem('spectra_verified_pre_reset_backup', serializedBackup);
      localStorage.setItem(`spectra_backup_${Date.now()}`, serializedBackup);
    } catch (backupErr: any) {
      return {
        success: false,
        status: 'FAILED',
        message: 'Gagal membuat cadangan terverifikasi sebelum reset: ' + (backupErr?.message || backupErr) + '. Operasi reset dibatalkan (Fail-Closed).'
      };
    }

    // 2. Eksekusi reset cloud (Backup Drive -> READ Verify SHA-256 -> RPC -> Spreadsheet A6:K -> VERIFY_EMPTY)
    notifyStage(3);
    let resetRes: any = null;
    try {
      resetRes = await deleteAllTransactionsFromSupabase({
        pin: pin.trim(),
        confirmCode: options?.confirmCode || 'RESET-SPECTRA',
        clearSpreadsheet: true,
        clearDrive: options?.clearDrive === true,
        zeroAccounts: options?.zeroAccounts !== false
      });
    } catch (e: any) {
      console.error('[AccountingContext] Backend reset exception:', e);
      return {
        success: false,
        status: 'FAILED',
        message: `Gagal mengeksekusi reset di database server: ${e?.message || e}. Seluruh data lokal tetap dipertahankan aman tanpa perubahan (Fail-Closed).`
      };
    }

    if (!resetRes || resetRes.databaseReset !== true) {
      const code = resetRes?.errorCode || resetRes?.diagnosticCategory;
      let clearMsg = '';
      if (code === 'INVALID_RESET_PIN') {
        clearMsg = 'PIN Otorisasi Reset salah atau ditolak oleh server (pastikan sesuai SPECTRA_RESET_PIN Production terbaru).';
      } else if (code === 'RESET_PIN_NOT_CONFIGURED') {
        clearMsg = resetRes?.error || 'Konfigurasi PIN Reset server (SPECTRA_RESET_PIN) belum disetel pada Vercel Production.';
      } else if (resetRes?.statusCode === 401) {
        clearMsg = resetRes?.error || 'Autentikasi sesi ditolak atau kedaluwarsa. Silakan login ulang.';
      } else if (resetRes?.statusCode === 403 && !code) {
        clearMsg = resetRes?.error || 'Akses ditolak: Anda tidak memiliki kewenangan otorisasi reset.';
      } else {
        clearMsg = `Database server menolak reset: ${resetRes?.error || resetRes?.message || 'Respon tidak valid'}. Seluruh data lokal tetap dipertahankan aman tanpa perubahan (Fail-Closed).`;
      }
      return {
        success: false,
        status: 'FAILED',
        errorCode: code,
        remediation: resetRes?.remediation,
        message: clearMsg
      };
    }

    notifyStage(4);
    notifyStage(5);

    // 3. Database Cloud SUKSES dikosongkan.
    const confirmedEpoch = Number(resetRes.serverResetEpoch) || Date.now();
    resetGenerationRef.current += 1;
    markLocalResetEpoch(confirmedEpoch);

    notifyStage(6);

    setTransactions([]);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
    localStorage.setItem('sikeu_transactions_v3', JSON.stringify([]));
    localStorage.setItem('sikeu_transactions', JSON.stringify([]));
    localStorage.setItem('sikeu_mock_cleared_v1', 'true');
    localStorage.removeItem(SPECTRA_DELETED_TOMBSTONES_KEY);

    // 4. Nol-kan saldo awal akun di state & storage lokal (76 COA tetap dipertahankan)
    const zeroed = accounts.map(a => ({
      ...a,
      debetAwal: 0,
      kreditAwal: 0
    }));
    setAccounts(zeroed);
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(zeroed));
    localStorage.setItem('sikeu_coa_v3', JSON.stringify(zeroed));
    localStorage.setItem('sikeu_accounts_v3', JSON.stringify(zeroed));

    // 5. Nol-kan saldo kontak di state & storage lokal (rekanan tetap dipertahankan)
    const zeroedContacts = contacts.map(c => ({
      ...c,
      balance: 0
    }));
    setContacts(zeroedContacts);
    localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(zeroedContacts));
    localStorage.setItem('sikeu_contacts_v3', JSON.stringify(zeroedContacts));

    // 6. Reset Auto Record sequence counter, recorded receipts, pending drafts, IndexedDB, & fiskal
    await resetAutoRecordState();
    setFiscalState(DEFAULT_FISCAL_STATE);
    localStorage.removeItem(STORAGE_KEYS.FISCAL);

    // 7. Siarkan perubahan reset total ke seluruh tab browser aktif
    broadcastChange('TRANSACTIONS', []);
    broadcastChange('ACCOUNTS', zeroed);
    broadcastChange('CONTACTS', zeroedContacts);
    broadcastChange('FISCAL_STATE', DEFAULT_FISCAL_STATE);
    broadcastChange('RESET_FULL', {
      accounts: zeroed,
      transactions: [],
      contacts: zeroedContacts,
      settings
    });

    notifyStage(7);
    logActivity('RESET PEMBUKUAN', `Eksekusi reset: databaseReset=${resetRes.databaseReset}, spreadsheetReset=${resetRes.spreadsheetReset}`);

    // 9. Evaluasi status parsial vs sukses total
    if (resetRes.spreadsheetReset === false || resetRes.status === 'PARTIAL_FAILURE') {
      return {
        success: false,
        status: 'PARTIAL_FAILURE',
        message: resetRes.message || 'Reset database Supabase berhasil (0 transaksi), namun Google Spreadsheet belum berhasil dikosongkan.',
        error: resetRes.error || resetRes.spreadsheetMessage,
        deletedTransactionsCount: resetRes.deletedTransactionsCount !== undefined ? resetRes.deletedTransactionsCount : transactions.length,
        spreadsheetReset: false,
        recoveryProcedure: resetRes.recoveryProcedure || 'Buka Google Spreadsheet datasheet_bukti_transaksi resmi, lalu pilih menu: ⚡ SPECTRA Bot -> 🗑️ Reset Total.'
      };
    }

    return {
      success: true,
      status: 'SUCCESS',
      message: 'SUKSES: Reset sistem total berhasil! Semua transaksi dihapus (0 transaksi), saldo akun dinol-kan (Rp 0), spreadsheet A6:K dikosongkan, dan kode nomor berkas di-reset ke BT/0001/.',
      deletedTransactionsCount: resetRes.deletedTransactionsCount !== undefined ? resetRes.deletedTransactionsCount : transactions.length,
      spreadsheetReset: true
    };
  }, [accounts, transactions, contacts, settings, broadcastChange, logActivity, resetDemoData]);

  const resetAllTransactions = useCallback(async (
    options?: { pin?: string; clearDrive?: boolean; zeroAccounts?: boolean }
  ): Promise<{
    success: boolean;
    status?: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED';
    message: string;
    error?: string;
    driveFilesDeleted?: number;
    spreadsheetReset?: boolean;
    recoveryProcedure?: string;
  }> => {
    const res = await resetWithPin(options?.pin || '', {
      confirmCode: 'RESET-SPECTRA',
      clearDrive: options?.clearDrive === true,
      zeroAccounts: options?.zeroAccounts !== false
    });

    return {
      success: res.success,
      status: res.status,
      message: res.message,
      error: res.error,
      driveFilesDeleted: 0,
      spreadsheetReset: res.spreadsheetReset,
      recoveryProcedure: res.recoveryProcedure
    };
  }, [resetWithPin]);

  const changePin = useCallback((oldPin: string, newPin: string): { success: boolean; message: string } => {
    if (!isDemoModeActive()) {
      return {
        success: false,
        message: 'PIN Reset Production dikelola secara aman di environment variable server SPECTRA_RESET_PIN (Vercel Production), bukan di browser.'
      };
    }
    if (oldPin.trim() !== securityPin.trim()) {
      return { success: false, message: 'PIN Saat Ini salah! Gagal memperbarui PIN.' };
    }
    if (newPin.trim().length < 4) {
      return { success: false, message: 'PIN Baru minimal 4 karakter/digit.' };
    }
    setSecurityPin(newPin.trim());
    localStorage.setItem(STORAGE_KEYS.PIN, newPin.trim());
    logActivity('Ganti PIN', 'Memperbarui PIN otorisasi keamanan RESET (Demo)');
    return { success: true, message: 'PIN Keamanan berhasil diperbarui (Demo)!' };
  }, [securityPin, logActivity]);

  // Server Session Check on Mount
  useEffect(() => {
    if (isDemoModeActive()) return;
    let isMounted = true;
    const verifyServerSession = async () => {
      if (isDemoModeActive()) return;
      try {
        const res = await fetch('/api/auth/me', {
          credentials: 'include'
        });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user && isMounted) {
            const serverUser: User = {
              id: data.user.id,
              username: data.user.username,
              fullName: data.user.fullName,
              position: data.user.position,
              role: data.user.role,
              isAuthority: data.user.isAuthority,
              status: data.user.status,
              registeredAt: data.user.registeredAt || new Date().toISOString()
            };
            setCurrentUser(serverUser);
            sessionStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(serverUser));
          }
        }
      } catch (err) {
        // Fallback offline / local dev mode
      }
    };
    verifyServerSession();
    return () => { isMounted = false; };
  }, []);

  // Auth & User Management (Server-Verified dengan Fallback)
  const login = useCallback(async (username: string, pass: string): Promise<{ success: boolean; message: string; user?: User; isPending?: boolean }> => {
    const cleanUser = username.trim().toLowerCase();

    // 1. Prioritas Utama: Autentikasi Serverless Vercel (/api/auth/login)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username: cleanUser, password: pass })
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.success && data?.user) {
        const verifiedUser: User = {
          id: data.user.id,
          username: data.user.username,
          fullName: data.user.fullName,
          position: data.user.position,
          role: data.user.role,
          isAuthority: data.user.isAuthority,
          status: data.user.status,
          registeredAt: data.user.registeredAt || new Date().toISOString()
        };
        setCurrentUser(verifiedUser);
        sessionStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(verifiedUser));
        logActivity('Login', `${verifiedUser.fullName} (${verifiedUser.position}) berhasil masuk via Server Auth`);
        return { success: true, message: 'Login berhasil', user: verifiedUser };
      }

      if (res.status === 403) {
        return {
          success: false,
          isPending: true,
          message: data?.error || 'Saat ini data anda sedang diverifikasi oleh otoritas terkait, harap tunggu beberapa saat.'
        };
      }

      if (res.status === 401 || res.status === 400 || res.status === 429) {
        return {
          success: false,
          message: data?.error || 'Nama akun atau password salah! Silakan coba lagi.'
        };
      }
    } catch (netErr) {
      console.warn('[Auth] Server auth offline/unreachable:', netErr);
    }

    // 2. Fallback Mode (DILARANG aktif di staging/production demi keamanan)
    const isLocalDev = typeof window !== 'undefined' && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    if (!isLocalDev) {
      return {
        success: false,
        message: 'Layanan autentikasi server tidak merespon. Di lingkungan staging/production, fallback login lokal dinonaktifkan.'
      };
    }

    let found = users.find(u => u.username.toLowerCase() === cleanUser);
    if (!found && (cleanUser === 'admin' || cleanUser === 'administrator')) {
      found = users.find(u => u.role === 'admin');
    }

    if (!found) {
      return { success: false, message: 'Nama akun (username) tidak ditemukan! Silakan periksa kembali atau ajukan pendaftaran akun baru.' };
    }
    if (found.password !== pass) {
      return { success: false, message: 'Password akun salah! Silakan coba lagi.' };
    }
    if (found.status === 'pending') {
      return { 
        success: false, 
        isPending: true,
        message: 'Saat ini data anda sedang diverifikasi oleh otoritas terkait, harap tunggu beberapa saat.' 
      };
    }

    setCurrentUser(found);
    sessionStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(found));
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(found));
    logActivity('Login', `${found.fullName} (${found.position}) berhasil masuk ke sistem`);
    return { success: true, message: 'Login berhasil', user: found };
  }, [users, logActivity]);

  const register = useCallback(async (data: Omit<User, 'id' | 'role' | 'isAuthority' | 'status' | 'registeredAt'>): Promise<{ success: boolean; message: string }> => {
    // 1. Coba daftarkan ke Serverless Endpoint /api/auth/register
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      const resData = await res.json().catch(() => null);

      if (res.ok && resData?.success) {
        return {
          success: true,
          message: resData.message || 'Pendaftaran Berhasil! Saat ini data anda sedang diverifikasi oleh otoritas terkait, harap tunggu beberapa saat.'
        };
      }

      if (res.status === 409 || res.status === 400 || res.status === 429) {
        return {
          success: false,
          message: resData?.error || 'Pendaftaran akun ditolak oleh server.'
        };
      }
    } catch (netErr) {
      console.warn('[Register] Server auth offline:', netErr);
    }

    // 2. Fallback Mode lokal (DILARANG aktif di staging/production)
    const isLocalDev = typeof window !== 'undefined' && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    if (!isLocalDev) {
      return {
        success: false,
        message: 'Layanan pendaftaran server tidak merespon. Pendaftaran akun lokal dinonaktifkan di lingkungan staging/production.'
      };
    }

    const cleanUser = data.username.trim().toLowerCase();
    if (users.some(u => u.username.toLowerCase() === cleanUser)) {
      return { success: false, message: 'Nama akun (username) ini sudah terdaftar. Silakan pilih nama akun lain.' };
    }

    const newUser: User = {
      ...data,
      id: 'usr-' + Date.now(),
      username: cleanUser,
      role: 'user',
      isAuthority: false,
      status: 'pending',
      registeredAt: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })
    };

    setUsers(prev => {
      const updated = [...prev, newUser];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
      broadcastChange('USERS', updated);
      return updated;
    });

    logActivity('Registrasi Akun', `Pengajuan pendaftaran: ${newUser.fullName} (${newUser.position}), username: ${newUser.username}`);
    return { 
      success: true, 
      message: 'Pendaftaran Berhasil! Saat ini data anda sedang diverifikasi oleh otoritas terkait, harap tunggu beberapa saat.' 
    };
  }, [users, broadcastChange, logActivity]);

  const logout = useCallback(async () => {
    if (isDemoModeActive()) {
      await exitDemoMode();
      return;
    }
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (err) {
      // Abaikan jika network error saat logout
    }

    if (currentUser) {
      logActivity('Logout', `${currentUser.fullName} (${currentUser.position}) keluar dari sistem`);
    }
    setCurrentUser(null);
    sessionStorage.removeItem(STORAGE_KEYS.SESSION);
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  }, [currentUser, logActivity, exitDemoMode]);

  const approveUser = useCallback((userId: string) => {
    setUsers(prev => {
      const updated = prev.map(u => u.id === userId ? { ...u, status: 'active' as const } : u);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
      broadcastChange('USERS', updated);
      return updated;
    });
    logActivity('Aktivasi Pengguna', `Administrator mengaktifkan akun ID: ${userId}`);
  }, [broadcastChange, logActivity]);

  const rejectUser = useCallback((userId: string) => {
    setUsers(prev => {
      const updated = prev.filter(u => u.id !== userId);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
      broadcastChange('USERS', updated);
      return updated;
    });
    logActivity('Tolak Pengguna', `Administrator menolak permohonan akun ID: ${userId}`);
  }, [broadcastChange, logActivity]);

  const deleteUser = useCallback((userId: string) => {
    setUsers(prev => {
      const updated = prev.filter(u => u.id !== userId);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
      broadcastChange('USERS', updated);
      return updated;
    });
    logActivity('Hapus Pengguna', `Administrator menghapus akun pengguna ID: ${userId}`);
  }, [broadcastChange, logActivity]);

  const toggleAuthority = useCallback((userId: string) => {
    setUsers(prev => {
      const updated = prev.map(u => u.id === userId ? { ...u, isAuthority: !u.isAuthority } : u);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updated));
      broadcastChange('USERS', updated);
      return updated;
    });
    logActivity('Ubah Hak Otoritas', `Mengubah hak otoritas pengguna ID: ${userId}`);
  }, [broadcastChange, logActivity]);

  // Complaints
  const submitComplaint = useCallback((subject: string, message: string) => {
    const newComplaint: Complaint = {
      id: 'comp-' + Date.now(),
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }),
      username: currentUser?.username || 'user',
      fullName: currentUser?.fullName || 'Pengguna',
      position: currentUser?.position || 'Staff',
      subject,
      message,
      status: 'pending'
    };
    setComplaints(prev => {
      const updated = [newComplaint, ...prev];
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(updated));
      broadcastChange('COMPLAINTS', updated);
      return updated;
    });
    logActivity('Kirim Keluhan', `Keluhan dari ${newComplaint.fullName}: ${subject}`);
  }, [currentUser, broadcastChange, logActivity]);

  const respondComplaint = useCallback((complaintId: string, response: string) => {
    setComplaints(prev => {
      const updated = prev.map(c => c.id === complaintId ? {
        ...c,
        response,
        respondedAt: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }),
        status: 'resolved' as const
      } : c);
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(updated));
      broadcastChange('COMPLAINTS', updated);
      return updated;
    });
    logActivity('Tanggapi Keluhan', `Administrator menanggapi keluhan ID: ${complaintId}`);
  }, [broadcastChange, logActivity]);

  // Shared Fiscal Reconciliation State & Live Calculations
  const updateFiscalState = useCallback(
    (updater: Partial<FiscalState> | ((prev: FiscalState) => FiscalState)) => {
      setFiscalState(prev => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        try {
          localStorage.setItem(activeStorageKey(STORAGE_KEYS.FISCAL), JSON.stringify(next));
        } catch (e) {
          console.warn('Failed to persist fiscal reconciliation state:', e);
        }
        broadcastChange('FISCAL_STATE', next);
        return next;
      });
    },
    [broadcastChange]
  );

  const resetFiscalState = useCallback(() => {
    const next: FiscalState = {
      ...fiscalState,
      overrides: {},
      customAdjustments: []
    };
    setFiscalState(next);
    try {
      localStorage.setItem(activeStorageKey(STORAGE_KEYS.FISCAL), JSON.stringify(next));
    } catch (e) {
      console.warn('Failed to reset fiscal overrides:', e);
    }
    broadcastChange('FISCAL_STATE', next);
    logActivity('Reset Koreksi Fiskal', 'Mengembalikan penyesuaian rekonsiliasi fiskal ke deteksi otomatis COA.');
  }, [fiscalState, broadcastChange, logActivity]);

  const fiscalSummary = useMemo(
    () =>
      buildFiscalReconciliation(
        accounts,
        transactions,
        fiscalState.overrides,
        fiscalState.customAdjustments,
        false
      ),
    [accounts, transactions, fiscalState.overrides, fiscalState.customAdjustments]
  );

  const fiscalTaxCalc = useMemo(
    () =>
      calculateCorporateTax(
        fiscalSummary.fiscalNetProfit,
        fiscalSummary.totalRevenueCommercial,
        fiscalState.regime,
        fiscalState.lossCarryForward,
        fiscalState.prepaidTaxCredits
      ),
    [
      fiscalSummary.fiscalNetProfit,
      fiscalSummary.totalRevenueCommercial,
      fiscalState.regime,
      fiscalState.lossCarryForward,
      fiscalState.prepaidTaxCredits
    ]
  );

  // JSON Database Export/Import
  const exportDatabaseJson = useCallback((): string => {
    const backupData = {
      version: '3.0',
      timestamp: new Date().toISOString(),
      company: settings,
      accounts,
      transactions,
      contacts,
      users: users.map(u => ({ ...u, password: '***' })),
      activityLogs: activityLogs.slice(0, 100)
    };
    logActivity('Backup Database', 'Mencadangkan seluruh database sistem ke berkas JSON');
    return JSON.stringify(backupData, null, 2);
  }, [settings, accounts, transactions, contacts, users, activityLogs, logActivity]);

  const importDatabaseJson = useCallback((jsonStr: string): { success: boolean; message: string } => {
    try {
      if (!jsonStr || typeof jsonStr !== 'string' || !jsonStr.trim()) {
        return { success: false, message: 'Berkas JSON kosong atau tidak dapat dibaca.' };
      }
      const data = JSON.parse(jsonStr);
      if (!data || !Array.isArray(data.accounts) || !Array.isArray(data.transactions)) {
        return { success: false, message: 'Format file JSON tidak valid. Memerlukan array accounts dan transactions.' };
      }

      // Helper map category
      const mapImportCategory = (cat: any, code: string): { category: AccountCategory; categoryName: string } => {
        const c = String(cat || '').toLowerCase();
        const num = parseInt(code, 10) || 0;
        if (c.includes('aset lancar') || c.includes('harta lancar')) return { category: 'HARTA_LANCAR', categoryName: 'Harta Lancar' };
        if (c.includes('aset tetap') || c.includes('harta tetap')) return { category: 'HARTA_TETAP', categoryName: 'Harta Tetap' };
        if (c.includes('kewajiban lancar') || c.includes('utang lancar')) return { category: 'UTANG_LANCAR', categoryName: 'Utang Lancar' };
        if (c.includes('kewajiban jangka panjang') || c.includes('utang jangka panjang')) return { category: 'UTANG_JANGKA_PANJANG', categoryName: 'Utang Jangka Panjang' };
        if (c.includes('ekuitas') || c.includes('modal')) return { category: 'EKUITAS', categoryName: 'Modal / Ekuitas' };
        if (c.includes('pendapatan lain') || (c.includes('non operasional') && num < 50000)) return { category: 'PENDAPATAN_NON_OPERASIONAL', categoryName: 'Pendapatan Non Operasional' };
        if (c.includes('pendapatan')) return { category: 'PENDAPATAN_OPERASIONAL', categoryName: 'Pendapatan Operasional' };
        if (c.includes('hpp')) return { category: 'BEBAN_OPERASIONAL', categoryName: 'Harga Pokok Penjualan (HPP)' };
        if (c.includes('beban non-operasional') || c.includes('beban lain')) return { category: 'BEBAN_NON_OPERASIONAL', categoryName: 'Beban Non-Operasional' };
        return { category: 'BEBAN_OPERASIONAL', categoryName: 'Beban Operasional' };
      };

      // 1. Normalisasi Akun
      const normalizedAccounts: Account[] = (Array.isArray(data.accounts) ? data.accounts : []).map((a: any) => {
        const cat = mapImportCategory(a.category, a.code);
        return {
          id: a.id || `acc-${a.code}`,
          code: String(a.code),
          name: String(a.name || ''),
          category: (typeof a.category === 'string' && a.category.toUpperCase() === a.category) ? a.category : cat.category,
          categoryName: a.categoryName || cat.categoryName,
          pos: (a.pos === 'Lr' || a.pos === 'Nrc') ? a.pos : 'Nrc',
          sn: (a.sn === 'Kr' || a.sn === 'Db') ? a.sn : 'Db',
          debetAwal: Number(a.debetAwal !== undefined ? a.debetAwal : (a.debit || 0)),
          kreditAwal: Number(a.kreditAwal !== undefined ? a.kreditAwal : (a.credit || 0)),
          isHeader: a.isHeader !== undefined ? Boolean(a.isHeader) : (a.type === 'header'),
          description: a.description || ''
        };
      });

      // 2. Normalisasi Transaksi
      const normalizedTransactions: Transaction[] = (Array.isArray(data.transactions) ? data.transactions : []).map((t: any, idx: number) => {
        const rawLines = Array.isArray(t.lines) ? t.lines : (Array.isArray(t.items) ? t.items : []);
        const lines: TransactionLine[] = rawLines.map((l: any, lIdx: number) => ({
          id: l.id || `line-${t.id || `tx-${idx}`}-${lIdx + 1}`,
          accountId: l.accountId || `acc-${l.accountCode}`,
          accountCode: String(l.accountCode || ''),
          accountName: String(l.accountName || ''),
          debit: Number(l.debit || 0),
          credit: Number(l.credit || 0),
          memo: l.memo || ''
        }));
        const totalDebit = Number(t.totalDebit) || lines.reduce((s, x) => s + x.debit, 0);
        const totalCredit = Number(t.totalCredit) || lines.reduce((s, x) => s + x.credit, 0);
        const dateStr = t.date || new Date().toISOString().split('T')[0];

        return {
          id: t.id || `tx-${Date.now()}-${idx}`,
          date: dateStr,
          refNumber: t.refNumber || t.ref || `JU-${idx + 1}`,
          type: (t.type || 'general') as TransactionType,
          description: t.description || '',
          lines,
          totalDebit,
          totalCredit,
          createdAt: Number(t.createdAt) || (Date.parse(dateStr) || Date.now()),
          updatedAt: Number(t.updatedAt) || Date.now(),
          partner: t.partner || t.contact || '',
          tags: Array.isArray(t.tags) ? t.tags : []
        };
      });

      // Validasi integritas transaksi JSON sebelum menimpa state
      const seenIds = new Set<string>();
      const seenRefs = new Set<string>();
      const dedupedTransactions: Transaction[] = [];
      for (const tx of normalizedTransactions) {
        if (Math.abs((Number(tx.totalDebit) || 0) - (Number(tx.totalCredit) || 0)) > 0.01) {
          return {
            success: false,
            message: `Import JSON ditolak: Transaksi ${tx.refNumber || tx.id} tidak seimbang (Debit ${tx.totalDebit} != Kredit ${tx.totalCredit}).`
          };
        }
        const idKey = String(tx.id).trim();
        const refKey = String(tx.refNumber || '').trim().toUpperCase();
        if (seenIds.has(idKey) || (refKey && seenRefs.has(refKey))) continue;
        seenIds.add(idKey);
        if (refKey) seenRefs.add(refKey);
        dedupedTransactions.push(tx);
      }
      normalizedTransactions.length = 0;
      normalizedTransactions.push(...dedupedTransactions);

      // 3. Normalisasi Pengaturan Perusahaan
      let normalizedCompany: CompanySettings | undefined;
      if (data.company) {
        normalizedCompany = {
          ...settings,
          companyName: data.company.companyName || data.company.name || settings.companyName,
          businessType: data.company.businessType || settings.businessType,
          fiscalPeriod: data.company.fiscalPeriod || data.company.period || settings.fiscalPeriod,
          fiscalYear: Number(data.company.fiscalYear) || (data.company.period?.match(/\d{4}/) ? parseInt(data.company.period.match(/\d{4}/)[0], 10) : settings.fiscalYear),
          currency: data.company.currency || settings.currency,
          taxRatePercent: Number(data.company.taxRatePercent) || settings.taxRatePercent,
          address: data.company.address || settings.address,
          phone: data.company.phone || settings.phone,
          email: data.company.email || settings.email,
          directorName: data.company.directorName || settings.directorName,
          directorTitle: data.company.directorTitle || settings.directorTitle,
          accountantName: data.company.accountantName || settings.accountantName,
          accountantTitle: data.company.accountantTitle || settings.accountantTitle,
          preparerName: data.company.preparerName || settings.preparerName,
          preparerTitle: data.company.preparerTitle || settings.preparerTitle,
          approverName: data.company.approverName || settings.approverName,
          approverTitle: data.company.approverTitle || settings.approverTitle,
        };
      }

      setAccounts(normalizedAccounts);
      setTransactions(normalizedTransactions);
      if (normalizedCompany) setSettings(normalizedCompany);
      if (data.contacts && Array.isArray(data.contacts)) setContacts(data.contacts);

      localStorage.setItem(activeStorageKey(STORAGE_KEYS.ACCOUNTS), JSON.stringify(normalizedAccounts));
      localStorage.setItem(activeStorageKey(STORAGE_KEYS.TRANSACTIONS), JSON.stringify(normalizedTransactions));
      if (normalizedCompany) localStorage.setItem(activeStorageKey(STORAGE_KEYS.SETTINGS), JSON.stringify(normalizedCompany));
      if (data.contacts) localStorage.setItem(activeStorageKey(STORAGE_KEYS.CONTACTS), JSON.stringify(data.contacts));

      // Asynchronous background sync to Supabase if connected (skip in Demo Mode)
      if (!isDemoModeActive()) {
        pushMultipleAccountsToSupabase(normalizedAccounts).catch(() => {});
        if (normalizedCompany) pushSettingsToSupabase(normalizedCompany).catch(() => {});
      }

      broadcastChange('ALL', {
        accounts: normalizedAccounts,
        transactions: normalizedTransactions,
        company: normalizedCompany || settings,
        contacts: data.contacts || contacts
      });

      logActivity('Restore Database', `Memulihkan database: ${normalizedAccounts.length} akun, ${normalizedTransactions.length} transaksi`);
      return { success: true, message: `Berhasil memulihkan ${normalizedAccounts.length} akun dan ${normalizedTransactions.length} transaksi!` };
    } catch (e: any) {
      return { success: false, message: `Gagal membaca berkas JSON: ${e.message}` };
    }
  }, [settings, contacts, broadcastChange, logActivity]);

  const triggerManualSync = useCallback(() => {
    setSyncStatus(prev => ({
      ...prev,
      lastSyncedAt: new Date(),
      statusText: 'Disinkronkan secara manual'
    }));
    broadcastChange('ALL', { accounts, transactions, settings, users });
  }, [accounts, transactions, settings, users, broadcastChange]);

  // Supabase Cloud Sync Actions
  const saveSupabaseSettings = useCallback((url: string, key: string) => {
    saveSupabaseConfig(url, key);
    const updated = getSupabaseConfig();
    setSupabaseConfigState(updated);
    setSyncStatus(prev => ({
      ...prev,
      supabaseConnected: updated.isConfigured,
      supabaseUrl: updated.url,
      statusText: updated.isConfigured ? 'Konfigurasi Supabase Tersimpan' : 'Supabase Dinonaktifkan'
    }));
    logActivity('Konfigurasi Supabase', `Memperbarui endpoint Supabase: ${url ? url : '(Dikosongkan)'}`);
  }, [logActivity]);

  const testSupabase = useCallback(async () => {
    if (isDemoModeActive()) {
      return { success: true, message: 'Mode Demo Terisolasi: Koneksi cloud dinonaktifkan untuk melindungi data Production.' };
    }
    const res = await testSupabaseConnection();
    if (res.success) {
      setSyncStatus(prev => ({
        ...prev,
        supabaseConnected: true,
        lastSyncedAt: new Date(),
        statusText: 'Terhubung ke Supabase Cloud'
      }));
    }
    return res;
  }, []);

  const syncToSupabase = useCallback(async () => {
    if (isDemoModeActive()) {
      return { success: false, message: 'Sinkronisasi ke Supabase Cloud diblokir saat Mode Demo aktif.' };
    }
    const res = await syncPushAllToSupabase({ accounts, transactions, contacts, settings });
    if (res.success) {
      setSyncStatus(prev => ({
        ...prev,
        lastSyncedAt: new Date(),
        statusText: 'Data terunggah ke Supabase'
      }));
      logActivity('Sinkronisasi Supabase', `Berhasil mengunggah ${accounts.length} akun & ${transactions.length} transaksi ke Supabase.`);
    }
    return res;
  }, [accounts, transactions, contacts, settings, logActivity]);

  const syncFromSupabase = useCallback(async () => {
    if (isDemoModeActive()) {
      return { success: false, message: 'Tarik data Production diblokir saat Mode Demo aktif.' };
    }
    const res = await syncPullAllFromSupabase();
    if (res.success && res.data) {
      if (res.data.accounts && res.data.accounts.length > 0) {
        const sortedAccounts = res.data.accounts.slice().sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
        setAccounts(sortedAccounts);
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(sortedAccounts));
      }
      if (Array.isArray(res.data.transactions)) {
        setTransactions(res.data.transactions);
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(res.data.transactions));
      }
      if (res.data.contacts) {
        setContacts(res.data.contacts);
        localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(res.data.contacts));
      }
      if (res.data.settings) {
        setSettings(res.data.settings);
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(res.data.settings));
      }
      broadcastChange('ALL', res.data);
      logActivity('Tarik Data Supabase', 'Berhasil memperbarui data lokal dari Supabase Cloud.');
    }
    return res;
  }, [broadcastChange, logActivity]);

  return (
    <AccountingContext.Provider
      value={{
        accounts,
        transactions,
        settings,
        contacts,
        syncStatus,
        users,
        currentUser,
        securityPin,
        activityLogs,
        complaints,
        supabaseConfig,
        saveSupabaseSettings,
        testSupabase,
        syncToSupabase,
        syncFromSupabase,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        getNextRefNumber,
        addAccount,
        updateAccount,
        deleteAccount,
        batchUpdateAccounts,
        updateSettings,
        resetToDefault,
        resetWithPin,
        resetAllTransactions,
        changePin,
        exportDatabaseJson,
        importDatabaseJson,
        triggerManualSync,
        login,
        register,
        logout,
        approveUser,
        rejectUser,
        deleteUser,
        toggleAuthority,
        logActivity,
        submitComplaint,
        respondComplaint,
        fiscalState,
        fiscalSummary,
        fiscalTaxCalc,
        updateFiscalState,
        resetFiscalState,
        isDemoMode,
        enterDemoMode,
        exitDemoMode,
        resetDemoData,
        reloadDemoSampleData
      }}
    >
      {children}
    </AccountingContext.Provider>
  );
};

export const useAccounting = () => {
  const context = useContext(AccountingContext);
  if (!context) {
    throw new Error('useAccounting must be used within an AccountingProvider');
  }
  return context;
};
