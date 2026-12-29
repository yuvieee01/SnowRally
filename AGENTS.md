# Snow Rally development guide

Build a desktop-browser simcade snow rally game with cinematic winter forests, satisfying drifting, local racing, online rooms and relaxing endless driving. GAME_DESIGN.md and the owner's master prompt define approved scope. Third-person chase camera is primary.

## Rules
- Never invent or silently change requirements, remove difficult features, or claim unverified work complete.
- Do not start the next stage without explicit owner approval. Ask about important ambiguous requirements before irreversible decisions.
- Keep physics, input, rendering, track, UI and future networking modular. Centralize tunables. Use TypeScript with explicit interfaces, consistent formatting and deterministic simulation steps.
- Document dependency choices and reasons. Use original procedural or properly licensed assets; label placeholders and maintain ASSET_MANIFEST.md. Never present fake multiplayer or placeholder assets as final.
- Update affected specifications, PROGRESS.md and CHANGELOG.md at meaningful milestones. Append important decisions to DECISIONS.md without rewriting history.
- Run tests and production builds, check runtime and browser behavior where possible. Record actual results and limitations in TESTING.md. Do not claim browser testing from inspection.
- Document approximations, reasons, intended final implementation and remaining work. Mark undecided items PENDING OWNER APPROVAL or PROPOSED — NOT APPROVED. Mark verified work only with evidence.
- Use Git to track changes. Preserve existing work and never commit secrets.

## Stage 2 visual work
- Keep visual effects tied to simulation state and use shared terrain sampling.
- Verify each sub-stage in a browser before advancing. Record effect-specific evidence and limitations in VISUAL_RENDERING_REQUIREMENTS.md and TESTING.md.
- Preserve the V1 controls and gameplay. Bound particle pools, reflection resolution and shadow cost.
- Local development documents stay ignored by Git. README.md is the public project overview.

## Stage 2.6 handling

Keep steering, yaw and slip authoritative in physics. Wheel pivots must use the simulated steering and bounded assist. Run `npm run calibrate` after changing speed parameters. Stage 3 remains pending owner approval.

## Handling redesign
Keep world velocity independent of heading. Verify steering, grip, drift and recovery separately. Keep reference research and tuning notes in VEHICLE_HANDLING.md. Owner approval remains required before Stage 3.
