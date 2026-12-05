/**
 * SPECTRA Regulatory Tax Engine Service (Precision Rules, HS Code, DPP Factor & Versioning)
 * Menutup kelemahan formula Excel lama (`IFERROR(...,0)` & tarif B2C universal):
 * - Memisahkan tarif hukum (`ppnLegalRatePercent`) dengan faktor DPP (`ppnDppFactor`, mis. 11/12).
 * - Membedakan 0% murni, Dibebaskan, Tidak Dipungut, Tidak Berlaku, Belum Terverifikasi,
 *   Tidak Ditemukan, Kedaluwarsa, dan Kegagalan Kalkulasi (TIDAK pernah fallback ke Rp 0).
 * - Menyimpan jadwal pemeriksaan regulasi (14 hari) & kurs pajak (mingguan) serta alur ApU -> CFO.
 */

import { CompanySettings } from '../types/accounting';
import { isDemoModeActive } from './demoModeService';

export type PurchaseScope = 'DOMESTIC' | 'IMPORT';
export type ImportScheme = 'DOMESTIC_LOCAL' | 'COMMERCIAL_MFN' | 'PREFERENTIAL_FTA' | 'COURIER_B2C_RESTRICTED';

export type TaxTreatmentStatus =
  | 'TAXABLE'
  | 'RATE_ZERO'
  | 'EXEMPT'
  | 'NOT_COLLECTED'
  | 'NOT_APPLICABLE'
  | 'NOT_FOUND'
  | 'UNVERIFIED'
  | 'EXPIRED'
  | 'CALCULATION_ERROR';

export type CustomerLegalType = 'PRIVATE' | 'GOVERNMENT_INSTITUTION' | 'BUMN' | 'OTHER_WITHHOLDER';

export interface CompanyTaxProfile {
  isSimulationOnly: boolean;
  pkpStatus: 'UNCONFIRMED' | 'PKP' | 'NON_PKP';
  apiStatus: 'UNCONFIRMED' | 'API_U' | 'API_P' | 'NON_API';
  canCreditPpnMasukan: boolean | null; // null = belum dikonfirmasi
  canCreditPph22: boolean | null;
  defaultCustomerType: CustomerLegalType;
  customerActsAsTaxWithholder: boolean | null;
  confirmationNote: string;
}

export interface TaxReferenceEntry {
  id: string;
  hsCode: string;
  itemCategory: string;
  allowedScope: PurchaseScope;
  importScheme: ImportScheme;
  originCountryScope: string; // Mis. "GENERAL_MFN", "CN-ACFTA", "ID-LOCAL"
  requiresCertificateOfOrigin: boolean; // Tarif preferensi wajib SKA / COO, bukan sekadar negara pembelian
  beaMasukRatePercent: number;
  beaMasukStatus: TaxTreatmentStatus;
  ppnLegalRatePercent: number;
  ppnDppFactor: number; // Mis. 11/12 = 0.916667 saat tarif hukum 12%
  ppnEffectiveRatePercent: number;
  ppnStatus: TaxTreatmentStatus;
  pph22WithApiRatePercent: number;
  pph22NonApiRatePercent: number;
  pph22Status: TaxTreatmentStatus;
  ppnbmRatePercent: number;
  lartasRequirement: string;
  legalBasis: string;
  articleOrAppendix: string;
  effectiveFrom: string;
  effectiveUntil: string | null;
  referenceStatus: 'VERIFIED_ACTIVE' | 'PENDING_CFO_APPROVAL' | 'UNVERIFIED' | 'EXPIRED';
  verifiedByApu?: string;
  verifiedAt?: string;
  approvedByCfo?: string;
  approvedAt?: string;
  version: number;
}

export interface TaxEngineSchedulerState {
  lastRegulationCheckAt: string;
  nextRegulationCheckDueAt: string;
  lastTaxFxCheckAt: string;
  nextTaxFxCheckDueAt: string;
  weeklyTaxFxRateUsdIdr: number;
  weeklyTaxFxSourceNote: string;
  autoActivationAllowed: boolean; // false jika SOP wajib verifikasi ApU & persetujuan CFO
}

export interface TaxEngineWorkspaceState {
  references: TaxReferenceEntry[];
  profile: CompanyTaxProfile;
  scheduler: TaxEngineSchedulerState;
}

