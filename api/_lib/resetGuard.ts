/**
 * Server-side Anti-Resurrection & Reset Generation Guard (Fail-Closed).
 * Rejects stale sync-push, account balance, or transaction writes originating before or without
 * a valid generation after the most recent atomic System Reset.
 */

export interface ServerResetEpochResult {
  epoch: number;
  queryFailed: boolean;
  error?: string;
}

export async function getServerResetEpochDetails(supabase: any): Promise<ServerResetEpochResult> {
  if (!supabase || typeof supabase.from !== 'function') {
    return { epoch: 0, queryFailed: true, error: 'Koneksi client database tidak tersedia untuk membaca epoch reset.' };
  }
  try {
    const tableQuery = supabase.from('activity_logs');
    if (!tableQuery || typeof tableQuery.select !== 'function') {
      return { epoch: 0, queryFailed: true, error: 'Query builder activity_logs tidak valid.' };
    }

    const selected = tableQuery.select('id');
    if (!selected || typeof selected.like !== 'function') {
      return { epoch: 0, queryFailed: true, error: 'Filter activity_logs tidak valid.' };
    }

    const { data, error } = await selected
      .like('id', 'log-reset-%')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return { epoch: 0, queryFailed: true, error: error.message || 'Gagal membaca log-reset dari activity_logs.' };
    }

    if (!data?.id) {
      return { epoch: 0, queryFailed: false };
    }

    const match = String(data.id).match(/^log-reset-(\d+)-/);
    const parsedEpoch = match ? parseInt(match[1], 10) : NaN;
    if (!Number.isFinite(parsedEpoch) || parsedEpoch <= 0) {
      return { epoch: 0, queryFailed: true, error: 'Format ID log-reset di database tidak valid.' };
    }

    return { epoch: parsedEpoch, queryFailed: false };
  } catch (err: any) {
    return { epoch: 0, queryFailed: true, error: err?.message || 'Exception saat memeriksa epoch reset.' };
  }
}

export async function getServerResetEpoch(supabase: any): Promise<number> {
  const details = await getServerResetEpochDetails(supabase);
  if (details.queryFailed) return -1;
  return details.epoch;
}

export interface ResetGenerationCheckResult {
  allowed: boolean;
  status?: number;
  errorCode?: string;
  serverResetEpoch: number;
  error?: string;
}

/**
 * Validates that an incoming cloud write/sync payload does not pre-date a completed atomic System Reset
 * and fails closed if reset epoch lookup fails.
 */
export async function validateWriteResetGeneration(
  req: any,
  supabase: any,
  incomingTransactions?: any[]
): Promise<ResetGenerationCheckResult> {
  const epochInfo = await getServerResetEpochDetails(supabase);

  // FAIL-CLOSED: Kegagalan membaca epoch reset TIDAK BOLEH dianggap aman!
  if (epochInfo.queryFailed) {
    return {
      allowed: false,
      status: 503,
      errorCode: 'RESET_EPOCH_VERIFICATION_FAILED',
      serverResetEpoch: 0,
      error: `Gagal memverifikasi generasi Reset Sistem dari server (${epochInfo.error || 'DB error'}). Operasi penulisan ditolak sementara demi mencegah kebangkitan data lama.`
    };
  }

  const serverResetEpoch = epochInfo.epoch;
  if (serverResetEpoch <= 0) {
    return { allowed: true, serverResetEpoch: 0 };
  }

  // 1. Cek setiap item transaksi (termasuk deteksi timestamp hilang atau pra-reset)
  if (Array.isArray(incomingTransactions)) {
    for (const tx of incomingTransactions) {
      if (!tx || typeof tx !== 'object' || (tx as any).isPostResetRestore === true) continue;
      const txTs = Number(tx.updatedAt || tx.createdAt || 0);
      if (!Number.isFinite(txTs) || txTs <= 0 || txTs < serverResetEpoch) {
        return {
          allowed: false,
          status: 409,
          errorCode: 'STALE_PRE_RESET_TRANSACTION',
          serverResetEpoch,
          error: `Data ditolak (Anti-Resurrection): Transaksi ${tx.refNumber || tx.id || ''} berasal dari sebelum Reset Sistem terakhir atau tidak memiliki timestamp pasca-reset.`
        };
      }
    }
  }

  // 2. Wajibkan header/body generasi reset >= serverResetEpoch setelah reset pernah terjadi
  // Mencegah perangkat/tab lama menulis ulang data hanya dengan memalsukan timestamp transaksi.
  const isExplicitPostResetRestore =
    Array.isArray(incomingTransactions) &&
    incomingTransactions.length > 0 &&
    incomingTransactions.every((t: any) => Boolean(t?.isPostResetRestore === true));

  const headerEpochRaw = Number(req?.headers?.['x-spectra-reset-epoch'] || 0);
  const bodyEpochRaw = Number(req?.body?.resetEpoch || 0);
  const clientResetEpoch = Math.max(
    Number.isFinite(headerEpochRaw) ? headerEpochRaw : 0,
    Number.isFinite(bodyEpochRaw) ? bodyEpochRaw : 0
  );

  if (!isExplicitPostResetRestore && (clientResetEpoch <= 0 || clientResetEpoch < serverResetEpoch)) {
    return {
      allowed: false,
      status: 409,
      errorCode: 'STALE_RESET_GENERATION',
      serverResetEpoch,
      error:
        'Sinkronisasi ditolak (Generasi Basi/Hilang): Perangkat atau tab Anda belum menyinkronkan status Reset Sistem terbaru dari server. Muat ulang halaman sebelum menyimpan data baru.'
    };
  }

  return { allowed: true, serverResetEpoch };
}

/**
 * Race-condition guard: verifies after an atomic write that no newer System Reset committed concurrently.
 */
export async function checkConcurrentResetAfterWrite(
  supabase: any,
  preWriteResetEpoch: number
): Promise<{ ok: boolean; latestResetEpoch: number }> {
  const postInfo = await getServerResetEpochDetails(supabase);
  if (postInfo.queryFailed) {
    return { ok: false, latestResetEpoch: preWriteResetEpoch };
  }
  if (postInfo.epoch > preWriteResetEpoch) {
    return { ok: false, latestResetEpoch: postInfo.epoch };
  }
  return { ok: true, latestResetEpoch: postInfo.epoch };
}
