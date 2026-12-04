import fs from 'fs';
import path from 'path';

const userHome = process.env.USERPROFILE || process.env.HOME || '';
const configPath = path.join(userHome, '.gemini', 'config', 'mcp_config.json');

if (!fs.existsSync(configPath)) {
  console.error('mcp_config.json not found');
  process.exit(1);
}

const mcpConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const auth = mcpConfig.mcpServers?.['supabase']?.headers?.Authorization;

if (!auth) {
  console.error('Authorization header for supabase not found');
  process.exit(1);
}

const PROD_REF = 'drsqwxkkcfqvooqzoyvm';

async function run() {
  console.log('=== VERIFIKASI SUPABASE PRODUCTION (READ-ONLY) ===\n');

  // 1. Periksa fungsi RPC di pg_proc
  const rpcQuery = `
    SELECT 
      p.proname,
      pg_get_function_arguments(p.oid) as args,
      pg_get_function_result(p.oid) as return_type,
      p.prosecdef as security_definer
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' 
      AND p.proname IN ('reset_spectra_system', 'restore_spectra_from_snapshot')
    ORDER BY p.proname;
  `;

  const rpcRes = await fetch(`https://api.supabase.com/v1/projects/${PROD_REF}/database/query`, {
    method: 'POST',
    headers: { 'Authorization': auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: rpcQuery })
  });

  const rpcData = await rpcRes.json();
  console.log('1. Fungsi RPC Terdaftar di Production:', JSON.stringify(rpcData, null, 2));

  // 2. Periksa Hak Akses (Privileges) RPC
  const privQuery = `
    SELECT routine_name, grantee, privilege_type
    FROM information_schema.routine_privileges
    WHERE specific_schema = 'public'
      AND routine_name IN ('reset_spectra_system', 'restore_spectra_from_snapshot')
    ORDER BY routine_name, grantee;
  `;

  const privRes = await fetch(`https://api.supabase.com/v1/projects/${PROD_REF}/database/query`, {
    method: 'POST',
    headers: { 'Authorization': auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: privQuery })
  });

  const privData = await privRes.json();
  console.log('\n2. Hak Akses (Privileges) RPC:', JSON.stringify(privData, null, 2));

  // 3. Periksa Jumlah COA Akun (Wajib 76 Akun Utuh)
  const coaQuery = `
    SELECT count(*) as total_accounts FROM public.accounts;
  `;
  const coaRes = await fetch(`https://api.supabase.com/v1/projects/${PROD_REF}/database/query`, {
    method: 'POST',
    headers: { 'Authorization': auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: coaQuery })
  });
  const coaData = await coaRes.json();
  console.log('\n3. Jumlah Akun COA di Production:', JSON.stringify(coaData, null, 2));

  // 4. Periksa Tidak Adanya Tabel system_backups (Free Tier Integrity)
  const tableQuery = `
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'system_backups';
  `;
  const tableRes = await fetch(`https://api.supabase.com/v1/projects/${PROD_REF}/database/query`, {
    method: 'POST',
    headers: { 'Authorization': auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: tableQuery })
  });
  const tableData = await tableRes.json();
  console.log('\n4. Cek Tabel system_backups (Harus Kosong/Tidak Ada):', JSON.stringify(tableData, null, 2));
}

run().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
