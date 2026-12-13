import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Account, Transaction, Contact, CompanySettings, ActivityLog, User } from '../types/accounting';
import { isBase64DataUri, uploadHeavyFileToDrive } from '../services/googleDriveBot';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

const STORAGE_KEYS = {
  URL: 'spectra_supabase_url',
  KEY: 'spectra_supabase_anon_key'
};

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_URL) ||
    ((globalThis as any).process?.env?.VITE_SUPABASE_URL) ||
    ''
  ).trim();
  const envKey = (
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_ANON_KEY) ||
    ((globalThis as any).process?.env?.VITE_SUPABASE_ANON_KEY) ||
    ''
  ).trim();

  // Deteksi apakah sedang berjalan di lingkungan Vercel atau Production
  const isVercelOrHosted = typeof window !== 'undefined' && (
    window.location.hostname.includes('.vercel.app') ||
    window.location.hostname.includes('spectra') ||
    Boolean(import.meta.env.PROD)
  );

  let url = envUrl;
  let anonKey = envKey;

  // localStorage HANYA boleh digunakan di lingkungan lokal pengembangan jika env vars tidak didefinisikan
  if (!isVercelOrHosted && typeof window !== 'undefined') {
    const storedUrl = (localStorage.getItem(STORAGE_KEYS.URL) || '').trim();
    const storedKey = (localStorage.getItem(STORAGE_KEYS.KEY) || '').trim();
    if (!url && storedUrl) url = storedUrl;
    if (!anonKey && storedKey) anonKey = storedKey;
  }

  // Fail-Closed: DILARANG ada fallback hardcoded ke Production drsqwxkkcfqvooqzoyvm!
  // Jika environment variable tidak valid, kembalikan isConfigured: false
  const isConfigured = Boolean(url && anonKey);

  return {
    url,
    anonKey,
    isConfigured
  };
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window !== 'undefined') {
    if (url) localStorage.setItem(STORAGE_KEYS.URL, url.trim());
    else localStorage.removeItem(STORAGE_KEYS.URL);

    if (anonKey) localStorage.setItem(STORAGE_KEYS.KEY, anonKey.trim());
    else localStorage.removeItem(STORAGE_KEYS.KEY);
  }
}

let cachedClient: SupabaseClient | null = null;
let lastUsedUrl = '';
let lastUsedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) return null;

  if (cachedClient && lastUsedUrl === url && lastUsedKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: false
      }
    });
    lastUsedUrl = url;
    lastUsedKey = anonKey;
    return cachedClient;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
}

// Helper untuk membaca Double-Submit CSRF Token
function getCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|;\s*)spectra_csrf=([^;]+)/);
  if (match) return decodeURIComponent(match[1]);
  return sessionStorage.getItem('spectra_csrf') || localStorage.getItem('spectra_csrf') || '';
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  tableCount?: number;
  latencyMs?: number;
  dbHost?: string;
  status?: number;
  isRateLimited?: boolean;
  isRpcFailure?: boolean;
  retryAfter?: number;
}

// Client-side rate limit cooldown tracker
let rateLimitCooldownUntil = 0;

// Client Gateway untuk memanggil Backend API Vercel Serverless terautentikasi
export async function callFinancialGateway(endpoint: string, options: RequestInit = {}): Promise<any> {
  if (typeof window === 'undefined') return null;

  // Jika sedang masa cooldown rate-limit, tolak request segera sebelum network trip (mencegah retry storm)
  const now = Date.now();
  if (now < rateLimitCooldownUntil) {
    const remainingSec = Math.ceil((rateLimitCooldownUntil - now) / 1000);
    const err: any = new Error(`Permintaan ditahan oleh sistem: Akses sedang dibatasi (Rate Limited). Silakan tunggu ${remainingSec} detik.`);
    err.status = 429;
    err.errorCode = 'RATE_LIMITED';
    err.retryAfter = remainingSec;
    throw err;
  }

  const csrf = getCsrfToken();
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...(options.headers as any || {})
  };
  const method = (options.method || 'GET').toUpperCase();
  if (csrf && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    headers['x-csrf-token'] = csrf;
  }
  try {
    const resetEpoch = localStorage.getItem('spectra_reset_epoch_v1');
    if (resetEpoch && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      headers['x-spectra-reset-epoch'] = resetEpoch;
    }
  } catch {}

  const res = await fetch(endpoint, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    const retryAfterHeader = res.headers.get('Retry-After');
    const retryAfter = retryAfterHeader ? parseInt(retryAfterHeader, 10) : (errJson?.retryAfter || 30);
    if (res.status === 429) {
      rateLimitCooldownUntil = Date.now() + (retryAfter * 1000);
    }
    const err = new Error(errJson?.error || `HTTP ${res.status}: Gagal memproses permintaan.`);
    (err as any).status = res.status;
    (err as any).errorCode = errJson?.errorCode;
    (err as any).diagnosticCategory = errJson?.diagnosticCategory;
    (err as any).remediation = errJson?.remediation;
    (err as any).retryAfter = retryAfter;
    throw err;
  }

  return await res.json();
}

