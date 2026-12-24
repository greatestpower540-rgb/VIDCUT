import { test } from "node:test";
import assert from "node:assert/strict";
import { addMediaClip, createEmptyProject, setClipSpeed, trimClip } from "./timeline";
import { compileExportPlan } from "./export-plan";

test("compiles ordered clips and preserves source edit ranges", () => {
  let project = createEmptyProject("Export test");
  const added = addMediaClip(project, { id: "v1", uri: "file:///one.mp4", name: "one.mp4", durationMs: 10000 });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  project = added.project;
  const trimmed = trimClip(project, "v1", 1000, 9000);
  assert.equal(trimmed.ok, true);
  if (!trimmed.ok) return;
  const sped = setClipSpeed(trimmed.project, "v1", 2);
  assert.equal(sped.ok, true);
  if (!sped.ok) return;

  const result = compileExportPlan(sped.project);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const clip = result.plan.tracks[0].clips[0];
  assert.equal(clip.sourceInMs, 1000);
  assert.equal(clip.sourceOutMs, 9000);
  assert.equal(clip.playbackRate, 2);
  assert.equal(clip.timelineEndMs - clip.timelineStartMs, 4000);
  assert.equal(result.plan.width, 1080);
  assert.equal(result.plan.height, 1920);
});

test("applies track mute to every exported clip", () => {
  const project = createEmptyProject();
  const added = addMediaClip(project, { id: "v1", uri: "file:///one.mp4", name: "one.mp4", durationMs: 5000 });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  added.project.tracks[0].muted = true;
  const result = compileExportPlan(added.project);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.plan.tracks[0].clips[0].muted, true);
  assert.equal(result.plan.tracks[0].clips[0].volume, 0);
});
