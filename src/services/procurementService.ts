/**
 * SPECTRA Procurement, Project Lifecycle (SOP A.1-B.7), Dynamic Warehouses & Atomic Stock Service
 *
 * Kepatuhan Mutlak:
 * - Mempertahankan seluruh fungsi awal (InventoryItem, PurchaseOrderRecord, GRN Moving Avg,
 *   buildBalancedPurchaseTransactionFromPo, parseSimulatedQuotationText) agar zero-regression.
 * - Menambahkan Single Procurement Project ID (`PRJ-...`) penghubung 5 Formulir, biaya tambahan/klaim,
 *   gudang dinamis tak terbatas, transfer antar-gudang 2 tahap (Dispatch -> In Transit -> Receive),
 *   tracking 12 milestone, eskalasi piutang >45 hari (CFO -> CEO per SOP Rev.1 Sec 5.6e),
 *   approval history + revision loop (Sec 5.4b/c), snapshot dokumen immutable, dan anti-duplikasi lintas modul.
 */

import { Account, Transaction } from '../types/accounting';
import { isDemoModeActive } from './demoModeService';
import { callFinancialGateway } from '../lib/supabase';
import { SuggestedJournalLine } from './autoRecordService';
import {
  BusinessRoleCode,
  hasProcurementPermission,
  resolveBusinessPermissions,
  SopStageCode
} from './sopComplianceCatalog';
import { CustomerLegalType, PurchaseScope } from './taxEngineService';

export type PurchaseOrderStatus = 'DRAFT' | 'APPROVED' | 'RECEIVED' | 'POSTED' | 'CANCELLED';
export type WarehouseOwnershipType = 'company_owned' | 'leased' | 'third_party';
export type TransferStatus = 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY_REVIEW';

export type ShipmentMilestoneStatus =
  | 'Pembelian disetujui'
  | 'Purchase Order diterbitkan'
  | 'Barang disiapkan supplier'
  | 'Barang diserahkan kepada forwarder'
  | 'Dalam perjalanan'
  | 'Customs Clearance'
  | 'Barang diterima'
  | 'Quality Control'
  | 'Disimpan di gudang'
  | 'Dalam pengiriman kepada pelanggan'
  | 'Diterima pelanggan'
  | 'Serah terima selesai';

export const SHIPMENT_MILESTONES: ShipmentMilestoneStatus[] = [
  'Pembelian disetujui',
  'Purchase Order diterbitkan',
  'Barang disiapkan supplier',
  'Barang diserahkan kepada forwarder',
  'Dalam perjalanan',
  'Customs Clearance',
  'Barang diterima',
  'Quality Control',
  'Disimpan di gudang',
  'Dalam pengiriman kepada pelanggan',
  'Diterima pelanggan',
  'Serah terima selesai'
];

export type AccountingEventType =
  | 'ADVANCE_PURCHASE'
  | 'GOODS_IN_TRANSIT'
  | 'IMPORT_DUTY_CAPITALIZE'
  | 'CREDITABLE_PPN_IMPORT'
  | 'PREPAID_PPH22'
  | 'GOODS_RECEIVED'
  | 'CREDIT_SALES'
  | 'COGS_RECOGNITION'
  | 'CUSTOMER_SETTLEMENT';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: 'Material' | 'Sparepart' | 'Perlengkapan' | 'Barang Dagang';
  unit: string;
  stockQty: number;
  reorderPoint: number;
  movingAvgCost: number;
  inventoryAccountCode: string;
  updatedAt: string;
}

export interface PurchaseOrderLine {
  id: string;
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  qty: number;
  unitCost: number;
  lineTotal: number;
}

export interface PurchaseOrderRecord {
  id: string;
  poNumber: string;
  projectId?: string;
  date: string;
  vendorName: string;
  paymentMethod: 'cash' | 'credit';
  ppnRatePercent: number;
  notes?: string;
  lines: PurchaseOrderLine[];
  subtotal: number;
  ppnAmount: number;
  grandTotal: number;
  status: PurchaseOrderStatus;
  receivedAt?: string;
  postedTransactionId?: string;
  postedRefNumber?: string;
  createdAt: string;
}

export interface ProjectItemSpec {
  id: string;
  sku: string;
  itemName: string;
  specification: string;
  hsCode: string;
  qty: number;
  unit: string;
  unitPriceForeign: number;
  unitPriceIdr: number;
  sellingUnitPriceIdr: number;
}

export interface ProjectAdditionalCostItem {
  id: string;
  category:
    | 'ADDITIONAL_FREIGHT'
    | 'HANDLING'
    | 'STORAGE'
    | 'CLEARANCE'
    | 'REPAIR'
    | 'DAMAGE'
    | 'SHORTAGE'
    | 'RETURN_SUPPLIER'
    | 'WARRANTY'
    | 'INSURANCE_CLAIM'
    | 'SUPPLIER_COMPENSATION'
    | 'OTHER';
  description: string;
  reason: string;
  currency: string;
  date: string;
  evidenceRef: string;
  isCapitalizableToHpp: boolean; // Tidak semua biaya/klaim otomatis masuk HPP!
  proposedAmountIdr: number;
  approvedAmountIdr: number;
  actualIncurredIdr: number;
  claimProposedIdr: number;
  claimApprovedIdr: number;
  compensationReceivedIdr: number; // Klaim diajukan !== kompensasi benar-benar diterima
  approvalStatus: 'PENDING_INVESTIGATION' | 'APPROVED' | 'REJECTED_CLOSED';
  settlementStatus: 'OPEN' | 'PARTIAL' | 'SETTLED' | 'CLOSED_NO_PAY';
  investigatedBy?: string;
  approvedByBoard?: string;
  internalAuditorCheckedBy?: string;
}

export interface ProjectApprovalEntry {
  id: string;
  stageCode: SopStageCode;
  role: BusinessRoleCode;
  decision: 'APPROVED' | 'REJECTED_ON_HOLD';
  actorName: string;
  timestamp: string;
  notes: string;
  isValid: boolean;
  invalidatedByRevisionId?: string;
}

export interface ProjectRevisionEntry {
  id: string;
  fromStage: SopStageCode;
  toStage: 'A.2' | 'A.3';
  reason: string;
  errorSource: 'FINANCE_DIVISION' | 'OTHER_DIVISION';
  requestedBy: string;
  approvedBy: string;
  timestamp: string;
  previousSnapshotVersion: number;
  invalidatedApprovalIds: string[];
}

export interface IssuedFormSnapshot {
  id: string;
  formCode:
    | '0001-FORM-FNC-001-IX-2026'
    | '0001-FORM-FNC-002-IX-2026'
    | '0001-FORM-FNC-003-IX-2026'
    | '0001-FORM-FNC-004-IX-2026'
    | '0001-FORM-FNC-005-IX-2026';
  documentNumber: string;
  issuedAt: string;
  issuedBy: string;
  version: number;
  isBlankOfficialReport?: boolean; // SOP 5.5c: wajib kosong bila nihil masalah
  frozenPayload: Record<string, any>; // Immutability snapshot saat terbit!
}

export interface ShipmentTrackingEvent {
  id: string;
  shipmentNo: string;
  batchOrLot: string;
  itemName: string;
  qty: number;
  locationConfirmed: string;
  status: ShipmentMilestoneStatus;
  updatedBy: string;
  timestamp: string;
  documentRef: string;
}

export interface ProjectInvoicePayment {
  id: string;
  date: string;
  amountIdr: number;
  method: string;
  referenceNo: string;
  recordedBy: string;
}

export interface ProjectInvoiceRecord {
  invoiceNo: string;
  issuedDate: string;
  dueDate: string;
  deliveredToCustomerAt?: string; // Titik awal hitung 45 hari sesuai SOP Rev.1 Sec 5.6e
  paymentTerms: string;
  subtotalExclPpnIdr: number;
  ppnRatePercent: number;
  ppnOutputIdr: number;
  totalReceivableIdr: number;
  payments: ProjectInvoicePayment[];
  escalatedToCeoAt?: string;
  escalatedByCfo?: string;
  escalationNotes?: string;
}

