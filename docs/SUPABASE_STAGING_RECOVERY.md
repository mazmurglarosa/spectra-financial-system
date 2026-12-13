# SPECTRA — Supabase Staging Recovery, Backup & Optimization Policy

## 1. Environment Project Mapping (Strictly Segregated)
- **Production:** `drsqwxkkcfqvooqzoyvm` (`https://drsqwxkkcfqvooqzoyvm.supabase.co`) -> Linked to Vercel `Production` environment (`https://spectra-financial-system.vercel.app/`).
- **Staging:** `xaafjvmdjdlfqdrljjlr` (`https://xaafjvmdjdlfqdrljjlr.supabase.co`) -> Linked to Vercel `Preview` / local staging testing.

## 2. Detecting & Restoring a Paused Staging Project (`spectra-staging`)
1. Automated read-only detection runs every 12 hours via [supabase-health-monitor.yml](file:///c:/Users/Mazmur%20Gusti%20Agung%20L/Documents/SIKEU2/.github/workflows/supabase-health-monitor.yml) (`monitor-staging` job isolated from `monitor-production`).
2. When `xaafjvmdjdlfqdrljjlr.supabase.co` stops resolving DNS (`ENOTFOUND` / HTTP `503`), the Free-tier project has entered **PAUSED** status due to platform inactivity (typically ~7 days without active API/DB requests).
3. Official restore procedure:
   - Sign in to the Supabase Dashboard as project owner (`https://supabase.com/dashboard/project/xaafjvmdjdlfqdrljjlr`).
   - Click **Restore project** (or run `supabase projects restore xaafjvmdjdlfqdrljjlr` using an authenticated user access token).
   - Verify restoration status returns `ACTIVE_HEALTHY`, then re-run `scripts/verify_staging_gateway_e2e.mjs` / staging health check.
4. **Honest Free-Plan Limitation:** Supabase Free Plan projects do NOT provide an anti-pause SLA. Read-only monitoring checks (`17 0,12 * * *` via GitHub Actions) help detect pauses early and avoid zero-activity stretches during active cycles, but Supabase still reserves the right to pause Free projects or enforce 2-active-project quotas without a Pro plan. Never add fake write loops, keep-alive tables, or dummy financial transactions.

## 3. Local Backup & Multimedia Asset Manifest (Stored Outside Git & Vercel)
- **System & Google Migration Backup Folder:** `C:\Users\Mazmur Gusti Agung L\Documents\SPECTRA_GOOGLE_MIGRATION_BACKUP` (contains `SUPABASE_PRODUCTION_SNAPSHOT_2026-12-05.json`, Apps Script templates, reconstructed workbook templates, and web identity icons; excluded from Git and Vercel).
- **Local High-Res Video Master (Excluded from Git/Vercel):** `C:\Users\Mazmur Gusti Agung L\Documents\SIKEU2\exports\SPECTRA_Official_Introduction_BHUMI.mp4` (`1920x1080`, 30 fps, H.264/AAC, `120.57s`, `~19.67 MB`).
- **Optimized Web Video Deployed via Vercel Static:** `public/videos/demo/spectra-official-intro.mp4` (`1280x720`, 30 fps, H.264/AAC `+faststart`, `~6.41 MB`) + `public/videos/demo/spectra-official-intro.vtt`.
