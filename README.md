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

## Head-to-Head

Choose **Head-to-Head** to share one keyboard and drive side by side on the winter circuit. Each player gets a chase camera, instruments and a separate boost reserve. In free driving, you can trade paint and push a rival wide.

A manual recovery costs a quarter of your remaining boost. Automatic recovery keeps it all. Both keep your XP. A translucent car can drive through its opponent for at least two seconds and becomes solid again once clear.

| Action | Left · P1 | Right · P2 |
| --- | --- | --- |
| Drive | WASD | Arrow keys |
| Toggle drift | Left Shift | Right Shift |
| Start or cancel boost | E | Enter |
| Recover nearby | R | Backspace |

Press **/** or **?** to show the controls again. **Esc** pauses both views.

## Solo controls

| Action | Key |
| --- | --- |
| Accelerate | W or ↑ |
| Brake / reverse | S or ↓ |
| Steer | A / D or ← / → |
| Drift | Tap either Shift to arm or cancel |
| Start / cancel boost | E |
| Recover nearby | R |
| Master mute | M |
| Pause / resume | Esc |

Mix WASD and arrow keys freely. Steering sensitivity is fixed at 200%. Graphics start at Medium with 50% motion blur. Your graphics and audio preferences are saved locally. Use the circular arrow in either settings panel to restore its defaults.

While drifting, steer in for more angle, let go of steering to hold a shallower slide, or countersteer to swing the other way. A good drift corners tighter than normal steering and fills the boost meter.

After countersteering, centre the wheels and let the car settle to disarm drift automatically. Press **E** to boost until empty, or press it again to save the remaining charge.

## Current features

- A close chase camera through snow-covered pines and banked forest bends
- Simcade driving, drifting and earned boost
- Different snow and ice traction
- Boundary collisions and nearby recovery
- A wide-body rally hatchback with working brake lights, animated suspension and winter tires
- Powder that fans out as you slide, fresh tire marks and reflective lake ice
- Winter daylight, long shadows and adjustable motion blur across three graphics presets
- Digital speed, a segmented tachometer, automatic gears and a boost gauge
- Dynamic engine, snow, ice and wind sounds with separate volume controls

For evening light, add `?light=evening` to the game URL. For the wider chase view, use `?camera=classic`. Combine them with `?light=evening&camera=classic`.

## Music

[Goliath](https://www.scottbuckley.com.au/library/goliath/) by Scott Buckley starts on your first main-menu interaction and continues through driving. Pausing lowers the music temporarily. [Simulacra](https://www.scottbuckley.com.au/library/simulacra/) by Scott Buckley is held in reserve. Both tracks are supplied unchanged under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Development

Built with TypeScript, Three.js and Vite.

```sh
npm test
npm run build
```

For a production preview, run `npm run preview` after building.

## Deploy

Import the repository into Vercel. The included configuration builds with `npm run build` and serves `dist`.