export interface ProcurementProject {
  id: string;
  projectNumber: string; // Single Project ID e.g. PRJ-202612-001
  title: string;
  currentStage: SopStageCode | 'ON_HOLD' | 'COMPLETED';
  purchaseScope: PurchaseScope;
  customerName: string;
  customerType: CustomerLegalType;
  customerAddress: string;
  supplierName: string;
  originCountry: string;
  supplierCountry: string;
  currency: string;
  exchangeRateIdr: number;
  items: ProjectItemSpec[];
  // Estimasi Awal (Terkunci setelah persetujuan A.3 agar selisih aktual tidak hilang)
  estimatedContractExclPpnIdr: number;
  estimatedPurchaseIdr: number;
  estimatedFreightInsuranceIdr: number;
  estimatedDutyIdr: number;
  estimatedTaxesIdr: number;
  estimatedCreditableTaxIdr: number;
  estimatedCapitalNeedIdr: number;
  estimatedHppIdr: number;
  estimatedLockedAt?: string;
  // Realisasi Aktual (berubah mengikuti FX, supplier, logistik, biaya tambahan terealisasi & kompensasi diterima)
  actualPurchaseIdr: number;
  actualFreightInsuranceIdr: number;
  actualDutyIdr: number;
  actualCreditableTaxIdr: number;
  actualNonCreditableTaxIdr: number;
  actualRevenueExclPpnIdr: number;
  // Sub-modul terhubung pada proyek tunggal
  additionalCosts: ProjectAdditionalCostItem[];
  shipments: ShipmentTrackingEvent[];
  invoice: ProjectInvoiceRecord | null;
  handoverStatus: 'PENDING' | 'ISSUED_ARCHIVED';
  handoverDetails?: {
    transferDate: string;
    senderName: string;
    receiverName: string;
    location: string;
    itemCondition: 'GOOD' | 'DEFECT_NOTED';
  };
  approvals: ProjectApprovalEntry[];
  revisions: ProjectRevisionEntry[];
  issuedForms: IssuedFormSnapshot[];
  linkedJournalTransactionIds: string[];
  sourceDocumentFingerprints: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WarehouseRecord {
  id: string;
  code: string;
  name: string;
  address: string;
  picName: string;
  contactInfo: string;
  ownershipType: WarehouseOwnershipType;
  storageNotes: string;
  isActive: boolean;
  hasTransactionHistory: boolean;
  createdAt: string;
}

export interface WarehouseStockBalance {
  warehouseId: string;
  sku: string;
  itemName: string;
  unit: string;
  availableQty: number;
  inTransitOutQty: number;
  movingAvgCost: number;
}

export interface WarehouseTransferRecord {
  id: string;
  transferNo: string;
  projectId?: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  sku: string;
  itemName: string;
  qtyDispatched: number;
  qtyReceived: number;
  qtyDiscrepancy: number;
  status: TransferStatus;
  dispatchedBy: string;
  dispatchedAt: string;
  receivedBy?: string;
  receivedAt?: string;
  evidenceRef: string;
  notes: string;
}

export interface SourceTransactionLink {
  fingerprint: string;
  projectId: string;
  transactionId: string;
  refNumber: string;
  linkedAt: string;
  linkedBy: string;
}

export interface ProcurementWorkspaceState {
  items: InventoryItem[];
  orders: PurchaseOrderRecord[];
  projects: ProcurementProject[];
  warehouses: WarehouseRecord[];
  warehouseStocks: WarehouseStockBalance[];
  transfers: WarehouseTransferRecord[];
  sourceLinks: SourceTransactionLink[];
  quotationSimulationNote?: string;
}

export const PROCUREMENT_STORAGE_KEY = 'spectra_procurement_workspace_v1';
export const DEMO_PROCUREMENT_STORAGE_KEY = 'spectra_demo_procurement_workspace_v1';

export function getProcurementStorageKey(isDemo = isDemoModeActive()): string {
  return isDemo ? DEMO_PROCUREMENT_STORAGE_KEY : PROCUREMENT_STORAGE_KEY;
}

export function createEmptyProcurementState(): ProcurementWorkspaceState {
  return {
    items: [],
    orders: [],
    projects: [],
    warehouses: [],
    warehouseStocks: [],
    transfers: [],
    sourceLinks: [],
    quotationSimulationNote: ''
  };
}

export function createDemoProcurementState(): ProcurementWorkspaceState {
  const now = new Date();
  const nowIso = now.toISOString();
  const past52DaysIso = new Date(now.getTime() - 52 * 86400000).toISOString().slice(0, 10);

  return {
    items: [
      {
        id: 'inv-demo-1',
        sku: 'MAT-B12',
        name: 'Baut Hexagonal M12 Baja (Simulasi)',
        category: 'Material',
        unit: 'pcs',
        stockQty: 250,
        reorderPoint: 150,
        movingAvgCost: 14500,
        inventoryAccountCode: '10002',
        updatedAt: nowIso
      },
      {
        id: 'inv-demo-2',
        sku: 'PRT-UPS2K',
        name: 'UPS Server 2000VA Rackmount (Simulasi)',
        category: 'Perlengkapan',
        unit: 'unit',
        stockQty: 3,
        reorderPoint: 5,
        movingAvgCost: 4250000,
        inventoryAccountCode: '11001',
        updatedAt: nowIso
      }
    ],
    orders: [
      {
        id: 'po-demo-001',
        poNumber: 'PO-DEMO-2612-001',
        projectId: 'prj-demo-001',
        date: '2026-12-03',
        vendorName: 'Toko Sumber Perlengkapan (Simulasi)',
        paymentMethod: 'credit',
        ppnRatePercent: 11,
        notes: 'Pengadaan stok material & UPS simulasi demo (terisolasi dari Production)',
        lines: [
          {
            id: 'pol-1',
            itemId: 'inv-demo-1',
            sku: 'MAT-B12',
            itemName: 'Baut Hexagonal M12 Baja (Simulasi)',
            unit: 'pcs',
            qty: 100,
            unitCost: 14500,
            lineTotal: 1450000
          }
        ],
        subtotal: 1450000,
        ppnAmount: 159500,
        grandTotal: 1609500,
        status: 'APPROVED',
        createdAt: nowIso
      }
    ],
    warehouses: [
      {
        id: 'wh-a',
        code: 'WH-A',
        name: 'Gudang A — Pusat Jakarta',
        address: 'Kawasan Industri Pulogadung, Jakarta',
        picName: 'Kepala Gudang Pusat',
        contactInfo: 'ext-101',
        ownershipType: 'company_owned',
        storageNotes: 'Area Material & Komponen Utama',
        isActive: true,
        hasTransactionHistory: true,
        createdAt: nowIso
      },
      {
        id: 'wh-b',
        code: 'WH-B',
        name: 'Gudang B — Cilegon Yard',
        address: 'Zona Energi Cilegon, Banten',
        picName: 'Koordinator Lapangan B',
        contactInfo: 'ext-202',
        ownershipType: 'leased',
        storageNotes: 'Penyimpanan proyek pipa & valve',
        isActive: true,
        hasTransactionHistory: true,
        createdAt: nowIso
      },
      {
        id: 'wh-c',
        code: 'WH-C',
        name: 'Gudang C — Balikpapan Transit',
        address: 'Sepinggan Logistics Hub, Balikpapan',
        picName: 'Koordinator Logistik C',
        contactInfo: 'ext-303',
        ownershipType: 'third_party',
        storageNotes: 'Mitra 3PL Kalimantan Timur',
        isActive: true,
        hasTransactionHistory: true,
        createdAt: nowIso
      },
      {
        id: 'wh-d',
        code: 'WH-D',
        name: 'Gudang D — Site Proyek Baru',
        address: 'Lokasi Site Klien Energi',
        picName: 'Supervisor Site D',
        contactInfo: 'ext-404',
        ownershipType: 'leased',
        storageNotes: 'Siap menerima pengiriman transfer dari Gudang A',
        isActive: true,
        hasTransactionHistory: false,
        createdAt: nowIso
      }
    ],
    // Skenario uji eksak Sec 11: A=400, B=350, C=250, D=0 -> Total = 1.000 unit
    warehouseStocks: [
      { warehouseId: 'wh-a', sku: 'MAT-B12', itemName: 'Baut Hexagonal M12 Baja (Simulasi)', unit: 'pcs', availableQty: 400, inTransitOutQty: 0, movingAvgCost: 14500 },
      { warehouseId: 'wh-b', sku: 'MAT-B12', itemName: 'Baut Hexagonal M12 Baja (Simulasi)', unit: 'pcs', availableQty: 350, inTransitOutQty: 0, movingAvgCost: 14500 },
      { warehouseId: 'wh-c', sku: 'MAT-B12', itemName: 'Baut Hexagonal M12 Baja (Simulasi)', unit: 'pcs', availableQty: 250, inTransitOutQty: 0, movingAvgCost: 14500 },
      { warehouseId: 'wh-d', sku: 'MAT-B12', itemName: 'Baut Hexagonal M12 Baja (Simulasi)', unit: 'pcs', availableQty: 0, inTransitOutQty: 0, movingAvgCost: 14500 }
    ],
    transfers: [],
    projects: [
      {
        id: 'prj-demo-001',
        projectNumber: 'PRJ-202612-001',
        title: 'Pengadaan Panel Kontrol & Valve Energi (Simulasi Demo)',
        currentStage: 'B.6',
        purchaseScope: 'IMPORT',
        customerName: 'PT Pembangkit Mandiri (Simulasi)',
        customerType: 'BUMN',
        customerAddress: 'Jl. Gatot Subroto Kav. 55, Jakarta',
        supplierName: 'Shenzhen Industrial Valve Ltd (Simulasi)',
        originCountry: 'China',
        supplierCountry: 'Singapore',
        currency: 'USD',
        exchangeRateIdr: 16250,
        items: [
          {
            id: 'pitem-1',
            sku: 'VLV-SS316-2IN',
            itemName: 'Industrial Ball Valve SS316 2"',
            specification: 'ANSI Class 300 Flanged + Actuator Ready',
            hsCode: '8481.80.99',
            qty: 500,
            unit: 'unit',
            unitPriceForeign: 180,
            unitPriceIdr: 2925000,
            sellingUnitPriceIdr: 4000000
          }
        ],
        // Skenario Profitabilitas Sec 17: Kontrak Pre-PPN Rp2.000.000.000, HPP Rp1.600.000.000 -> Gross Profit Rp400.000.000 (20%)
        estimatedContractExclPpnIdr: 2_000_000_000,
        estimatedPurchaseIdr: 1_462_500_000,
        estimatedFreightInsuranceIdr: 45_000_000,
        estimatedDutyIdr: 73_125_000,
        estimatedTaxesIdr: 205_000_000,
        estimatedCreditableTaxIdr: 205_000_000,
        estimatedCapitalNeedIdr: 1_805_000_000,
        estimatedHppIdr: 1_600_000_000,
        estimatedLockedAt: '2026-10-05T09:00:00Z',
        actualPurchaseIdr: 1_462_500_000,
        actualFreightInsuranceIdr: 45_000_000,
        actualDutyIdr: 73_125_000,
        actualCreditableTaxIdr: 205_000_000,
        actualNonCreditableTaxIdr: 0,
        actualRevenueExclPpnIdr: 2_000_000_000,
        additionalCosts: [
          {
            id: 'ac-demo-1',
            category: 'CLEARANCE',
            description: 'Biaya Pemeriksaan Fisik Jalur Merah & Demurrage Pelabuhan',
            reason: 'Pemeriksaan mendadak Bea Cukai Tanjung Priok',
            currency: 'IDR',
            date: '2026-10-12',
            evidenceRef: 'KW-PPJK-0891',
            isCapitalizableToHpp: true,
            proposedAmountIdr: 19375000,
            approvedAmountIdr: 19375000,
            actualIncurredIdr: 19375000,
            claimProposedIdr: 10000000,
            claimApprovedIdr: 8000000,
            compensationReceivedIdr: 0, // Klaim disetujui tapi kas belum diterima!
            approvalStatus: 'APPROVED',
            settlementStatus: 'OPEN',
            investigatedBy: 'PTm Demo',
            approvedByBoard: 'CFO & Direksi Demo',
            internalAuditorCheckedBy: 'Auditor Internal Demo'
          }
        ],
        shipments: [
          {
            id: 'shp-1',
            shipmentNo: 'SHP-2610-01',
            batchOrLot: 'LOT-VALVE-2610',
            itemName: 'Industrial Ball Valve SS316 2"',
            qty: 500,
            locationConfirmed: 'Site Klien PT Pembangkit Mandiri (Simulasi)',
            status: 'Diterima pelanggan',
            updatedBy: 'COO / Tim Logistik',
            timestamp: `${past52DaysIso}T10:30:00Z`,
            documentRef: 'BAPP-2610-01'
          }
        ],
        invoice: {
          invoiceNo: 'INV-PRJ-202612-001',
          issuedDate: past52DaysIso,
          dueDate: new Date(now.getTime() - 22 * 86400000).toISOString().slice(0, 10),
          deliveredToCustomerAt: past52DaysIso, // 52 hari lalu -> memicu aturan eskalasi >45 hari CFO -> CEO!
          paymentTerms: 'Net 30 Hari setelah diterima',
          subtotalExclPpnIdr: 2_000_000_000,
          ppnRatePercent: 11,
          ppnOutputIdr: 220_000_000,
          totalReceivableIdr: 2_220_000_000,
          payments: [
            {
              id: 'pay-demo-1',
              date: past52DaysIso,
              amountIdr: 1_000_000_000,
              method: 'Transfer Bank',
              referenceNo: 'TRX-DP-001',
              recordedBy: 'Fds Demo'
            }
          ]
        },
        handoverStatus: 'PENDING',
        approvals: [
          {
            id: 'apr-demo-1',
            stageCode: 'A.3',
            role: 'CFO',
            decision: 'APPROVED',
            actorName: 'CFO (Simulasi)',
            timestamp: '2026-10-04T14:00:00Z',
            notes: 'Review finansial & margin 20% layak.',
            isValid: true
          },
          {
            id: 'apr-demo-2',
            stageCode: 'A.3',
            role: 'CEO',
            decision: 'APPROVED',
            actorName: 'CEO (Simulasi)',
            timestamp: '2026-10-05T09:00:00Z',
            notes: 'Disetujui (YA) untuk proses pembelian.',
            isValid: true
          }
        ],
        revisions: [],
        issuedForms: [],
        linkedJournalTransactionIds: [],
        sourceDocumentFingerprints: [],
        createdAt: nowIso,
        updatedAt: nowIso
      }
    ],
    sourceLinks: [],
    quotationSimulationNote: ''
  };
}

export function normalizeProcurementProject(raw: any): ProcurementProject {
  const nowIso = new Date().toISOString();
  const inv = raw?.invoice && typeof raw.invoice === 'object'
    ? { ...raw.invoice, payments: Array.isArray(raw.invoice.payments) ? raw.invoice.payments : [] }
    : null;
  return {
    id: String(raw?.id || ''),
    projectNumber: String(raw?.projectNumber || ''),
    title: String(raw?.title || ''),
    currentStage: raw?.currentStage || 'A.1',
    purchaseScope: raw?.purchaseScope === 'IMPORT' ? 'IMPORT' : 'DOMESTIC',
    customerName: String(raw?.customerName || ''),
    customerType: raw?.customerType || 'PRIVATE',
    customerAddress: String(raw?.customerAddress || ''),
    supplierName: String(raw?.supplierName || ''),
    originCountry: String(raw?.originCountry || 'ID'),
    supplierCountry: String(raw?.supplierCountry || 'ID'),
    currency: String(raw?.currency || 'IDR'),
    exchangeRateIdr: Number(raw?.exchangeRateIdr) || 1,
    items: Array.isArray(raw?.items) ? raw.items : [],
    estimatedContractExclPpnIdr: Number(raw?.estimatedContractExclPpnIdr) || 0,
    estimatedPurchaseIdr: Number(raw?.estimatedPurchaseIdr) || 0,
    estimatedFreightInsuranceIdr: Number(raw?.estimatedFreightInsuranceIdr) || 0,
    estimatedDutyIdr: Number(raw?.estimatedDutyIdr) || 0,
    estimatedTaxesIdr: Number(raw?.estimatedTaxesIdr) || 0,
    estimatedCreditableTaxIdr: Number(raw?.estimatedCreditableTaxIdr) || 0,
    estimatedCapitalNeedIdr: Number(raw?.estimatedCapitalNeedIdr) || 0,
    estimatedHppIdr: Number(raw?.estimatedHppIdr) || 0,
    estimatedLockedAt: raw?.estimatedLockedAt,
    actualPurchaseIdr: Number(raw?.actualPurchaseIdr) || 0,
    actualFreightInsuranceIdr: Number(raw?.actualFreightInsuranceIdr) || 0,
    actualDutyIdr: Number(raw?.actualDutyIdr) || 0,
    actualCreditableTaxIdr: Number(raw?.actualCreditableTaxIdr) || 0,
    actualNonCreditableTaxIdr: Number(raw?.actualNonCreditableTaxIdr) || 0,
    actualRevenueExclPpnIdr: Number(raw?.actualRevenueExclPpnIdr) || 0,
    additionalCosts: Array.isArray(raw?.additionalCosts) ? raw.additionalCosts : [],
    shipments: Array.isArray(raw?.shipments) ? raw.shipments : [],
    invoice: inv,
    handoverStatus: raw?.handoverStatus === 'ISSUED_ARCHIVED' ? 'ISSUED_ARCHIVED' : 'PENDING',
    handoverDetails: raw?.handoverDetails,
    approvals: Array.isArray(raw?.approvals) ? raw.approvals : [],
    revisions: Array.isArray(raw?.revisions) ? raw.revisions : [],
    issuedForms: Array.isArray(raw?.issuedForms) ? raw.issuedForms : [],
    linkedJournalTransactionIds: Array.isArray(raw?.linkedJournalTransactionIds) ? raw.linkedJournalTransactionIds : [],
    sourceDocumentFingerprints: Array.isArray(raw?.sourceDocumentFingerprints) ? raw.sourceDocumentFingerprints : [],
    createdAt: raw?.createdAt || nowIso,
    updatedAt: raw?.updatedAt || nowIso
  };
}

export function loadProcurementWorkspace(isDemo = isDemoModeActive()): ProcurementWorkspaceState {
  const key = getProcurementStorageKey(isDemo);
  if (typeof localStorage === 'undefined') {
    return isDemo ? createDemoProcurementState() : createEmptyProcurementState();
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.orders)) {
        return {
          ...createEmptyProcurementState(),
          ...parsed,
          projects: Array.isArray(parsed.projects) ? parsed.projects.map(normalizeProcurementProject) : [],
          warehouses: Array.isArray(parsed.warehouses) ? parsed.warehouses : [],
          warehouseStocks: Array.isArray(parsed.warehouseStocks) ? parsed.warehouseStocks : [],
          transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
          sourceLinks: Array.isArray(parsed.sourceLinks) ? parsed.sourceLinks : []
        };
      }
    }
  } catch {}
  const initial = isDemo ? createDemoProcurementState() : createEmptyProcurementState();
  saveProcurementWorkspace(initial, isDemo);
  return initial;
}

