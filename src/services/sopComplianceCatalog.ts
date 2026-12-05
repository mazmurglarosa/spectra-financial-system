/**
 * SPECTRA SOP Compliance Catalog & Role-Based Business Authorization
 * Sumber Kebenaran:
 *   1. suplay/0001-SOP-FNC-CFO-IX-2026 IND.pdf (Revisi 1, 28 September 2026) — Acuan Utama
 *   2. suplay/0001-SOP-FNC-CFO-IX-2026 ENG.pdf (Revision 1, 28 Sept 2026) — Pendamping
 *   3. suplay/0001-SOP-FNC-CFO-IX-2026.pdf (Revision 0, 16 Sept 2026) — Referensi Historis
 *   4. suplay/Integrated Financial System.xlsx & .pdf — Template 5 Formulir & Tax_Reference
 *
 * Catatan Kepatuhan:
 * - Tidak mengubah dokumen SOP asli.
 * - Mendokumentasikan ketidakkonsistenan antarversi dokumen secara transparan.
 * - Menerapkan least privilege: System Administrator (IT/teknis) TIDAK otomatis memiliki
 *   wewenang CEO/CFO untuk persetujuan pembelian final (SOP Sec 5.3).
 */

export type SopStageCode = 'A.1' | 'A.2' | 'A.3' | 'A.4' | 'B.5' | 'B.6' | 'B.7';

export type BusinessRoleCode =
  | 'CEO'
  | 'CFO'
  | 'CTO'
  | 'COO'
  | 'APU'
  | 'FDS'
  | 'PTM'
  | 'INTERNAL_AUDITOR'
  | 'WAREHOUSE_MANAGER'
  | 'WAREHOUSE_STAFF'
  | 'SYSTEM_ADMIN';

export type ProcurementPermission =
  | 'TAX_CALIBRATE_DRAFT'
  | 'TAX_VERIFY_APU'
  | 'TAX_APPROVE_ACTIVATE'
  | 'TECH_SPEC_INPUT'
  | 'LOGISTICS_OPS_INPUT'
  | 'FINANCE_REVIEW'
  | 'PURCHASE_FINAL_APPROVE' // Sole CEO executive YES/NO (SOP Sec 3.0 & 5.3)
  | 'PURCHASE_EXECUTE'
  | 'REVISION_APPROVE_FINANCE' // SOP Sec 5.4b -> return to A.3 (CFO)
  | 'REVISION_APPROVE_BOARD' // SOP Sec 5.4c -> return to A.2 (CEO+CTO+COO+CFO)
  | 'ADDITIONAL_COST_PREPARE'
  | 'ADDITIONAL_COST_INVESTIGATE'
  | 'ADDITIONAL_COST_APPROVE'
  | 'AUDIT_INSPECT'
  | 'WAREHOUSE_MANAGE'
  | 'WAREHOUSE_TRANSFER_DISPATCH'
  | 'WAREHOUSE_TRANSFER_RECEIVE'
  | 'BILLING_ISSUE_INVOICE'
  | 'BILLING_ESCALATE_45D'
  | 'HANDOVER_ISSUE_FORM005'
  | 'SYS_CONFIG';

export interface SopStageMetadata {
  code: SopStageCode;
  section: 'A' | 'B';
  title: string;
  responsibleRoles: BusinessRoleCode[];
  primaryForms: string[];
  description: string;
}

