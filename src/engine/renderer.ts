import type { VideoExportPlan } from "./export-plan";

export type ExportStatus = "queued" | "preparing" | "rendering" | "finalizing" | "completed" | "cancelled" | "failed";

export interface ExportProgress {
  status: ExportStatus;
  progress: number;
  message: string;
}

export interface ExportOptions {
  container: "mp4";
  videoCodec: "h264";
  audioCodec: "aac";
  quality: "standard" | "high";
}

export interface RenderResult {
  uri: string;
  fileName: string;
  durationMs: number;
  width: number;
  height: number;
}

export interface NativeVideoRenderer {
  render(
    plan: VideoExportPlan,
    options: ExportOptions,
    onProgress: (progress: ExportProgress) => void
  ): Promise<RenderResult>;
  cancel(): Promise<void>;
}

export type ExportJobResult =
  | { ok: true; output: RenderResult }
  | { ok: false; reason: "cancelled" | "unavailable" | "failed"; message: string };

/**
 * Validates renderer output before the UI is allowed to show export success.
 * A renderer must be provided by a native platform module; no fake output is created.
 */
export async function runExportJob(
  renderer: NativeVideoRenderer | null,
  plan: VideoExportPlan,
  options: ExportOptions,
  onProgress: (progress: ExportProgress) => void
): Promise<ExportJobResult> {
  if (!renderer) {
    return {
      ok: false,
      reason: "unavailable",
      message: "Native video rendering is not installed in this build yet."
    };
  }

  try {
    onProgress({ status: "preparing", progress: 0, message: "Preparing video…" });
    const output = await renderer.render(plan, options, onProgress);
    if (!output.uri || !output.fileName || output.durationMs <= 0) {
      return { ok: false, reason: "failed", message: "Renderer returned an invalid output file." };
    }
    onProgress({ status: "completed", progress: 1, message: "Export complete." });
    return { ok: true, output };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown rendering error.";
    if (/cancel/i.test(message)) {
      onProgress({ status: "cancelled", progress: 0, message: "Export cancelled." });
      return { ok: false, reason: "cancelled", message };
    }
    onProgress({ status: "failed", progress: 0, message });
    return { ok: false, reason: "failed", message };
  }
}
