# VIDCUT editing engine

## Timeline model
The engine stores edits as source ranges and timeline positions. The original media URI is retained; trim and split operations only change project metadata.

## Implemented operations
- Create a project with video, audio and text tracks.
- Add media to a compatible unlocked track.
- Calculate clip and project duration, accounting for playback speed.
- Trim a source range.
- Split a clip at a timeline time.
- Change playback speed from 0.25x to 4x.
- Move clips between compatible unlocked tracks.
- Remove clips and validate project consistency.

## Important limitation
This is the editing decision/model layer, not a media renderer. It does not yet cut or encode the source file, render transitions, mix audio, or export a finished movie. Those capabilities require a native media pipeline and device-level tests on Android and iOS.
