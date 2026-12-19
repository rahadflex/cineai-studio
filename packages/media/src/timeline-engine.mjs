/**
 * CineAI Studio — Timeline Engine, SRT/VTT Export & Safe FFmpeg Arg Builder (Phase 4)
 * Zero-dependency ES module.
 */

export class TimelineHistory {
  constructor(initialTracks = []) {
    this._past = [];
    this._future = [];
    this.tracks = structuredClone(initialTracks);
  }

  commit(mutator) {
    this._past.push(structuredClone(this.tracks));
    this._future = [];
    mutator(this.tracks);
    return this.tracks;
  }

  undo() {
    if (this._past.length === 0) return false;
    this._future.push(structuredClone(this.tracks));
    this.tracks = this._past.pop();
    return true;
  }

  redo() {
    if (this._future.length === 0) return false;
    this._past.push(structuredClone(this.tracks));
    this.tracks = this._future.pop();
    return true;
  }
}

export function splitClipAt(clip, splitOffsetMs) {
  if (splitOffsetMs <= 0 || splitOffsetMs >= clip.durationMs) {
    throw new Error('Split offset must lie strictly inside clip duration.');
  }
  const first = {
    ...clip,
    id: `${clip.id}_a`,
    durationMs: splitOffsetMs,
    sourceOutMs: (clip.sourceInMs || 0) + splitOffsetMs
  };
  const second = {
    ...clip,
    id: `${clip.id}_b`,
    startMs: clip.startMs + splitOffsetMs,
    durationMs: clip.durationMs - splitOffsetMs,
    sourceInMs: (clip.sourceInMs || 0) + splitOffsetMs
  };
  return [first, second];
}

export function trimClip(clip, { trimStartMs = 0, trimEndMs = 0 } = {}) {
  const newDuration = clip.durationMs - trimStartMs - trimEndMs;
  if (newDuration <= 0) {
    throw new Error('Trim removes the entire clip duration.');
  }
  return {
    ...clip,
    startMs: clip.startMs + trimStartMs,
    sourceInMs: (clip.sourceInMs || 0) + trimStartMs,
    durationMs: newDuration
  };
}

export function getTimelineDurationMs(tracks = []) {
  let maxEnd = 0;
  for (const track of tracks) {
    for (const clip of track.clips || []) {
      const end = (clip.startMs || 0) + (clip.durationMs || 0);
      if (end > maxEnd) maxEnd = end;
    }
  }
  return maxEnd;
}

function formatTime(ms, separator = ',') {
  const clamped = Math.max(0, Math.floor(ms));
  const hours = String(Math.floor(clamped / 3600000)).padStart(2, '0');
  const minutes = String(Math.floor((clamped % 3600000) / 60000)).padStart(2, '0');
  const seconds = String(Math.floor((clamped % 60000) / 1000)).padStart(2, '0');
  const millis = String(clamped % 1000).padStart(3, '0');
  return `${hours}:${minutes}:${seconds}${separator}${millis}`;
}

export function exportSrt(subtitles = []) {
  return subtitles
    .slice()
    .sort((a, b) => a.startMs - b.startMs)
    .map((s, idx) => `${idx + 1}\n${formatTime(s.startMs, ',')} --> ${formatTime(s.endMs, ',')}\n${s.text}`)
    .join('\n\n') + (subtitles.length ? '\n' : '');
}

export function exportVtt(subtitles = []) {
  const body = subtitles
    .slice()
    .sort((a, b) => a.startMs - b.startMs)
    .map((s) => `${formatTime(s.startMs, '.')} --> ${formatTime(s.endMs, '.')}\n${s.text}`)
    .join('\n\n');
  return `WEBVTT\n\n${body}${body ? '\n' : ''}`;
}

/**
 * Returns an argv array suitable for child_process.spawn (never string-interpolated shell).
 */
export function buildFfmpegExportArgs({
  inputPath,
  outputPath,
  videoCodec = 'libx264',
  audioCodec = 'aac',
  fps = 24,
  width = 1920,
  height = 1080,
  videoBitrate = '8M',
  audioBitrate = '192k'
}) {
  if (!inputPath || !outputPath) {
    throw new Error('FFmpeg export requires inputPath and outputPath.');
  }
  return [
    '-y',
    '-i', String(inputPath),
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
    '-r', String(fps),
    '-c:v', String(videoCodec),
    '-b:v', String(videoBitrate),
    '-c:a', String(audioCodec),
    '-b:a', String(audioBitrate),
    '-movflags', '+faststart',
    String(outputPath)
  ];
}
