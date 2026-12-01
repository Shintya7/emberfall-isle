// Keyboard + mouse input for Emberfall Isle. One job: turn raw browser
// events into a clean, edge-triggered input state the game loop reads.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: true only on the frame the key went down
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    mouse.down = true;
    mouse.clicked = true;
  });
  // Right-click should never steal focus with a context menu mid-fight.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    keys, pressed, mouse,
    isDown(...names) { return names.some((n) => keys.has(n)); },
    wasPressed(...names) { return names.some((n) => pressed.has(n)); },
    // Call once per frame after the game has read the edge state.
    endFrame() { pressed.clear(); mouse.clicked = false; },
  };
}
