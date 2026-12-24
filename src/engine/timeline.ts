/**
 * VIDCUT non-destructive timeline model.
 * Times are stored in milliseconds. Source media is never modified by these operations.
 */

export type TrackKind = "video" | "audio" | "text" | "overlay";

export interface TimelineClip {
  id: string;
  sourceUri: string;
  sourceName: string;
  trackId: string;
  kind: TrackKind;
  sourceInMs: number;
  sourceOutMs: number;
  timelineStartMs: number;
  playbackRate: number;
  volume: number;
  muted: boolean;
}

export interface TimelineTrack {
  id: string;
  name: string;
  kind: TrackKind;
  locked: boolean;
  muted: boolean;
  clips: TimelineClip[];
}

export interface EditProject {
  id: string;
  name: string;
  width: number;
  height: number;
  frameRate: number;
  tracks: TimelineTrack[];
}

export type TimelineResult =
  | { ok: true; project: EditProject }
  | { ok: false; error: string };

const clone = (project: EditProject): EditProject => JSON.parse(JSON.stringify(project));

export function clipDuration(clip: TimelineClip): number {
  return Math.max(0, (clip.sourceOutMs - clip.sourceInMs) / clip.playbackRate);
}

export function projectDuration(project: EditProject): number {
  return project.tracks.reduce((max, track) =>
    Math.max(max, ...track.clips.map(c => c.timelineStartMs + clipDuration(c)), 0), 0);
}

export function validateProject(project: EditProject): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  if (!project.width || !project.height || project.width < 1 || project.height < 1) errors.push("Project dimensions must be positive.");
  if (!(project.frameRate > 0 && project.frameRate <= 120)) errors.push("Frame rate must be between 0 and 120.");
  for (const track of project.tracks) {
    if (ids.has(track.id)) errors.push("Track IDs must be unique.");
    ids.add(track.id);
    for (const clip of track.clips) {
      if (ids.has(clip.id)) errors.push("Clip and track IDs must be unique.");
      ids.add(clip.id);
      if (![clip.sourceInMs, clip.sourceOutMs, clip.timelineStartMs, clip.playbackRate, clip.volume].every(Number.isFinite)) errors.push(`Clip ${clip.id} contains a non-finite value.`);
      if (clip.sourceInMs < 0 || clip.sourceOutMs <= clip.sourceInMs) errors.push(`Clip ${clip.id} has invalid source bounds.`);
      if (clip.timelineStartMs < 0) errors.push(`Clip ${clip.id} has a negative timeline position.`);
      if (!(clip.playbackRate >= 0.25 && clip.playbackRate <= 4)) errors.push(`Clip ${clip.id} speed must be between 0.25x and 4x.`);
      if (!(clip.volume >= 0 && clip.volume <= 1)) errors.push(`Clip ${clip.id} volume must be between 0 and 1.`);
      if (clip.trackId !== track.id || clip.kind !== track.kind) errors.push(`Clip ${clip.id} does not match its track.`);
    }
  }
  return errors;
}

function updateClip(project: EditProject, clipId: string, updater: (clip: TimelineClip) => TimelineClip): TimelineResult {
  const next = clone(project);
  let found = false;
  for (const track of next.tracks) {
    track.clips = track.clips.map(clip => {
      if (clip.id !== clipId) return clip;
      found = true;
      return updater(clip);
    });
  }
  if (!found) return { ok: false, error: "Clip not found." };
  const errors = validateProject(next);
  return errors.length ? { ok: false, error: errors[0] } : { ok: true, project: next };
}

export function trimClip(
  project: EditProject,
  clipId: string,
  sourceInMs: number,
  sourceOutMs: number
): TimelineResult {
  if (!Number.isFinite(sourceInMs) || !Number.isFinite(sourceOutMs)) {
    return { ok: false, error: "Trim points must be finite numbers." };
  }
  return updateClip(project, clipId, clip => {
    const nextIn = Math.max(0, Math.min(sourceInMs, clip.sourceOutMs - 1));
    const nextOut = Math.max(nextIn + 1, Math.min(sourceOutMs, clip.sourceOutMs));
    return { ...clip, sourceInMs: nextIn, sourceOutMs: nextOut };
  });
}

