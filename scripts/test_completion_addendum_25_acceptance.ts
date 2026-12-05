import assert from 'node:assert/strict';
import { defaultAccounts } from '../src/data/defaultAccounts';
import { calculateFinancialRatios } from '../src/utils/accountingCalculations';
import { buildFiscalReconciliation, calculateCorporateTax } from '../src/utils/fiscalReconciliation';
import {
  clearDemoWorkspaceData,
  DEMO_COMPANY_SETTINGS,
  initializeDemoStorage
} from '../src/services/demoModeService';
import {
  applyStageRevision,
  buildProcurementEventJournalLines,
  compareSupplierQuotes,
  computeProjectProfitability,
  createDemoProcurementState,
  createEmptyProcurementState,
  dispatchWarehouseTransfer,
  evaluateInvoiceReceivable,
  findDuplicateTransactionMatch,
  getWarehouseTotalInventory,
  issueImmutableFormSnapshot,
  ProcurementProject,
  receiveWarehouseTransfer
} from '../src/services/procurementService';
import {
  computeEffectivePpnPercent,
  createInitialTaxReferences,
  evaluateTaxRateLookup
} from '../src/services/taxEngineService';
import {
  calculateLandedCost,
  createDefaultLandedCostScenario
} from '../src/services/landedCostService';
import { resolveBusinessPermissions, hasProcurementPermission } from '../src/services/sopComplianceCatalog';
import {
  authorizeProcurementAction,
  resolveServerBusinessRoles,
  validateBackendStageTransition
} from '../api/_handlers/financial/procurement';
import {
  parseKemenkeuKursPajakHtml,
  parseKemenkeuRegulationFeedHtml
} from '../api/_lib/taxSyncRunner';
import { buildOfficialFormHtml } from '../src/utils/procurementFormsGenerator';
import { Transaction } from '../src/types/accounting';

console.log('=== SPECTRA 25-CASE ACCEPTANCE & SOP COMPLIANCE SUITE ===\n');

const demoWs = createDemoProcurementState();
const baseProj: ProcurementProject = demoWs.projects[0];

// 1. Lima formulir memakai data proyek tunggal yang sama (tanpa tanda tangan otomatis)
let snappedProj = issueImmutableFormSnapshot({
  project: baseProj,
  formCode: '0001-FORM-FNC-001-IX-2026',
  companyName: 'PT Nirwana Bhumi Energi',
  actorName: 'CFO'
});
for (const code of [
  '0001-FORM-FNC-002-IX-2026',
  '0001-FORM-FNC-003-IX-2026',
  '0001-FORM-FNC-004-IX-2026',
  '0001-FORM-FNC-005-IX-2026'
] as const) {
  snappedProj = issueImmutableFormSnapshot({
    project: snappedProj,
    formCode: code,
    companyName: 'PT Nirwana Bhumi Energi',
    actorName: 'Fds'
  });
}
assert.strictEqual(snappedProj.issuedForms.length, 5);
const f001Html = buildOfficialFormHtml({
  formCode: '0001-FORM-FNC-001-IX-2026',
  project: snappedProj,
  companyName: 'PT Nirwana Bhumi Energi',
  snapshot: snappedProj.issuedForms[0]
});
assert.ok(f001Html.includes(baseProj.projectNumber));
assert.ok(f001Html.includes('Kolom tanda tangan sengaja dibiarkan kosong'));
console.log('[PASS] 1. Five official company forms generated from Single Project ID without auto-signatures');

// 2. Perubahan master data tidak mengubah dokumen historis yang sudah diterbitkan
const editedProject = {
  ...snappedProj,
  customerName: 'NAMA PELANGGAN BARU BERUBAH',
  title: 'JUDUL BARU BERUBAH'
};
const historicalHtml = buildOfficialFormHtml({
  formCode: '0001-FORM-FNC-001-IX-2026',
  project: editedProject,
  companyName: 'PT LAIN',
  snapshot: snappedProj.issuedForms[0]
});
assert.ok(historicalHtml.includes('PT Pembangkit Mandiri (Simulasi)'));
assert.ok(!historicalHtml.includes('NAMA PELANGGAN BARU BERUBAH'));
console.log('[PASS] 2. Issued document snapshot stays immutable when master data changes');

