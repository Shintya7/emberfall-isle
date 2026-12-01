// HUD, menus and end screens for Emberfall Isle. One job: draw every
// interface element — bars, inventory, objectives, help — in the same art
// as the world, and keep the survival state readable at a glance.
import { clockText, phaseName, dayProgress, DAYS_TO_WIN } from './daynight.js';
import { RECIPES, costText } from './build.js';
import { resourceTotals } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 800;

const SLOTS = [
  { key: 'wood', label: 'Wood', color: '#b07a3e' },
  { key: 'stone', label: 'Stone', color: '#9aa1ab' },
  { key: 'fiber', label: 'Fiber', color: '#6fae5a' },
  { key: 'berry', label: 'Berry', color: '#e05a7a' },
  { key: 'meat', label: 'Meat', color: '#c96a4a' },
];

// Small canvas-drawn slot icons (emoji glyphs are missing in headless
// Chromium, so the inventory draws its own pictograms).
function drawSlotIcon(ctx, key, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (key === 'wood') {
    ctx.fillStyle = '#8a5a28';
    ctx.beginPath(); ctx.roundRect(-13, -6, 26, 12, 6); ctx.fill();
    ctx.fillStyle = '#d9a75f';
    ctx.beginPath(); ctx.arc(13, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a28'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(13, 0, 3, 0, Math.PI * 2); ctx.stroke();
  } else if (key === 'stone') {
    ctx.fillStyle = '#9aa1ab';
    ctx.beginPath();
    ctx.moveTo(-12, 7); ctx.lineTo(-8, -9); ctx.lineTo(6, -11); ctx.lineTo(13, 0); ctx.lineTo(8, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(4, -9); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
  } else if (key === 'fiber') {
    ctx.strokeStyle = '#6fae5a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(-2, -4, -10, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(4, -2, 10, -10); ctx.stroke();
    ctx.fillStyle = '#7fc46a';
    ctx.beginPath(); ctx.ellipse(-9, -8, 6, 3.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -8, 6, 3.5, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'berry') {
    ctx.fillStyle = '#e05a7a';
    for (const [dx, dy] of [[-7, 2], [6, -2], [0, 7]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ff8ba0';
    ctx.beginPath(); ctx.arc(-8, 0, 2, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'meat') {
    ctx.fillStyle = '#c96a4a';
    ctx.beginPath(); ctx.ellipse(0, -1, 11, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#efe3d0'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(9, 4); ctx.lineTo(15, 10); ctx.stroke();
    ctx.fillStyle = '#efe3d0';
    ctx.beginPath(); ctx.arc(15, 11, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHUD(ctx, game) {
  const { player, clock, build } = game;
  drawTopBar(ctx, game);
  drawBars(ctx, player);
  drawInventory(ctx, player, build);
  drawObjectives(ctx, game);
  drawHelpBar(ctx, game);
  if (build.messageT > 0 && build.message) drawToast(ctx, build.message);
  drawSceneCaption(ctx, game);
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(12,20,28,${alpha ?? 0.72})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawTopBar(ctx, game) {
  const { clock, player } = game;
  panel(ctx, 16, 12, 560, 54, 0.72);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBERFALL ISLE', 30, 34);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '15px sans-serif';
  ctx.fillText('Survive the ash-winter', 30, 55);
  // Day + clock
  panel(ctx, 592, 12, 300, 54, 0.72);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${clock.day} / ${DAYS_TO_WIN}  ·  ${phaseName(clock)}`, 742, 33);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '15px sans-serif';
  ctx.fillText(`🕐 ${clockText(clock)}`, 742, 55);
  // Thin day-progress line under the clock.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(612, 60, 260, 3);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(612, 60, 260 * dayProgress(clock), 3);
  // Wolves alive
  panel(ctx, 908, 12, 180, 54, 0.72);
  ctx.fillStyle = '#ffb0a0';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`🐺 Wolves: ${game.threats.wolves.length}`, 998, 34);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '13px sans-serif';
  ctx.fillText(player.warmth < 40 ? '🥶 You are freezing!' : 'Stay near fire at night', 998, 55);
  // Score-ish: days survived + structures
  panel(ctx, 1104, 12, 160, 54, 0.72);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`🏕️ Built: ${game.world.structures.length}`, 1184, 34);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Trees left: ${resourceTotals(game.world).trees}`, 1184, 55);
}

function drawBar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, 6); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label} ${Math.ceil(frac * 100)}`, x + 10, y + h - 6);
}

function drawBars(ctx, player) {
  panel(ctx, 16, 78, 300, 108, 0.72);
  drawBar(ctx, 28, 90, 276, 24, player.health / player.maxHealth, player.health < 30 ? '#e04848' : '#58c96b', 'Health', '♥');
  drawBar(ctx, 28, 120, 276, 24, player.hunger / player.maxHunger, player.hunger < 30 ? '#e08a48' : '#f2a93b', 'Hunger', '●');
  drawBar(ctx, 28, 150, 276, 24, player.warmth / 100, player.warmth < 40 ? '#6fb7ff' : '#ff9a4a', 'Warmth', '▲');
}

function drawInventory(ctx, player, build) {
  const slotW = 86;
  const totalW = SLOTS.length * slotW + (SLOTS.length - 1) * 8;
  const x0 = (VIEW_W - totalW) / 2;
  const y = VIEW_H - 122; // sits clear above the help bar
  panel(ctx, x0 - 12, y - 10, totalW + 24, 86, 0.72);
  SLOTS.forEach((slot, i) => {
    const x = x0 + i * (slotW + 8);
    const count = player.inventory[slot.key] || 0;
    const isBuild = build.mode && RECIPES[build.selected] && Object.keys(RECIPES[build.selected].cost).includes(slot.key);
    ctx.fillStyle = isBuild ? 'rgba(255,233,168,0.28)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(x, y, slotW, 64, 8); ctx.fill();
    ctx.strokeStyle = count > 0 ? slot.color : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawSlotIcon(ctx, slot.key, x + slotW / 2, y + 22);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`× ${count}`, x + slotW / 2, y + 54);
    ctx.fillStyle = '#cfe3ef';
    ctx.font = '11px sans-serif';
    ctx.fillText(slot.label, x + slotW / 2, y + 76);
  });
  // Build costs strip
  if (build.mode) {
    const r = RECIPES[build.selected];
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`BUILD: ${r.name} — costs ${costText(r.cost)} · ${r.desc}`, VIEW_W / 2, y - 22);
  }
}

function drawObjectives(ctx, game) {
  const { clock, player, world } = game;
  const items = [
    { done: player.inventory.wood >= 5, text: 'Gather 5 wood (click a tree)' },
    { done: world.structures.some((s) => s.type === 'campfire'), text: 'Build a campfire before night (B, then 1)' },
    { done: world.structures.some((s) => s.type === 'shelter'), text: 'Build a shelter (B, then 2)' },
    { done: clock.day >= 2, text: 'Survive to Day 2' },
    { done: clock.day >= 3, text: `Survive all ${DAYS_TO_WIN} days to win` },
  ];
  panel(ctx, 16, 196, 300, 30 + items.length * 24, 0.6);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVIVE — objectives', 28, 216);
  ctx.font = '14px sans-serif';
  items.forEach((it, i) => {
    ctx.fillStyle = it.done ? '#7ddb8a' : '#e8eef4';
    ctx.fillText(`${it.done ? '✓' : '○'}  ${it.text}`, 28, 240 + i * 24);
  });
}

function drawHelpBar(ctx, game) {
  panel(ctx, 16, VIEW_H - 36, 560, 24, 0.6);
  ctx.fillStyle = '#dfe9f2';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click / Space gather & fight · E eat berry · Q eat meat · B build · 1/2/3 choose · M mute', 28, VIEW_H - 19);
  if (game.state === 'playing' && game.threats.wolves.some((w) => w.state === 'hunt')) {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('⚠ WOLVES ARE HUNTING — get to the firelight!', VIEW_W - 16, VIEW_H - 19);
  }
}

function drawToast(ctx, message) {
  ctx.font = 'bold 16px sans-serif';
  const w = ctx.measureText(message).width + 36;
  panel(ctx, (VIEW_W - w) / 2, 84, w, 36, 0.85);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(message, VIEW_W / 2, 107);
}

function drawSceneCaption(ctx, game) {
  if (!game.caption) return;
  ctx.font = 'bold 15px sans-serif';
  const w = ctx.measureText(game.caption).width + 36;
  // Lift the caption above the build-cost strip while build mode is open.
  const top = game.build.mode ? VIEW_H - 200 : VIEW_H - 172;
  panel(ctx, (VIEW_W - w) / 2, top, w, 30, 0.7);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(game.caption, VIEW_W / 2, top + 20);
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,24,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBERFALL ISLE', VIEW_W / 2, 250);
  ctx.fillStyle = '#ff9a4a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('3 days to survive the ash-winter', VIEW_W / 2, 296);
  ctx.fillStyle = '#e8eef4';
  ctx.font = '18px sans-serif';
  ctx.fillText('Your ship is wrecked on a cold island. Chop wood, mine stone, pick berries,', VIEW_W / 2, 350);
  ctx.fillText('build a campfire before dark — and do not let the wolves reach you.', VIEW_W / 2, 378);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('WASD move · Click / Space gather & fight · E eat · B build · 1 campfire · 2 shelter · 3 torch', VIEW_W / 2, 440);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('▶  Press ENTER or click to begin', VIEW_W / 2, 510);
  ctx.fillStyle = '#9fb4c4';
  ctx.font = '15px sans-serif';
  ctx.fillText('Survive all 3 days to win. Health reaches zero and the isle keeps your bones.', VIEW_W / 2, 552);
}

export function drawEndScreen(ctx, game) {
  const won = game.state === 'won';
  ctx.fillStyle = won ? 'rgba(10,30,18,0.72)' : 'rgba(30,8,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8aff9a' : '#ff8a8a';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(won ? 'YOU SURVIVED!' : 'THE ISLE CLAIMS YOU', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '22px sans-serif';
  ctx.fillText(
    won
      ? `Three days of ash-winter, and dawn breaks warm. The rescue smoke rises from your campfire.`
      : `You lasted ${game.clock.day} day${game.clock.day === 1 ? '' : 's'} on Emberfall Isle. The wolves howl over the cold camp.`,
    VIEW_W / 2, 350,
  );
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(
    `Wood ${game.player.inventory.wood} · Stone ${game.player.inventory.stone} · Berries ${game.player.inventory.berry} · Built ${game.world.structures.length} structures · Wolves slain ${game.wolvesSlain}`,
    VIEW_W / 2, 400,
  );
  ctx.fillStyle = '#e8eef4';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 460);
}
