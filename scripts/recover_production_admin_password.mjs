/**
 * SPECTRA FINANCIAL SYSTEM — LOCAL SECURE PRODUCTION ADMIN PASSWORD RECOVERY
 *
 * KEAMANAN KETAT:
 * - Hanya menargetkan Supabase Production resmi (`drsqwxkkcfqvooqzoyvm.supabase.co`).
 * - Menggunakan algoritma resmi backend (`hashPassword` & `verifyPassword` Argon2id dari `api/_lib/hash.ts`).
 * - Memperbarui akun administrator eksisting (`usr-prod-admin-01` / username `admin`) tanpa membuat duplikat,
 *   tanpa mengubah role/is_authority/status, dan tanpa menyentuh tabel akuntansi maupun IMS.
 * - Kredensial dan password baru HANYA dibaca melalui terminal TTY interaktif yang dimasking (`*`)
 *   dan tidak pernah dicetak ke log atau disimpan di file.
 */

import { fileURLToPath } from 'url';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { hashPassword, verifyPassword } from '../api/_lib/hash.ts';

export const EXPECTED_PRODUCTION_HOSTNAME = 'drsqwxkkcfqvooqzoyvm.supabase.co';
export const FORBIDDEN_STAGING_HOSTNAME = 'xaafjvmdjdlfqdrljjlr.supabase.co';
export const TARGET_PROD_ADMIN_ID = 'usr-prod-admin-01';
export const TARGET_PROD_ADMIN_USERNAME = 'admin';
export const TARGET_PROD_ADMIN_ROLE = 'admin';
export const PRODUCTION_LOGIN_ENDPOINT = 'https://spectra-financial-system.vercel.app/api/auth/login';

export function validateProductionSupabaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('[URL TIDAK VALID] SUPABASE_URL wajib berupa string.');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('[URL TIDAK VALID] Format URL Supabase tidak valid.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('[KEAMANAN DITOLAK] Protocol URL wajib HTTPS.');
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('[KEAMANAN DITOLAK] URL dilarang memuat kredensial userinfo.');
  }
  if (parsed.port !== '' && parsed.port !== '443') {
    throw new Error('[KEAMANAN DITOLAK] URL dilarang memakai port non-standar.');
  }
  if ((parsed.pathname !== '/' && parsed.pathname !== '') || parsed.search !== '' || parsed.hash !== '') {
    throw new Error('[KEAMANAN DITOLAK] URL dilarang memiliki path/query/fragment tambahan.');
  }

  const host = parsed.hostname.toLowerCase();
  if (host === FORBIDDEN_STAGING_HOSTNAME) {
    throw new Error('[ISOLASI DITOLAK] Hostname Staging ditolak oleh utilitas pemulihan Production.');
  }
  if (host !== EXPECTED_PRODUCTION_HOSTNAME) {
    throw new Error(`[ISOLASI DITOLAK] Hostname target wajib "${EXPECTED_PRODUCTION_HOSTNAME}".`);
  }

  return `https://${EXPECTED_PRODUCTION_HOSTNAME}`;
}

export function validateExistingProdAdminRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('[TARGET DITOLAK] Akun administrator Production tidak ditemukan.');
  }
  if (record.id !== TARGET_PROD_ADMIN_ID || record.username !== TARGET_PROD_ADMIN_USERNAME) {
    throw new Error('[TARGET DITOLAK] ID/username admin Production tidak cocok (duplikat ditolak).');
  }
  if (record.role !== TARGET_PROD_ADMIN_ROLE || record.is_authority !== true) {
    throw new Error('[TARGET DITOLAK] Atribut role/otoritas akun admin tidak valid.');
  }
  if (record.status !== 'active') {
    throw new Error(`[TARGET DITOLAK] Akun admin tidak aktif (status: ${record.status}).`);
  }
  if (typeof record.session_version !== 'number' || record.session_version < 1) {
    throw new Error('[TARGET DITOLAK] session_version akun admin tidak valid.');
  }
  return true;
}

export function promptHiddenInput(query) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      return reject(
        new Error('[KEAMANAN DITOLAK] Input kredensial hanya diizinkan pada terminal TTY interaktif.')
      );
    }

    process.stdout.write(query);
    let value = '';
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');

    const teardown = () => {
      process.stdin.removeListener('data', onData);
      try {
        process.stdin.setRawMode(false);
      } catch {}
      process.stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          teardown();
          process.stdout.write('\n');
          return resolve(value);
        } else if (ch === '\u0003') {
          teardown();
          process.stdout.write('\n[DIBATALKAN]\n');
          process.exit(130);
        } else if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
        } else if (ch >= ' ' && ch <= '~') {
          value += ch;
          process.stdout.write('*');
        }
      }
    };

    process.stdin.on('data', onData);
  });
}

export async function runSelfTest() {
  if (validateProductionSupabaseUrl(`https://${EXPECTED_PRODUCTION_HOSTNAME}`) !== `https://${EXPECTED_PRODUCTION_HOSTNAME}`) {
    throw new Error('Self-test URL valid gagal');
  }
  let rejectedStaging = false;
  try {
    validateProductionSupabaseUrl(`https://${FORBIDDEN_STAGING_HOSTNAME}`);
  } catch {
    rejectedStaging = true;
  }
  if (!rejectedStaging) {
    throw new Error('Self-test isolasi Staging gagal');
  }
  validateExistingProdAdminRecord({
    id: TARGET_PROD_ADMIN_ID,
    username: TARGET_PROD_ADMIN_USERNAME,
    role: 'admin',
    is_authority: true,
    status: 'active',
    session_version: 1
  });
  const sampleHash = await hashPassword('TestSpectra#2026');
  if (!sampleHash.startsWith('$argon2id$')) {
    throw new Error('Self-test hashPassword wajib menghasilkan $argon2id$');
  }
  const verified = await verifyPassword(sampleHash, 'TestSpectra#2026');
  const rejectedWrong = await verifyPassword(sampleHash, 'WrongPass#2026');
  if (!verified || rejectedWrong) {
    throw new Error('Self-test verifyPassword Argon2id gagal');
  }
  console.log('[PASS] Self-test utilitas pemulihan password admin Production lulus (isolasi host, validasi record, Argon2id hash/verify).');
}

