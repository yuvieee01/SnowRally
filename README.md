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
| Accelerate | W or ↑ |
| Brake / reverse | S or ↓ |
| Steer | A / D or ← / → |
| Drift | Hold either Shift while steering at speed |
| Boost | E |
| Recover nearby | R |
| Pause / resume | Esc |

Choose WASD or arrow keys in **Driving settings**. Steering sensitivity is adjustable from 50% to 200%, and preferences are saved locally.

Press E once to spend the entire stored boost in a burst.

## Current features

- A close chase camera through snow-covered pines and banked forest bends
- Simcade driving, drifting and earned boost
- Different snow and ice traction
- Boundary collisions and nearby recovery
- A wide-body rally hatchback with working brake lights, animated suspension and winter tires
- Powder that fans out as you slide, fresh tire marks and reflective lake ice
- Winter daylight, long shadows and adjustable motion blur across three graphics presets
- Speed and boost HUD, pause and restart

For evening light, add `?light=evening` to the game URL. For the wider chase view, use `?camera=classic`. Combine them with `?light=evening&camera=classic`.

## Development

Built with TypeScript, Three.js and Vite.

```sh
npm test
npm run build
```

For a production preview, run `npm run preview` after building.

## Deploy

Import the repository into Vercel. The included configuration builds with `npm run build` and serves `dist`.
