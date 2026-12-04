/**
 * SPECTRA — Recovery, Monitoring, and Fail-Closed Health Check Verification Suite
 *
 * Pengujian lokal terisolasi (tanpa mutasi Production, tanpa redeploy):
 * 1. /api/system/health: Wajib token Bearer (401 jika kosong/salah), fail-closed (503 jika secret tidak disetel).
 * 2. /api/system/health: Mengembalikan 503 (bukan 200 statis) saat database unreachable/paused/ENOTFOUND atau query error.
 * 3. /api/system/health: Mengembalikan 200 (database: 'reachable') saat query read-only SELECT id LIMIT 1 sukses; tanpa kebocoran secret.
 * 4. /api/system/status: Menyatakan databaseCheck.verified = false (jujur, tidak mengklaim DB sehat secara statis).
 * 5. /api/auth/login: Mengembalikan 503 (bukan 429) saat rate-limiter/DB gagal (isRpcFailure = true / database paused).
 * 6. .github/workflows/supabase-health-monitor.yml: Memastikan pemisahan job Production/Staging, interval konservatif, tanpa credential hardcoded.
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

process.env.VERCEL = '1';
process.env.VERCEL_ENV = 'production';
process.env.NODE_ENV = 'production';
process.env.SERVER_SESSION_SECRET = 'TEST_SESSION_SECRET_AT_LEAST_32_CHARS_LONG_123456';
process.env.SUPABASE_URL = 'https://drsqwxkkcfqvooqzoyvm.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'TEST_FAKE_SERVICE_ROLE_KEY_DO_NOT_LEAK';
const TEST_MONITOR_SECRET = 'TEST_MONITOR_HEALTH_SECRET_SECURE_32CHARS';

import systemRouter from '../api/system.ts';
import authRouter from '../api/auth.ts';
import { setMockSupabaseClient } from '../api/_lib/supabaseServer.ts';

console.log('=== SPECTRA RECOVERY & MONITORING VERIFICATION SUITE ===\n');

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  let bodyStr = '';
  for await (const chunk of req) bodyStr += chunk;
  let body: any = {};
  if (bodyStr) {
    try { body = JSON.parse(bodyStr); } catch { body = bodyStr; }
  }
  (req as any).query = Object.fromEntries(parsedUrl.searchParams.entries());
  (req as any).body = body;

  (res as any).status = function (code: number) {
    res.statusCode = code;
    return res;
  };
  (res as any).json = function (data: any) {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
    return res;
  };

  if (parsedUrl.pathname.startsWith('/api/system')) {
    await systemRouter(req, res);
  } else if (parsedUrl.pathname.startsWith('/api/auth')) {
    await authRouter(req, res);
  } else {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
const port = (server.address() as any).port;
const baseUrl = `http://127.0.0.1:${port}`;

let passed = 0;
let total = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  } catch (err: any) {
    console.error(`[FAIL] ${name}:`, err?.message || err);
    process.exitCode = 1;
  }
}

try {
  // Test 1: Unconfigured MONITOR_HEALTH_SECRET -> 503 Fail-Closed
  await test('Health endpoint fails closed (503) when MONITOR_HEALTH_SECRET is unset', async () => {
    delete process.env.MONITOR_HEALTH_SECRET;
    delete process.env.CRON_SECRET;
    const res = await fetch(`${baseUrl}/api/system/health`);
    const data = await res.json();
    assert.strictEqual(res.status, 503);
    assert.strictEqual(data.status, 'misconfigured');
    assert.strictEqual(data.database, 'unverified');
  });

  // Test 2: Missing / Wrong Bearer token -> 401 Unauthorized
  await test('Health endpoint rejects missing or wrong Bearer token (401)', async () => {
    process.env.MONITOR_HEALTH_SECRET = TEST_MONITOR_SECRET;

    const resNoAuth = await fetch(`${baseUrl}/api/system/health`);
    assert.strictEqual(resNoAuth.status, 401);

    const resBadAuth = await fetch(`${baseUrl}/api/system/health`, {
      headers: { Authorization: 'Bearer WRONG_TOKEN_ATTEMPT' }
    });
    assert.strictEqual(resBadAuth.status, 401);
  });

  // Test 3: Method Allowlist (POST /api/system/health -> 405)
  await test('Health endpoint rejects POST with 405 Method Not Allowed', async () => {
    const res = await fetch(`${baseUrl}/api/system/health`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TEST_MONITOR_SECRET}` }
    });
    assert.strictEqual(res.status, 405);
  });

  // Test 4: Paused/Unreachable DB simulation (ENOTFOUND) -> 503 (NOT static 200!)
  await test('Health endpoint returns 503 when database is PAUSED / ENOTFOUND', async () => {
    setMockSupabaseClient({
      from: () => ({
        select: () => ({
          limit: async () => {
            throw new Error('TypeError: fetch failed (getaddrinfo ENOTFOUND drsqwxkkcfqvooqzoyvm.supabase.co)');
          }
        })
      })
    });

    const res = await fetch(`${baseUrl}/api/system/health`, {
      headers: { Authorization: `Bearer ${TEST_MONITOR_SECRET}` }
    });
    const text = await res.text();
    const data = JSON.parse(text);
    assert.strictEqual(res.status, 503);
    assert.strictEqual(data.status, 'unhealthy');
    assert.strictEqual(data.database, 'unreachable');
    assert.strictEqual(data.errorCode, 'DATABASE_PAUSED_OR_UNREACHABLE');
    assert.strictEqual(text.includes(process.env.SUPABASE_SERVICE_ROLE_KEY!), false, 'Must never leak service_role key');
    assert.strictEqual(text.includes(TEST_MONITOR_SECRET), false, 'Must never leak monitor secret');
  });

  // Test 5: PostgREST / DB Query error -> 503
  await test('Health endpoint returns 503 when PostgreSQL query returns error', async () => {
    setMockSupabaseClient({
      from: () => ({
        select: () => ({
          limit: async () => ({ data: null, error: { message: 'connection refused' } })
        })
      })
    });

    const res = await fetch(`${baseUrl}/api/system/health`, {
      headers: { Authorization: `Bearer ${TEST_MONITOR_SECRET}` }
    });
    const data = await res.json();
    assert.strictEqual(res.status, 503);
    assert.strictEqual(data.errorCode, 'DATABASE_QUERY_FAILED');
  });

  // Test 6: Healthy Read-Only Query -> 200 OK with verified read-only probe
  await test('Health endpoint returns 200 ONLY when read-only SELECT id LIMIT 1 succeeds', async () => {
    let selectedCols = '';
    let limitArg = 0;
    let mutated = false;

    setMockSupabaseClient({
      from: (table: string) => {
        assert.strictEqual(table, 'accounts');
        return {
          select: (cols: string) => {
            selectedCols = cols;
            return {
              limit: async (n: number) => {
                limitArg = n;
                return { data: [{ id: 'acc-10001' }], error: null };
              }
            };
          },
          insert: () => { mutated = true; },
          update: () => { mutated = true; },
          delete: () => { mutated = true; }
        };
      }
    });

    const res = await fetch(`${baseUrl}/api/system/health`, {
      headers: { Authorization: `Bearer ${TEST_MONITOR_SECRET}` }
    });
    const text = await res.text();
    const data = JSON.parse(text);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.status, 'healthy');
    assert.strictEqual(data.database, 'reachable');
    assert.strictEqual(data.mode, 'read_only_probe');
    assert.strictEqual(selectedCols, 'id');
    assert.strictEqual(limitArg, 1);
    assert.strictEqual(mutated, false, 'Health check must NEVER perform DB writes');
    assert.strictEqual(text.includes(process.env.SUPABASE_SERVICE_ROLE_KEY!), false);
  });

  // Test 7: /api/system/status honestly reports databaseCheck.verified === false
  await test('Status endpoint explicitly states databaseCheck.verified is false', async () => {
    const res = await fetch(`${baseUrl}/api/system/status`);
    const data = await res.json();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(data.databaseCheck?.verified, false);
    assert.strictEqual(data.endpoints?.health, '/api/system/health');
  });

  // Test 8: Login returns 503 (not 429) when Supabase rate-limiter RPC fails / DB paused
  await test('Login returns 503 DATABASE_UNAVAILABLE (not 429) when Supabase RPC is unreachable', async () => {
    setMockSupabaseClient({
      rpc: async () => ({ data: null, error: { message: 'FetchError: ENOTFOUND drsqwxkkcfqvooqzoyvm.supabase.co' } })
    });

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'dummy_password' })
    });
    const data = await res.json();
    assert.strictEqual(res.status, 503, `Expected 503 when DB unreachable, got ${res.status}`);
    assert.strictEqual(data.errorCode, 'DATABASE_UNAVAILABLE');
  });

  // Test 9: GitHub Actions workflow validation
  await test('Monitoring workflow enforces separated jobs, conservative cron, auth header, and honest docs', () => {
    const wfPath = path.resolve(process.cwd(), '.github/workflows/supabase-health-monitor.yml');
    assert.ok(fs.existsSync(wfPath), 'Workflow file must exist');
    const yml = fs.readFileSync(wfPath, 'utf8');
    assert.ok(yml.includes("cron: '17 0,12 * * *'"), 'Must use conservative 12h interval');
    assert.ok(yml.includes('monitor-production:'), 'Must have dedicated production job');
    assert.ok(yml.includes('monitor-staging:'), 'Must have isolated staging job');
    assert.ok(yml.includes('secrets.MONITOR_HEALTH_SECRET'), 'Must authenticate using secret');
    assert.ok(yml.includes('TIDAK MENJAMIN'), 'Must honestly document Free-Tier auto-pause limitation');
    assert.strictEqual(yml.includes('eyJhbGci'), false, 'Must not contain hardcoded JWT/keys');
  });
} finally {
  server.close();
}

console.log(`\n=== SUMMARY: ${passed}/${total} TESTS PASSED ===`);
