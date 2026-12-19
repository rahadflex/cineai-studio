-- CineAI Studio — Local-First Relational Schema (SQLite / PostgreSQL compatible)
-- Version: 0.1.0 (Phase 1)
-- Security rule: NEVER store raw API keys or bearer tokens in project tables or exports.

CREATE TABLE IF NOT EXISTS projects (
    id                TEXT PRIMARY KEY,
    title             TEXT NOT NULL,
    description       TEXT DEFAULT '',
    category          TEXT NOT NULL DEFAULT 'cinematic_film',
    primary_language  TEXT NOT NULL DEFAULT 'en',
    ui_locale         TEXT NOT NULL DEFAULT 'en',
    director_mode     TEXT NOT NULL DEFAULT 'guided' CHECK (director_mode IN ('automatic', 'guided', 'manual')),
    director_persona  TEXT NOT NULL DEFAULT 'professional' CHECK (director_persona IN ('professional', 'friendly', 'expert')),
    aspect_ratio      TEXT NOT NULL DEFAULT '16:9',
    target_resolution TEXT NOT NULL DEFAULT '1080p',
    target_fps        INTEGER NOT NULL DEFAULT 24,
    max_duration_sec  INTEGER NOT NULL DEFAULT 3600,
    storage_mode      TEXT NOT NULL DEFAULT 'local' CHECK (storage_mode IN ('local', 'cloud_synced')),
    schema_version    INTEGER NOT NULL DEFAULT 1,
    created_at        TEXT NOT NULL,
    updated_at        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_versions (
    id             TEXT PRIMARY KEY,
    project_id     TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    label          TEXT NOT NULL DEFAULT '',
    snapshot_json  TEXT NOT NULL,
    created_at     TEXT NOT NULL,
    UNIQUE(project_id, version_number)
);

CREATE TABLE IF NOT EXISTS assets (
    id                TEXT PRIMARY KEY,
    project_id        TEXT REFERENCES projects(id) ON DELETE SET NULL,
    asset_type        TEXT NOT NULL CHECK (asset_type IN ('image', 'video', 'audio', 'script', 'font', 'lut', 'other')),
    role              TEXT NOT NULL DEFAULT 'reference',
    name              TEXT NOT NULL,
    local_path        TEXT,
    remote_uri        TEXT,
    mime_type         TEXT,
    size_bytes        INTEGER,
    duration_ms       INTEGER,
    width             INTEGER,
    height            INTEGER,
    content_hash      TEXT,
    tags_json         TEXT NOT NULL DEFAULT '[]',
    copyright_note    TEXT DEFAULT '',
    consent_verified  INTEGER NOT NULL DEFAULT 0 CHECK (consent_verified IN (0, 1)),
    created_at        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS characters (
    id                 TEXT PRIMARY KEY,
    project_id         TEXT REFERENCES projects(id) ON DELETE SET NULL,
    name               TEXT NOT NULL,
    language_code      TEXT NOT NULL DEFAULT 'en',
    description        TEXT DEFAULT '',
    personality        TEXT DEFAULT '',
    dna_json           TEXT NOT NULL DEFAULT '{}',
    voice_profile_json TEXT NOT NULL DEFAULT '{}',
    reference_asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
    is_reusable        INTEGER NOT NULL DEFAULT 1 CHECK (is_reusable IN (0, 1)),
    created_at         TEXT NOT NULL,
    updated_at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS character_relationships (
    id               TEXT PRIMARY KEY,
    project_id       TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    character_a_id   TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    character_b_id   TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    relation_label   TEXT NOT NULL,
    notes            TEXT DEFAULT '',
    UNIQUE(project_id, character_a_id, character_b_id)
);

CREATE TABLE IF NOT EXISTS scenes (
    id                 TEXT PRIMARY KEY,
    project_id         TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scene_order        INTEGER NOT NULL,
    title              TEXT NOT NULL,
    synopsis           TEXT DEFAULT '',
    screenplay_text    TEXT DEFAULT '',
    location           TEXT DEFAULT '',
    time_of_day        TEXT DEFAULT 'day',
    camera_direction   TEXT DEFAULT '',
    lighting_notes     TEXT DEFAULT '',
    motion_notes       TEXT DEFAULT '',
    music_cue          TEXT DEFAULT '',
    sfx_cue            TEXT DEFAULT '',
    target_duration_ms INTEGER NOT NULL DEFAULT 5000,
    language_code      TEXT NOT NULL DEFAULT 'en',
    status             TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'queued', 'generating', 'ready', 'needs_repair', 'approved', 'failed')),
    selected_asset_id  TEXT REFERENCES assets(id) ON DELETE SET NULL,
    provider_id        TEXT,
    native_resolution  TEXT,
    upscaled_resolution TEXT,
    qc_status          TEXT NOT NULL DEFAULT 'not_inspected' CHECK (qc_status IN ('not_inspected', 'passed', 'warnings', 'failed')),
    created_at         TEXT NOT NULL,
    updated_at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scene_characters (
    scene_id     TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    role_in_scene TEXT DEFAULT 'featured',
    PRIMARY KEY (scene_id, character_id)
);

CREATE TABLE IF NOT EXISTS provider_configs (
    id                 TEXT PRIMARY KEY,
    provider_key       TEXT NOT NULL UNIQUE,
    display_name       TEXT NOT NULL,
    integration_mode   TEXT NOT NULL CHECK (integration_mode IN ('official_api', 'byok_api', 'local_runtime', 'manual_export')),
    capabilities_json  TEXT NOT NULL DEFAULT '[]',
    default_model      TEXT,
    is_enabled         INTEGER NOT NULL DEFAULT 0 CHECK (is_enabled IN (0, 1)),
    priority_rank      INTEGER NOT NULL DEFAULT 100,
    has_secret_ref     INTEGER NOT NULL DEFAULT 0 CHECK (has_secret_ref IN (0, 1)),
    secret_ref_key     TEXT, -- Pointer to OS keystore / encrypted vault entry, NEVER raw key
    health_status      TEXT NOT NULL DEFAULT 'unconfigured' CHECK (health_status IN ('unconfigured', 'healthy', 'degraded', 'unavailable', 'rate_limited')),
    last_checked_at    TEXT,
    notes              TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS generation_jobs (
    id                  TEXT PRIMARY KEY,
    project_id          TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scene_id            TEXT REFERENCES scenes(id) ON DELETE SET NULL,
    job_type            TEXT NOT NULL CHECK (job_type IN ('story', 'script', 'storyboard', 'image', 'video', 'voice', 'music', 'sfx', 'upscale', 'qc', 'export')),
    provider_key        TEXT,
    model_id            TEXT,
    external_job_id     TEXT,
    status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'awaiting_approval', 'queued', 'running', 'succeeded', 'failed', 'canceled')),
    estimated_cost_usd  REAL NOT NULL DEFAULT 0.0,
    actual_cost_usd     REAL,
    currency            TEXT NOT NULL DEFAULT 'USD',
    user_approved_cost  INTEGER NOT NULL DEFAULT 0 CHECK (user_approved_cost IN (0, 1)),
    retry_count         INTEGER NOT NULL DEFAULT 0,
    max_retries         INTEGER NOT NULL DEFAULT 2,
    request_meta_json   TEXT NOT NULL DEFAULT '{}', -- Sanitized parameters only (no secrets)
    result_asset_id     TEXT REFERENCES assets(id) ON DELETE SET NULL,
    error_summary       TEXT,                       -- Redacted error text only
    resumable_from      TEXT,                       -- Null unless provider/local pipeline supports it
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_ledger (
    id                TEXT PRIMARY KEY,
    project_id        TEXT REFERENCES projects(id) ON DELETE SET NULL,
    job_id            TEXT REFERENCES generation_jobs(id) ON DELETE SET NULL,
    provider_key      TEXT NOT NULL,
    model_id          TEXT,
    units_description TEXT NOT NULL,
    cost_usd          REAL NOT NULL DEFAULT 0.0,
    is_free_tier      INTEGER NOT NULL DEFAULT 1 CHECK (is_free_tier IN (0, 1)),
    recorded_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS timeline_tracks (
    id          TEXT PRIMARY KEY,
    project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    track_type  TEXT NOT NULL CHECK (track_type IN ('video', 'audio', 'voice', 'music', 'sfx', 'subtitle', 'overlay')),
    name        TEXT NOT NULL,
    track_order INTEGER NOT NULL,
    volume      REAL NOT NULL DEFAULT 1.0,
    is_muted    INTEGER NOT NULL DEFAULT 0 CHECK (is_muted IN (0, 1)),
    is_locked   INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0, 1))
);

CREATE TABLE IF NOT EXISTS timeline_clips (
    id               TEXT PRIMARY KEY,
    track_id         TEXT NOT NULL REFERENCES timeline_tracks(id) ON DELETE CASCADE,
    scene_id         TEXT REFERENCES scenes(id) ON DELETE SET NULL,
    asset_id         TEXT REFERENCES assets(id) ON DELETE SET NULL,
    label            TEXT NOT NULL,
    start_ms         INTEGER NOT NULL,
    duration_ms      INTEGER NOT NULL,
    source_in_ms     INTEGER NOT NULL DEFAULT 0,
    source_out_ms    INTEGER,
    transition_in    TEXT,
    transition_out   TEXT,
    transform_json   TEXT NOT NULL DEFAULT '{}',
    effects_json     TEXT NOT NULL DEFAULT '[]',
    keyframes_json   TEXT NOT NULL DEFAULT '[]',
    gain             REAL NOT NULL DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS subtitles (
    id            TEXT PRIMARY KEY,
    project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    language_code TEXT NOT NULL,
    start_ms      INTEGER NOT NULL,
    end_ms        INTEGER NOT NULL,
    text          TEXT NOT NULL,
    speaker_id    TEXT REFERENCES characters(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS qc_reports (
    id               TEXT PRIMARY KEY,
    project_id       TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scene_id         TEXT REFERENCES scenes(id) ON DELETE SET NULL,
    inspection_mode  TEXT NOT NULL CHECK (inspection_mode IN ('automated_media', 'metadata_only', 'manual')),
    media_received   INTEGER NOT NULL DEFAULT 0 CHECK (media_received IN (0, 1)),
    overall_status   TEXT NOT NULL CHECK (overall_status IN ('passed', 'warnings', 'failed', 'not_inspected')),
    findings_json    TEXT NOT NULL DEFAULT '[]',
    created_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS export_jobs (
    id               TEXT PRIMARY KEY,
    project_id       TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    format           TEXT NOT NULL CHECK (format IN ('mp4', 'mov', 'webm', 'mkv', 'mp3', 'wav', 'srt', 'vtt', 'project_package')),
    codec            TEXT,
    resolution       TEXT,
    fps              INTEGER,
    bitrate_kbps     INTEGER,
    output_path      TEXT,
    status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'validated', 'failed', 'canceled')),
    validation_json  TEXT NOT NULL DEFAULT '{}',
    created_at       TEXT NOT NULL,
    updated_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS publish_records (
    id              TEXT PRIMARY KEY,
    project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    platform        TEXT NOT NULL CHECK (platform IN ('youtube', 'facebook', 'tiktok', 'instagram', 'manual')),
    title           TEXT NOT NULL,
    description     TEXT DEFAULT '',
    tags_json       TEXT NOT NULL DEFAULT '[]',
    aspect_ratio    TEXT,
    scheduled_at    TEXT,
    user_approved   INTEGER NOT NULL DEFAULT 0 CHECK (user_approved IN (0, 1)),
    status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'awaiting_approval', 'scheduled', 'published', 'failed')),
    external_url    TEXT,
    created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scenes_project_order ON scenes(project_id, scene_order);
CREATE INDEX IF NOT EXISTS idx_jobs_project_status ON generation_jobs(project_id, status);
CREATE INDEX IF NOT EXISTS idx_clips_track_start ON timeline_clips(track_id, start_ms);
CREATE INDEX IF NOT EXISTS idx_subtitles_project_lang ON subtitles(project_id, language_code, start_ms);
CREATE INDEX IF NOT EXISTS idx_assets_hash ON assets(content_hash);