export async function testSupabaseConnection(): Promise<ConnectionTestResult> {
  // 0. Hormati Cooldown Rate Limiter jika sedang dibatasi (mencegah request berulang terus-menerus)
  const now = Date.now();
  if (now < rateLimitCooldownUntil) {
    const remainingSec = Math.ceil((rateLimitCooldownUntil - now) / 1000);
    return {
      success: false,
      isRateLimited: true,
      status: 429,
      retryAfter: remainingSec,
      message: `Akses backend sedang dibatasi sementara (Rate Limited). Silakan tunggu ${remainingSec} detik.`
    };
  }

  // 1. Prioritas Utama: Uji melalui Backend API Gateway (/api/financial/status)
  if (typeof window !== 'undefined') {
    try {
      const res = await callFinancialGateway('/api/financial/status');
      if (res && res.success) {
        // Reset cooldown jika berhasil
        rateLimitCooldownUntil = 0;
        return {
          success: true,
          message: res.message || 'Koneksi Backend API Gateway ke Supabase aktif & stabil.',
          tableCount: res.tableCounts?.accounts,
          latencyMs: res.latencyMs,
          dbHost: res.dbHost
        };
      }
      throw new Error(res?.error || 'Uji status backend gateway gagal.');
    } catch (e: any) {
      if (e?.status === 429 || e?.errorCode === 'RATE_LIMITED') {
        const retryAfter = Number(e.retryAfter) || 30;
        rateLimitCooldownUntil = Date.now() + (retryAfter * 1000);
        return {
          success: false,
          isRateLimited: true,
          status: 429,
          retryAfter,
          message: `Terlalu banyak permintaan akses keuangan. Silakan tunggu ${retryAfter} detik.`
        };
      }

      if (e?.status === 503 || e?.errorCode === 'RATE_LIMITER_UNAVAILABLE') {
        return {
          success: false,
          isRpcFailure: true,
          status: 503,
          message: e?.message || 'Layanan verifikasi backend sedang mengalami gangguan sementara.'
        };
      }

      if (isRemoteEnvironment()) {
        return {
          success: false,
          status: e?.status || 500,
          message: `Koneksi Backend Gateway gagal: ${e.message}`
        };
      }
      console.warn('[SupabaseClient] Uji via backend gateway gagal, mencoba fallback direct client:', e?.message);
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      message: 'Konfigurasi Supabase URL atau Anon Key belum diisi.'
    };
  }

  const startTime = performance.now();
  try {
    const { data, error } = await client.from('accounts').select('id').limit(1);
    const latencyMs = Math.round(performance.now() - startTime);
    if (error) {
      if (error.code === '42P01') {
        return {
          success: true,
          message: 'Koneksi ke instance Supabase berhasil! Catatan: Tabel belum dibuat, silakan jalankan schema.sql di SQL Editor Supabase.',
          latencyMs
        };
      }
      return {
        success: false,
        message: `Gagal query ke Supabase: ${error.message} (${error.code || 'ERR'})`,
        latencyMs
      };
    }

    return {
      success: true,
      message: 'Koneksi ke Supabase Database Online berhasil terhubung dan tersinkronisasi!',
      tableCount: data ? data.length : 0,
      latencyMs
    };
  } catch (e: any) {
    const latencyMs = Math.round(performance.now() - startTime);
    return {
      success: false,
      message: `Gagal terhubung ke host Supabase: ${e?.message || 'Network Error'}`,
      latencyMs
    };
  }
}