export const SOP_STAGES: SopStageMetadata[] = [
  {
    code: 'A.1',
    section: 'A',
    title: 'Persiapan & Kalibrasi Pajak',
    responsibleRoles: ['APU', 'FDS'],
    primaryForms: ['0001-FORM-FNC-001-IX-2026', '0001-FORM-FNC-002-IX-2026', '0001-FORM-FNC-003-IX-2026', '0001-FORM-FNC-004-IX-2026', '0001-FORM-FNC-005-IX-2026'],
    description: 'Kalibrasi referensi perpajakan, HS Code, kurs pajak, dan kesiapan 5 formulir resmi (SOP Sec 5.1).'
  },
  {
    code: 'A.2',
    section: 'A',
    title: 'Preliminary Planning',
    responsibleRoles: ['CTO', 'COO', 'CFO', 'APU', 'FDS'],
    primaryForms: ['0001-FORM-FNC-001-IX-2026'],
    description: 'CTO isi spesifikasi & harga asal; COO isi asuransi/penanganan; ApU/CFO hitung pajak, kebutuhan dana & proyeksi margin (SOP Sec 5.2).'
  },
  {
    code: 'A.3',
    section: 'A',
    title: 'Purchase Approval',
    responsibleRoles: ['CFO', 'CEO'],
    primaryForms: ['0001-FORM-FNC-003-IX-2026'],
    description: 'Review finansial oleh CFO dan keputusan eksekutif tunggal YA (lanjut Pre-Order) atau TIDAK/Ditangguhkan oleh CEO (SOP Sec 5.3).'
  },
  {
    code: 'A.4',
    section: 'A',
    title: 'Purchasing & Verifikasi Ulang',
    responsibleRoles: ['PTM', 'CTO', 'COO'],
    primaryForms: ['0001-FORM-FNC-001-IX-2026', '0001-FORM-FNC-003-IX-2026'],
    description: 'Eksekusi PO setelah A.3 disetujui; inspeksi silang Teknis & Operasional; revisi A.3/A.2 bila ditemukan kesalahan spesifikasi (SOP Sec 5.4).'
  },
  {
    code: 'B.5',
    section: 'B',
    title: 'Adjustments, QC & Klaim',
    responsibleRoles: ['PTM', 'COO', 'CTO', 'CFO', 'INTERNAL_AUDITOR'],
    primaryForms: ['0001-FORM-FNC-002-IX-2026'],
    description: 'Penanganan biaya tambahan, kerusakan, retur, garansi, klaim asuransi (wajib dikosongkan bila nihil) diawasi Internal Auditor (SOP Sec 5.5).'
  },
  {
    code: 'B.6',
    section: 'B',
    title: 'Billing & Piutang (>45 Hari)',
    responsibleRoles: ['FDS', 'CFO', 'CEO'],
    primaryForms: ['0001-FORM-FNC-004-IX-2026'],
    description: 'Fds terbitkan Invoice saat barang diterima pelanggan (Rev.1); laporan pembayaran ke CFO; eskalasi piutang macet >45 hari ke CEO (SOP Sec 5.6).'
  },
  {
    code: 'B.7',
    section: 'B',
    title: 'After-sales & Serah Terima',
    responsibleRoles: ['PTM', 'CFO', 'COO'],
    primaryForms: ['0001-FORM-FNC-005-IX-2026'],
    description: 'Penerbitan Surat Pemindahtanganan Tanggungjawab atas barang & dokumen secara penuh serta pengarsipan historis (SOP Sec 5.7).'
  }
];

export interface OfficialFormDefinition {
  formNo: string;
  excelLegacyNo: string;
  titleId: string;
  titleEn: string;
  stageCode: SopStageCode;
  custodian: string;
}

export const OFFICIAL_FORMS: OfficialFormDefinition[] = [
  {
    formNo: '0001-FORM-FNC-001-IX-2026',
    excelLegacyNo: 'FORM-FNC-001-XXX',
    titleId: 'Formulir Perencanaan Awal',
    titleEn: 'Preliminary Planning Form',
    stageCode: 'A.2',
    custodian: 'CTO / COO / ApU / CFO'
  },
  {
    formNo: '0001-FORM-FNC-002-IX-2026',
    excelLegacyNo: 'FORM-FNC-002-XXX',
    titleId: 'Formulir Persetujuan Biaya Tambahan',
    titleEn: 'Additional Costs Approval Form',
    stageCode: 'B.5',
    custodian: 'COO / PTm / CTO / CFO / Internal Auditor'
  },
  {
    formNo: '0001-FORM-FNC-003-IX-2026',
    excelLegacyNo: 'FORM-FNC-003-XXX',
    titleId: 'Formulir Persetujuan Pembelian',
    titleEn: 'Purchasing Approval Form',
    stageCode: 'A.3',
    custodian: 'CFO (Review) & CEO (Otoritas Tunggal)'
  },
  {
    formNo: '0001-FORM-FNC-004-IX-2026',
    excelLegacyNo: 'FORM-FNC-004-XXX',
    titleId: 'Faktur Penagihan (Invoice)',
    titleEn: 'Invoice',
    stageCode: 'B.6',
    custodian: 'Fds / CFO'
  },
  {
    formNo: '0001-FORM-FNC-005-IX-2026',
    excelLegacyNo: 'FORM-FNC-005-XXX',
    titleId: 'Surat Pemindahtanganan Tanggungjawab',
    titleEn: 'Letter of Transfer of Responsibility',
    stageCode: 'B.7',
    custodian: 'PTm / CFO & Pelanggan'
  }
];

