/**
 * SPECTRA Client Demo Mode Service
 *
 * Menyediakan lingkungan simulasi terisolasi 100% dari data perusahaan resmi & Production:
 * 1. Dataset sintetis lengkap & seimbang (PT Nusantara Solusi Digital - DEMO).
 * 2. Tidak pernah mengakses /api/financial/*, Supabase Production, Google Drive resmi,
 *    Google Spreadsheet resmi, atau memanggil Groq Vision berulang kali untuk contoh demo.
 * 3. Menggunakan namespace penyimpanan terpisah (spectra_demo_*) agar data operasional
 *    browser pengguna asli tidak tertimpa.
 * 4. Menyediakan Reset Data Demo & Muat Ulang Data Contoh dalam 1 klik.
 */

import { Account, ActivityLog, CompanySettings, Contact, Transaction, User } from '../types/accounting';
import { defaultAccounts } from '../data/defaultAccounts';

export const DEMO_SESSION_FLAG_KEY = 'spectra_demo_active';

export const DEMO_STORAGE_KEYS = {
  ACCOUNTS: 'spectra_demo_accounts_v1',
  TRANSACTIONS: 'spectra_demo_transactions_v1',
  CONTACTS: 'spectra_demo_contacts_v1',
  SETTINGS: 'spectra_demo_settings_v1',
  LOGS: 'spectra_demo_logs_v1',
  RECEIPTS: 'spectra_demo_receipts_v1',
  PENDING_DRAFT: 'spectra_demo_pending_journal_draft',
  DOC_SEQ: 'spectra_demo_auto_record_doc_seq'
} as const;

export function isDemoModeActive(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(DEMO_SESSION_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDemoModeActive(active: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    if (active) {
      sessionStorage.setItem(DEMO_SESSION_FLAG_KEY, 'true');
    } else {
      sessionStorage.removeItem(DEMO_SESSION_FLAG_KEY);
    }
  } catch {}
}

export const DEMO_USER: User = {
  id: 'usr-demo-presenter',
  username: 'demo.client',
  fullName: 'Presenter Demo Klien',
  position: 'Simulasi Evaluasi Calon Klien',
  specialCode: 'DEMO-ISOLATED',
  role: 'user',
  isAuthority: true,
  status: 'active',
  registeredAt: '2026-12-01T09:00:00.000Z'
};

export const DEMO_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'PT Nusantara Solusi Digital (DEMO)',
  businessType: 'Jasa Teknologi & Konsultasi Bisnis',
  fiscalPeriod: 'Desember 2026',
  fiscalYear: 2026,
  currency: 'IDR',
  taxRatePercent: 11,
  address: 'Jl. Jenderal Sudirman Kav. 45, Jakarta Selatan (Data Simulasi)',
  phone: '021-5550-0100',
  email: 'demo@nusantara-simulasi.example',
  directorName: 'Budi Santoso',
  directorTitle: 'Direktur Utama (Simulasi)',
  accountantName: 'Siti Rahmawati',
  accountantTitle: 'Manajer Keuangan (Simulasi)',
  preparerName: 'Siti Rahmawati',
  preparerTitle: 'Manajer Keuangan (Simulasi)',
  approverName: 'Budi Santoso',
  approverTitle: 'Direktur Utama (Simulasi)',
  loginBgImage: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1920&auto=format&fit=crop',
  loginOverlayDarkness: 'dark',
  bootingBgImage: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?q=80&w=1920&auto=format&fit=crop',
  bootingOverlayDarkness: 'dark',
  dashboardHeaderBgImage: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?q=80&w=1920&auto=format&fit=crop',
  dashboardHeaderOverlayDarkness: 'dark'
};

export function createDemoAccounts(zeroed = false): Account[] {
  return defaultAccounts
    .map(a => ({
      ...a,
      debetAwal: zeroed ? 0 : a.debetAwal,
      kreditAwal: zeroed ? 0 : a.kreditAwal
    }))
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
}

