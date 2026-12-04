import crypto from 'crypto';
import { detectServerEnvironment } from '../_handlers/financial/spreadsheet-sync.js';

export const FORBIDDEN_IMS_DEPLOYMENT_ID =
  'AKfycbweEADkAMfpyBXO4j1dBqPTACdrjkR5Pke90h9YxNRGchvA25xP_6JKXHl8e5LPd6bT';

export interface SpectraBotConfig {
  environmentName: string;
  isProduction: boolean;
  webhookUrl: string;
  botSecret: string;
}

export interface AppsScriptCallResult {
  ok: boolean;
  httpStatus: number;
  category:
    | 'OK'
    | 'MISSING_CONFIG'
    | 'IMS_PROTECTED'
    | 'INVALID_URL_FORMAT'
    | 'DEV_URL_FORBIDDEN'
    | 'WEB_APP_ACCESS_FORBIDDEN'
    | 'WORKSPACE_OR_DOMAIN_BLOCKED'
    | 'SECRET_MISSING_ON_BOT'
    | 'SECRET_MISMATCH'
    | 'DRIVE_OAUTH_REQUIRED'
    | 'CHECKSUM_MISMATCH'
    | 'BOT_EXECUTION_ERROR'
    | 'NETWORK_OR_TIMEOUT';
  message: string;
  remediation?: string;
  data?: any;
  diagnosticMeta?: {
    urlType: 'exec' | 'dev' | 'other';
    contentType: string;
    finalHost: string;
    driveAuthorized?: boolean;
    backupFolderReady?: boolean;
  };
}

export function resolveSpectraBotConfig(req: any, supabaseUrl?: string): SpectraBotConfig {
  const envCtx = detectServerEnvironment(req, supabaseUrl);
  const webhookUrl = envCtx.isProduction
    ? (process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION || process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL || '').trim()
    : (process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_STAGING || process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL || '').trim();
  const botSecret = envCtx.isProduction
    ? (process.env.SPECTRA_BOT_SECRET_PRODUCTION || process.env.SPECTRA_BOT_SECRET || '').trim()
    : (process.env.SPECTRA_BOT_SECRET_STAGING || process.env.SPECTRA_BOT_SECRET || '').trim();

  return {
    environmentName: envCtx.environmentName,
    isProduction: envCtx.isProduction,
    webhookUrl,
    botSecret
  };
}

export function validateSpectraWebhookUrl(webhookUrl: string, botSecret: string, environmentName: string): AppsScriptCallResult | null {
  const cleanUrl = (webhookUrl || '').trim();
  const cleanSecret = (botSecret || '').trim();

  if (!cleanUrl || !cleanSecret) {
    return {
      ok: false,
      httpStatus: 500,
      category: 'MISSING_CONFIG',
      message: `Konfigurasi Webhook Apps Script (${environmentName.toUpperCase()}) belum lengkap (SPECTRA_SPREADSHEET_WEBHOOK_URL atau SPECTRA_BOT_SECRET kosong).`,
      remediation: 'Pastikan SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION dan SPECTRA_BOT_SECRET_PRODUCTION sudah diisi pada Vercel Environment Variables.'
    };
  }

  if (cleanUrl.includes(FORBIDDEN_IMS_DEPLOYMENT_ID)) {
    return {
      ok: false,
      httpStatus: 500,
      category: 'IMS_PROTECTED',
      message: 'Webhook Apps Script terkonfigurasi mengarah ke proyek IMS Document Control. Operasi dibatalkan demi melindungi IMS.',
      remediation: 'Ganti URL pada SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION ke URL /exec milik Google Apps Script SPECTRA Bot.'
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    return {
      ok: false,
      httpStatus: 500,
      category: 'INVALID_URL_FORMAT',
      message: 'Format URL Webhook Apps Script tidak valid.',
      remediation: 'Gunakan URL lengkap berawalan https://script.google.com/macros/s/... dan berakhiran /exec.'
    };
  }

  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('script.google.com')) {
    return {
      ok: false,
      httpStatus: 500,
      category: 'INVALID_URL_FORMAT',
      message: `Host Webhook Apps Script bukan script.google.com HTTPS (terdeteksi: ${parsed.hostname}).`,
      remediation: 'Gunakan URL Web App resmi https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec.'
    };
  }

  if (parsed.pathname.endsWith('/dev')) {
    return {
      ok: false,
      httpStatus: 403,
      category: 'DEV_URL_FORBIDDEN',
      message: 'URL Webhook menggunakan endpoint "/dev" (Test Deployment) yang selalu memblokir akses server-to-server dengan HTTP 403.',
      remediation: 'Buka Google Apps Script SPECTRA Bot -> Deploy -> Manage deployments -> salin URL Web App resmi yang berakhiran "/exec" ke Vercel.',
      diagnosticMeta: { urlType: 'dev', contentType: '', finalHost: parsed.hostname }
    };
  }

  if (!parsed.pathname.endsWith('/exec')) {
    return {
      ok: false,
      httpStatus: 500,
      category: 'INVALID_URL_FORMAT',
      message: 'URL Webhook Apps Script wajib berakhiran "/exec".',
      remediation: 'Salin URL Web App resmi berakhiran "/exec" dari Deploy -> Manage deployments di Google Apps Script.',
      diagnosticMeta: { urlType: 'other', contentType: '', finalHost: parsed.hostname }
    };
  }

  return null;
}

