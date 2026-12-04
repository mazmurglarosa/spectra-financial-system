/**
 * Regression Test: SPECTRA Client Demo Mode & Isolated Reset
 * Verifies:
 * 1. Synthetic demo dataset is balanced (double-entry Debet == Kredit) and distinct from PT Nirwana Bhumi Energi.
 * 2. Demo storage writes strictly to spectra_demo_* namespace and never mutates Production storage keys.
 * 3. resetAutoRecordState() in Demo Mode clears ONLY demo Auto Record sequence/receipts/draft keys.
 * 4. External integrations (Google Drive, Google Spreadsheet sync & reset) short-circuit to simulated responses in Demo Mode without calling fetch().
 * 5. clearDemoWorkspaceData() zeroes balances & transactions to 0 while leaving Production storage intact, and initializeDemoStorage(true) restores full sample data.
 */

import assert from 'node:assert';
import {
  DEMO_SESSION_FLAG_KEY,
  DEMO_STORAGE_KEYS,
  DEMO_USER,
  DEMO_COMPANY_SETTINGS,
  createDemoAccounts,
  createDemoTransactions,
  isDemoModeActive,
  setDemoModeActive,
  initializeDemoStorage,
  clearDemoWorkspaceData
} from '../src/services/demoModeService';
import {
  getNextDocumentSequence,
  commitDocumentSequence,
  resetAutoRecordState,
  getRecordedReceipts,
  saveRecordedReceipt,
  setPendingJournalDraft,
  getPendingJournalDraft,
  STORAGE_DOC_SEQ_KEY,
  SPECTRA_RECORDED_RECEIPTS_KEY,
  SPECTRA_PENDING_JOURNAL_KEY
} from '../src/services/autoRecordService';
import { uploadHeavyFileToDrive } from '../src/services/googleDriveBot';
import { syncRowsToGoogleSpreadsheet, resetExternalSpreadsheetAndDrive } from '../src/services/googleSpreadsheetBot';

function createMemoryStorage() {
  const store: Record<string, string> = {};
  return {
    store,
    api: {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k of Object.keys(store)) delete store[k]; }
    }
  };
}