export function createDemoContacts(zeroed = false): Contact[] {
  return [
    { id: 'demo-c-001', code: 'CUST-DEMO-01', name: 'PT Mitra Karya Nusantara (Simulasi)', type: 'customer', phone: '021-5550-1101', balance: zeroed ? 0 : 12000000 },
    { id: 'demo-c-002', code: 'CUST-DEMO-02', name: 'CV Sentosa Teknologi (Simulasi)', type: 'customer', phone: '021-5550-1102', balance: 0 },
    { id: 'demo-v-001', code: 'VEND-DEMO-01', name: 'Toko Sumber Perlengkapan (Simulasi)', type: 'vendor', phone: '021-5550-2201', balance: 0 }
  ];
}

export function createDemoTransactions(): Transaction[] {
  const baseTs = 1796000000000;
  return [
    {
      id: 'tx-demo-001',
      date: '2026-12-01',
      refNumber: 'JU-2612-001',
      type: 'general',
      description: '[SIMULASI] Setoran Modal Awal Pendirian Entitas Demo',
      partner: 'Pemegang Saham (Simulasi)',
      totalDebit: 150000000,
      totalCredit: 150000000,
      createdAt: baseTs + 1000,
      updatedAt: baseTs + 1000,
      lines: [
        { id: 'd-l1', accountId: 'acc_10001', accountCode: '10001', accountName: 'Kas', debit: 150000000, credit: 0, memo: 'Setoran modal tunai awal' },
        { id: 'd-l2', accountId: 'acc_30000', accountCode: '30000', accountName: 'Modal/Ekuitas', debit: 0, credit: 150000000, memo: 'Modal disetor simulasi' }
      ]
    },
    {
      id: 'tx-demo-002',
      date: '2026-12-02',
      refNumber: 'FP-2612-001',
      type: 'purchase',
      description: '[SIMULASI] Pengadaan Workstation & Perangkat Kantor',
      partner: 'Toko Sumber Perlengkapan (Simulasi)',
      totalDebit: 18500000,
      totalCredit: 18500000,
      createdAt: baseTs + 2000,
      updatedAt: baseTs + 2000,
      lines: [
        { id: 'd-l3', accountId: 'acc_11001', accountCode: '11001', accountName: 'Peralatan Kantor', debit: 18500000, credit: 0, memo: 'Pembelian perangkat kerja' },
        { id: 'd-l4', accountId: 'acc_10001', accountCode: '10001', accountName: 'Kas', debit: 0, credit: 18500000, memo: 'Pembayaran kas tunai' }
      ]
    },
    {
      id: 'tx-demo-003',
      date: '2026-12-02',
      refNumber: 'KM-2612-001',
      type: 'cash_in',
      description: '[SIMULASI] Penerimaan Pendapatan Jasa Implementasi Sistem',
      partner: 'PT Mitra Karya Nusantara (Simulasi)',
      totalDebit: 34000000,
      totalCredit: 34000000,
      createdAt: baseTs + 3000,
      updatedAt: baseTs + 3000,
      lines: [
        { id: 'd-l5', accountId: 'acc_10001', accountCode: '10001', accountName: 'Kas', debit: 22000000, credit: 0, memo: 'Termin DP diterima tunai' },
        { id: 'd-l6', accountId: 'acc_10003', accountCode: '10003', accountName: 'Piutang Usaha', debit: 12000000, credit: 0, memo: 'Sisa tagihan termin 2' },
        { id: 'd-l7', accountId: 'acc_40001', accountCode: '40001', accountName: 'Pendapatan Jasa / Usaha', debit: 0, credit: 34000000, memo: 'Pendapatan proyek simulasi' }
      ]
    },
    {
      id: 'tx-demo-004',
      date: '2026-12-03',
      refNumber: 'KK-2612-001',
      type: 'cash_out',
      description: '[SIMULASI] Pembayaran Gaji Staf & Utilitas Listrik Internet',
      partner: '-',
      totalDebit: 10200000,
      totalCredit: 10200000,
      createdAt: baseTs + 4000,
      updatedAt: baseTs + 4000,
      lines: [
        { id: 'd-l8', accountId: 'acc_50002', accountCode: '50002', accountName: 'Beban Gaji Kantor', debit: 8500000, credit: 0, memo: 'Beban gaji bulanan simulasi' },
        { id: 'd-l9', accountId: 'acc_50012', accountCode: '50012', accountName: 'Beban Listrik Dan Telepon', debit: 1700000, credit: 0, memo: 'Listrik & fiber internet' },
        { id: 'd-l10', accountId: 'acc_10001', accountCode: '10001', accountName: 'Kas', debit: 0, credit: 10200000, memo: 'Pengeluaran kas operasional' }
      ]
    }
  ];
}