function safeHostFromUrl(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return 'unknown';
  }
}

export function classifyNonJsonAppsScriptResponse(
  httpStatus: number,
  contentType: string,
  finalUrl: string,
  rawBody: string
): AppsScriptCallResult {
  const finalHost = safeHostFromUrl(finalUrl || '');
  const lowerBody = (rawBody || '').toLowerCase();
  const isGoogleLoginRedirect =
    finalHost.includes('accounts.google.com') ||
    lowerBody.includes('accounts.google.com/servicelogin') ||
    lowerBody.includes('sign in - google accounts');
  const isWorkspaceHint =
    lowerBody.includes('workspace') ||
    lowerBody.includes('organization') ||
    lowerBody.includes('administrator') ||
    lowerBody.includes('domain');

  if (isGoogleLoginRedirect) {
    return {
      ok: false,
      httpStatus: httpStatus || 403,
      category: 'WEB_APP_ACCESS_FORBIDDEN',
      message: `Google Apps Script mengalihkan permintaan server ke halaman login Google (HTTP ${httpStatus}). Akses Web App belum disetel ke "Anyone" (Siapa saja).`,
      remediation:
        'Buka Apps Script SPECTRA Bot -> Deploy -> Manage deployments -> Edit (ikon pensil) -> setel Execute as: "Me" dan Who has access: "Anyone" (bukan "Only myself" / "Anyone with Google account"), lalu Deploy.',
      diagnosticMeta: { urlType: 'exec', contentType, finalHost }
    };
  }

  if (httpStatus === 403 || httpStatus === 401) {
    return {
      ok: false,
      httpStatus,
      category: isWorkspaceHint ? 'WORKSPACE_OR_DOMAIN_BLOCKED' : 'WEB_APP_ACCESS_FORBIDDEN',
      message: isWorkspaceHint
        ? `Google Apps Script menolak akses server-to-server (HTTP ${httpStatus}) karena pembatasan akses Web App / kebijakan Google Workspace.`
        : `Google Apps Script menolak akses server-to-server (HTTP ${httpStatus}). Deployment Web App belum mengizinkan akses eksternal "Anyone" atau deployment lama sudah tidak aktif.`,
      remediation:
        '1) Pastikan SPECTRA Bot di-deploy sebagai Web App dengan Execute as: "Me" & Who has access: "Anyone". 2) Pastikan Vercel SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION memakai URL /exec dari deployment aktif terbaru (bukan /dev atau deployment terhapus). 3) Jika memakai akun Google Workspace yang melarang "Anyone", deploy Web App dari akun Google pemilik folder Drive/Sheet atau buka izin external Web App di Admin Console.',
      diagnosticMeta: { urlType: 'exec', contentType, finalHost }
    };
  }

  return {
    ok: false,
    httpStatus: httpStatus || 502,
    category: 'BOT_EXECUTION_ERROR',
    message: `Google Apps Script mengembalikan respons non-JSON (HTTP ${httpStatus}, Content-Type: ${contentType || 'unknown'}).`,
    remediation: 'Periksa versi deployment Google Apps Script SPECTRA Bot dan pastikan doGet/doPost mengembalikan ContentService JSON.',
    diagnosticMeta: { urlType: 'exec', contentType, finalHost }
  };
}

