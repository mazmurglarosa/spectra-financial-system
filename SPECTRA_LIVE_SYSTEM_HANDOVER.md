# SPECTRA FINANCIAL SYSTEM (SIKEU2) — FINAL LAUNCH, OPERATIONAL TESTING & HANDOVER

**Waktu Pembaruan:** 5 Desember 2026 (`2026-12-05 19:46 WIB` / Asia/Jakarta)  
**Repository:** `https://github.com/mazmurglarosa/spectra-financial-system.git` (Branch: `main`)

---

## 1. Status Live Supabase Production (`LIVE VERIFIED` — `2026-12-04 15:15 WIB`)
* **Project:** `drsqwxkkcfqvooqzoyvm` (`ap-northeast-2`, PostgreSQL `17.11.0.003`)
* **Status:** **`ACTIVE_HEALTHY`** (REST `/rest/v1/` merespons HTTP `401 No API key found`)
* **Metrik Teramati:** `db_size: "12 MB"`, `accounts: 76`, `transactions: 1`, `contacts: 4`, `company_settings: 1`, `activity_logs: 4`, `system_users: 1`, `rate_limits: 6`
* **Catatan Kritis:** Policy RLS permisif publik pada 6 tabel SPECTRA & hak `EXECUTE` 2 RPC pada Production **belum ditutup** (migrasi `012` menunggu Staging & persetujuan admin).

## 2. Status Live Supabase Staging (`LIVE VERIFIED` REST Awake / `BLOCKED` Kredensial & Browser)
* **Project:** `xaafjvmdjdlfqdrljjlr`
* **Pemisahan Kredensial vs Database (`2026-12-04 17:17 WIB`):**
  * Setelah Administrator menekan *Resume Project*, endpoint REST `https://xaafjvmdjdlfqdrljjlr.supabase.co/rest/v1/` merespons **`HTTP 401 {"message":"No API key found in request"}`** — membuktikan **database Staging sudah aktif dan online**.
  * **Bukti Baru dari Audit Token:** Token `supabase` (Production) yang aktif di `mcp_config.json` mengembalikan `HTTP 200` pada `/v1/projects` untuk organisasi `hlhhpjcvpgoyaxgseups`, dan hanya melihat 2 project (`agkldqcrdtmaxipjhrbv` INACTIVE & `drsqwxkkcfqvooqzoyvm` ACTIVE_HEALTHY) — **`xaafjvmdjdlfqdrljjlr` tidak berada dalam akses token tersebut** (kemungkinan di akun/organisasi terpisah atau token ter-scope). Sementara token lama `supabase-staging` di `mcp_config.json` ditolak (`HTTP 401 Invalid access token`).
  * **Blocker Pembuatan Token Otomatis:** Browser automation (`chrome-devtools` MCP) gagal terhubung (`Could not find DevToolsActivePort` ENOENT karena *remote debugging* Chrome di `chrome://inspect/#remote-debugging` belum aktif), dan CLI `supabase` / `clasp` tidak terpasang. Karena itu pembuatan token `SPECTRA-STAGING-MCP` dan eksekusi `012` pada Staging berstatus **`BLOCKED — BUTUH KONEKSI CHROME REMOTE DEBUGGING ATAU TOKEN PAT MANUAL`**.

## 3. Status Vercel (`LIVE VERIFIED` — `2026-12-05 00:41 WIB`)
* **URL:** `https://spectra-financial-system.vercel.app`
* **Deployment Production Aktif:** Commit **`4baf57b`** (`DEP 8292931027`, `vercel[bot]`, `state=success`, bundle JS entry `assets/index-BUR8aI-b.js`).
* **Endpoint Live (`4baf57b`):**
  * `GET /` (`200 OK`, `AuthGate` bersih tanpa pre-fill `mazmur.larosa` / admin bypass; Demo Mode & Reset Demo terverifikasi menghasilkan saldo `Rp 0`, `0` transaksi, dan `7` rasio `N/A` `Netral` tanpa `NaN`/`Infinity`).
  * `GET /api/financial/reset` (`401` unauthenticated; endpoint diagnostik preflight Google Drive & SPECTRA Bot terotorisasi aktif).
  * `GET /api/system/status` (`200 OK`, `databaseCheck: { verified: false, mode: "static_env_only" }`, `hasSupabaseUrl: true`, `supabaseHost: "drsqwxkkcfqvooqzoyvm.supabase.co"`, `hasServiceRoleKey: true`, `hasAnonKey: true`, `hasSessionSecret: true`, `hasGroqApiKey: true`, `vercelEnv: "production"`).
  * `GET /api/system/health` (`HTTP 503 misconfigured` — fail-closed sampai `MONITOR_HEALTH_SECRET` dikonfigurasi di Vercel Production).
  * `GET /api/financial/status` (`401`), `GET /api/financial/accounts` (`401`), `GET /api/auth/me` (`401`).

