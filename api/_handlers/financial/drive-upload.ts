import crypto from 'crypto';
import { authenticateFinancialRequest } from '../../_lib/financialAuth.js';
import { checkRateLimitCentralized, getClientIp } from '../../_lib/rateLimit.js';
import {
  postSpectraBotAction,
  validateSpectraWebhookUrl,
  FORBIDDEN_IMS_DEPLOYMENT_ID
} from '../../_lib/appsScriptBot.js';
import { detectServerEnvironment } from './spreadsheet-sync.js';

const DEFAULT_PRODUCTION_TRANSACTIONS_FOLDER_ID = '1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P';
const DEFAULT_PRODUCTION_WEB_DATA_FOLDER_ID = '15m86GD9JeL3TY1j9UMTQIufSzg3GdepH';

// Production Folder IDs (diblokir di Staging/Preview agar data uji tidak masuk Production)
function getBlockedProductionFolderIds(): Set<string> {
  const blocked = new Set<string>([
    DEFAULT_PRODUCTION_TRANSACTIONS_FOLDER_ID,
    DEFAULT_PRODUCTION_WEB_DATA_FOLDER_ID,
    '1W0rIE3dXHVm6JwB9glV0yWB80QcEUywn',
    '1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9'
  ]);
  const envTx = (process.env.SPECTRA_TRANSACTIONS_FOLDER_ID_PRODUCTION || '').trim();
  const envWeb = (process.env.SPECTRA_WEB_DATA_FOLDER_ID_PRODUCTION || '').trim();
  if (envTx) blocked.add(envTx);
  if (envWeb) blocked.add(envWeb);
  return blocked;
}

// Allowlisted MIME Types for transactional files
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
]);

const ALLOWED_MIGRATION_CATEGORIES = new Set([
  'data_web',
  'template',
  'data_migrasi',
  'arsip_laporan',
  'backups'
]);

const ALLOWED_MIGRATION_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'application/pdf',
  'application/json',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/javascript',
  'text/javascript'
]);

export interface DriveUploadBackendPayload {
  fileName: string;
  mimeType: string;
  base64: string;
  folderId?: string;
  folderKey?: 'transactions' | 'web_data';
  documentCode?: string;
  title?: string;
  uploadedBy?: string;
}