async function runTests() {
  console.log('=== SPECTRA CLIENT DEMO MODE & ISOLATION TESTS ===\n');

  const localMem = createMemoryStorage();
  const sessionMem = createMemoryStorage();

  // Seed mock "Production" browser keys to verify zero leakage
  localMem.api.setItem('spectra_accounts_v1', JSON.stringify([{ id: 'prod-acc', code: '10001', debetAwal: 999999 }]));
  localMem.api.setItem('spectra_transactions_v1', JSON.stringify([{ id: 'prod-tx-1', refNumber: 'BT/0077/04XII26' }]));
  localMem.api.setItem(STORAGE_DOC_SEQ_KEY, '77');
  localMem.api.setItem(SPECTRA_RECORDED_RECEIPTS_KEY, JSON.stringify([{ id: 'prod-rec-1', nomorBerkas: 'BT/0077/04XII26' }]));
  localMem.api.setItem(SPECTRA_PENDING_JOURNAL_KEY, JSON.stringify({ nomorBerkas: 'BT/0077/04XII26' }));

  const prodSnapshotBefore = { ...localMem.store };

  const g = globalThis as any;
  g.window = { dispatchEvent: () => true, location: { origin: 'https://spectra-financial-system.vercel.app', hostname: 'spectra-financial-system.vercel.app' } };
  g.CustomEvent = class CustomEvent { constructor(public type: string, public detail?: any) {} };
  g.localStorage = localMem.api;
  g.sessionStorage = sessionMem.api;

  let networkCalled = false;
  g.fetch = async () => {
    networkCalled = true;
    throw new Error('SECURITY BUG: Network fetch() MUST NOT be called in Client Demo Mode!');
  };

  // Test 1: Demo user & company identity separation
  assert.strictEqual(DEMO_USER.role, 'user', 'Demo user must not have admin role');
  assert.ok(!DEMO_COMPANY_SETTINGS.companyName.toLowerCase().includes('nirwana'), 'Demo company must not use PT Nirwana Bhumi Energi name');
  assert.ok(DEMO_COMPANY_SETTINGS.companyName.includes('DEMO'), 'Demo company must clearly state DEMO');

  // Test 2: Synthetic transactions are strictly balanced double-entry
  const demoTxs = createDemoTransactions();
  assert.strictEqual(demoTxs.length, 4, 'Expected 4 balanced synthetic transactions');
  let aggDebit = 0;
  let aggCredit = 0;
  for (const tx of demoTxs) {
    const lineDebit = tx.lines.reduce((s, l) => s + l.debit, 0);
    const lineCredit = tx.lines.reduce((s, l) => s + l.credit, 0);
    assert.strictEqual(lineDebit, tx.totalDebit, `${tx.refNumber} line debit mismatch`);
    assert.strictEqual(lineCredit, tx.totalCredit, `${tx.refNumber} line credit mismatch`);
    assert.strictEqual(lineDebit, lineCredit, `${tx.refNumber} is not balanced`);
    aggDebit += lineDebit;
    aggCredit += lineCredit;
  }
  assert.strictEqual(aggDebit, aggCredit, 'Aggregate demo Debet must equal Kredit');

  // Test 3: Balance sheet Trial Balance from Demo Accounts
  const demoAccounts = createDemoAccounts(false);
  const openingDebit = demoAccounts.reduce((s, a) => s + (a.debetAwal || 0), 0);
  const openingCredit = demoAccounts.reduce((s, a) => s + (a.kreditAwal || 0), 0);
  assert.strictEqual(openingDebit, openingCredit, `Demo opening balances must balance (D=${openingDebit}, K=${openingCredit})`);

  // Test 4: Activate Demo Mode & initialize storage
  setDemoModeActive(true);
  assert.strictEqual(isDemoModeActive(), true);
  assert.strictEqual(sessionMem.api.getItem(DEMO_SESSION_FLAG_KEY), 'true');

  initializeDemoStorage(true);
  assert.ok(localMem.api.getItem(DEMO_STORAGE_KEYS.TRANSACTIONS), 'Demo transactions should be seeded');
  assert.ok(localMem.api.getItem(DEMO_STORAGE_KEYS.ACCOUNTS), 'Demo accounts should be seeded');

  // Test 5: Auto Record storage & sequence isolation in Demo Mode
  commitDocumentSequence(5);
  assert.strictEqual(localMem.api.getItem(DEMO_STORAGE_KEYS.DOC_SEQ), '5');
  assert.strictEqual(localMem.api.getItem(STORAGE_DOC_SEQ_KEY), '77', 'Production doc sequence must remain untouched');
  assert.strictEqual(getNextDocumentSequence([]), 6, 'Next demo sequence should be 6');

  const saveRes = await saveRecordedReceipt({
    id: 'demo-rec-1',
    nomorBerkas: 'BT/0006/04XII26',
    tanggalInput: '2026-12-04',
    fileName: 'contoh.png',
    posCode: 'A',
    posName: 'Pembelian Langsung',
    sellerOrRecipient: 'Toko Simulasi',
    keterangan: 'Tes Demo',
    items: [],
    totalAmount: 100000,
    journalLines: [],
    status: 'pending_journal',
    journalStatus: 'PENDING'
  });
  assert.strictEqual(saveRes.success, true);
  assert.strictEqual(saveRes.archiveStatus, 'simulated');
  assert.strictEqual(getRecordedReceipts().length, 1);

  setPendingJournalDraft({ nomorBerkas: 'BT/0006/04XII26', keterangan: 'Draft Demo' });
  assert.strictEqual(getPendingJournalDraft()?.nomorBerkas, 'BT/0006/04XII26');

  // Test 6: External Google Drive & Spreadsheet calls MUST short-circuit without network fetch
  const driveRes = await uploadHeavyFileToDrive('data:image/png;base64,iVBORw0KGgo=', 'test.png', 'image/png', { documentCode: 'BT/0006/04XII26' });
  assert.strictEqual(driveRes.success, true);
  assert.strictEqual(driveRes.status, 'SIMULATED');
  assert.strictEqual(driveRes.isMocked, true);

  const sheetRes = await syncRowsToGoogleSpreadsheet([
    {
      no: 1,
      kodeNomorBerkas: 'BT/0006/04XII26',
      tanggalCatatan: '2026-12-04',
      kodePosTransaksi: 'A',
      jenisTransaksi: 'Pembelian Langsung',
      namaItem: 'Kertas',
      kuantitas: 1,
      satuan: 'Rim',
      nominal: 50000,
      subtotalItem: 50000,
      totalTransaksi: 50000
    }
  ]);
  assert.strictEqual(sheetRes.success, true);
  assert.strictEqual(sheetRes.data?.isMocked, true);
  assert.strictEqual(sheetRes.data?.isDemo, true);

  const extResetRes = await resetExternalSpreadsheetAndDrive(true);
  assert.strictEqual(extResetRes.success, true);
  assert.strictEqual(extResetRes.isMockMode, true);
  assert.strictEqual(networkCalled, false, 'Zero network requests permitted in Demo Mode');

  // Test 7: Reset Demo Data clears only demo namespace
  await resetAutoRecordState();
  const cleared = clearDemoWorkspaceData();
  assert.strictEqual(cleared.transactions.length, 0);
  assert.strictEqual(localMem.api.getItem(DEMO_STORAGE_KEYS.DOC_SEQ), '0');
  assert.strictEqual(getRecordedReceipts().length, 0);
  assert.strictEqual(getPendingJournalDraft(), null);

  // Verify ALL seeded Production keys are 100% byte-for-byte intact
  for (const [k, v] of Object.entries(prodSnapshotBefore)) {
    assert.strictEqual(localMem.api.getItem(k), v, `Production key "${k}" was mutated during Demo Mode!`);
  }

  // Test 8: Reload sample data restores full dataset cleanly
  const reloaded = initializeDemoStorage(true);
  assert.strictEqual(reloaded.transactions.length, 4);
  assert.strictEqual(JSON.parse(localMem.api.getItem(DEMO_STORAGE_KEYS.TRANSACTIONS) || '[]').length, 4);

  console.log('PASS: All 8 Client Demo Mode & isolation assertions passed (0 leaks, 0 network calls).');
}

runTests().catch(err => {
  console.error('FAIL:', err);
  process.exit(1);
});
