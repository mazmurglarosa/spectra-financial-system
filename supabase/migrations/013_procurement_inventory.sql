-- =========================================================================================
-- MIGRATION 013: ADDITIVE PROCUREMENT, DYNAMIC WAREHOUSE, ATOMIC TRANSFER & TAX ENGINE
-- SPECTRA Financial System (SIKEU2)
--
-- PRINSIP NON-BREAKING & KEAMANAN MUTLAK:
-- 1. HANYA menambah tabel dan RPC baru (ZERO perubahan pada 6 tabel inti SPECTRA & 3 tabel IMS).
-- 2. Seluruh akses tabel dan RPC terkunci ketat hanya untuk service_role (backend API).
-- 3. Transfer stok antar gudang menggunakan row-level lock (FOR UPDATE) & idempoten.
-- 4. Pencegahan duplikasi lintas-modul via constraint UNIQUE pada source_fingerprint.
-- =========================================================================================

BEGIN;

-- 1. Master Gudang Dinamis (Jumlah tidak dibatasi hardcode)
CREATE TABLE IF NOT EXISTS public.procurement_warehouses (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  pic_name TEXT NOT NULL DEFAULT '',
  contact_info TEXT NOT NULL DEFAULT '',
  ownership_type TEXT NOT NULL DEFAULT 'company_owned'
    CHECK (ownership_type IN ('company_owned', 'leased', 'third_party')),
  storage_notes TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  has_transaction_history BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Proyek Pengadaan (Single Project ID menghubungkan A.1 - B.7)
CREATE TABLE IF NOT EXISTS public.procurement_projects (
  id TEXT PRIMARY KEY,
  project_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'A.1'
    CHECK (stage IN ('A.1', 'A.2', 'A.3', 'A.4', 'B.5', 'B.6', 'B.7', 'ON_HOLD', 'COMPLETED')),
  approval_status TEXT NOT NULL DEFAULT 'DRAFT',
  customer_name TEXT NOT NULL DEFAULT '',
  supplier_name TEXT NOT NULL DEFAULT '',
  import_scheme TEXT NOT NULL DEFAULT 'DOMESTIC',
  currency TEXT NOT NULL DEFAULT 'IDR',
  exchange_rate NUMERIC(18, 4) NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Subledger Stok per Gudang (In Transit dilacak terpisah pada tabel transfer)
CREATE TABLE IF NOT EXISTS public.procurement_warehouse_stocks (
  warehouse_id TEXT NOT NULL REFERENCES public.procurement_warehouses(id) ON UPDATE CASCADE,
  sku TEXT NOT NULL,
  item_name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  available_qty NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (available_qty >= 0),
  in_transit_out_qty NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (in_transit_out_qty >= 0),
  moving_avg_cost NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (moving_avg_cost >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (warehouse_id, sku)
);

-- 4. Transfer Antar-Gudang Dua Tahap (Dispatch -> In Transit -> Receive)
CREATE TABLE IF NOT EXISTS public.procurement_transfers (
  id TEXT PRIMARY KEY,
  transfer_no TEXT UNIQUE NOT NULL,
  project_id TEXT REFERENCES public.procurement_projects(id) ON DELETE SET NULL,
  from_warehouse_id TEXT NOT NULL REFERENCES public.procurement_warehouses(id),
  to_warehouse_id TEXT NOT NULL REFERENCES public.procurement_warehouses(id),
  sku TEXT NOT NULL,
  item_name TEXT NOT NULL,
  qty_dispatched NUMERIC(18, 4) NOT NULL CHECK (qty_dispatched > 0),
  qty_received NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (qty_received >= 0),
  qty_discrepancy NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (qty_discrepancy >= 0),
  status TEXT NOT NULL DEFAULT 'IN_TRANSIT'
    CHECK (status IN ('IN_TRANSIT', 'RECEIVED', 'DISCREPANCY_REVIEW')),
  dispatched_by TEXT NOT NULL,
  dispatched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_by TEXT,
  received_at TIMESTAMPTZ,
  evidence_ref TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  version INT NOT NULL DEFAULT 1,
  CHECK (from_warehouse_id <> to_warehouse_id)
);

-- 5. Referensi Tarif Pajak & HS Code Terverifikasi (TANPA DEFAULT 0 agar gagal cari tidak diam-diam 0%)
CREATE TABLE IF NOT EXISTS public.procurement_tax_references (
  id TEXT PRIMARY KEY,
  hs_code TEXT NOT NULL,
  description TEXT NOT NULL,
  import_scheme TEXT NOT NULL,
  origin_country TEXT NOT NULL DEFAULT 'ALL',
  bea_masuk_rate NUMERIC(8, 4),
  ppn_legal_rate NUMERIC(8, 4),
  ppn_dpp_factor NUMERIC(8, 6) DEFAULT 1,
  pph22_api_rate NUMERIC(8, 4),
  pph22_non_api_rate NUMERIC(8, 4),
  ppnbm_rate NUMERIC(8, 4),
  lartas_note TEXT DEFAULT '',
  legal_basis TEXT NOT NULL DEFAULT '',
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_until DATE,
  ref_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (ref_status IN ('VERIFIED_ACTIVE', 'PENDING_CFO_APPROVAL', 'UNVERIFIED', 'EXPIRED')),
  verified_by_apu TEXT,
  approved_by_cfo TEXT,
  version INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    ref_status <> 'VERIFIED_ACTIVE'
    OR (bea_masuk_rate IS NOT NULL AND ppn_legal_rate IS NOT NULL AND pph22_api_rate IS NOT NULL AND pph22_non_api_rate IS NOT NULL)
  )
);

-- 5b. Log Eksekusi Scheduler 14-Harian & Kurs Pajak Mingguan
CREATE TABLE IF NOT EXISTS public.procurement_tax_sync_runs (
  id TEXT PRIMARY KEY,
  run_type TEXT NOT NULL CHECK (run_type IN ('WEEKLY_TAX_FX', 'BIWEEKLY_REGULATION')),
  source_url TEXT NOT NULL,
  kmk_or_ref_number TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('SUCCESS_PENDING_APPROVAL', 'SOURCE_UNREACHABLE', 'PARSE_ERROR', 'VERIFIED_NO_CHANGE')),
  extracted_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_detail TEXT DEFAULT '',
  executed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Penjaga Duplikasi Lintas-Modul (Auto Record vs Procurement)
CREATE TABLE IF NOT EXISTS public.procurement_source_links (
  id TEXT PRIMARY KEY,
  source_fingerprint TEXT UNIQUE NOT NULL,
  project_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  document_ref TEXT NOT NULL,
  linked_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_proc_projects_stage ON public.procurement_projects (stage);
CREATE INDEX IF NOT EXISTS idx_proc_transfers_status ON public.procurement_transfers (status);
CREATE INDEX IF NOT EXISTS idx_proc_tax_hs ON public.procurement_tax_references (hs_code, ref_status);

-- RLS Lockdown (Hanya service_role yang dapat membaca/menulis)
ALTER TABLE public.procurement_warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_warehouse_stocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_tax_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_tax_sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_source_links ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'procurement_warehouses',
    'procurement_projects',
    'procurement_warehouse_stocks',
    'procurement_transfers',
    'procurement_tax_references',
    'procurement_tax_sync_runs',
    'procurement_source_links'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = v_tbl
        AND policyname = 'Service Role Full ' || v_tbl
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        'Service Role Full ' || v_tbl,
        v_tbl
      );
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON TABLE
  public.procurement_warehouses,
  public.procurement_projects,
  public.procurement_warehouse_stocks,
  public.procurement_transfers,
  public.procurement_tax_references,
  public.procurement_tax_sync_runs,
  public.procurement_source_links
FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE
  public.procurement_warehouses,
  public.procurement_projects,
  public.procurement_warehouse_stocks,
  public.procurement_transfers,
  public.procurement_tax_references,
  public.procurement_tax_sync_runs,
  public.procurement_source_links
TO service_role;

-- 7. RPC Atomik Tahap 1 Transfer Gudang: Dispatch (Mencegah stok negatif & concurrent oversell)
CREATE OR REPLACE FUNCTION public.dispatch_warehouse_transfer_atomic(
  p_transfer_id TEXT,
  p_transfer_no TEXT,
  p_project_id TEXT,
  p_from_warehouse_id TEXT,
  p_to_warehouse_id TEXT,
  p_sku TEXT,
  p_item_name TEXT,
  p_qty NUMERIC,
  p_actor TEXT,
  p_evidence_ref TEXT DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_avail NUMERIC(18, 4);
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN
    RAISE EXCEPTION 'Kuantitas pengiriman harus lebih besar dari nol.';
  END IF;

  IF p_from_warehouse_id = p_to_warehouse_id THEN
    RAISE EXCEPTION 'Gudang asal dan gudang tujuan tidak boleh sama.';
  END IF;

  -- Idempotency check jika transfer_no sudah pernah dibuat
  IF EXISTS (SELECT 1 FROM public.procurement_transfers WHERE transfer_no = p_transfer_no) THEN
    RAISE EXCEPTION 'DUPLICATE_TRANSFER: Nomor transfer % sudah tercatat.', p_transfer_no;
  END IF;

  -- Kunci baris stok gudang asal
  SELECT available_qty INTO v_avail
  FROM public.procurement_warehouse_stocks
  WHERE warehouse_id = p_from_warehouse_id AND sku = p_sku
  FOR UPDATE;

  IF v_avail IS NULL OR v_avail < p_qty THEN
    RAISE EXCEPTION 'INSUFFICIENT_STOCK: Stok tersedia (%) tidak mencukupi untuk dispatch % unit.', COALESCE(v_avail, 0), p_qty;
  END IF;

  -- Kurangi tersedia di gudang asal & catat In Transit (total persediaan perusahaan tetap)
  UPDATE public.procurement_warehouse_stocks
  SET available_qty = available_qty - p_qty,
      in_transit_out_qty = in_transit_out_qty + p_qty,
      updated_at = NOW()
  WHERE warehouse_id = p_from_warehouse_id AND sku = p_sku;

  UPDATE public.procurement_warehouses
  SET has_transaction_history = TRUE, updated_at = NOW()
  WHERE id IN (p_from_warehouse_id, p_to_warehouse_id);

  INSERT INTO public.procurement_transfers (
    id, transfer_no, project_id, from_warehouse_id, to_warehouse_id,
    sku, item_name, qty_dispatched, status, dispatched_by, evidence_ref, notes
  ) VALUES (
    p_transfer_id, p_transfer_no, p_project_id, p_from_warehouse_id, p_to_warehouse_id,
    p_sku, p_item_name, p_qty, 'IN_TRANSIT', p_actor, COALESCE(p_evidence_ref, ''), COALESCE(p_notes, '')
  );

  RETURN jsonb_build_object(
    'success', true,
    'transferId', p_transfer_id,
    'status', 'IN_TRANSIT',
    'remainingOriginAvailable', v_avail - p_qty
  );
END;
$$;

-- 8. RPC Atomik Tahap 2 Transfer Gudang: Konfirmasi Penerimaan (Anti Double-Receive)
CREATE OR REPLACE FUNCTION public.receive_warehouse_transfer_atomic(
  p_transfer_id TEXT,
  p_qty_received NUMERIC,
  p_actor TEXT,
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tr RECORD;
  v_disc NUMERIC(18, 4);
  v_next_status TEXT;
  v_origin_cost NUMERIC(18, 2);
  v_origin_unit TEXT;
BEGIN
  SELECT * INTO v_tr
  FROM public.procurement_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF v_tr.id IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND: Transfer % tidak ditemukan.', p_transfer_id;
  END IF;

  IF v_tr.status <> 'IN_TRANSIT' THEN
    RAISE EXCEPTION 'ALREADY_PROCESSED: Transfer % berstatus %, tidak dapat diproses ulang.', v_tr.transfer_no, v_tr.status;
  END IF;

  IF p_qty_received IS NULL OR p_qty_received < 0 OR p_qty_received > v_tr.qty_dispatched THEN
    RAISE EXCEPTION 'INVALID_QTY: Kuantitas diterima (%) di luar batas 0..%.', p_qty_received, v_tr.qty_dispatched;
  END IF;

  v_disc := v_tr.qty_dispatched - p_qty_received;
  v_next_status := CASE WHEN v_disc > 0 THEN 'DISCREPANCY_REVIEW' ELSE 'RECEIVED' END;

  -- Ambil unit & avg cost gudang asal (terkunci)
  SELECT moving_avg_cost, unit INTO v_origin_cost, v_origin_unit
  FROM public.procurement_warehouse_stocks
  WHERE warehouse_id = v_tr.from_warehouse_id AND sku = v_tr.sku
  FOR UPDATE;

  -- Turunkan in_transit_out_qty gudang asal sejumlah qty_dispatched
  UPDATE public.procurement_warehouse_stocks
  SET in_transit_out_qty = GREATEST(0, in_transit_out_qty - v_tr.qty_dispatched),
      updated_at = NOW()
  WHERE warehouse_id = v_tr.from_warehouse_id AND sku = v_tr.sku;

  -- Tambahkan hanya qty_received ke gudang tujuan
  IF p_qty_received > 0 THEN
    INSERT INTO public.procurement_warehouse_stocks (
      warehouse_id, sku, item_name, unit, available_qty, in_transit_out_qty, moving_avg_cost
    ) VALUES (
      v_tr.to_warehouse_id, v_tr.sku, v_tr.item_name, COALESCE(v_origin_unit, 'pcs'),
      p_qty_received, 0, COALESCE(v_origin_cost, 0)
    )
    ON CONFLICT (warehouse_id, sku) DO UPDATE
    SET available_qty = public.procurement_warehouse_stocks.available_qty + p_qty_received,
        updated_at = NOW();
  END IF;

  UPDATE public.procurement_transfers
  SET qty_received = p_qty_received,
      qty_discrepancy = v_disc,
      status = v_next_status,
      received_by = p_actor,
      received_at = NOW(),
      notes = CASE WHEN COALESCE(p_notes, '') <> '' THEN p_notes ELSE notes END,
      version = version + 1
  WHERE id = p_transfer_id;

  RETURN jsonb_build_object(
    'success', true,
    'transferId', p_transfer_id,
    'status', v_next_status,
    'qtyReceived', p_qty_received,
    'qtyDiscrepancy', v_disc
  );
END;
$$;

REVOKE ALL ON FUNCTION public.dispatch_warehouse_transfer_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.dispatch_warehouse_transfer_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT)
  TO service_role;

REVOKE ALL ON FUNCTION public.receive_warehouse_transfer_atomic(TEXT, NUMERIC, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated, authenticator;
GRANT EXECUTE ON FUNCTION public.receive_warehouse_transfer_atomic(TEXT, NUMERIC, TEXT, TEXT)
  TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