export interface TaxLookupResult {
  found: boolean;
  blocked: boolean;
  blockReason?: string;
  reference: TaxReferenceEntry | null;
  effectivePpnPercent: number;
  applicablePph22Percent: number | null;
  taxStatuses: {
    beaMasuk: TaxTreatmentStatus;
    ppn: TaxTreatmentStatus;
    pph22: TaxTreatmentStatus;
  };
}

export const TAX_ENGINE_STORAGE_KEY = 'spectra_tax_engine_state_v1';
export const DEMO_TAX_ENGINE_STORAGE_KEY = 'spectra_demo_tax_engine_state_v1';

export function computeEffectivePpnPercent(legalRatePercent: number, dppFactor: number): number {
  const raw = Number(legalRatePercent) * Number(dppFactor);
  return Math.round(raw * 10000) / 10000;
}

export const TAX_TREATMENT_LABELS: Record<TaxTreatmentStatus, string> = {
  TAXABLE: 'Dikenakan Pajak / Tarif Aktif',
  RATE_ZERO: 'Tarif 0% Murni',
  EXEMPT: 'Pajak Dibebaskan (Fasilitas PMK/PP)',
  NOT_COLLECTED: 'Pajak Tidak Dipungut',
  NOT_APPLICABLE: 'Tidak Berlaku pada Skema Ini',
  NOT_FOUND: 'Tarif Belum Ditemukan (Blokir Simulasi Final)',
  UNVERIFIED: 'Tarif Belum Terverifikasi ApU/CFO',
  EXPIRED: 'Referensi Tarif Kedaluwarsa',
  CALCULATION_ERROR: 'Kegagalan Kalkulasi Parameter Pajak'
};

export function createDefaultCompanyTaxProfile(isDemo = isDemoModeActive(), settings?: Partial<CompanySettings>): CompanyTaxProfile {
  if (isDemo) {
    return {
      isSimulationOnly: true,
      pkpStatus: 'PKP',
      apiStatus: 'API_U',
      canCreditPpnMasukan: true,
      canCreditPph22: true,
      defaultCustomerType: 'PRIVATE',
      customerActsAsTaxWithholder: false,
      confirmationNote: '[DATA SIMULASI DEMO] Menggunakan profil simulasi PKP + API-U; bukan profil legal resmi perusahaan.'
    };
  }
  const hasSettings = Boolean(settings?.companyName);
  return {
    isSimulationOnly: false,
    pkpStatus: 'UNCONFIRMED',
    apiStatus: 'UNCONFIRMED',
    canCreditPpnMasukan: null,
    canCreditPph22: null,
    defaultCustomerType: 'PRIVATE',
    customerActsAsTaxWithholder: null,
    confirmationNote: hasSettings
      ? `Profil perusahaan (${settings?.companyName}) tersedia di SPECTRA, namun status resmi PKP & API (API-U/API-P) belum dikonfirmasi di parameter perpajakan.`
      : 'Status PKP & API perusahaan belum dikonfirmasi. Jangan asumsikan kredit pajak atau tarif API tanpa dokumen resmi.'
  };
}