/**
 * Database Size Guard: Mencegah berkas Base64 berat masuk ke tabel Supabase.
 * Berkas berat otomatis dialihkan ke Google Drive dan hanya URL CDN ringan yang disimpan.
 */
async function sanitizeSettingsForSupabase(s: CompanySettings): Promise<CompanySettings> {
  const sanitized = { ...s };

  if (isBase64DataUri(sanitized.loginBgImage)) {
    try {
      const res = await uploadHeavyFileToDrive(sanitized.loginBgImage!, `login_bg_${Date.now()}.jpg`, 'image/jpeg', { folderKey: 'web_data' });
      if (res.success && res.directUrl) {
        sanitized.loginBgImage = res.directUrl;
      }
    } catch {
      sanitized.loginBgImage = '';
    }
  }

  if (isBase64DataUri(sanitized.bootingBgImage)) {
    try {
      const res = await uploadHeavyFileToDrive(sanitized.bootingBgImage!, `booting_bg_${Date.now()}.jpg`, 'image/jpeg', { folderKey: 'web_data' });
      if (res.success && res.directUrl) {
        sanitized.bootingBgImage = res.directUrl;
      }
    } catch {
      sanitized.bootingBgImage = '';
    }
  }

  if (isBase64DataUri(sanitized.dashboardHeaderBgImage)) {
    try {
      const res = await uploadHeavyFileToDrive(sanitized.dashboardHeaderBgImage!, `header_bg_${Date.now()}.jpg`, 'image/jpeg', { folderKey: 'web_data' });
      if (res.success && res.directUrl) {
        sanitized.dashboardHeaderBgImage = res.directUrl;
      }
    } catch {
      sanitized.dashboardHeaderBgImage = '';
    }
  }

  if (isBase64DataUri(sanitized.loginLogoUrl)) {
    try {
      const res = await uploadHeavyFileToDrive(sanitized.loginLogoUrl!, `logo_${Date.now()}.png`, 'image/png', { folderKey: 'web_data' });
      if (res.success && res.directUrl) {
        sanitized.loginLogoUrl = res.directUrl;
      }
    } catch {
      sanitized.loginLogoUrl = '';
    }
  }

  return sanitized;
}

function isRemoteEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host !== 'localhost' && host !== '127.0.0.1';
}

