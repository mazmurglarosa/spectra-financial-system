# SPECTRA Financial System — Backup & Disaster Recovery (DR) Runbook

## 1. Pemisahan Tegas: Backup Reset Sistem vs Backup Disaster Recovery

| Aspek | Backup Pre-Reset (`SAVE_BACKUP_JSON`) | Backup Disaster Recovery (DR) Lengkap |
|---|---|---|
| **Tujuan** | Pengaman sebelum administrator melakukan *Reset Pembukuan Total* | Pemulihan menyeluruh bila database rusak, hilang, atau project Supabase di-*purge* |
| **Cakupan Data** | `transactions`, `accounts`, `contacts`, `company_settings` | **Seluruh skema PostgreSQL** + migrasi `000..012` + `system_users` (`password_hash`) + `activity_logs` + `rate_limits` + fungsi RPC & RLS + 4 tabel akuntansi |
| **Lokasi Simpan** | Google Drive folder `SPECTRA_SYSTEM_BACKUPS` | Git Repo (DDL/Migrations) + Arsip terenkripsi/terbatas `SPECTRA_DR_BACKUPS` di Google Drive Admin |
| **Apakah Cukup untuk DR Penuh?** | **TIDAK.** Snapshot JSON Reset tidak memuat `system_users`, `activity_logs`, definisi tabel, constraint, indeks, RLS, atau fungsi RPC. | **YA** (jika digabungkan dengan migrasi SQL + konfigurasi env Vercel). |

---

## 2. Arsitektur Penyimpanan Hemat Supabase Free Tier

**Tetap di Supabase PostgreSQL (Data Terstruktur & Integritas Relasional):**
- `accounts` (76 COA + saldo awal)
- `transactions` (jurnal umum/otomatis + baris `lines` JSONB)
- `contacts` (customer & vendor + saldo)
- `company_settings` (metadata perusahaan; kolom media hanya menyimpan URL Google Drive ~69 byte, **bukan** Base64)
- `system_users` (kredensial Argon2id `password_hash`, `role`, `is_authority`, `session_version`)
- `activity_logs` (jejak audit operasional & reset/restore)
- `rate_limits` (state rate limiter terpusat serverless)

**Tetap di Google Drive (Aset Berat & Arsip):**
- Foto nota, kuitansi, PDF hasil Auto Record -> Folder `Data Hasil Transaksi` (`1W4Z0NCD_UhCbopryM4li2V0LgqDe_oE9`)
- Aset tampilan web (background login/booting, logo) -> Folder `data_web` (`1W0rIE3dXHVm6JwB9glV0yWB80QcEUywn`)
- Snapshot JSON Pra-Reset -> Folder `SPECTRA_SYSTEM_BACKUPS` (terisolasi dari `READ_BACKUP_JSON` di luar folder resmi)
- Arsip DR & Arsip Log Tahunan -> Folder khusus Administrator (`SPECTRA_DR_BACKUPS`) dengan izin *Restricted / Owner Only* (bukan folder Spreadsheet umum).

---

## 3. Prosedur Pembuatan & Verifikasi Backup DR Lengkap (Non-Destruktif)

1. **Verifikasi Integritas Aplikasi & Skema (Git):**
   - Pastikan seluruh skrip migrasi `supabase/migrations/000` s.d. `012` dan `google_apps_script_bot.js` tersinkron di branch `main`.
2. **Ekspor Logical Backup PostgreSQL (Saat Disetujui Administrator):**
   - Gunakan `pg_dump` (via koneksi direct PostgreSQL/Pooler terautentikasi, bukan anon key) dengan flag `--no-owner --no-privileges --clean --if-exists` atau dump data-only terpisah dari DDL migrasi.
   - Hitung checksum integritas:
     ```powershell
     Get-FileHash .\spectra_prod_dr_YYYYMMDD.sql -Algorithm SHA256
     ```
   - Simpan berkas `.sql` (dan file `.sha256`) di Google Drive folder khusus admin `SPECTRA_DR_BACKUPS` dengan akses *Restricted* (JANGAN letakkan di Spreadsheet atau folder publik).
3. **Verifikasi Backup Pre-Reset (`SAVE_BACKUP_JSON` & `READ_BACKUP_JSON`):**
   - Apps Script Bot menyimpan JSON ke `SPECTRA_SYSTEM_BACKUPS`, membaca ulang konten dari Drive, lalu membandingkan digest SHA-256 server dengan hasil hitung Drive (`computeSha256Hex`). Jika tidak cocok, file langsung dihapus (`setTrashed(true)`) dan reset dibatalkan.

---

## 4. Prosedur Pemulihan (Disaster Recovery Playbook)

### Skenario A: Project Supabase Di-Pause Otomatis (> 7 Hari Tanpa Aktivitas)
1. Masuk ke Supabase Dashboard -> pilih project `drsqwxkkcfqvooqzoyvm` -> klik **Restore project** (atau gunakan Management API `POST /v1/projects/drsqwxkkcfqvooqzoyvm/restore`).
2. Tunggu status bertransisi `INACTIVE` -> `COMING_UP` -> `RESTORING` -> `ACTIVE_HEALTHY` (±2–3 menit).
3. Verifikasi melalui `/api/system/health` (dengan header `Authorization: Bearer <MONITOR_HEALTH_SECRET>`) hingga mengembalikan `HTTP 200` (`database: "reachable"`).
4. Validasi integritas COA, transaksi, pengguna admin, dan RPC (tanpa mutasi data).

### Skenario B: Pemulihan Data Operasional dari Snapshot Pre-Reset (`restore_spectra_from_snapshot`)
1. Pastikan file snapshot berada di folder resmi `SPECTRA_SYSTEM_BACKUPS` dan cocok checksum SHA-256-nya.
2. Panggil endpoint terotorisasi `POST /api/financial/restore` dengan `confirmCode: "RESTORE-SPECTRA"`, `fileId`, dan `expectedChecksum`.
3. Backend mengambil JSON via `READ_BACKUP_JSON`, memverifikasi SHA-256, lalu menjalankan RPC atomik `restore_spectra_from_snapshot`.

### Skenario C: Rekonstruksi Penuh Project Baru (Total Loss / > 1 Tahun Paused)
1. Siapkan database PostgreSQL Supabase target baru.
2. Terapkan migrasi DDL secara berurutan: `000_baseline_schema.sql` -> `001` -> `003` -> `005` -> `007` -> `008` -> `009` -> `010` -> `011` -> `012`.
3. Pulihkan data `accounts`, `transactions`, `contacts`, `company_settings`, `system_users`, dan `activity_logs` dari arsip DR `SPECTRA_DR_BACKUPS` setelah memverifikasi SHA-256.
4. Perbarui environment variables Vercel (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) dan redeploy.
5. Uji login admin, `sync-pull`, Auto Record, dan `/api/system/health`.
