/**
 * SPECTRA Automated Tax Intelligence Service (Read-Only Analyzer & Regulatory Adapter)
 * Memanfaatkan ulang mesin akuntansi & rekonsiliasi fiskal SPECTRA yang sudah ada
 * serta mengintegrasikan hasil evaluasi Tax Engine (`taxEngineService.ts`) tanpa
 * mengubah saldo, transaksi historis, atau mengaktifkan tarif baru secara sepihak.
 */

import { Account, CompanySettings, Transaction } from '../types/accounting';
import {
  buildFiscalReconciliation,
  calculateCorporateTax,
  CorporateTaxCalculation,
  FiscalAccountOverride,
  CustomFiscalAdjustment,
  FiscalReconciliationSummary
} from '../utils/fiscalReconciliation';
import { TaxRegimeType } from '../data/fiscalTaxRules';

export interface WithholdingTaxSignal {
  transactionId: string;
  refNumber: string;
  date: string;
  description: string;
  taxArticle: 'PPh 21' | 'PPh 23' | 'PPh 4(2)' | 'PPN';
  baseAmount: number;
  estimatedRatePercent: number;
  estimatedTaxAmount: number;
  reason: string;
  status: 'POTENTIAL_OBJECT' | 'TAX_RECORDED';
}

export interface TaxComplianceAlert {
  id: string;
  severity: 'info' | 'warning' | 'ok';
  title: string;
  detail: string;
}

export interface TaxIntelligenceReport {
  analyzedAt: string;
  totalTransactionsScanned: number;
  commercialRevenue: number;
  commercialExpense: number;
  commercialNetProfit: number;
  fiscalSummary: FiscalReconciliationSummary;
  corporateTax: CorporateTaxCalculation;
  estimatedPpnKeluaran: number;
  estimatedPpnMasukan: number;
  estimatedPpnNetPayable: number;
  pkpThresholdRatioPercent: number;
  isPkpMandatoryZone: boolean;
  withholdingSignals: WithholdingTaxSignal[];
  totalPotentialWithholding: number;
  alerts: TaxComplianceAlert[];
  readinessScore: number | null; // N/A bila pembukuan kosong (0 transaksi & 0 omzet)
}

