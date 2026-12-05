/**
 * SPECTRA Smart Landed Cost Calculator Service
 * ALAT SIMULASI INDEPENDEN — TIDAK MEMENGARUHI PEMBUKUAN AKTIF ATAU DATABASE.
 *
 * Menutup seluruh spesifikasi:
 * - Dua kondisi pembelian: DOMESTIC (Dalam Negeri) vs IMPORT (Luar Negeri).
 * - Dua mode kalkulasi: PRICE_TAX (Harga & Pajak) vs TOTAL_IMPORT_COST (Biaya Total Impor).
 * - Tiga metode input: MANUAL, SMART_LINK, AI_QUOTATION (parser lokal / opsional AI).
 * - Terhubung ke Tax Engine (`evaluateTaxRateLookup`): gagal cari tarif -> BLOCKED (bukan Rp 0).
 * - Pembelian lokal TIDAK dikenakan Bea Masuk, PPN Impor, atau PPh 22 Impor.
 * - Pajak kreditabel (PPN Masukan PKP & PPh 22 Impor) dipisahkan dari HPP Persediaan.
 * - Tidak mewajibkan nama pelanggan, harga jual, atau persetujuan; tidak pernah membuat jurnal.
 */

import { isDemoModeActive } from './demoModeService';
import {
  evaluateTaxRateLookup,
  loadTaxEngineState,
  PurchaseScope,
  TaxLookupResult,
  TaxReferenceEntry
} from './taxEngineService';

export type SupportedCurrency = 'IDR' | 'USD' | 'SGD' | 'EUR' | 'CNY';
export type CostAllocationMethod = 'value' | 'weight' | 'qty';
export type Pph22ImportMode = 'API_2_5' | 'NON_API_7_5' | 'EXEMPT_0';
export type CalculatorMode = 'TOTAL_IMPORT_COST' | 'PRICE_TAX';
export type CalculatorInputMethod = 'MANUAL' | 'SMART_LINK' | 'AI_QUOTATION';

export interface LandedCostLineInput {
  id: string;
  sku: string;
  name: string;
  qty: number;
  weightKg: number;
  fobUnitForeign: number;
  targetSellingPriceIdr: number; // Opsional (boleh 0; tidak wajib untuk simulasi harga/pajak)
  taxReferenceIdOrHsCode?: string;
}

export interface LandedCostScenarioInput {
  id: string;
  name: string;
  purchaseScope: PurchaseScope;
  calculationMode: CalculatorMode;
  inputMethod: CalculatorInputMethod;
  currency: SupportedCurrency;
  exchangeRateToIdr: number;
  // Pengaturan Pembelian Domestik
  supplierIsPkp?: boolean;
  priceIncludesTax?: boolean;
  domesticDiscountIdr?: number;
  // Pengaturan Pembelian Impor
  freightForeign: number;
  insuranceForeign: number;
  beaMasukRatePercent: number;
  ppnImporRatePercent: number;
  ppnLegalRatePercent?: number;
  ppnDppFactor?: number;
  pph22Mode: Pph22ImportMode;
  ppnbmRatePercent?: number;
  hasCertificateOfOrigin?: boolean;
  selectedTaxRefIdOrHsCode?: string;
  useTaxEngineLookup?: boolean;
  // Biaya Logistik Lokal & Metode
  portBrokerageIdr: number;
  inlandDeliveryIdr: number;
  allocationMethod: CostAllocationMethod;
  isCreditableTaxExcluded: boolean; // PPN & PPh22 dipisah dari HPP jika dapat dikreditkan
  sourceLinkOrQuotationText?: string;
  items: LandedCostLineInput[];
}

export interface LandedCostLineResult extends LandedCostLineInput {
  fobTotalForeign: number;
  fobTotalIdr: number;
  cifIdr: number;
  allocatedDutyIdr: number;
  allocatedTaxesIdr: number;
  allocatedLogisticsIdr: number;
  totalLandedCostInventoryIdr: number;
  totalCashOutlayIdr: number;
  landedUnitCostIdr: number;
  unitGrossMarginIdr: number;
  grossMarginPercent: number | null;
}

