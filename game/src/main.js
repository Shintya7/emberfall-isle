// Emberfall Isle — entry point. One job: own the game state, run the
// loop, wire input to the systems, and stage screenshot scenes.
import { createInput } from './input.js';
import { generateWorld, ISLAND_CX, ISLAND_CY, nearestNode } from './world.js';
import { createPlayer, movePlayer, tickVitals, eatBerry, eatMeat, distanceToFire, swingProgress } from './player.js';
import { createGatherState, tryGather, resolveGather, tickGather, GATHER_REACH } from './gather.js';
import { createBuildState, toggleBuildMode, selectRecipe, ghostPosition, placeStructure, tickBuild, RECIPES } from './build.js';
import { createThreatState, tickThreats, hitWolves, wolvesNearPlayer } from './threats.js';
import { createDayNight, advanceClock, isNight, DAYS_TO_WIN, darkness } from './daynight.js';
import { createSfx } from './audio.js';
import { drawWorld, drawWeather, createWeather, tickWeather, createCamera, updateCamera } from './render.js';
import { drawHUD, drawTitle, drawEndScreen } from './ui.js';
import { dist } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261130);
const scene = params.get('scene') || params.get('shot') || '';

export const game = {
  state: 'title', // title | playing | won | lost
  world: generateWorld(seed),
  player: createPlayer(ISLAND_CX, ISLAND_CY + 40),
  clock: createDayNight(),
  gather: createGatherState(),
  build: createBuildState(),
  threats: createThreatState(seed),
  weather: createWeather(),
  camera: createCamera(),
  wolvesSlain: 0,
  caption: '',
  elapsed: 0,
  swingResolved: false,
};

const input = createInput(canvas);
const sfx = createSfx();

function announce(text) {
  statusEl.textContent = text;
}

function startGame() {
  game.state = 'playing';
  sfx.unlock();
  announce('Emberfall Isle started. Gather wood and build a campfire before night.');
}

function resetGame() {
  game.world = generateWorld(seed + Math.floor(Math.random() * 1000));
  game.player = createPlayer(ISLAND_CX, ISLAND_CY + 40);
  game.clock = createDayNight();
  game.gather = createGatherState();
  game.build = createBuildState();
  game.threats = createThreatState(seed);
  game.wolvesSlain = 0;
  game.state = 'playing';
  announce('A new attempt on Emberfall Isle.');
}

