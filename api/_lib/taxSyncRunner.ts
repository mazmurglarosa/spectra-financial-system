import { SupabaseClient } from '@supabase/supabase-js';

export const KEMENKEU_KURS_PAJAK_URL = 'https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak';
export const KEMENKEU_REGULATION_URL = 'https://jdih.kemenkeu.go.id/';

export interface ParsedKemenkeuKurs {
  kmkNumber: string;
  ratesIdr: Record<string, number>;
  fetchedAt: string;
}

function parseIndoNumber(raw: string): number | null {
  const cleaned = raw.replace(/\./g, '').replace(',', '.').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Parser deterministik halaman resmi Kurs Pajak Kemenkeu (`fiskal.kemenkeu.go.id`).
 * Mengembalikan null/error jika struktur HTML tidak valid atau nomor KMK/USD tidak terbaca
 * (TIDAK pernah menghasilkan tarif/kurs dummy Rp 0).
 */
export function parseKemenkeuKursPajakHtml(html: string): ParsedKemenkeuKurs | null {
  if (!html || html.length < 500) return null;
  const kmkNumber = html.match(/\d+\/MK\/[^<\s"]+/i)?.[0] || '';
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  const extractCurrency = (labels: string[]): number | null => {
    for (const lbl of labels) {
      const rx = new RegExp(`${lbl}[^0-9]{0,60}([0-9]{1,3}(?:\\.[0-9]{3})*,[0-9]{2})`, 'i');
      const m = text.match(rx);
      if (m && m[1]) {
        const val = parseIndoNumber(m[1]);
        if (val) return val;
      }
    }
    return null;
  };

  const ratesIdr: Record<string, number> = {};
  const usd = extractCurrency(['Dolar Amerika Serikat', '\\bUSD\\b']);
  const sgd = extractCurrency(['Dolar Singapura', '\\bSGD\\b']);
  const eur = extractCurrency(['Euro\\b', '\\bEUR\\b']);
  const cny = extractCurrency(['Yuan Tiongkok', 'Renminbi', '\\bCNY\\b']);

  if (usd) ratesIdr.USD = usd;
  if (sgd) ratesIdr.SGD = sgd;
  if (eur) ratesIdr.EUR = eur;
  if (cny) ratesIdr.CNY = cny;

  if (!kmkNumber || !ratesIdr.USD) return null;

  return {
    kmkNumber,
    ratesIdr,
    fetchedAt: new Date().toISOString()
  };
}

export interface ParsedRegulationItem {
  number: string;
  summary: string;
}

/**
 * Parser deterministik daftar peraturan terbaru JDIH Kemenkeu (`jdih.kemenkeu.go.id`).
 * Mengambil regulasi PPN, PPh, PPnBM, Bea Masuk, Impor, HS Code & FTA sebagai draft tinjauan ApU.
 */
export function parseKemenkeuRegulationFeedHtml(html: string): ParsedRegulationItem[] {
  if (!html || html.length < 500) return [];
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const matches = text.match(/(?:PMK|KMK|PP|PER)\s+\d+\s+TAHUN\s+\d{4}[^.]{0,140}/gi) || [];
  const relevant = new Map<string, ParsedRegulationItem>();
  for (const raw of matches) {
    if (!/(?:PPN|PPh|PPnBM|Bea Masuk|Impor|HS|FTA|Kemitraan|Tarif|Pajak|Pabean)/i.test(raw)) continue;
    const num = raw.match(/(?:PMK|KMK|PP|PER)\s+\d+\s+TAHUN\s+\d{4}/i)?.[0] || raw.slice(0, 30);
    if (!relevant.has(num)) {
      relevant.set(num, { number: num.trim(), summary: raw.trim() });
    }
    if (relevant.size >= 10) break;
  }
  return Array.from(relevant.values());
}

export async function runOfficialTaxSync(params: {
  supabase: SupabaseClient;
  runType: 'WEEKLY_TAX_FX' | 'BIWEEKLY_REGULATION';
  executedBy: string;
}): Promise<{
  ok: boolean;
  runId: string;
  status: 'SUCCESS_PENDING_APPROVAL' | 'SOURCE_UNREACHABLE' | 'PARSE_ERROR' | 'VERIFIED_NO_CHANGE';
  kmkOrRefNumber: string;
  extractedPayload: Record<string, any>;
  errorDetail: string;
}> {
  const targetUrl =
    params.runType === 'WEEKLY_TAX_FX' ? KEMENKEU_KURS_PAJAK_URL : KEMENKEU_REGULATION_URL;
  const runId = `taxrun-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  let status: 'SUCCESS_PENDING_APPROVAL' | 'SOURCE_UNREACHABLE' | 'PARSE_ERROR' | 'VERIFIED_NO_CHANGE' =
    'SOURCE_UNREACHABLE';
  let kmkOrRefNumber = '';
  let extractedPayload: Record<string, any> = {};
  let errorDetail = '';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const resp = await fetch(targetUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/xhtml+xml' }
    });
    clearTimeout(timer);

    if (!resp.ok) {
      status = 'SOURCE_UNREACHABLE';
      errorDetail = `HTTP ${resp.status} dari ${targetUrl}`;
    } else {
      const html = await resp.text();
      // Ambil run sukses terakhir untuk deteksi duplikasi pemeriksaan (tidak menduplikasi status pending)
      const { data: prevRun } = await params.supabase
        .from('procurement_tax_sync_runs')
        .select('kmk_or_ref_number, status')
        .eq('run_type', params.runType)
        .in('status', ['SUCCESS_PENDING_APPROVAL', 'VERIFIED_NO_CHANGE'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      // Tandai referensi kedaluwarsa (`effective_until < hari ini`) tanpa menyentuh snapshot proyek historis
      const todayIso = new Date().toISOString().slice(0, 10);
      const { data: expiredRows } = await params.supabase
        .from('procurement_tax_references')
        .update({ ref_status: 'EXPIRED', updated_at: new Date().toISOString() })
        .eq('ref_status', 'VERIFIED_ACTIVE')
        .lt('effective_until', todayIso)
        .select('id');
      const expiredMarkedCount = Array.isArray(expiredRows) ? expiredRows.length : 0;

      if (params.runType === 'WEEKLY_TAX_FX') {
        const parsed = parseKemenkeuKursPajakHtml(html);
        if (!parsed) {
          status = 'PARSE_ERROR';
          errorDetail = 'Struktur HTML Kurs Pajak Kemenkeu tidak memuat KMK & nilai USD yang valid.';
        } else {
          kmkOrRefNumber = parsed.kmkNumber;
          const unchanged = Boolean(prevRun?.kmk_or_ref_number && prevRun.kmk_or_ref_number === parsed.kmkNumber);
          extractedPayload = {
            ...parsed,
            duplicateOfLastRun: unchanged,
            expiredMarkedCount
          };
          status = unchanged ? 'VERIFIED_NO_CHANGE' : 'SUCCESS_PENDING_APPROVAL';
        }
      } else {
        const matchedRegs = parseKemenkeuRegulationFeedHtml(html);
        kmkOrRefNumber = matchedRegs[0]?.number || `JDIH-CHECK-${todayIso}`;
        const unchanged = Boolean(prevRun?.kmk_or_ref_number && prevRun.kmk_or_ref_number === kmkOrRefNumber);
        extractedPayload = {
          sourceReachable: true,
          matchedCount: matchedRegs.length,
          regulationsMatched: matchedRegs,
          duplicateOfLastRun: unchanged,
          expiredMarkedCount,
          checkedAt: new Date().toISOString(),
          autoActivationAllowed: false
        };
        status = matchedRegs.length > 0 && !unchanged ? 'SUCCESS_PENDING_APPROVAL' : 'VERIFIED_NO_CHANGE';

        // Simpan kandidat perubahan regulasi ke procurement_tax_references sebagai draft
        // dengan tarif NULL & ref_status = 'PENDING_CFO_APPROVAL' (wajib tinjauan ApU -> CFO, tidak pernah 0% diam-diam)
        for (const reg of matchedRegs.slice(0, 5)) {
          const draftId = `jdih-${reg.number.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`;
          await params.supabase.from('procurement_tax_references').upsert({
            id: draftId,
            hs_code: reg.number,
            description: reg.summary.slice(0, 220),
            import_scheme: 'COMMERCIAL_MFN',
            origin_country: 'ID-REGULATION',
            bea_masuk_rate: null,
            ppn_legal_rate: null,
            ppn_dpp_factor: 1,
            pph22_api_rate: null,
            pph22_non_api_rate: null,
            ppnbm_rate: null,
            lartas_note: 'Draft hasil pemeriksaan 14-hari JDIH Kemenkeu — Wajib diisi & diverifikasi ApU serta disetujui CFO sebelum berlaku.',
            legal_basis: `${reg.number} (${KEMENKEU_REGULATION_URL})`,
            ref_status: 'PENDING_CFO_APPROVAL',
            updated_at: new Date().toISOString()
          }, { onConflict: 'id', ignoreDuplicates: true });
        }
      }
    }
  } catch (err: any) {
    status = 'SOURCE_UNREACHABLE';
    errorDetail = err?.message || 'Timeout / koneksi ke sumber resmi gagal.';
  }

  await params.supabase.from('procurement_tax_sync_runs').insert({
    id: runId,
    run_type: params.runType,
    source_url: targetUrl,
    kmk_or_ref_number: kmkOrRefNumber,
    status,
    extracted_payload: extractedPayload,
    error_detail: errorDetail,
    executed_by: params.executedBy
  });

  return {
    ok: status === 'SUCCESS_PENDING_APPROVAL' || status === 'VERIFIED_NO_CHANGE',
    runId,
    status,
    kmkOrRefNumber,
    extractedPayload,
    errorDetail
  };
}
