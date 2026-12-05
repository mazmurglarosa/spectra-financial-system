/**
 * Comprehensive Targeted Tests for Urgent Production Reset Fix:
 * 1. HTTP 403 diagnostics, /dev vs /exec validation, OAuth & secret classification
 * 2. SAVE_BACKUP_JSON -> READ_BACKUP_JSON SHA-256 roundtrip & Fail-Closed guarantees
 * 3. Backend PIN + RESET-SPECTRA validation + VERIFY_EMPTY confirmation
 * 4. Stronger resetGuard (fail-closed DB error, missing epoch rejected, forged timestamp blocked, concurrent race check)
 * 5. Complete accounting zeroing & N/A ratios with zero NaN/Infinity
 */

import assert from 'node:assert';
import crypto from 'node:crypto';
import resetHandler from '../api/_handlers/financial/reset.ts';
import {
  validateSpectraWebhookUrl,
  classifyNonJsonAppsScriptResponse,
  saveAndVerifyDriveBackup
} from '../api/_lib/appsScriptBot.ts';
import {
  validateWriteResetGeneration,
  checkConcurrentResetAfterWrite
} from '../api/_lib/resetGuard.ts';
import { createSessionToken } from '../api/_lib/auth.ts';
import { setMockSupabaseClient } from '../api/_lib/supabaseServer.ts';
import { defaultAccounts } from '../src/data/defaultAccounts.ts';
import {
  calculateFinancialRatios,
  calculateBalanceSheet,
  calculateProfitAndLoss
} from '../src/utils/accountingCalculations.ts';

process.env.SUPABASE_URL = 'https://xaafjvmdjdlfqdrljjlr.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock_service_role_key_for_reset_fix_test';
process.env.SERVER_SESSION_SECRET = 'mock_session_secret_for_reset_fix_test_123456';
process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_STAGING = 'https://script.google.com/macros/s/MOCK_SPECTRA_BOT_ID/exec';
process.env.SPECTRA_BOT_SECRET_STAGING = 'mock_bot_secret_staging_123';
process.env.SPECTRA_RESET_PIN = '5678';

function createMockRes() {
  const res: any = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k: string, v: any) => { res.headers[k] = v; };
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (data: any) => { res.body = data; return res; };
  return res;
}

const sessionToken = createSessionToken({
  sub: 'usr-admin-test',
  username: 'admin',
  role: 'admin',
  isAuthority: true,
  fullName: 'Administrator Test',
  sessionVersion: 1
});
const csrfToken = 'csrf_reset_fix_token_123';
const baseHeaders = {
  cookie: `spectra_session=${sessionToken}; spectra_csrf=${csrfToken}`,
  'x-csrf-token': csrfToken,
  origin: 'http://127.0.0.1:4173'
};

