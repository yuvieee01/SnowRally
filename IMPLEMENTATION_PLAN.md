# Implementation plan

Stages require owner approval before advancing.

| Stage | Scope | Acceptance |
|---|---|---|
| 0 | Inspect, choose stack, document, scaffold, Vercel config | Initial app builds and launches |
| 1 | Menu, finite snowy prototype, one placeholder car, chase camera, driving, drift, earned boost, snow/ice, collisions, nearby recovery, HUD, restart/menu | Browser driving verified, build passes, no critical runtime errors; deployment verified if access exists |
| 2 | All twelve visual technologies, snow/ice detail, headlights and atmosphere | Each individually tested or owner-approved alternative |
| 3 | Endless forest generation, streaming, smooth transitions, ambience and hazard-free driving | Continuous enjoyable driving and nearby recovery |
| 4 | Vertical split-screen, vehicles, collisions, countdown, circuit/stage formats, laps, leaderboard, minimap and results | Both players race independently and finish; keyboard conflicts tested |
| 5 | Real network rooms, lobby, host controls and migration, synchronization and results | Up to ten actual network clients supported and tested |
| 6 | Performance, audio, UX, compatibility, reliability and deployment | Browser and performance validation and final deployment |

Stage 1 depends on Stage 0. Stage 2 depends on playable foundation. Stage 3 follows visual work, Stage 4 follows stable driving, Stage 5 follows local multiplayer, Stage 6 follows feature integration. Visual milestones are individually tracked in VISUAL_RENDERING_REQUIREMENTS.md.

## Stage 2 sub-stages
- 2.0 Vehicle animation — IMPLEMENTED — VERIFIED through browser inspection and unit tests.
- 2.1 Snow materials and persistent tire tracks — IMPLEMENTED — VERIFIED in browser.
- 2.2 HDR sky, contact occlusion and soft shadows — IMPLEMENTED — VERIFIED in browser.
- 2.3 Planar reflections — IMPLEMENTED — VERIFIED in lake inspection. Snow scattering — IMPLEMENTED — NOT VERIFIED in isolation.
- 2.4 Wheel spray — IMPLEMENTED — VERIFIED in drift inspection. Headlight beams — IMPLEMENTED — NOT VERIFIED in darker conditions.
- 2.5 Colour grading — IMPLEMENTED — VERIFIED in browser. Motion blur — IMPLEMENTED — NOT VERIFIED in a focused moving comparison.
- Stage 3 remains unstarted.
