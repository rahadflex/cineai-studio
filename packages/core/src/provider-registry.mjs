/**
 * CineAI Studio — Universal AI Provider Registry (Phase 3)
 *
 * Guarantees:
 * - Never marks a provider healthy without an explicit credential/probe result.
 * - Consumer-only apps without public APIs are flagged honestly (manual_import).
 * - Stores only a secret_ref pointer name, never raw API keys.
 */

export const BUILTIN_PROVIDERS = [
  {
    providerKey: 'openai',
    displayName: 'OpenAI / ChatGPT',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['text_story', 'screenplay', 'vision_analysis', 'image_generation', 'voice_tts', 'qc_inspection'],
    supportsFreeTier: false,
    maxNativeResolution: '1024x1024',
    priorityRank: 20,
    notes: 'Requires user API key or configured server proxy.'
  },
  {
    providerKey: 'anthropic',
    displayName: 'Anthropic / Claude',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['text_story', 'screenplay', 'vision_analysis', 'qc_inspection'],
    supportsFreeTier: false,
    priorityRank: 25,
    notes: 'Requires user API key or configured server proxy.'
  },
  {
    providerKey: 'gemini',
    displayName: 'Google / Gemini',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['text_story', 'screenplay', 'vision_analysis', 'qc_inspection'],
    supportsFreeTier: true,
    priorityRank: 10,
    notes: 'Free-tier quotas vary by model and region; requires API key.'
  },
  {
    providerKey: 'veo',
    displayName: 'Google Veo',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['video_generation'],
    supportsFreeTier: false,
    maxNativeResolution: '1080p',
    priorityRank: 15,
    notes: 'Available only where official API access is enabled on the user account.'
  },
  {
    providerKey: 'runway',
    displayName: 'Runway',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['video_generation'],
    supportsFreeTier: false,
    maxNativeResolution: '1080p',
    priorityRank: 20,
    notes: 'Paid per-second API billing; explicit approval required.'
  },
  {
    providerKey: 'kling',
    displayName: 'Kling',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['video_generation'],
    supportsFreeTier: false,
    maxNativeResolution: '1080p',
    priorityRank: 30,
    notes: 'Subject to regional availability and API credits.'
  },
  {
    providerKey: 'elevenlabs',
    displayName: 'ElevenLabs',
    officialApiAvailable: true,
    authMode: 'byok_api_key',
    capabilities: ['voice_tts', 'sfx_generation'],
    supportsFreeTier: true,
    priorityRank: 15,
    notes: 'Limited free monthly character quota where eligible.'
  },
  {
    providerKey: 'suno',
    displayName: 'Suno',
    officialApiAvailable: false,
    authMode: 'manual_import',
    capabilities: ['music_generation'],
    supportsFreeTier: false,
    priorityRank: 90,
    notes: 'No verified public official API assumed; use manual audio import/export.'
  },
  {
    providerKey: 'local_ffmpeg',
    displayName: 'Local FFmpeg Pipeline',
    officialApiAvailable: true,
    authMode: 'none_local',
    capabilities: ['export', 'upscale'],
    supportsFreeTier: true,
    maxNativeResolution: '4k',
    priorityRank: 1,
    notes: 'Runs locally on desktop/server workers where FFmpeg is installed.'
  }
];

export class ProviderRegistry {
  constructor(initialDescriptors = BUILTIN_PROVIDERS) {
    this._records = new Map();
    for (const d of initialDescriptors) {
      this.register(d);
    }
  }

  register(descriptor) {
    if (!descriptor?.providerKey || !descriptor?.displayName) {
      throw new Error('Provider descriptor requires providerKey and displayName.');
    }
    this._records.set(descriptor.providerKey, {
      ...descriptor,
      health: 'unconfigured',
      secretRefKey: null,
      lastCheckedAt: null,
      latencyMs: null
    });
  }

  get(providerKey) {
    return this._records.get(providerKey) || null;
  }

  list() {
    return [...this._records.values()];
  }

  setSecretReference(providerKey, secretRefKey) {
    const rec = this._records.get(providerKey);
    if (!rec) throw new Error(`Unknown provider: ${providerKey}`);
    if (secretRefKey && /^(sk-|AIza|Bearer\s+)/i.test(secretRefKey)) {
      throw new Error('Refusing to store a raw API key in provider registry. Store a vault reference name only.');
    }
    rec.secretRefKey = secretRefKey || null;
    rec.health = secretRefKey ? 'unconfigured' : 'unconfigured';
  }

  revokeSecretReference(providerKey) {
    const rec = this._records.get(providerKey);
    if (!rec) throw new Error(`Unknown provider: ${providerKey}`);
    rec.secretRefKey = null;
    rec.health = 'unconfigured';
    rec.lastCheckedAt = new Date().toISOString();
    rec.latencyMs = null;
  }

  updateHealth(providerKey, health, latencyMs = null) {
    const rec = this._records.get(providerKey);
    if (!rec) throw new Error(`Unknown provider: ${providerKey}`);
    const allowed = new Set(['unconfigured', 'healthy', 'degraded', 'rate_limited', 'unavailable']);
    if (!allowed.has(health)) {
      throw new Error(`Invalid health status: ${health}`);
    }
    rec.health = health;
    rec.latencyMs = latencyMs;
    rec.lastCheckedAt = new Date().toISOString();
    return rec;
  }
}
