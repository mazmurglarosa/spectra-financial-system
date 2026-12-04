/**
 * Server-side Anti-Resurrection & Reset Generation Guard.
 * Rejects stale sync-push or transaction writes originating before the most recent atomic System Reset.
 */

export async function getServerResetEpoch(supabase: any): Promise<number> {
  if (!supabase || typeof supabase.from !== 'function') return 0;
  try {
    const tableQuery = supabase.from('activity_logs');
    if (!tableQuery || typeof tableQuery.select !== 'function') return 0;

    const selected = tableQuery.select('id');
    if (!selected || typeof selected.like !== 'function') return 0;

    const { data, error } = await selected
      .like('id', 'log-reset-%')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data?.id) return 0;
    const match = String(data.id).match(/^log-reset-(\d+)-/);
    return match ? (parseInt(match[1], 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export interface ResetGenerationCheckResult {
  allowed: boolean;
  status?: number;
  errorCode?: string;
  serverResetEpoch: number;
  error?: string;
}

/**
 * Validates that an incoming cloud write/sync payload does not pre-date a completed atomic System Reset.
 */
export async function validateWriteResetGeneration(
  req: any,
  supabase: any,
  incomingTransactions?: any[]
): Promise<ResetGenerationCheckResult> {
  const serverResetEpoch = await getServerResetEpoch(supabase);
  if (serverResetEpoch <= 0) {
    return { allowed: true, serverResetEpoch: 0 };
  }

  const headerEpoch = Number(req?.headers?.['x-spectra-reset-epoch'] || 0) || 0;
  const bodyEpoch = Number(req?.body?.resetEpoch || 0) || 0;
  const clientResetEpoch = Math.max(headerEpoch, bodyEpoch);

  if (clientResetEpoch > 0 && clientResetEpoch < serverResetEpoch) {
    return {
      allowed: false,
      status: 409,
      errorCode: 'STALE_RESET_GENERATION',
      serverResetEpoch,
      error: 'Sinkronisasi ditolak: Perangkat Anda masih memegang sesi sebelum Reset Sistem terbaru. Harap muat ulang data dari server terlebih dahulu.'
    };
  }

  if (Array.isArray(incomingTransactions)) {
    for (const tx of incomingTransactions) {
      if (!tx || typeof tx !== 'object' || (tx as any).isPostResetRestore) continue;
      const txTs = Number(tx.updatedAt || tx.createdAt || 0) || 0;
      if (txTs > 0 && txTs < serverResetEpoch) {
        return {
          allowed: false,
          status: 409,
          errorCode: 'STALE_PRE_RESET_TRANSACTION',
          serverResetEpoch,
          error: `Data ditolak (Anti-Resurrection): Transaksi ${tx.refNumber || tx.id || ''} berasal dari sebelum Reset Sistem terakhir dan tidak dapat dikirim kembali.`
        };
      }
    }
  }

  return { allowed: true, serverResetEpoch };
}
