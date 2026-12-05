/**
 * Targeted Acceptance Tests for Groq Free Tier Quota & Offline Fallback:
 * 1. Normal single scan executes 1 /chat/completions request (models list cached across scans).
 * 2. Upstream Groq HTTP 429 propagates Retry-After + clear user fallback message (no retry loop).
 * 3. Per-model RPM quota exhaustion (GROQ_RPM_LIMIT) triggers 429 quotaScope='rpm'.
 * 4. Per-model RPD daily quota exhaustion (GROQ_RPD_LIMIT) triggers 429 quotaScope='rpd'.
 * 5. Timeout returns 504 GROQ_TIMEOUT cleanly without extra model retries.
 * 6. Frontend pipeline caches identical image checksum per user scope (zero duplicate API calls),
 *    never shares across distinct user scopes, and falls back to OCR / Input Manual when Groq 429/offline.
 * 7. Deterministic Jurnal Otomatis produces balanced Debit=Credit journal without Groq.
 */

import assert from 'node:assert';
import scanReceiptHandler, {
  resetGroqModelDiscoveryCacheForTest,
  parseRetryAfterSeconds
} from '../api/scan-receipt.js';
import { createSessionToken } from '../api/_lib/auth.js';
import { setMockSupabaseClient } from '../api/_lib/supabaseServer.js';
import {
  extractTransactionFromFile,
  buildManualFallbackResult,
  ensureSuggestedJournalWithAutoCreatedAccounts,
  clearExtractionCache
} from '../src/services/autoRecordService.js';
import { defaultAccounts } from '../src/data/defaultAccounts.js';

const PNG_1X1_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const VALID_PNG_URI = `data:image/png;base64,${PNG_1X1_B64}`;

function createMockRes() {
  const res: any = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k: string, v: any) => { res.headers[k] = v; };
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (data: any) => { res.body = data; return res; };
  res.end = () => res;
  return res;
}