export function createDemoInitialLogs(): ActivityLog[] {
  return [
    {
      id: 'log-demo-init',
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' }),
      username: DEMO_USER.username,
      fullName: DEMO_USER.fullName,
      position: DEMO_USER.position,
      action: 'Inisialisasi Mode Demo Klien',
      detail: 'Lingkungan simulasi terisolasi diaktifkan dengan dataset sintetis PT Nusantara Solusi Digital (DEMO).'
    }
  ];
}

export function initializeDemoStorage(forceSampleData = false): {
  accounts: Account[];
  transactions: Transaction[];
  contacts: Contact[];
  settings: CompanySettings;
  logs: ActivityLog[];
} {
  const accounts = createDemoAccounts(false);
  const transactions = createDemoTransactions();
  const contacts = createDemoContacts(false);
  const settings = { ...DEMO_COMPANY_SETTINGS };
  const logs = createDemoInitialLogs();

  if (typeof localStorage !== 'undefined') {
    if (forceSampleData || !localStorage.getItem(DEMO_STORAGE_KEYS.TRANSACTIONS)) {
      localStorage.setItem(DEMO_STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
      localStorage.setItem(DEMO_STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
      localStorage.setItem(DEMO_STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
      localStorage.setItem(DEMO_STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      localStorage.setItem(DEMO_STORAGE_KEYS.LOGS, JSON.stringify(logs));
      localStorage.setItem(DEMO_STORAGE_KEYS.DOC_SEQ, '0');
      localStorage.removeItem(DEMO_STORAGE_KEYS.RECEIPTS);
      localStorage.removeItem(DEMO_STORAGE_KEYS.PENDING_DRAFT);
    }
  }

  return { accounts, transactions, contacts, settings, logs };
}

export function clearDemoWorkspaceData(): {
  accounts: Account[];
  transactions: Transaction[];
  contacts: Contact[];
  settings: CompanySettings;
  logs: ActivityLog[];
} {
  const accounts = createDemoAccounts(true);
  const transactions: Transaction[] = [];
  const contacts = createDemoContacts(true);
  const settings = { ...DEMO_COMPANY_SETTINGS };
  const logs: ActivityLog[] = [
    {
      id: `log-demo-reset-${Date.now()}`,
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' }),
      username: DEMO_USER.username,
      fullName: DEMO_USER.fullName,
      position: DEMO_USER.position,
      action: 'RESET DATA DEMO',
      detail: 'Data simulasi demo dibersihkan (0 transaksi, saldo akun & rekanan Rp 0, nomor berkas BT/0001). Data Production tetap terlindungi.'
    }
  ];

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(DEMO_STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    localStorage.setItem(DEMO_STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
    localStorage.setItem(DEMO_STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
    localStorage.setItem(DEMO_STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    localStorage.setItem(DEMO_STORAGE_KEYS.LOGS, JSON.stringify(logs));
    localStorage.setItem(DEMO_STORAGE_KEYS.DOC_SEQ, '0');
    localStorage.removeItem(DEMO_STORAGE_KEYS.RECEIPTS);
    localStorage.removeItem(DEMO_STORAGE_KEYS.PENDING_DRAFT);
    localStorage.removeItem('spectra_demo_procurement_workspace_v1');
    localStorage.removeItem('spectra_demo_landed_cost_scenarios_v1');
    localStorage.removeItem('spectra_demo_tax_engine_state_v1');
  }

  return { accounts, transactions, contacts, settings, logs };
}