async function run() {
  console.log('=== SPECTRA URGENT RESET FIX VERIFICATION TESTS ===\n');

  // 1. URL & HTTP 403 Diagnostics
  const devUrlIssue = validateSpectraWebhookUrl(
    'https://script.google.com/macros/s/ABC123/dev',
    'secret',
    'production'
  );
  assert.strictEqual(devUrlIssue?.category, 'DEV_URL_FORBIDDEN');
  assert.ok(devUrlIssue?.remediation?.includes('/exec'));

  const imsIssue = validateSpectraWebhookUrl(
    'https://script.google.com/macros/s/AKfycbweEADkAMfpyBXO4j1dBqPTACdrjkR5Pke90h9YxNRGchvA25xP_6JKXHl8e5LPd6bT/exec',
    'secret',
    'production'
  );
  assert.strictEqual(imsIssue?.category, 'IMS_PROTECTED');

  const html403 = classifyNonJsonAppsScriptResponse(
    403,
    'text/html',
    'https://accounts.google.com/ServiceLogin',
    '<html>Sign in - Google Accounts</html>'
  );
  assert.strictEqual(html403.category, 'WEB_APP_ACCESS_FORBIDDEN');
  assert.ok(html403.remediation?.includes('Anyone'));
  console.log('[PASS] 1. URL validation (/dev vs /exec), IMS guard, and HTTP 403 classification verified');

  // 2. SAVE_BACKUP_JSON + READ_BACKUP_JSON SHA-256 Roundtrip & Checksum Mismatch Guard
  const origFetch = globalThis.fetch;
  const sampleSnapshot = JSON.stringify({ version: '2.0', transactions: [{ id: 't1' }] });
  const sampleSha = crypto.createHash('sha256').update(sampleSnapshot, 'utf8').digest('hex');

  globalThis.fetch = (async (_url: any, opts: any) => {
    const body = JSON.parse(opts.body);
    if (body.action === 'SAVE_BACKUP_JSON') {
      return {
        ok: true,
        status: 200,
        url: _url,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            status: 'success',
            action: 'SAVE_BACKUP_JSON',
            fileId: 'drive-file-999',
            isVerifiedReadable: true,
            sha256: sampleSha
          })
      } as any;
    }
    if (body.action === 'READ_BACKUP_JSON') {
      return {
        ok: true,
        status: 200,
        url: _url,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            status: 'success',
            action: 'READ_BACKUP_JSON',
            fileId: body.fileId,
            sha256: sampleSha,
            content: sampleSnapshot
          })
      } as any;
    }
    throw new Error('Unexpected action');
  }) as any;

  const roundtripOk = await saveAndVerifyDriveBackup({
    webhookUrl: 'https://script.google.com/macros/s/MOCK_SPECTRA_BOT_ID/exec',
    botSecret: 'mock_secret',
    fileName: 'backup.json',
    serializedSnapshot: sampleSnapshot,
    checksum: sampleSha,
    transactionsCount: 1,
    createdBy: 'admin'
  });
  assert.strictEqual(roundtripOk.ok, true);
  assert.strictEqual(roundtripOk.driveBackupId, `drive:drive-file-999:sha256:${sampleSha}`);

  // Corrupt READ_BACKUP_JSON content -> CHECKSUM_MISMATCH
  globalThis.fetch = (async (_url: any, opts: any) => {
    const body = JSON.parse(opts.body);
    if (body.action === 'SAVE_BACKUP_JSON') {
      return {
        ok: true,
        status: 200,
        url: _url,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ status: 'success', fileId: 'f1', isVerifiedReadable: true, sha256: sampleSha })
      } as any;
    }
    return {
      ok: true,
      status: 200,
      url: _url,
      headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({ status: 'success', fileId: 'f1', content: '{"tampered":true}' })
    } as any;
  }) as any;

  const tampered = await saveAndVerifyDriveBackup({
    webhookUrl: 'https://script.google.com/macros/s/MOCK_SPECTRA_BOT_ID/exec',
    botSecret: 'mock_secret',
    fileName: 'backup.json',
    serializedSnapshot: sampleSnapshot,
    checksum: sampleSha,
    transactionsCount: 1,
    createdBy: 'admin'
  });
  assert.strictEqual(tampered.ok, false);
  assert.strictEqual(tampered.failure?.category, 'CHECKSUM_MISMATCH');
  console.log('[PASS] 2. SAVE_BACKUP_JSON -> READ_BACKUP_JSON roundtrip & SHA-256 mismatch rejection verified');

  // 3. Backend resetHandler PIN + HTTP 403 Fail-Closed + End-to-End Success
  let rpcCalled = false;
  const mockSb = {
    supabaseUrl: 'https://xaafjvmdjdlfqdrljjlr.supabase.co',
    from: (table: string) => ({
      select: (_cols: string, opts?: any) => {
        if (opts?.head) return Promise.resolve({ count: table === 'transactions' ? 2 : 76, error: null });
        if (table === 'system_users') {
          const userRow = { id: 'usr-admin-test', username: 'admin', role: 'admin', is_authority: true, status: 'active', session_version: 1, full_name: 'Administrator Test', position: 'Admin' };
          return {
            eq: () => ({
              limit: () => ({ maybeSingle: async () => ({ data: userRow, error: null }) }),
              maybeSingle: async () => ({ data: userRow, error: null })
            })
          };
        }
        const rows =
          table === 'transactions'
            ? [{ id: 'tx-1', ref_number: 'BT/0001/05XII26' }]
            : table === 'accounts'
            ? [{ id: 'acc-1', code: '10001', debet_awal: 500000, kredit_awal: 0 }]
            : table === 'contacts'
            ? [{ id: 'con-1', balance: 100000 }]
            : [{ company_name: 'PT Demo' }];
        return Object.assign(Promise.resolve({ data: rows, error: null }), {
          limit: async () => ({ data: rows, error: null })
        });
      }
    }),
    rpc: async (fn: string, args: any) => {
      if (fn === 'check_and_increment_rate_limit') return { data: { allowed: true, remaining: 4 }, error: null };
      if (fn === 'reset_spectra_system') {
        rpcCalled = true;
        assert.ok(args.p_backup_id.startsWith('drive:drive-ok-1:sha256:'));
        return { data: { success: true, audit_log_id: 'log-reset-1796500000000-abcd1234' }, error: null };
      }
      return { data: null, error: null };
    }
  };
  setMockSupabaseClient(mockSb);

  // Empty SPECTRA_RESET_PIN -> fail-closed 503 RESET_PIN_NOT_CONFIGURED (never accept arbitrary PIN)
  const savedPin = process.env.SPECTRA_RESET_PIN;
  delete process.env.SPECTRA_RESET_PIN;
  const missingPinRes = createMockRes();
  await resetHandler({ method: 'POST', headers: baseHeaders, body: { confirmCode: 'RESET-SPECTRA', pin: '1234' } }, missingPinRes);
  assert.strictEqual(missingPinRes.statusCode, 503);
  assert.strictEqual(missingPinRes.body.errorCode, 'RESET_PIN_NOT_CONFIGURED');
  process.env.SPECTRA_RESET_PIN = savedPin;

  // Wrong PIN -> 403 INVALID_RESET_PIN
  const wrongPinRes = createMockRes();
  await resetHandler({ method: 'POST', headers: baseHeaders, body: { confirmCode: 'RESET-SPECTRA', pin: '0000' } }, wrongPinRes);
  assert.strictEqual(wrongPinRes.statusCode, 403);
  assert.strictEqual(wrongPinRes.body.errorCode, 'INVALID_RESET_PIN');

  // Apps Script returning HTTP 403 HTML -> abort BEFORE RPC
  globalThis.fetch = (async (url: any, opts: any) => {
    if (!opts || opts.method === 'GET') {
      return {
        ok: false,
        status: 403,
        url,
        headers: { get: () => 'text/html' },
        text: async () => '<html>403 Forbidden Google Workspace</html>'
      } as any;
    }
    throw new Error('Should abort on GET 403 before POST');
  }) as any;

  const fail403Res = createMockRes();
  await resetHandler({ method: 'POST', headers: baseHeaders, body: { confirmCode: 'RESET-SPECTRA', pin: '5678' } }, fail403Res);
  assert.strictEqual(rpcCalled, false, 'RPC reset_spectra_system MUST NOT run when probe returns 403');
  assert.strictEqual(fail403Res.body.databaseReset, false);
  assert.ok(fail403Res.body.remediation && fail403Res.body.remediation.includes('Anyone'));

  // Full healthy Apps Script flow (GET -> SAVE_BACKUP_JSON -> READ_BACKUP_JSON -> RPC -> CLEAR -> VERIFY_EMPTY)
  let capturedSnapshot = '';
  const actionsSeen: string[] = [];
  globalThis.fetch = (async (url: any, opts: any) => {
    if (!opts || opts.method === 'GET') {
      return {
        ok: true,
        status: 200,
        url,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ status: 'online', system: 'SPECTRA_FINANCIAL_SYSTEM', driveAuthorized: true, backupFolderReady: true })
      } as any;
    }
    const body = JSON.parse(opts.body);
    actionsSeen.push(body.action);
    if (body.action === 'SAVE_BACKUP_JSON') {
      capturedSnapshot = body.content;
      return {
        ok: true,
        status: 200,
        url,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ status: 'success', fileId: 'drive-ok-1', isVerifiedReadable: true, sha256: body.sha256 })
      } as any;
    }
    if (body.action === 'READ_BACKUP_JSON') {
      return {
        ok: true,
        status: 200,
        url,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ status: 'success', fileId: 'drive-ok-1', content: capturedSnapshot })
      } as any;
    }
    if (body.action === 'CLEAR_TRANSACTIONS_A6_K') {
      return {
        ok: true,
        status: 200,
        url,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ status: 'success', isCleared: true, dataRowsRemaining: 0 })
      } as any;
    }
    if (body.action === 'VERIFY_EMPTY') {
      return {
        ok: true,
        status: 200,
        url,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ status: 'success', isEmpty: true, dataRowsRemaining: 0 })
      } as any;
    }
    throw new Error(`Unknown action ${body.action}`);
  }) as any;

  const preflightRes = createMockRes();
  await resetHandler({ method: 'GET', headers: baseHeaders, query: { testAuth: '1' } }, preflightRes);
  assert.strictEqual(preflightRes.statusCode, 200);
  assert.strictEqual(preflightRes.body.ready, true);
  assert.strictEqual(preflightRes.body.postAuthVerified, true);

  actionsSeen.length = 0;
  const okResetRes = createMockRes();
  await resetHandler({ method: 'POST', headers: baseHeaders, body: { confirmCode: 'RESET-SPECTRA', pin: '5678' } }, okResetRes);
  assert.strictEqual(okResetRes.statusCode, 200);
  assert.strictEqual(okResetRes.body.databaseReset, true);
  assert.strictEqual(okResetRes.body.spreadsheetReset, true);
  assert.strictEqual(okResetRes.body.serverResetEpoch, 1796500000000);
  assert.deepStrictEqual(actionsSeen, ['SAVE_BACKUP_JSON', 'READ_BACKUP_JSON', 'CLEAR_TRANSACTIONS_A6_K', 'VERIFY_EMPTY']);
  console.log('[PASS] 3. Backend PIN check, GET preflight probe, HTTP 403 fail-closed, and full 4-step bot pipeline verified');

  globalThis.fetch = origFetch;
  setMockSupabaseClient(null);

  // 4. Strengthened resetGuard Tests
  // 4a. Failed epoch query -> MUST NOT return 0 / allowed: true
  const failingSb = {
    from: () => ({
      select: () => ({
        like: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: async () => ({ data: null, error: { message: 'DB connection lost' } })
            })
          })
        })
      })
    })
  };
  const dbFailGuard = await validateWriteResetGeneration({ headers: {}, body: {} }, failingSb, []);
  assert.strictEqual(dbFailGuard.allowed, false);
  assert.strictEqual(dbFailGuard.status, 503);
  assert.strictEqual(dbFailGuard.errorCode, 'RESET_EPOCH_VERIFICATION_FAILED');

  // 4b. Active resetEpoch > 0: Payload missing generation header MUST BE REJECTED even with forged Date.now() timestamp!
  let currentEpoch = Date.now() - 60000;
  const resetActiveSb = {
    from: () => ({
      select: () => ({
        like: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: async () => ({ data: { id: `log-reset-${currentEpoch}-aaaa1111` }, error: null })
            })
          })
        })
      })
    })
  };
  const forgedFreshTs = Date.now();
  const missingHeaderGuard = await validateWriteResetGeneration(
    { headers: {}, body: {} },
    resetActiveSb,
    [{ id: 'tx-forged', createdAt: forgedFreshTs, updatedAt: forgedFreshTs }]
  );
  assert.strictEqual(missingHeaderGuard.allowed, false);
  assert.strictEqual(missingHeaderGuard.status, 409);
  assert.strictEqual(missingHeaderGuard.errorCode, 'STALE_RESET_GENERATION');

  // 4c. Valid post-reset generation succeeds, and concurrent reset increments detected by checkConcurrentResetAfterWrite
  const validPostGuard = await validateWriteResetGeneration(
    { headers: { 'x-spectra-reset-epoch': String(currentEpoch) }, body: {} },
    resetActiveSb,
    [{ id: 'tx-new', createdAt: currentEpoch + 1000, updatedAt: currentEpoch + 1000 }]
  );
  assert.strictEqual(validPostGuard.allowed, true);
  currentEpoch += 5000; // simulate reset committing concurrently
  const raceCheck = await checkConcurrentResetAfterWrite(resetActiveSb, validPostGuard.serverResetEpoch);
  assert.strictEqual(raceCheck.ok, false);
  console.log('[PASS] 4. Stronger resetGuard verified (fail-closed DB error, missing epoch + forged timestamp blocked, concurrent race detected)');

  // 5. Complete Zeroing & Ratio N/A (Zero NaN / Infinity)
  const zeroedAccounts = defaultAccounts.map(a => ({ ...a, debetAwal: 0, kreditAwal: 0 }));
  const zeroBs = calculateBalanceSheet(zeroedAccounts, []);
  const zeroPl = calculateProfitAndLoss(zeroedAccounts, []);
  const zeroRatios = calculateFinancialRatios(zeroedAccounts, []);

  assert.strictEqual(zeroBs.totalAset, 0);
  assert.strictEqual(zeroBs.totalKewajiban, 0);
  assert.strictEqual(zeroBs.totalEkuitas, 0);
  assert.strictEqual(zeroPl.labaBersih, 0);
  assert.strictEqual(zeroRatios.length, 7);
  for (const r of zeroRatios) {
    assert.strictEqual(r.value, 'N/A', `Zeroed ratio ${r.name} must be N/A`);
    assert.strictEqual(r.status, 'Neutral', `Zeroed ratio ${r.name} must be Neutral`);
    assert.strictEqual(String(r.value).includes('NaN'), false);
    assert.strictEqual(String(r.value).includes('Infinity'), false);
  }
  console.log('[PASS] 5. Accounting calculations & ratios return strict Rp 0 and N/A (0 NaN/Infinity)');

  console.log('\n=== ALL URGENT RESET FIX VERIFICATION TESTS PASSED ===');
}

run().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
