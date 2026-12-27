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

- 3D snowy forest circuit and third-person chase camera
- Simcade driving, drifting and earned boost
- Different snow and ice traction
- Boundary collisions and nearby recovery
- Animated wheels, suspension, snow spray and tire trails
- Winter lighting, reflective ice and configurable cinematic graphics
- Speed and boost HUD, pause and restart

## Development

Built with TypeScript, Three.js and Vite.

```sh
npm test
npm run build
```

For a production preview, run `npm run preview` after building.

## Deploy

Import the repository into Vercel. The included configuration builds with `npm run build` and serves `dist`.
