# CineAI Studio

Local-first, universal AI movie-production studio designed for **English and Bangla** from day one, guest-first usage (no mandatory account), free-first provider routing, and zero hardcoded secrets.

## What Is Included (v0.4.0)
- **Database Schema (`db/schema.sql`)**: SQLite/PostgreSQL-compatible schema with 16 tables and 5 indexes covering projects, versions, assets, Character DNA, scenes, provider configs (vault references only), generation jobs, usage ledger, timeline tracks/clips, subtitles, QC reports, exports, and publishing records.
- **Core Modules (`packages/core/src/`)**:
  - `project-service.mjs` — Local project CRUD, versioning, recursive secret stripping, `.cineai.json` export/import.
  - `i18n.mjs` + `packages/i18n/{en,bn}.json` — Localization resolver and key-parity checker.
  - `secret-redactor.mjs` — API key/token scrubbing utility for logs and errors.
  - `provider-registry.mjs` — Honest registry (never marks unconfigured or consumer-only services like Suno as connected).
  - `provider-router.mjs` — Free-first scoring router with health, cost-cap, and fallback support.
  - `job-queue.mjs` — Job state machine with hard paid-cost approval gate, bounded retries, recovery, and usage ledger.
  - `character-dna.mjs` — Reusable Character DNA records, prompt-anchor builder, and duplicate detection.
  - `director-planner.mjs` — Offline-safe AI Director supporting `automatic`, `guided`, and `manual` modes, 3 personas, and scene-based splitting capped at 60 minutes.
  - `qc-inspector.mjs` — Honest QC inspector that never claims visual inspection without received media.
- **Media Engine (`packages/media/src/timeline-engine.mjs`)**: Undo/redo timeline history, trim/split, duration calculation, `SRT`/`VTT` subtitle exporters, and shell-safe FFmpeg argument builder.
- **Client Shell (`apps/client/`)**: Dark-cinematic, Android-first responsive interface with high-contrast mode, live `en`/`bn` switching, and offline `localStorage` project management.
- **Tests (`tests/`)**: Zero-dependency Node 18 unit tests and Python `sqlite3` integrity tests.
- **CI Workflows (`.github/workflows/`)**: Automated test/web packaging workflow and Android APK template workflow.

## Run Locally
```bash
# Run all automated tests
npm test
npm run test:db
npm run check

# Serve the web client (required for ES module fetch)
python3 -m http.server 8080
# Open http://localhost:8080/apps/client/
```

## Security Notes
See `docs/SECURITY.md` and `docs/KNOWN_LIMITATIONS.md`. Never commit real API keys into source control or distributed binaries.
