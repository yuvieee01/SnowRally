# Changelog

## 2026-06-22
- Initialized project and documented approved design, architecture, rendering roadmap and stage boundaries.
- Added playable Stage 1 forest circuit, procedural vehicle, chase camera, keyboard driving, drift and boost, surface physics, recovery and HUD.
- Added automated simulation tests, Vercel configuration and local setup instructions.
- Verified production build, simulation tests and core browser interactions.
- Corrected reversed A/D steering and added a directional regression test.
- Made E the drift key and Left Shift the boost key. Require controlled drift input for XP and charge. Fixed Escape pause toggling.
- Restored Shift drift and changed E to trigger a full-reserve boost burst.

## Stage 2
- Added vehicle wheel animation, countersteer, visual suspension and shared road undulations.
- Added procedural snow maps and persistent tire impressions.
- Added HDR winter lighting, contact occlusion, soft shadows and real planar lake reflections.
- Added snow spray, headlight beam approximation, colour grading, configurable speed blur and graphics presets.
- Added browser inspection views, render statistics and animation tests.

## Stage 2.6

- Replaced direct yaw steering with progressive steering and a simplified tyre-force model.
- Added bounded stabilization, progressive rear grip recovery and surface bands.
- Connected wheel steering to physics and smoothed the chase camera.
- Added development telemetry, handling regressions and a straight-line calibration command.

## Handling redesign
- Added grip-limited yaw and lateral correction with progressive rear grip recovery.
- Added surface-dependent drive and braking reserve, render interpolation and directional telemetry.
- Added handling and refresh-rate regression tests.
