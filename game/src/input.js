// input.js — keyboard and mouse for Button & Broom.
// Mouse aims the delivery line; hold mouse or SPACE to charge the weight,
// release to throw; while the stone slides, hold mouse / SPACE / S to sweep.
// Q and E pick the turn (curl direction); 1/2/3 call draw, guard, take-out.

import { VIEW } from './state.js';

export function createInput(canvas, handlers) {
  const keys = new Set();
  const mouse = { x: VIEW.width * 0.72, y: VIEW.height / 2, down: false };

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW.width / rect.width),
      y: (event.clientY - rect.top) * (VIEW.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toGame(event);
    mouse.x = p.x; mouse.y = p.y;
    handlers.onAim(mouse.x, mouse.y);
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toGame(event);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true;
    handlers.onPress(mouse.x, mouse.y);
  });
  window.addEventListener('mouseup', () => {
    if (!mouse.down) return;
    mouse.down = false;
    handlers.onRelease();
  });
  canvas.addEventListener('touchstart', (event) => {
    const t = event.touches[0];
    const p = toGame(t);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true;
    handlers.onPress(mouse.x, mouse.y);
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    const t = event.touches[0];
    const p = toGame(t);
    mouse.x = p.x; mouse.y = p.y;
    handlers.onAim(mouse.x, mouse.y);
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => { mouse.down = false; handlers.onRelease(); });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ') event.preventDefault();
    if (keys.has(key)) return;
    keys.add(key);
    handlers.onKey(key, true);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    keys.delete(key);
    handlers.onKey(key, false);
  });

  return {
    mouse,
    isDown: (key) => keys.has(key),
    sweepHeld: () => mouse.down || keys.has(' ') || keys.has('s'),
    chargeHeld: () => mouse.down || keys.has(' '),
  };
}
