<div align="center">

# ❄ SNOW RALLY

**One forest circuit. Two drivers. One keyboard.**

[**▶ Play Snow Rally**](https://snow-rally-play.vercel.app/) · [Evening drive](https://snow-rally-play.vercel.app/?light=evening) · [Controls](#controls)

Desktop browser · WebGL · Solo & local split-screen

</div>

---

Take the Nord 27 through Snowy Pine Forest. Find the grip on packed snow, let the rear slide through a bend and spend the boost you earned on the next straight. At blue hour, follow the reflective chevrons through the trees.

## Choose your drive

**Solo Drive** · Learn the circuit at your own pace. Try both keyboard layouts, practise linking slides and find where the road turns to ice.

**Head-to-Head** · Share a keyboard and race with independent chase cameras, rotating maps and a stereo engine mix. Orange marks Player 1 and cyan marks Player 2, even when you pick the same paint.

1. Enter your names. Browse **Frost, Inferno, Arctic, Crimson, Midnight** and **Aurora** with **A / D** and **← / →**. Ready up with **F** and **Enter**.
2. Pick **1, 2, 3, 5 or 10 laps**, daylight or evening, and your rules for contact, damage, nitro and catch-up. The game draws the direction.
3. Press **Space** to skip the introduction. With nitro enabled, time a fresh accelerator press for **GO** to earn a launch boost.
4. Pass the blue gates in order. The first driver across the finish line wins. The other driver has **30 seconds** to finish before a DNF.

Both cars keep driving while you compare lap times, drift XP, speed, longest drift, boosts, damage and resets. **Rematch** keeps your setup, swaps the leading grid slot and draws the direction again. Session wins follow the player slots. Best laps are tracked separately for each direction in this browser tab.

## Controls

| Action | Solo | P1 · Left | P2 · Right |
|:--|:--|:--|:--|
| Accelerate | W or ↑ | W | ↑ |
| Brake / reverse | S or ↓ | S | ↓ |
| Steer | A / D or ← / → | A / D | ← / → |
| Toggle drift | Either Shift | Left Shift | Right Shift |
| Start / cancel boost | E | E | Enter |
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
