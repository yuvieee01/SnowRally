# Snow Rally

**A browser-based winter rally driving prototype.**

Drive a rally car through a snowy forest circuit, drift on bends and earn nitro for a boost burst. Built for desktop browsers with WebGL and keyboard controls.

## Play locally

Requires Node.js 22.12 or newer and npm.

```sh
git clone https://github.com/yuvieee01/SnowRally.git
cd SnowRally
npm ci
npm run dev
```

Open the URL printed by Vite.

## Controls

| Action | Key |
| --- | --- |
| Accelerate | W |
| Brake / reverse | S |
| Steer | A / D |
| Drift | Hold Left Shift while steering at speed |
| Boost | E |
| Recover nearby | R |
| Pause / resume | Esc |

Press E once to spend the entire stored boost in a burst.

## Current features

- 3D snowy forest circuit and third-person chase camera
- Simcade driving, drifting and earned boost
- Different snow and ice traction
- Boundary collisions and nearby recovery
- Animated wheels, suspension, snow spray and tire trails
- Winter lighting, reflective ice and configurable cinematic graphics
- Speed and boost HUD, pause and restart

## Development roadmap

| Stage | Scope | Status |
| --- | --- | --- |
| 0 · Project setup | Architecture, documentation, Vite and Vercel configuration | Complete |
| 1 · Playable foundation | Driving, chase camera, forest circuit, drift, boost, surfaces and recovery | Implemented and locally verified |
| 2 · Cinematic visuals | Vehicle animation, snow materials, lighting, reflections and atmospheric effects | Implemented and browser-checked |
| 3 · Infinite Snow Drive | Endless hazard-free forest roads, streaming and nearby recovery | Planned |
| 4 · Local multiplayer | Vertical split-screen, two-player racing, laps, standings and results | Planned |
| 5 · Online multiplayer | Private and public rooms, up to 10 players, host migration and synchronized races | Planned |
| 6 · Polish and optimization | Audio, performance, compatibility, UI and final deployment | Planned |

### Stage 2 breakdown

- **2.0** — Wheel rotation, steering, countersteer and suspension
- **2.1** — Procedural snow, normal and roughness maps, persistent tire tracks
- **2.2** — HDR winter sky, contact occlusion and soft shadows
- **2.3** — Planar ice reflections and snow light scattering
- **2.4** — Wheel-generated snow spray and headlight beams
- **2.5** — Adjustable speed blur, colour grading and graphics presets

Stage 2 uses browser-friendly approximations for scattering, occlusion and blur. Broader hardware benchmarking remains pending. Stage 3 requires owner approval before development begins.

## Development

Built with TypeScript, Three.js and Vite.

```sh
npm test
npm run build
```

For a production preview, run `npm run preview` after building.

## Deploy

Import the repository into Vercel. The included configuration builds with `npm run build` and serves `dist`.