export function createInitialTaxReferences(): TaxReferenceEntry[] {
  const factor11per12 = 11 / 12; // Contoh DPP Nilai Lain (PPN 12% x 11/12 = 11% efektif)
  const refs: TaxReferenceEntry[] = [
    {
      id: 'tax-ref-local-pkp',
      hsCode: 'LOCAL-PKP',
      itemCategory: 'Lokal - Pengadaan Barang Kena PPN (Supplier PKP)',
      allowedScope: 'DOMESTIC',
      importScheme: 'DOMESTIC_LOCAL',
      originCountryScope: 'ID-DOMESTIC',
      requiresCertificateOfOrigin: false,
      beaMasukRatePercent: 0,
      beaMasukStatus: 'NOT_APPLICABLE',
      ppnLegalRatePercent: 12,
      ppnDppFactor: factor11per12,
      ppnEffectiveRatePercent: 11,
      ppnStatus: 'TAXABLE',
      pph22WithApiRatePercent: 0,
      pph22NonApiRatePercent: 0,
      pph22Status: 'NOT_APPLICABLE',
      ppnbmRatePercent: 0,
      lartasRequirement: 'Faktur Pajak e-Faktur / Coretax dari Supplier PKP',
      legalBasis: 'UU HPP & PMK Nilai Lain DPP 11/12 atas 12% (Efektif 11%)',
      articleOrAppendix: 'Pasal 7 UU PPN + Ketentuan DPP Nilai Lain 11/12',
      effectiveFrom: '2025-01-01',
      effectiveUntil: null,
      referenceStatus: 'VERIFIED_ACTIVE',
      verifiedByApu: 'System Baseline (Rev.1)',
      approvedByCfo: 'Baseline SOP',
      version: 1
    },
    {
      id: 'tax-ref-local-nonpkp',
      hsCode: 'LOCAL-NONPKP',
      itemCategory: 'Lokal - Supplier Non-PKP (Tanpa PPN)',
      allowedScope: 'DOMESTIC',
      importScheme: 'DOMESTIC_LOCAL',
      originCountryScope: 'ID-DOMESTIC',
      requiresCertificateOfOrigin: false,
      beaMasukRatePercent: 0,
      beaMasukStatus: 'NOT_APPLICABLE',
      ppnLegalRatePercent: 0,
      ppnDppFactor: 1,
      ppnEffectiveRatePercent: 0,
      ppnStatus: 'NOT_COLLECTED',
      pph22WithApiRatePercent: 0,
      pph22NonApiRatePercent: 0,
      pph22Status: 'NOT_APPLICABLE',
      ppnbmRatePercent: 0,
      lartasRequirement: 'Surat Pernyataan Non-PKP Supplier & Invoice Asli',
      legalBasis: 'Supplier belum dikukuhkan sebagai Pengusaha Kena Pajak (PPN Tidak Dipungut)',
      articleOrAppendix: 'UU PPN Non-PKP',
      effectiveFrom: '2025-01-01',
      effectiveUntil: null,
      referenceStatus: 'VERIFIED_ACTIVE',
      version: 1
    },
    {
      id: 'tax-ref-hs-8517-13-00',
      hsCode: '8517.13.00',
      itemCategory: 'Smartphone / Telepon Seluler (HS 8517.13.00 — Kasus Uji Khusus)',
      allowedScope: 'IMPORT',
      importScheme: 'COMMERCIAL_MFN',
      originCountryScope: 'GENERAL_MFN (Harus Cek Negara Asal Barang, bukan Supplier)',
      requiresCertificateOfOrigin: false,
      beaMasukRatePercent: 0,
      beaMasukStatus: 'RATE_ZERO',
      ppnLegalRatePercent: 12,
      ppnDppFactor: factor11per12,
      ppnEffectiveRatePercent: 11,
      ppnStatus: 'TAXABLE',
      pph22WithApiRatePercent: 2.5,
      pph22NonApiRatePercent: 7.5,
      pph22Status: 'TAXABLE',
      ppnbmRatePercent: 0,
      lartasRequirement: 'Wajib Lartas Kominfo/Postel (SDPPI), Registrasi IMEI Bea Cukai/Kemenperin, & Laporan Surveyor bila dipersyaratkan',
      legalBasis: 'BTKI 2022 HS 8517.13.00 (Tarif Khusus Elektronik — berbeda dari sparepart/umum)',
      articleOrAppendix: 'Bab 85 BTKI & PMK PPh 22 Impor Lampiran Komoditas',
      effectiveFrom: '2025-01-01',
      effectiveUntil: null,
      referenceStatus: 'VERIFIED_ACTIVE',
      version: 1
    },
    {
      id: 'tax-ref-hs-8542-31',
      hsCode: '8542.31.00',
      itemCategory: 'Elektronik / Microcontroller & IC (Komersial B2B — Perbaikan Excel)',
      allowedScope: 'IMPORT',
      importScheme: 'COMMERCIAL_MFN',
      originCountryScope: 'GENERAL_MFN',
      requiresCertificateOfOrigin: false,
      beaMasukRatePercent: 0,
      beaMasukStatus: 'RATE_ZERO',
      ppnLegalRatePercent: 12,
      ppnDppFactor: factor11per12,
      ppnEffectiveRatePercent: 11,
      ppnStatus: 'TAXABLE',
      pph22WithApiRatePercent: 2.5,
      pph22NonApiRatePercent: 7.5,
      pph22Status: 'TAXABLE',
      ppnbmRatePercent: 0,
      lartasRequirement: 'Cek spesifikasi komersial (tidak menggunakan tarif B2C kiriman/tas Excel)',
      legalBasis: 'BTKI HS 8542.31 — Pemisahan tarif B2B dari PMK 96/2023 kiriman B2C',
      articleOrAppendix: 'BTKI 8542.31 + UU PPN + PMK PPh 22 Impor',
      effectiveFrom: '2025-01-01',
      effectiveUntil: null,
      referenceStatus: 'VERIFIED_ACTIVE',
      version: 1
    },
    {
      id: 'tax-ref-hs-8481-80',
      hsCode: '8481.80.99',
      itemCategory: 'Katup Industri / Industrial Valve & Komponen Energi (Impor Komersial)',
      allowedScope: 'IMPORT',
      importScheme: 'COMMERCIAL_MFN',
      originCountryScope: 'GENERAL_MFN',
      requiresCertificateOfOrigin: false,
      beaMasukRatePercent: 5,
      beaMasukStatus: 'TAXABLE',
      ppnLegalRatePercent: 12,
      ppnDppFactor: factor11per12,
      ppnEffectiveRatePercent: 11,
      ppnStatus: 'TAXABLE',
      pph22WithApiRatePercent: 2.5,
      pph22NonApiRatePercent: 7.5,
      pph22Status: 'TAXABLE',
      ppnbmRatePercent: 0,
      lartasRequirement: 'Cek SNI/TKDN atau LS bila termasuk mesin & peralatan energi tertentu',
      legalBasis: 'BTKI HS 8481.80 (BM MFN 5%, PPN Impor efektif 11%, PPh 22 Impor)',
      articleOrAppendix: 'Lampiran BTKI Bab 84',
      effectiveFrom: '2025-01-01',
      effectiveUntil: null,
      referenceStatus: 'VERIFIED_ACTIVE',
      version: 1
    },
    {
      id: 'tax-ref-hs-8481-80-acfta',
      hsCode: '8481.80.99-ACFTA',
      itemCategory: 'Katup Industri / Industrial Valve (Skema Preferensi FTA — Wajib SKA Form E)',
      allowedScope: 'IMPORT',
      importScheme: 'PREFERENTIAL_FTA',
      originCountryScope: 'CN-ACFTA (Origin China dibuktikan Certificate of Origin Form E)',
      requiresCertificateOfOrigin: true,
      beaMasukRatePercent: 0,
      beaMasukStatus: 'EXEMPT',
      ppnLegalRatePercent: 12,
      ppnDppFactor: factor11per12,
      ppnEffectiveRatePercent: 11,
      ppnStatus: 'TAXABLE',
      pph22WithApiRatePercent: 2.5,
      pph22NonApiRatePercent: 7.5,
      pph22Status: 'TAXABLE',
      ppnbmRatePercent: 0,
      lartasRequirement: 'WAJIB SKA / Form E asli dari otoritas negara asal barang (tidak cukup negara supplier)',
      legalBasis: 'PMK Tarif Bea Masuk Preferensi ACFTA (0% hanya bila memenuhi ROO & SKA valid)',
      articleOrAppendix: 'Lampiran Tarif Preferensi ACFTA',
      effectiveFrom: '2025-01-01',
      effectiveUntil: null,
      referenceStatus: 'VERIFIED_ACTIVE',
      version: 1
    },
    {
      id: 'tax-ref-pending-draft-example',
      hsCode: '8504.40.90',
      itemCategory: 'Power Supply / Inverter Energi (Draft Pembaruan Tarif Menunggu ApU & CFO)',
      allowedScope: 'IMPORT',
      importScheme: 'COMMERCIAL_MFN',
      originCountryScope: 'GENERAL_MFN',
      requiresCertificateOfOrigin: false,
      beaMasukRatePercent: 5,
      beaMasukStatus: 'UNVERIFIED',
      ppnLegalRatePercent: 12,
      ppnDppFactor: factor11per12,
      ppnEffectiveRatePercent: 11,
      ppnStatus: 'UNVERIFIED',
      pph22WithApiRatePercent: 2.5,
      pph22NonApiRatePercent: 7.5,
      pph22Status: 'UNVERIFIED',
      ppnbmRatePercent: 0,
      lartasRequirement: 'Menunggu verifikasi ApU & persetujuan aktivasi CFO sebelum boleh dipakai di PO resmi',
      legalBasis: 'Draft hasil monitoring regulasi 14-harian',
      articleOrAppendix: 'Draft BTKI Bab 85',
      effectiveFrom: '2026-12-01',
      effectiveUntil: null,
      referenceStatus: 'PENDING_CFO_APPROVAL',
      version: 1
    }
  ];
  return refs;
}