export interface DocumentDiscrepancyRecord {
  id: string;
  topic: string;
  sourceFound: string;
  discrepancyNote: string;
  spectraResolution: string;
  status: 'RESOLVED_BY_REV1' | 'REQUIRES_CONFIRMATION';
}

export const SOP_DISCREPANCY_LOG: DocumentDiscrepancyRecord[] = [
  {
    id: 'disc-rev0-rev1-billing',
    topic: 'Syarat Penagihan & Pengiriman (B.6)',
    sourceFound: '0001-SOP-FNC-CFO-IX-2026 Rev.0 vs Rev.1 (IND & ENG)',
    discrepancyNote:
      'Rev.0 Sec 5.6b mensyaratkan pelanggan melunasi min. 90% sebelum pengiriman. Rev.1 (28 Sept 2026) mengubahnya menjadi Invoice dikirim segera setelah barang diterima, dengan eskalasi piutang macet >45 hari dari CFO ke CEO (Sec 5.6e).',
    spectraResolution: 'Mengikuti SOP Rev.1 bahasa Indonesia (Sec 5.6b & 5.6e) sebagai acuan resmi terbaru; aturan 90% dicatat sebagai referensi historis Rev.0.',
    status: 'RESOLVED_BY_REV1'
  },
  {
    id: 'disc-form-typo',
    topic: 'Penomoran Formulir 002–005 di ENG/Rev.0 vs IND & Excel',
    sourceFound: '0001-SOP-FNC-CFO-IX-2026 IND vs ENG & Integrated Financial System.xlsx',
    discrepancyNote:
      'Versi ENG/Rev.0 sempat menuliskan 002/003/004 bergeser pada Sec 1.0/4.0/7.0 (Transfer of Responsibility tertulis 004 dua kali), kolom COO IND tertulis 003, dan workbook Excel masih memakai placeholder FORM-FNC-001-XXX..005-XXX.',
    spectraResolution: 'Menggunakan penomoran baku Sec 5.1 IND: 0001-FORM-FNC-001-IX-2026 s.d. 0001-FORM-FNC-005-IX-2026.',
    status: 'RESOLVED_BY_REV1'
  },
  {
    id: 'disc-excel-taxref-pmk96',
    topic: 'Workbook Tax_Reference vs Regulasi B2B Komersial',
    sourceFound: 'suplay/Integrated Financial System.xlsx (Sheet Tax_Reference)',
    discrepancyNote:
      'Row 5 Tax_Reference mencantumkan "PMK 96/2023 - B2C < USD 1.500" (BM 7.5%, PPN 11%, PPh 0%), sedangkan contoh di FORM-001 (Microcontroller JLCPCB) mengarah ke "Impor - Tas & Koper" dan memakai IFERROR(...,0).',
    spectraResolution: 'Ditolak sebagai aturan universal: Tax Engine memblokir tarif B2C kiriman pada impor komersial dan menolak mengubah error lookup menjadi Rp 0 secara diam-diam.',
    status: 'RESOLVED_BY_REV1'
  },
  {
    id: 'disc-missing-0002-sop',
    topic: 'Dokumen Eksternal 0002-SOP-GNR-CEO-IX-2026 & Formulir ENG/OPR',
    sourceFound: 'Dirujuk oleh 0001-SOP-FNC-CFO-IX-2026 Sec 2.0 & 7.0',
    discrepancyNote:
      'File 0002-SOP-GNR-CEO-IX-2026 dan formulir 0001-FORM-ENG-001..003 / OPR-001..002 tidak tersedia pada folder suplay/.',
    spectraResolution: 'Ditandai Requires Source Verification; sistem tidak mengarang klausul teknis/operasional yang tidak terlampir.',
    status: 'REQUIRES_CONFIRMATION'
  },
  {
    id: 'disc-company-business-params',
    topic: 'Profil Pajak Resmi Perusahaan & Kebijakan Pembelian Stok vs MTO',
    sourceFound: 'company_settings SPECTRA vs Kebutuhan Modul Procurement',
    discrepancyNote:
      'Status resmi PKP, jenis API (API-U/API-P), akun PPN Masukan/Keluaran & HPP di COA 76 akun, serta apakah pembelian hanya Make-to-Order atau juga stok umum belum dikonfirmasi tertulis.',
    spectraResolution: 'Disimpan sebagai parameter eksplisit berstatus "Belum Dikonfirmasi" di Produksi, dan diberi label [SIMULASI] di Mode Demo.',
    status: 'REQUIRES_CONFIRMATION'
  }
];

