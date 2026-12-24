import {
  addMediaClip,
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
assert(added.ok, "media should be added");
if (!added.ok) throw new Error(added.error);
assert(projectDuration(added.project) === 10000, "duration should match source");

const trimmed = trimClip(added.project, "clip-a", 1000, 8000);
assert(trimmed.ok, "clip should trim");
if (!trimmed.ok) throw new Error(trimmed.error);
assert(projectDuration(trimmed.project) === 7000, "trimmed duration should be 7 seconds");

const split = splitClip(trimmed.project, "clip-a", 3500);
assert(split.ok, "clip should split at an interior point");
if (!split.ok) throw new Error(split.error);
assert(split.project.tracks[0].clips.length === 2, "split should create two timeline segments");
assert(projectDuration(split.project) === 7000, "split should preserve total duration");

const speed = setClipSpeed(split.project, "clip-a", 2);
assert(speed.ok, "valid speed should be accepted");
if (!speed.ok) throw new Error(speed.error);
assert(projectDuration(speed.project) === 6500, "2x speed should shorten first segment duration");

assert(validateProject(speed.project).length === 0, "valid project should pass validation");
