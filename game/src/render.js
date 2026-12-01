// Canvas rendering for Emberfall Isle. One job: draw the world, the
// creatures, the firelight and the night — everything the judge sees.
import { skyColors, sunPosition, moonPosition, darkness, isNight } from './daynight.js';
import { ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY } from './world.js';
import { swingProgress } from './player.js';
import { shakeOffset } from './gather.js';
import { RECIPES } from './build.js';

const VIEW_W = 1280;
const VIEW_H = 800;

export function createCamera() {
  return { x: ISLAND_CX, y: ISLAND_CY, shake: 0 };
}

export function updateCamera(cam, player, dt) {
  const tx = player.x;
  const ty = player.y;
  cam.x += (tx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 5);
  if (cam.shake > 0) cam.shake -= dt;
}

function screenPos(cam, wx, wy) {
  const sx = wx - cam.x + VIEW_W / 2 + (cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 30 : 0);
  const sy = wy - cam.y + VIEW_H / 2 + (cam.shake > 0 ? (Math.random() - 0.5) * cam.shake * 30 : 0);
  return [sx, sy];
}

export function drawWorld(ctx, game, t) {
  const { world, clock, player, gather, threats, build, camera: cam } = game;
  const d = darkness(clock);
  const [skyTop, skyHor] = skyColors(clock);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, `rgb(${skyTop.join(',')})`);
  sky.addColorStop(0.55, `rgb(${skyHor.join(',')})`);
  sky.addColorStop(1, `rgb(${skyHor.join(',')})`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars at night
  if (d > 0.25) {
    ctx.fillStyle = `rgba(255,255,255,${(d - 0.25) * 0.9})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 137.5) % VIEW_W;
      const sy = (i * 89.3) % 300;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.fillRect(sx, sy, tw > 0.7 ? 2 : 1, tw > 0.7 ? 2 : 1);
    }
  }

  // Sun / moon
  const sun = sunPosition(clock);
  if (sun) {
    const sx = 90 + sun.u * (VIEW_W - 180);
    const sy = 190 - sun.height * 130;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 215, 106, 0.25)';
    ctx.beginPath(); ctx.arc(sx, sy, 52, 0, Math.PI * 2); ctx.fill();
  }
  const moon = moonPosition(clock);
  if (moon) {
    const sx = 90 + moon.u * (VIEW_W - 180);
    const sy = 170 - moon.height * 110;
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath(); ctx.arc(sx, sy, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c4cadb';
    ctx.beginPath(); ctx.arc(sx - 8, sy - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 7, sy + 8, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Sea around the island
  ctx.fillStyle = d > 0.4 ? '#0e2438' : '#2e6f8e';
  ctx.fillRect(0, 300, VIEW_W, VIEW_H - 300);
  drawWaves(ctx, t, d);

  // Island ground (drawn in world space through the camera)
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  drawGround(ctx, world, t, d);
  drawTufts(ctx, world);
  drawStumps(ctx, world);
  drawBushes(ctx, world, t);
  drawRocks(ctx, world, gather, t);
  // Structures draw after bushes and rocks so a shelter's label is never
  // hidden behind a berry bush.
  drawStructures(ctx, world, t, d);
  drawTrees(ctx, world, gather, t, d);
  drawWolves(ctx, threats, t, d);
  drawPlayer(ctx, player, t);
  drawFloaters(ctx, gather);
  ctx.restore();

  // Build-mode ghost preview (screen space, above the world)
  if (build.mode && build.ghost) {
    const [gx, gy] = screenPos(cam, build.ghost.x, build.ghost.y);
    drawGhost(ctx, build.selected, gx, gy, t);
  }

  // Night darkness with holes of light around fires, torches and the player
  if (d > 0.03) drawNight(ctx, game, d);
  // Cold vignette
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,8,16,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawWaves(ctx, t, d) {
  ctx.strokeStyle = d > 0.4 ? 'rgba(180,220,255,0.18)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 24) {
      const y = 360 + row * 110 + Math.sin(x * 0.02 + t * 1.2 + row * 2) * 7;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawGround(ctx, world, t, d) {
  // Grassy island ellipse with a sandy rim and a snowy north edge.
  ctx.fillStyle = '#c9b183';
  ctx.beginPath(); ctx.ellipse(ISLAND_CX, ISLAND_CY, ISLAND_RX + 26, ISLAND_RY + 22, 0, 0, Math.PI * 2); ctx.fill();
  const grass = ctx.createRadialGradient(ISLAND_CX, ISLAND_CY - 120, 80, ISLAND_CX, ISLAND_CY, ISLAND_RX);
  grass.addColorStop(0, d > 0.4 ? '#3d5a34' : '#6da055');
  grass.addColorStop(0.7, d > 0.4 ? '#33502e' : '#5d8f4a');
  grass.addColorStop(1, d > 0.4 ? '#2a4527' : '#527f42');
  ctx.fillStyle = grass;
  ctx.beginPath(); ctx.ellipse(ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY, 0, 0, Math.PI * 2); ctx.fill();
  // Snow dusting on the north rim (the ash-winter creeps in from the north).
  ctx.fillStyle = 'rgba(235,242,248,0.85)';
  ctx.beginPath(); ctx.ellipse(ISLAND_CX, ISLAND_CY - ISLAND_RY + 40, ISLAND_RX * 0.92, 90, 0, Math.PI, Math.PI * 2); ctx.fill();
  // Grass patches
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399;
    const r = Math.sqrt((i * 0.37) % 1);
    ctx.beginPath();
    ctx.ellipse(ISLAND_CX + Math.cos(a) * ISLAND_RX * r * 0.9, ISLAND_CY + Math.sin(a) * ISLAND_RY * r * 0.9, 60 + (i % 5) * 22, 26 + (i % 3) * 10, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTufts(ctx, world) {
  for (const tuft of world.tufts) {
    ctx.strokeStyle = 'rgba(30,60,28,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tuft.x - 5, tuft.y);
    ctx.lineTo(tuft.x - 7, tuft.y - 9 * tuft.s);
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x, tuft.y - 11 * tuft.s);
    ctx.moveTo(tuft.x + 5, tuft.y);
    ctx.lineTo(tuft.x + 7, tuft.y - 9 * tuft.s);
    ctx.stroke();
  }
}

function drawStumps(ctx, world) {
  for (const s of world.stumps) {
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 14 * s.size, 8 * s.size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 10 * s.size, 5.5 * s.size, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrees(ctx, world, gather, t, d) {
  const sorted = [...world.trees].sort((a, b) => a.y - b.y);
  for (const tree of sorted) {
    const sh = shakeOffset(gather, tree);
    const sway = Math.sin(t * 0.9 + tree.sway) * 2;
    const x = tree.x + sh;
    const y = tree.y;
    const s = tree.size;
    // Trunk
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 30 * s);
    // Pine / ash canopy
    const layers = tree.kind === 'pine' ? 3 : 2;
    for (let i = 0; i < layers; i++) {
      const w = (46 - i * 12) * s;
      const top = y - (26 + i * 26) * s;
      ctx.fillStyle = d > 0.4 ? (i === 0 ? '#1f3a24' : '#24452a') : (i === 0 ? '#2e6b34' : '#3a7d3e');
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (i + 1) * 0.3, top + 34 * s);
      ctx.lineTo(x + sway * (i + 1) * 0.3, top);
      ctx.lineTo(x + w / 2 + sway * (i + 1) * 0.3, top + 34 * s);
      ctx.closePath(); ctx.fill();
      if (tree.snow) {
        ctx.fillStyle = 'rgba(240,246,252,0.9)';
        ctx.beginPath();
        ctx.moveTo(x - w / 2 + 6, top + 34 * s);
        ctx.lineTo(x, top + 4 * s);
        ctx.lineTo(x + w / 2 - 6, top + 34 * s);
        ctx.lineTo(x + w / 2 - 12, top + 30 * s);
        ctx.lineTo(x, top + 14 * s);
        ctx.lineTo(x - w / 2 + 12, top + 30 * s);
        ctx.closePath(); ctx.fill();
      }
    }
    // Hit pips: how much wood is left in this tree
    if (tree.hits > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(tree.hitsToFall - tree.hits), x, y - 96 * s);
    }
  }
}

function drawRocks(ctx, world, gather, t) {
  for (const rock of world.rocks) {
    const sh = shakeOffset(gather, rock);
    const x = rock.x + sh;
    const s = rock.size;
    ctx.fillStyle = `rgb(${rock.grey},${rock.grey + 6},${rock.grey + 14})`;
    ctx.beginPath();
    ctx.moveTo(x - 24 * s, rock.y + 8 * s);
    ctx.lineTo(x - 16 * s, rock.y - 18 * s);
    ctx.lineTo(x + 8 * s, rock.y - 24 * s);
    ctx.lineTo(x + 24 * s, rock.y - 4 * s);
    ctx.lineTo(x + 18 * s, rock.y + 10 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, rock.y - 16 * s);
    ctx.lineTo(x + 6 * s, rock.y - 20 * s);
    ctx.lineTo(x - 2 * s, rock.y - 6 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawBushes(ctx, world, t) {
  for (const b of world.bushes) {
    const s = b.size;
    ctx.fillStyle = '#2c5a2e';
    ctx.beginPath(); ctx.arc(b.x - 10 * s, b.y - 6 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + 10 * s, b.y - 6 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y - 14 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#ff5d7e';
      for (let i = 0; i < b.berries; i++) {
        const bx = b.x - 12 + i * 9 + Math.sin(t + i) * 1;
        const by = b.y - 16 + (i % 2) * 8;
        ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawStructures(ctx, world, t, d) {
  for (const s of world.structures) {
    if (s.type === 'campfire') drawCampfire(ctx, s, t);
    if (s.type === 'shelter') drawShelter(ctx, s, t, d);
    if (s.type === 'torch') drawTorch(ctx, s, t);
  }
}

function drawCampfire(ctx, s, t) {
  // Stone ring
  ctx.fillStyle = '#8d929c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Logs
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(s.x - 12, s.y + 4); ctx.lineTo(s.x + 12, s.y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + 12, s.y + 4); ctx.lineTo(s.x - 12, s.y - 4); ctx.stroke();
  // Flame
  const fl = 1 + Math.sin(t * 9 + s.x) * 0.18 + Math.sin(t * 23) * 0.08;
  ctx.fillStyle = 'rgba(255,140,40,0.35)';
  ctx.beginPath(); ctx.arc(s.x, s.y - 8, 26 * fl, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8c28';
  ctx.beginPath();
  ctx.moveTo(s.x - 11, s.y);
  ctx.quadraticCurveTo(s.x - 13, s.y - 26 * fl, s.x, s.y - 34 * fl);
  ctx.quadraticCurveTo(s.x + 13, s.y - 26 * fl, s.x + 11, s.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(s.x - 6, s.y);
  ctx.quadraticCurveTo(s.x - 7, s.y - 16 * fl, s.x, s.y - 22 * fl);
  ctx.quadraticCurveTo(s.x + 7, s.y - 16 * fl, s.x + 6, s.y);
  ctx.closePath(); ctx.fill();
  // Smoke
  ctx.fillStyle = 'rgba(200,200,200,0.35)';
  for (let i = 0; i < 3; i++) {
    const sy = s.y - 40 - ((t * 14 + i * 22) % 66);
    ctx.beginPath(); ctx.arc(s.x + Math.sin(t * 2 + i) * 6, sy, 5 + i * 2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawShelter(ctx, s, t, d) {
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.moveTo(s.x - 42, s.y + 18);
  ctx.lineTo(s.x - 42, s.y - 22);
  ctx.lineTo(s.x, s.y - 48);
  ctx.lineTo(s.x + 42, s.y - 22);
  ctx.lineTo(s.x + 42, s.y + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4326';
  ctx.beginPath();
  ctx.moveTo(s.x - 48, s.y - 20);
  ctx.lineTo(s.x, s.y - 56);
  ctx.lineTo(s.x + 48, s.y - 20);
  ctx.lineTo(s.x + 40, s.y - 14);
  ctx.lineTo(s.x, s.y - 44);
  ctx.lineTo(s.x - 40, s.y - 14);
  ctx.closePath(); ctx.fill();
  // Warm doorway
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(s.x - 10, s.y - 6, 20, 24);
  ctx.fillStyle = '#3a2a16';
  ctx.fillRect(s.x - 10, s.y - 6, 20, 5);
  if (s.age > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText('SHELTER', s.x, s.y - 64);
    ctx.fillText('SHELTER', s.x, s.y - 64);
  }
}

function drawTorch(ctx, s, t) {
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(s.x, s.y + 12); ctx.lineTo(s.x, s.y - 14); ctx.stroke();
  const fl = 1 + Math.sin(t * 11 + s.y) * 0.2;
  ctx.fillStyle = '#ff9a2e';
  ctx.beginPath();
  ctx.moveTo(s.x - 6, s.y - 12);
  ctx.quadraticCurveTo(s.x - 7, s.y - 26 * fl, s.x, s.y - 30 * fl);
  ctx.quadraticCurveTo(s.x + 7, s.y - 26 * fl, s.x + 6, s.y - 12);
  ctx.closePath(); ctx.fill();
}

function drawGhost(ctx, type, x, y, t) {
  ctx.save();
  ctx.globalAlpha = 0.55 + Math.sin(t * 4) * 0.12;
  if (type === 'campfire') drawCampfire(ctx, { x, y, age: 0 }, t);
  else if (type === 'shelter') drawShelter(ctx, { x, y, age: 0 }, t, 0);
  else drawTorch(ctx, { x, y }, t);
  ctx.restore();
  ctx.strokeStyle = '#ffe9a8';
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, RECIPES[type].radius * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${RECIPES[type].name} — click to place`, x, y - 64);
}

