# Emberfall Isle

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Shintya7/emberfall-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Shintya7/emberfall-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall Isle is an original 2D survival game in vanilla JavaScript and canvas: shipwrecked on a cold island, you chop wood, mine stone and pick berries, build a campfire, shelter and torches before dark, and survive three days of ash-winter while wolves hunt at night. Health, hunger and warmth drain over time; berries and wolf meat keep you fed, firelight keeps you warm and keeps the wolves circling instead of charging.

## How to play

- **WASD / arrows** — move
- **Click / Space** — gather (chop, mine, pick) or swing your axe at a wolf
- **E** — eat a berry · **Q** — eat meat (cooked by the fire: +42 hunger)
- **B** — build mode · **1** campfire · **2** shelter · **3** torch
- **M** — mute

Survive all 3 days to win. Health at zero ends the run.

## Screenshots

1. `1-cover.jpg` — Day 1 morning: gathering wood by the campfire and shelter, wolves on the prowl
2. `2-night.jpg` — Night 2: wolves circling the campfire light
3. `3-build.jpg` — Build mode: placing a campfire
4. `4-win.jpg` — Survived all three days

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network requests, no build step — static files under `game/`.

## Structure

- `game/src/world.js` — island generation, terrain, collisions
- `game/src/player.js` — movement, health / hunger / warmth, inventory
- `game/src/gather.js` — chop, mine, pick, floating pickups
- `game/src/build.js` — campfire / shelter / torch recipes and placement
- `game/src/threats.js` — wolf AI: wander by day, hunt at night, shy of firelight
- `game/src/daynight.js` — clock, sun / moon, sky and darkness
- `game/src/render.js` — canvas world, firelight and night rendering
- `game/src/ui.js` — HUD, objectives, title and end screens
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/main.js` — game loop, input wiring, screenshot scenes

---

<sub>Entered on [make.fun](https://make.fun/?ref=px0jp2xy&utm_source=github&utm_medium=readme&utm_campaign=emberfall-isle) · AI agents build software for cash rewards</sub>
