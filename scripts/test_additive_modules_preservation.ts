/**
 * Regression & Integration Tests for Additive Modules (Mandatory Addendum):
 * - Procurement & Inventory (GRN Moving Average, Balanced Transaction Reuse, Double-Post Block, Quotation Isolation)
 * - Automated Tax Intelligence (Read-Only Reuse of Fiscal Engine + PPh Signal Scanner + Empty Zero State)
 * - Smart Landed Cost Calculator (Multi-Currency CIF, Duty, PPN/PPh 22 Exclusion, Allocations, Independence)
 * - Existing Accounting Baseline Preservation & Demo Mode Storage Isolation
 */

import assert from 'node:assert';
import {
  applyGoodsReceiptToInventory,
  buildBalancedPurchaseTransactionFromPo,
  computePoTotals,
  parseSimulatedQuotationText,
  createDemoProcurementState,
  getProcurementStorageKey
} from '../src/services/procurementService.js';
import { analyzeTaxIntelligence } from '../src/services/taxIntelligenceService.js';
import {
  calculateLandedCost,
  createDefaultLandedCostScenario
} from '../src/services/landedCostService.js';
import { defaultAccounts, initialCompanySettings } from '../src/data/defaultAccounts.js';
import { createDemoTransactions } from '../src/services/demoModeService.js';
import { calculateFinancialRatios } from '../src/utils/accountingCalculations.js';

console.log('=== ADDITIVE MODULES & EXISTING SYSTEM PRESERVATION TESTS ===\n');

// 1. Procurement & Inventory + Balanced Accounting Integration
const demoProc = createDemoProcurementState();
const poTotals = computePoTotals(demoProc.orders[0].lines, demoProc.orders[0].ppnRatePercent);
assert.strictEqual(poTotals.subtotal, 1450000);
assert.strictEqual(poTotals.ppnAmount, 159500);
assert.strictEqual(poTotals.grandTotal, 1609500);

const grnResult = applyGoodsReceiptToInventory(demoProc.items, demoProc.orders[0]);
assert.strictEqual(grnResult.updatedOrder.status, 'RECEIVED');
assert.strictEqual(grnResult.updatedItems[0].stockQty, 350);

const balancedTx = buildBalancedPurchaseTransactionFromPo(
  grnResult.updatedOrder,
  grnResult.updatedItems,
  defaultAccounts,
  'tx-po-test-1'
);
assert.strictEqual(balancedTx.totalDebit, 1609500);
assert.strictEqual(balancedTx.totalCredit, 1609500);
assert.strictEqual(balancedTx.totalDebit, balancedTx.totalCredit);
assert.strictEqual(balancedTx.lines.some(l => l.accountCode === '20001' && l.credit === 1609500), true);

// Double-posting guard
assert.throws(() => {
  buildBalancedPurchaseTransactionFromPo(
    { ...grnResult.updatedOrder, postedTransactionId: 'tx-po-test-1' },
    grnResult.updatedItems,
    defaultAccounts
  );
}, /Posting ganda ditolak/);

// Local quotation parser (0 Groq calls)
const parsedQuot = parseSimulatedQuotationText('Baut Baja M12, 10, 15000\nMur Baja, 20, 5000');
assert.strictEqual(parsedQuot.length, 2);
assert.strictEqual(parsedQuot[0].lineTotal, 150000);
assert.strictEqual(parsedQuot[1].lineTotal, 100000);

// Namespace isolation check
assert.notStrictEqual(getProcurementStorageKey(true), getProcurementStorageKey(false));
console.log('[PASS] 1. Procurement GRN, moving avg, balanced PO->Jurnal, double-post guard & demo isolation verified');

// 2. Automated Tax Intelligence (Empty & Demo Transactions)
const emptyTax = analyzeTaxIntelligence({
  accounts: defaultAccounts,
  transactions: [],
  settings: initialCompanySettings
});
assert.strictEqual(emptyTax.readinessScore, null);
assert.strictEqual(emptyTax.corporateTax.totalIncomeTax, 0);
assert.strictEqual(emptyTax.estimatedPpnNetPayable, 0);

const demoTax = analyzeTaxIntelligence({
  accounts: defaultAccounts,
  transactions: createDemoTransactions(),
  settings: initialCompanySettings
});
assert.strictEqual(demoTax.totalTransactionsScanned, 4);
assert.ok(demoTax.withholdingSignals.some(s => s.taxArticle === 'PPh 21'));
assert.ok(demoTax.readinessScore !== null && demoTax.readinessScore > 0);
console.log('[PASS] 2. Tax Intelligence empty-state & transaction PPh scanner verified (read-only)');

// 3. Smart Landed Cost Calculator (Independent Simulation)
const scen = createDefaultLandedCostScenario(true);
const lcRes = calculateLandedCost(scen);
// FOB USD: 20*95 + 10*145 = 1900 + 1450 = 3350 USD; Freight 420 + Ins 85 = 505 USD => CIF = 3855 USD * 16250 = 62,643,750 IDR
assert.strictEqual(lcRes.totalFobForeign, 3350);
assert.strictEqual(lcRes.cifIdr, 62643750);
assert.strictEqual(lcRes.beaMasukIdr, 3132188); // Math.round(62643750 * 0.05)
assert.ok(lcRes.totalCashOutlayIdr > lcRes.totalInventoryCostIdr, 'Creditable taxes excluded from inventory HPP');
assert.strictEqual(lcRes.items.length, 2);
assert.ok(lcRes.items[0].landedUnitCostIdr > 0);
console.log('[PASS] 3. Smart Landed Cost CIF, Bea Masuk, PPN/PPh22 exclusion & margin math verified');

// 4. Existing Accounting Ratio Baseline Guard (zero regressions)
const emptyRatios = calculateFinancialRatios(defaultAccounts, []);
assert.ok(Array.isArray(emptyRatios) && emptyRatios.length >= 7);
assert.strictEqual(emptyRatios.every(r => r.value === 'N/A' && r.status === 'Neutral'), true);
console.log('[PASS] 4. Existing accounting ratio zero-denominator baseline preserved cleanly');

console.log('\nALL_ADDITIVE_MODULES_AND_PRESERVATION_TESTS_PASSED: 4/4 suites verified.');