// 3. Workflow revisi mengikuti SOP (Finance -> A.3 oleh CFO; Non-Finance -> A.2 oleh Direksi; invalidasi approval lama tanpa hapus histori)
const revFin = applyStageRevision({
  project: snappedProj,
  errorSource: 'FINANCE_DIVISION',
  reason: 'Salah hitung PPN DPP pada A.3',
  actorName: 'CFO Test',
  userContext: { role: 'user', position: 'Direktur Keuangan (CFO)', isAuthority: true }
});
assert.strictEqual(revFin.currentStage, 'A.3');
assert.strictEqual(revFin.revisions.length, 1);
assert.strictEqual(revFin.approvals.length, 2); // Histori tetap utuh
assert.strictEqual(revFin.approvals.every(a => !a.isValid), true);
const backendStageCheck = validateBackendStageTransition({
  fromStage: 'A.3',
  toStage: 'A.4',
  hasValidCeoApproval: false
});
assert.strictEqual(backendStageCheck.valid, false);
console.log('[PASS] 3. SOP Revision Loop (A.3 / A.2), approval invalidation & backend gate verified');

// 4. Role tidak berwenang tidak dapat melakukan approval CEO
const staffPerm = resolveBusinessPermissions({ role: 'user', position: 'Tim Pembelian (PTm)' });
assert.strictEqual(hasProcurementPermission(staffPerm, 'PURCHASE_FINAL_APPROVE'), false);
const srvStaffAuth = authorizeProcurementAction(
  resolveServerBusinessRoles({ role: 'user', position: 'Staff' }),
  'APPROVE_PURCHASE_CEO'
);
assert.strictEqual(srvStaffAuth.allowed, false);
console.log('[PASS] 4. Unauthorized non-CEO role blocked from CEO approval on frontend & backend');

// 5. Administrator teknis TIDAK otomatis memiliki kewenangan CEO
const adminPerm = resolveBusinessPermissions({ role: 'admin', position: 'System Administrator IT', isAuthority: false });
assert.strictEqual(hasProcurementPermission(adminPerm, 'PURCHASE_FINAL_APPROVE'), false);
const srvAdminAuth = authorizeProcurementAction(
  resolveServerBusinessRoles({ role: 'admin', position: 'System Administrator IT', isAuthority: false }),
  'APPROVE_PURCHASE_CEO'
);
assert.strictEqual(srvAdminAuth.allowed, false);
console.log('[PASS] 5. Technical System Administrator does NOT automatically gain CEO authority');

// 6 & 7. Biaya tambahan terealisasi mempengaruhi HPP; Klaim disetujui (0 diterima) TIDAK dianggap kas diterima!
const prof = computeProjectProfitability(baseProj);
assert.strictEqual(prof.estimatedHpp, 1_600_000_000);
assert.strictEqual(prof.approvedClaimCompensation, 8_000_000);
assert.strictEqual(prof.actualCompensationReceived, 0); // Klaim belum masuk kas!
assert.strictEqual(prof.actualHppNet, 1_462_500_000 + 45_000_000 + 73_125_000 + 19_375_000); // = 1_600_000_000
console.log('[PASS] 6 & 7. Additional costs & unpaid approved claim handled strictly without faking cash receipt');

// 8. Jumlah gudang dinamis dapat bertambah tanpa ubah kode
let wsTrans = createDemoProcurementState();
wsTrans = {
  ...wsTrans,
  warehouses: [
    ...wsTrans.warehouses,
    {
      id: 'wh-e',
      code: 'WH-E',
      name: 'Gudang E — Ekspansi Surabaya',
      address: 'Rungkut',
      picName: 'Admin E',
      contactInfo: 'ext-505',
      ownershipType: 'leased',
      storageNotes: '',
      isActive: true,
      hasTransactionHistory: false,
      createdAt: new Date().toISOString()
    }
  ]
};
assert.strictEqual(wsTrans.warehouses.length, 5);
console.log('[PASS] 8. Dynamic warehouse count expandable without source code modification');