export interface LandedCostSimulationResult {
  purchaseScope: PurchaseScope;
  taxLookup: TaxLookupResult | null;
  calculationBlocked: boolean;
  blockReason?: string;
  totalFobForeign: number;
  totalFobIdr: number;
  domesticNetGoodsIdr: number;
  totalFreightIdr: number;
  totalInsuranceIdr: number;
  cifIdr: number;
  beaMasukIdr: number;
  nilaiImporIdr: number;
  ppnbmIdr: number;
  ppnImporIdr: number; // Atau PPN Masukan Domestik bila DOMESTIC
  pph22ImporIdr: number;
  localLogisticsIdr: number;
  totalCashOutlayIdr: number;
  totalInventoryCostIdr: number;
  creditableTaxesIdr: number;
  nonCreditableTaxesIncludedInHppIdr: number;
  items: LandedCostLineResult[];
}

export const LANDED_COST_STORAGE_KEY = 'spectra_landed_cost_scenarios_v1';
export const DEMO_LANDED_COST_STORAGE_KEY = 'spectra_demo_landed_cost_scenarios_v1';

export function createDefaultLandedCostScenario(isDemo = isDemoModeActive()): LandedCostScenarioInput {
  return {
    id: isDemo ? 'lc-demo-001' : `lc-${Date.now()}`,
    name: isDemo ? 'Simulasi Impor Valve & Sensor (DEMO)' : 'Simulasi Pengadaan & Landed Cost',
    purchaseScope: 'IMPORT',
    calculationMode: 'TOTAL_IMPORT_COST',
    inputMethod: 'MANUAL',
    currency: 'USD',
    exchangeRateToIdr: 16250,
    supplierIsPkp: true,
    priceIncludesTax: false,
    domesticDiscountIdr: 0,
    freightForeign: 420,
    insuranceForeign: 85,
    beaMasukRatePercent: 5,
    ppnImporRatePercent: 11,
    ppnLegalRatePercent: 12,
    ppnDppFactor: 11 / 12,
    pph22Mode: 'API_2_5',
    ppnbmRatePercent: 0,
    hasCertificateOfOrigin: false,
    selectedTaxRefIdOrHsCode: '8481.80.99',
    useTaxEngineLookup: false,
    portBrokerageIdr: 3500000,
    inlandDeliveryIdr: 1850000,
    allocationMethod: 'value',
    isCreditableTaxExcluded: true,
    items: [
      {
        id: 'lc-it-1',
        sku: 'VLV-SS316-2IN',
        name: 'Industrial Ball Valve SS316 2"',
        qty: 20,
        weightKg: 140,
        fobUnitForeign: 95,
        targetSellingPriceIdr: 2450000
      },
      {
        id: 'lc-it-2',
        sku: 'SNS-PRS-420',
        name: 'Pressure Transmitter 4-20mA',
        qty: 10,
        weightKg: 25,
        fobUnitForeign: 145,
        targetSellingPriceIdr: 3650000
      }
    ]
  };
}

export function loadLandedCostScenario(isDemo = isDemoModeActive()): LandedCostScenarioInput {
  const key = isDemo ? DEMO_LANDED_COST_STORAGE_KEY : LANDED_COST_STORAGE_KEY;
  if (typeof localStorage === 'undefined') {
    return createDefaultLandedCostScenario(isDemo);
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) {
        const defaults = createDefaultLandedCostScenario(isDemo);
        return { ...defaults, ...parsed };
      }
    }
  } catch {
    // fallback safe
  }
  const initial = createDefaultLandedCostScenario(isDemo);
  saveLandedCostScenario(initial, isDemo);
  return initial;
}

export function saveLandedCostScenario(
  scenario: LandedCostScenarioInput,
  isDemo = isDemoModeActive()
): void {
  if (typeof localStorage === 'undefined') return;
  const key = isDemo ? DEMO_LANDED_COST_STORAGE_KEY : LANDED_COST_STORAGE_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(scenario));
  } catch {}
}

/**
 * Parser Smart Product Link (Lokal & Aman — tanpa scraping/request eksternal berisiko).
 * Mengekstrak hint nama produk, mata uang, harga, dan qty dari URL marketplace/katalog atau deskripsi.
 */
