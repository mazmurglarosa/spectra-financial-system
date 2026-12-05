import { getSupabaseServerClient } from '../../_lib/supabaseServer.js';
import { runOfficialTaxSync } from '../../_lib/taxSyncRunner.js';

/**
 * /api/system/tax-sync
 * Handler terjadwal (Vercel Cron mingguan & on-demand berotoritas) untuk memeriksa:
 * 1. Kurs Pajak mingguan Kemenkeu (`WEEKLY_TAX_FX`).
 * 2. Portal JDIH regulasi tiap >=14 hari (`BIWEEKLY_REGULATION`).
 * Tidak mengaktifkan tarif baru secara otomatis tanpa verifikasi ApU & persetujuan CFO.
 */
export default async function handler(req: any, res: any) {
  const cronSecret = (process.env.CRON_SECRET || process.env.MONITOR_HEALTH_SECRET || '').trim();
  const authHeader = String(req.headers?.authorization || '').trim();
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!cronSecret || token !== cronSecret) {
    return res.status(401).json({
      success: false,
      error: 'Akses ditolak: token otorisasi scheduler (CRON_SECRET / MONITOR_HEALTH_SECRET) diperlukan.'
    });
  }

  try {
    const supabase = getSupabaseServerClient();
    const fxRun = await runOfficialTaxSync({
      supabase,
      runType: 'WEEKLY_TAX_FX',
      executedBy: 'vercel_cron_scheduler'
    });

    // Jalankan juga pemeriksaan regulasi 14-hari jika belum ada run dalam 14 hari terakhir
    const { data: latestReg } = await supabase
      .from('procurement_tax_sync_runs')
      .select('created_at')
      .eq('run_type', 'BIWEEKLY_REGULATION')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const lastRegAgeDays = latestReg?.created_at
      ? (Date.now() - Date.parse(latestReg.created_at)) / 86400000
      : 999;

    let regRun = null;
    if (lastRegAgeDays >= 14) {
      regRun = await runOfficialTaxSync({
        supabase,
        runType: 'BIWEEKLY_REGULATION',
        executedBy: 'vercel_cron_scheduler'
      });
    }

    return res.status(200).json({
      success: true,
      fxRun,
      regRun
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal menjalankan scheduler Tax Intelligence.'
    });
  }
}
