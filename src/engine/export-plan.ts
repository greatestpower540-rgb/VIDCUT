import { clipDuration, projectDuration, validateProject, type EditProject, type TimelineClip, type TimelineTrack } from "./timeline";

export interface ExportClip {
  id: string;
  sourceUri: string;
  sourceName: string;
  kind: TimelineClip["kind"];
  timelineStartMs: number;
  timelineEndMs: number;
  sourceInMs: number;
  sourceOutMs: number;
  playbackRate: number;
  volume: number;
  muted: boolean;
}

export interface ExportTrack {
  id: string;
  kind: TimelineTrack["kind"];
  muted: boolean;
  clips: ExportClip[];
}

export interface VideoExportPlan {
  version: 1;
  projectId: string;
  width: number;
  height: number;
  frameRate: number;
  durationMs: number;
  tracks: ExportTrack[];
}

export type ExportPlanResult =
  | { ok: true; plan: VideoExportPlan }
  | { ok: false; errors: string[] };

/**
 * Converts the edit model into a deterministic renderer input.
 * This does not encode media itself; a platform renderer consumes this plan.
 */
export function compileExportPlan(project: EditProject): ExportPlanResult {
  const errors = validateProject(project);
  if (errors.length) return { ok: false, errors };

  const tracks: ExportTrack[] = project.tracks.map(track => ({
    id: track.id,
    kind: track.kind,
    muted: track.muted,
    clips: [...track.clips]
      .sort((a, b) => a.timelineStartMs - b.timelineStartMs)
      .map(clip => ({
        id: clip.id,
        sourceUri: clip.sourceUri,
        sourceName: clip.sourceName,
        kind: clip.kind,
        timelineStartMs: clip.timelineStartMs,
        timelineEndMs: clip.timelineStartMs + clipDuration(clip),
        sourceInMs: clip.sourceInMs,
        sourceOutMs: clip.sourceOutMs,
        playbackRate: clip.playbackRate,
        volume: track.muted || clip.muted ? 0 : clip.volume,
        muted: track.muted || clip.muted
      }))
  }));

  return {
    ok: true,
    plan: {
      version: 1,
      projectId: project.id,
      width: project.width,
      height: project.height,
      frameRate: project.frameRate,
      durationMs: projectDuration(project),
      tracks
    }
  };
}
