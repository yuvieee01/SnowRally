# Architecture

## Stack
TypeScript and Vite provide typed modules and a fast static build. Three.js provides WebGL scene rendering, instancing, cameras, materials and future render targets. Its explicit render loop supports later split-screen viewports. A small custom fixed-step planar vehicle model provides tunable simcade behavior without a full rigid-body engine. Evaluate a physics engine if jumps or complex contacts exceed this model. No UI framework is needed for the initial HUD.

## Runtime
The application owns a fixed-step simulation with bounded frame catch-up and interpolated chase camera smoothing. Input maps physical keyboard codes to actions and clears on blur. Vehicle simulation owns acceleration, braking, lateral slip, drift charge and surface grip. Track queries provide road proximity and safe recovery. Rendering owns scene geometry and camera; DOM overlays own menu and HUD. Future audio should respond to simulation events through Web Audio with licensed assets.

## Multiplayer and deployment
Vercel serves the static build. Persistent sessions require a separate long-lived authoritative room service, such as a hosted WebSocket server on a container platform. Evaluate deployment, scaling and cost before Stage 5. Room processes should own clocks, simulation, collision and host permissions, distribute snapshots and elect a host on disconnect. Clients can interpolate snapshots. Serverless functions may handle short-lived HTTP operations, with shared storage for discovery if needed. Do not rely on Vercel functions for persistent game sessions.

## Scalability
Use instancing and bounded geometry, cap simulation catch-up and dispose GPU resources when replacing scenes. Future track streaming, LOD, render quality tiers, split-screen scissor viewports and network protocol versioning need separate validation.

## Stage 2 rendering
The existing vehicle now has separate steering pivots and rolling axles in src/vehicleAnimation.ts. Visual suspension samples the shared road height field in src/terrain.ts; planar driving physics remain authoritative. Signed contact velocity drives wheel rotation, with damped body pitch and roll. Front wheel pivots follow the simulated steering and bounded assist.

src/snowMaterials.ts generates seamless color, normal and roughness maps. src/tireTracks.ts retains a bounded ring of surface-aligned tread decals. src/winterLighting.ts generates a linear HDR equirectangular sky and PMREM lighting, plus radial contact occlusion textures. Forest instances are spatially grouped for shadow culling.

src/iceReflection.ts owns the planar lake reflector and wrapped-light snow scattering. src/environmentEffects.ts owns pooled wheel spray and approximate headlight beams. src/cinematicRenderer.ts combines a restrained grade, optional radial speed blur and output tone mapping. Quality presets control pixel ratio, shadow and reflection resolution, and spray density.

Development-only query views include ?vehicle-inspection, ?vehicle-inspection&effects, ?lake-inspection and ?render-stats. The statistics show frame rate, CPU submission time, draw calls, triangles and texture count. They do not measure GPU time or memory in bytes.

Additional development comparison flags include &night, &grazing, &no-scattering, &blur-test and &sharp-test. They are ignored in production.

## Stage 2.6 handling

src/physics.ts owns steering rate limits, bicycle-model tyre forces, yaw rate, progressive rear grip and bounded stabilization. src/config.ts contains tunables. The camera smooths heading and considers travel direction during slides. The development-only handling overlay is available with ?handling-debug. The straight calibration rig lives in scripts/calibrate.ts.

## Handling redesign
The planar model uses speed-dependent steering, a grip-limited yaw target and bounded lateral correction. src/interpolation.ts interpolates render poses between fixed simulation ticks. The development telemetry overlay shows heading and travel directions. Surface parameters and handling limits live in src/config.ts.
