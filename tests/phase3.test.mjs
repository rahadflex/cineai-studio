import test from 'node:test';
import assert from 'node:assert/strict';

import { redactSecrets } from '../packages/core/src/secret-redactor.mjs';
import { ProviderRegistry } from '../packages/core/src/provider-registry.mjs';
import { selectProvider } from '../packages/core/src/provider-router.mjs';
import { JobQueue } from '../packages/core/src/job-queue.mjs';

test('redactSecrets scrubs API keys and bearer tokens', () => {
  const raw = 'Failed with sk-1234567890abcdef and Bearer eyJhbGciOiJIUzI1NiJ9.abc';
  const clean = redactSecrets(raw);
  assert.equal(clean.includes('sk-1234567890abcdef'), false);
  assert.equal(clean.includes('eyJhbGciOiJIUzI1NiJ9'), false);
  assert.match(clean, /\[REDACTED_KEY\]/);
  assert.match(clean, /\[REDACTED_TOKEN\]/);
});

test('ProviderRegistry defaults to unconfigured and blocks raw keys', () => {
  const reg = new ProviderRegistry();
  const suno = reg.get('suno');
  assert.equal(suno.officialApiAvailable, false);
  assert.equal(suno.authMode, 'manual_import');
  assert.equal(reg.get('gemini').health, 'unconfigured');
  assert.throws(() => reg.setSecretReference('openai', 'sk-raw-secret-12345'), /Refusing to store/);
  reg.setSecretReference('openai', 'vault/user_openai');
  reg.updateHealth('openai', 'healthy', 420);
  assert.equal(reg.get('openai').health, 'healthy');
  reg.revokeSecretReference('openai');
  assert.equal(reg.get('openai').health, 'unconfigured');
});

test('selectProvider prioritizes healthy free-tier and handles fallbacks', () => {
  const reg = new ProviderRegistry();
  // Nothing configured -> returns null honestly
  const none = selectProvider(reg, { capability: 'text_story' });
  assert.equal(none.selected, null);

  reg.updateHealth('openai', 'healthy', 300);
  reg.updateHealth('gemini', 'healthy', 250);
  const pick = selectProvider(reg, { capability: 'text_story', preferFreeFirst: true });
  assert.equal(pick.selected.provider.providerKey, 'gemini');
  assert.equal(pick.fallbacks.length, 1);
  assert.equal(pick.fallbacks[0].provider.providerKey, 'openai');

  // If Gemini hits rate limit, fallback selects OpenAI
  reg.updateHealth('gemini', 'rate_limited', 900);
  const fallbackPick = selectProvider(reg, { capability: 'text_story', preferFreeFirst: true });
  assert.equal(fallbackPick.selected.provider.providerKey, 'openai');

  // Consumer-only provider never auto-selected
  reg.updateHealth('suno', 'healthy', 100);
  const music = selectProvider(reg, { capability: 'music_generation' });
  assert.equal(music.selected, null);
});

test('JobQueue enforces explicit approval for paid jobs, retries, redaction, and recovery', () => {
  const q = new JobQueue();
  const paid = q.createJob({
    projectId: 'proj_1',
    sceneId: 'scene_1',
    jobType: 'video',
    providerKey: 'runway',
    estimatedCostUsd: 0.45,
    maxRetries: 1
  });
  assert.equal(paid.status, 'awaiting_approval');
  assert.throws(() => q.startJob(paid.id), /explicit user approval/i);

  q.approvePaidCost(paid.id);
  q.startJob(paid.id);
  q.failJob(paid.id, new Error('Auth error Bearer secret_token_xyz'));
  assert.equal(paid.errorSummary.includes('secret_token_xyz'), false);

  // Retry once succeeds
  q.startJob(paid.id);
  assert.equal(paid.retryCount, 1);
  const recovered = q.recoverInterruptedJobs();
  assert.deepEqual(recovered, [paid.id]);
  assert.equal(paid.status, 'queued');

  q.startJob(paid.id);
  q.completeJob(paid.id, { actualCostUsd: 0.45, unitsDescription: '5s 1080p clip' });
  assert.equal(q.getTotalSpendUsd(), 0.45);
});
