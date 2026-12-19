/**
 * CineAI Studio — Intelligent Free-First Provider Router (Phase 3)
 *
 * Evaluates capability match, official API availability, live health,
 * free-tier preference, estimated cost, latency, and user priority rank.
 */

const HEALTH_BONUS = {
  healthy: 50,
  degraded: 15
};

export function selectProvider(registry, request = {}) {
  const {
    capability,
    preferFreeFirst = true,
    preferredProviderKey = null,
    excludeProviderKeys = [],
    maxCostUsd = Infinity,
    costEstimator = null
  } = request;

  if (!capability) {
    throw new Error('Routing request requires a capability.');
  }

  const excluded = new Set(excludeProviderKeys);
  const candidates = registry.list().filter((p) => {
    if (excluded.has(p.providerKey)) return false;
    if (!p.officialApiAvailable) return false;
    if (!Array.isArray(p.capabilities) || !p.capabilities.includes(capability)) return false;
    if (!(p.health in HEALTH_BONUS)) return false;
    return true;
  });

  if (candidates.length === 0) {
    return {
      selected: null,
      fallbacks: [],
      reason: `No healthy configured provider available for capability "${capability}".`
    };
  }

  const scored = [];
  for (const p of candidates) {
    const estCost = costEstimator ? Number(costEstimator(p, request) ?? 0) : (p.supportsFreeTier ? 0 : 0.05);
    if (estCost > maxCostUsd) continue;

    let score = HEALTH_BONUS[p.health];
    if (preferredProviderKey && p.providerKey === preferredProviderKey) score += 40;
    if (preferFreeFirst && (p.supportsFreeTier || estCost === 0)) score += 35;
    if (p.authMode === 'none_local') score += 10;
    score -= estCost * 100;
    score -= (p.priorityRank ?? 100) * 0.1;
    if (Number.isFinite(p.latencyMs)) {
      score -= Math.min(p.latencyMs / 500, 10);
    }

    scored.push({
      provider: p,
      estimatedCostUsd: estCost,
      isFreeTier: estCost === 0,
      score: Number(score.toFixed(3))
    });
  }

  if (scored.length === 0) {
    return {
      selected: null,
      fallbacks: [],
      reason: `All healthy providers for "${capability}" exceed maxCostUsd (${maxCostUsd}).`
    };
  }

  scored.sort((a, b) => b.score - a.score);
  return {
    selected: scored[0],
    fallbacks: scored.slice(1),
    reason: `Selected ${scored[0].provider.displayName} (score ${scored[0].score}).`
  };
}