export const BUSINESS_ROLE_LABELS: Record<BusinessRoleCode, string> = {
  CEO: 'Direktur Utama (CEO)',
  CFO: 'Direktur Keuangan (CFO)',
  CTO: 'Direktur Teknik (CTO)',
  COO: 'Direktur Operasional (COO)',
  APU: 'Akuntan Pajak Utama (ApU)',
  FDS: 'Sekretariat Keuangan (Fds)',
  PTM: 'Tim Pembelian (PTm)',
  INTERNAL_AUDITOR: 'Auditor Internal',
  WAREHOUSE_MANAGER: 'Manajer Gudang',
  WAREHOUSE_STAFF: 'Staf Gudang',
  SYSTEM_ADMIN: 'Administrator Sistem (Teknis)'
};

const ROLE_PERMISSIONS: Record<BusinessRoleCode, ProcurementPermission[]> = {
  CEO: ['PURCHASE_FINAL_APPROVE', 'REVISION_APPROVE_BOARD', 'AUDIT_INSPECT', 'BILLING_ESCALATE_45D'],
  CFO: [
    'FINANCE_REVIEW',
    'TAX_APPROVE_ACTIVATE',
    'REVISION_APPROVE_FINANCE',
    'REVISION_APPROVE_BOARD',
    'ADDITIONAL_COST_APPROVE',
    'BILLING_ISSUE_INVOICE',
    'BILLING_ESCALATE_45D',
    'HANDOVER_ISSUE_FORM005',
    'AUDIT_INSPECT'
  ],
  CTO: ['TECH_SPEC_INPUT', 'REVISION_APPROVE_BOARD', 'ADDITIONAL_COST_INVESTIGATE'],
  COO: ['LOGISTICS_OPS_INPUT', 'REVISION_APPROVE_BOARD', 'ADDITIONAL_COST_PREPARE', 'WAREHOUSE_MANAGE', 'WAREHOUSE_TRANSFER_DISPATCH', 'WAREHOUSE_TRANSFER_RECEIVE'],
  APU: ['TAX_CALIBRATE_DRAFT', 'TAX_VERIFY_APU'],
  FDS: ['TAX_CALIBRATE_DRAFT', 'BILLING_ISSUE_INVOICE'],
  PTM: ['PURCHASE_EXECUTE', 'ADDITIONAL_COST_PREPARE', 'ADDITIONAL_COST_INVESTIGATE', 'HANDOVER_ISSUE_FORM005'],
  INTERNAL_AUDITOR: ['AUDIT_INSPECT'],
  WAREHOUSE_MANAGER: ['WAREHOUSE_MANAGE', 'WAREHOUSE_TRANSFER_DISPATCH', 'WAREHOUSE_TRANSFER_RECEIVE'],
  WAREHOUSE_STAFF: ['WAREHOUSE_TRANSFER_DISPATCH', 'WAREHOUSE_TRANSFER_RECEIVE'],
  SYSTEM_ADMIN: ['SYS_CONFIG'] // Least-privilege: Admin teknis TIDAK otomatis jadi CEO/CFO!
};

export interface UserPermissionResolution {
  assignedBusinessRoles: BusinessRoleCode[];
  permissions: ProcurementPermission[];
  note: string;
}