export function saveProcurementWorkspace(state: ProcurementWorkspaceState, isDemo = isDemoModeActive()): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getProcurementStorageKey(isDemo), JSON.stringify(state));
  } catch {}
}

export function resetProcurementWorkspace(isDemo = isDemoModeActive(), clearCatalog = false): ProcurementWorkspaceState {
  const prev = loadProcurementWorkspace(isDemo);
  const next: ProcurementWorkspaceState = {
    items: clearCatalog ? [] : prev.items.map(it => ({ ...it, stockQty: 0, updatedAt: new Date().toISOString() })),
    orders: [],
    projects: [],
    warehouses: clearCatalog ? [] : prev.warehouses,
    warehouseStocks: [],
    transfers: [],
    sourceLinks: [],
    quotationSimulationNote: ''
  };
  saveProcurementWorkspace(next, isDemo);
  return next;
}

// =========================================================================
// EXISTING PO / GRN / QUOTATION HELPERS (PRESERVED WITHOUT REGRESSION)
// =========================================================================

export function computePoTotals(lines: { qty: number; unitCost: number }[], ppnRatePercent: number) {
  const subtotal = Math.round(
    lines.reduce((acc, l) => acc + Math.max(0, Number(l.qty) || 0) * Math.max(0, Number(l.unitCost) || 0), 0)
  );
  const ppnAmount = Math.round((subtotal * Math.max(0, Number(ppnRatePercent) || 0)) / 100);
  const grandTotal = subtotal + ppnAmount;
  return { subtotal, ppnAmount, grandTotal };
}

