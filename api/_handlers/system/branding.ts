import { getSupabaseServerClient } from '../../_lib/supabaseServer.js';
import { checkRateLimit, getClientIp } from '../../_lib/rateLimit.js';

/**
 * GET /api/system/branding
 * Read-only public branding endpoint returning ONLY non-sensitive login & booting screen
 * appearance fields from public.company_settings (`id = 'primary'`).
 * Never exposes financial metrics, user accounts, emails, addresses, or secret keys.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(`sys_branding_${clientIp}`, 60, 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({
      success: false,
      error: 'Terlalu banyak permintaan branding sistem.'
    });
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('company_settings')
      .select(
        [
          'company_name',
          'login_bg_image',
          'login_quote',
          'login_subtitle',
          'login_overlay_darkness',
          'login_bg_pos_x',
          'login_bg_pos_y',
          'login_bg_zoom',
          'booting_bg_image',
          'booting_overlay_darkness',
          'booting_bg_pos_x',
          'booting_bg_pos_y',
          'booting_bg_zoom',
          'login_logo_url',
          'login_logo_height',
          'updated_at'
        ].join(',')
      )
      .eq('id', 'primary')
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    res.setHeader('Cache-Control', 'no-store, max-age=0');

    if (!data) {
      return res.status(200).json({ success: true, branding: null });
    }

    const row = data as Record<string, any>;
    const toFiniteNumber = (val: any): number | undefined => {
      if (val === null || val === undefined || val === '') return undefined;
      const n = Number(val);
      return Number.isFinite(n) ? n : undefined;
    };

    const normalizeDarkness = (val: any): 'dark' | 'medium' | 'light' | undefined => {
      if (val === 'dark' || val === 'medium' || val === 'light') return val;
      return undefined;
    };

    return res.status(200).json({
      success: true,
      branding: {
        companyName: row.company_name || undefined,
        loginBgImage: row.login_bg_image || undefined,
        loginQuote: row.login_quote || undefined,
        loginSubtitle: row.login_subtitle || undefined,
        loginOverlayDarkness: normalizeDarkness(row.login_overlay_darkness),
        loginBgPosX: toFiniteNumber(row.login_bg_pos_x),
        loginBgPosY: toFiniteNumber(row.login_bg_pos_y),
        loginBgZoom: toFiniteNumber(row.login_bg_zoom),
        bootingBgImage: row.booting_bg_image || undefined,
        bootingOverlayDarkness: normalizeDarkness(row.booting_overlay_darkness),
        bootingBgPosX: toFiniteNumber(row.booting_bg_pos_x),
        bootingBgPosY: toFiniteNumber(row.booting_bg_pos_y),
        bootingBgZoom: toFiniteNumber(row.booting_bg_zoom),
        loginLogoUrl: row.login_logo_url || undefined,
        loginLogoHeight: toFiniteNumber(row.login_logo_height),
        updatedAt: row.updated_at || undefined
      }
    });
  } catch (err: any) {
    console.error('[SystemBrandingError]', err?.message || err);
    return res.status(500).json({
      success: false,
      error: 'Gagal mengambil konfigurasi tampilan login dari server.'
    });
  }
}
