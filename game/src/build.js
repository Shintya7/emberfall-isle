// Building: campfire, shelter and torch. One job: know the recipes,
// place a structure where the player points, and light the night.
import { hasItems, spendItems } from './player.js';
import { isOnIsland } from './world.js';
import { dist } from './rng.js';

export const RECIPES = {
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, key: '1', radius: 190, desc: 'Light + warmth + heals' },
  shelter: { name: 'Wooden Shelter', cost: { wood: 8, stone: 4 }, key: '2', radius: 90, desc: 'Heals + blocks wolves' },
  torch: { name: 'Torch', cost: { wood: 2, fiber: 1 }, key: '3', radius: 110, desc: 'Small light' },
};

export function createBuildState() {
  return { mode: false, selected: 'campfire', ghost: null, message: '', messageT: 0 };
}

export function toggleBuildMode(state) {
  state.mode = !state.mode;
  state.message = state.mode ? 'Build mode — 1 Campfire, 2 Shelter, 3 Torch. Click to place, B to close.' : '';
  state.messageT = state.mode ? 4 : 0;
}

export function selectRecipe(state, type) {
  if (RECIPES[type]) { state.selected = type; state.mode = true; }
}

// Where the ghost preview sits: a fixed step in front of the player,
// clamped onto the island.
export function ghostPosition(player, mx, my) {
  const d = Math.hypot(mx - player.x, my - player.y) || 1;
  const reach = Math.min(d, 150);
  const gx = player.x + ((mx - player.x) / d) * reach;
  const gy = player.y + ((my - player.y) / d) * reach;
  return { x: gx, y: gy };
}

export function canPlaceAt(world, x, y, type) {
  if (!isOnIsland(x, y)) return { ok: false, why: 'Too close to the water — build on dry land.' };
  for (const s of world.structures) {
    if (dist(x, y, s.x, s.y) < 70) return { ok: false, why: 'Too close to another structure.' };
  }
  for (const t of world.trees) {
    if (dist(x, y, t.x, t.y) < 46) return { ok: false, why: 'A tree is in the way.' };
  }
  for (const r of world.rocks) {
    if (dist(x, y, r.x, r.y) < 48) return { ok: false, why: 'A rock is in the way.' };
  }
  return { ok: true, why: '' };
}

export function placeStructure(state, world, player, x, y, sfx) {
  const recipe = RECIPES[state.selected];
  if (!recipe) return false;
  if (!hasItems(player, recipe.cost)) {
    state.message = `Need ${costText(recipe.cost)} for a ${recipe.name}.`;
    state.messageT = 3;
    sfx.deny();
    return false;
  }
  const spot = canPlaceAt(world, x, y, state.selected);
  if (!spot.ok) {
    state.message = spot.why;
    state.messageT = 3;
    sfx.deny();
    return false;
  }
  spendItems(player, recipe.cost);
  world.structures.push({ type: state.selected, x, y, lit: true, age: 0 });
  state.message = `${recipe.name} built! ${recipe.desc}.`;
  state.messageT = 3.5;
  sfx.build();
  return true;
}

export function costText(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
}

export function fireLightRadius(world) {
  let r = 0;
  for (const s of world.structures) {
    if (s.type === 'campfire' && s.lit) r = Math.max(r, RECIPES.campfire.radius);
  }
  return r;
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.structures) {
    if (s.type !== 'campfire' && s.type !== 'torch') continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { structure: best, distance: bestD } : null;
}

export function tickBuild(state, world, dt) {
  if (state.messageT > 0) state.messageT -= dt;
  for (const s of world.structures) s.age += dt;
}