export function createInitialTaxEngineState(isDemo = isDemoModeActive(), settings?: Partial<CompanySettings>): TaxEngineWorkspaceState {
  const now = new Date();
  const next14d = new Date(now.getTime() + 14 * 86400000);
  const next7d = new Date(now.getTime() + 7 * 86400000);
  return {
    references: createInitialTaxReferences(),
    profile: createDefaultCompanyTaxProfile(isDemo, settings),
    scheduler: {
      lastRegulationCheckAt: now.toISOString(),
      nextRegulationCheckDueAt: next14d.toISOString(),
      lastTaxFxCheckAt: now.toISOString(),
      nextTaxFxCheckDueAt: next7d.toISOString(),
      weeklyTaxFxRateUsdIdr: 16250,
      weeklyTaxFxSourceNote: 'Kurs Pajak Mingguan KMK — Wajib diverifikasi setiap minggu sebelum penerbitan PIB/Faktur (SOP A.1)',
      autoActivationAllowed: false
    }
  };
}

export function loadTaxEngineState(isDemo = isDemoModeActive(), settings?: Partial<CompanySettings>): TaxEngineWorkspaceState {
  const key = isDemo ? DEMO_TAX_ENGINE_STORAGE_KEY : TAX_ENGINE_STORAGE_KEY;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.references)) {
          return parsed;
        }
      }
    }
  } catch {
    // Fallback ke baseline bersih
  }
  return createInitialTaxEngineState(isDemo, settings);
}

