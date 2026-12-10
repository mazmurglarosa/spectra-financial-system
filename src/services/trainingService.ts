import {
  BhumiPose,
  TrainingModule,
  TrainingModuleStatus,
  TrainingProgressState,
  TrainingValidationContext
} from '../types/training';
import { triggerSafeBlobDownload } from '../utils/fileSecurity';

export const TRAINING_STORAGE_KEY = 'spectra_bhumi_training_v1';

export const BHUMI_POSE_ASSETS: Record<BhumiPose, string> = {
  welcoming: './assets/bhumi-welcoming.png',
  celebration: './assets/bhumi-celebration.png',
  thinking: './assets/bhumi-thinking.png',
  guiding: './assets/bhumi-guiding.png'
};

export const BHUMI_POSE_LABELS: Record<BhumiPose, string> = {
  welcoming: 'BHUMI — Sapaan Selamat Datang',
  celebration: 'BHUMI — Apresiasi Keberhasilan',
  thinking: 'BHUMI — Pemeriksaan & Koreksi',
  guiding: 'BHUMI — Panduan Langkah demi Langkah'
};

export const createInitialTrainingProgress = (): TrainingProgressState => ({
  welcomeStatus: 'unseen',
  moduleStatus: {},
  moduleRead: {},
  completedSteps: {},
  lastModuleId: null,
  lastStepIndex: 0,
  videoResumeSec: {},
  motionPreference: 'active',
  voiceEnabled: false,
  updatedAt: new Date().toISOString()
});

export function loadTrainingProgress(): TrainingProgressState {
  try {
    if (typeof window === 'undefined') return createInitialTrainingProgress();
    const raw = localStorage.getItem(TRAINING_STORAGE_KEY);
    if (!raw) return createInitialTrainingProgress();
    const parsed = JSON.parse(raw);
    return {
      ...createInitialTrainingProgress(),
      ...parsed,
      moduleStatus: parsed?.moduleStatus || {},
      moduleRead: parsed?.moduleRead || {},
      completedSteps: parsed?.completedSteps || {},
      videoResumeSec: parsed?.videoResumeSec || {}
    };
  } catch {
    return createInitialTrainingProgress();
  }
}

