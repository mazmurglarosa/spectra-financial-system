-- =========================================================================================
-- MIGRATION 012 (ALIGNED SECURITY-ONLY): PRODUCTION & STAGING SECURITY LOCKDOWN
-- STATUS: SECURITY-ONLY SQL APPLIED ON STAGING BY ADMIN; PENDING STAGING VERIFICATION BEFORE PROD
--
-- Cakupan Keamanan (Diselaraskan dengan SQL Editor Staging — tanpa DROP INDEX / DELETE rate_limits):
-- 1. Menutup policy permisif "Allow public all on ..." pada 6 tabel SPECTRA:
--    accounts, transactions, contacts, company_settings, activity_logs, system_users.
-- 2. Mencabut seluruh hak tingkat tabel (termasuk TRUNCATE, REFERENCES, TRIGGER) dari
--    role PUBLIC, anon, dan authenticated; hanya mengizinkan service_role (backend API).
-- 3. Mengunci hak EXECUTE pada RPC SECURITY DEFINER sync_push_atomic & post_transaction_atomic
--    (mencabut PUBLIC, anon, authenticated, dan authenticator; hanya service_role).
-- 4. Tidak menyentuh tabel IMS Document Control (documents, document_templates, master_codes)
--    maupun fungsi trigger handle_updated_at() dan event trigger rls_auto_enable().
-- 5. Dibungkus transaksi BEGIN ... COMMIT agar atomik (All-or-Nothing) dan idempoten.
-- =========================================================================================

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';

-- A. KUNCI RLS & HAK TINGKAT TABEL KHUSUS 6 TABEL SPECTRA (TIDAK MENYENTUH TABEL IMS)
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_users ENABLE ROW LEVEL SECURITY;

-- Hapus policy permisif lama
DROP POLICY IF EXISTS "Allow public all on accounts" ON public.accounts;
DROP POLICY IF EXISTS "Allow public all on transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow public all on contacts" ON public.contacts;
DROP POLICY IF EXISTS "Allow public all on company_settings" ON public.company_settings;
DROP POLICY IF EXISTS "Allow public all on activity_logs" ON public.activity_logs;
DROP POLICY IF EXISTS "Allow public all on system_users" ON public.system_users;

-- Policy akses penuh hanya untuk backend Vercel (service_role)
DROP POLICY IF EXISTS "Service Role Full Accounts" ON public.accounts;
CREATE POLICY "Service Role Full Accounts" ON public.accounts FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role Full Transactions" ON public.transactions;
CREATE POLICY "Service Role Full Transactions" ON public.transactions FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role Full Contacts" ON public.contacts;
CREATE POLICY "Service Role Full Contacts" ON public.contacts FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role Full Settings" ON public.company_settings;
CREATE POLICY "Service Role Full Settings" ON public.company_settings FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role Full Logs" ON public.activity_logs;
CREATE POLICY "Service Role Full Logs" ON public.activity_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service Role Full System Users" ON public.system_users;
CREATE POLICY "Service Role Full System Users" ON public.system_users FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Policy penolakan eksplisit untuk role anon dan authenticated
DROP POLICY IF EXISTS "Deny anon accounts" ON public.accounts;
CREATE POLICY "Deny anon accounts" ON public.accounts FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "Deny authenticated accounts" ON public.accounts;
CREATE POLICY "Deny authenticated accounts" ON public.accounts FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon transactions" ON public.transactions;
CREATE POLICY "Deny anon transactions" ON public.transactions FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "Deny authenticated transactions" ON public.transactions;
CREATE POLICY "Deny authenticated transactions" ON public.transactions FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon contacts" ON public.contacts;
CREATE POLICY "Deny anon contacts" ON public.contacts FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "Deny authenticated contacts" ON public.contacts;
CREATE POLICY "Deny authenticated contacts" ON public.contacts FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon settings" ON public.company_settings;
CREATE POLICY "Deny anon settings" ON public.company_settings FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "Deny authenticated settings" ON public.company_settings;
CREATE POLICY "Deny authenticated settings" ON public.company_settings FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon logs" ON public.activity_logs;
CREATE POLICY "Deny anon logs" ON public.activity_logs FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "Deny authenticated logs" ON public.activity_logs;
CREATE POLICY "Deny authenticated logs" ON public.activity_logs FOR ALL TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon access on system_users" ON public.system_users;
CREATE POLICY "Deny anon access on system_users" ON public.system_users FOR ALL TO anon USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "Deny authenticated access on system_users" ON public.system_users;
CREATE POLICY "Deny authenticated access on system_users" ON public.system_users FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- Defense-in-depth: Cabut hak tingkat tabel (termasuk TRUNCATE, REFERENCES, TRIGGER) dari PUBLIC, anon, authenticated
REVOKE ALL ON TABLE public.accounts, public.transactions, public.contacts, public.company_settings, public.activity_logs, public.system_users FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.accounts, public.transactions, public.contacts, public.company_settings, public.activity_logs, public.system_users TO service_role;

-- B. KUNCI HAK EKSEKUSI RPC ATOMIK HANYA UNTUK SERVICE_ROLE
REVOKE ALL ON FUNCTION public.sync_push_atomic(jsonb, jsonb, jsonb, jsonb, boolean) FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.sync_push_atomic(jsonb, jsonb, jsonb, jsonb, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.post_transaction_atomic(jsonb, boolean) FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.post_transaction_atomic(jsonb, boolean) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