export function applyGoodsReceiptToInventory(
  items: InventoryItem[],
  order: PurchaseOrderRecord
): { updatedItems: InventoryItem[]; updatedOrder: PurchaseOrderRecord } {
  if (order.status === 'RECEIVED' || order.status === 'POSTED' || order.status === 'CANCELLED') {
    throw new Error(`PO ${order.poNumber} berstatus ${order.status} dan tidak dapat diterima ulang.`);
  }

  const receivedMap = new Map<string, { qty: number; unitCost: number }>();
  for (const line of order.lines) {
    const qty = Math.max(0, Number(line.qty) || 0);
    if (qty <= 0) continue;
    const prev = receivedMap.get(line.itemId) || { qty: 0, unitCost: line.unitCost };
    const totalCost = prev.qty * prev.unitCost + qty * line.unitCost;
    const totalQty = prev.qty + qty;
    receivedMap.set(line.itemId, {
      qty: totalQty,
      unitCost: totalQty > 0 ? Math.round(totalCost / totalQty) : line.unitCost
    });
  }

  const now = new Date().toISOString();
  const updatedItems = items.map(item => {
    const rec = receivedMap.get(item.id);
    if (!rec) return item;
    const oldVal = Math.max(0, item.stockQty) * Math.max(0, item.movingAvgCost);
    const newVal = rec.qty * rec.unitCost;
    const newQty = Math.max(0, item.stockQty) + rec.qty;
    const nextAvg = newQty > 0 ? Math.round((oldVal + newVal) / newQty) : item.movingAvgCost;
    return {
      ...item,
      stockQty: newQty,
      movingAvgCost: nextAvg,
      updatedAt: now
    };
  });

  const updatedOrder: PurchaseOrderRecord = {
    ...order,
    status: 'RECEIVED',
    receivedAt: now
  };

  return { updatedItems, updatedOrder };
}

export function buildBalancedPurchaseTransactionFromPo(
  order: PurchaseOrderRecord,
  items: InventoryItem[],
  accounts: Account[],
  txId?: string
): Transaction {
  if (order.postedTransactionId) {
    throw new Error(`PO ${order.poNumber} sudah pernah diposting ke pembukuan (${order.postedRefNumber || order.postedTransactionId}). Posting ganda ditolak.`);
  }
  if (order.status !== 'RECEIVED') {
    throw new Error('Barang pada PO harus berstatus Diterima (GRN) sebelum dapat diposting ke pembukuan.');
  }
  if (order.grandTotal <= 0 || order.lines.length === 0) {
    throw new Error('Total PO harus lebih besar dari Rp 0.');
  }

  const findAccount = (preferredCode: string, fallbackCode: string) =>
    accounts.find(a => a.code === preferredCode && !a.isHeader) ||
    accounts.find(a => a.code === fallbackCode && !a.isHeader) ||
    accounts.find(a => !a.isHeader);

  const debitLinesMap = new Map<string, { account: Account; amount: number; descParts: string[] }>();

  for (const line of order.lines) {
    const invItem = items.find(i => i.id === line.itemId);
    const prefCode = invItem?.inventoryAccountCode || '10002';
    const acc = findAccount(prefCode, '10002') || findAccount('40004', '50014');
    if (!acc) throw new Error('Akun COA persediaan/pembelian tidak ditemukan pada Chart of Accounts.');

    const lineShare = Math.round(line.lineTotal);
    const existing = debitLinesMap.get(acc.code);
    if (existing) {
      existing.amount += lineShare;
      existing.descParts.push(`${line.itemName} (${line.qty} ${line.unit})`);
    } else {
      debitLinesMap.set(acc.code, {
        account: acc,
        amount: lineShare,
        descParts: [`${line.itemName} (${line.qty} ${line.unit})`]
      });
    }
  }

  const lines: Transaction['lines'] = [];
  let sumDebit = 0;

  let lineSeq = 1;
  for (const entry of debitLinesMap.values()) {
    sumDebit += entry.amount;
    lines.push({
      id: `po-line-${Date.now()}-${lineSeq++}`,
      accountId: entry.account.id,
      accountCode: entry.account.code,
      accountName: entry.account.name,
      debit: entry.amount,
      credit: 0,
      memo: `GRN ${order.poNumber}: ${entry.descParts.join(', ')}`
    });
  }

  if (order.ppnAmount > 0) {
    const ppnAcc = findAccount('10002', '40006') || findAccount('50018', '10001');
    if (!ppnAcc) throw new Error('Akun COA pajak/persediaan tidak ditemukan.');
    sumDebit += order.ppnAmount;
    lines.push({
      id: `po-line-ppn-${Date.now()}`,
      accountId: ppnAcc.id,
      accountCode: ppnAcc.code,
      accountName: ppnAcc.name,
      debit: order.ppnAmount,
      credit: 0,
      memo: `PPN ${order.ppnRatePercent}% atas ${order.poNumber}`
    });
  }

  const creditAcc = order.paymentMethod === 'cash'
    ? findAccount('10001', '10001')
    : findAccount('20001', '10001');
  if (!creditAcc) throw new Error('Akun Kas/Utang Usaha tidak ditemukan pada Chart of Accounts.');

  lines.push({
    id: `po-line-cr-${Date.now()}`,
    accountId: creditAcc.id,
    accountCode: creditAcc.code,
    accountName: creditAcc.name,
    debit: 0,
    credit: sumDebit,
    memo: `${order.paymentMethod === 'cash' ? 'Pembayaran tunai' : 'Utang usaha'} PO ${order.poNumber} - ${order.vendorName}`
  });

  const nowTs = Date.now();
  return {
    id: txId || `tx-po-${nowTs}-${Math.random().toString(36).slice(2, 6)}`,
    date: order.date,
    refNumber: order.poNumber,
    type: 'purchase',
    description: `[Procurement GRN] ${order.poNumber} — ${order.vendorName}`,
    partner: order.vendorName || '-',
    lines,
    totalDebit: sumDebit,
    totalCredit: sumDebit,
    createdAt: nowTs,
    updatedAt: nowTs
  };
}