export function saveTrainingProgress(state: TrainingProgressState): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(
      TRAINING_STORAGE_KEY,
      JSON.stringify({
        ...state,
        updatedAt: new Date().toISOString()
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getModuleStatus(
  progress: TrainingProgressState,
  moduleId: string
): TrainingModuleStatus {
  return progress.moduleStatus[moduleId] || 'not_started';
}

export function createBaselineSnapshot(
  ctx: Pick<TrainingValidationContext, 'accounts' | 'transactions' | 'procurementWorkspace'>
): TrainingValidationContext['baselineSnapshot'] {
  const ws = ctx.procurementWorkspace;
  const whAStock = ws.warehouseStocks
    .filter(s => s.warehouseId === 'wh-a')
    .reduce((sum, s) => sum + (Number(s.availableQty) || 0), 0);
  const whDStock = ws.warehouseStocks
    .filter(s => s.warehouseId === 'wh-d')
    .reduce((sum, s) => sum + (Number(s.availableQty) || 0), 0);
  const inTransitStock = ws.warehouseStocks
    .reduce((sum, s) => sum + (Number(s.inTransitOutQty) || 0), 0);

  return {
    txCount: ctx.transactions.length,
    accountCount: ctx.accounts.length,
    projectCount: ws.projects.length,
    orderCount: ws.orders.length,
    transferCount: ws.transfers.length,
    whAStock,
    whDStock,
    inTransitStock,
    invoiceCount: ws.projects.filter(p => Boolean(p.invoice)).length,
    paymentCount: ws.projects.reduce((sum, p) => sum + (p.invoice?.payments.length || 0), 0),
    handoverIssuedCount: ws.projects.filter(p => p.handoverStatus === 'ISSUED_ARCHIVED').length,
    formSnapshotsCount: ws.projects.reduce((sum, p) => sum + p.issuedForms.length, 0),
    approvalCount: ws.projects.reduce((sum, p) => sum + p.approvals.length, 0),
    additionalCostCount: ws.projects.reduce((sum, p) => sum + p.additionalCosts.length, 0),
    qcCount: ws.projects.reduce((sum, p) => sum + p.additionalCosts.filter(c => ['DAMAGE', 'SHORTAGE', 'REPAIR', 'RETURN_SUPPLIER'].includes(c.category)).length, 0),
    claimCount: ws.projects.reduce((sum, p) => sum + p.additionalCosts.filter(c => Number(c.claimProposedIdr || 0) > 0).length, 0)
  };
}

export interface ContextualErrorDiagnosis {
  code: string;
  title: string;
  bhumiMessage: string;
  fixAction: string;
}

export function diagnoseTrainingErrorText(rawMessage: string): ContextualErrorDiagnosis | null {
  const msg = String(rawMessage || '').toLowerCase();
  if (!msg.trim()) return null;

  if (msg.includes('nominal') && (msg.includes('kosong') || msg.includes('> 0') || msg.includes('rp 0') || msg.includes('valid'))) {
    return {
      code: 'ERR_EMPTY_AMOUNT',
      title: 'Nominal Transaksi Belum Terisi',
      bhumiMessage: 'Hmm, nominal transaksinya masih kosong nih. Coba isi angka yang lebih besar dari nol dulu ya sebelum lanjut.',
      fixAction: 'Isi kolom nominal angka lebih besar dari 0 pada formulir atau baris item.'
    };
  }
  if (msg.includes('pilih akun') || (msg.includes('akun') && msg.includes('belum'))) {
    return {
      code: 'ERR_MISSING_ACCOUNT',
      title: 'Akun COA Belum Dipilih',
      bhumiMessage: 'Oke, akun COA-nya belum dipilih nih. Yuk pilih akun detail yang sesuai sama tujuan transaksi ini.',
      fixAction: 'Gunakan dropdown akun detail (bukan Header) pada baris Debit dan Kredit.'
    };
  }
  if (msg.includes('seimbang') || msg.includes('selisih') || msg.includes('balance')) {
    return {
      code: 'ERR_UNBALANCED_JOURNAL',
      title: 'Jurnal Debit dan Kredit Belum Seimbang',
      bhumiMessage: 'Hmm, sepertinya debit dan kreditnya belum seimbang. Coba kita periksa lagi nominal setiap akun supaya selisihnya nol.',
      fixAction: 'Pastikan Total Debit = Total Kredit agar selisih bernilai Rp 0 sebelum menyimpan.'
    };
  }
  if (msg.includes('melebihi stok') || msg.includes('stok tidak mencukupi') || msg.includes('stok tersedia')) {
    return {
      code: 'ERR_INSUFFICIENT_STOCK',
      title: 'Stok Gudang Asal Tidak Mencukupi',
      bhumiMessage: 'Wah, jumlah yang mau dikirim melebihi stok yang tersedia di gudang asal! Coba cek lagi sisa unitnya ya.',
      fixAction: 'Periksa angka Available pada gudang asal (misal Gudang A: 400 unit) dan kirim <= jumlah tersebut.'
    };
  }
  if (msg.includes('ceo') || msg.includes('cfo') || msg.includes('ditolak') || msg.includes('persetujuan') || msg.includes('kewenangan')) {
    return {
      code: 'ERR_APPROVAL_OR_ROLE',
      title: 'Tahapan Persetujuan / Kewenangan Peran Belum Terpenuhi',
      bhumiMessage: 'Sebentar, pengadaan ini belum memenuhi tahap persetujuan yang diwajibkan SOP. Yuk cek peran aktif di Uji Peran Demo dulu.',
      fixAction: 'Periksa pemegang peran aktif pada "Uji Peran Demo" (misal CFO untuk review finansial, CEO untuk persetujuan final) tanpa melewati SOP A.3–A.4.'
    };
  }
  if (msg.includes('hs code') || msg.includes('tarif') || msg.includes('fail-closed')) {
    return {
      code: 'ERR_UNVERIFIED_HS_CODE',
      title: 'HS Code / Referensi Tarif Belum Terverifikasi',
      bhumiMessage: 'Hmm, klasifikasi barangnya belum bisa dipastikan. Yuk periksa dulu HS Code dan status tarifnya di Tax Intelligence sebelum dipakai untuk keputusan resmi.',
      fixAction: 'Pastikan tarif berstatus VERIFIED_ACTIVE di Tax Intelligence; referensi UNKNOWN tidak boleh dianggap 0%.'
    };
  }
  return {
    code: 'ERR_GENERAL_VALIDATION',
    title: 'Periksa Input / Persyaratan Langkah',
    bhumiMessage: rawMessage,
    fixAction: 'Tinjau prasyarat pada panel BHUMI lalu perbaiki input sesuai petunjuk sistem.'
  };
}

export function exportUserGuideAsHtml(modules: TrainingModule[]): void {
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const body = modules
    .map(
      m => `
      <section style="page-break-inside:avoid;margin-bottom:24px;border:1px solid #cbd5e1;border-radius:10px;padding:16px 20px;">
        <div style="font-size:11px;font-weight:700;color:#0369a1;text-transform:uppercase;">${esc(m.code)} • Level ${m.level}: ${esc(m.levelTitle)}</div>
        <h2 style="margin:4px 0 8px 0;color:#122342;font-size:17px;">${esc(m.title)}</h2>
        <p style="font-size:13px;color:#334155;margin:0 0 10px 0;">${esc(m.userGuideSections.overview)}</p>
        <p style="font-size:12px;color:#475569;"><strong>Kapan Digunakan:</strong> ${esc(m.userGuideSections.whenToUse)}</p>
        <p style="font-size:12px;color:#0f172a;margin-bottom:4px;"><strong>Langkah Penggunaan:</strong></p>
        <ol style="font-size:12px;color:#334155;margin:0 0 10px 18px;padding:0;">
          ${m.userGuideSections.steps.map(st => `<li style="margin-bottom:3px;">${esc(st)}</li>`).join('')}
        </ol>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:6px;font-size:12px;margin-bottom:8px;">
          <div><strong>Contoh Pengisian:</strong> ${esc(m.userGuideSections.exampleInput)}</div>
          <div style="margin-top:4px;"><strong>Hasil Diharapkan:</strong> ${esc(m.userGuideSections.expectedResult)}</div>
        </div>
        <div style="font-size:12px;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:8px 10px;border-radius:6px;">
          <strong>Peringatan Keamanan:</strong> ${esc(m.userGuideSections.securityWarning)}
        </div>
      </section>
    `
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>SPECTRA Learning Center — Panduan Pengguna Resmi bersama BHUMI</title>
</head>
<body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:920px;margin:28px auto;padding:0 16px;color:#0f172a;">
  <header style="border-bottom:2px solid #0369a1;padding-bottom:14px;margin-bottom:22px;">
    <div style="font-size:11px;font-weight:700;color:#0f766e;text-transform:uppercase;">PT Nirwana Bhumi Energi — Dokumentasi Pelatihan Interaktif</div>
    <h1 style="margin:4px 0 6px 0;color:#122342;font-size:22px;">SPECTRA Learning Center — Panduan Pengguna Resmi (21 Modul)</h1>
    <p style="margin:0;font-size:12px;color:#475569;">Seluruh panduan disusun berdasarkan antarmuka aktual Mode Demo SPECTRA terisolasi. Data latihan tidak memengaruhi pembukuan Production.</p>
  </header>
  ${body}
</body>
</html>`;

  triggerSafeBlobDownload(
    html,
    'text/html;charset=utf-8',
    `SPECTRA_Learning_Center_Panduan_Pengguna_BHUMI.html`
  );
}