export function classifyJsonBotError(httpStatus: number, parsed: any, finalUrl: string): AppsScriptCallResult {
  const code = String(parsed?.code || '').toUpperCase();
  const msg = String(parsed?.message || parsed?.error || `HTTP ${httpStatus}`);
  const finalHost = safeHostFromUrl(finalUrl || '');

  if (code === 'SERVER_MISCONFIGURED') {
    return {
      ok: false,
      httpStatus: 500,
      category: 'SECRET_MISSING_ON_BOT',
      message: msg,
      remediation: 'Buka Google Apps Script SPECTRA Bot -> Project Settings -> Script Properties -> tambahkan properti SPECTRA_BOT_SECRET yang sama persis dengan SPECTRA_BOT_SECRET_PRODUCTION di Vercel.',
      data: parsed,
      diagnosticMeta: { urlType: 'exec', contentType: 'application/json', finalHost }
    };
  }

  if (code === 'UNAUTHORIZED') {
    return {
      ok: false,
      httpStatus: 401,
      category: 'SECRET_MISMATCH',
      message: msg,
      remediation: 'Samakan nilai SPECTRA_BOT_SECRET di Apps Script Project Settings -> Script Properties dengan SPECTRA_BOT_SECRET_PRODUCTION di Vercel.',
      data: parsed,
      diagnosticMeta: { urlType: 'exec', contentType: 'application/json', finalHost }
    };
  }

  if (msg.includes('DriveApp.getFolderById') || msg.includes('https://www.googleapis.com/auth/drive') || parsed?.driveAuthorized === false) {
    return {
      ok: false,
      httpStatus: 403,
      category: 'DRIVE_OAUTH_REQUIRED',
      message: msg,
      remediation: 'Buka Google Apps Script SPECTRA Bot -> jalankan fungsi tampilkanInfoFolderBackup() dari editor untuk menyetujui izin OAuth Google Drive -> kemudian klik Deploy -> Manage deployments -> Edit -> Version: New version -> Deploy.',
      data: parsed,
      diagnosticMeta: { urlType: 'exec', contentType: 'application/json', finalHost, driveAuthorized: false }
    };
  }

  return {
    ok: false,
    httpStatus: httpStatus || 500,
    category: 'BOT_EXECUTION_ERROR',
    message: msg,
    remediation: 'Periksa log eksekusi Google Apps Script (Executions) pada proyek SPECTRA Bot.',
    data: parsed,
    diagnosticMeta: { urlType: 'exec', contentType: 'application/json', finalHost }
  };
}

async function readResponseSafely(res: any): Promise<{ parsed: any; rawText: string; contentType: string; finalUrl: string }> {
  const contentType = String(res?.headers?.get?.('content-type') || '');
  const finalUrl = String(res?.url || '');
  if (typeof res?.text === 'function') {
    const rawText = await res.text();
    try {
      return { parsed: JSON.parse(rawText), rawText, contentType, finalUrl };
    } catch {
      return { parsed: null, rawText, contentType, finalUrl };
    }
  }
  const parsed = typeof res?.json === 'function' ? await res.json().catch(() => null) : null;
  return { parsed, rawText: '', contentType, finalUrl };
}