export function parseSimulatedQuotationText(rawText: string): {
  itemName: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}[] {
  const lines = String(rawText || '')
    .split(/[\r\n]+/)
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('#'));

  const parsed: { itemName: string; qty: number; unitPrice: number; lineTotal: number }[] = [];
  for (const line of lines) {
    const parts = line.split(/[;|,\t]+/).map(p => p.trim());
    if (parts.length >= 3) {
      const qty = Math.max(1, Number(parts[1].replace(/[^\d.]/g, '')) || 1);
      const unitPrice = Math.max(0, Number(parts[2].replace(/[^\d.]/g, '')) || 0);
      parsed.push({
        itemName: parts[0],
        qty,
        unitPrice,
        lineTotal: Math.round(qty * unitPrice)
      });
    } else if (parts.length === 2) {
      const unitPrice = Math.max(0, Number(parts[1].replace(/[^\d.]/g, '')) || 0);
      parsed.push({
        itemName: parts[0],
        qty: 1,
        unitPrice,
        lineTotal: unitPrice
      });
    }
  }
  return parsed;
}

// =========================================================================
// COMPLETION ADDENDUM FUNCTIONS (SOP WORKFLOW, PROFITABILITY, TRANSFER, BILLING)
// =========================================================================

export interface ProjectProfitabilitySummary {
  contractValueExclPpn: number;
  estimatedHpp: number;
  estimatedGrossProfit: number;
  estimatedMarginPercent: number | null;
  approvedAdditionalCostToHpp: number;
  actualIncurredAdditionalCostToHpp: number;
  approvedClaimCompensation: number;
  actualCompensationReceived: number;
  actualCostBeforeCompensation: number;
  actualHppNet: number;
  actualRevenueExclPpn: number;
  actualGrossProfit: number;
  actualMarginPercent: number | null;
  hppVarianceIdr: number; // actualHppNet - estimatedHpp (+ = pembengkakan biaya)
  creditableTaxReceivable: number;
  capitalNeedEstimate: number;
}

/**
 * Menghitung Profitabilitas & Kontrol Modal Proyek secara deterministik (Sec 17).
 * - Tidak memasukkan PPN Keluaran sebagai pendapatan.
 * - Membedakan klaim disetujui vs kompensasi kas yang benar-benar diterima.
 * - Tidak menghapus estimasi awal (`estimatedHppIdr`).
 */
export function computeProjectProfitability(project: ProcurementProject): ProjectProfitabilitySummary {
  const contractValueExclPpn = Math.max(0, Number(project.estimatedContractExclPpnIdr) || 0);
  const estimatedHpp = Math.max(0, Number(project.estimatedHppIdr) || 0);
  const estimatedGrossProfit = contractValueExclPpn - estimatedHpp;
  const estimatedMarginPercent =
    contractValueExclPpn > 0 ? Math.round((estimatedGrossProfit / contractValueExclPpn) * 1000) / 10 : null;

  const approvedCosts = project.additionalCosts.filter(c => c.approvalStatus === 'APPROVED');
  const approvedAdditionalCostToHpp = approvedCosts
    .filter(c => c.isCapitalizableToHpp)
    .reduce((s, c) => s + Math.max(0, Number(c.approvedAmountIdr) || 0), 0);

  const actualIncurredAdditionalCostToHpp = approvedCosts
    .filter(c => c.isCapitalizableToHpp)
    .reduce((s, c) => s + Math.max(0, Number(c.actualIncurredIdr) || 0), 0);

  const approvedClaimCompensation = approvedCosts.reduce(
    (s, c) => s + Math.max(0, Number(c.claimApprovedIdr) || 0),
    0
  );
  const actualCompensationReceived = project.additionalCosts.reduce(
    (s, c) => s + Math.max(0, Number(c.compensationReceivedIdr) || 0),
    0
  );

  const baseActualCost =
    Math.max(0, Number(project.actualPurchaseIdr) || 0) +
    Math.max(0, Number(project.actualFreightInsuranceIdr) || 0) +
    Math.max(0, Number(project.actualDutyIdr) || 0) +
    Math.max(0, Number(project.actualNonCreditableTaxIdr) || 0);

  const actualCostBeforeCompensation = baseActualCost + actualIncurredAdditionalCostToHpp;
  const actualHppNet = Math.max(0, actualCostBeforeCompensation - actualCompensationReceived);

  const actualRevenueExclPpn = Math.max(0, Number(project.actualRevenueExclPpnIdr) || 0);
  const actualGrossProfit = actualRevenueExclPpn - actualHppNet;
  const actualMarginPercent =
    actualRevenueExclPpn > 0 ? Math.round((actualGrossProfit / actualRevenueExclPpn) * 1000) / 10 : null;

  return {
    contractValueExclPpn,
    estimatedHpp,
    estimatedGrossProfit,
    estimatedMarginPercent,
    approvedAdditionalCostToHpp,
    actualIncurredAdditionalCostToHpp,
    approvedClaimCompensation,
    actualCompensationReceived,
    actualCostBeforeCompensation,
    actualHppNet,
    actualRevenueExclPpn,
    actualGrossProfit,
    actualMarginPercent,
    hppVarianceIdr: actualHppNet - estimatedHpp,
    creditableTaxReceivable: Math.max(0, Number(project.actualCreditableTaxIdr) || Number(project.estimatedCreditableTaxIdr) || 0),
    capitalNeedEstimate: Math.max(0, Number(project.estimatedCapitalNeedIdr) || 0)
  };
}

/**
 * Validasi Transisi Tahapan & Revision Loop SOP Sec 5.3, 5.4b & 5.4c.
 * - Tidak boleh masuk A.4 (Pembelian) sebelum CFO & CEO menyetujui A.3.
 * - Revisi kesalahan Divisi Keuangan -> kembali ke A.3 dengan izin CFO.
 * - Revisi kesalahan Divisi Lain -> kembali ke A.2 dengan izin CEO/CTO/COO/CFO.
 * - Membatalkan validitas approval lama secara teraudit (TIDAK menghapus histori approval).
 */