// Synchronisation helpers
export async function syncPushAllToSupabase(payload: {
  accounts: Account[];
  transactions: Transaction[];
  contacts?: Contact[];
  settings?: CompanySettings;
}): Promise<{ success: boolean; message: string }> {
  // 1. Pada deployment remote / Vercel: Wajib 100% melalui Backend API Gateway
  if (typeof window !== 'undefined') {
    try {
      const res = await callFinancialGateway('/api/financial/sync-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res && res.success) {
        return {
          success: true,
          message: res.message || 'Seluruh data berhasil diunggah dan disinkronkan ke Supabase Cloud!'
        };
      }
      throw new Error(res?.error || 'Sinkronisasi backend gagal diproses.');
    } catch (err: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal sinkronisasi data melalui gateway:', err?.message);
        return {
          success: false,
          message: `Gagal sinkronisasi cloud: ${err.message}. Akses langsung klien dicegah demi keamanan data.`
        };
      }
      console.warn('[SupabaseClient] Gateway gagal di mode lokal, mencoba direct client:', err?.message);
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    return { success: false, message: 'Supabase belum dikonfigurasi.' };
  }

  try {
    // 1. Upsert Accounts
    if (payload.accounts && payload.accounts.length > 0) {
      const rows = payload.accounts.map(a => ({
        id: a.id,
        code: a.code,
        name: a.name,
        category: a.category,
        category_name: a.categoryName,
        pos: a.pos,
        sn: a.sn,
        debet_awal: a.debetAwal || 0,
        kredit_awal: a.kreditAwal || 0,
        description: a.description || '',
        is_header: Boolean(a.isHeader),
        updated_at: new Date().toISOString()
      }));
      const { error } = await client.from('accounts').upsert(rows, { onConflict: 'id' });
      if (error) throw new Error(`Accounts error: ${error.message}`);
    }

    // 2. Sync Transactions
    if (Array.isArray(payload.transactions)) {
      if (payload.transactions.length === 0) {
        // STRICT: Array transaksi kosong TIDAK BOLEH memicu penghapusan massal di Supabase!
        // Penghapusan massal hanya boleh dilakukan melalui tindakan administratif eksplisit.
        console.info('[SupabaseSync] Array transaksi kosong. Sinkronisasi transaksi dilewati demi melindungi data cloud.');
      } else {
        const txRows = payload.transactions.map(t => ({
          id: t.id,
          date: t.date,
          ref_number: t.refNumber,
          type: t.type || 'general',
          description: t.description,
          lines: t.lines,
          total_debit: t.totalDebit,
          total_credit: t.totalCredit,
          partner: t.partner || '-',
          created_at: t.createdAt,
          updated_at: t.updatedAt
        }));
        const { error } = await client.from('transactions').upsert(txRows, { onConflict: 'id' });
        if (error) throw new Error(`Transactions error: ${error.message}`);
      }
    }

    // 3. Upsert Contacts
    if (payload.contacts && payload.contacts.length > 0) {
      const contactRows = payload.contacts.map(c => ({
        id: c.id,
        code: c.code,
        name: c.name,
        type: c.type,
        phone: c.phone || '',
        balance: c.balance || 0
      }));
      const { error } = await client.from('contacts').upsert(contactRows, { onConflict: 'id' });
      if (error) throw new Error(`Contacts error: ${error.message}`);
    }

    // 4. Upsert Company Settings (Protected by Google Drive Size Guard)
    if (payload.settings) {
      const s = await sanitizeSettingsForSupabase(payload.settings);
      const { error } = await client.from('company_settings').upsert({
        id: 'primary',
        company_name: s.companyName,
        business_type: s.businessType,
        fiscal_period: s.fiscalPeriod,
        fiscal_year: s.fiscalYear,
        currency: s.currency || 'IDR',
        tax_rate_percent: s.taxRatePercent || 11,
        address: s.address || '',
        phone: s.phone || '',
        email: s.email || '',
        director_name: s.directorName,
        director_title: s.directorTitle || 'Direktur Utama',
        accountant_name: s.accountantName,
        accountant_title: s.accountantTitle || 'Direktur Keuangan',
        preparer_name: s.preparerName || '',
        approver_name: s.approverName || '',
        approver_title: s.approverTitle || '',
        login_bg_image: s.loginBgImage || '',
        login_quote: s.loginQuote || '',
        login_subtitle: s.loginSubtitle || '',
        login_overlay_darkness: s.loginOverlayDarkness || 'dark',
        booting_bg_image: s.bootingBgImage || '',
        booting_overlay_darkness: s.bootingOverlayDarkness || 'dark',
        booting_bg_pos_x: s.bootingBgPosX ?? 50,
        booting_bg_pos_y: s.bootingBgPosY ?? 50,
        booting_bg_zoom: s.bootingBgZoom ?? 100,
        login_logo_url: s.loginLogoUrl || '',
        login_logo_height: s.loginLogoHeight || 48,
        login_bg_pos_x: s.loginBgPosX ?? 50,
        login_bg_pos_y: s.loginBgPosY ?? 50,
        login_bg_zoom: s.loginBgZoom ?? 100,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (error) throw new Error(`Settings error: ${error.message}`);
    }

    return {
      success: true,
      message: 'Seluruh data berhasil diunggah dan disinkronkan ke Supabase Cloud!'
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Gagal sinkronisasi ke Supabase: ${err.message}`
    };
  }
}

export async function syncPullAllFromSupabase(): Promise<{
  success: boolean;
  message: string;
  data?: {
    accounts?: Account[];
    transactions?: Transaction[];
    contacts?: Contact[];
    settings?: CompanySettings;
    lastResetAt?: number;
  };
}> {
  // 1. Prioritas Utama: Tarik melalui Backend API Gateway (/api/financial/sync-pull)
  if (typeof window !== 'undefined') {
    try {
      const res = await callFinancialGateway('/api/financial/sync-pull');
      if (res && res.success && res.data) {
        return {
          success: true,
          message: 'Data pembukuan berhasil ditarik dari Backend Serverless Gateway!',
          data: res.data
        };
      }
      throw new Error(res?.error || 'Tarikan data dari gateway gagal.');
    } catch (err: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal menarik data melalui gateway:', err?.message);
        return {
          success: false,
          message: `Gagal menarik data cloud: ${err.message}. Akses langsung klien dicegah demi keamanan data.`
        };
      }
      console.warn('[SupabaseClient] Pull via gateway gagal di mode lokal, mencoba direct client:', err?.message);
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    return { success: false, message: 'Supabase belum dikonfigurasi.' };
  }

  try {
    // 1. Pull Accounts (Always ordered by code ascending: 10000 -> 50000+)
    const { data: rawAccounts, error: accErr } = await client
      .from('accounts')
      .select('id, code, name, category, category_name, pos, sn, debet_awal, kredit_awal, description, is_header')
      .order('code', { ascending: true });
    if (accErr) throw new Error(`Accounts pull error: ${accErr.message}`);

    const accounts: Account[] | undefined = rawAccounts ? rawAccounts.map(r => ({
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      categoryName: r.category_name,
      pos: r.pos,
      sn: r.sn,
      debetAwal: Number(r.debet_awal) || 0,
      kreditAwal: Number(r.kredit_awal) || 0,
      description: r.description,
      isHeader: Boolean(r.is_header)
    })).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })) : undefined;

    // 2. Pull Transactions
    const { data: rawTx, error: txErr } = await client
      .from('transactions')
      .select('id, date, ref_number, type, description, lines, total_debit, total_credit, partner, created_at, updated_at')
      .order('date', { ascending: true });
    if (txErr) throw new Error(`Transactions pull error: ${txErr.message}`);

    const transactions: Transaction[] | undefined = rawTx ? rawTx.map(r => ({
      id: r.id,
      date: r.date,
      refNumber: r.ref_number,
      type: r.type,
      description: r.description,
      lines: r.lines || [],
      totalDebit: Number(r.total_debit) || 0,
      totalCredit: Number(r.total_credit) || 0,
      partner: r.partner,
      createdAt: Number(r.created_at) || Date.now(),
      updatedAt: Number(r.updated_at) || Date.now()
    })) : undefined;

    // 3. Pull Contacts
    const { data: rawContacts } = await client
      .from('contacts')
      .select('id, code, name, type, phone, balance');
    const contacts: Contact[] | undefined = rawContacts ? rawContacts.map(r => ({
      id: r.id,
      code: r.code,
      name: r.name,
      type: r.type,
      phone: r.phone,
      balance: Number(r.balance) || 0
    })) : undefined;

    // 4. Pull Settings
    const { data: rawSettings } = await client
      .from('company_settings')
      .select('id, company_name, business_type, fiscal_period, fiscal_year, currency, tax_rate_percent, address, phone, email, director_name, director_title, accountant_name, accountant_title, preparer_name, preparer_title, approver_name, approver_title, login_bg_image, login_quote, login_subtitle, login_overlay_darkness, login_bg_pos_x, login_bg_pos_y, login_bg_zoom, booting_bg_image, booting_overlay_darkness, booting_bg_pos_x, booting_bg_pos_y, booting_bg_zoom, login_logo_url, login_logo_height')
      .eq('id', 'primary')
      .maybeSingle();
    let settings: CompanySettings | undefined;
    if (rawSettings) {
      settings = {
        companyName: rawSettings.company_name,
        businessType: rawSettings.business_type,
        fiscalPeriod: rawSettings.fiscal_period,
        fiscalYear: rawSettings.fiscal_year,
        currency: rawSettings.currency,
        taxRatePercent: Number(rawSettings.tax_rate_percent),
        address: rawSettings.address,
        phone: rawSettings.phone,
        email: rawSettings.email,
        directorName: rawSettings.director_name,
        directorTitle: rawSettings.director_title,
        accountantName: rawSettings.accountant_name,
        accountantTitle: rawSettings.accountant_title,
        preparerName: rawSettings.preparer_name,
        preparerTitle: rawSettings.preparer_title,
        approverName: rawSettings.approver_name,
        approverTitle: rawSettings.approver_title,
        loginBgImage: rawSettings.login_bg_image,
        loginQuote: rawSettings.login_quote,
        loginSubtitle: rawSettings.login_subtitle,
        loginOverlayDarkness: rawSettings.login_overlay_darkness,
        bootingBgImage: rawSettings.booting_bg_image,
        bootingOverlayDarkness: rawSettings.booting_overlay_darkness,
        bootingBgPosX: rawSettings.booting_bg_pos_x !== undefined && rawSettings.booting_bg_pos_x !== null ? Number(rawSettings.booting_bg_pos_x) : undefined,
        bootingBgPosY: rawSettings.booting_bg_pos_y !== undefined && rawSettings.booting_bg_pos_y !== null ? Number(rawSettings.booting_bg_pos_y) : undefined,
        bootingBgZoom: rawSettings.booting_bg_zoom !== undefined && rawSettings.booting_bg_zoom !== null ? Number(rawSettings.booting_bg_zoom) : undefined,
        loginLogoUrl: rawSettings.login_logo_url,
        loginLogoHeight: rawSettings.login_logo_height ? Number(rawSettings.login_logo_height) : undefined,
        loginBgPosX: rawSettings.login_bg_pos_x !== undefined && rawSettings.login_bg_pos_x !== null ? Number(rawSettings.login_bg_pos_x) : undefined,
        loginBgPosY: rawSettings.login_bg_pos_y !== undefined && rawSettings.login_bg_pos_y !== null ? Number(rawSettings.login_bg_pos_y) : undefined,
        loginBgZoom: rawSettings.login_bg_zoom !== undefined && rawSettings.login_bg_zoom !== null ? Number(rawSettings.login_bg_zoom) : undefined
      };
    }

    return {
      success: true,
      message: 'Berhasil menarik data terbaru dari Supabase Cloud!',
      data: {
        accounts,
        transactions,
        contacts,
        settings
      }
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Gagal menarik data dari Supabase: ${err.message}`
    };
  }
}

export async function pushTransactionToSupabase(
  tx: Transaction,
  isUpdate: boolean = false,
  expectedUpdatedAt?: number
): Promise<{ success: boolean; message?: string }> {
  // 1. Gateway Serverless
  if (typeof window !== 'undefined') {
    try {
      const endpoint = isUpdate ? '/api/financial/transactions?isUpdate=true' : '/api/financial/transactions';
      const payload: any = { ...tx };
      if (isUpdate && (expectedUpdatedAt || tx.updatedAt)) {
        payload.expectedUpdatedAt = expectedUpdatedAt || tx.updatedAt;
      }
      const res = await callFinancialGateway(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return { success: true, message: res?.message };
    } catch (e: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal simpan transaksi:', e?.message);
        throw new Error(`Gagal menyimpan transaksi ke cloud: ${e.message}`);
      }
      console.warn('[SupabaseClient] Push tx via gateway failed in local mode, fallback to client:', e);
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase client tidak tersedia.');
  }
  const { error } = await client.from('transactions').upsert({
    id: tx.id,
    date: tx.date,
    ref_number: tx.refNumber,
    type: tx.type || 'general',
    description: tx.description,
    lines: tx.lines,
    total_debit: tx.totalDebit,
    total_credit: tx.totalCredit,
    partner: tx.partner || '-',
    created_at: tx.createdAt,
    updated_at: tx.updatedAt
  }, { onConflict: 'id' });

  if (error) {
    throw new Error(`Gagal menyimpan transaksi ke Supabase: ${error.message}`);
  }
  return { success: true };
}

export async function deleteTransactionFromSupabase(id: string): Promise<{ success: boolean; message?: string }> {
  // 1. Gateway Serverless
  if (typeof window !== 'undefined') {
    try {
      const res = await callFinancialGateway(`/api/financial/transactions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      return { success: true, message: res?.message };
    } catch (e: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal hapus transaksi:', e?.message);
        throw new Error(`Gagal menghapus transaksi dari cloud: ${e.message}`);
      }
      console.warn('[SupabaseClient] Delete tx via gateway failed in local mode, fallback to client:', e);
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase client tidak tersedia.');
  }
  const { error } = await client.from('transactions').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus transaksi dari Supabase: ${error.message}`);
  }
  return { success: true };
}

export async function probeResetSystemHealth(testAuth = false): Promise<{
  success: boolean;
  ready?: boolean;
  environment?: string;
  supabaseConnected?: boolean;
  activeTxCount?: number | null;
  category?: string;
  message?: string;
  remediation?: string;
  driveAuthorized?: boolean;
  backupFolderReady?: boolean;
  postAuthVerified?: boolean | null;
}> {
  if (typeof window === 'undefined') return { success: false, ready: false };
  try {
    const res = await callFinancialGateway(`/api/financial/reset${testAuth ? '?testAuth=1' : ''}`, {
      method: 'GET'
    });
    return res || { success: false, ready: false, message: 'Tidak ada respons diagnostik reset.' };
  } catch (e: any) {
    return {
      success: false,
      ready: false,
      message: e?.message || 'Gagal memeriksa kesiapan Reset Sistem.'
    };
  }
}

export async function deleteAllTransactionsFromSupabase(options?: {
  pin?: string;
  confirmCode?: string;
  clearSpreadsheet?: boolean;
  clearDrive?: boolean;
  zeroAccounts?: boolean;
}): Promise<{
  success: boolean;
  status?: 'SUCCESS' | 'PARTIAL_FAILURE' | 'FAILED' | 'REJECTED';
  message?: string;
  error?: string;
  errorCode?: string;
  statusCode?: number;
  diagnosticCategory?: string;
  remediation?: string;
  databaseReset?: boolean;
  serverResetEpoch?: number;
  deletedTransactionsCount?: number;
  spreadsheetReset?: boolean;
  spreadsheetMessage?: string;
  recoveryProcedure?: string;
  driveStatus?: string;
}> {
  // 1. Gateway Serverless Terotorisasi (Mendukung Staging & Production via Service Role)
  if (typeof window !== 'undefined') {
    try {
      const res = await callFinancialGateway('/api/financial/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: options?.pin || '',
          confirmCode: options?.confirmCode || 'RESET-SPECTRA',
          clearSpreadsheet: options?.clearSpreadsheet !== false,
          clearDrive: options?.clearDrive === true,
          zeroAccounts: options?.zeroAccounts ?? false
        })
      });
      return res || { success: false, status: 'FAILED', error: 'Respons kosong dari server gateway.' };
    } catch (e: any) {
      console.error('[SupabaseGatewayError] Gagal reset transaksi:', e?.message);
      return {
        success: false,
        status: 'FAILED',
        error: e?.message || 'Gagal memproses reset di server gateway.',
        errorCode: e?.errorCode,
        statusCode: e?.status,
        diagnosticCategory: e?.diagnosticCategory,
        remediation: e?.remediation,
        databaseReset: false
      };
    }
  }

  // 2. Fallback untuk unit test / lingkungan offline lokal
  const client = getSupabaseClient();
  if (client) {
    try {
      const { error } = await client.from('transactions').delete().neq('id', '___non_existent___');
      if (error) throw error;
      return { success: true, status: 'SUCCESS', databaseReset: true, spreadsheetReset: false };
    } catch (e: any) {
      console.warn('Fallback delete all transactions from Supabase failed:', e);
      return { success: false, status: 'FAILED', error: e?.message, databaseReset: false };
    }
  }
  return { success: false, status: 'FAILED', error: 'Koneksi client Supabase tidak tersedia.', databaseReset: false };
}

export async function pushSettingsToSupabase(rawSettings: CompanySettings): Promise<void> {
  const s = await sanitizeSettingsForSupabase(rawSettings);
  // 1. Gateway Serverless
  if (typeof window !== 'undefined') {
    try {
      await callFinancialGateway('/api/financial/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s)
      });
      return;
    } catch (e: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal simpan settings:', e?.message);
        throw new Error(`Gagal menyimpan pengaturan ke cloud: ${e.message}`);
      }
      console.warn('[SupabaseClient] Push settings via gateway failed in local mode, fallback to client:', e);
    }
  }

  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from('company_settings').upsert({
      id: 'primary',
      company_name: s.companyName,
      business_type: s.businessType,
      fiscal_period: s.fiscalPeriod,
      fiscal_year: s.fiscalYear,
      currency: s.currency || 'IDR',
      tax_rate_percent: s.taxRatePercent || 11,
      address: s.address || '',
      phone: s.phone || '',
      email: s.email || '',
      director_name: s.directorName,
      director_title: s.directorTitle || 'Direktur Utama',
      accountant_name: s.accountantName,
      accountant_title: s.accountantTitle || 'Direktur Keuangan',
      preparer_name: s.preparerName || '',
      preparer_title: s.preparerTitle || '',
      approver_name: s.approverName || '',
      approver_title: s.approverTitle || '',
      login_bg_image: s.loginBgImage || '',
      login_quote: s.loginQuote || '',
      login_subtitle: s.loginSubtitle || '',
      login_overlay_darkness: s.loginOverlayDarkness || 'dark',
      booting_bg_image: s.bootingBgImage || '',
      booting_overlay_darkness: s.bootingOverlayDarkness || 'dark',
      booting_bg_pos_x: s.bootingBgPosX ?? 50,
      booting_bg_pos_y: s.bootingBgPosY ?? 50,
      booting_bg_zoom: s.bootingBgZoom ?? 100,
      login_logo_url: s.loginLogoUrl || '',
      login_logo_height: s.loginLogoHeight || 48,
      login_bg_pos_x: s.loginBgPosX ?? 50,
      login_bg_pos_y: s.loginBgPosY ?? 50,
      login_bg_zoom: s.loginBgZoom ?? 100,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
  } catch (e) {
    console.warn('Auto push settings to Supabase failed:', e);
  }
}