// ---- Screenshot staging: real renders of the game code, with the clock,
// inventory and structures set so each shot shows a complete scene. ----
function stageScene() {
  const p = game.player;
  const w = game.world;
  if (scene === 'cover' || scene === 'day' || scene === 'start') {
    game.state = 'playing';
    game.clock.day = 1;
    game.clock.time = 0.22; // bright morning
    p.inventory = { wood: 7, stone: 5, fiber: 3, berry: 4, meat: 1 };
    p.x = ISLAND_CX + 40; p.y = ISLAND_CY + 60;
    w.structures.push({ type: 'campfire', x: p.x + 150, y: p.y + 90, lit: true, age: 30 });
    w.structures.push({ type: 'shelter', x: p.x - 190, y: p.y + 110, lit: true, age: 30 });
    w.structures.push({ type: 'torch', x: p.x + 240, y: p.y - 40, lit: true, age: 30 });
    game.threats.wolves.push({ x: p.x + 330, y: p.y - 150, r: 15, hp: 3, speed: 110, state: 'wander', wanderA: 0, wanderT: 3, biteT: 0, flash: 0, howlT: 8, face: -1 });
    game.threats.wolves.push({ x: p.x - 330, y: p.y - 190, r: 15, hp: 3, speed: 110, state: 'wander', wanderA: 0, wanderT: 3, biteT: 0, flash: 0, howlT: 8, face: 1 });
    p.swing = 0.2; p.swingTime = 0.38;
    const near = nearestNode(w, p.x, p.y, 400);
    p.swingTarget = near;
    game.caption = 'Day 1 — chop wood, raise a campfire, and keep the wolves at bay';
  } else if (scene === 'night') {
    game.state = 'playing';
    game.clock.day = 2;
    game.clock.time = 0.72; // deep night
    p.inventory = { wood: 12, stone: 8, fiber: 4, berry: 2, meat: 2 };
    p.x = ISLAND_CX; p.y = ISLAND_CY + 40;
    w.structures.push({ type: 'campfire', x: p.x + 60, y: p.y + 70, lit: true, age: 120 });
    w.structures.push({ type: 'shelter', x: p.x - 200, y: p.y + 90, lit: true, age: 120 });
    w.structures.push({ type: 'torch', x: p.x - 90, y: p.y - 110, lit: true, age: 120 });
    const spots = [[210, -60], [260, 90], [-260, -40], [150, 200]];
    for (const [dx, dy] of spots) {
      game.threats.wolves.push({ x: p.x + dx, y: p.y + dy, r: 15, hp: 3, speed: 120, state: 'hunt', wanderA: 0, wanderT: 3, biteT: 0, flash: 0, howlT: 8, face: dx > 0 ? -1 : 1 });
    }
    p.health = 82;
    game.caption = 'Night 2 — wolves circle the campfire light. Stay inside its glow.';
  } else if (scene === 'build') {
    game.state = 'playing';
    game.clock.day = 1;
    game.clock.time = 0.38; // golden afternoon
    p.inventory = { wood: 14, stone: 9, fiber: 5, berry: 6, meat: 0 };
    p.x = ISLAND_CX; p.y = ISLAND_CY + 40;
    w.structures.push({ type: 'campfire', x: p.x - 170, y: p.y + 80, lit: true, age: 60 });
    w.structures.push({ type: 'shelter', x: p.x + 200, y: p.y + 100, lit: true, age: 60 });
    game.build.mode = true;
    game.build.selected = 'campfire';
    game.build.ghost = { x: p.x + 120, y: p.y - 60 };
    game.build.message = 'Build mode — 1 Campfire, 2 Shelter, 3 Torch. Click to place, B to close.';
    game.build.messageT = 60;
    game.caption = 'Build mode — spend wood and stone to raise shelter before dark';
  } else if (scene === 'win') {
    game.state = 'won';
    game.clock.day = 3;
    game.clock.time = 0.1;
    p.inventory = { wood: 6, stone: 4, fiber: 2, berry: 3, meat: 1 };
    game.wolvesSlain = 4;
    w.structures.push({ type: 'campfire', x: p.x + 120, y: p.y + 70, lit: true, age: 200 });
    w.structures.push({ type: 'shelter', x: p.x - 180, y: p.y + 90, lit: true, age: 200 });
  }
}
stageScene();

// Exposed for play-testing: window.__emberfall = { game, scene, seed }.
window.__emberfall = { game, scene, seed };