async function run() {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;

  process.env.SERVER_SESSION_SECRET = 'groq_test_session_secret_1234567890';
  process.env.SUPABASE_URL = 'https://xaafjvmdjdlfqdrljjlr.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock_srv_key';
  process.env.GROQ_API_KEY = 'gsk_mock_free_tier_key_for_test_only';

  const token = createSessionToken({
    sub: 'usr-groq-test',
    username: 'finance1',
    role: 'admin',
    isAuthority: true,
    fullName: 'Finance Test',
    sessionVersion: 1
  });

  const baseHeaders = {
    origin: 'http://127.0.0.1:4173',
    cookie: `spectra_session=${token}`
  };

  try {
    // Prepare stateful mock RPC counters for RPM / RPD
    const rateCounters = new Map<string, number>();
    const makeMockSupabase = () => ({
      from: () => ({
        select: () => ({
          eq: () => ({
            limit: async () => ({
              data: [{ id: 'usr-groq-test', status: 'active', session_version: 1 }],
              error: null
            })
          })
        })
      }),
      rpc: async (_fn: string, params: { p_key: string; p_limit: number; p_window_ms: number }) => {
        const nextCount = (rateCounters.get(params.p_key) || 0) + 1;
        rateCounters.set(params.p_key, nextCount);
        const allowed = nextCount <= params.p_limit;
        return {
          data: {
            allowed,
            remaining: Math.max(0, params.p_limit - nextCount),
            reset_at: Date.now() + params.p_window_ms
          },
          error: null
        };
      }
    });

    setMockSupabaseClient(makeMockSupabase() as any);
    resetGroqModelDiscoveryCacheForTest();
    process.env.GROQ_RPM_LIMIT = '10';
    process.env.GROQ_RPD_LIMIT = '100';

    // 1. Test Retry-After parser
    assert.strictEqual(parseRetryAfterSeconds('45'), 45);
    assert.strictEqual(parseRetryAfterSeconds('1m15s'), 75);

    // 2. Test normal scan: discovery cached across calls -> 2nd scan does NOT call /models!
    let modelsCalls = 0;
    let chatCalls = 0;
    globalThis.fetch = (async (url: any) => {
      const sUrl = String(url);
      if (sUrl.includes('/openai/v1/models')) {
        modelsCalls++;
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: [{ id: 'qwen/qwen3.8-27b' }] })
        } as any;
      }
      if (sUrl.includes('/openai/v1/chat/completions')) {
        chatCalls++;
        return {
          ok: true,
          status: 200,
          headers: new Map([['x-ratelimit-remaining-requests', '9'], ['x-ratelimit-limit-requests', '10']]),
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  detected_type: 'nota_pembelian',
                  seller_or_recipient: 'Toko Baut Uji',
                  declared_grand_total: 100000,
                  extracted_items: [
                    { name: 'Baut 12', quantity: 10, unit_price: 10000, total_price: 100000, confidence: 95 }
                  ]
                })
              }
            }]
          })
        } as any;
      }
      throw new Error(`Unexpected fetch: ${sUrl}`);
    }) as any;

    const res1 = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI, posCode: 'A' } }, res1);
    assert.strictEqual(res1.statusCode, 200);
    assert.strictEqual(res1.body.data.sourceEngine, 'groq_vision');

    const res2 = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI, posCode: 'A' } }, res2);
    assert.strictEqual(res2.statusCode, 200);
    assert.strictEqual(modelsCalls, 1, 'Model list discovery MUST be cached across scans');
    assert.strictEqual(chatCalls, 2, 'Exactly 1 chat completion call per scan');
    console.log('[PASS] 1-2. Normal request & /models discovery cache (1 call/scan) verified');

    // 3. Upstream Groq HTTP 429 + Retry-After -> zero retry loops
    let upstream429Count = 0;
    globalThis.fetch = (async () => {
      upstream429Count++;
      return {
        ok: false,
        status: 429,
        headers: new Map([['retry-after', '37']]),
        text: async () => 'Rate limit reached: requests per minute (RPM) exceeded'
      } as any;
    }) as any;

    const res429 = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI, posCode: 'A' } }, res429);
    assert.strictEqual(res429.statusCode, 429);
    assert.strictEqual(res429.headers['Retry-After'], '37');
    assert.strictEqual(res429.body.quotaScope, 'rpm');
    assert.strictEqual(res429.body.fallbackSuggested, 'tesseract_ocr');
    assert.strictEqual(upstream429Count, 1, 'Must NOT loop retries on 429');
    console.log('[PASS] 3. Upstream Groq HTTP 429 & Retry-After handled without retry loop');

    // 4. Local RPM Quota Exhaustion (GROQ_RPM_LIMIT)
    rateCounters.clear();
    process.env.GROQ_RPM_LIMIT = '1';
    process.env.GROQ_RPD_LIMIT = '100';
    globalThis.fetch = (async () => ({
      ok: true,
      status: 200,
      headers: new Map(),
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ declared_grand_total: 50000, extracted_items: [{ name: 'ATK', unit_price: 50000, quantity: 1, total_price: 50000 }] }) } }]
      })
    })) as any;

    const rpmOk = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI } }, rpmOk);
    assert.strictEqual(rpmOk.statusCode, 200);

    const rpmBlocked = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI } }, rpmBlocked);
    assert.strictEqual(rpmBlocked.statusCode, 429);
    assert.strictEqual(rpmBlocked.body.errorCode, 'GROQ_RPM_LIMIT');
    assert.strictEqual(rpmBlocked.body.quotaScope, 'rpm');
    console.log('[PASS] 4. Per-model RPM limit distinguished cleanly (GROQ_RPM_LIMIT)');

    // 5. Local Daily RPD Quota Exhaustion (GROQ_RPD_LIMIT)
    rateCounters.clear();
    process.env.GROQ_RPM_LIMIT = '10';
    process.env.GROQ_RPD_LIMIT = '1';
    const rpdOk = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI } }, rpdOk);
    assert.strictEqual(rpdOk.statusCode, 200);

    const rpdBlocked = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI } }, rpdBlocked);
    assert.strictEqual(rpdBlocked.statusCode, 429);
    assert.strictEqual(rpdBlocked.body.errorCode, 'GROQ_RPD_LIMIT');
    assert.strictEqual(rpdBlocked.body.quotaScope, 'rpd');
    console.log('[PASS] 5. Daily RPD limit distinguished cleanly (GROQ_RPD_LIMIT)');

    // 6. Timeout returns 504 GROQ_TIMEOUT cleanly without retrying
    rateCounters.clear();
    process.env.GROQ_RPD_LIMIT = '100';
    let timeoutFetchCalls = 0;
    globalThis.fetch = (async () => {
      timeoutFetchCalls++;
      const err: any = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    }) as any;

    const timeoutRes = createMockRes();
    await scanReceiptHandler({ method: 'POST', headers: baseHeaders, body: { image: VALID_PNG_URI } }, timeoutRes);
    assert.strictEqual(timeoutRes.statusCode, 504);
    assert.strictEqual(timeoutRes.body.errorCode, 'GROQ_TIMEOUT');
    assert.strictEqual(timeoutFetchCalls, 1);
    console.log('[PASS] 6. Groq timeout handled fail-safe with 504 GROQ_TIMEOUT');

    // 7. Frontend Scoped Checksum Cache (no duplicate call for userA; isolated from userB) + 429 OCR fallback
    clearExtractionCache();
    let frontendFetchCount = 0;
    globalThis.fetch = (async () => {
      frontendFetchCount++;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            detectedType: 'nota_pembelian',
            sellerOrRecipient: 'PT Supplier',
            extractedItems: [{ id: 'it-1', name: 'Kabel Power', unitPrice: 120000, quantity: 1, unit: 'roll', totalPrice: 120000, confidence: 95 }],
            declaredGrandTotal: 120000,
            calculatedSum: 120000,
            mathDiscrepancy: false,
            sourceEngine: 'groq_vision'
          }
        })
      } as any;
    }) as any;

    const f1 = await extractTransactionFromFile({
      fileDataUri: VALID_PNG_URI,
      fileName: 'nota.png',
      posCode: 'A',
      userDescription: 'Beli Kabel',
      accounts: defaultAccounts,
      userScope: 'userA'
    });
    const f2 = await extractTransactionFromFile({
      fileDataUri: VALID_PNG_URI,
      fileName: 'nota.png',
      posCode: 'A',
      userDescription: 'Beli Kabel',
      accounts: defaultAccounts,
      userScope: 'userA'
    });
    assert.strictEqual(f1.sourceEngine, 'groq_vision');
    assert.strictEqual(f2.fromCache, true);
    assert.strictEqual(frontendFetchCount, 1, 'Duplicate scan on identical image must hit user-scoped cache');

    const fUserB = await extractTransactionFromFile({
      fileDataUri: VALID_PNG_URI,
      fileName: 'nota.png',
      posCode: 'A',
      userDescription: 'Beli Kabel',
      accounts: defaultAccounts,
      userScope: 'userB'
    });
    assert.strictEqual(Boolean(fUserB.fromCache), false, 'Cache MUST NOT be shared between distinct users');
    assert.strictEqual(frontendFetchCount, 2);

    // Force 429 -> falls back smoothly to OCR / manual without crash
    clearExtractionCache();
    globalThis.fetch = (async () => ({
      ok: false,
      status: 429,
      headers: new Map([['Retry-After', '40']]),
      json: async () => ({
        success: false,
        errorCode: 'GROQ_RPD_LIMIT',
        retryAfterSec: 40,
        error: 'Kuota AI sementara mencapai batas. Anda tetap dapat melanjutkan menggunakan OCR Lokal atau Input Manual.'
      })
    })) as any;

    const fFallback = await extractTransactionFromFile({
      fileDataUri: VALID_PNG_URI,
      fileName: 'nota2.png',
      posCode: 'A',
      userDescription: 'Nota Cadangan',
      accounts: defaultAccounts,
      userScope: 'userA'
    });
    assert.strictEqual(fFallback.quotaLimited, true);
    assert.strictEqual(fFallback.retryAfterSec, 40);
    assert.ok(fFallback.fallbackNotice?.includes('OCR Lokal atau Input Manual'));
    assert.ok(fFallback.sourceEngine === 'tesseract_ocr' || fFallback.sourceEngine === 'manual_input');

    // 8. Input Manual + Deterministic Jurnal Otomatis without Groq
    const manualRes = buildManualFallbackResult('Pembelian Solar Genset');
    assert.strictEqual(manualRes.sourceEngine, 'manual_input');
    manualRes.extractedItems[0].unitPrice = 300000;
    manualRes.extractedItems[0].quantity = 2;
    manualRes.extractedItems[0].totalPrice = 600000;

    const journalLines = ensureSuggestedJournalWithAutoCreatedAccounts(
      manualRes.extractedItems,
      'A',
      defaultAccounts,
      'Pembelian Solar Genset'
    );
    const totalDebit = journalLines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = journalLines.reduce((s, l) => s + l.credit, 0);
    assert.strictEqual(totalDebit, 600000);
    assert.strictEqual(totalCredit, 600000);
    assert.strictEqual(totalDebit, totalCredit);
    console.log('[PASS] 7-8. Scoped checksum cache, 429 fallback, Input Manual & balanced Jurnal Otomatis verified');

    console.log('\nALL_GROQ_FREETIER_AND_OCR_TESTS_PASSED: 8/8 cases verified.');
  } finally {
    process.env = origEnv;
    globalThis.fetch = origFetch;
  }
}

run().catch((err) => {
  console.error('GROQ_TEST_FAILED:', err);
  process.exit(1);
});
