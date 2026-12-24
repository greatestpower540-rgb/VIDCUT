# VIDCUT export pipeline

## Current stage

The editor can compile its non-destructive timeline into a versioned `VideoExportPlan` using `compileExportPlan(project)`. The plan is deterministic and includes:

- project dimensions, frame rate, and total duration;
- tracks in project order, with clips sorted by timeline start;
- each clip's source URI, source in/out points, timeline start/end, playback rate, and effective audio mute/volume;
- project and plan version identifiers for future renderer compatibility.

## Renderer boundary

The plan compiler is platform-independent and does not encode or modify media. A native Android/iOS renderer must consume this contract to produce a playable output file. The app must not report export success until that renderer returns a completed file URI and the file has been verified.

## Next implementation work

1. Add a native rendering module with Android and iOS implementations.
2. Map video clips to source trim ranges and timeline positions.
3. Apply playback-rate changes and audio gain/mute.
4. Composite tracks and encode the selected output dimensions/frame rate.
5. Report progress, cancellation, and renderer errors to the editor.
6. Save the completed file to device media storage with explicit permission handling.

## Validation

Run `npm test` to execute timeline and export-plan unit tests, and `npm run typecheck` for TypeScript validation.
