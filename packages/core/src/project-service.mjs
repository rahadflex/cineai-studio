/**
 * CineAI Studio — Core Project & Safe-Export Service (Phase 2)
 * Zero-dependency ES module compatible with Node 18+ and modern browsers.
 */

const VALID_MODES = new Set(['automatic', 'guided', 'manual']);
const VALID_PERSONAS = new Set(['professional', 'friendly', 'expert']);
const VALID_ASPECTS = new Set(['16:9', '9:16', '1:1', '4:5', 'custom']);
const VALID_RESOLUTIONS = new Set(['720p', '1080p', '4k']);
const SECRET_KEY_PATTERN = /(api[_-]?key|secret|token|password|authorization|credential|secret_ref)/i;

function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createProject(input = {}) {
  const title = String(input.title || '').trim();
  if (!title) {
    throw new Error('Project title is required.');
  }

  const directorMode = VALID_MODES.has(input.directorMode) ? input.directorMode : 'guided';
  const directorPersona = VALID_PERSONAS.has(input.directorPersona) ? input.directorPersona : 'professional';
  const aspectRatio = VALID_ASPECTS.has(input.aspectRatio) ? input.aspectRatio : '16:9';
  const targetResolution = VALID_RESOLUTIONS.has(input.targetResolution) ? input.targetResolution : '1080p';
  const now = new Date().toISOString();

  return {
    id: input.id || makeId('proj'),
    title,
    description: String(input.description || '').trim(),
    category: String(input.category || 'cinematic_film'),
    primaryLanguage: String(input.primaryLanguage || 'en'),
    uiLocale: String(input.uiLocale || 'en'),
    directorMode,
    directorPersona,
    aspectRatio,
    targetResolution,
    targetFps: Number.isFinite(input.targetFps) ? input.targetFps : 24,
    maxDurationSec: 3600,
    storageMode: 'local',
    schemaVersion: 1,
    scenes: Array.isArray(input.scenes) ? input.scenes : [],
    characters: Array.isArray(input.characters) ? input.characters : [],
    versions: [],
    createdAt: now,
    updatedAt: now
  };
}

export function updateProject(project, patch = {}) {
  const next = {
    ...project,
    ...patch,
    id: project.id,
    createdAt: project.createdAt,
    updatedAt: new Date().toISOString()
  };

  if (!String(next.title || '').trim()) {
    throw new Error('Project title cannot be empty.');
  }
  if (!VALID_MODES.has(next.directorMode)) {
    throw new Error(`Invalid director mode: ${next.directorMode}`);
  }
  if (!VALID_PERSONAS.has(next.directorPersona)) {
    throw new Error(`Invalid director persona: ${next.directorPersona}`);
  }
  return next;
}

export function snapshotProjectVersion(project, label = 'Manual snapshot') {
  const versions = Array.isArray(project.versions) ? project.versions : [];
  const nextNumber = versions.length + 1;
  const { versions: _omit, ...snapshotBody } = project;
  const entry = {
    id: makeId('ver'),
    versionNumber: nextNumber,
    label: String(label || `v${nextNumber}`),
    snapshot: stripSecretsDeep(snapshotBody),
    createdAt: new Date().toISOString()
  };
  return {
    ...project,
    versions: [...versions, entry],
    updatedAt: entry.createdAt
  };
}

/**
 * Recursively strips any secret-like object keys so exported project files never leak credentials.
 */
export function stripSecretsDeep(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripSecretsDeep(item));
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_PATTERN.test(k)) {
        continue;
      }
      clean[k] = stripSecretsDeep(v);
    }
    return clean;
  }
  return value;
}

export function exportProjectPackage(project) {
  const sanitized = stripSecretsDeep(project);
  return JSON.stringify(
    {
      format: 'cineai-studio-project',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      secretsIncluded: false,
      project: sanitized
    },
    null,
    2
  );
}

export function importProjectPackage(rawJson) {
  const parsed = JSON.parse(rawJson);
  if (!parsed || parsed.format !== 'cineai-studio-project' || !parsed.project) {
    throw new Error('Invalid CineAI Studio project package.');
  }
  const clean = stripSecretsDeep(parsed.project);
  return createProject({
    ...clean,
    id: clean.id || makeId('proj')
  });
}
