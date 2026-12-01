// Gathering: chop trees, mine stone, pick berries. One job: turn a swing
// into resources, floating "+1" text, and a tree that eventually falls.
import { nearestNode } from './world.js';
import { addItem, startSwing } from './player.js';

export const GATHER_REACH = 110;

export function createGatherState() {
  return { floaters: [], shake: new Map() };
}

// Called when the player swings (click / Space). Finds the nearest node
// and, if one is in reach, starts the swing; the payoff lands mid-swing.
export function tryGather(state, world, player) {
  const found = nearestNode(world, player.x, player.y, GATHER_REACH);
  if (!found) return null;
  if (!startSwing(player, found)) return null;
  return found;
}

// Resolve the swing payoff once the axe is mid-swing (progress ~0.5).
export function resolveGather(state, world, player, sfx) {
  const target = player.swingTarget;
  if (!target) return;
  player.swingTarget = null;
  const { type, node } = target;
  if (type === 'tree') {
    node.hits += 1;
    state.shake.set(node, 0.35);
    addItem(player, 'wood', 2);
    addFloater(state, node.x, node.y - 46, '+2 Wood', '#e8b25a');
    sfx.chop();
    if (node.hits >= node.hitsToFall) {
      world.trees = world.trees.filter((t) => t !== node);
      world.stumps.push({ x: node.x, y: node.y, size: node.size });
      addItem(player, 'wood', 3);
      addFloater(state, node.x, node.y - 70, '+3 Wood — tree felled!', '#ffd27a');
    }
  } else if (type === 'rock') {
    node.hits += 1;
    state.shake.set(node, 0.3);
    addItem(player, 'stone', 2);
    addFloater(state, node.x, node.y - 40, '+2 Stone', '#c9ced6');
    sfx.mine();
    if (node.hits >= node.hitsToBreak) {
      world.rocks = world.rocks.filter((r) => r !== node);
      addItem(player, 'stone', 3);
      addFloater(state, node.x, node.y - 64, '+3 Stone — rock split!', '#e8ecf2');
    }
  } else if (type === 'bush') {
    const got = node.berries;
    node.berries = 0;
    node.regrow = 45; // berries grow back after 45 seconds
    state.shake.set(node, 0.3);
    addItem(player, 'berry', got);
    addItem(player, 'fiber', 1);
    addFloater(state, node.x, node.y - 36, `+${got} Berries  +1 Fiber`, '#ff7d9c');
    sfx.pick();
  }
}

export function tickGather(state, world, dt) {
  for (const b of world.bushes) {
    if (b.berries <= 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = 3;
    }
  }
  for (const f of state.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const [node, t] of state.shake) {
    if (t <= dt) state.shake.delete(node);
    else state.shake.set(node, t - dt);
  }
}

export function shakeOffset(state, node) {
  const t = state.shake.get(node);
  if (!t) return 0;
  return Math.sin(t * 40) * 4 * (t / 0.35);
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.4 });
}