/**
 * Menurunkan role bisnis & permission modul Procurement secara defensif (least privilege).
 * PENTING (Sesuai Completion Addendum Sec 12 & Acceptance Test #5):
 * - Role `admin` teknis hanya memberi `SYSTEM_ADMIN` (`SYS_CONFIG`), TIDAK otomatis memberi
 *   kewenangan eksekutif `CEO` (`PURCHASE_FINAL_APPROVE`) atau `CFO`.
 * - Role bisnis diturunkan secara deterministik dari jabatan terverifikasi (`position`)
 *   atau pemetaan eksplisit di Mode Demo terisolasi.
 */
export function resolveBusinessPermissions(input: {
  role?: 'admin' | 'user' | string;
  position?: string;
  isAuthority?: boolean;
  isDemoMode?: boolean;
  explicitDemoRole?: BusinessRoleCode;
}): UserPermissionResolution {
  const roles = new Set<BusinessRoleCode>();
  const pos = (input.position || '').toLowerCase();

  // Di Mode Demo terisolasi, user sandbox dapat menguji sudut pandang peran tertentu secara eksplisit
  if (input.isDemoMode && input.explicitDemoRole) {
    roles.add(input.explicitDemoRole);
  } else {
    if (input.role === 'admin') {
      roles.add('SYSTEM_ADMIN');
    }

    if (pos.includes('ceo') || pos.includes('direktur utama') || pos.includes('president director')) {
      roles.add('CEO');
    }
    if (pos.includes('cfo') || pos.includes('direktur keuangan') || pos.includes('finance director')) {
      roles.add('CFO');
    }
    if (pos.includes('cto') || pos.includes('direktur teknik') || pos.includes('engineering')) {
      roles.add('CTO');
    }
    if (pos.includes('coo') || pos.includes('direktur operasional') || pos.includes('operation')) {
      roles.add('COO');
    }
    if (pos.includes('apu') || pos.includes('akuntan pajak') || pos.includes('tax accountant')) {
      roles.add('APU');
    }
    if (pos.includes('fds') || pos.includes('sekretariat') || pos.includes('billing') || pos.includes('keuangan')) {
      roles.add('FDS');
    }
    if (pos.includes('ptm') || pos.includes('pembelian') || pos.includes('procurement') || pos.includes('purchasing')) {
      roles.add('PTM');
    }
    if (pos.includes('auditor') || pos.includes('audit')) {
      roles.add('INTERNAL_AUDITOR');
    }
    if (pos.includes('manajer gudang') || pos.includes('warehouse manager')) {
      roles.add('WAREHOUSE_MANAGER');
    } else if (pos.includes('gudang') || pos.includes('warehouse') || pos.includes('logistik')) {
      roles.add('WAREHOUSE_STAFF');
    }

    // Jika user ditandai otoritas keuangan di SPECTRA lama namun jabatan tidak spesifik CFO/CEO,
    // hanya beri hak audit/review terbatas, TIDAK pernah hak tunggal CEO tanpa jabatan sah.
    if (input.isAuthority && !roles.has('CFO') && !roles.has('CEO')) {
      roles.add('INTERNAL_AUDITOR');
    }
  }

  const perms = new Set<ProcurementPermission>();
  roles.forEach(r => {
    (ROLE_PERMISSIONS[r] || []).forEach(p => perms.add(p));
  });

  const assigned = Array.from(roles);
  const note =
    assigned.length === 0
      ? 'Pengguna standar (Read-Only pada modul pengadaan; hubungi Administrator/Otoritas untuk pemetaan peran SOP).'
      : assigned.includes('SYSTEM_ADMIN') && !assigned.includes('CEO')
      ? 'Prinsip Least Privilege aktif: Administrator Teknis terpisah dari kewenangan persetujuan eksekutif CEO/CFO.'
      : `Kewenangan aktif berdasarkan jabatan: ${assigned.map(r => BUSINESS_ROLE_LABELS[r]).join(', ')}.`;

  return {
    assignedBusinessRoles: assigned,
    permissions: Array.from(perms),
    note
  };
}

export function hasProcurementPermission(
  resolution: UserPermissionResolution,
  required: ProcurementPermission
): boolean {
  return resolution.permissions.includes(required);
}