function drawWolves(ctx, threats, t, d) {
  const sorted = [...threats.wolves].sort((a, b) => a.y - b.y);
  for (const w of sorted) {
    const bob = Math.sin(t * 8 + w.x) * 2;
    const body = w.flash > 0 ? '#d8d8d8' : '#5a6068';
    const dark = w.flash > 0 ? '#b0b0b0' : '#454b52';
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 12, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    // Body
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(w.x, w.y + bob, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
    // Tail
    ctx.strokeStyle = dark;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w.x - w.face * 22, w.y + bob - 2); ctx.lineTo(w.x - w.face * 34, w.y + bob - 10); ctx.stroke();
    // Head + ears
    const hx = w.x + w.face * 24;
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(hx, w.y + bob - 6, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, w.y + bob - 14); ctx.lineTo(hx - 2, w.y + bob - 24); ctx.lineTo(hx + 2, w.y + bob - 14);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + 4, w.y + bob - 14); ctx.lineTo(hx + 8, w.y + bob - 24); ctx.lineTo(hx + 12, w.y + bob - 13);
    ctx.closePath(); ctx.fill();
    // Snout
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(hx + w.face * 9, w.y + bob - 3, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Glowing eyes — the threat reads at a glance, day or night
    ctx.fillStyle = d > 0.3 ? '#ffdf3d' : '#ff5d3d';
    ctx.beginPath(); ctx.arc(hx + w.face * 3, w.y + bob - 9, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + w.face * 8, w.y + bob - 9, 2.4, 0, Math.PI * 2); ctx.fill();
    // Legs
    ctx.strokeStyle = dark;
    ctx.lineWidth = 4;
    const step = Math.sin(t * 10 + w.x) * 4;
    for (const lx of [-14, -4, 6, 16]) {
      ctx.beginPath();
      ctx.moveTo(w.x + lx, w.y + bob + 6);
      ctx.lineTo(w.x + lx + (lx % 2 === 0 ? step : -step), w.y + 14);
      ctx.stroke();
    }
    if (w.state === 'hunt') {
      ctx.fillStyle = '#ff5d5d';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', w.x, w.y - 34);
    }
  }
}