## 4. Status Paket, Kuota Gratis & Ketentuan Hosting (`Rp0` Tambahan)
* **Paket Aktif:** Supabase Free (`12 MB` / 500 MB) + Vercel Hobby. **Tidak ada add-on, Pro plan, atau billing berbayar yang diaktifkan (Rp0 biaya tambahan).** Dashboard billing/egress exact Vercel & Supabase berstatus `UNVERIFIED` via API.
* **Optimasi Kuota:** Polling `useSystemHealth.ts` dinaikkan ke `180s` (berhenti total saat unauthenticated/Demo), `React.lazy()` memangkas initial JS entry menjadi `408.28 kB` (`108.10 kB` gzip), dan `SAMPLE_RECEIPT_DATA` menghindari pemanggilan Groq Vision berulang saat demo.
* **Risiko & Ketentuan Hosting:** Supabase Free tetap berisiko *auto-pause* (~7 hari inaktif). Vercel Hobby melarang penggunaan komersial; untuk demonstrasi penjualan komersial tanpa upgrade Vercel, gunakan build Demo Mode **lokal (`npm run build && npm run preview`)** atau static host gratis berizin komersial.

## 5. Commit GitHub & Status Workspace
* **Deployment Aktif di Vercel & `origin/main`:** **`4baf57b`** (`fix(reset): add Apps Script 403 preflight diagnostics, READ_BACKUP_JSON verification, hardened resetGuard, and N/A zeroing`).
* **File Belum Di-push (Disimpan Lokal Aman):** `.github/workflows/supabase-health-monitor.yml` (ditahan lokal karena OAuth App GitHub lokal belum memiliki scope `workflow` dan `MONITOR_HEALTH_SECRET` belum diisi pada GitHub Repository Secrets) serta pembaruan handover terbaru di [SPECTRA_LIVE_SYSTEM_HANDOVER.md](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/SPECTRA_LIVE_SYSTEM_HANDOVER.md).
* **Perubahan Lokal Siap Cutover (Menunggu Login Vercel CLI, Migrasi 012 Production, & Uji POST Live):**
  * Seluruh ID Google baru sudah dipetakan di kode & manifest: transaksi `1k4Rg2nKcsaFGyx80IxdNDHvGGsKMBc5P`, `data_web` `15m86GD9JeL3TY1j9UMTQIufSzg3GdepH`, Spreadsheet `10vvpwZC3oAdKJFX9_jm77Kir00M1Y89qohFbcuN_uFQ`.
  * [reset.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/api/_handlers/financial/reset.ts#L163-L179) diperkeras agar fail-closed (`HTTP 503 RESET_PIN_NOT_CONFIGURED`) bila `SPECTRA_RESET_PIN` belum disetel pada server (lulus [test_reset_fix_comprehensive.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/scripts/test_reset_fix_comprehensive.ts)).
  * Optimasi Groq Free Tier (`10` RPM / `100` RPD) + cache checksum SHA-256 + OCR Lokal / Input Manual lulus `8/8` di [test_groq_freetier_and_ocr.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/scripts/test_groq_freetier_and_ocr.ts).
  * Diagnostik read-only Supabase Production (`drsqwxkkcfqvooqzoyvm`) pasca-timeout MCP mengonfirmasi `0` lock tertinggal, tetapi `Allow public all on ...` masih aktif pada 6 tabel SPECTRA dan `sync_push_atomic`/`post_transaction_atomic` masih memberi `EXECUTE` kepada `anon`/`authenticated`. [012_production_security_and_freetier_opt.sql](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/supabase/migrations/012_production_security_and_freetier_opt.sql) kini dilengkapi `SET LOCAL lock_timeout = '5s'` & `statement_timeout = '15s'`.
  * **Modul Aditif & Penutupan Celah SOP (Mandatory Completion Addendum — `LOCAL VERIFIED`):**
    * **1 Kelompok Menu `Procurement & Inventory` (6 Submenu Sesuai Sec 03):** `Overview` ([ProcurementOverviewView.tsx](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/views/ProcurementOverviewView.tsx)), `Pengadaan Barang` ([ProcurementInventoryView.tsx](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/views/ProcurementInventoryView.tsx)), `Tracking & Gudang` ([ProcurementTrackingView.tsx](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/views/ProcurementTrackingView.tsx)), `Penagihan & Serah Terima` ([ProcurementBillingView.tsx](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/views/ProcurementBillingView.tsx)), `Tax Intelligence` ([TaxIntelligenceView.tsx](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/views/TaxIntelligenceView.tsx)), dan `Kalkulator Harga & Pajak` ([LandedCostView.tsx](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/views/LandedCostView.tsx)) terisolasi `ModuleErrorBoundary`.
    * **Kepatuhan SOP (`suplay/0001-SOP-FNC-CFO-IX-2026 IND Rev.1`), 5 Formulir (`0001-FORM-FNC-001..005-IX-2026`) & Tax Engine:** [sopComplianceCatalog.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/services/sopComplianceCatalog.ts), [procurementFormsGenerator.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/utils/procurementFormsGenerator.ts), [taxEngineService.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/src/services/taxEngineService.ts), backend `/api/financial/procurement` ([procurement.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/api/_handlers/financial/procurement.ts)), & skema aditif [013_procurement_inventory.sql](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/supabase/migrations/013_procurement_inventory.sql).
  * **Verifikasi Terbaru (`2026-12-05 19:46 WIB`):** `test_completion_addendum_25_acceptance.ts` **`25/25 PASS`**, `test_additive_modules_preservation.ts` **`4/4 PASS`**, `test_demo_mode_and_reset.ts` **`8/8 PASS`**, `test_fixture_acceptance.ts` **`14/14 PASS`**, `test_external_sync_guard_regression.ts` **`14/14 PASS`**, `test_drive_upload_cutover.ts` **`5/5 PASS`**, `test_reset_fix_comprehensive.ts` **`5/5 PASS`**, `npm run lint` (`0 errors`), `tsc -p tsconfig.serverless.json --noEmit` **`0`**, `npm run build` **`0` (`1.11s`, `2037` modul, entry JS `index-D6Unj9fK.js` `418.10 kB` / `110.34 kB` gzip)**.
  * **Kontrol Perubahan Git (`A / B / C`):** *Kategori C (ditahan lokal, jangan di-commit/push):* `.github/`, `suplay/` (dokumen SOP/Excel asli), dan pastikan `*.traineddata` nihil.
* **Paket Penyelamatan Google Workspace -> Gmail (`2026-12-05 13:01 WIB`, Di Luar Git):**
  * Tersimpan di `C:\Users\Mazmur Gusti Agung L\Documents\SPECTRA_GOOGLE_MIGRATION_BACKUP\`, termasuk installer gabungan 1-klik **`SPECTRA_GOOGLE_INSTALLER.gs`** (lulus 8/8 suite uji VM lokal dengan `SpreadsheetApp.openById` & `getActiveSpreadsheet() === null`), generator secret clipboard bebas-log **`generate_secret_to_clipboard.ps1`**, dan uploader aset SHA-256 **`upload_migration_assets.mjs`** (30 aset lokal terdeteksi di dry-run).
  * `SPECTRA_GOOGLE_INSTALLER.gs` bebas seluruh ID Workspace/IMS lama, menggunakan `ScriptProperties` + `SpreadsheetApp.openById`, fail-closed tanpa fallback hardcode, dan pemetaan cutover mencakup `googleDriveBot.ts`, `googleSpreadsheetBot.ts`, `autoRecordService.ts`, `WebAppearanceView.tsx`, serta `api/_handlers/financial/drive-upload.ts` (`GDRIVE_WEBHOOK_URL_PRODUCTION` + `SPECTRA_TRANSACTIONS_FOLDER_ID_PRODUCTION`).
  * Manifest lengkap pada `SPECTRA_MIGRATION_MANIFEST.json`: **`RECOVERED`: `21`**, **`RECONSTRUCTED FROM SOURCE`: `8`**, **`INACCESSIBLE`: `8`** (aset Google Workspace lama `1W4Z0NCD...`, `SPECTRA_SYSTEM_BACKUPS`, `1W0rIE3d...`, Google Sheet `1fMya8YA...` HTTP `401`, dan `3` gambar `lh3.googleusercontent.com/d/...` yang mengembalikan halaman login HTML ~`950 KB`).

## 6. Arsitektur Frontend & Backend
* **Frontend:** React `^19.2.8` + Vite `^8.3.0` + TS `~6.0.2`. `App.tsx` me-lazy-load 15 view sekunder; `AccountingContext.tsx` mengelola COA/Jurnal/Settings + **Client Demo Mode** terisolasi (`spectra_demo_*`, nol network call ke Production).
* **Backend:** Vercel Serverless Functions (`api/auth.ts`, `api/financial.ts`, `api/system.ts`, `api/scan-receipt.ts`) menggunakan cookie JWT HMAC + CSRF + `service_role` Supabase + centralized CORS (`routerHelper.ts`).

## 7. Daftar Tabel, RPC & Migrasi
* **Tabel Inti SPECTRA (6 + 1):** `accounts` (76 COA), `transactions`, `contacts`, `company_settings`, `activity_logs`, `system_users`, `rate_limits`.
* **Tabel IMS Document Control (Terisolasi Mutlak):** `documents`, `document_templates`, `master_codes` (zero FK ke SPECTRA; tidak disentuh).
* **RPC Penting:** `reset_spectra_system`, `restore_spectra_from_snapshot` (`011`), `sync_push_atomic`, `post_transaction_atomic` (`008`/`010`), `check_and_increment_rate_limit` (`005`).
* **Migrasi:** `000`–`011` + `012_production_security_and_freetier_opt.sql` (`BEGIN...COMMIT`, `REVOKE ALL` 6 tabel SPECTRA & lock 2 RPC atomik ke `service_role`, versi security-only tanpa `DROP INDEX` / `DELETE rate_limits`).

## 8. Endpoint API Penting
* `/api/auth/login` (503 `DATABASE_UNAVAILABLE` saat DB paused/unreachable), `/api/auth/logout`, `/api/auth/me`, `/api/auth/register`, `/api/auth/admin/*`
* `/api/financial/accounts`, `/api/financial/transactions`, `/api/financial/sync-pull` (`lastResetAt`), `/api/financial/sync-push` (reset generation guard), `/api/financial/reset`, `/api/financial/restore`, `/api/financial/drive-upload` (magic-bytes validation), `/api/financial/spreadsheet-sync`, `/api/financial/status`, `/api/financial/logs`, `/api/financial/settings`
* `/api/system/status` (`databaseCheck.verified: false`), `/api/system/health` (`Bearer MONITOR_HEALTH_SECRET`, `SELECT id LIMIT 1`), `/api/scan-receipt` (Groq Vision OCR)

## 9. Status Keamanan
* **Selesai di Kode Lokal (`LOCAL TESTED` / `MOCK TESTED`):** Penghapusan pre-fill `mazmur.larosa` & admin bypass `AuthGate.tsx`, pembatasan menu `Administrator`/`Otoritas` di `Sidebar.tsx`, validasi biner magic-bytes pada `drive-upload.ts`, backend `resetGuard.ts` (`409` stale generation), & migrasi `012` siap pakai.
* **Terbuka di Live (`NOT VERIFIED` / Menunggu Admin):** Deployment live Vercel sudah pada commit `4baf57b`; migrasi `012` belum diterapkan ke Staging/Production, dan infrastruktur Google sedang dalam paket migrasi ke akun Gmail khusus SPECTRA.

## 10. Bug yang Diperbaiki & Hasil Pengujian Upload/Download (11)
Perbaikan bersama via `src/utils/fileSecurity.ts` & modul terkait:
* **Pre-Login Cloud Leak Fix (`AccountingContext.tsx`):** Menghapus fallback `isLocal ? DEFAULT_SUPERADMIN : null` saat inisialisasi `currentUser` dan mengunci `fetchCloudData()` pada `[currentUser?.username, isDemoMode]` sehingga layar `AuthGate` tidak lagi menarik data `drsqwxkkcfqvooqzoyvm` sebelum pengguna autentikasi (terverifikasi `BROWSER_VERIFIED` `0` request ke `supabase.co`).
* **Upload Bukti (`AutoRecordView.tsx` & `drive-upload.ts`):** Menambahkan validasi file 0-byte/rusak, batas `15 MB`, whitelist ekstensi & MIME, sanitasi nama berkas, reset `input.value`, `reader.onerror`, deteksi MIME asli (`image/png`, `image/webp`, `image/jpeg`, `application/pdf` alih-alih hardcode JPEG), serta **validasi magic bytes biner** di backend (`drive-upload.ts`).
* **Upload Tampilan & Import (`WebAppearanceView.tsx`, `AccountsView.tsx`, `SettingsView.tsx`, `AccountingContext.tsx`):** Validasi file 0-byte, tipe file `.json`/`.xlsx`/`.xls`/`.csv`/gambar, batas ukuran, serta penolakan JSON dengan transaksi tidak seimbang (`debit !== credit`) & deduplikasi `id`/`refNumber`.
* **Download & Export (`ActivityLogsView.tsx`, `SettingsView.tsx`, `ResetModal.tsx`, `AutoRecordView.tsx`, `accountingCalculations.ts`, `psakReportGenerator.ts`):** Mengganti `data:text/csv` URI yang mudah putus dengan `triggerSafeBlobDownload` (Blob + UTF-8 BOM `\uFEFF` + `setTimeout(revokeObjectURL, 1500)` + sanitasi nama berkas/sheet <= 31 karakter).

## 12–13. Workflow Aktual Auto Record & Auto Journal

```mermaid
flowchart TD
    A["1. Upload Foto/PDF & Validasi Client (fileSecurity.ts)"] --> B["2. Preview Gambar / Render PDF (pdfjs-dist)"]
    B --> C{"3. Ekstraksi Item & Biaya"}
    C -->|Mode Resmi| D["POST /api/scan-receipt (Groq Vision -> Tesseract Fallback)"]
    C -->|Mode Demo / Contoh| E["SAMPLE_RECEIPT_DATA Lokal (0 Kuota AI)"]
    D --> F["4. Uji Matematis Horizontal/Vertikal & Anti-Spekulasi Biaya Bank"]
    E --> F
    F --> G["5. User Koreksi Tabel Tahap 2"]
    G --> H{"6. Arsip Media Drive (Sebelum Posting)"}
    H -->|Mode Resmi| I["POST /api/financial/drive-upload (Folder Transaksi)"]
    H -->|Mode Demo / Preview| J["Simulasi Lokal / IndexedDB (0 Call Drive Resmi)"]
    I --> K["7. Susun Baris Spreadsheet A:K & Draft Jurnal (autoRecordService.ts)"]
    J --> K
    K --> L["8. Simpan Antrean + Opsional Sync Sheet Main A6:K -> Tab Jurnal Otomatis"]
    L --> M["9. Auto-Create COA Hilang (mis. 50022) & Validasi Debit == Kredit"]
    M --> N["10. POST /api/financial/transactions (RPC post_transaction_atomic + Idempotensi)"]
    N --> O["11. Dashboard, Buku Besar, Neraca Saldo, PSAK & Fiskal Terbarui"]
```

*Catatan Arsitektur:* Upload Drive terjadi **sebelum** Spreadsheet Sync & Posting Jurnal (di Tahap 4 pipeline `AutoRecordView.tsx`), dijaga oleh cek `!googleDriveLink.includes('drive.google.com')` agar retry tidak membuat unggahan ganda, dan perubahan pada Draft Jurnal tidak menulis transaksi resmi ke database sebelum user menekan Approve di `AutoJournalView.tsx`.

## 14. Hasil Pengujian Dataset `SPECTRA_TEST_FIXTURE.json` (`MOCK TESTED` — `2026-12-04 15:23 WIB`)
Diujikan melalui [test_fixture_acceptance.ts](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/scripts/test_fixture_acceptance.ts) dengan gambar sintetis `DEMO-001.png` & mock handler serverless (`0 Production writes`, `0 External network calls`):
* **T01–T04 (`PASS`):** Upload `DEMO-001.png` valid (`image/png`), ekstraksi berlabel `[MOCKED OCR]` 2 item (`10 × 15.000` + `20 × 5.000`) + BI-FAST `2.500` = `252.500`, penolakan koreksi kuantitas salah (`12` vs `10`), penyimpanan receipt & 3 baris Spreadsheet `A:K` secara terisolasi.
* **T05–T06 (`PASS`):** Pembentukan Jurnal SAK seimbang (`Debit 252.500 == Kredit 252.500`, selisih `0`) memakai COA aktual (`defaultAccounts`), dan retry transaksi identik menghasilkan `isIdempotentRetry: true` (`HTTP 200`, tanpa duplikasi).
* **T07–T11 (`PASS`):** Export CSV & sanitasi nama berkas aman, JSON roundtrip bebas kredensial & wajib seimbang, penolakan upload kosong/`exe`/oversized/>magic-bytes (`HTTP 400`), penolakan request unauthenticated (`HTTP 401`), dan isolasi kegagalan tanpa sukses palsu.
* **T12–T14 (`PASS`):** Reset Demo mengosongkan data demo (`0` transaksi/receipt, `BT/0001`, 0 efek Production), **Backend Anti-Resurrection Guard (`validateWriteResetGeneration`) menolak payload stale epoch / pre-reset transaction dengan `HTTP 409` (`STALE_RESET_GENERATION` & `STALE_PRE_RESET_TRANSACTION`)**, dan dataset contoh hanya kembali saat dimuat ulang eksplisit (`initializeDemoStorage(true)`).

**Ringkasan Build, Pengujian Lokal & Browser Live (`2026-12-04 23:14 WIB`):**
* `npx --yes tsx scripts/recover_production_admin_password.mjs --self-test`: **LOCAL TESTED — PASS** (isolasi host `drsqwxkkcfqvooqzoyvm`, validasi target, Argon2id hash/verify)
* `npx tsc -p tsconfig.serverless.json`: **LOCAL TESTED — PASS (`EXIT=0`)**
* `npm run build` (`tsc -b && vite build`): **LOCAL TESTED — PASS (`EXIT=0`, `962ms`, `2023` modul, entry JS `408.28 kB` / `108.12 kB` gzip)**
* `test_fixture_acceptance.ts`: **MOCK TESTED — PASS (`14/14 cases T01-T14`, `0` prod writes, `0` external fetches)**
* `test_demo_mode_and_reset.ts`: **MOCK TESTED — PASS (`All 8 assertions`)**
* **Live Browser Smoke Test pada `https://spectra-financial-system.vercel.app/` (`BROWSER_VERIFIED` — `2026-12-04 23:14 WIB`, Commit `5b4f5ee`):**
  * **`AuthGate`:** Terverifikasi bebas pre-fill `mazmur.larosa`, bebas tombol admin bypass, bebas console JS error, dan **0 request** ke `drsqwxkkcfqvooqzoyvm.supabase.co` maupun `/api/financial/*`.
  * **Client Demo Mode (`Desktop` `1280×860` & `Mobile` `502×860`):** Transisi ke `PT Nusantara Solusi Digital (DEMO)`, `Neraca Seimbang` (`Rp 173.800.000`, `4` transaksi), `AutoRecordView` & `AutoJournalView` lazy-load mulus, mobile `overflowX: false`, dan **0 panggilan jaringan** ke Supabase/Drive/Groq.
* **Status Autentikasi Staging, Admin Recovery, & Apps Script (`23:14 WIB`):**
  * `supabase-staging` (`xaafjvmdjdlfqdrljjlr`) masih `HTTP 401`, sehingga verifikasi efektif migrasi `012` Staging berstatus `NOT VERIFIED`; karena itu migrasi `012` **belum diterapkan ke Production `drsqwxkkcfqvooqzoyvm`** (masih menampilkan policy `"Allow public all on ..."`).
  * Utilitas `scripts/recover_production_admin_password.mjs` siap dijalankan admin secara lokal memakai `SUPABASE_SERVICE_ROLE_KEY` Production.
  * `clasp` CLI tidak terpasang & profil Chrome MCP tidak login Google (`accounts.google.com` memblokir browser terautomasi `--enable-automation`), sehingga redeploy Google Apps Script **SPECTRA Bot** belum dapat diotomatisasi.
  * `gh secret list` masih kosong (`MONITOR_HEALTH_SECRET` belum terpasang di Vercel & GitHub Secrets).

## 15–17. Status Reset, Google Drive/Spreadsheet & Bukti Anti-Resurrection
* **Reset Demo (`LOCAL/MOCK TESTED`):** Mengosongkan transaksi, saldo akun/kontak, receipt, draft, & sequence ke `BT/0001/`, bertahan `0` saat refresh (`F5`), tidak memanggil jaringan Production.
* **Reset Production (`SOURCE-CODE VERIFIED` / Belum Diuji Live):** Terkunci di Apps Script versi baru + `appsscript.json` (menunggu redeploy manual `New version` untuk otorisasi `DriveApp.getFolderById`). Default mempertahankan berkas Google Drive asli kecuali `clearDrive === true`.
* **Anti-Resurrection Frontend + Backend (`LOCAL/MOCK TESTED`):** `sync-pull.ts` membaca `lastResetAt` dari `activity_logs` (`log-reset-%`) agar `AccountingContext.tsx` membatalkan pull basi & meluruskan cache lama/legacy `sikeu_*`, sementara backend (`api/_lib/resetGuard.ts` di `sync-push.ts` & `transactions.ts`) menolak penulisan ber-epoch atau ber-timestamp sebelum reset (`HTTP 409`).

## 18. Lokasi Kode Penting
* Frontend & Modul Aditif: `src/services/demoModeService.ts`, `src/context/AccountingContext.tsx`, `src/App.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/common/ModuleErrorBoundary.tsx`, `src/services/procurementService.ts`, `src/views/ProcurementInventoryView.tsx`, `src/services/taxIntelligenceService.ts`, `src/views/TaxIntelligenceView.tsx`, `src/services/landedCostService.ts`, `src/views/LandedCostView.tsx`, `src/hooks/useSystemHealth.ts`
* Upload/Download & Auto Record: `src/utils/fileSecurity.ts`, `src/services/autoRecordService.ts`, `src/views/AutoRecordView.tsx`, `src/views/AutoJournalView.tsx`, `src/views/SettingsView.tsx`, `src/views/AccountsView.tsx`, `src/views/ActivityLogsView.tsx`, `src/views/WebAppearanceView.tsx`
* Backend API & Reset Guard: `api/_lib/resetGuard.ts`, `api/_handlers/financial/sync-pull.ts`, `api/_handlers/financial/sync-push.ts`, `api/_handlers/financial/transactions.ts`, `api/_handlers/financial/drive-upload.ts`, `api/_handlers/system/health.ts`, `api/_handlers/auth/login.ts`
* Infrastruktur & SQL: `appsscript.json`, `google_apps_script_bot.js`, `supabase/migrations/012_production_security_and_freetier_opt.sql`, `.github/workflows/supabase-health-monitor.yml`, `SPECTRA_TEST_FIXTURE.json`

## 19. Tindakan Minimum Administrator untuk Cutover ke Akun Gmail Khusus SPECTRA (`Rp0`)
1. **Siapkan Akun Gmail Baru Khusus SPECTRA & Struktur Folder Drive:**
   * Buat folder `SPECTRA_FINANCIAL_SYSTEM/` beserta subfolder sesuai `07_CONFIGURATION/NEW_GMAIL_INFRASTRUCTURE_AND_ENV_CHECKLIST.md` (`Data Hasil Transaksi/`, `SPECTRA_SYSTEM_BACKUPS/`, `data_web/`, `Arsip Laporan/`, `Template/`, `Data Migrasi/`).
2. **Impor Template Spreadsheet & Deploy Google Apps Script `SPECTRA Bot Production`:**
   * Impor `02_SPREADSHEETS/datasheet_bukti_transaksi_TEMPLATE_RECONSTRUCTED.xlsx` sebagai Google Sheet **`datasheet_bukti_transaksi`** (tab **`main`**, formula `B3`/`E3` & header `A5:K5` siap pakai), lalu pasang `05_APPS_SCRIPT/SPECTRA_Bot_Production_NEW_ACCOUNT_TEMPLATE.gs` + `appsscript.json` dengan secret kriptografis baru sesuai `README_DEPLOY_NEW_GMAIL_APPS_SCRIPT.md` (**Execute as: `Me`**, **Who has access: `Anyone`**, URL `/exec`).
3. **Cutover Referensi & Environment Variables Vercel Production:**
   * Perbarui `SPECTRA_SPREADSHEET_WEBHOOK_URL_PRODUCTION` dan `SPECTRA_BOT_SECRET_PRODUCTION` di Vercel ke akun Gmail baru (tanpa mengubah Supabase Project ID `drsqwxkkcfqvooqzoyvm` maupun IMS Document Control), perbarui Folder ID/Sheet ID/URL `data_web` sesuai pemetaan di `SPECTRA_MIGRATION_MANIFEST.json`, lalu jalankan uji terarah `GET /api/financial/reset?testAuth=1`, `SAVE_BACKUP_JSON`, dan `READ_BACKUP_JSON`.
4. **Pulihkan Password Admin, Verifikasi Staging `012`, & Aktifkan `MONITOR_HEALTH_SECRET`:**
   * Jalankan `npx --yes tsx scripts/recover_production_admin_password.mjs` bila password admin masih perlu dipulihkan, uji Staging sebelum menerapkan `012_production_security_and_freetier_opt.sql` di Production, serta setel `MONITOR_HEALTH_SECRET` di Vercel & GitHub Secrets.

## 20. Keputusan Kelayakan Akhir

| Lingkungan | Keputusan Akhir | Ringkasan Bukti & Batasan |
| :--- | :--- | :--- |
| **Paket Migrasi & Installer 1-Klik (`SPECTRA_GOOGLE_INSTALLER.gs`)** | **`INSTALLER READY (OUTSIDE GIT)`** *(`2026-12-05 13:01 WIB`)* | Installer + Bot gabungan `SPECTRA_GOOGLE_INSTALLER.gs` (lulus 8/8 suite uji VM lokal + idempoten + `openById` + secret clipboard generator + uploader aset dry-run `30` file) siap dijalankan di akun Gmail baru (`4` langkah minimum); aset lokal belum diunggah ke Drive karena menunggu URL `/exec` & otorisasi Gmail baru. |
| **Website Production (`https://spectra-financial-system.vercel.app/` — Commit `4baf57b`)** | **`LIVE DEPLOYED (GOOGLE CUTOVER PENDING)`** | Kode perbaikan Reset & Demo Mode terbaru aktif (`4baf57b`), tetap Supabase Free & Vercel Hobby (`Rp0`). Reset Production & Drive upload/backup tetap fail-closed sampai cutover Apps Script akun Gmail baru + otorisasi Drive selesai, serta migrasi `012` Production menunggu verifikasi Staging. |
| **Demo Lokal (`npm run build && npm run preview`)** | **`DEMO LOCAL READY`** | Terisolasi total (`0` network call eksternal), aman untuk demo komersial tanpa menyentuh kuota atau batasan Vercel Hobby. |