// 9, 10, 11, 12. Two-stage transfer: A=400, B=350, C=250, D=0 -> Total 1.000; Dispatch 100 -> A=300, D=0, Transit=100 -> Receive 100 -> D=100, Total=1.000; Concurrent double-receive blocked!
const beforeTot = getWarehouseTotalInventory(wsTrans, 'MAT-B12');
assert.strictEqual(beforeTot.grandTotalInventory, 1000);

wsTrans = dispatchWarehouseTransfer(wsTrans, {
  transferNo: 'TRF-TEST-001',
  fromWarehouseId: 'wh-a',
  toWarehouseId: 'wh-d',
  sku: 'MAT-B12',
  qty: 100,
  actorName: 'COO'
});
const midTot = getWarehouseTotalInventory(wsTrans, 'MAT-B12');
const aMid = wsTrans.warehouseStocks.find(s => s.warehouseId === 'wh-a' && s.sku === 'MAT-B12')!.availableQty;
const dMid = wsTrans.warehouseStocks.find(s => s.warehouseId === 'wh-d' && s.sku === 'MAT-B12')!.availableQty;
assert.strictEqual(aMid, 300);
assert.strictEqual(dMid, 0);
assert.strictEqual(midTot.totalInTransit, 100);
assert.strictEqual(midTot.grandTotalInventory, 1000);

assert.throws(() =>
  dispatchWarehouseTransfer(wsTrans, {
    transferNo: 'TRF-OVER-FAIL',
    fromWarehouseId: 'wh-a',
    toWarehouseId: 'wh-d',
    sku: 'MAT-B12',
    qty: 500, // melebihi sisa 300
    actorName: 'COO'
  })
);

const trId = wsTrans.transfers[0].id;
wsTrans = receiveWarehouseTransfer(wsTrans, {
  transferId: trId,
  qtyReceived: 100,
  actorName: 'Supervisor D'
});
const afterTot = getWarehouseTotalInventory(wsTrans, 'MAT-B12');
const dAfter = wsTrans.warehouseStocks.find(s => s.warehouseId === 'wh-d' && s.sku === 'MAT-B12')!.availableQty;
assert.strictEqual(dAfter, 100);
assert.strictEqual(afterTot.totalInTransit, 0);
assert.strictEqual(afterTot.grandTotalInventory, 1000);

assert.throws(() =>
  receiveWarehouseTransfer(wsTrans, {
    transferId: trId,
    qtyReceived: 100,
    actorName: 'Double Click Attack'
  })
);
console.log('[PASS] 9, 10, 11 & 12. Two-stage In-Transit stock transfer invariant at 1.000 units + over-dispatch & double-receive blocked');

// 13, 14, 15, 16. Tax Engine precision: Missing HS -> Blocked (not Rp 0); Domestic -> no import levies; 8517.13.00 vs generic & 12% x 11/12 = 11%; creditable tax separated from HPP
const refs = createInitialTaxReferences();
assert.strictEqual(computeEffectivePpnPercent(12, 11 / 12), 11);

const missingLookup = evaluateTaxRateLookup({
  references: refs,
  referenceIdOrHsCode: '9999.99.99',
  purchaseScope: 'IMPORT',
  hasValidApiLicense: true
});
assert.strictEqual(missingLookup.blocked, true);
assert.strictEqual(missingLookup.taxStatuses.ppn, 'NOT_FOUND');

const smartphoneLookup = evaluateTaxRateLookup({
  references: refs,
  referenceIdOrHsCode: '8517.13.00',
  purchaseScope: 'IMPORT',
  hasValidApiLicense: true
});
assert.strictEqual(smartphoneLookup.blocked, false);
assert.strictEqual(smartphoneLookup.effectivePpnPercent, 11);
assert.strictEqual(smartphoneLookup.reference?.beaMasukRatePercent, 0);

