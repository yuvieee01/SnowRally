# Visual rendering requirements

Stage 2 is implemented in sub-stages. Verification below distinguishes visual inspection from effects that still need focused comparison.

| Technology | Status | Actual approach and files | Performance and limitations | Verification |
|---|---|---|---|---|
| Procedural noise | IMPLEMENTED — VERIFIED | Seamless multi-octave generated snow maps, src/snowMaterials.ts, src/world.ts | 256² maps repeat every 12 m | Snow variation visible in browser |
| Normal maps | IMPLEMENTED — VERIFIED | Height-derived normals, src/snowMaterials.ts, src/world.ts | Normal strength kept low on ice | Surface detail visible in browser |
| Roughness maps | IMPLEMENTED — VERIFIED | Generated roughness texture, distinct snow, ice, rubber and paint material values in src/world.ts | Shared map, scalar material differences | Snow and ice appearance inspected |
| Ambient occlusion | IMPLEMENTED — VERIFIED | Radial contact decals beneath trees and vehicle, src/winterLighting.ts, src/world.ts, src/main.ts | Baked approximation, no screen-space AO | Contact grounding inspected in browser |
| HDRI sky | IMPLEMENTED — VERIFIED | Procedural half-float equirectangular sky and PMREM, src/winterLighting.ts | Generated at 512 × 256, synthetic sky | Winter lighting and reflections inspected |
| Soft shadows | IMPLEMENTED — VERIFIED | PCF shadow maps, grouped tree casters, src/world.ts | Resolution 256–1024 by preset | Forest and vehicle shadows visible |
| Planar reflection | IMPLEMENTED — VERIFIED | Real reflected scene on flat pond, src/iceReflection.ts | 128–512 target, updated every third visible render | Lake inspection shows reflected trees and sky |
| Subsurface scattering | IMPLEMENTED — VERIFIED | Wrapped diffuse shader for snow, src/iceReflection.ts | Approximation, no physical transmission | Grazing-light on/off browser comparison shows softer diffuse snow |
| Particles | IMPLEMENTED — VERIFIED | Pooled soft points driven by speed, throttle, braking, drift, surface and damage, src/environmentEffects.ts | 900-point cap; quality scales emission | Drift spray inspected in browser |
| Volumetric light | IMPLEMENTED — VERIFIED | Spot light and soft beam meshes, src/environmentEffects.ts | Local approximation, no ray marching | Dark-scene browser inspection shows beam and ground illumination |
| Motion blur | IMPLEMENTED — VERIFIED | Optional radial speed blur, src/cinematicRenderer.ts | Approximation, central view stays sharp | Matched-speed browser comparison at zero and maximum showed edge blur |
| Colour grade | IMPLEMENTED — VERIFIED | Restrained warm highlights and cool shadows, src/cinematicRenderer.ts | One combined postprocessing pass | Final scene inspected in browser |

## Stage 2.0 vehicle animation
IMPLEMENTED — VERIFIED in the development browser. Existing wheels now have named steering pivots and rolling axle groups. Local X rotates the axle and local Y steers front wheels. Signed contact velocity drives spin, drift slip drives countersteer, and the rear pivots remain fixed. The chassis uses damped pitch, roll and impact response. Four wheel heights sample the road profile for visual suspension.

The vehicle inspection view was used for forward, reverse, braking, left and right steering, drift, stop and uneven road. Automated axle and steering regression tests also pass. Suspension is visual and does not add rigid-body jumps.

## Remaining verification
Measure GPU time and memory on representative hardware and review performance across desktop browsers. Snow scattering, headlights and speed blur were compared in development inspection views. These approximations remain subject to playtesting.
