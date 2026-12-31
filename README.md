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

Choose **Head-to-Head** to race a friend on one keyboard with separate chase cameras. Enter your names and pick a livery for each car. Use **A / D** and **← / →** to browse, then **F** and **Enter** to ready up. Matching colours are welcome.

Choose daylight or evening in Snowy Pine Forest. Pick **1, 2, 3, 5 or 10 laps** and choose whether to allow contact, damage, nitro and catch-up assistance. The game picks clockwise or anticlockwise for both drivers.

Press **Space** to skip the introduction. Follow your rotating map and look for the other driver’s name above their car. Orange identifies P1 and cyan identifies P2.

Time a fresh press of **W** or **↑** just as **GO** appears for a free nitro launch. Drive through the glowing blue checkpoints and cross the black-and-white grid to complete each lap. Checkpoints reach both snowbanks. Follow the chevrons through bends and listen for each car on its side of the stereo mix. The winner’s car keeps driving automatically while the other driver has up to 30 seconds to cross the line. Both cars keep driving under independent cameras behind the results until you start another race or leave. Times and scores stay locked.

A manual recovery costs a quarter of your remaining boost. Automatic recovery keeps it all. Both keep your XP. A translucent car can drive through its opponent for at least two seconds and becomes solid again once clear.

| Action | Left · P1 | Right · P2 |
| --- | --- | --- |
| Drive | WASD | Arrow keys |
| Toggle drift | Left Shift | Right Shift |
| Start or cancel boost | E | Enter |
| Recover nearby | R | Backspace |

Press **/** or **?** to show the controls again. **Esc** pauses both views. Resume starts a shared three-second countdown.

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

[Goliath](https://www.scottbuckley.com.au/library/goliath/) by Scott Buckley starts on your first main-menu interaction and continues through Solo Drive. Pausing lowers the music temporarily. [Simulacra](https://www.scottbuckley.com.au/library/simulacra/) by Scott Buckley plays throughout Head-to-Head. Both tracks are supplied unchanged under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Development

Built with TypeScript, Three.js and Vite.

```sh
npm test
npm run build
```

For a production preview, run `npm run preview` after building.

## Deploy

Import the repository into Vercel. The included configuration builds with `npm run build` and serves `dist`.
