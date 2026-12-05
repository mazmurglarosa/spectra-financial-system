-- =========================================================================================
-- MIGRATION 012 (ZERO-DROP RESTRICTIVE SECURITY LOCKDOWN): PRODUCTION & STAGING
-- SPECTRA Financial System (SIKEU2)
--
-- PRINSIP NON-DESTRUKTIF & ZERO-DROP:
-- 1. TIDAK menggunakan DROP POLICY / DROP TABLE / DELETE / TRUNCATE / UPDATE.
-- 2. Menambahkan RESTRICTIVE RLS Policy (TO anon, TO authenticated -> USING (false))
--    yang secara matematis (Permissive AND Restrictive = FALSE) menutup akses publik
--    meskipun policy lama masih tercatat, sambil menjaga service_role tetap bekerja.
-- 3. Mencabut seluruh hak tingkat tabel (SELECT, INSERT, UPDATE, DELETE, TRUNCATE,
--    REFERENCES, TRIGGER) dari PUBLIC, anon, dan authenticated pada 6 tabel inti SPECTRA.
-- 4. Mengunci hak EXECUTE pada RPC sync_push_atomic & post_transaction_atomic hanya
--    untuk service_role.
-- 5. Tidak menyentuh tabel IMS Document Control (documents, document_templates, master_codes).
-- =========================================================================================

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_users ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'accounts',
    'transactions',
    'contacts',
    'company_settings',
    'activity_logs',
    'system_users'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = v_tbl AND policyname = 'Service Role Full ' || v_tbl
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        'Service Role Full ' || v_tbl,
        v_tbl
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = v_tbl AND policyname = 'Restrict anon ' || v_tbl
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO anon USING (false) WITH CHECK (false)',
        'Restrict anon ' || v_tbl,
        v_tbl
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = v_tbl AND policyname = 'Restrict authenticated ' || v_tbl
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (false) WITH CHECK (false)',
        'Restrict authenticated ' || v_tbl,
        v_tbl
      );
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON TABLE public.accounts, public.transactions, public.contacts, public.company_settings, public.activity_logs, public.system_users FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.accounts, public.transactions, public.contacts, public.company_settings, public.activity_logs, public.system_users TO service_role;

REVOKE ALL ON FUNCTION public.sync_push_atomic(jsonb, jsonb, jsonb, jsonb, boolean) FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.sync_push_atomic(jsonb, jsonb, jsonb, jsonb, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.post_transaction_atomic(jsonb, boolean) FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.post_transaction_atomic(jsonb, boolean) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
