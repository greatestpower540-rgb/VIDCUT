import { test } from "node:test";
import assert from "node:assert/strict";
import { runExportJob, type NativeVideoRenderer } from "./renderer";
import { createEmptyProject } from "./timeline";
import { compileExportPlan } from "./export-plan";

test("does not claim export success when native renderer is absent", async () => {
  const compiled = compileExportPlan(createEmptyProject());
  assert.equal(compiled.ok, true);
  if (!compiled.ok) return;
  const result = await runExportJob(null, compiled.plan, {
    container: "mp4", videoCodec: "h264", audioCodec: "aac", quality: "high"
  }, () => {});
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "unavailable");
});

test("validates renderer output before reporting success", async () => {
  const compiled = compileExportPlan(createEmptyProject());
  assert.equal(compiled.ok, true);
  if (!compiled.ok) return;
  const renderer: NativeVideoRenderer = {
    render: async () => ({ uri: "file:///output.mp4", fileName: "output.mp4", durationMs: 1200, width: 1080, height: 1920 }),
    cancel: async () => {}
  };
  const events: string[] = [];
  const result = await runExportJob(renderer, compiled.plan, {
    container: "mp4", videoCodec: "h264", audioCodec: "aac", quality: "high"
  }, event => events.push(event.status));
  assert.equal(result.ok, true);
  assert.deepEqual(events, ["preparing", "completed"]);
});

test("rejects empty renderer output", async () => {
  const compiled = compileExportPlan(createEmptyProject());
  assert.equal(compiled.ok, true);
  if (!compiled.ok) return;
  const renderer: NativeVideoRenderer = {
    render: async () => ({ uri: "", fileName: "", durationMs: 0, width: 0, height: 0 }),
    cancel: async () => {}
  };
  const result = await runExportJob(renderer, compiled.plan, {
    container: "mp4", videoCodec: "h264", audioCodec: "aac", quality: "standard"
  }, () => {});
  assert.equal(result.ok, false);
});