export function parseSmartProductLinkInput(rawUrlOrText: string): {
  suggestedName: string;
  detectedCurrency: SupportedCurrency | null;
  detectedPrice: number | null;
  detectedQty: number;
  note: string;
} {
  const text = (rawUrlOrText || '').trim();
  if (!text) {
    return { suggestedName: '', detectedCurrency: null, detectedPrice: null, detectedQty: 1, note: 'Tempel tautan produk atau spesifikasi barang.' };
  }

  let suggestedName = 'Produk dari Smart Link';
  try {
    if (/^https?:\/\//i.test(text)) {
      const u = new URL(text);
      const segments = u.pathname
        .split('/')
        .map(s => decodeURIComponent(s).replace(/[-_]+/g, ' ').trim())
        .filter(s => s.length > 3 && !/^\d+$/.test(s) && !/^dp|item|product$/i.test(s));
      if (segments.length > 0) {
        suggestedName = segments[segments.length - 1].slice(0, 80);
      } else {
        suggestedName = `Produk (${u.hostname})`;
      }
    } else {
      suggestedName = text.split(/[,\n|]/)[0].trim().slice(0, 80);
    }
  } catch {
    suggestedName = text.slice(0, 80);
  }

  let detectedCurrency: SupportedCurrency | null = null;
  if (/usd|\$/i.test(text)) detectedCurrency = 'USD';
  else if (/sgd|s\$/i.test(text)) detectedCurrency = 'SGD';
  else if (/eur|€/i.test(text)) detectedCurrency = 'EUR';
  else if (/cny|rmb|¥/i.test(text)) detectedCurrency = 'CNY';
  else if (/rp|idr/i.test(text)) detectedCurrency = 'IDR';

  const priceMatch = text.match(/(?:usd|\$|rp|idr|sgd|eur|cny)\s*([\d.,]+)/i) || text.match(/[?&](?:price|harga)=([\d.]+)/i);
  let detectedPrice: number | null = null;
  if (priceMatch && priceMatch[1]) {
    const normalized = priceMatch[1].replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
    const num = Number(normalized);
    if (Number.isFinite(num) && num > 0) detectedPrice = num;
  }

  const qtyMatch = text.match(/[?&](?:qty|jumlah)=([\d]+)/i);
  const detectedQty = qtyMatch ? Math.max(1, Number(qtyMatch[1]) || 1) : 1;

  return {
    suggestedName,
    detectedCurrency,
    detectedPrice,
    detectedQty,
    note: detectedPrice
      ? `Hint harga terdeteksi (${detectedCurrency || 'N/A'} ${detectedPrice}); verifikasi kembali terhadap penawaran supplier resmi.`
      : 'Nama barang berhasil diambil dari tautan; masukkan harga satuan sesuai penawaran.'
  };
}

/**
 * Menghitung landed cost deterministik untuk DOMESTIC maupun IMPORT.
 * Jika `useTaxEngineLookup === true`, sistem menguji tarif di Tax Engine dan memblokir
 * kalkulasi (`calculationBlocked: true`) bila tarif belum ditemukan/unverified (bukan Rp 0!).
 */
