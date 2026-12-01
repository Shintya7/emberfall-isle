// The island of Emberfall Isle: terrain, trees, rocks, berry bushes and
// the structures the player builds. One job: own the world data and
// answer "what is here, and can I walk through it?"
import { makeRng, range, rangeInt, dist } from './rng.js';

export const WORLD_W = 2400;
export const WORLD_H = 1600;
export const ISLAND_CX = WORLD_W / 2;
export const ISLAND_CY = WORLD_H / 2;
export const ISLAND_RX = 1080;
export const ISLAND_RY = 700;

export function isOnIsland(x, y) {
  const nx = (x - ISLAND_CX) / ISLAND_RX;
  const ny = (y - ISLAND_CY) / ISLAND_RY;
  return nx * nx + ny * ny <= 1;
}

export function isInWater(x, y) {
  return !isOnIsland(x, y);
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const trees = [];
  const rocks = [];
  const bushes = [];
  const tufts = [];
  const stumps = [];

  function scatter(count, minR, place) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng());
      const x = ISLAND_CX + Math.cos(a) * ISLAND_RX * r * 0.96;
      const y = ISLAND_CY + Math.sin(a) * ISLAND_RY * r * 0.96;
      if (dist(x, y, ISLAND_CX, ISLAND_CY) < 150) continue; // keep the landing clearing open
      place(x, y);
      placed++;
    }
  }

  scatter(64, 0, (x, y) => trees.push({
    x, y, kind: rng() < 0.7 ? 'pine' : 'ash', size: range(rng, 0.85, 1.35),
    hits: 0, hitsToFall: 4, sway: rng() * Math.PI * 2, snow: rng() < 0.6,
  }));
  scatter(26, 0, (x, y) => rocks.push({
    x, y, size: range(rng, 0.8, 1.4), hits: 0, hitsToBreak: 4,
    grey: rangeInt(rng, 110, 150),
  }));
  scatter(22, 0, (x, y) => bushes.push({
    x, y, size: range(rng, 0.9, 1.3), berries: rangeInt(rng, 2, 4),
    regrow: 0, picked: false,
  }));
  scatter(220, 0, (x, y) => tufts.push({ x, y, kind: rangeInt(rng, 0, 2), s: range(rng, 0.7, 1.4) }));

  return { seed, trees, rocks, bushes, tufts, stumps, structures: [] };
}

// Solid circles the player and wolves cannot walk through.
export function worldColliders(world) {
  const out = [];
  for (const t of world.trees) out.push({ x: t.x, y: t.y, r: 16 * t.size });
  for (const r of world.rocks) out.push({ x: r.x, y: r.y, r: 22 * r.size });
  for (const s of world.structures) {
    if (s.type === 'shelter') out.push({ x: s.x, y: s.y, r: 34 });
    if (s.type === 'campfire') out.push({ x: s.x, y: s.y, r: 14 });
  }
  return out;
}

// Push a circle out of every collider and off the island edge. Returns true if pushed.
export function resolveCollisions(world, body) {
  let pushed = false;
  for (const c of worldColliders(world)) {
    const d = dist(body.x, body.y, c.x, c.y);
    const min = c.r + body.r;
    if (d < min && d > 0.01) {
      const push = (min - d);
      body.x += ((body.x - c.x) / d) * push;
      body.y += ((body.y - c.y) / d) * push;
      pushed = true;
    }
  }
  if (!isOnIsland(body.x, body.y)) {
    const nx = (body.x - ISLAND_CX) / ISLAND_RX;
    const ny = (body.y - ISLAND_CY) / ISLAND_RY;
    const len = Math.hypot(nx, ny) || 1;
    body.x = ISLAND_CX + (nx / len) * ISLAND_RX * 0.995;
    body.y = ISLAND_CY + (ny / len) * ISLAND_RY * 0.995;
    pushed = true;
  }
  return pushed;
}

// Nearest gatherable node within reach of (x, y), or null.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (list, type) => {
    for (const n of list) {
      if (type === 'bush' && n.berries <= 0) continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) { bestD = d; best = { type, node: n }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  return best;
}

export function countStandingTrees(world) {
  return world.trees.length;
}

// Totals of what is still out there to gather — used by the HUD.
export function resourceTotals(world) {
  return {
    trees: world.trees.length,
    rocks: world.rocks.length,
    berries: world.bushes.reduce((sum, b) => sum + b.berries, 0),
    structures: world.structures.length,
  };
}