export function splitClip(project: EditProject, clipId: string, timelinePositionMs: number): TimelineResult {
  const next = clone(project);
  for (const track of next.tracks) {
    const index = track.clips.findIndex(c => c.id === clipId);
    if (index < 0) continue;
    const original = track.clips[index];
    const elapsed = timelinePositionMs - original.timelineStartMs;
    const sourceSplit = original.sourceInMs + elapsed * original.playbackRate;
    if (elapsed <= 0 || elapsed >= clipDuration(original)) return { ok: false, error: "Split point must be inside the clip." };
    const left: TimelineClip = { ...original, sourceOutMs: sourceSplit };
    const right: TimelineClip = {
      ...original,
      id: `${original.id}-split-${Math.round(timelinePositionMs)}`,
      sourceInMs: sourceSplit,
      timelineStartMs: timelinePositionMs
    };
    track.clips.splice(index, 1, left, right);
    return { ok: true, project: next };
  }
  return { ok: false, error: "Clip not found." };
}

export function setClipSpeed(project: EditProject, clipId: string, playbackRate: number): TimelineResult {
  if (playbackRate < 0.25 || playbackRate > 4) return { ok: false, error: "Speed must be between 0.25x and 4x." };
  return updateClip(project, clipId, clip => ({ ...clip, playbackRate }));
}

export function moveClip(project: EditProject, clipId: string, timelineStartMs: number, targetTrackId?: string): TimelineResult {
  const next = clone(project);
  let moving: TimelineClip | undefined;
  let sourceTrack: TimelineTrack | undefined;
  for (const track of next.tracks) {
    const index = track.clips.findIndex(c => c.id === clipId);
    if (index >= 0) {
      sourceTrack = track;
      moving = track.clips.splice(index, 1)[0];
      break;
    }
  }
  if (!moving || !sourceTrack) return { ok: false, error: "Clip not found." };
  const destination = targetTrackId ? next.tracks.find(t => t.id === targetTrackId) : sourceTrack;
  if (!destination) return { ok: false, error: "Destination track not found." };
  if (destination.locked || destination.kind !== moving.kind) return { ok: false, error: "Destination track is locked or has an incompatible media type." };
  destination.clips.push({ ...moving, timelineStartMs: Math.max(0, timelineStartMs), trackId: destination.id });
  destination.clips.sort((a, b) => a.timelineStartMs - b.timelineStartMs);
  return { ok: true, project: next };
}

export function removeClip(project: EditProject, clipId: string): TimelineResult {
  const next = clone(project);
  for (const track of next.tracks) {
    const before = track.clips.length;
    track.clips = track.clips.filter(c => c.id !== clipId);
    if (track.clips.length !== before) return { ok: true, project: next };
  }
  return { ok: false, error: "Clip not found." };
}

export function createEmptyProject(name = "Untitled project"): EditProject {
  return {
    id: "project-" + Date.now(),
    name,
    width: 1080,
    height: 1920,
    frameRate: 30,
    tracks: [
      { id: "video-1", name: "Video 1", kind: "video", locked: false, muted: false, clips: [] },
      { id: "audio-1", name: "Audio 1", kind: "audio", locked: false, muted: false, clips: [] },
      { id: "text-1", name: "Text 1", kind: "text", locked: false, muted: false, clips: [] }
    ]
  };
}

export function addMediaClip(
  project: EditProject,
  input: { id: string; uri: string; name: string; durationMs: number; kind?: TrackKind }
): TimelineResult {
  const next = clone(project);
  const kind = input.kind || "video";
  const track = next.tracks.find(t => t.kind === kind && !t.locked);
  if (!track) return { ok: false, error: "No available track for this media type." };
  if (input.durationMs <= 0) return { ok: false, error: "Media duration must be positive." };
  track.clips.push({
    id: input.id,
    sourceUri: input.uri,
    sourceName: input.name,
    trackId: track.id,
    kind,
    sourceInMs: 0,
    sourceOutMs: input.durationMs,
    timelineStartMs: projectDuration(next),
    playbackRate: 1,
    volume: 1,
    muted: false
  });
  return { ok: true, project: next };
}
