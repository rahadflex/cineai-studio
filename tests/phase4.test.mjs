import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createCharacterDna,
  buildCharacterPromptAnchor,
  findDuplicateCharacters
} from '../packages/core/src/character-dna.mjs';
import { createProductionPlan } from '../packages/core/src/director-planner.mjs';
import { inspectScene } from '../packages/core/src/qc-inspector.mjs';
import {
  TimelineHistory,
  splitClipAt,
  trimClip,
  getTimelineDurationMs,
  exportSrt,
  exportVtt,
  buildFfmpegExportArgs
} from '../packages/media/src/timeline-engine.mjs';

test('Character DNA builds prompt anchors and detects duplicates', () => {
  const c = createCharacterDna({
    name: 'Aarav',
    ageRange: 'late 20s',
    faceFeatures: 'sharp jawline',
    hairStyle: 'short dark wavy hair',
    wardrobe: 'navy rain jacket'
  });
  const anchor = buildCharacterPromptAnchor(c);
  assert.match(anchor, /Aarav/);
  assert.match(anchor, /navy rain jacket/);
  assert.equal(findDuplicateCharacters([c], 'aarav').length, 1);
});

test('AI Director planner splits long productions into discrete clips capped at 60m', () => {
  const plan = createProductionPlan({
    projectId: 'proj_1',
    title: 'River Echoes',
    prompt: 'Opening over tea gardens.\nBoat departs at dusk.',
    directorMode: 'guided',
    directorPersona: 'expert',
    targetDurationSec: 18,
    clipDurationSec: 6
  });
  assert.equal(plan.sceneCount, 3);
  assert.equal(plan.generationStrategy, 'scene_based_incremental_assembly');
  assert.equal(plan.approvalCheckpoints.includes('paid_cost_approval'), true);
  assert.equal(plan.scenes.reduce((s, x) => s + x.targetDurationMs, 0), 18000);

  const hourPlan = createProductionPlan({
    projectId: 'proj_hr',
    title: 'Feature Film',
    prompt: 'Full movie',
    targetDurationSec: 9999,
    clipDurationSec: 10
  });
  assert.equal(hourPlan.totalDurationSec, 3600);
  assert.equal(hourPlan.sceneCount, 360);
});

test('QC inspector never fakes visual inspection and flags missing consent', () => {
  const scene = { synopsis: 'Hero walks through rain', targetDurationMs: 5000 };
  const noMedia = inspectScene({ scene, mediaReceived: false });
  assert.equal(noMedia.overallStatus, 'not_inspected');
  assert.equal(noMedia.inspectionMode, 'metadata_only');

  const unconsented = inspectScene({
    scene,
    mediaReceived: false,
    characters: [{ name: 'Actor X', isRealisticLikeness: true, consentVerified: false }]
  });
  assert.equal(unconsented.overallStatus, 'failed');
  assert.equal(unconsented.findings.some((f) => f.code === 'CONSENT_REQUIRED'), true);
});

test('Timeline supports split, trim, duration calculation, and undo/redo', () => {
  const clip = { id: 'c1', startMs: 0, durationMs: 6000, sourceInMs: 0 };
  const [a, b] = splitClipAt(clip, 2500);
  assert.equal(a.durationMs, 2500);
  assert.equal(b.startMs, 2500);
  assert.equal(b.durationMs, 3500);

  const trimmed = trimClip(a, { trimStartMs: 500, trimEndMs: 500 });
  assert.equal(trimmed.startMs, 500);
  assert.equal(trimmed.durationMs, 1500);

  const history = new TimelineHistory([{ id: 'v1', clips: [clip] }]);
  history.commit((tracks) => { tracks[0].clips = [a, b]; });
  assert.equal(getTimelineDurationMs(history.tracks), 6000);
  assert.equal(history.tracks[0].clips.length, 2);
  assert.equal(history.undo(), true);
  assert.equal(history.tracks[0].clips.length, 1);
  assert.equal(history.redo(), true);
  assert.equal(history.tracks[0].clips.length, 2);
});

test('SRT, VTT, and safe FFmpeg argv builder format correctly', () => {
  const subs = [{ startMs: 1200, endMs: 4500, text: 'বৃষ্টি থেমেছে।' }];
  const srt = exportSrt(subs);
  const vtt = exportVtt(subs);
  assert.match(srt, /00:00:01,200 --> 00:00:04,500/);
  assert.match(vtt, /^WEBVTT/);
  assert.match(vtt, /00:00:01\.200 --> 00:00:04\.500/);

  const args = buildFfmpegExportArgs({ inputPath: 'in.mp4', outputPath: 'out.mp4', width: 1920, height: 1080 });
  assert.equal(Array.isArray(args), true);
  assert.equal(args.includes('libx264'), true);
  assert.equal(args[args.length - 1], 'out.mp4');
});
