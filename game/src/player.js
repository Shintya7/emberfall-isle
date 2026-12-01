// The survivor: movement, swing, health, hunger, warmth and inventory.
// One job: own the player state and how it changes each frame.
import { clamp, dist } from './rng.js';
import { resolveCollisions } from './world.js';

export const PLAYER_SPEED = 215;
export const PLAYER_RADIUS = 16;

export function createPlayer(x, y) {
  return {
    x, y, r: PLAYER_RADIUS,
    vx: 0, vy: 0, face: 1, // face: 1 right, -1 left
    moving: false,
    health: 100, maxHealth: 100,
    hunger: 100, maxHunger: 100,
    warmth: 100,
    swing: 0, swingTime: 0, swingTarget: null,
    hurtFlash: 0, healGlow: 0,
    inventory: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0 },
    steps: 0,
  };
}

export function movePlayer(player, input, dt, world) {
  let mx = 0;
  let my = 0;
  if (input.isDown('a', 'ArrowLeft')) mx -= 1;
  if (input.isDown('d', 'ArrowRight')) mx += 1;
  if (input.isDown('w', 'ArrowUp')) my -= 1;
  if (input.isDown('s', 'ArrowDown')) my += 1;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len; my /= len;
    player.x += mx * PLAYER_SPEED * dt;
    player.y += my * PLAYER_SPEED * dt;
    player.face = mx !== 0 ? Math.sign(mx) : player.face;
    player.moving = true;
    player.steps += dt * 9;
  } else {
    player.moving = false;
  }
  resolveCollisions(world, player);
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.healGlow > 0) player.healGlow -= dt;
}

export function startSwing(player, target) {
  if (player.swing > 0) return false;
  player.swing = 0.38;
  player.swingTime = 0.38;
  player.swingTarget = target;
  return true;
}

export function swingProgress(player) {
  if (player.swing <= 0) return 0;
  return 1 - player.swing / player.swingTime;
}

export function addItem(player, item, n) {
  // A pocket holds at most 99 of anything — gather more, carry no more.
  player.inventory[item] = Math.min(99, (player.inventory[item] || 0) + n);
  return player.inventory[item];
}

export function hasItems(player, cost) {
  return Object.entries(cost).every(([k, v]) => (player.inventory[k] || 0) >= v);
}

export function spendItems(player, cost) {
  if (!hasItems(player, cost)) return false;
  for (const [k, v] of Object.entries(cost)) player.inventory[k] -= v;
  return true;
}

export function eatBerry(player) {
  if ((player.inventory.berry || 0) <= 0) return false;
  player.inventory.berry -= 1;
  player.hunger = clamp(player.hunger + 22, 0, player.maxHunger);
  player.health = clamp(player.health + 4, 0, player.maxHealth);
  player.healGlow = 0.6;
  return true;
}

export function eatMeat(player, cooked) {
  if ((player.inventory.meat || 0) <= 0) return false;
  player.inventory.meat -= 1;
  player.hunger = clamp(player.hunger + (cooked ? 42 : 25), 0, player.maxHunger);
  player.health = clamp(player.health + (cooked ? 8 : 2), 0, player.maxHealth);
  player.healGlow = 0.6;
  return true;
}

// Hunger, warmth and regeneration each frame. Returns 'starving' | 'freezing' | null.
export function tickVitals(player, dt, nearFire, inShelter, night) {
  player.hunger = clamp(player.hunger - 0.42 * dt, 0, player.maxHunger);
  if (night && !nearFire) player.warmth = clamp(player.warmth - 2.2 * dt, 0, 100);
  else player.warmth = clamp(player.warmth + (nearFire ? 14 : 4) * dt, 0, 100);

  if (nearFire || inShelter) {
    player.health = clamp(player.health + 2.0 * dt, 0, player.maxHealth);
  } else if (player.hunger > 55 && player.warmth > 40) {
    player.health = clamp(player.health + 0.6 * dt, 0, player.maxHealth);
  }
  if (player.hunger <= 0) player.health -= 2.2 * dt;
  if (player.warmth <= 0) player.health -= 1.6 * dt;
  if (player.health <= 0) player.health = 0;
  if (player.hunger <= 0) return 'starving';
  if (player.warmth <= 0) return 'freezing';
  return null;
}

export function hurtPlayer(player, amount) {
  if (player.hurtFlash > 0.35) return false; // brief invulnerability between hits
  player.health = clamp(player.health - amount, 0, player.maxHealth);
  player.hurtFlash = 0.5;
  return true;
}

export function distanceToFire(player, structures) {
  let best = Infinity;
  for (const s of structures) {
    if (s.type === 'campfire' || s.type === 'torch') {
      best = Math.min(best, dist(player.x, player.y, s.x, s.y));
    }
  }
  return best;
}