export async function probeSpectraBotGet(webhookUrl: string, timeoutMs = 6000): Promise<AppsScriptCallResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(webhookUrl.trim(), {
      method: 'GET',
      signal: ctrl.signal,
      redirect: 'follow'
    });
    clearTimeout(timer);

    const { parsed, rawText, contentType, finalUrl } = await readResponseSafely(res);
    if (!res.ok || !parsed) {
      if (!parsed) {
        return classifyNonJsonAppsScriptResponse(res.status, contentType, finalUrl || webhookUrl, rawText);
      }
      return classifyJsonBotError(res.status, parsed, finalUrl || webhookUrl);
    }

    const isCompatible =
      parsed.status === 'online' ||
      parsed.system === 'SPECTRA_FINANCIAL_SYSTEM' ||
      Boolean(parsed.bot && String(parsed.bot).includes('SPECTRA'));

    if (!isCompatible) {
      return {
        ok: false,
        httpStatus: 502,
        category: 'BOT_EXECUTION_ERROR',
        message: 'Endpoint merespons JSON tetapi bukan Google Apps Script SPECTRA Bot.',
        remediation: 'Pastikan URL mengarah ke deployment SPECTRA Bot, bukan skrip lain.',
        data: parsed
      };
    }

    if (parsed.driveAuthorized === false) {
      return {
        ok: false,
        httpStatus: 403,
        category: 'DRIVE_OAUTH_REQUIRED',
        message: `Otorisasi Google Drive belum diberikan pada SPECTRA Bot (${parsed.driveAuthError || 'DriveApp.getFolderById ditolak'}).`,
        remediation:
          'Buka Google Apps Script SPECTRA Bot -> jalankan menu/fungsi tampilkanInfoFolderBackup() agar Google meminta & menyetujui izin Drive -> lalu klik Deploy -> Manage deployments -> Edit -> New version -> Deploy.',
        data: parsed,
        diagnosticMeta: {
          urlType: 'exec',
          contentType,
          finalHost: safeHostFromUrl(finalUrl || webhookUrl),
          driveAuthorized: false,
          backupFolderReady: Boolean(parsed.backupFolderReady)
        }
      };
    }

    return {
      ok: true,
      httpStatus: res.status,
      category: 'OK',
      message: parsed.message || 'SPECTRA Bot online dan terotorisasi.',
      data: parsed,
      diagnosticMeta: {
        urlType: 'exec',
        contentType,
        finalHost: safeHostFromUrl(finalUrl || webhookUrl),
        driveAuthorized: parsed.driveAuthorized !== false,
        backupFolderReady: Boolean(parsed.backupFolderReady)
      }
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      ok: false,
      httpStatus: 504,
      category: 'NETWORK_OR_TIMEOUT',
      message: `Gagal menghubungi Google Apps Script SPECTRA Bot: ${err?.message || 'Timeout'}.`,
      remediation: 'Periksa koneksi jaringan dan pastikan Web App Google Apps Script aktif.'
    };
  }
}

export async function postSpectraBotAction(
  webhookUrl: string,
  botSecret: string,
  action: string,
  extraPayload: Record<string, any> = {},
  timeoutMs = 20000
): Promise<AppsScriptCallResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const nonce = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  const timestamp = new Date().toISOString();

  try {
    const res = await fetch(webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action,
        secret: botSecret,
        nonce,
        timestamp,
        ...extraPayload
      }),
      signal: ctrl.signal,
      redirect: 'follow'
    });
    clearTimeout(timer);

    const { parsed, rawText, contentType, finalUrl } = await readResponseSafely(res);
    if (!parsed) {
      return classifyNonJsonAppsScriptResponse(res.status, contentType, finalUrl || webhookUrl, rawText);
    }

    if (parsed.status !== 'success' && !parsed.success) {
      return classifyJsonBotError(res.status, parsed, finalUrl || webhookUrl);
    }

    return {
      ok: true,
      httpStatus: res.status,
      category: 'OK',
      message: parsed.message || `Aksi ${action} berhasil.`,
      data: parsed,
      diagnosticMeta: {
        urlType: 'exec',
        contentType,
        finalHost: safeHostFromUrl(finalUrl || webhookUrl)
      }
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      ok: false,
      httpStatus: 504,
      category: 'NETWORK_OR_TIMEOUT',
      message: `Koneksi ke Google Apps Script gagal pada aksi ${action}: ${err?.message || 'Timeout'}.`,
      remediation: 'Coba ulangi setelah koneksi stabil atau periksa status eksekusi Apps Script.'
    };
  }
}

