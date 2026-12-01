// The day / night cycle of Emberfall Isle. One job: own the clock —
// what day it is, where the sun and moon are, and how dark the world is.
export const DAY_LENGTH = 75; // seconds per full day (dawn to dawn)
export const DAYS_TO_WIN = 3;

export function createDayNight() {
  return { day: 1, time: 0.12, total: 0 }; // time 0..1 across the day; 0.12 = morning
}

// 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight, 1 = dawn again.
export function advanceClock(clock, dt) {
  clock.total += dt;
  clock.time += dt / DAY_LENGTH;
  if (clock.time >= 1) {
    clock.time -= 1;
    clock.day += 1;
  }
}

export function isNight(clock) {
  return clock.time >= 0.55 || clock.time < 0.06;
}

export function isDusk(clock) {
  return clock.time >= 0.48 && clock.time < 0.55;
}

// 0 in bright daylight, 1 in the dead of night.
export function darkness(clock) {
  const t = clock.time;
  if (t < 0.06) return 0.55 - (t / 0.06) * 0.55; // dawn breaking
  if (t < 0.45) return 0;
  if (t < 0.55) return ((t - 0.45) / 0.10) * 0.85; // dusk falling
  if (t < 0.92) return 0.85;
  return 0.85 - ((t - 0.92) / 0.08) * 0.85; // dawn approaching
}

export function phaseName(clock) {
  const t = clock.time;
  if (t < 0.06) return 'Dawn';
  if (t < 0.22) return 'Morning';
  if (t < 0.42) return 'Afternoon';
  if (t < 0.55) return 'Dusk';
  if (t < 0.75) return 'Night';
  return 'Deep Night';
}

// Sun position on its arc across the sky (0..1 left to right), or null at night.
export function sunPosition(clock) {
  if (isNight(clock) && clock.time >= 0.55) return null;
  const t = clock.time < 0.06 ? clock.time + 1 : clock.time;
  const u = (t - 0.06) / 0.49;
  if (u < 0 || u > 1) return null;
  return { u, height: Math.sin(u * Math.PI) };
}

export function moonPosition(clock) {
  if (!isNight(clock)) return null;
  const t = clock.time >= 0.55 ? clock.time - 0.55 : clock.time + 0.45;
  const u = t / 0.51;
  return { u, height: Math.sin(Math.min(u, 1) * Math.PI) };
}

// Sky colours for the current light, as [top, horizon] gradient stops.
export function skyColors(clock) {
  const d = darkness(clock);
  const top = mixColor([126, 178, 224], [8, 14, 34], d);
  const horizon = mixColor([248, 214, 150], [44, 34, 66], d);
  if (isDusk(clock)) horizon = mixColor(horizon, [232, 110, 62], 0.55);
  return [top, horizon];
}

function mixColor(a, b, t) {
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
}

export function clockText(clock) {
  const hours = 6 + clock.time * 24; // day starts at 06:00
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Fraction of the current day that has passed (0 at dawn, 1 at next dawn).
export function dayProgress(clock) {
  return clock.time;
}
