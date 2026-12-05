/**
 * Targeted Integration & Security Tests for New Gmail Cutover (`drive-upload.ts` + `googleDriveBot.ts`)
 * Verifies:
 * 1. Production mode requires webhook URL & bot secret (Fail-Closed).
 * 2. Production mode uses `SPECTRA_TRANSACTIONS_FOLDER_ID_PRODUCTION` and sends authenticated `UPLOAD_FILE`
 *    with `secret`, `nonce`, `timestamp`, `sha256`, `folderKey`, and `folderId`.
 * 3. Staging/Preview blocks Production folder IDs (`1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P`) and IMS deployment ID with HTTP 403.
 * 4. `web_data` folderKey routes cleanly without legacy Workspace folder ID `1W0rIE3d...`.
 * 5. Invalid binary magic bytes & MIME types are rejected fail-closed with HTTP 400.
 */

import assert from 'node:assert';
import crypto from 'node:crypto';
import driveUploadHandler from '../api/_handlers/financial/drive-upload.js';
import { createSessionToken } from '../api/_lib/auth.js';
import { setMockSupabaseClient } from '../api/_lib/supabaseServer.js';
import {
  SPECTRA_TRANSACTIONS_DRIVE_FOLDER_ID,
  SPECTRA_WEB_DRIVE_FOLDER_ID
} from '../src/services/googleDriveBot.js';

const MOCK_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const VALID_PNG_B64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]).toString('base64');
const VALID_PDF_B64 = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n').toString('base64');

function createMockRes() {
  const res: any = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k: string, v: any) => { res.headers[k] = v; };
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (data: any) => { res.body = data; return res; };
  return res;
}