export function applyStageRevision(params: {
  project: ProcurementProject;
  errorSource: 'FINANCE_DIVISION' | 'OTHER_DIVISION';
  reason: string;
  actorName: string;
  userContext: { role?: string; position?: string; isAuthority?: boolean; isDemoMode?: boolean; explicitDemoRole?: BusinessRoleCode };
}): ProcurementProject {
  const perm = resolveBusinessPermissions(params.userContext);
  const targetStage: 'A.2' | 'A.3' = params.errorSource === 'FINANCE_DIVISION' ? 'A.3' : 'A.2';

  if (targetStage === 'A.3' && !hasProcurementPermission(perm, 'REVISION_APPROVE_FINANCE')) {
    throw new Error('DITOLAK (SOP 5.4b): Pengembalian ke tahap A.3 memerlukan kewenangan CFO.');
  }
  if (targetStage === 'A.2' && !hasProcurementPermission(perm, 'REVISION_APPROVE_BOARD')) {
    throw new Error('DITOLAK (SOP 5.4c): Pengembalian ke tahap A.2 memerlukan persetujuan Direksi (CEO/CTO/COO/CFO).');
  }
  if (!params.reason.trim()) {
    throw new Error('Alasan revisi wajib diisi sesuai jejak audit SOP.');
  }

  const revId = `rev-${Date.now()}`;
  const invalidatedIds: string[] = [];
  const nextApprovals = params.project.approvals.map(a => {
    const shouldInvalidate = targetStage === 'A.2' || (targetStage === 'A.3' && a.stageCode === 'A.3');
    if (shouldInvalidate && a.isValid) {
      invalidatedIds.push(a.id);
      return { ...a, isValid: false, invalidatedByRevisionId: revId };
    }
    return a;
  });

  const revEntry: ProjectRevisionEntry = {
    id: revId,
    fromStage: (params.project.currentStage === 'ON_HOLD' || params.project.currentStage === 'COMPLETED'
      ? 'A.4'
      : params.project.currentStage) as SopStageCode,
    toStage: targetStage,
    reason: params.reason.trim(),
    errorSource: params.errorSource,
    requestedBy: params.actorName,
    approvedBy: `${params.actorName} (${perm.assignedBusinessRoles.join('/')})`,
    timestamp: new Date().toISOString(),
    previousSnapshotVersion: params.project.issuedForms.length,
    invalidatedApprovalIds: invalidatedIds
  };

  return {
    ...params.project,
    currentStage: targetStage,
    approvals: nextApprovals,
    revisions: [...params.project.revisions, revEntry],
    updatedAt: new Date().toISOString()
  };
}

/**
 * Menerbitkan snapshot dokumen resmi immutable (`0001-FORM-FNC-001`..`005`).
 * Perubahan master data/profil perusahaan setelah penerbitan TIDAK memengaruhi snapshot ini.
 */