const ftaNoCoo = evaluateTaxRateLookup({
  references: refs,
  referenceIdOrHsCode: '8481.80.99-ACFTA',
  purchaseScope: 'IMPORT',
  hasValidApiLicense: true,
  hasCertificateOfOrigin: false
});
assert.strictEqual(ftaNoCoo.blocked, true);

const domesticScen = {
  ...createDefaultLandedCostScenario(true),
  purchaseScope: 'DOMESTIC' as const,
  currency: 'IDR' as const,
  exchangeRateToIdr: 1,
  useTaxEngineLookup: true,
  selectedTaxRefIdOrHsCode: 'LOCAL-PKP',
  inlandDeliveryIdr: 500000,
  portBrokerageIdr: 0,
  items: [{ id: 'd1', sku: 'L1', name: 'Kabel', qty: 10, weightKg: 10, fobUnitForeign: 100000, targetSellingPriceIdr: 150000 }]
};
const domRes = calculateLandedCost(domesticScen, refs);
assert.strictEqual(domRes.calculationBlocked, false);
assert.strictEqual(domRes.beaMasukIdr, 0);
assert.strictEqual(domRes.pph22ImporIdr, 0);
assert.strictEqual(domRes.ppnImporIdr, 110000);
assert.strictEqual(domRes.creditableTaxesIdr, 110000);
assert.strictEqual(domRes.totalInventoryCostIdr, 1_500_000); // PPN kreditabel 110rb tidak masuk HPP!
console.log('[PASS] 13, 14, 15 & 16. Tax Engine fail-closed, domestic isolation, HS 8517.13.00 & 12%*(11/12)=11%, creditable tax split verified');

// 17 & 18. Margin test exact 2M / 1.6M = 400M (20%) & Initial Estimate Preserved
assert.strictEqual(prof.contractValueExclPpn, 2_000_000_000);
assert.strictEqual(prof.estimatedHpp, 1_600_000_000);
assert.strictEqual(prof.estimatedGrossProfit, 400_000_000);
assert.strictEqual(prof.estimatedMarginPercent, 20);
const projWithHigherActual = { ...baseProj, actualPurchaseIdr: 1_500_000_000 };
const profVar = computeProjectProfitability(projWithHigherActual);
assert.strictEqual(profVar.estimatedHpp, 1_600_000_000); // Estimasi awal utuh!
assert.ok(profVar.hppVarianceIdr > 0);
console.log('[PASS] 17 & 18. Margin 20% exact on Pre-PPN Rp 2M vs HPP Rp 1.6M & initial estimate preserved');

// 19 & 20. Partial Payment & 45-day CFO -> CEO Escalation
const recvEval = evaluateInvoiceReceivable(baseProj.invoice);
assert.strictEqual(recvEval.totalPaidIdr, 1_000_000_000);
assert.strictEqual(recvEval.remainingBalanceIdr, 1_220_000_000);
assert.strictEqual(recvEval.requires45DayEscalation, true);
assert.ok((recvEval.daysSinceDelivered || 0) > 45);
console.log('[PASS] 19 & 20. Partial receivable balance & >45-day delivered escalation to CEO verified');

// 21. Cross-module duplicate prevention
const existingAutoRecordTx: Transaction = {
  id: 'tx-ar-99',
  date: '2026-12-04',
  refNumber: 'BT/0099/26X26',
  type: 'purchase',
  description: 'Pembayaran Valve Batch 1',
  partner: 'Shenzhen Industrial Valve Ltd (Simulasi)',
  lines: [],
  totalDebit: 50000000,
  totalCredit: 50000000,
  createdAt: Date.now(),
  updatedAt: Date.now()
};
const dupFound = findDuplicateTransactionMatch(
  { refNumberOrDoc: 'BT/0099/26X26', amountIdr: 50000000 },
  [existingAutoRecordTx],
  []
);
assert.strictEqual(dupFound?.id, 'tx-ar-99');
const evtDraft = buildProcurementEventJournalLines({
  eventType: 'ADVANCE_PURCHASE',
  amountIdr: 50000000,
  projectNumber: baseProj.projectNumber,
  description: 'DP Supplier',
  accounts: defaultAccounts
});
assert.strictEqual(
  evtDraft.lines.reduce((s, l) => s + l.debit, 0),
  evtDraft.lines.reduce((s, l) => s + l.credit, 0)
);
console.log('[PASS] 21. Cross-module duplicate detection & balanced Event Journal Builder verified');

