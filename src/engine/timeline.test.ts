import {
  addMediaClip,
  clipDuration,
  createEmptyProject,
  projectDuration,
  setClipSpeed,
  splitClip,
  trimClip,
  validateProject
} from "./timeline";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const base = createEmptyProject("Engine test");
const added = addMediaClip(base, {
  id: "clip-a",
  uri: "file:///sample.mp4",
  name: "sample.mp4",
  durationMs: 10000
});
if (added.ok === false) throw new Error(added.error);
assert(projectDuration(added.project) === 10000, "duration should match source");

const trimmed = trimClip(added.project, "clip-a", 1000, 8000);
if (trimmed.ok === false) throw new Error(trimmed.error);
assert(projectDuration(trimmed.project) === 7000, "trimmed duration should be 7 seconds");

const split = splitClip(trimmed.project, "clip-a", 3500);
if (split.ok === false) throw new Error(split.error);
assert(split.project.tracks[0].clips.length === 2, "split should create two timeline segments");
assert(projectDuration(split.project) === 7000, "split should preserve total duration");

const speed = setClipSpeed(split.project, "clip-a", 2);
if (speed.ok === false) throw new Error(speed.error);
assert(clipDuration(speed.project.tracks[0].clips[0]) === 1750, "2x speed should shorten first segment duration");
assert(projectDuration(speed.project) === 7000, "speed change should preserve the later segment timeline position");

assert(validateProject(speed.project).length === 0, "valid project should pass validation");

const boundedTrim = trimClip(added.project, "clip-a", 2000, 50000);
if (boundedTrim.ok === false) throw new Error(boundedTrim.error);
assert(boundedTrim.project.tracks[0].clips[0].sourceOutMs === 10000, "trim must never extend beyond original media");
assert(boundedTrim.project.tracks[0].clips[0].sourceInMs === 2000, "trim should retain requested source start");

const invalidTrim = trimClip(added.project, "clip-a", Number.NaN, 5000);
assert(invalidTrim.ok === false, "trim should reject non-finite boundaries");

const corrupt = JSON.parse(JSON.stringify(added.project));
corrupt.tracks[0].clips[0].playbackRate = Number.NaN;
assert(validateProject(corrupt).some(error => error.includes("non-finite")), "validation should reject NaN clip values");