/**
 * POST /api/financial/drive-upload
 * Backend Serverless Gateway terautentikasi untuk pengunggahan bukti fisik / aset berat ke Google Drive.
 * 
 * KEAMANAN TINGKAT TINGGI:
 * 1. Isolasi Lingkungan Backend:
 *    - Preview & Staging dilarang keras mengunggah ke webhook / folder Google Drive Production (HTTP 403).
 *    - Fail-closed (HTTP 503) jika konfigurasi Staging tidak tersedia pada preview/staging.
 * 2. Autentikasi Sesi Wajib: Pengguna wajib login dengan token sesi valid dan CSRF valid.
 * 3. Rate Limiting: Maksimal 20 upload per menit per pengguna/IP.
 * 4. Validasi Payload Keras:
 *    - Validasi format MIME Type (hanya gambar dan PDF).
 *    - Validasi ukuran file (maksimal 15 MB).
 *    - Sanitasi nama berkas (mencegah path traversal / nama berbahaya).
 * 5. Proxy Server-to-Server: Browser tidak pernah memegang atau memanggil webhook Google Apps Script secara langsung.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  // 1. Autentikasi sesi & otorisasi pengguna aktif
  const auth = await authenticateFinancialRequest(req, res);
  if (!auth) return;

  const { supabase, dbUser } = auth;

  const body = req.body || {};
  const actionType = body.action === 'UPLOAD_MIGRATION_ASSET' ? 'UPLOAD_MIGRATION_ASSET' : 'UPLOAD_FILE';
  const isMigrationAction = actionType === 'UPLOAD_MIGRATION_ASSET';

  if (isMigrationAction && dbUser.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Otorisasi ditolak: Unggah aset migrasi hanya diizinkan untuk Administrator.'
    });
  }

  // 2. Rate Limiting terpusat (20 upload/menit reguler; 60/menit untuk batch migrasi admin)
  const clientIp = getClientIp(req);
  const rateKey = `drive_upload_${dbUser.id || clientIp}`;
  const rateCheck = await checkRateLimitCentralized(rateKey, isMigrationAction ? 60 : 20, 60 * 1000, supabase);
  if (!rateCheck.allowed) {
    return res.status(429).json({
      success: false,
      error: 'Batas frekuensi pengunggahan Google Drive terlampaui. Silakan tunggu sesaat.'
    });
  }

  // 3. Validasi Body & Payload
  const { fileName, mimeType, base64, folderId, folderKey, subfolder, sha256, documentCode, title, uploadedBy } = body;

  if (!fileName || typeof fileName !== 'string' || fileName.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Parameter fileName wajib berupa string valid.' });
  }

  const cleanFileName = fileName.replace(/[/\\?%*:|"<>]/g, '_').replace(/^\.+/, '_').trim().slice(0, 255);
  const normalizedMime = typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : '';

  if (isMigrationAction) {
    const migCat = String(folderKey || '').toLowerCase().trim();
    if (!ALLOWED_MIGRATION_CATEGORIES.has(migCat)) {
      return res.status(400).json({
        success: false,
        error: 'folderKey migrasi tidak valid (gunakan data_web, template, data_migrasi, arsip_laporan, atau backups).'
      });
    }
    if (!normalizedMime || !ALLOWED_MIGRATION_MIMES.has(normalizedMime)) {
      return res.status(400).json({
        success: false,
        error: `MIME type aset migrasi "${mimeType}" tidak diizinkan.`
      });
    }
  } else if (!normalizedMime || !ALLOWED_MIME_TYPES.has(normalizedMime)) {
    return res.status(400).json({
      success: false,
      error: `Tipe berkas ${mimeType} tidak didukung. SPECTRA hanya mendukung JPG, PNG, WebP, dan PDF.`
    });
  }

  if (!base64 || typeof base64 !== 'string') {
    return res.status(400).json({ success: false, error: 'Data base64 berkas tidak boleh kosong.' });
  }

  const cleanBase64 = base64.includes(',') ? base64.split(',')[1].trim() : base64.trim();
  if (!cleanBase64 || cleanBase64.length === 0) {
    return res.status(400).json({ success: false, error: 'Berkas kosong (0 byte).' });
  }

  // Batas ukuran: ~15MB base64 string length (~20_000_000 karakter)
  if (cleanBase64.length > 20_000_000) {
    return res.status(413).json({
      success: false,
      error: 'Ukuran berkas melebihi batas maksimum 15 MB.'
    });
  }

  // Validasi Magic Bytes berkas untuk UPLOAD_FILE transaksional
  if (!isMigrationAction) {
    const headBuf = Buffer.from(cleanBase64.slice(0, 32), 'base64');
    const isJpeg = headBuf.length >= 3 && headBuf[0] === 0xff && headBuf[1] === 0xd8 && headBuf[2] === 0xff;
    const isPng = headBuf.length >= 4 && headBuf[0] === 0x89 && headBuf[1] === 0x50 && headBuf[2] === 0x4e && headBuf[3] === 0x47;
    const isWebp =
      headBuf.length >= 12 &&
      headBuf[0] === 0x52 && headBuf[1] === 0x49 && headBuf[2] === 0x46 && headBuf[3] === 0x46 &&
      headBuf[8] === 0x57 && headBuf[9] === 0x45 && headBuf[10] === 0x42 && headBuf[11] === 0x50;
    const isPdf = headBuf.length >= 4 && headBuf[0] === 0x25 && headBuf[1] === 0x50 && headBuf[2] === 0x44 && headBuf[3] === 0x46;

    if (!headBuf.length || (!isJpeg && !isPng && !isWebp && !isPdf)) {
      return res.status(400).json({
        success: false,
        error: 'Signature biner berkas tidak valid atau berkas rusak. Hanya JPG, PNG, WebP, dan PDF yang diizinkan.'
      });
    }
  }

  // 4. Deteksi Isolasi Lingkungan Server & Konfigurasi Bot Terautentikasi
  const envInfo = detectServerEnvironment(req, (supabase as any)?.supabaseUrl);

  const prodTransactionsFolderId = (
    process.env.SPECTRA_TRANSACTIONS_FOLDER_ID_PRODUCTION ||
    DEFAULT_PRODUCTION_TRANSACTIONS_FOLDER_ID
  ).trim();
  const prodWebFolderId = (
    process.env.SPECTRA_WEB_DATA_FOLDER_ID_PRODUCTION ||
    DEFAULT_PRODUCTION_WEB_DATA_FOLDER_ID
  ).trim();
  const normalizedFolderKey: 'transactions' | 'web_data' =
    folderKey === 'web_data' || folderKey === 'data_web' || (prodWebFolderId && folderId === prodWebFolderId)
      ? 'web_data'
      : 'transactions';

  let targetWebhookUrl = '';
  let targetBotSecret = '';
  let targetFolderId = '';

  if (envInfo.isProduction) {
    targetWebhookUrl = (
      process.env.GDRIVE_WEBHOOK_URL_PRODUCTION ||
      process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION ||
      process.env.GDRIVE_WEBHOOK_URL ||
      ''
    ).trim();
    targetBotSecret = (
      process.env.SPECTRA_BOT_SECRET_PRODUCTION ||
      process.env.SPECTRA_BOT_SECRET ||
      ''
    ).trim();

    if (normalizedFolderKey === 'web_data') {
      targetFolderId = (folderId && folderId !== '1W0rIE3dXHVm6JwB9glV0yWB80QcEUywn' ? String(folderId).trim() : '') || prodWebFolderId;
    } else {
      targetFolderId =
        (folderId && folderId !== '1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9' ? String(folderId).trim() : '') ||
        prodTransactionsFolderId;
    }

    const urlValidation = validateSpectraWebhookUrl(targetWebhookUrl, targetBotSecret, envInfo.environmentName);
    if (urlValidation) {
      return res.status(urlValidation.httpStatus === 500 ? 503 : urlValidation.httpStatus).json({
        success: false,
        category: urlValidation.category,
        error: urlValidation.message,
        remediation: urlValidation.remediation
      });
    }
  } else {
    targetWebhookUrl = (
      process.env.GDRIVE_WEBHOOK_URL_STAGING ||
      process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_STAGING ||
      ''
    ).trim();
    targetBotSecret = (
      process.env.SPECTRA_BOT_SECRET_STAGING ||
      process.env.SPECTRA_BOT_SECRET ||
      ''
    ).trim();
    targetFolderId = (process.env.GDRIVE_FOLDER_ID_STAGING || 'staging-isolated-folder').trim();

    if (folderId && getBlockedProductionFolderIds().has(String(folderId).trim())) {
      console.warn(`[SECURITY BLOCKED] Percobaan akses folder Drive Production (${folderId}) dari lingkungan ${envInfo.environmentName}.`);
      return res.status(403).json({
        success: false,
        error: `Akses ke Google Drive Production ditolak dari lingkungan ${envInfo.environmentName}. Gunakan folder Staging.`
      });
    }

    const prodWebhookUrls = [
      (process.env.GDRIVE_WEBHOOK_URL_PRODUCTION || '').trim(),
      (process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION || '').trim()
    ].filter(Boolean);

    if (targetWebhookUrl) {
      if (targetWebhookUrl.includes(FORBIDDEN_IMS_DEPLOYMENT_ID) || prodWebhookUrls.includes(targetWebhookUrl)) {
        return res.status(403).json({
          success: false,
          error: `Konfigurasi webhook Google Drive pada lingkungan ${envInfo.environmentName} mengarah ke deployment produksi / IMS yang dilindungi.`
        });
      }
    }

    if (!targetWebhookUrl || !targetBotSecret) {
      return res.status(200).json({
        success: true,
        status: 'SIMULATED',
        isMocked: true,
        fileId: null,
        directUrl: null,
        viewUrl: null,
        fileName: cleanFileName,
        message: `[SIMULASI ISOLASI ${envInfo.environmentName.toUpperCase()}] Berkas disimpan aman di browser/IndexedDB (TIDAK diunggah ke Google Drive eksternal demi perlindungan data produksi).`
      });
    }
  }

  // 5. Eksekusi Pengunggahan Server-to-Server Terautentikasi (UPLOAD_FILE / UPLOAD_MIGRATION_ASSET + SHA-256)
  const binaryBuffer = Buffer.from(cleanBase64, 'base64');
  const payloadSha256 = crypto.createHash('sha256').update(binaryBuffer).digest('hex').toLowerCase();
  if (typeof sha256 === 'string' && sha256.trim() && sha256.trim().toLowerCase() !== payloadSha256) {
    return res.status(400).json({
      success: false,
      error: 'Checksum SHA-256 payload tidak cocok sebelum diteruskan ke Google Apps Script.'
    });
  }

  const safeSubfolder =
    typeof subfolder === 'string'
      ? subfolder.replace(/\.\./g, '').replace(/[?%*:|"<>]/g, '_').replace(/^\/+|\/+$/g, '').slice(0, 120)
      : '';

  const actionPayload = isMigrationAction
    ? {
        folderKey: String(folderKey || '').toLowerCase().trim(),
        subfolder: safeSubfolder,
        fileName: cleanFileName,
        mimeType: normalizedMime,
        base64: cleanBase64,
        sha256: payloadSha256
      }
    : {
        folderKey: normalizedFolderKey,
        ...(targetFolderId ? { folderId: targetFolderId } : {}),
        fileName: cleanFileName,
        mimeType: normalizedMime,
        base64: cleanBase64,
        sha256: payloadSha256,
        documentCode: (documentCode || 'SPECTRA-STORAGE').toString().slice(0, 50),
        title: (title || cleanFileName).toString().slice(0, 100),
        uploadedBy: (uploadedBy || dbUser.fullName || dbUser.username || 'SPECTRA Bot').toString().slice(0, 100)
      };

  const uploadResult = await postSpectraBotAction(
    targetWebhookUrl,
    targetBotSecret,
    actionType,
    actionPayload,
    28000
  );

  if (!uploadResult.ok) {
    return res.status(uploadResult.httpStatus === 401 ? 401 : uploadResult.httpStatus || 502).json({
      success: false,
      category: uploadResult.category,
      error: uploadResult.message,
      remediation: uploadResult.remediation
    });
  }

  const botData = uploadResult.data || {};
  const fileId = typeof botData.fileId === 'string' ? botData.fileId.trim() : '';
  if (!fileId) {
    return res.status(502).json({
      success: false,
      error: 'Bot Google Drive berhasil merespons tetapi tidak mengembalikan fileId yang valid.'
    });
  }

  if (botData.sha256 && String(botData.sha256).trim().toLowerCase() !== payloadSha256) {
    return res.status(502).json({
      success: false,
      error: 'Checksum SHA-256 berkas pada Google Drive tidak cocok dengan data yang diunggah.'
    });
  }

  return res.status(200).json({
    success: true,
    action: actionType,
    skipped: Boolean(botData.skipped),
    fileId,
    sha256: payloadSha256,
    folderKey: isMigrationAction ? String(folderKey || '').toLowerCase().trim() : normalizedFolderKey,
    directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
    viewUrl: botData.viewUrl || `https://drive.google.com/file/d/${fileId}/view`,
    fileName: botData.fileName || cleanFileName,
    message: botData.message || 'Berkas berhasil dialihkan & tersimpan di Google Drive!'
  });
}