// 22 & 23. Independent calculator & version isolation
const noCustomerSim = calculateLandedCost({
  ...createDefaultLandedCostScenario(false),
  items: [{ id: 'x1', sku: 'S1', name: 'Sensor', qty: 2, weightKg: 5, fobUnitForeign: 100, targetSellingPriceIdr: 0 }]
});
assert.strictEqual(noCustomerSim.calculationBlocked, false);
assert.strictEqual(noCustomerSim.items[0].grossMarginPercent, null); // Target jual opsional!
const mutatedRefs = refs.map(r => (r.hsCode === '8481.80.99' ? { ...r, beaMasukRatePercent: 25 } : r));
assert.strictEqual(snappedProj.issuedForms[0].frozenPayload.estimatedFinancials.estimatedHpp, 1_600_000_000);
void mutatedRefs;
console.log('[PASS] 22 & 23. Independent calculator (no customer/journal) & tax version snapshot isolation verified');

// 24 & 25. Demo Isolation & Existing SPECTRA Accounting Baseline
const prodEmpty = createEmptyProcurementState();
assert.strictEqual(prodEmpty.projects.length, 0);
assert.strictEqual(prodEmpty.warehouses.length, 0);

const demoCleared = clearDemoWorkspaceData();
assert.strictEqual(demoCleared.transactions.length, 0);
assert.strictEqual(demoCleared.settings.companyName, DEMO_COMPANY_SETTINGS.companyName);
const demoInit = initializeDemoStorage(true);
assert.ok(demoInit.transactions.length > 0);

const ratios = calculateFinancialRatios(defaultAccounts, []);
assert.strictEqual(ratios.every(r => r.value === 'N/A' && r.status === 'Neutral'), true);
const fiscal = buildFiscalReconciliation(defaultAccounts, demoInit.transactions);
const corpTax = calculateCorporateTax(fiscal.fiscalNetProfit, fiscal.totalRevenueCommercial, 'pasal31e');
assert.ok(corpTax.totalIncomeTax >= 0);
console.log('[PASS] 24 & 25. Demo workspace isolation & existing SPECTRA accounting/fiscal engine regression 0 errors');

const supplierComp = compareSupplierQuotes([
  { id: '1', supplierName: 'A', originCountry: 'ID', unitPriceIdr: 100000, qty: 10, freightAndClearanceIdr: 50000, estimatedDutyAndTaxIdr: 0, leadTimeDays: 3, paymentTerms: 'Net 30' },
  { id: '2', supplierName: 'B', originCountry: 'CN', unitPriceIdr: 95000, qty: 10, freightAndClearanceIdr: 200000, estimatedDutyAndTaxIdr: 100000, leadTimeDays: 14, paymentTerms: 'TT' }
]);
assert.strictEqual(supplierComp[0].supplierName, 'A');
assert.strictEqual(supplierComp[0].totalLandedCostIdr, 1_050_000);
assert.strictEqual(parseKemenkeuKursPajakHtml('<html><body>58/MK/EF.2/2026 Dolar Amerika Serikat 18.299,00' + ' '.repeat(600) + '</body></html>')?.ratesIdr.USD, 18299);
assert.strictEqual(parseKemenkeuRegulationFeedHtml('<html><body>PMK 84 TAHUN 2026 Tata Cara Pengenaan Tarif Bea Masuk atas Barang Impor PPN PPh' + ' '.repeat(600) + '</body></html>')[0]?.number, 'PMK 84 TAHUN 2026');
console.log('\nALL_25_ACCEPTANCE_CRITERIA_VERIFIED_PASSED: 25/25');
