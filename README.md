<div align="center">

# ❄ SNOW RALLY

**Chase your best time or race a friend on one keyboard.**

[**▶ Play Snow Rally**](https://snow-rally-play.vercel.app/) · [Game modes](#game-modes) · [Controls](#controls)

Desktop browser · WebGL · Solo & local split-screen

</div>

---

Take the Nord 27 through Snowy Pine Forest. Find the grip on packed snow, let the rear slide through a bend and spend the boost you earned on the next straight. At blue hour, follow the reflective chevrons through the trees.

## Game modes

Choose **1, 2, 3, 5 or 10 laps** in daylight or evening. The game picks the direction. Follow the rotating map and pass the blue gates in order.

### Against the Clock

Use **A / D** to preview the original Nord 27 or one of six rally liveries. Your browser remembers your paint and lighting choices and shows them on the main menu.

Beat your fastest **total time** for the selected lap count. Clockwise and anticlockwise runs share the same record, in daylight or evening. At the finish, the car takes over while you compare your best lap and total time. Choose **Try again** for another run with a fresh direction draw.

### Head-to-Head

Two drivers share a keyboard in vertical split-screen. Orange marks Player 1 and cyan marks Player 2, even when you pick the same paint.

1. Enter your names. Browse **Frost, Inferno, Arctic, Crimson, Midnight** and **Aurora** with **A / D** and **← / →**. Ready up with **F** and **Enter**.
2. Choose your race distance and lighting. Switch contact, damage, nitro and catch-up on or off.
3. Finish first to win. The winner’s car keeps driving automatically while the other driver has **30 seconds** to finish before a DNF.

Compare times, drift XP, top speed, longest drift, boosts, damage and resets. **Rematch** keeps your setup, swaps the leading grid slot and draws the direction again. This tab tracks wins by player slot and best laps by direction. Reset the scoreboard from the results screen to start a new session.

> **Perfect Launch** · Press **Space** to skip the opening camera shot. Wait for **GO**, then press **W** or **↑** right as it appears. Holding the accelerator through the countdown misses the bonus. In Head-to-Head, nitro must be enabled.

## Controls

| Action | Against the Clock | P1 · Left | P2 · Right |
|:--|:--|:--|:--|
| Accelerate | W or ↑ | W | ↑ |
| Brake / reverse | S or ↓ | S | ↓ |
| Steer | A / D or ← / → | A / D | ← / → |
| Toggle drift | Either Shift | Left Shift | Right Shift |
| Start / cancel boost | E or Return/Enter | E | Enter |
| Recover | R | R | Backspace |

**Esc** pauses or resumes. **M** toggles master mute. Press **/** or **?** to bring back the driving guide.

> **Try this on your first lap**<br>
> Tap Shift before a bend, then steer in at speed. Ease off the steering to hold the slide. Countersteer and let the wheels settle to regain grip. A controlled slide earns XP and nitro. Tap boost a second time to save some for the next straight.

A manual recovery in Head-to-Head costs a quarter of your remaining boost. Automatic recovery keeps it all. Both preserve XP.

## Run locally

Built with TypeScript, Three.js and Vite. Use Node.js 22.12 or newer and npm.

```sh
git clone https://github.com/yuvieee01/SnowRally.git
cd SnowRally
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` for the regression suite, then `npm run build` and `npm run preview` to try the production build.

## Soundtrack

[**Goliath**](https://www.scottbuckley.com.au/library/goliath/) accompanies the menu and solo driving. [**Simulacra**](https://www.scottbuckley.com.au/library/simulacra/) plays during Head-to-Head. Both tracks are by **Scott Buckley**, used unchanged under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
