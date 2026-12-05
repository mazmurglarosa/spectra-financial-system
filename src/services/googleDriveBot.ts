/**
 * SPECTRA Google Drive Storage Bot
 * 
 * Bertugas mengalihkan dan menyimpan berkas berukuran besar (foto background login,
 * background booting, logo beresolusi tinggi, dokumen bukti) ke Google Drive secara aman
 * melalui Backend Gateway Proxy (/api/financial/drive-upload):
 * 
 * Keamanan Enterprise:
 * 1. ZERO HARDCODED SECRET / CREDENTIALS di sisi browser client.
 * 2. Seluruh request diproxy melalui endpoint Vercel Serverless terautentikasi (/api/financial/drive-upload).
 * 3. Menjamin database Supabase selalu ultra-ringan (hanya beberapa kilobyte metadata link).
 * 4. Isolasi ketat: Preview & Staging diblokir dari folder / webhook Google Drive Production.
 */

import { isExternalSyncDisabledOnPreview, getExternalSyncStatus } from './externalSyncGuard';
import { isDemoModeActive } from './demoModeService';

// FOLDER 1: WEB ASSETS & SYSTEM SETTINGS ONLY (data_web - NEW GMAIL ACCOUNT)
export const SPECTRA_WEB_DRIVE_FOLDER_ID = '15m86GD9JeL3TY1j9UMTQIufSzg3GdepH';
export const SPECTRA_WEB_DRIVE_FOLDER_URL = 'https://drive.google.com/drive/folders/15m86GD9JeL3TY1j9UMTQIufSzg3GdepH?usp=sharing';

// FOLDER 2: DATA HASIL TRANSAKSI RESMI (AUTO RECORD TRANSACTIONS - NEW GMAIL ACCOUNT)
export const SPECTRA_TRANSACTIONS_DRIVE_FOLDER_ID = '1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P';
export const SPECTRA_TRANSACTIONS_DRIVE_FOLDER_URL = 'https://drive.google.com/drive/folders/1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P?usp=sharing';

// Default alias untuk aset web (backward compatibility)
export const SPECTRA_DRIVE_FOLDER_ID = SPECTRA_WEB_DRIVE_FOLDER_ID;
export const SPECTRA_DRIVE_FOLDER_URL = SPECTRA_WEB_DRIVE_FOLDER_URL;

export interface DriveUploadResponse {
  success: boolean;
  status?: 'UPLOADED' | 'SIMULATED';
  fileId?: string;
  directUrl?: string;
  viewUrl?: string;
  fileName?: string;
  error?: string;
  message?: string;
  isMocked?: boolean;
}

function getCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|;\s*)spectra_csrf=([^;]+)/);
  if (match) return decodeURIComponent(match[1]);
  return sessionStorage.getItem('spectra_csrf') || localStorage.getItem('spectra_csrf') || '';
}

/**
 * Cek apakah string merupakan data Base64 panjang (data:image/...)
 */
export function isBase64DataUri(str?: string): boolean {
  if (!str) return false;
  return str.startsWith('data:') && str.length > 500;
}

/**
 * Format link direct image Google Drive berkecepatan tinggi
 */
export function formatDriveDirectUrl(fileId: string): string {
  return `https://lh3.googleusercontent.com/d/${fileId}`;
}

/**
 * Unggah berkas berat (Base64 atau Blob) ke Google Drive secara aman via Backend Gateway Proxy
 */
export async function uploadHeavyFileToDrive(
  base64OrDataUri: string,
  fileName: string,
  mimeType = 'image/jpeg',
  options?: {
    documentCode?: string;
    title?: string;
    uploadedBy?: string;
    folderId?: string;
    folderKey?: 'transactions' | 'web_data';
  }
): Promise<DriveUploadResponse> {
  // 0. ISOLASI MODE DEMO KLIEN
  if (isDemoModeActive()) {
    return {
      success: true,
      status: 'SIMULATED',
      fileId: undefined,
      directUrl: undefined,
      viewUrl: undefined,
      fileName: fileName,
      message: '[Mode Demo Terisolasi] Pengunggahan berkas ke Google Drive disimulasikan secara lokal tanpa menyentuh Drive perusahaan.',
      isMocked: true
    };
  }

  // 1. FAIL-CLOSED ENVIRONMENT GUARD
  // Pada Vercel Preview, Staging DB, atau Localhost, isolasi Google Drive perusahaan asli
  if (isExternalSyncDisabledOnPreview()) {
    const status = getExternalSyncStatus();
    console.info(`[ISOLASI ${status.environmentName.toUpperCase()}] uploadHeavyFileToDrive dialihkan ke mock aman. Alasan: ${status.reason}`);
    return {
      success: true,
      status: 'SIMULATED',
      fileId: undefined,
      directUrl: undefined,
      viewUrl: undefined,
      fileName: fileName,
      message: `[Simulasi Preview - Data Perusahaan Aman] Pengunggahan ke Google Drive dialihkan ke penyimpanan lokal/IndexedDB pada lingkungan ${status.environmentName.toUpperCase()}.`,
      isMocked: true
    };
  }

  try {
    const cleanBase64 = base64OrDataUri.includes(',')
      ? base64OrDataUri.split(',')[1]
      : base64OrDataUri;

    const resolvedFolderKey =
      options?.folderKey ||
      (options?.folderId === SPECTRA_TRANSACTIONS_DRIVE_FOLDER_ID ? 'transactions' : 'web_data');
    const targetFolderId =
      options?.folderId ||
      (resolvedFolderKey === 'transactions' ? SPECTRA_TRANSACTIONS_DRIVE_FOLDER_ID : (SPECTRA_WEB_DRIVE_FOLDER_ID || undefined));

    const payload = {
      folderKey: resolvedFolderKey,
      ...(targetFolderId ? { folderId: targetFolderId } : {}),
      fileName: fileName,
      mimeType: mimeType,
      base64: cleanBase64,
      documentCode: options?.documentCode || 'SPECTRA-STORAGE',
      title: options?.title || fileName,
      uploadedBy: options?.uploadedBy || 'SPECTRA Auto-Bot'
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const csrf = getCsrfToken();
    const response = await fetch('/api/financial/drive-upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': csrf
      },
      credentials: 'include',
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const result = await response.json().catch(() => null);

    if (response.ok && result && (result.success || result.status === 'success' || result.status === 'SIMULATED')) {
      const isSimulated = result.status === 'SIMULATED' || result.isMocked === true;
      const fileId = isSimulated ? undefined : (result.fileId || undefined);
      return {
        success: true,
        status: isSimulated ? 'SIMULATED' : 'UPLOADED',
        fileId: fileId,
        directUrl: isSimulated ? undefined : (result.directUrl || (fileId ? formatDriveDirectUrl(fileId) : undefined)),
        viewUrl: isSimulated ? undefined : (result.viewUrl || (fileId ? `https://drive.google.com/file/d/${fileId}/view` : undefined)),
        fileName: result.fileName || fileName,
        message: result.message || 'Berkas berhasil diproses.',
        isMocked: isSimulated
      };
    } else {
      return {
        success: false,
        error: result?.error || result?.message || `Gagal mengunggah berkas via server proxy (HTTP ${response.status}).`
      };
    }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return {
        success: false,
        error: 'Permintaan unggah ke Google Drive melampaui batas waktu (timeout 30 detik).'
      };
    }
    return {
      success: false,
      error: `Gagal menghubungi server proxy Google Drive: ${err?.message || err}`
    };
  }
}
