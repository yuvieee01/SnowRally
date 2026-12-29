# Game design

Snow Rally is a browser-based, desktop keyboard game hosted on Vercel. It combines accessible simcade physics, chaotic racing with friends, cinematic winter scenery and rewarding controlled drifting. Mobile is outside initial scope.

## Camera and driving
A smooth third-person chase camera communicates speed, drift, jumps and impacts. Acceleration, braking/reverse, steering, drift, earned nitro and reset are core actions. Damage changes appearance and handling, slightly reduces speed, and never permanently disables a car. Recover near the incident or track exit. Brief cinematic collision slow motion must preserve competitive fairness and network synchronization.

## Modes
- Infinite Snow Drive — one car, one player, continuous gently curving snowy forest. No obstacles, rocks, branches, blocking trees, sharp turns or environmental hazards. Stream smooth road segments indefinitely, recover nearby, reward drifting and provide relaxing ambience.
- Play With a Friend — vertical split screen, independent cameras, simultaneous start and synchronized countdown. Each player selects a vehicle; cars collide. Choose circuit or supported point-to-point formats and configurable fixed lap choices. Show compact standings, lap and total times, a real route minimap and transparent finish results with time and XP. The other player continues after the first finishes.
- Online Multiplayer — genuinely networked rooms of up to 10 including creator. Private by default with unique codes, optional discoverable public rooms. Lobby displays players, vehicles, environment, format and laps. Host selects settings, starts and kicks. On host disconnect elect a remaining host without interrupting the race. Synchronize countdown, movement, collisions, laps, timing and results.

## Vehicles and environments
Six real-world models remain owner-selected, one each in the categories in VEHICLES.md. Each has distinct speed, acceleration, handling, braking, snow and ice traction, drift and boost behavior. ENVIRONMENTS.md defines allowed formats and terrain. See GAME_RULES.md for proposed scoring and recovery.

## Presentation
Cinematic, slightly exaggerated realism with cohesive winter colors. All twelve rendering requirements are tracked in VISUAL_RENDERING_REQUIREMENTS.md. Future reactive audio includes engines, tires by surface, wind, forest ambience, music, drift and impacts. Use legally usable sounds. Controls are centralized in CONTROLS.md.