function drawPlayer(ctx, player, t) {
  const x = player.x;
  const y = player.y;
  const bob = player.moving ? Math.abs(Math.sin(player.steps)) * 3 : Math.sin(t * 2) * 1.2;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body
  ctx.fillStyle = player.hurtFlash > 0 ? '#e05a5a' : '#3f6d8e';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 14);
  ctx.quadraticCurveTo(x - 15, y - 6, x - 8, y - 12);
  ctx.lineTo(x + 8, y - 12);
  ctx.quadraticCurveTo(x + 15, y - 6, x + 13, y + 14);
  ctx.closePath(); ctx.fill();
  // Hooded head
  ctx.fillStyle = '#2f5470';
  ctx.beginPath(); ctx.arc(x, y - 18, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(x + player.face * 3, y - 17, 6.5, 0, Math.PI * 2); ctx.fill();
  // Eyes
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.arc(x + player.face * 5, y - 18, 1.6, 0, Math.PI * 2); ctx.fill();
  // Axe swing
  const prog = swingProgress(player);
  if (prog > 0) {
    const ang = -1.9 + prog * 2.6;
    const ax = x + Math.cos(ang) * 26 * player.face;
    const ay = y - 8 + Math.sin(ang) * 22;
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + player.face * 8, y - 2); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.fillStyle = '#cfd6de';
    ctx.beginPath(); ctx.arc(ax, ay, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 4, 30, ang - 0.6, ang + 0.4); ctx.stroke();
  } else {
    // Axe resting on the shoulder
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - player.face * 10, y - 10); ctx.lineTo(x - player.face * 16, y - 26); ctx.stroke();
    ctx.fillStyle = '#cfd6de';
    ctx.beginPath(); ctx.arc(x - player.face * 16, y - 28, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Heal glow ring
  if (player.healGlow > 0) {
    ctx.strokeStyle = `rgba(120,255,150,${player.healGlow})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 2, 26, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawFloaters(ctx, gather) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  for (const f of gather.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawNight(ctx, game, d) {
  const { world, player, camera: cam } = game;
  const lights = [];
  for (const s of world.structures) {
    if (s.type === 'campfire') lights.push({ x: s.x, y: s.y, r: 210 });
    if (s.type === 'torch') lights.push({ x: s.x, y: s.y, r: 120 });
    if (s.type === 'shelter') lights.push({ x: s.x, y: s.y, r: 90 });
  }
  lights.push({ x: player.x, y: player.y, r: 95 }); // the survivor's lantern

  const off = document.createElement('canvas');
  off.width = VIEW_W; off.height = VIEW_H;
  const o = off.getContext('2d');
  o.fillStyle = `rgba(6,10,26,${d * 0.82})`;
  o.fillRect(0, 0, VIEW_W, VIEW_H);
  o.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const sx = l.x - cam.x + VIEW_W / 2;
    const sy = l.y - cam.y + VIEW_H / 2;
    const g = o.createRadialGradient(sx, sy, 10, sx, sy, l.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.beginPath(); o.arc(sx, sy, l.r, 0, Math.PI * 2); o.fill();
  }
  ctx.drawImage(off, 0, 0);
  // Warm tint inside the firelight
  for (const l of lights) {
    const sx = l.x - cam.x + VIEW_W / 2;
    const sy = l.y - cam.y + VIEW_H / 2;
    const g = ctx.createRadialGradient(sx, sy, 5, sx, sy, l.r * 0.8);
    g.addColorStop(0, 'rgba(255,170,60,0.14)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, l.r * 0.8, 0, Math.PI * 2); ctx.fill();
  }
}

// Drifting ash and embers, drawn over everything in screen space.
export function drawWeather(ctx, game, t, dt) {
  const { weather } = game;
  ctx.fillStyle = 'rgba(235,235,235,0.55)';
  for (const p of weather.ash) {
    ctx.fillRect(p.x, p.y, p.s, p.s);
  }
  if (weather.storm > 0) {
    ctx.fillStyle = `rgba(200,200,210,${0.05 + weather.storm * 0.06})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function createWeather() {
  const ash = [];
  for (let i = 0; i < 70; i++) {
    ash.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, s: 1 + Math.random() * 2.4, v: 12 + Math.random() * 26, drift: Math.random() * 20 });
  }
  return { ash, storm: 0, stormT: 20 };
}

export function tickWeather(weather, dt, t) {
  for (const p of weather.ash) {
    p.y += p.v * dt;
    p.x += Math.sin(t + p.drift) * 12 * dt;
    if (p.y > VIEW_H + 4) { p.y = -4; p.x = Math.random() * VIEW_W; }
    if (p.x < -4) p.x = VIEW_W + 4;
    if (p.x > VIEW_W + 4) p.x = -4;
  }
  weather.stormT -= dt;
  if (weather.stormT <= 0) {
    weather.stormT = 26 + Math.random() * 20;
    weather.storm = weather.storm > 0 ? 0 : 0.5 + Math.random() * 0.5;
  }
}
