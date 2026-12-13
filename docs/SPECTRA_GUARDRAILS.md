# SPECTRA Financial System — Permanent Workspace Guardrails

Rules enforced for every developer and AI coding agent modifying `SIKEU2`:

1. **Feature Isolation:** Additive features (BHUMI, Learning Center, multimedia, UI guides) MUST NEVER alter core financial, accounting, procurement, tax, auth, or Google integration behavior without explicit owner authorization.
2. **UI vs Financial Data Separation:** Styling, animation, layout, and multimedia changes MUST NOT modify account balances, journal entries, COA master records, procurement states, or tax calculation outputs.
3. **Appearance & Media Isolation:** Video recording, screenshots, E2E scripts, and demo automation MUST NEVER overwrite `company_settings`, `login_bg_image`, `booting_bg_image`, user preferences, or production browser storage.
4. **Strict Demo Isolation:** All Demo Mode / BHUMI training actions (`isDemoModeActive()`) MUST remain 100% client-isolated (`spectra_demo_*` / `spectra_bhumi_training_v1`) and MUST NEVER execute writes to Supabase Production, Google Drive Production, or Google Sheets Production.
5. **Zero Multimedia in Supabase:** NEVER store MP4 videos, voiceover MP3s, animation sprites, tutorial screenshots, or mascot frames in Supabase database tables or Supabase Storage buckets.
6. **Zero Unauthorized Billing:** NEVER enable paid billing tiers, paid TTS/LLM APIs, paid CDN/storage add-ons, or plan upgrades on Supabase, Vercel, GitHub, or Google without explicit approval.
7. **Production Reset Prohibition:** NEVER run system/database reset against Supabase Production (`drsqwxkkcfqvooqzoyvm`) during testing or development; use isolated mocks or explicit administrator PIN confirmation only.
8. **Preserve User Preferences:** NEVER clear global `localStorage` or overwrite administrator `company_settings` Web Appearance fields during sync, logout, demo exit, or partial company info updates.
9. **Official BHUMI Preservation:** Preserve original BHUMI mascot identity (`./maskot/`), face, eyes, proportions, body text (`Bumi`), and PT Nirwana Bhumi Energi identity; zero generative redesigns.
10. **Mandatory Diff Audit:** Every commit MUST pass `git status` and `git diff` review before staging so `.env`, service role keys, database dumps, or raw temporary renders never enter Git.
11. **Deployment Traceability:** Every Vercel Production deployment MUST map directly to a pushed commit on `origin/main` (no untracked local-only production deploys).
12. **Regression Test Discipline:** Every bug fix MUST include or preserve targeted regression tests (`npm run build`, `oxlint`, `tsc -b`, and backend/appearance/security suites) with zero relaxed assertions.
13. **Evidence-Only Verification:** NEVER mark a task, test, audio clip, video scene, or deployment as `PASS` without direct runtime/DOM/file verification output.
14. **Never Hide Failures:** NEVER delete features, suppress errors, or mask overflow/errors purely to force a green test or clean screenshot.
15. **Tight Scope Discipline:** Avoid unrelated refactors, schema mutations, or dependency bloat outside the active task scope.
