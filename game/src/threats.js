// Wolves: the threat of Emberfall Isle. One job: spawn, wander by day,
// hunt the player at night, and shy away from campfire light.
import { makeRng, range, clamp, dist, angleTo } from './rng.js';
import { resolveCollisions } from './world.js';
import { hurtPlayer } from './player.js';

export function createThreatState(seed) {
  return { wolves: [], rng: makeRng(seed + 77), spawnTimer: 6, attackCooldown: 0 };
}

function spawnWolf(state, world, clock, nearPlayer) {
  const rng = state.rng;
  let x, y;
  if (nearPlayer) {
    const a = rng() * Math.PI * 2;
    x = nearPlayer.x + Math.cos(a) * range(rng, 420, 560);
    y = nearPlayer.y + Math.sin(a) * range(rng, 420, 560);
  } else {
    const a = rng() * Math.PI * 2;
    x = 1200 + Math.cos(a) * range(rng, 700, 950);
    y = 800 + Math.sin(a) * range(rng, 480, 620);
  }
  x = clamp(x, 90, 2310); y = clamp(y, 90, 1510);
  state.wolves.push({
    x, y, r: 15, hp: 3, speed: range(rng, 95, 125),
    state: 'wander', wanderA: rng() * Math.PI * 2, wanderT: range(rng, 2, 5),
    biteT: 0, flash: 0, howlT: range(rng, 4, 9),
  });
}

export function wolfCap(clock) {
  return clock.day >= 3 ? 5 : clock.day >= 2 ? 4 : 3;
}

export function tickThreats(state, world, player, clock, dt, sfx, onPlayerBitten) {
  const night = clock.time >= 0.55 || clock.time < 0.06;
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = night ? 9 : 16;
    if (state.wolves.length < wolfCap(clock)) {
      spawnWolf(state, world, clock, night ? player : null);
      if (night) sfx.howl();
    }
  }

  const fires = world.structures.filter((s) => s.type === 'campfire' || s.type === 'torch');
  for (const w of state.wolves) {
    if (w.flash > 0) w.flash -= dt;
    if (w.biteT > 0) w.biteT -= dt;
    w.howlT -= dt;
    if (w.howlT <= 0) { w.howlT = range(state.rng, 7, 14); if (night) sfx.howl(); }

    const dPlayer = dist(w.x, w.y, player.x, player.y);
    let nearestFireD = Infinity;
    for (const f of fires) nearestFireD = Math.min(nearestFireD, dist(w.x, w.y, f.x, f.y));

    const hunting = night && dPlayer < 620;
    const scared = nearestFireD < 150 && dPlayer > 120;
    let tx, ty, speed;
    if (scared) {
      // Circle the firelight, looking for a gap — never charge straight through it.
      const a = angleTo(player.x, player.y, w.x, w.y) + 0.9;
      tx = player.x + Math.cos(a) * 190;
      ty = player.y + Math.sin(a) * 190;
      speed = w.speed * 0.7;
      w.state = 'prowl';
    } else if (hunting) {
      tx = player.x; ty = player.y;
      speed = w.speed * 1.35;
      w.state = 'hunt';
    } else {
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = range(state.rng, 2, 5);
        w.wanderA = state.rng() * Math.PI * 2;
      }
      tx = w.x + Math.cos(w.wanderA) * 120;
      ty = w.y + Math.sin(w.wanderA) * 120;
      speed = w.speed * 0.45;
      w.state = 'wander';
    }
    const a = angleTo(w.x, w.y, tx, ty);
    w.x += Math.cos(a) * speed * dt;
    w.y += Math.sin(a) * speed * dt;
    w.face = Math.cos(a) >= 0 ? 1 : -1;
    resolveCollisions(world, w);

    if (dPlayer < w.r + player.r + 4 && w.biteT <= 0) {
      w.biteT = 1.1;
      if (hurtPlayer(player, 12)) {
        sfx.bite();
        onPlayerBitten();
      }
    }
  }

  // Wolves keep a little personal space so they cannot stack into one bite.
  for (let i = 0; i < state.wolves.length; i++) {
    for (let j = i + 1; j < state.wolves.length; j++) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d < 36 && d > 0.01) {
        const push = (36 - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// The player's axe swing can hit a wolf in front of them.
export function hitWolves(state, player, sfx, onWolfSlain) {
  let hit = null;
  for (const w of state.wolves) {
    const d = dist(w.x, w.y, player.x, player.y);
    if (d < 95) { hit = w; break; }
  }
  if (!hit) return false;
  hit.hp -= 1;
  hit.flash = 0.25;
  // Knocked back away from the player.
  const a = angleTo(player.x, player.y, hit.x, hit.y);
  hit.x += Math.cos(a) * 46;
  hit.y += Math.sin(a) * 46;
  sfx.hit();
  if (hit.hp <= 0) {
    state.wolves = state.wolves.filter((w) => w !== hit);
    onWolfSlain(hit);
  }
  return true;
}

export function wolvesNearPlayer(state, player, radius) {
  return state.wolves.filter((w) => dist(w.x, w.y, player.x, player.y) < radius);
}
