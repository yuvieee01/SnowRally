# Testing

| Scenario | Expected | Actual |
|---|---|---|
| Production build | TypeScript and Vite succeed | PASS, npm run build |
| Track queries | Centerline and surface classification agree | PASS, automated |
| Acceleration, braking, reverse | Speed rises, falls and becomes negative | PASS, automated |
| Drift and boost | Slip earns charge and XP, boost spends charge | PASS, automated |
| Surfaces | Ice retains more lateral velocity than snow | PASS, automated |
| Collision and recovery | Boundary causes damage, recovery stays near the track | PASS, automated |
| Browser menu and controls | Guide opens and closes, start enters driving | PASS, in-app browser |
| Browser driving | W raises displayed speed, W+D steers and shows drift feedback | PASS, in-app browser |
| Browser recovery | R resets speed to zero | PASS, in-app browser |
| Browser pause | Pause, restart and return to menu work | PASS, in-app browser |

The browser was the desktop in-app browser with WebGL. Brake/reverse, boost expenditure and ice grip were verified in simulation tests, with extended manual driving still recommended. No cross-browser or hardware performance benchmark has been completed. Vercel deployment was not verified because deployment access was not provided.

Steering direction regression — PASS, automated yaw-direction test for A and D.

Drift input regression — PASS, automated tests confirm steering alone and stationary drift do not earn XP. Escape pause and resume — PASS in the in-app browser.

Full boost burst — PASS, automated tests verify release does not interrupt spending and holding does not retrigger.

## Stage 2 browser verification

| Scenario | Result |
|---|---|
| Forward and reverse wheels | PASS, signed axle positions and visible spoke movement |
| Brake and stop | PASS, slowdown and unchanged stopped axle at 1.5 and 2 seconds |
| Left and right steering | PASS, opposite front angles; rear wheels stay unsteered |
| Drift | PASS, countersteer and spray visible in inspection |
| Uneven road | PASS, visual wheel height and chassis response inspected |
| Snow and tire tracks | PASS, surface variation and persistent trails visible |
| Winter sky and shadows | PASS, scene and forest shadows rendered |
| Frozen lake | PASS, moving planar reflection renders trees and sky |
| Graphics settings | PASS, low, medium, high and blur disable controls |
| Snow scattering | PASS, grazing-light on/off comparison |
| Headlight beams | PASS, dark-scene inspection shows beam and road illumination |
| Speed blur | PASS, matched-speed zero/maximum comparison shows edge blur |

Build and 12 automated tests pass. Desktop in-app browser measurements varied with scene and interaction. Observed roughly 56–60 FPS in several views and about 30 FPS during one driving interaction. Example inspection reading was 59 FPS, 1.4 ms CPU submission, 144 draw calls, 188k triangles and 13 textures. Lake inspection showed approximately 42 FPS during capture with 148 calls, 326k triangles and 12 textures. These are brief observations, not a hardware benchmark. GPU time and memory in bytes were not measured.

Development views use query parameters documented in ARCHITECTURE.md. Local screenshots are in artifacts/stage2 and are ignored by Git.

## Stage 2.6

Production build and 19 automated tests pass. Tests cover gradual steering, speed-dependent limits, bounded assistance, straight stability, drift recovery, surface bands, speed conversion and calibration. Run `npm run calibrate` for the reproducible straight snow measurements in VEHICLE_HANDLING.md.

The in-app browser was used to accelerate, steer on snow and ice, initiate slides with Shift, and pause and resume with Escape. Browser input timing and boundary collisions limited sustained driving. The browser showed XP during one snow drift, and a shorter attempt earned no XP. Full-reserve boost expenditure and precise recovery are covered by simulation tests. Extended owner driving and subjective approval remain pending.

The visual references describe a more realistic winter rally environment than the current procedural prototype. Stage 2.6 preserves the existing scene. Photorealistic vehicles, dense natural forest and mountain scenery remain future visual work.

## Handling redesign
Automated tests cover acceleration, gentle and tight turns in both directions, high-speed cornering, drift initiation, countersteer, release, recovery, surface changes and matching 60/144 Hz simulation results. The production build passes. The straight-line calibration is available through npm run calibrate.

Browser verification of this redesign remains pending. Automatic approval review could not authorize the local browser origin because the usage limit was reached. Earlier browser tests applied to the previous model.