export function issueImmutableFormSnapshot(params: {
  project: ProcurementProject;
  formCode: IssuedFormSnapshot['formCode'];
  companyName: string;
  actorName: string;
  extraNotes?: string;
}): ProcurementProject {
  const prevSame = params.project.issuedForms.filter(f => f.formCode === params.formCode);
  const nextVersion = prevSame.length + 1;
  const nowIso = new Date().toISOString();
  const isForm002Blank =
    params.formCode === '0001-FORM-FNC-002-IX-2026' && params.project.additionalCosts.length === 0;

  const docNo = `${params.formCode.replace('-IX-2026', '')}-${params.project.projectNumber}-V${nextVersion}`;
  const frozenPayload = JSON.parse(
    JSON.stringify({
      companyName: params.companyName,
      projectNumber: params.project.projectNumber,
      title: params.project.title,
      customerName: params.project.customerName,
      customerAddress: params.project.customerAddress,
      supplierName: params.project.supplierName,
      purchaseScope: params.project.purchaseScope,
      currency: params.project.currency,
      exchangeRateIdr: params.project.exchangeRateIdr,
      items: params.project.items,
      estimatedFinancials: computeProjectProfitability(params.project),
      additionalCosts: params.project.additionalCosts,
      invoice: params.project.invoice,
      handoverDetails: params.project.handoverDetails || null,
      approvalsAtIssue: params.project.approvals.filter(a => a.isValid),
      notes: params.extraNotes || ''
    })
  );

  const snap: IssuedFormSnapshot = {
    id: `frm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    formCode: params.formCode,
    documentNumber: docNo,
    issuedAt: nowIso,
    issuedBy: params.actorName,
    version: nextVersion,
    isBlankOfficialReport: isForm002Blank,
    frozenPayload
  };

  return {
    ...params.project,
    issuedForms: [...params.project.issuedForms, snap],
    updatedAt: nowIso
  };
}

/**
 * Mengevaluasi status tagihan & eskalasi 45 hari sesuai SOP Rev.1 Sec 5.6e:
 * "CFO menyerahkan kasus Piutang Macet kepada CEO, apabila pelanggan tidak melunasi pembayaran
 *  lebih dari 45 hari setelah barang diterima pelanggan."
 */
export function evaluateInvoiceReceivable(invoice: ProjectInvoiceRecord | null, nowDate = new Date()): {
  statusLabel: 'Belum Diterbitkan' | 'Belum Dibayar' | 'Dibayar Sebagian' | 'Lunas' | 'Jatuh Tempo' | 'Melewati Jatuh Tempo' | 'Piutang Macet >45 Hari (Eskalasi CFO->CEO)';
  totalPaidIdr: number;
  remainingBalanceIdr: number;
  daysSinceDelivered: number | null;
  requires45DayEscalation: boolean;
} {
  if (!invoice) {
    return {
      statusLabel: 'Belum Diterbitkan',
      totalPaidIdr: 0,
      remainingBalanceIdr: 0,
      daysSinceDelivered: null,
      requires45DayEscalation: false
    };
  }

  const totalPaidIdr = invoice.payments.reduce((s, p) => s + Math.max(0, Number(p.amountIdr) || 0), 0);
  const remainingBalanceIdr = Math.max(0, invoice.totalReceivableIdr - totalPaidIdr);

  if (remainingBalanceIdr <= 0 && invoice.totalReceivableIdr > 0) {
    return {
      statusLabel: 'Lunas',
      totalPaidIdr,
      remainingBalanceIdr: 0,
      daysSinceDelivered: null,
      requires45DayEscalation: false
    };
  }

  const deliveredTs = invoice.deliveredToCustomerAt ? Date.parse(invoice.deliveredToCustomerAt) : NaN;
  const daysSinceDelivered = Number.isFinite(deliveredTs)
    ? Math.floor((nowDate.getTime() - deliveredTs) / 86400000)
    : null;
  const requires45DayEscalation = daysSinceDelivered !== null && daysSinceDelivered > 45 && remainingBalanceIdr > 0;

  if (requires45DayEscalation) {
    return {
      statusLabel: 'Piutang Macet >45 Hari (Eskalasi CFO->CEO)',
      totalPaidIdr,
      remainingBalanceIdr,
      daysSinceDelivered,
      requires45DayEscalation: true
    };
  }

  const dueTs = invoice.dueDate ? Date.parse(invoice.dueDate) : NaN;
  const todayMidnight = Date.parse(nowDate.toISOString().slice(0, 10));
  if (Number.isFinite(dueTs)) {
    if (todayMidnight > dueTs) {
      return { statusLabel: 'Melewati Jatuh Tempo', totalPaidIdr, remainingBalanceIdr, daysSinceDelivered, requires45DayEscalation: false };
    }
    if (todayMidnight === dueTs) {
      return { statusLabel: 'Jatuh Tempo', totalPaidIdr, remainingBalanceIdr, daysSinceDelivered, requires45DayEscalation: false };
    }
  }

  return {
    statusLabel: totalPaidIdr > 0 ? 'Dibayar Sebagian' : 'Belum Dibayar',
    totalPaidIdr,
    remainingBalanceIdr,
    daysSinceDelivered,
    requires45DayEscalation: false
  };
}

/**
 * Transfer Antar-Gudang Tahap 1: Dispatch (Atomic pada state lokal + konsisten total persediaan)
 */
export function dispatchWarehouseTransfer(
  state: ProcurementWorkspaceState,
  params: {
    transferNo: string;
    projectId?: string;
    fromWarehouseId: string;
    toWarehouseId: string;
    sku: string;
    qty: number;
    actorName: string;
    evidenceRef?: string;
    notes?: string;
  }
): ProcurementWorkspaceState {
  const qty = Math.max(0, Number(params.qty) || 0);
  if (qty <= 0) throw new Error('Kuantitas transfer harus lebih besar dari nol.');
  if (params.fromWarehouseId === params.toWarehouseId) {
    throw new Error('Gudang asal dan gudang tujuan harus berbeda.');
  }

  const originWh = state.warehouses.find(w => w.id === params.fromWarehouseId);
  const destWh = state.warehouses.find(w => w.id === params.toWarehouseId);
  if (!originWh || !originWh.isActive) throw new Error('Gudang asal tidak ditemukan atau nonaktif.');
  if (!destWh || !destWh.isActive) throw new Error('Gudang tujuan tidak ditemukan atau nonaktif.');

  if (state.transfers.some(t => t.transferNo === params.transferNo)) {
    throw new Error(`Nomor transfer ${params.transferNo} sudah tercatat (Idempoten).`);
  }

  const stockIdx = state.warehouseStocks.findIndex(
    s => s.warehouseId === params.fromWarehouseId && s.sku === params.sku
  );
  if (stockIdx === -1 || state.warehouseStocks[stockIdx].availableQty < qty) {
    const avail = stockIdx >= 0 ? state.warehouseStocks[stockIdx].availableQty : 0;
    throw new Error(`Stok tersedia di ${originWh.name} (${avail}) tidak cukup untuk dispatch ${qty} unit.`);
  }

  const targetStock = state.warehouseStocks[stockIdx];
  const nextStocks = state.warehouseStocks.map((s, idx) =>
    idx === stockIdx
      ? { ...s, availableQty: s.availableQty - qty, inTransitOutQty: s.inTransitOutQty + qty }
      : s
  );

  const nextWarehouses = state.warehouses.map(w =>
    w.id === params.fromWarehouseId || w.id === params.toWarehouseId
      ? { ...w, hasTransactionHistory: true }
      : w
  );

  const transferRec: WarehouseTransferRecord = {
    id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    transferNo: params.transferNo,
    projectId: params.projectId,
    fromWarehouseId: params.fromWarehouseId,
    toWarehouseId: params.toWarehouseId,
    sku: params.sku,
    itemName: targetStock.itemName,
    qtyDispatched: qty,
    qtyReceived: 0,
    qtyDiscrepancy: 0,
    status: 'IN_TRANSIT',
    dispatchedBy: params.actorName,
    dispatchedAt: new Date().toISOString(),
    evidenceRef: params.evidenceRef || '',
    notes: params.notes || ''
  };

  return {
    ...state,
    warehouses: nextWarehouses,
    warehouseStocks: nextStocks,
    transfers: [transferRec, ...state.transfers]
  };
}

/**
 * Transfer Antar-Gudang Tahap 2: Receive (Mencegah double receive & mencatat discrepancy)
 */
export function receiveWarehouseTransfer(
  state: ProcurementWorkspaceState,
  params: {
    transferId: string;
    qtyReceived: number;
    actorName: string;
    notes?: string;
  }
): ProcurementWorkspaceState {
  const trIdx = state.transfers.findIndex(t => t.id === params.transferId);
  if (trIdx === -1) throw new Error('Data transfer tidak ditemukan.');
  const tr = state.transfers[trIdx];

  if (tr.status !== 'IN_TRANSIT') {
    throw new Error(`Transfer ${tr.transferNo} sudah diproses (${tr.status}) dan tidak dapat diterima ulang.`);
  }

  const recQty = Number(params.qtyReceived);
  if (!Number.isFinite(recQty) || recQty < 0 || recQty > tr.qtyDispatched) {
    throw new Error(`Kuantitas diterima (${recQty}) tidak valid terhadap jumlah kirim (${tr.qtyDispatched}).`);
  }

  const discrepancy = tr.qtyDispatched - recQty;
  const nextStatus: TransferStatus = discrepancy > 0 ? 'DISCREPANCY_REVIEW' : 'RECEIVED';

  let originCost = 0;
  let originUnit = 'pcs';
  const nextStocks = state.warehouseStocks.map(s => {
    if (s.warehouseId === tr.fromWarehouseId && s.sku === tr.sku) {
      originCost = s.movingAvgCost;
      originUnit = s.unit;
      return {
        ...s,
        inTransitOutQty: Math.max(0, s.inTransitOutQty - tr.qtyDispatched)
      };
    }
    return s;
  });

  if (recQty > 0) {
    const destIdx = nextStocks.findIndex(s => s.warehouseId === tr.toWarehouseId && s.sku === tr.sku);
    if (destIdx >= 0) {
      nextStocks[destIdx] = {
        ...nextStocks[destIdx],
        availableQty: nextStocks[destIdx].availableQty + recQty
      };
    } else {
      nextStocks.push({
        warehouseId: tr.toWarehouseId,
        sku: tr.sku,
        itemName: tr.itemName,
        unit: originUnit,
        availableQty: recQty,
        inTransitOutQty: 0,
        movingAvgCost: originCost
      });
    }
  }

  const updatedTransfers = state.transfers.map((t, idx) =>
    idx === trIdx
      ? {
          ...t,
          qtyReceived: recQty,
          qtyDiscrepancy: discrepancy,
          status: nextStatus,
          receivedBy: params.actorName,
          receivedAt: new Date().toISOString(),
          notes: params.notes ? `${t.notes ? t.notes + ' | ' : ''}${params.notes}` : t.notes
        }
      : t
  );

  return {
    ...state,
    warehouseStocks: nextStocks,
    transfers: updatedTransfers
  };
}

export function getWarehouseTotalInventory(state: ProcurementWorkspaceState, sku?: string): {
  totalAvailable: number;
  totalInTransit: number;
  grandTotalInventory: number;
} {
  const stockRows = sku ? state.warehouseStocks.filter(s => s.sku === sku) : state.warehouseStocks;
  const totalAvailable = stockRows.reduce((s, r) => s + Math.max(0, r.availableQty), 0);
  const totalInTransit = stockRows.reduce((s, r) => s + Math.max(0, r.inTransitOutQty), 0);
  return {
    totalAvailable,
    totalInTransit,
    grandTotalInventory: totalAvailable + totalInTransit
  };
}

/**
 * Penjaga Duplikasi Lintas-Modul (Sec 20):
 * Mencegah dokumen bukti pembayaran / nomor referensi yang sudah diproses Auto Record
 * diposting ulang secara ganda dari modul Procurement.
 */
export function findDuplicateTransactionMatch(
  candidate: { refNumberOrDoc: string; amountIdr?: number; partnerName?: string },
  transactions: Transaction[],
  sourceLinks: SourceTransactionLink[]
): Transaction | null {
  const refNorm = (candidate.refNumberOrDoc || '').trim().toLowerCase();
  if (!refNorm) return null;

  const existingLink = sourceLinks.find(l => l.fingerprint.toLowerCase() === refNorm || l.refNumber.toLowerCase() === refNorm);
  if (existingLink) {
    const linkedTx = transactions.find(t => t.id === existingLink.transactionId);
    if (linkedTx) return linkedTx;
  }

  for (const tx of transactions) {
    const txRef = (tx.refNumber || '').trim().toLowerCase();
    const txDesc = (tx.description || '').toLowerCase();
    const hasTag = tx.tags?.some(tag => tag.toLowerCase() === refNorm);
    if (txRef === refNorm || txDesc.includes(refNorm) || hasTag) {
      return tx;
    }
    if (
      candidate.amountIdr &&
      candidate.amountIdr > 0 &&
      candidate.partnerName &&
      Math.round(tx.totalDebit) === Math.round(candidate.amountIdr) &&
      (tx.partner || '').toLowerCase().includes(candidate.partnerName.toLowerCase()) &&
      txDesc.includes(refNorm)
    ) {
      return tx;
    }
  }
  return null;
}

/**
 * Event-Based SAK Journal Builder (Sec 19):
 * Menghasilkan draft baris jurnal seimbang untuk ditinjau pada Jurnal Otomatis (`AutoJournalView`),
 * menggunakan akun COA aktual SPECTRA tanpa menciptakan akun baru secara diam-diam.
 */
export function buildProcurementEventJournalLines(params: {
  eventType: AccountingEventType;
  amountIdr: number;
  secondaryTaxIdr?: number; // mis. PPN Keluaran saat Credit Sales
  projectNumber: string;
  description: string;
  accounts: Account[];
}): { lines: SuggestedJournalLine[]; unconfirmedAccountNotes: string[] } {
  const { eventType, amountIdr, secondaryTaxIdr = 0, projectNumber, description, accounts } = params;
  const pick = (preferredCodes: string[]) => {
    for (const c of preferredCodes) {
      const found = accounts.find(a => a.code === c && !a.isHeader);
      if (found) return found;
    }
    return accounts.find(a => !a.isHeader) || null;
  };

  const kas = pick(['10001']);
  const persediaan = pick(['10002']);
  const piutang = pick(['10003']);
  const uangMukaProxy = pick(['10008', '10010', '10002']); // COA SPECTRA memakai 10008..10010 Dibayar Dimuka
  const pajakDimukaProxy = pick(['10008', '10009', '10002']);
  const utang = pick(['20001']);
  const utangPajak = pick(['20004']);
  const pendapatan = pick(['40001']);
  const bebanHppProxy = pick(['40004', '50014']); // COA default SPECTRA belum memisahkan akun HPP khusus

  const notes: string[] = [];
  const amt = Math.max(0, Math.round(amountIdr));
  const tax = Math.max(0, Math.round(secondaryTaxIdr));
  const lines: SuggestedJournalLine[] = [];

  const pushLine = (acc: Account | null, dr: number, cr: number, reason: string) => {
    if (!acc) return;
    lines.push({
      id: `proc-line-${Date.now()}-${lines.length + 1}`,
      accountCode: acc.code,
      accountName: acc.name,
      accountCategory: acc.category,
      pos: acc.pos,
      sn: acc.sn,
      debit: dr,
      credit: cr,
      memo: `[${projectNumber}] ${reason} — ${description}`,
      isNewAccount: false
    });
  };

  switch (eventType) {
    case 'ADVANCE_PURCHASE':
      notes.push('COA default SPECTRA memetakan uang muka pada akun dibayar dimuka/kas; verifikasi akun di Jurnal Otomatis.');
      pushLine(uangMukaProxy, amt, 0, 'Uang muka pembelian supplier');
      pushLine(kas, 0, amt, 'Pengeluaran kas uang muka');
      break;
    case 'GOODS_IN_TRANSIT':
      notes.push('Menggunakan akun 10002 sementara untuk Persediaan Dalam Perjalanan (belum ada sub-akun in-transit terpisah).');
      pushLine(persediaan, amt, 0, 'Pengakuan barang dalam perjalanan');
      pushLine(utang, 0, amt, 'Kewajiban supplier / perjalanan');
      break;
    case 'IMPORT_DUTY_CAPITALIZE':
      pushLine(persediaan, amt, 0, 'Kapitalisasi Bea Masuk ke nilai Persediaan');
      pushLine(kas, 0, amt, 'Pembayaran Bea Masuk kepabeanan');
      break;
    case 'CREDITABLE_PPN_IMPORT':
      notes.push('COA default belum memiliki akun PPN Masukan terpisah; tinjau pemetaan di Jurnal Otomatis sebelum Approve.');
      pushLine(pajakDimukaProxy, amt, 0, 'PPN Impor Dapat Dikreditkan (Pajak Masukan)');
      pushLine(kas, 0, amt, 'Setoran PPN Impor (NTPN)');
      break;
    case 'PREPAID_PPH22':
      notes.push('COA default memakai akun dibayar dimuka sebagai proxy Pajak Dibayar di Muka PPh 22.');
      pushLine(pajakDimukaProxy, amt, 0, 'PPh Pasal 22 Dibayar di Muka (Kredit Pajak)');
      pushLine(kas, 0, amt, 'Setoran PPh 22 Impor');
      break;
    case 'GOODS_RECEIVED':
      pushLine(persediaan, amt, 0, 'Penerimaan persediaan barang dagang ke gudang');
      pushLine(utang, 0, amt, 'Pengakuan utang usaha / penyelesaian transit');
      break;
    case 'CREDIT_SALES':
      if (tax > 0) {
        notes.push('Utang Pajak (20004) dipakai sebagai proxy PPN Keluaran kecuali COA khusus PPN Keluaran sudah dibuat.');
      }
      pushLine(piutang, amt + tax, 0, 'Piutang usaha atas penagihan pelanggan (FORM-004)');
      pushLine(pendapatan, 0, amt, 'Pengakuan penjualan bersih (sebelum PPN)');
      if (tax > 0) {
        pushLine(utangPajak, 0, tax, 'PPN Keluaran atas penyerahan barang');
      }
      break;
    case 'COGS_RECOGNITION':
      notes.push('COA default memakai 40004/50014 sebagai proxy Beban Pokok Penjualan; sesuaikan bila COA HPP telah ditambahkan.');
      pushLine(bebanHppProxy, amt, 0, 'Pengakuan Harga Pokok Penjualan (HPP)');
      pushLine(persediaan, 0, amt, 'Pengurangan saldo persediaan barang');
      break;
    case 'CUSTOMER_SETTLEMENT':
      pushLine(kas, amt, 0, 'Pelunasan / pembayaran piutang pelanggan');
      pushLine(piutang, 0, amt, 'Pengurangan saldo Piutang Usaha');
      break;
  }

  return { lines, unconfirmedAccountNotes: notes };
}

// =========================================================================
// SERVER SYNC (PRODUCTION PERSISTENCE) & SUPPLIER COMPARISON
// =========================================================================

export async function syncProcurementFromServer(isDemo = isDemoModeActive()): Promise<{
  workspace: ProcurementWorkspaceState;
  taxReferences: any[];
  taxSyncRuns: any[];
  serverSynced: boolean;
  error?: string;
}> {
  const local = loadProcurementWorkspace(isDemo);
  if (isDemo || typeof window === 'undefined') {
    return { workspace: local, taxReferences: [], taxSyncRuns: [], serverSynced: false };
  }
  try {
    const res = await callFinancialGateway(`/api/financial/procurement?_ts=${Date.now()}`, { method: 'GET', cache: 'no-store' });
    if (!res?.success) {
      return { workspace: local, taxReferences: [], taxSyncRuns: [], serverSynced: false, error: res?.error };
    }
    const merged: ProcurementWorkspaceState = {
      ...local,
      projects: Array.isArray(res.projects) ? res.projects.map(normalizeProcurementProject) : local.projects,
      warehouses: Array.isArray(res.warehouses) ? res.warehouses : local.warehouses,
      warehouseStocks: Array.isArray(res.warehouseStocks) ? res.warehouseStocks : local.warehouseStocks,
      transfers: Array.isArray(res.transfers) ? res.transfers : local.transfers,
      sourceLinks: Array.isArray(res.sourceLinks) ? res.sourceLinks : local.sourceLinks
    };
    saveProcurementWorkspace(merged, false);
    return {
      workspace: merged,
      taxReferences: Array.isArray(res.taxReferences) ? res.taxReferences : [],
      taxSyncRuns: Array.isArray(res.taxSyncRuns) ? res.taxSyncRuns : [],
      serverSynced: true
    };
  } catch (err: any) {
    return { workspace: local, taxReferences: [], taxSyncRuns: [], serverSynced: false, error: err?.message };
  }
}

export async function pushProcurementActionToServer(
  action: string,
  payload: Record<string, any>,
  isDemo = isDemoModeActive()
): Promise<{ success: boolean; data?: any; error?: string }> {
  if (isDemo || typeof window === 'undefined') {
    return { success: true };
  }
  try {
    const res = await callFinancialGateway('/api/financial/procurement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload })
    });
    return { success: Boolean(res?.success), data: res, error: res?.error };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal sinkronisasi ke backend Production.' };
  }
}

export interface SupplierQuoteInput {
  id: string;
  supplierName: string;
  originCountry: string;
  unitPriceIdr: number;
  qty: number;
  freightAndClearanceIdr: number;
  estimatedDutyAndTaxIdr: number;
  leadTimeDays: number;
  paymentTerms: string;
}

export interface SupplierQuoteComparisonRow extends SupplierQuoteInput {
  totalLandedCostIdr: number;
  landedUnitCostIdr: number;
  rank: number;
}

export function compareSupplierQuotes(quotes: SupplierQuoteInput[]): SupplierQuoteComparisonRow[] {
  const computed = quotes.map(q => {
    const qty = Math.max(1, Number(q.qty) || 1);
    const totalLandedCostIdr =
      Math.round(Math.max(0, Number(q.unitPriceIdr) || 0) * qty) +
      Math.round(Math.max(0, Number(q.freightAndClearanceIdr) || 0)) +
      Math.round(Math.max(0, Number(q.estimatedDutyAndTaxIdr) || 0));
    return {
      ...q,
      qty,
      totalLandedCostIdr,
      landedUnitCostIdr: Math.round(totalLandedCostIdr / qty),
      rank: 0
    };
  });
  computed.sort((a, b) => a.totalLandedCostIdr - b.totalLandedCostIdr || a.leadTimeDays - b.leadTimeDays);
  return computed.map((row, idx) => ({ ...row, rank: idx + 1 }));
}
