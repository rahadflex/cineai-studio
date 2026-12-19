/**
 * CineAI Studio — Autonomous AI Director Planner (Phase 4)
 *
 * Offline-safe structural planner that splits a story concept into discrete,
 * provider-sized scene clips (never requesting a 60-minute single video call).
 * When an online LLM provider is configured, its output can enrich these fields.
 */

const PERSONA_NOTES = {
  professional: 'Concise, industry-standard production directions.',
  friendly: 'Encouraging, beginner-friendly explanations with clear defaults.',
  expert: 'Detailed cinematography, lens, lighting ratio, and pacing notes.'
};

const MODE_CHECKPOINTS = {
  automatic: ['paid_cost_approval', 'final_publish_approval'],
  guided: ['script_approval', 'character_approval', 'storyboard_approval', 'paid_cost_approval', 'final_qc_approval', 'final_publish_approval'],
  manual: ['script_approval', 'character_approval', 'storyboard_approval', 'provider_selection', 'paid_cost_approval', 'edit_approval', 'final_qc_approval', 'final_publish_approval']
};

export function createProductionPlan({
  projectId,
  title,
  prompt,
  languageCode = 'en',
  directorMode = 'guided',
  directorPersona = 'professional',
  targetDurationSec = 60,
  clipDurationSec = 6,
  aspectRatio = '16:9'
}) {
  if (!projectId || !String(title || '').trim()) {
    throw new Error('Production plan requires projectId and title.');
  }

  const clampedTotalSec = Math.min(Math.max(Number(targetDurationSec) || 6, 4), 3600);
  const clampedClipSec = Math.min(Math.max(Number(clipDurationSec) || 6, 4), 10);
  const sceneCount = Math.ceil(clampedTotalSec / clampedClipSec);
  const rawParagraphs = String(prompt || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const scenes = [];
  let remainingSec = clampedTotalSec;
  for (let i = 0; i < sceneCount; i += 1) {
    const durationSec = Math.min(clampedClipSec, remainingSec);
    remainingSec -= durationSec;
    const beatText = rawParagraphs[i % Math.max(rawParagraphs.length, 1)] || `${title} — beat ${i + 1}`;
    const stage = i === 0 ? 'establishing' : i === sceneCount - 1 ? 'resolution' : 'progression';

    scenes.push({
      order: i + 1,
      title: `Scene ${i + 1} (${stage})`,
      synopsis: beatText,
      targetDurationMs: durationSec * 1000,
      languageCode,
      aspectRatio,
      cameraDirection: stage === 'establishing' ? 'Wide establishing shot, slow push-in' : stage === 'resolution' ? 'Slow pull-back to closing frame' : 'Medium shot, motivated movement',
      lightingNotes: 'Balanced cinematic key with soft fill; maintain continuity with prior scene',
      motionNotes: 'Natural subject motion, stable camera',
      musicCue: i === 0 ? 'Intro theme fade in' : i === sceneCount - 1 ? 'Outro resolve' : 'Continue bed',
      sfxCue: 'Match environment ambience',
      status: 'planned',
      qcStatus: 'not_inspected'
    });
  }

  return {
    projectId,
    title,
    directorMode,
    directorPersona,
    personaGuidance: PERSONA_NOTES[directorPersona] || PERSONA_NOTES.professional,
    approvalCheckpoints: MODE_CHECKPOINTS[directorMode] || MODE_CHECKPOINTS.guided,
    totalDurationSec: clampedTotalSec,
    clipDurationSec: clampedClipSec,
    sceneCount: scenes.length,
    generationStrategy: 'scene_based_incremental_assembly',
    scenes,
    generatedBy: 'local_deterministic_planner',
    requiresOnlineProviderForMedia: true
  };
}