export function saveTaxEngineState(state: TaxEngineWorkspaceState, isDemo = isDemoModeActive()): void {
  const key = isDemo ? DEMO_TAX_ENGINE_STORAGE_KEY : TAX_ENGINE_STORAGE_KEY;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(state));
    }
  } catch (err) {
    console.warn('[TaxEngine] Gagal menyimpan state lokal:', err);
  }
}

/**
 * Evaluasi tarif dari HS Code atau ID referensi.
 * MENJAMIN (Completion Addendum Sec 13 & Acceptance Test #13 & #15):
 * 1. Pencarian gagal / tidak ditemukan -> `blocked: true`, `NOT_FOUND` (TIDAK PERNAH Rp 0).
 * 2. Referensi `UNVERIFIED` / `PENDING_CFO_APPROVAL` / `EXPIRED` -> `blocked: true`.
 * 3. Pembelian `DOMESTIC` menolak referensi import; pembelian `IMPORT` menolak skema B2C kiriman untuk B2B.
 * 4. Tarif preferensi FTA ditolak bila `hasCertificateOfOrigin === false`.
 */
export function evaluateTaxRateLookup(params: {
  references: TaxReferenceEntry[];
  referenceIdOrHsCode: string;
  purchaseScope: PurchaseScope;
  hasValidApiLicense: boolean | null;
  hasCertificateOfOrigin?: boolean;
  asOfDate?: string;
}): TaxLookupResult {
  const query = (params.referenceIdOrHsCode || '').trim().toLowerCase();
  if (!query) {
    return {
      found: false,
      blocked: true,
      blockReason: 'Referensi tarif / HS Code belum dipilih. Kalkulasi dihentikan agar pajak tidak dihitung Rp 0 secara keliru.',
      reference: null,
      effectivePpnPercent: 0,
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'NOT_FOUND', ppn: 'NOT_FOUND', pph22: 'NOT_FOUND' }
    };
  }

  const ref =
    params.references.find(
      r => r.id.toLowerCase() === query || r.hsCode.toLowerCase() === query
    ) || null;

  if (!ref) {
    return {
      found: false,
      blocked: true,
      blockReason: `HS Code / referensi pajak "${params.referenceIdOrHsCode}" tidak ditemukan. Sistem memblokir kalkulasi otomatis (bukan 0%).`,
      reference: null,
      effectivePpnPercent: 0,
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'NOT_FOUND', ppn: 'NOT_FOUND', pph22: 'NOT_FOUND' }
    };
  }

  if (ref.allowedScope !== params.purchaseScope) {
    return {
      found: true,
      blocked: true,
      blockReason: `Referensi "${ref.hsCode}" (${ref.allowedScope}) tidak berlaku untuk transaksi ${params.purchaseScope}. Pembelian lokal tidak boleh memakai pungutan impor dan sebaliknya.`,
      reference: ref,
      effectivePpnPercent: 0,
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'NOT_APPLICABLE', ppn: 'CALCULATION_ERROR', pph22: 'NOT_APPLICABLE' }
    };
  }

  if (ref.importScheme === 'COURIER_B2C_RESTRICTED') {
    return {
      found: true,
      blocked: true,
      blockReason: 'Tarif barang kiriman B2C (PMK 96/2023) dilarang digunakan sebagai tarif universal impor komersial.',
      reference: ref,
      effectivePpnPercent: 0,
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'CALCULATION_ERROR', ppn: 'CALCULATION_ERROR', pph22: 'CALCULATION_ERROR' }
    };
  }

  if (ref.referenceStatus === 'UNVERIFIED' || ref.referenceStatus === 'PENDING_CFO_APPROVAL') {
    return {
      found: true,
      blocked: true,
      blockReason: `Referensi "${ref.hsCode}" masih berstatus ${ref.referenceStatus} (wajib verifikasi ApU dan persetujuan CFO sebelum aktif).`,
      reference: ref,
      effectivePpnPercent: computeEffectivePpnPercent(ref.ppnLegalRatePercent, ref.ppnDppFactor),
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'UNVERIFIED', ppn: 'UNVERIFIED', pph22: 'UNVERIFIED' }
    };
  }

  const checkDate = params.asOfDate || new Date().toISOString().slice(0, 10);
  const isExpiredByDate = Boolean(ref.effectiveUntil && checkDate > ref.effectiveUntil);
  if (ref.referenceStatus === 'EXPIRED' || isExpiredByDate) {
    return {
      found: true,
      blocked: true,
      blockReason: `Referensi "${ref.hsCode}" sudah kedaluwarsa (berakhir ${ref.effectiveUntil}).`,
      reference: ref,
      effectivePpnPercent: 0,
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'EXPIRED', ppn: 'EXPIRED', pph22: 'EXPIRED' }
    };
  }

  if (ref.requiresCertificateOfOrigin && !params.hasCertificateOfOrigin) {
    return {
      found: true,
      blocked: true,
      blockReason: `Tarif preferensi FTA (${ref.hsCode}) membutuhkan Certificate of Origin / SKA yang sah atas negara asal barang (bukan sekadar negara supplier).`,
      reference: ref,
      effectivePpnPercent: computeEffectivePpnPercent(ref.ppnLegalRatePercent, ref.ppnDppFactor),
      applicablePph22Percent: null,
      taxStatuses: { beaMasuk: 'UNVERIFIED', ppn: ref.ppnStatus, pph22: ref.pph22Status }
    };
  }

  const effectivePpnPercent = computeEffectivePpnPercent(ref.ppnLegalRatePercent, ref.ppnDppFactor);
  const applicablePph22Percent =
    params.purchaseScope === 'DOMESTIC'
      ? 0
      : params.hasValidApiLicense === true
      ? ref.pph22WithApiRatePercent
      : ref.pph22NonApiRatePercent; // Konservatif 7.5% bila Non-API atau API belum terkonfirmasi

  return {
    found: true,
    blocked: false,
    reference: ref,
    effectivePpnPercent,
    applicablePph22Percent,
    taxStatuses: {
      beaMasuk: ref.beaMasukStatus,
      ppn: ref.ppnStatus,
      pph22: ref.pph22Status
    }
  };
}