export async function saveAndVerifyDriveBackup(options: {
  webhookUrl: string;
  botSecret: string;
  fileName: string;
  serializedSnapshot: string;
  checksum: string;
  transactionsCount: number;
  createdBy: string;
}): Promise<{ ok: boolean; driveBackupId?: string; fileId?: string; failure?: AppsScriptCallResult }> {
  const { webhookUrl, botSecret, fileName, serializedSnapshot, checksum, transactionsCount, createdBy } = options;

  // 1. SAVE_BACKUP_JSON
  const saveCall = await postSpectraBotAction(
    webhookUrl,
    botSecret,
    'SAVE_BACKUP_JSON',
    {
      fileName,
      content: serializedSnapshot,
      sha256: checksum,
      transactionsCount,
      createdBy
    },
    20000
  );

  if (!saveCall.ok) {
    return { ok: false, failure: saveCall };
  }

  const saveData = saveCall.data || {};
  if (!saveData.fileId || !saveData.isVerifiedReadable) {
    return {
      ok: false,
      failure: {
        ok: false,
        httpStatus: 500,
        category: 'BOT_EXECUTION_ERROR',
        message: 'Google Drive bot tidak mengonfirmasi fileId dan verifikasi pembacaan ulang (isVerifiedReadable).',
        remediation: 'Pastikan Google Apps Script menggunakan kode google_apps_script_bot.js versi terbaru.'
      }
    };
  }

  if (saveData.sha256 && String(saveData.sha256).toLowerCase() !== checksum.toLowerCase()) {
    return {
      ok: false,
      failure: {
        ok: false,
        httpStatus: 500,
        category: 'CHECKSUM_MISMATCH',
        message: 'Checksum SHA-256 snapshot pada respons SAVE_BACKUP_JSON tidak cocok.',
        remediation: 'Ulangi pembuatan backup dan pastikan tidak ada pemotongan payload saat unggah.'
      }
    };
  }

  // 2. READ_BACKUP_JSON Round-Trip Verification
  const readCall = await postSpectraBotAction(
    webhookUrl,
    botSecret,
    'READ_BACKUP_JSON',
    { fileId: String(saveData.fileId).trim() },
    15000
  );

  if (!readCall.ok) {
    return { ok: false, failure: readCall };
  }

  const readData = readCall.data || {};
  const readContent = typeof readData.content === 'string' ? readData.content : '';
  if (!readContent) {
    return {
      ok: false,
      failure: {
        ok: false,
        httpStatus: 500,
        category: 'BOT_EXECUTION_ERROR',
        message: 'READ_BACKUP_JSON berhasil tetapi konten file cadangan kosong.',
        remediation: 'Periksa izin folder SPECTRA_SYSTEM_BACKUPS dan versi SPECTRA Bot.'
      }
    };
  }

  const verifiedReadHash = crypto.createHash('sha256').update(readContent, 'utf8').digest('hex').toLowerCase();
  if (verifiedReadHash !== checksum.toLowerCase()) {
    return {
      ok: false,
      failure: {
        ok: false,
        httpStatus: 500,
        category: 'CHECKSUM_MISMATCH',
        message: 'Integritas backup gagal: SHA-256 hasil READ_BACKUP_JSON tidak cocok dengan snapshot pra-reset.',
        remediation: 'Operasi reset dibatalkan demi keselamatan data. Coba kembali pembuatan snapshot backup.'
      }
    };
  }

  return {
    ok: true,
    fileId: String(saveData.fileId).trim(),
    driveBackupId: `drive:${String(saveData.fileId).trim()}:sha256:${checksum}`
  };
}
