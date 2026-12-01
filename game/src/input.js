// Keyboard and mouse input for Towline. The game reads this state once per
// frame, so a key pressed in the same frame it is read answers in that frame.
// WASD or arrows thrust the tug; holding the mouse button steers toward the
// pointer instead. P pauses, Enter starts, R restarts, Space drops a flare.
// Keys are tracked by `code` so layouts never matter.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    // Edge-triggered presses the game consumes once (start, restart, flare).
    pressed: new Set(),
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const p = canvasPoint(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already be gone; steering still works from movement.
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = canvasPoint(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('pointercancel', () => {
    input.mouse.down = false;
  });

  // True while the key is held down.
  input.down = (code) => input.keys.has(code);

  // True once, on the frame the key went down; the game clears it each frame.
  input.wasPressed = (code) => input.pressed.has(code);
  input.clearPressed = () => input.pressed.clear();

  // Thrust vector from WASD / arrows, normalised so diagonals are not faster.
  input.thrust = () => {
    let x = 0;
    let y = 0;
    if (input.down('KeyA') || input.down('ArrowLeft')) x -= 1;
    if (input.down('KeyD') || input.down('ArrowRight')) x += 1;
    if (input.down('KeyW') || input.down('ArrowUp')) y -= 1;
    if (input.down('KeyS') || input.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  };

  return input;
}
