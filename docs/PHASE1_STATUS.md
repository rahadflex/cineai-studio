# CineAI Studio — Phase 1 Status & Known Limitations

- **Current Phase:** Phase 1 (Architecture & Foundation)
- **Local Verification Environment:** Node v18.20.4, npm 9.2.0, Python 3.11.2, Git 2.39.5 (offline sandbox; no outbound package installs or external API calls).
- **Implemented in Phase 1:**
  - `db/schema.sql` — Local-first SQLite/PostgreSQL-compatible relational schema covering projects, versions, assets, Character DNA, scenes, provider configs (secret references only), generation jobs, usage ledger, timeline tracks/clips, subtitles, QC reports, exports, and publishing records.
  - `packages/core/src/provider-adapter.ts` — Universal provider adapter contract, cost-estimate gating interface, and secret-redaction helper.
- **Not Yet Implemented:** Application shell, backend proxy, live provider adapters, FFmpeg media pipeline, timeline UI, automated CI workflows, and platform builds.
- **External Dependencies Required for Live AI:** User-supplied API keys (or configured server-side proxy) for supported official APIs. No consumer-only apps without official public APIs are treated as connected.
