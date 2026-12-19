/**
 * CineAI Studio — Honest Cinematic Quality Control Inspector (Phase 4)
 *
 * Strictly enforces: NEVER report visual/audio QC as "passed" if media bytes
 * were not actually received and inspected.
 */

export function inspectScene({
  scene,
  characters = [],
  mediaReceived = false,
  visualFindings = []
}) {
  const findings = [];

  if (!scene?.synopsis || !String(scene.synopsis).trim()) {
    findings.push({ severity: 'error', code: 'MISSING_SYNOPSIS', message: 'Scene synopsis/prompt is empty.' });
  }
  if (!scene?.targetDurationMs || scene.targetDurationMs > 10000) {
    findings.push({
      severity: 'warning',
      code: 'LONG_CLIP_DURATION',
      message: 'Single clip exceeds 10s; split into shorter shots for most AI video providers.'
    });
  }

  for (const ch of characters) {
    if (ch.isRealisticLikeness && !ch.consentVerified) {
      findings.push({
        severity: 'error',
        code: 'CONSENT_REQUIRED',
        message: `Character "${ch.name}" uses a realistic likeness without verified consent.`
      });
    }
  }

  if (!mediaReceived) {
    findings.push({
      severity: 'info',
      code: 'MEDIA_NOT_RECEIVED',
      message: 'Visual and audio frames were not supplied; only metadata continuity was checked.'
    });
    const hasError = findings.some((f) => f.severity === 'error');
    return {
      inspectionMode: 'metadata_only',
      mediaReceived: false,
      overallStatus: hasError ? 'failed' : 'not_inspected',
      findings
    };
  }

  for (const vf of visualFindings) {
    findings.push(vf);
  }

  const hasError = findings.some((f) => f.severity === 'error');
  const hasWarn = findings.some((f) => f.severity === 'warning');
  return {
    inspectionMode: 'automated_media',
    mediaReceived: true,
    overallStatus: hasError ? 'failed' : hasWarn ? 'warnings' : 'passed',
    findings
  };
}
