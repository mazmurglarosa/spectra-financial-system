import crypto from 'crypto';
import { authenticateFinancialRequest } from '../../_lib/financialAuth.js';
import { checkRateLimitCentralized, getClientIp } from '../../_lib/rateLimit.js';
import {
  resolveSpectraBotConfig,
  validateSpectraWebhookUrl,
  probeSpectraBotGet,
  postSpectraBotAction,
  saveAndVerifyDriveBackup,
  AppsScriptCallResult
} from '../../_lib/appsScriptBot.js';

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function buildAppsScriptFailurePayload(
  failure: AppsScriptCallResult,
  txCount: number,
  extra: Record<string, any> = {}
) {
  const actionNote = failure.remediation ? ` Tindakan: ${failure.remediation}` : '';
  return {
    success: false,
    status: 'FAILED',
    errorCode: failure.category,
    diagnosticCategory: failure.category,
    diagnosticMeta: failure.diagnosticMeta,
    remediation: failure.remediation,
    error: `Gagal membuat snapshot cadangan di Google Drive: ${failure.message} Operasi reset dibatalkan demi keamanan data (${txCount} transaksi aman, Fail-Closed).${actionNote}`,
    databaseReset: false,
    ...extra
  };
}

/**
 * GET /api/financial/reset  -> Read-only pre-flight diagnostic probe (Supabase + Apps Script + Drive OAuth)
 * POST /api/financial/reset -> Fail-Closed Total System Reset (Backup -> Verify -> RPC -> Clear A6:K -> Verify Empty)
 */