export function calculateLandedCost(
  scenario: LandedCostScenarioInput,
  customReferences?: TaxReferenceEntry[]
): LandedCostSimulationResult {
  const scope: PurchaseScope = scenario.purchaseScope === 'DOMESTIC' ? 'DOMESTIC' : 'IMPORT';
  const rate = scope === 'DOMESTIC' && scenario.currency === 'IDR'
    ? 1
    : Math.max(1, Number(scenario.exchangeRateToIdr) || 1);

  let taxLookup: TaxLookupResult | null = null;
  let effectiveBmRate = scope === 'DOMESTIC' ? 0 : Math.max(0, Number(scenario.beaMasukRatePercent) || 0) / 100;
  let effectivePpnRate = Math.max(0, Number(scenario.ppnImporRatePercent) || 0) / 100;
  let effectivePph22Rate =
    scope === 'DOMESTIC' || scenario.pph22Mode === 'EXEMPT_0'
      ? 0
      : scenario.pph22Mode === 'NON_API_7_5'
      ? 0.075
      : 0.025;
  let effectivePpnbmRate = scope === 'DOMESTIC' ? 0 : Math.max(0, Number(scenario.ppnbmRatePercent) || 0) / 100;

  if (scenario.useTaxEngineLookup) {
    const refs = customReferences || loadTaxEngineState().references;
    taxLookup = evaluateTaxRateLookup({
      references: refs,
      referenceIdOrHsCode: scenario.selectedTaxRefIdOrHsCode || '',
      purchaseScope: scope,
      hasValidApiLicense: scenario.pph22Mode === 'API_2_5' ? true : scenario.pph22Mode === 'NON_API_7_5' ? false : null,
      hasCertificateOfOrigin: Boolean(scenario.hasCertificateOfOrigin)
    });

    if (taxLookup.blocked || !taxLookup.reference) {
      return {
        purchaseScope: scope,
        taxLookup,
        calculationBlocked: true,
        blockReason: taxLookup.blockReason || 'Referensi pajak belum terverifikasi atau tidak ditemukan.',
        totalFobForeign: 0,
        totalFobIdr: 0,
        domesticNetGoodsIdr: 0,
        totalFreightIdr: 0,
        totalInsuranceIdr: 0,
        cifIdr: 0,
        beaMasukIdr: 0,
        nilaiImporIdr: 0,
        ppnbmIdr: 0,
        ppnImporIdr: 0,
        pph22ImporIdr: 0,
        localLogisticsIdr: 0,
        totalCashOutlayIdr: 0,
        totalInventoryCostIdr: 0,
        creditableTaxesIdr: 0,
        nonCreditableTaxesIncludedInHppIdr: 0,
        items: []
      };
    }

    effectiveBmRate = scope === 'DOMESTIC' ? 0 : taxLookup.reference.beaMasukRatePercent / 100;
    effectivePpnRate = taxLookup.effectivePpnPercent / 100;
    effectivePph22Rate =
      scope === 'DOMESTIC' ? 0 : (taxLookup.applicablePph22Percent ?? 0) / 100;
    effectivePpnbmRate = scope === 'DOMESTIC' ? 0 : (taxLookup.reference.ppnbmRatePercent || 0) / 100;
  }

  // Hitung basis barang
  const rawLines = scenario.items.map(it => {
    const qty = Math.max(0, Number(it.qty) || 0);
    const weightKg = Math.max(0, Number(it.weightKg) || 0);
    const fobUnitForeign = Math.max(0, Number(it.fobUnitForeign) || 0);
    const fobTotalForeign = qty * fobUnitForeign;
    const rawIdr = fobTotalForeign * rate;
    return { ...it, qty, weightKg, fobUnitForeign, fobTotalForeign, fobTotalIdr: rawIdr };
  });

  const rawGoodsTotalIdr = rawLines.reduce((s, l) => s + l.fobTotalIdr, 0);
  const totalFobForeign = rawLines.reduce((s, l) => s + l.fobTotalForeign, 0);

  // Kondisi A: Pembelian Dalam Negeri (TANPA Bea Masuk / PPh 22 Impor / PIB)
  if (scope === 'DOMESTIC') {
    const discountIdr = Math.min(rawGoodsTotalIdr, Math.max(0, Number(scenario.domesticDiscountIdr) || 0));
    const afterDiscountIdr = Math.max(0, rawGoodsTotalIdr - discountIdr);
    const applyDomesticPpn = scenario.supplierIsPkp !== false && effectivePpnRate > 0;
    let netGoodsIdr = afterDiscountIdr;
    let domesticPpnIdr = 0;

    if (applyDomesticPpn) {
      if (scenario.priceIncludesTax) {
        netGoodsIdr = Math.round(afterDiscountIdr / (1 + effectivePpnRate));
        domesticPpnIdr = Math.max(0, Math.round(afterDiscountIdr - netGoodsIdr));
      } else {
        netGoodsIdr = Math.round(afterDiscountIdr);
        domesticPpnIdr = Math.round(netGoodsIdr * effectivePpnRate);
      }
    } else {
      netGoodsIdr = Math.round(afterDiscountIdr);
    }

    const domesticLogisticsIdr =
      Math.max(0, Number(scenario.portBrokerageIdr) || 0) +
      Math.max(0, Number(scenario.inlandDeliveryIdr) || 0);

    const creditableTaxesIdr = scenario.isCreditableTaxExcluded ? domesticPpnIdr : 0;
    const nonCreditableTaxesIncludedInHppIdr = scenario.isCreditableTaxExcluded ? 0 : domesticPpnIdr;

    const totalCashOutlayIdr = netGoodsIdr + domesticPpnIdr + domesticLogisticsIdr;
    const totalInventoryCostIdr = netGoodsIdr + domesticLogisticsIdr + nonCreditableTaxesIncludedInHppIdr;

    const totalWeight = rawLines.reduce((s, l) => s + Math.max(0, l.weightKg), 0);
    const totalQty = rawLines.reduce((s, l) => s + Math.max(0, l.qty), 0);

    const items: LandedCostLineResult[] = rawLines.map(l => {
      let share = 0;
      if (scenario.allocationMethod === 'weight' && totalWeight > 0) share = l.weightKg / totalWeight;
      else if (scenario.allocationMethod === 'qty' && totalQty > 0) share = l.qty / totalQty;
      else if (rawGoodsTotalIdr > 0) share = l.fobTotalIdr / rawGoodsTotalIdr;

      const lineNetBase = Math.round(netGoodsIdr * share);
      const allocatedLogisticsIdr = Math.round(domesticLogisticsIdr * share);
      const allocatedTax = Math.round(domesticPpnIdr * share);
      const totalLandedCostInventoryIdr =
        lineNetBase + allocatedLogisticsIdr + (scenario.isCreditableTaxExcluded ? 0 : allocatedTax);
      const totalLineCashOutlayIdr = lineNetBase + allocatedLogisticsIdr + allocatedTax;
      const landedUnitCostIdr = l.qty > 0 ? Math.round(totalLandedCostInventoryIdr / l.qty) : 0;
      const sell = Math.max(0, Number(l.targetSellingPriceIdr) || 0);
      const unitGrossMarginIdr = sell > 0 ? sell - landedUnitCostIdr : 0;
      const grossMarginPercent = sell > 0 ? Math.round((unitGrossMarginIdr / sell) * 1000) / 10 : null;

      return {
        ...l,
        cifIdr: lineNetBase,
        allocatedDutyIdr: 0,
        allocatedTaxesIdr: allocatedTax,
        allocatedLogisticsIdr,
        totalLandedCostInventoryIdr,
        totalCashOutlayIdr: totalLineCashOutlayIdr,
        landedUnitCostIdr,
        unitGrossMarginIdr,
        grossMarginPercent
      };
    });

    return {
      purchaseScope: 'DOMESTIC',
      taxLookup,
      calculationBlocked: false,
      totalFobForeign,
      totalFobIdr: Math.round(rawGoodsTotalIdr),
      domesticNetGoodsIdr: netGoodsIdr,
      totalFreightIdr: 0,
      totalInsuranceIdr: 0,
      cifIdr: netGoodsIdr,
      beaMasukIdr: 0,
      nilaiImporIdr: netGoodsIdr,
      ppnbmIdr: 0,
      ppnImporIdr: domesticPpnIdr,
      pph22ImporIdr: 0,
      localLogisticsIdr: domesticLogisticsIdr,
      totalCashOutlayIdr,
      totalInventoryCostIdr,
      creditableTaxesIdr,
      nonCreditableTaxesIncludedInHppIdr,
      items
    };
  }

  // Kondisi B: Pembelian Luar Negeri (Impor)
  const totalFobIdr = Math.round(rawGoodsTotalIdr);
  const totalFreightIdr = Math.round(Math.max(0, Number(scenario.freightForeign) || 0) * rate);
  const totalInsuranceIdr = Math.round(Math.max(0, Number(scenario.insuranceForeign) || 0) * rate);
  const cifIdr = totalFobIdr + totalFreightIdr + totalInsuranceIdr;

  const beaMasukIdr = Math.round(cifIdr * effectiveBmRate);
  const nilaiImporIdr = cifIdr + beaMasukIdr;
  const ppnbmIdr = Math.round(nilaiImporIdr * effectivePpnbmRate);
  const ppnImporIdr = Math.round(nilaiImporIdr * effectivePpnRate);
  const pph22ImporIdr = Math.round(nilaiImporIdr * effectivePph22Rate);

  const localLogisticsIdr =
    Math.max(0, Number(scenario.portBrokerageIdr) || 0) +
    Math.max(0, Number(scenario.inlandDeliveryIdr) || 0);

  const creditableTaxesIdr = scenario.isCreditableTaxExcluded ? ppnImporIdr + pph22ImporIdr : 0;
  const nonCreditableTaxesIncludedInHppIdr =
    ppnbmIdr + (scenario.isCreditableTaxExcluded ? 0 : ppnImporIdr + pph22ImporIdr);

  const totalCashOutlayIdr = cifIdr + beaMasukIdr + ppnbmIdr + ppnImporIdr + pph22ImporIdr + localLogisticsIdr;
  const totalInventoryCostIdr = cifIdr + beaMasukIdr + localLogisticsIdr + nonCreditableTaxesIncludedInHppIdr;

  const totalWeight = rawLines.reduce((s, l) => s + Math.max(0, l.weightKg), 0);
  const totalQty = rawLines.reduce((s, l) => s + Math.max(0, l.qty), 0);

  const items: LandedCostLineResult[] = rawLines.map(l => {
    let share = 0;
    if (scenario.allocationMethod === 'weight' && totalWeight > 0) share = l.weightKg / totalWeight;
    else if (scenario.allocationMethod === 'qty' && totalQty > 0) share = l.qty / totalQty;
    else if (totalFobIdr > 0) share = l.fobTotalIdr / totalFobIdr;

    const lineCif = Math.round(cifIdr * share);
    const allocatedDutyIdr = Math.round(beaMasukIdr * share);
    const allocatedTaxesIdr = Math.round((ppnImporIdr + pph22ImporIdr + ppnbmIdr) * share);
    const allocatedNonCreditableTax = Math.round(nonCreditableTaxesIncludedInHppIdr * share);
    const allocatedLogisticsIdr = Math.round(localLogisticsIdr * share);

    const totalLandedCostInventoryIdr =
      lineCif + allocatedDutyIdr + allocatedLogisticsIdr + allocatedNonCreditableTax;
    const totalLineCashOutlayIdr =
      lineCif + allocatedDutyIdr + allocatedLogisticsIdr + allocatedTaxesIdr;

    const landedUnitCostIdr = l.qty > 0 ? Math.round(totalLandedCostInventoryIdr / l.qty) : 0;
    const sell = Math.max(0, Number(l.targetSellingPriceIdr) || 0);
    const unitGrossMarginIdr = sell > 0 ? sell - landedUnitCostIdr : 0;
    const grossMarginPercent = sell > 0 ? Math.round((unitGrossMarginIdr / sell) * 1000) / 10 : null;

    return {
      ...l,
      fobTotalIdr: Math.round(l.fobTotalIdr),
      cifIdr: lineCif,
      allocatedDutyIdr,
      allocatedTaxesIdr,
      allocatedLogisticsIdr,
      totalLandedCostInventoryIdr,
      totalCashOutlayIdr: totalLineCashOutlayIdr,
      landedUnitCostIdr,
      unitGrossMarginIdr,
      grossMarginPercent
    };
  });

  return {
    purchaseScope: 'IMPORT',
    taxLookup,
    calculationBlocked: false,
    totalFobForeign,
    totalFobIdr,
    domesticNetGoodsIdr: 0,
    totalFreightIdr,
    totalInsuranceIdr,
    cifIdr,
    beaMasukIdr,
    nilaiImporIdr,
    ppnbmIdr,
    ppnImporIdr,
    pph22ImporIdr,
    localLogisticsIdr,
    totalCashOutlayIdr,
    totalInventoryCostIdr,
    creditableTaxesIdr,
    nonCreditableTaxesIncludedInHppIdr,
    items
  };
}