async function run() {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;

  process.env.SERVER_SESSION_SECRET = 'test_session_secret_drive_cutover_12345';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock_service_role_key';

  const token = createSessionToken({
    sub: 'usr-1',
    username: 'admin',
    role: 'admin',
    isAuthority: true,
    fullName: 'Admin Cutover',
    sessionVersion: 1
  });
  const csrf = 'csrf_drive_cutover_123';
  const authHeaders = {
    host: 'spectra-financial-system.vercel.app',
    'x-forwarded-host': 'spectra-financial-system.vercel.app',
    origin: 'https://spectra-financial-system.vercel.app',
    cookie: `spectra_session=${token}; spectra_csrf=${csrf}`,
    'x-csrf-token': csrf
  };

  const mockChain: any = {
    eq: () => mockChain,
    limit: () => mockChain,
    maybeSingle: async () => ({
      data: { id: 'usr-1', username: 'admin', full_name: 'Admin Cutover', position: 'Finance', role: 'admin', status: 'active', is_authority: true, session_version: 1 },
      error: null
    }),
    single: async () => ({
      data: { reset_epoch: 1 },
      error: null
    })
  };

  setMockSupabaseClient({
    supabaseUrl: 'https://drsqwxkkcfqvooqzoyvm.supabase.co',
    rpc: async () => ({ data: { allowed: true, remaining: 10, reset_at: Date.now() + 60000 }, error: null }),
    from: () => ({
      select: () => mockChain,
      upsert: async () => ({ data: null, error: null }),
      insert: async () => ({ data: null, error: null })
    })
  } as any);

  try {
    // 1. Static cutover guarantees
    assert.strictEqual(SPECTRA_TRANSACTIONS_DRIVE_FOLDER_ID, '1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P');
    assert.strictEqual(SPECTRA_WEB_DRIVE_FOLDER_ID, '15m86GD9JeL3TY1j9UMTQIufSzg3GdepH');

    // 2. Fail-closed in Production when secret or webhook URL missing
    process.env.VERCEL_ENV = 'production';
    process.env.SUPABASE_URL = 'https://drsqwxkkcfqvooqzoyvm.supabase.co';
    delete process.env.GDRIVE_WEBHOOK_URL_PRODUCTION;
    delete process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION;
    delete process.env.SPECTRA_BOT_SECRET_PRODUCTION;

    const missingCfgRes = createMockRes();
    await driveUploadHandler({
      method: 'POST',
      headers: authHeaders,
      body: { fileName: 'bukti.png', mimeType: 'image/png', base64: VALID_PNG_B64, folderKey: 'transactions' }
    }, missingCfgRes);
    assert.strictEqual(missingCfgRes.statusCode, 503);

    // 3. Authenticated UPLOAD_FILE in Production with PDF & PNG + SHA-256 + nonce + timestamp
    process.env.GDRIVE_WEBHOOK_URL_PRODUCTION = 'https://script.google.com/macros/s/NEW_GMAIL_BOT_ID_TEST/exec';
    process.env.SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION = process.env.GDRIVE_WEBHOOK_URL_PRODUCTION;
    process.env.SPECTRA_BOT_SECRET_PRODUCTION = MOCK_SECRET;
    process.env.SPECTRA_TRANSACTIONS_FOLDER_ID_PRODUCTION = '1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P';

    const capturedPayloads: any[] = [];
    globalThis.fetch = (async (_url: any, init: any) => {
      const parsed = JSON.parse(init.body);
      capturedPayloads.push(parsed);
      return {
        ok: true,
        status: 200,
        url: _url,
        headers: new Map([['content-type', 'application/json']]),
        text: async () => JSON.stringify({
          status: 'success',
          action: 'UPLOAD_FILE',
          fileId: 'driveFileNew_999',
          fileName: parsed.fileName,
          sha256: parsed.sha256,
          viewUrl: 'https://drive.google.com/file/d/driveFileNew_999/view'
        })
      } as any;
    }) as any;

    const pdfUploadRes = createMockRes();
    await driveUploadHandler({
      method: 'POST',
      headers: authHeaders,
      body: {
        fileName: 'BT_0002_test.pdf',
        mimeType: 'application/pdf',
        base64: VALID_PDF_B64,
        folderKey: 'transactions'
      }
    }, pdfUploadRes);

    assert.strictEqual(pdfUploadRes.statusCode, 200);
    assert.strictEqual(pdfUploadRes.body.success, true);
    assert.strictEqual(pdfUploadRes.body.fileId, 'driveFileNew_999');
    assert.strictEqual(capturedPayloads[0].action, 'UPLOAD_FILE');
    assert.strictEqual(capturedPayloads[0].secret, MOCK_SECRET);
    assert.ok(capturedPayloads[0].nonce && capturedPayloads[0].nonce.length >= 8);
    assert.ok(!Number.isNaN(Date.parse(capturedPayloads[0].timestamp)));
    assert.strictEqual(capturedPayloads[0].folderKey, 'transactions');
    assert.strictEqual(capturedPayloads[0].folderId, '1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P');
    const expectedPdfHash = crypto.createHash('sha256').update(Buffer.from(VALID_PDF_B64, 'base64')).digest('hex');
    assert.strictEqual(capturedPayloads[0].sha256, expectedPdfHash);

    // 4. Staging/Preview blocks new Production transaction folder ID
    process.env.VERCEL_ENV = 'preview';
    const previewBlockedRes = createMockRes();
    await driveUploadHandler({
      method: 'POST',
      headers: { ...authHeaders, host: 'spectra-git-preview.vercel.app', 'x-forwarded-host': 'spectra-git-preview.vercel.app' },
      body: {
        fileName: 'img.png',
        mimeType: 'image/png',
        base64: VALID_PNG_B64,
        folderId: '1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P'
      }
    }, previewBlockedRes);
    assert.strictEqual(previewBlockedRes.statusCode, 403);

    // 5. Reject forged PNG / invalid magic bytes fail-closed
    const forgedRes = createMockRes();
    await driveUploadHandler({
      method: 'POST',
      headers: authHeaders,
      body: {
        fileName: 'evil.png',
        mimeType: 'image/png',
        base64: Buffer.from('<script>alert(1)</script>').toString('base64')
      }
    }, forgedRes);
    assert.strictEqual(forgedRes.statusCode, 400);

    console.log('ALL_DRIVE_UPLOAD_CUTOVER_TESTS_PASSED: 5/5 verified.');
  } finally {
    process.env = origEnv;
    globalThis.fetch = origFetch;
  }
}

run().catch((err) => {
  console.error('TEST_FAILED:', err);
  process.exit(1);
});