export async function pushAccountToSupabase(a: Account): Promise<void> {
  // 1. Gateway Serverless
  if (typeof window !== 'undefined') {
    try {
      await callFinancialGateway('/api/financial/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(a)
      });
      return;
    } catch (e: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal simpan akun:', e?.message);
        throw new Error(`Gagal menyimpan akun ke cloud: ${e.message}`);
      }
      console.warn('[SupabaseClient] Push account via gateway failed in local mode, fallback to client:', e);
    }
  }

  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from('accounts').upsert({
      id: a.id,
      code: a.code,
      name: a.name,
      category: a.category,
      category_name: a.categoryName,
      pos: a.pos,
      sn: a.sn,
      debet_awal: Number(a.debetAwal) || 0,
      kredit_awal: Number(a.kreditAwal) || 0,
      description: a.description || '',
      is_header: Boolean(a.isHeader),
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
  } catch (e) {
    console.warn('Auto push account to Supabase failed:', e);
  }
}

export async function pushMultipleAccountsToSupabase(accounts: Account[]): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      await callFinancialGateway('/api/financial/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accounts })
      });
      return;
    } catch (e: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal simpan akun massal:', e?.message);
        throw new Error(`Gagal menyimpan akun massal ke cloud: ${e.message}`);
      }
      console.warn('[SupabaseClient] Push multiple accounts via gateway failed in local mode, fallback to client:', e);
    }
  }

  const client = getSupabaseClient();
  if (!client || !accounts.length) return;
  try {
    const rows = accounts.map(a => ({
      id: a.id,
      code: a.code,
      name: a.name,
      category: a.category,
      category_name: a.categoryName,
      pos: a.pos,
      sn: a.sn,
      debet_awal: Number(a.debetAwal) || 0,
      kredit_awal: Number(a.kreditAwal) || 0,
      description: a.description || '',
      is_header: Boolean(a.isHeader),
      updated_at: new Date().toISOString()
    }));
    await client.from('accounts').upsert(rows, { onConflict: 'id' });
  } catch (e) {
    console.warn('Auto push multiple accounts to Supabase failed:', e);
  }
}

export async function deleteAccountFromSupabase(id: string): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      await callFinancialGateway(`/api/financial/accounts?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      return;
    } catch (e: any) {
      if (isRemoteEnvironment()) {
        console.error('[SupabaseGatewayError] Gagal hapus akun:', e?.message);
        throw new Error(`Gagal menghapus akun dari cloud: ${e.message}`);
      }
      console.warn('[SupabaseClient] Delete account via gateway failed in local mode, fallback to client:', e);
    }
  }

  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from('accounts').delete().eq('id', id);
  } catch (e) {
    console.warn('Auto delete account from Supabase failed:', e);
  }
}

