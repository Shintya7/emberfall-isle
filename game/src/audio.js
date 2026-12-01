// Tiny synthesized sound effects for Emberfall Isle. One job: short
// WebAudio blips for chop, pickup, build, bite and howl — no audio files.
export function createSfx() {
  let ctx = null;
  let muted = false;
  function audio() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = audio();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }
  function noise(dur, vol, low) {
    if (muted) return;
    const c = audio();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = low || 900;
    const g = c.createGain();
    g.gain.value = vol || 0.15;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }
  return {
    unlock() { audio(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    chop() { noise(0.09, 0.2, 700); tone(140, 0.08, 'triangle', 0.14, 70); },
    swing() { noise(0.12, 0.1, 2400); },
    mine() { tone(320, 0.07, 'square', 0.07, 180); noise(0.06, 0.1, 1600); },
    pick() { tone(660, 0.09, 'sine', 0.12, 990); },
    build() { tone(220, 0.12, 'triangle', 0.14, 330); tone(330, 0.16, 'triangle', 0.1, 440); },
    deny() { tone(160, 0.14, 'square', 0.08, 110); },
    bite() { noise(0.16, 0.25, 500); tone(90, 0.18, 'sawtooth', 0.12, 55); },
    hit() { noise(0.08, 0.18, 1100); tone(200, 0.08, 'triangle', 0.12, 120); },
    eat() { tone(520, 0.08, 'sine', 0.1, 700); tone(700, 0.1, 'sine', 0.08, 880); },
    howl() { tone(420, 0.9, 'sine', 0.05, 640); tone(640, 0.7, 'sine', 0.035, 420); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 130)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.1), i * 160)); },
  };
}