function handleInput(dt) {
  const p = game.player;
  if (game.state === 'title') {
    if (input.wasPressed('Enter', ' ') || input.mouse.clicked) startGame();
    return;
  }
  if (game.state === 'won' || game.state === 'lost') {
    if (input.wasPressed('r', 'R', 'Enter')) resetGame();
    return;
  }

  if (input.wasPressed('b', 'B')) toggleBuildMode(game.build);
  if (input.wasPressed('1')) selectRecipe(game.build, 'campfire');
  if (input.wasPressed('2')) selectRecipe(game.build, 'shelter');
  if (input.wasPressed('3')) selectRecipe(game.build, 'torch');
  if (input.wasPressed('m', 'M')) { const m = sfx.toggleMute(); game.build.message = m ? 'Sound muted.' : 'Sound on.'; game.build.messageT = 2; }
  if (input.wasPressed('e', 'E')) {
    if (eatBerry(p)) { sfx.eat(); announce('Ate a berry. Hunger restored.'); }
    else { game.build.message = 'No berries — pick a berry bush first!'; game.build.messageT = 2.5; }
  }
  if (input.wasPressed('q', 'Q')) {
    const nearFire = distanceToFire(p, game.world.structures) < 200;
    if (eatMeat(p, nearFire)) sfx.eat();
    else { game.build.message = 'No meat — drive off a wolf with your axe!'; game.build.messageT = 2.5; }
  }

  // Mouse world position (for the build ghost and for aiming).
  const cam = game.camera;
  const mwx = input.mouse.x + cam.x - 640;
  const mwy = input.mouse.y + cam.y - 400;
  input.mouse.worldX = mwx;
  input.mouse.worldY = mwy;
  if (game.build.mode) game.build.ghost = ghostPosition(p, mwx, mwy);

  if (input.mouse.clicked || input.wasPressed(' ')) {
    sfx.unlock();
    if (game.build.mode && game.build.ghost) {
      placeStructure(game.build, game.world, p, game.build.ghost.x, game.build.ghost.y, sfx);
    } else {
      // Attack first if a wolf is close, otherwise gather.
      const near = wolvesNearPlayer(game.threats, p, 95);
      if (near.length > 0) {
        if (p.swing <= 0) {
          p.swing = 0.38; p.swingTime = 0.38; p.swingTarget = null;
          sfx.swing();
          hitWolves(game.threats, p, sfx, (w) => {
            game.wolvesSlain += 1;
            p.inventory.meat += 2;
            game.build.message = 'Wolf driven off! +2 Meat — cook it by the fire (Q).';
            game.build.messageT = 3.5;
          });
        }
      } else {
        const gathered = tryGather(game.gather, game.world, p);
        if (gathered) sfx.swing();
      }
    }
  }
}

function tick(dt) {
  game.elapsed += dt;
  const p = game.player;
  handleInput(dt);
  if (game.state !== 'playing') {
    updateCamera(game.camera, p, dt);
    return;
  }

  movePlayer(p, input, dt, game.world);
  advanceClock(game.clock, dt);
  tickGather(game.gather, game.world, dt);
  tickBuild(game.build, game.world, dt);
  tickWeather(game.weather, dt, game.elapsed);

  // Mid-swing payoff.
  if (p.swing > 0 && !game.swingResolved && swingProgress(p) >= 0.5) {
    game.swingResolved = true;
    resolveGather(game.gather, game.world, p, sfx);
  }
  if (p.swing <= 0) game.swingResolved = false;

  const nearFire = distanceToFire(p, game.world.structures) < 200;
  const inShelter = game.world.structures.some((s) => s.type === 'shelter' && dist(p.x, p.y, s.x, s.y) < 90);
  const night = isNight(game.clock);
  const vital = tickVitals(p, dt, nearFire, inShelter, night);
  if (vital === 'starving' && game.elapsed % 4 < dt) announce('You are starving! Eat berries (E) or meat (Q).');
  if (vital === 'freezing' && game.elapsed % 4 < dt) announce('You are freezing! Get to the campfire.');

  tickThreats(game.threats, game.world, p, game.clock, dt, sfx, () => {
    game.camera.shake = 0.4;
    announce('A wolf bit you! Get to the firelight or fight back with your axe.');
  });

  // Win: survive to the dawn of day 4 (three full days).
  if (game.clock.day > DAYS_TO_WIN) {
    game.state = 'won';
    sfx.win();
    announce('You survived Emberfall Isle!');
  }
  if (p.health <= 0) {
    game.state = 'lost';
    sfx.lose();
    announce('The isle claims you.');
  }
  updateCamera(game.camera, p, dt);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  // Pausing when the tab is hidden keeps the clock honest — no hunger
  // drains while the player is looking at another tab.
  if (!document.hidden) tick(dt);
  const t = now / 1000;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, game, t);
  drawWeather(ctx, game, t, dt);
  if (game.state === 'playing' || game.state === 'won' || game.state === 'lost') drawHUD(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'won' || game.state === 'lost') drawEndScreen(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
