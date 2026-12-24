# VIDCUT

A mobile-first video editing application for Android and iOS.

## Current application foundation
- Expo / React Native app structure with a black-and-silver identity.
- Import videos from the device library and preview the selected source.
- Timeline UI connected to the non-destructive editing model.
- Add multiple video clips to the project timeline.
- Select timeline segments.
- Trim 500 ms from a selected segment's start or end.
- Split a selected segment at its midpoint.
- Change a segment's playback-rate metadata.
- Timeline duration reflects trims, splits and playback speed.

## Editing engine
The engine lives in `src/engine`. It models video, audio and text tracks, clip source ranges, timeline positions, playback speed, volume and mute state. Operations return a new project object and preserve original source URIs.

Run the engine tests with:

```sh
npm install
npm test
```

## Run the app
1. Install Node.js on a development computer.
2. Run `npm install`.
3. Run `npx expo start`.
4. Open the project on a supported device using Expo Go.

## Important current limitations
The current trim, split and speed controls update the project timeline model; they do not yet alter the video frames played in the preview. A native media-rendering/export pipeline is still required to generate a finished edited movie. Multi-track audio mixing, transitions, effects, text rendering and export are not complete. The app has not yet been built and tested on physical Android and iOS devices.
