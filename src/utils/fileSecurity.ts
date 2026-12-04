/**
 * Shared File Upload Validation, Filename Sanitization & Safe Blob Download Helpers
 */

export interface FileValidationOptions {
  allowedMimes?: string[];
  allowedExtensions?: string[];
  maxBytes: number;
  label?: string;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  sanitizedName: string;
  detectedMime: string;
}

export function sanitizeFileName(rawName: string, fallback = 'SPECTRA_File'): string {
  const trimmed = String(rawName || '').trim();
  const stripped = trimmed
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^\.+/, '');
  return (stripped || fallback).slice(0, 180);
}

export function detectImageOrPdfMime(dataUriOrName: string, fallbackMime = 'image/jpeg'): string {
  const src = String(dataUriOrName || '').toLowerCase();
  if (src.startsWith('data:application/pdf') || src.endsWith('.pdf')) return 'application/pdf';
  if (src.startsWith('data:image/png') || src.endsWith('.png')) return 'image/png';
  if (src.startsWith('data:image/webp') || src.endsWith('.webp')) return 'image/webp';
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg') || src.endsWith('.jpg') || src.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  return fallbackMime;
}

export function validateUploadFile(
  file: { name: string; size: number; type?: string } | null | undefined,
  options: FileValidationOptions
): FileValidationResult {
  const label = options.label || 'Berkas';
  if (!file) {
    return { valid: false, error: `${label} tidak ditemukan.`, sanitizedName: '', detectedMime: '' };
  }

  const sanitizedName = sanitizeFileName(file.name, 'upload');
  if (!file.size || file.size <= 0) {
    return {
      valid: false,
      error: `${label} kosong (0 byte) atau rusak. Silakan pilih berkas lain yang valid.`,
      sanitizedName,
      detectedMime: file.type || ''
    };
  }

  if (file.size > options.maxBytes) {
    const maxMb = (options.maxBytes / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `Ukuran ${label.toLowerCase()} melebihi batas maksimal ${maxMb} MB.`,
      sanitizedName,
      detectedMime: file.type || ''
    };
  }

  const lowerName = (file.name || '').toLowerCase();
  const extMatch = lowerName.match(/(\.[a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  const mime = (file.type || '').toLowerCase().trim();

  const extOk = !options.allowedExtensions || options.allowedExtensions.includes(ext);
  const mimeOk = !options.allowedMimes || (mime !== '' && options.allowedMimes.includes(mime));

  // Accept if extension is valid and either browser omitted MIME or MIME matches allowlist
  if (!extOk || (mime !== '' && options.allowedMimes && !mimeOk)) {
    const expectedList = (options.allowedExtensions || []).join(', ');
    return {
      valid: false,
      error: `Format ${label.toLowerCase()} tidak didukung (${ext || mime || 'tidak diketahui'}). Format yang diizinkan: ${expectedList}.`,
      sanitizedName,
      detectedMime: mime
    };
  }

  return {
    valid: true,
    sanitizedName,
    detectedMime: mime || detectImageOrPdfMime(lowerName, '')
  };
}

export function triggerSafeBlobDownload(
  content: BlobPart,
  mimeType: string,
  rawFileName: string,
  prependUtf8Bom = false
): void {
  const parts: BlobPart[] = prependUtf8Bom && typeof content === 'string' ? ['\uFEFF' + content] : [content];
  const blob = new Blob(parts, { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeFileName(rawFileName, 'SPECTRA_Export');
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }, 1500);
}
