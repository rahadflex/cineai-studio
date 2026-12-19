/**
 * CineAI Studio — Generation Job Queue, Cost Gate & Usage Ledger (Phase 3)
 *
 * Guarantees:
 * - Never silently runs a paid job without explicit user approval.
 * - Redacts secrets from all stored error summaries.
 * - Tracks retries, cancellation, and interrupted-job recovery.
 */

import { redactSecrets } from './secret-redactor.mjs';

function makeId(prefix = 'job') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export class JobQueue {
  constructor() {
    this.jobs = new Map();
    this.ledger = [];
  }

  createJob({
    projectId,
    sceneId = null,
    jobType,
    providerKey,
    modelId = 'default',
    estimatedCostUsd = 0,
    isFreeTier = estimatedCostUsd === 0,
    maxRetries = 2,
    requestMeta = {}
  }) {
    if (!projectId || !jobType || !providerKey) {
      throw new Error('Job requires projectId, jobType, and providerKey.');
    }
    const cost = Math.max(0, Number(estimatedCostUsd) || 0);
    const now = new Date().toISOString();
    const job = {
      id: makeId('job'),
      projectId,
      sceneId,
      jobType,
      providerKey,
      modelId,
      status: cost > 0 ? 'awaiting_approval' : 'queued',
      estimatedCostUsd: cost,
      actualCostUsd: null,
      isFreeTier: Boolean(isFreeTier && cost === 0),
      userApprovedCost: cost === 0,
      retryCount: 0,
      maxRetries,
      requestMeta,
      errorSummary: null,
      resumableFromExactFrame: false,
      createdAt: now,
      updatedAt: now
    };
    this.jobs.set(job.id, job);
    return job;
  }

  approvePaidCost(jobId) {
    const job = this._require(jobId);
    job.userApprovedCost = true;
    if (job.status === 'awaiting_approval') {
      job.status = 'queued';
    }
    job.updatedAt = new Date().toISOString();
    return job;
  }

  startJob(jobId) {
    const job = this._require(jobId);
    if (job.estimatedCostUsd > 0 && !job.userApprovedCost) {
      throw new Error('Paid generation job requires explicit user approval before execution.');
    }
    if (!['queued', 'failed'].includes(job.status)) {
      throw new Error(`Cannot start job in status "${job.status}".`);
    }
    if (job.status === 'failed' && job.retryCount >= job.maxRetries) {
      throw new Error(`Retry limit (${job.maxRetries}) reached for job ${job.id}.`);
    }
    if (job.status === 'failed') {
      job.retryCount += 1;
    }
    job.status = 'running';
    job.errorSummary = null;
    job.updatedAt = new Date().toISOString();
    return job;
  }

  completeJob(jobId, { actualCostUsd = null, resultAssetId = null, unitsDescription = '1 job' } = {}) {
    const job = this._require(jobId);
    job.status = 'succeeded';
    job.actualCostUsd = actualCostUsd === null ? job.estimatedCostUsd : Number(actualCostUsd);
    job.resultAssetId = resultAssetId;
    job.updatedAt = new Date().toISOString();

    this.ledger.push({
      id: makeId('led'),
      projectId: job.projectId,
      jobId: job.id,
      providerKey: job.providerKey,
      modelId: job.modelId,
      unitsDescription,
      costUsd: job.actualCostUsd,
      isFreeTier: job.actualCostUsd === 0,
      recordedAt: job.updatedAt
    });
    return job;
  }

  failJob(jobId, rawError) {
    const job = this._require(jobId);
    job.status = 'failed';
    job.errorSummary = redactSecrets(rawError instanceof Error ? rawError.message : String(rawError));
    job.updatedAt = new Date().toISOString();
    return job;
  }

  cancelJob(jobId) {
    const job = this._require(jobId);
    if (job.status === 'succeeded') {
      throw new Error('Cannot cancel a completed job.');
    }
    job.status = 'canceled';
    job.updatedAt = new Date().toISOString();
    return job;
  }

  /**
   * Re-queues jobs left in "running" after an unexpected crash or disconnect.
   */
  recoverInterruptedJobs() {
    const recovered = [];
    const now = new Date().toISOString();
    for (const job of this.jobs.values()) {
      if (job.status === 'running') {
        job.status = 'queued';
        job.errorSummary = 'Recovered after interruption; exact-frame resume not assumed.';
        job.updatedAt = now;
        recovered.push(job.id);
      }
    }
    return recovered;
  }

  getTotalSpendUsd() {
    return Number(this.ledger.reduce((sum, entry) => sum + entry.costUsd, 0).toFixed(4));
  }

  _require(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) throw new Error(`Unknown job: ${jobId}`);
    return job;
  }
}
