# Progress

## 2026-06-22
Current stage — Stage 1 foundation implemented and locally verified. Stage 2 awaits owner approval.

Completed — Git repository, Vite/TypeScript/Three.js application, all required design documents, finite snowy forest circuit, procedural car, chase camera, keyboard driving, snow and ice grip, drift scoring, earned boost, boundary collision, damage and nearby recovery, HUD, menu, pause and restart.

Testing — production build and five simulation tests pass. Browser menu, acceleration, steering, drift feedback, reset, pause, restart and return to menu checked. See TESTING.md.

Pending — deployment verification on Vercel when access is available, broader browser and performance testing, and all later stages. No final vehicles or external assets selected.

Limitations — planar physics and simple road boundary collisions. No jumps, visual damage, full drift continuity scoring, advanced visual effects or audio yet. Snow and ice visuals are placeholders. No known blocking local test failures.

Steering correction — A/D direction fixed and covered by a passing regression test.

Control correction — E now initiates drift, Left Shift uses boost, and Escape toggles pause. Eight simulation tests and the production build pass. Escape verified in browser.

Control update — Shift drifts and E triggers a full-reserve burst. Ten simulation tests and the production build pass.

## Stage 2 implementation
Implemented wheel rigs, visual suspension, snow maps, persistent tread decals, procedural HDR lighting, contact occlusion, soft shadows, planar lake reflection, snow scattering approximation, wheel spray, headlight beams, colour grade and configurable speed blur. Graphics presets and a development statistics overlay are available.

Browser inspection verified vehicle animation, snow detail and tracks, sky, shadows, lake reflection, spray, grading and settings. The production build and 12 tests pass.

Focused browser comparisons also checked snow scattering, headlight beams in dark conditions and blur at speed. Pending — GPU timing, memory measurements and broad browser testing. The scene remains a finite single-player prototype. Stage 3 has not started.

## Stage 2.6 handling

Implemented progressive steering, tyre-force yaw response, bounded drift assistance, recovery damping, surface parameters, camera smoothing and physics-driven wheel steering. The build and 19 automated tests pass. Browser snow and ice checks were performed. Calibration results are in VEHICLE_HANDLING.md.

PENDING OWNER APPROVAL — extended driving feel and drift control. Stage 3 has not started. The supplied visual references remain a future fidelity target.

## Handling redesign
Implemented grip-limited yaw, progressive rear grip reduction, bounded assistance, surface drive and braking differences, render interpolation and telemetry direction indicators. Automated tests and build pass. Browser verification is blocked by the automatic approval review usage limit. Owner driving approval remains pending. Stage 3 has not started.
