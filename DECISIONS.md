# Decisions

## D001 — 2026-06-22
Decision: Use TypeScript, Vite and Three.js with a custom planar vehicle simulation.
Reason: Explicit rendering control and tunable browser-friendly driving with a static deployment.
Alternatives: Full game engine, heavier rigid-body simulation.
Impact: Complex physical jumps and network authority require future work.

## D002 — 2026-06-22
Decision: Serve the client on Vercel and plan a separate persistent room service.
Reason: Persistent realtime sessions need long-lived connections.
Alternatives: Serverless-only sessions.
Impact: Stage 5 requires separate hosting and operational planning.