export async function executeProductionAdminRecovery() {
  console.log('===============================================================');
  console.log('   SPECTRA — PEMULIHAN PASSWORD ADMIN PRODUCTION (ARGON2ID)');
  console.log('===============================================================');

  const supabaseUrl = validateProductionSupabaseUrl(
    process.env.SUPABASE_URL || `https://${EXPECTED_PRODUCTION_HOSTNAME}`
  );

  let serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!serviceKey) {
    serviceKey = (await promptHiddenInput('Masukkan SUPABASE_SERVICE_ROLE_KEY Production: ')).trim();
  }
  if (!serviceKey || serviceKey.length < 20) {
    throw new Error('[KREDENSIAL DITOLAK] SUPABASE_SERVICE_ROLE_KEY Production tidak valid atau kosong.');
  }

  const sb = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: users, error: fetchErr } = await sb
    .from('system_users')
    .select('id, username, full_name, role, is_authority, status, session_version')
    .eq('username', TARGET_PROD_ADMIN_USERNAME)
    .limit(2);

  if (fetchErr) {
    throw new Error(`[DB ERROR] Gagal membaca system_users: ${fetchErr.message}`);
  }
  if (!users || users.length !== 1) {
    throw new Error(`[INTEGRITAS DITOLAK] Ditemukan ${users?.length || 0} record untuk username "${TARGET_PROD_ADMIN_USERNAME}".`);
  }

  const currentAdmin = users[0];
  validateExistingProdAdminRecord(currentAdmin);

  console.log(`[TARGET VERIFIED] ${currentAdmin.id} (${currentAdmin.username}) | session_version: ${currentAdmin.session_version}`);

  const pass1 = await promptHiddenInput('Masukkan password baru administrator (min. 10 karakter): ');
  if (!pass1 || pass1.length < 10) {
    throw new Error('[VALIDASI GAGAL] Password minimal 10 karakter demi keamanan Production.');
  }
  const pass2 = await promptHiddenInput('Konfirmasi password baru administrator: ');
  if (pass1 !== pass2) {
    throw new Error('[VALIDASI GAGAL] Konfirmasi password tidak cocok.');
  }

  const newHash = await hashPassword(pass1);
  if (!newHash.startsWith('$argon2id$')) {
    throw new Error('[KEAMANAN HASH DITOLAK] Engine wajib menghasilkan hash $argon2id$.');
  }
  if (!(await verifyPassword(newHash, pass1))) {
    throw new Error('[FATAL] Verifikasi lokal hash Argon2id gagal.');
  }

  const nextVersion = currentAdmin.session_version + 1;
  const { data: updated, error: updateErr } = await sb
    .from('system_users')
    .update({
      password_hash: newHash,
      password: null,
      session_version: nextVersion,
      password_changed_at: new Date().toISOString(),
      failed_login_attempts: 0,
      locked_until: null
    })
    .eq('id', TARGET_PROD_ADMIN_ID)
    .eq('username', TARGET_PROD_ADMIN_USERNAME)
    .eq('role', TARGET_PROD_ADMIN_ROLE)
    .eq('is_authority', true)
    .eq('status', 'active')
    .eq('session_version', currentAdmin.session_version)
    .select('id, username, role, session_version, status');

  if (updateErr) {
    throw new Error(`[UPDATE ERROR] Gagal memperbarui password admin Production: ${updateErr.message}`);
  }
  if (!updated || updated.length !== 1) {
    throw new Error('[INTEGRITAS GAGAL] Pembaruan dibatalkan karena concurrency conflict.');
  }

  console.log(`[DB UPDATED] ${updated[0].id} | session_version=${updated[0].session_version} (role & data pembukuan tidak berubah).`);
  console.log('[VERIFY] Menguji login live ke Production...');

  const loginRes = await fetch(PRODUCTION_LOGIN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: TARGET_PROD_ADMIN_USERNAME, password: pass1 })
  });
  const loginJson = await loginRes.json().catch(() => ({}));

  if (loginRes.status === 200 && loginJson?.success === true) {
    console.log('[LOGIN VERIFIED] Login administrator Production via POST /api/auth/login berhasil (HTTP 200).');
  } else {
    throw new Error(`[LOGIN CHECK FAILED] HTTP ${loginRes.status} — ${loginJson?.error || 'Tidak diketahui'}`);
  }
}

const isMain = process.argv[1] && path.resolve(fileURLToPath(import.meta.url)).toLowerCase() === path.resolve(process.argv[1]).toLowerCase();
if (isMain) {
  if (process.argv.includes('--self-test')) {
    runSelfTest().catch((err) => {
      console.error('[SELF-TEST FAILED]', err.message);
      process.exit(1);
    });
  } else {
    executeProductionAdminRecovery().catch((err) => {
      console.error('\n[PEMULIHAN GAGAL]', err.message);
      process.exit(1);
    });
  }
}
