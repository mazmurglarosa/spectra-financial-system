import crypto from 'crypto';
import { getSupabaseServerClient } from '../../_lib/supabaseServer.js';
import { checkRateLimit, getClientIp } from '../../_lib/rateLimit.js';
import { detectServerEnvironment } from '../financial/spreadsheet-sync.js';

const DB_CHECK_TIMEOUT_MS = 8000;

function timingSafeBearerMatch(authHeader: string | undefined, expectedSecret: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice(7).trim();
  if (!provided || !expectedSecret) return false;

  const providedHash = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expectedSecret, 'utf8').digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

/**
 * GET /api/system/health
 * Endpoint monitoring database PostgreSQL Supabase yang terautentikasi (Read-Only).
 *
 * Keamanan & Efisiensi Free-Tier:
 * 1. Wajib header `Authorization: Bearer <MONITOR_HEALTH_SECRET>` (atau `CRON_SECRET`).
 *    Mencegah penyalahgunaan endpoint publik untuk menghabiskan kuota query.
 * 2. Menjalankan 1 query read-only ultra-ringan (`SELECT id FROM public.accounts LIMIT 1`)
 *    tanpa mutasi data atau penulisan baris palsu.
 * 3. Mengembalikan HTTP 503 jika Supabase paused (ENOTFOUND), timeout, atau error koneksi.
 * 4. Tidak membocorkan credential, token, atau connection string penuh ke respons/log.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  // 1. Rate Limit In-Memory Ringan per IP (tanpa menyentuh DB jika token ditolak)
  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(`sys_health_${clientIp}`, 30, 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({
      success: false,
      status: 'rate_limited',
      error: 'Terlalu banyak permintaan pemeriksaan kesehatan sistem.'
    });
  }

  // 2. Autentikasi Token Monitoring (Fail-Closed)
  const expectedSecret = (process.env.MONITOR_HEALTH_SECRET || process.env.CRON_SECRET || '').trim();
  if (!expectedSecret || expectedSecret.length < 16) {
    return res.status(503).json({
      success: false,
      status: 'misconfigured',
      database: 'unverified',
      error: 'MONITOR_HEALTH_SECRET belum dikonfigurasi pada server (Fail-Closed).'
    });
  }

  if (!timingSafeBearerMatch(req.headers?.authorization, expectedSecret)) {
    return res.status(401).json({
      success: false,
      status: 'unauthorized',
      database: 'unverified',
      error: 'Autentikasi monitoring ditolak.'
    });
  }

  // 3. Resolusi Lingkungan & Hostname Database (hanya hostname, tanpa key)
  const activeUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const envCtx = detectServerEnvironment(req, activeUrl);
  let dbHost = 'unknown';
  try {
    if (activeUrl) dbHost = new URL(activeUrl).hostname;
  } catch {}

  const startMs = performance.now();

  try {
    const supabase = getSupabaseServerClient();

    // 4. Query Read-Only Ultra-Ringan (LIMIT 1, tanpa mutasi/write) dengan batas waktu 8 detik
    const timeoutPromise = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => reject(new Error('Database health check timeout (>8000ms)')), DB_CHECK_TIMEOUT_MS);
      if (typeof timer.unref === 'function') timer.unref();
    });

    const queryPromise = supabase
      .from('accounts')
      .select('id')
      .limit(1);

    const { error } = await Promise.race([queryPromise, timeoutPromise]) as any;
    const latencyMs = Math.round(performance.now() - startMs);

    if (error) {
      return res.status(503).json({
        success: false,
        status: 'unhealthy',
        database: 'unreachable',
        errorCode: 'DATABASE_QUERY_FAILED',
        environment: envCtx.environmentName,
        dbHost,
        latencyMs,
        error: `Query health check gagal: ${error.message || 'Unknown database error'}`,
        timestamp: new Date().toISOString()
      });
    }

    return res.status(200).json({
      success: true,
      status: 'healthy',
      database: 'reachable',
      mode: 'read_only_probe',
      environment: envCtx.environmentName,
      dbHost,
      latencyMs,
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - startMs);
    const rawMsg = String(err?.message || err || 'Unknown error');
    const isDnsOrPaused = rawMsg.includes('ENOTFOUND') || rawMsg.includes('fetch failed') || rawMsg.includes('timeout');

    return res.status(503).json({
      success: false,
      status: 'unhealthy',
      database: 'unreachable',
      errorCode: isDnsOrPaused ? 'DATABASE_PAUSED_OR_UNREACHABLE' : 'DATABASE_CONNECTION_ERROR',
      environment: envCtx.environmentName,
      dbHost,
      latencyMs,
      error: isDnsOrPaused
        ? 'Database Supabase tidak dapat dijangkau (kemungkinan berstatus PAUSED/INACTIVE atau gangguan jaringan).'
        : `Koneksi database gagal: ${rawMsg}`,
      timestamp: new Date().toISOString()
    });
  }
}