export default async function handler(req: any, res: any) {
  const method = req.method?.toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ success: false, status: 'REJECTED', error: 'Method Not Allowed' });
  }

  // 1. Otorisasi Keuangan & Admin (Fail-Closed)
  const auth = await authenticateFinancialRequest(req, res, {
    requireAuthority: true
  });
  if (!auth) return;

  const { supabase, dbUser } = auth;
  const botCfg = resolveSpectraBotConfig(req, (supabase as any)?.supabaseUrl);

  // =========================================================================
  // GET: PRE-FLIGHT DIAGNOSTIK READ-ONLY (TANPA MUTASI)
  // =========================================================================
  if (method === 'GET') {
    const [txCountRes, accCountRes] = await Promise.all([
      supabase.from('transactions').select('id', { count: 'exact', head: true }),
      supabase.from('accounts').select('id', { count: 'exact', head: true })
    ]);

    const urlIssue = validateSpectraWebhookUrl(botCfg.webhookUrl, botCfg.botSecret, botCfg.environmentName);
    if (urlIssue) {
      return res.status(200).json({
        success: false,
        ready: false,
        environment: botCfg.environmentName,
        supabaseConnected: !txCountRes.error,
        activeTxCount: txCountRes.count ?? null,
        accountsCount: accCountRes.count ?? null,
        category: urlIssue.category,
        message: urlIssue.message,
        remediation: urlIssue.remediation,
        diagnosticMeta: urlIssue.diagnosticMeta
      });
    }

    const probe = await probeSpectraBotGet(botCfg.webhookUrl, 6000);
    if (!probe.ok) {
      return res.status(200).json({
        success: false,
        ready: false,
        environment: botCfg.environmentName,
        supabaseConnected: !txCountRes.error,
        activeTxCount: txCountRes.count ?? null,
        accountsCount: accCountRes.count ?? null,
        category: probe.category,
        message: probe.message,
        remediation: probe.remediation,
        diagnosticMeta: probe.diagnosticMeta
      });
    }

    let postAuthVerified: boolean | null = null;
    let postAuthFailure: AppsScriptCallResult | null = null;
    if (String(req?.query?.testAuth || '') === '1') {
      const verifyCall = await postSpectraBotAction(botCfg.webhookUrl, botCfg.botSecret, 'VERIFY_EMPTY', {}, 8000);
      postAuthVerified = verifyCall.ok;
      if (!verifyCall.ok) postAuthFailure = verifyCall;
    }

    return res.status(200).json({
      success: postAuthFailure ? false : true,
      ready: postAuthFailure ? false : true,
      environment: botCfg.environmentName,
      supabaseConnected: !txCountRes.error,
      activeTxCount: txCountRes.count ?? null,
      accountsCount: accCountRes.count ?? null,
      category: postAuthFailure ? postAuthFailure.category : 'OK',
      message: postAuthFailure ? postAuthFailure.message : probe.message,
      remediation: postAuthFailure?.remediation,
      driveAuthorized: probe.diagnosticMeta?.driveAuthorized ?? true,
      backupFolderReady: probe.diagnosticMeta?.backupFolderReady ?? false,
      postAuthVerified,
      sheetName: probe.data?.sheetName,
      totalDataRows: probe.data?.totalDataRows
    });
  }

  // =========================================================================
  // POST: EKSEKUSI RESET PEMBUKUAN TERVERIFIKASI
  // =========================================================================

  // 2. Rate Limiting (Maksimal 5 request per 10 menit)
  const clientIp = getClientIp(req);
  const rateKey = `reset_financial_${dbUser.id || clientIp}`;
  const rateCheck = await checkRateLimitCentralized(rateKey, 5, 10 * 60 * 1000, supabase);
  if (!rateCheck.allowed) {
    return res.status(429).json({
      success: false,
      status: 'REJECTED',
      error: 'Batas frekuensi reset sistem terlampaui. Silakan tunggu 10 menit sebelum mencoba kembali.'
    });
  }

  // 3. Verifikasi Backend PIN Otorisasi & Kode Konfirmasi "RESET-SPECTRA"
  const payload = req.body || {};
  const confirmCode = String(payload.confirmCode || '').trim();
  if (confirmCode !== 'RESET-SPECTRA') {
    return res.status(400).json({
      success: false,
      status: 'REJECTED',
      errorCode: 'INVALID_CONFIRM_CODE',
      error: 'Konfirmasi keamanan wajib: Masukkan teks "RESET-SPECTRA" untuk mengonfirmasi reset total sistem.'
    });
  }

  const submittedPin = typeof payload.pin === 'string' ? payload.pin.trim() : '';
  if (!submittedPin || submittedPin.length < 4 || submittedPin.length > 16) {
    return res.status(400).json({
      success: false,
      status: 'REJECTED',
      errorCode: 'MISSING_OR_INVALID_PIN',
      error: 'PIN otorisasi keamanan wajib diisi (4-16 karakter) untuk mengeksekusi Reset Sistem.'
    });
  }

  const serverResetPin = (process.env.SPECTRA_RESET_PIN || process.env.ADMIN_RESET_PIN || '').trim();
  if (!serverResetPin) {
    return res.status(503).json({
      success: false,
      status: 'FAILED',
      errorCode: 'RESET_PIN_NOT_CONFIGURED',
      error:
        'Konfigurasi PIN Reset backend (SPECTRA_RESET_PIN) belum disetel pada server. Operasi reset diblokir demi keamanan data (Fail-Closed).',
      remediation:
        'Setel environment variable SPECTRA_RESET_PIN pada Vercel Project Settings -> Environment Variables (Production).'
    });
  }
  if (!timingSafeTextEqual(submittedPin, serverResetPin)) {
    return res.status(403).json({
      success: false,
      status: 'REJECTED',
      errorCode: 'INVALID_RESET_PIN',
      error: 'PIN Otorisasi Reset ditolak oleh server backend.'
    });
  }

  try {
    // 4. PRE-FLIGHT VERIFICATION & SNAPSHOT PRA-RESET
    const [txRes, accRes, conRes, setRes] = await Promise.all([
      supabase.from('transactions').select('*'),
      supabase.from('accounts').select('*'),
      supabase.from('contacts').select('*'),
      supabase.from('company_settings').select('*').limit(1)
    ]);

    if (txRes.error || accRes.error || conRes.error) {
      const errDetail = txRes.error?.message || accRes.error?.message || conRes.error?.message;
      console.error('[ResetSystemPreflightError] Gagal membaca data pra-reset:', errDetail);
      return res.status(500).json({
        success: false,
        status: 'FAILED',
        error: `Gagal memverifikasi database sebelum reset: ${errDetail}. Operasi reset dibatalkan demi keselamatan data (Fail-Closed).`,
        databaseReset: false
      });
    }

    const txList = txRes.data || [];
    const accList = accRes.data || [];
    const conList = conRes.data || [];
    const setList = setRes.data?.[0] || null;
    const txCount = txList.length;

    const snapshotPayload = {
      version: '2.0-atomic-drive-snapshot',
      createdAt: new Date().toISOString(),
      createdBy: dbUser.username,
      environment: botCfg.environmentName,
      transactionsCount: txCount,
      accountsCount: accList.length,
      contactsCount: conList.length,
      transactions: txList,
      accounts: accList,
      contacts: conList,
      settings: setList
    };
    const serializedSnapshot = JSON.stringify(snapshotPayload);
    const checksum = crypto.createHash('sha256').update(serializedSnapshot).digest('hex');
    const backupFileName = `spectra-backup-pre-reset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.json`;
    let driveBackupId = '';

    const hasNonZeroAccounts = accList.some(
      (a: any) => Number(a.debet_awal || a.debetAwal || 0) !== 0 || Number(a.kredit_awal || a.kreditAwal || 0) !== 0
    );
    const hasNonZeroContacts = conList.some((c: any) => Number(c.balance || 0) !== 0);
    const hasOperationalData = txCount > 0 || hasNonZeroAccounts || hasNonZeroContacts;

    // 5. VALIDASI URL, PROBE GET, SAVE_BACKUP_JSON & READ_BACKUP_JSON SHA-256 (FAIL-CLOSED)
    const urlIssue = validateSpectraWebhookUrl(botCfg.webhookUrl, botCfg.botSecret, botCfg.environmentName);
    if (hasOperationalData || (botCfg.webhookUrl && botCfg.botSecret)) {
      if (urlIssue) {
        return res.status(urlIssue.httpStatus >= 400 ? urlIssue.httpStatus : 500).json(
          buildAppsScriptFailurePayload(urlIssue, txCount)
        );
      }

      const probe = await probeSpectraBotGet(botCfg.webhookUrl, 6000);
      if (!probe.ok) {
        console.error('[ResetSystemProbeError]', probe.category, probe.message);
        return res.status(502).json(buildAppsScriptFailurePayload(probe, txCount));
      }

      const backupOutcome = await saveAndVerifyDriveBackup({
        webhookUrl: botCfg.webhookUrl,
        botSecret: botCfg.botSecret,
        fileName: backupFileName,
        serializedSnapshot,
        checksum,
        transactionsCount: txCount,
        createdBy: dbUser.username
      });

      if (!backupOutcome.ok || !backupOutcome.driveBackupId) {
        const fail = backupOutcome.failure!;
        console.error('[ResetSystemBackupError]', fail.category, fail.message);
        return res.status(502).json(buildAppsScriptFailurePayload(fail, txCount));
      }

      driveBackupId = backupOutcome.driveBackupId;
    }

    if (!driveBackupId) {
      driveBackupId = `drive:empty-zero-state:sha256:${checksum}`;
    }

    // 6. EKSEKUSI RESET ATOMIK MELALUI RPC POSTGRESQL (All-or-Nothing Transaction)
    const shouldZeroAccounts = payload.zeroAccounts !== false;
    const { data: rpcData, error: rpcErr } = await supabase.rpc('reset_spectra_system', {
      p_confirm_code: 'RESET-SPECTRA',
      p_zero_accounts: shouldZeroAccounts,
      p_actor_username: dbUser.username,
      p_actor_fullname: dbUser.fullName,
      p_actor_position: dbUser.position,
      p_backup_id: driveBackupId,
      p_expected_tx_count: txCount
    });

    if (rpcErr) {
      console.error('[ResetSystemRpcError] RPC reset_spectra_system gagal:', rpcErr.message);
      return res.status(500).json({
        success: false,
        status: 'FAILED',
        error: `Gagal mengeksekusi reset atomik di database: ${rpcErr.message}. Operasi dibatalkan (Fail-Closed).`,
        databaseReset: false
      });
    }

    let serverResetEpoch = Date.now();
    const auditMatch = String(rpcData?.audit_log_id || '').match(/^log-reset-(\d+)-/);
    if (auditMatch) {
      serverResetEpoch = parseInt(auditMatch[1], 10) || serverResetEpoch;
    }

    // 7. KOORDINASI RESET GOOGLE SPREADSHEET & VERIFIKASI AKHIR (VERIFY_EMPTY)
    let spreadsheetReset = false;
    let spreadsheetMessage = '';
    let isPartialFailure = false;

    const shouldClearSpreadsheet = payload.clearSpreadsheet !== false;
    const shouldClearDrive = payload.clearDrive === true;

    if (shouldClearSpreadsheet) {
      const sheetUrlIssue = validateSpectraWebhookUrl(botCfg.webhookUrl, botCfg.botSecret, botCfg.environmentName);
      if (sheetUrlIssue) {
        spreadsheetReset = false;
        isPartialFailure = true;
        spreadsheetMessage = `${sheetUrlIssue.message}${sheetUrlIssue.remediation ? ' ' + sheetUrlIssue.remediation : ''}`;
      } else {
        const clearCall = await postSpectraBotAction(
          botCfg.webhookUrl,
          botCfg.botSecret,
          'CLEAR_TRANSACTIONS_A6_K',
          { clearDrive: shouldClearDrive },
          15000
        );

        if (!clearCall.ok) {
          spreadsheetReset = false;
          isPartialFailure = true;
          spreadsheetMessage = `${clearCall.message}${clearCall.remediation ? ' ' + clearCall.remediation : ''}`;
        } else {
          const appsResult = clearCall.data || {};
          // Konfirmasi ganda: hasil CLEAR_TRANSACTIONS_A6_K + panggilan VERIFY_EMPTY
          const verifyEmpty = await postSpectraBotAction(
            botCfg.webhookUrl,
            botCfg.botSecret,
            'VERIFY_EMPTY',
            {},
            8000
          );

          const remaining =
            verifyEmpty.ok && typeof verifyEmpty.data?.dataRowsRemaining === 'number'
              ? verifyEmpty.data.dataRowsRemaining
              : appsResult.dataRowsRemaining;

          if ((appsResult.isCleared === true || appsResult.dataRowsRemaining === 0) && (!verifyEmpty.ok ? true : verifyEmpty.data?.isEmpty !== false) && remaining === 0) {
            spreadsheetReset = true;
            spreadsheetMessage =
              appsResult.message ||
              'Tabel transaksi A6:K di Google Spreadsheet terverifikasi kosong (0 baris tersisa via VERIFY_EMPTY).';
          } else {
            spreadsheetReset = false;
            isPartialFailure = true;
            spreadsheetMessage = `Spreadsheet masih menyisakan ${remaining ?? 'beberapa'} baris data pada area A6:K.`;
          }
        }
      }
    } else {
      spreadsheetReset = false;
      spreadsheetMessage = 'Opsi pembersihan spreadsheet dilewati oleh pengguna.';
    }

    // 8. EVALUASI HASIL & STATUS RESPON (PARTIAL_FAILURE VS SUCCESS)
    if (isPartialFailure) {
      return res.status(207).json({
        success: false,
        status: 'PARTIAL_FAILURE',
        error: 'Reset database Supabase berhasil, namun pengosongan Google Spreadsheet gagal.',
        message: `Database berhasil di-reset (${txCount} transaksi dihapus & saldo dinolkan), namun Google Spreadsheet belum berhasil dikosongkan otomatis: ${spreadsheetMessage}`,
        databaseReset: true,
        serverResetEpoch,
        deletedTransactionsCount: txCount,
        accountsPreserved: true,
        spreadsheetReset: false,
        spreadsheetMessage,
        backupId: driveBackupId,
        driveBackupId,
        checksum,
        recoveryProcedure: 'Buka Google Spreadsheet datasheet_bukti_transaksi resmi, lalu pilih menu: ⚡ SPECTRA Bot -> 🗑️ Reset Total.',
        driveStatus: shouldClearDrive ? 'TRASHED' : 'RETAINED'
      });
    }

    return res.status(200).json({
      success: true,
      status: 'SUCCESS',
      message:
        'Reset sistem total berhasil diselesaikan. Seluruh transaksi dihapus (0 transaksi), saldo akun dinolkan, Google Spreadsheet A6:K terverifikasi kosong, dan nomor berkas kembali ke BT/0001.',
      databaseReset: true,
      serverResetEpoch,
      deletedTransactionsCount: txCount,
      accountsPreserved: true,
      spreadsheetReset: true,
      spreadsheetMessage,
      backupId: driveBackupId,
      driveBackupId,
      checksum,
      driveStatus: shouldClearDrive ? 'TRASHED' : 'RETAINED'
    });
  } catch (err: any) {
    console.error('[ResetSystemUnhandledError]', err?.message);
    return res.status(500).json({
      success: false,
      status: 'FAILED',
      error: `Terjadi kesalahan saat memproses reset sistem: ${err?.message || err}`,
      databaseReset: false
    });
  }
}