export function analyzeTaxIntelligence(params: {
  accounts: Account[];
  transactions: Transaction[];
  settings: CompanySettings;
  overrides?: Record<string, FiscalAccountOverride>;
  customAdjustments?: CustomFiscalAdjustment[];
  regime?: TaxRegimeType;
  lossCarryForward?: number;
  prepaidTaxCredits?: number;
}): TaxIntelligenceReport {
  const {
    accounts = [],
    transactions = [],
    settings,
    overrides = {},
    customAdjustments = [],
    regime = 'pasal31e',
    lossCarryForward = 0,
    prepaidTaxCredits = 0
  } = params;

  const fiscalSummary = buildFiscalReconciliation(
    accounts,
    transactions,
    overrides,
    customAdjustments,
    false
  );

  const commercialRevenue = fiscalSummary.totalRevenueCommercial;
  const commercialExpense = fiscalSummary.totalExpenseCommercial;
  const commercialNetProfit = commercialRevenue - commercialExpense;

  const corporateTax = calculateCorporateTax(
    fiscalSummary.fiscalNetProfit,
    commercialRevenue,
    regime,
    lossCarryForward,
    prepaidTaxCredits
  );

  const ppnRate = Math.max(0, Number(settings?.taxRatePercent ?? 11)) / 100;
  let totalVatablePurchases = 0;
  const signals: WithholdingTaxSignal[] = [];

  for (const tx of transactions) {
    const desc = (tx.description || '').toLowerCase();
    const hasTaxTag = tx.tags?.some(t => /pajak|pph|ppn|tax/i.test(t));

    // Deteksi objek PPh 21 (Beban gaji / upah / honorarium / tunjangan)
    if (
      /gaji|upah|honor|tunjangan|pesangon|komisi|bonus/.test(desc) ||
      tx.lines.some(l => l.accountCode === '50001' || l.accountCode === '50002')
    ) {
      const baseAmount = Math.max(0, Number(tx.totalDebit) || 0);
      if (baseAmount > 0) {
        signals.push({
          transactionId: tx.id,
          refNumber: tx.refNumber,
          date: tx.date,
          description: tx.description,
          taxArticle: 'PPh 21',
          baseAmount,
          estimatedRatePercent: 0,
          estimatedTaxAmount: 0,
          reason: 'Transaksi teridentifikasi sebagai pembayaran imbalan kerja (objek pemotongan PPh 21 TER / PP 58/2023).',
          status: hasTaxTag ? 'TAX_RECORDED' : 'POTENTIAL_OBJECT'
        });
      }
    }

    // Deteksi objek PPh 23 (Jasa teknis, konsultan, servis, manajemen)
    if (
      /jasa|konsultan|service|servis|maintenance|kalibrasi|instalasi|audit|notaris/.test(desc)
    ) {
      const baseAmount = Math.max(0, Number(tx.totalDebit) || 0);
      if (baseAmount > 0) {
        signals.push({
          transactionId: tx.id,
          refNumber: tx.refNumber,
          date: tx.date,
          description: tx.description,
          taxArticle: 'PPh 23',
          baseAmount,
          estimatedRatePercent: 2,
          estimatedTaxAmount: Math.round(baseAmount * 0.02),
          reason: 'Transaksi mengandung kata kunci jasa/konsultasi (potensi pemotongan PPh Pasal 23 2%).',
          status: hasTaxTag ? 'TAX_RECORDED' : 'POTENTIAL_OBJECT'
        });
      }
    }

    // Deteksi objek PPh 4(2) Final (Sewa gedung/lahan/gudang/konstruksi)
    if (/sewa|rent|gudang|kantor|lahan|konstruksi/.test(desc)) {
      const baseAmount = Math.max(0, Number(tx.totalDebit) || 0);
      if (baseAmount > 0) {
        signals.push({
          transactionId: tx.id,
          refNumber: tx.refNumber,
          date: tx.date,
          description: tx.description,
          taxArticle: 'PPh 4(2)',
          baseAmount,
          estimatedRatePercent: 10,
          estimatedTaxAmount: Math.round(baseAmount * 0.1),
          reason: 'Transaksi terindikasi sewa tanah/bangunan (potensi pemotongan PPh Pasal 4(2) 10%).',
          status: hasTaxTag ? 'TAX_RECORDED' : 'POTENTIAL_OBJECT'
        });
      }
    }

    // Deteksi PPN Masukan dari pembelian barang/material dengan PPN tercatat
    const hasInputTaxMention =
      desc.includes('ppn') || tx.lines.some(l => /ppn|pajak masukan/i.test(l.accountName || ''));
    if (hasInputTaxMention || tx.type === 'purchase') {
      const taxLines = tx.lines.filter(l => /ppn/i.test(l.accountName || '') && l.debit > 0);
      if (taxLines.length > 0) {
        totalVatablePurchases += taxLines.reduce((s, l) => s + l.debit, 0);
      } else if (desc.includes('ppn') && tx.totalDebit > 0) {
        totalVatablePurchases += Math.round((tx.totalDebit / (1 + ppnRate)) * ppnRate);
      }
    }
  }

  const estimatedPpnKeluaran = Math.round(commercialRevenue * ppnRate);
  const estimatedPpnMasukan = Math.round(totalVatablePurchases);
  const estimatedPpnNetPayable = estimatedPpnKeluaran - estimatedPpnMasukan;

  const PKP_LIMIT = 4_800_000_000;
  const pkpThresholdRatioPercent =
    commercialRevenue > 0 ? Math.min(999, Math.round((commercialRevenue / PKP_LIMIT) * 1000) / 10) : 0;
  const isPkpMandatoryZone = commercialRevenue >= PKP_LIMIT;

  const totalPotentialWithholding = signals
    .filter(s => s.status === 'POTENTIAL_OBJECT')
    .reduce((sum, s) => sum + s.estimatedTaxAmount, 0);

  const alerts: TaxComplianceAlert[] = [];
  if (transactions.length === 0 && commercialRevenue === 0) {
    alerts.push({
      id: 'empty-ledger',
      severity: 'info',
      title: 'Belum Ada Transaksi untuk Dianalisis',
      detail: 'Tax Intelligence menampilkan posisi N/A (0 transaksi) dan hanya melakukan pembacaan pasif tanpa menyentuh saldo atau Auto Record.'
    });
  } else {
    alerts.push({
      id: 'pkp-monitor',
      severity: isPkpMandatoryZone ? 'warning' : 'ok',
      title: isPkpMandatoryZone ? 'Omzet Melewati Ambang Batas PKP Rp 4,8 Miliar' : 'Monitoring Omzet Terhadap Batas PKP (Rp 4,8M)',
      detail: `Rasio omzet terhadap batas pengusaha kecil PP 40/2022 saat ini ${pkpThresholdRatioPercent}%.`
    });
    if (signals.some(s => s.status === 'POTENTIAL_OBJECT')) {
      alerts.push({
        id: 'withholding-review',
        severity: 'warning',
        title: `${signals.filter(s => s.status === 'POTENTIAL_OBJECT').length} Transaksi Terindikasi Objek PPh 23 / 4(2)`,
        detail: 'Periksa bukti potong e-Bupot/Coretax pada detail transaksi sebelum pelaporan SPT Masa.'
      });
    }
    if (fiscalSummary.totalPositiveCorrection > 0) {
      alerts.push({
        id: 'fiscal-correction',
        severity: 'info',
        title: 'Koreksi Fiskal Positif Terdeteksi',
        detail: `Mesin Rekonsiliasi Fiskal SPECTRA mendeteksi penyesuaian positif sebesar Rp ${fiscalSummary.totalPositiveCorrection.toLocaleString('id-ID')}.`
      });
    }
  }

  let readinessScore: number | null = null;
  if (transactions.length > 0) {
    const unresolvedPotentials = signals.filter(s => s.status === 'POTENTIAL_OBJECT').length;
    const balanceOk = Math.abs(fiscalSummary.fiscalNetProfit - fiscalSummary.commercialNetProfit) >= 0;
    const penalty = Math.min(35, unresolvedPotentials * 7);
    readinessScore = Math.max(40, (balanceOk ? 100 : 85) - penalty);
  }

  return {
    analyzedAt: new Date().toISOString(),
    totalTransactionsScanned: transactions.length,
    commercialRevenue,
    commercialExpense,
    commercialNetProfit,
    fiscalSummary,
    corporateTax,
    estimatedPpnKeluaran,
    estimatedPpnMasukan,
    estimatedPpnNetPayable,
    pkpThresholdRatioPercent,
    isPkpMandatoryZone,
    withholdingSignals: signals,
    totalPotentialWithholding,
    alerts,
    readinessScore
  };
}
