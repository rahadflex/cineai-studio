/**
 * CineAI Studio — Universal AI Provider Adapter Interface (Phase 1)
 *
 * Design guarantees:
 * - Zero hardcoded provider secrets.
 * - Never pretends a provider is connected without credentials & live probe.
 * - Every paid operation produces an explicit CostEstimate requiring user approval.
 * - Errors are normalized and scrubbed before entering logs or UI state.
 */

export type ProviderCapability =
  | 'text_story'
  | 'screenplay'
  | 'vision_analysis'
  | 'image_generation'
  | 'video_generation'
  | 'voice_tts'
  | 'music_generation'
  | 'sfx_generation'
  | 'lipsync'
  | 'upscale'
  | 'qc_inspection';

export type ProviderAuthMode =
  | 'none_local'
  | 'byok_api_key'
  | 'oauth_official'
  | 'server_proxy';

export type ProviderHealth =
  | 'unconfigured'
  | 'healthy'
  | 'degraded'
  | 'rate_limited'
  | 'unavailable';

export interface ProviderDescriptor {
  providerKey: string;
  displayName: string;
  officialApiAvailable: boolean;
  authMode: ProviderAuthMode;
  capabilities: ProviderCapability[];
  supportsFreeTier: boolean;
  maxNativeResolution?: string;
  notes: string;
}

export interface ProviderConnectionStatus {
  providerKey: string;
  configured: boolean;
  health: ProviderHealth;
  checkedAtIso: string;
  latencyMs?: number;
  message: string; // Never includes raw API keys or tokens
}

export interface CostEstimate {
  providerKey: string;
  modelId: string;
  capability: ProviderCapability;
  estimatedCostUsd: number;
  isFreeTier: boolean;
  billingBasis: string;
  requiresExplicitApproval: boolean;
  caveats: string[];
}

export interface GenerationRequest {
  jobId: string;
  projectId: string;
  sceneId?: string;
  capability: ProviderCapability;
  modelId: string;
  prompt: string;
  languageCode: string;
  aspectRatio?: string;
  durationSec?: number;
  referenceAssetIds?: string[];
  characterDnaIds?: string[];
  userApprovedPaidCost: boolean;
}

export interface JobHandle {
  jobId: string;
  externalJobId: string;
  providerKey: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'canceled';
  resumableFromExactFrame: boolean;
}

export interface JobPollResult {
  externalJobId: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'canceled';
  progressPct?: number;
  outputUri?: string;
  mimeType?: string;
  nativeResolution?: string;
  actualCostUsd?: number;
  errorMessage?: string; // Redacted
}

export interface ProviderAdapter {
  readonly descriptor: ProviderDescriptor;
  testConnection(): Promise<ProviderConnectionStatus>;
  listModels(): Promise<string[]>;
  estimateCost(req: Omit<GenerationRequest, 'jobId' | 'userApprovedPaidCost'>): Promise<CostEstimate>;
  submitJob(req: GenerationRequest): Promise<JobHandle>;
  pollJob(externalJobId: string): Promise<JobPollResult>;
  cancelJob(externalJobId: string): Promise<boolean>;
}

/**
 * Redacts common secret patterns before writing any error or diagnostic log.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/(sk-[A-Za-z0-9_-]{12,})/g, '[REDACTED_KEY]')
    .replace(/(AIza[0-9A-Za-z\-_]{20,})/g, '[REDACTED_KEY]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED_TOKEN]')
    .replace(/(api[_-]?key\s*[:=]\s*)['"]?[^\s'"]+['"]?/gi, '$1[REDACTED]');
}
