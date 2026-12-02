// Starlight Salvage — keyboard and mouse input. One object owns every
// key and pointer the game reads, so the simulation and the screenshots
// can drive the same controls the player uses.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // set on a click, consumed by the game loop
    pressed: new Set(), // keys pressed since the last consume

    /** The thrust direction from WASD / arrow keys, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },

    /** True while the dash key or the mouse button is held. */
    dashHeld() {
      return keys.has('Space') || this.mouseDown;
    },

    /** True once for a key pressed since the last frame; then consumed. */
    wasPressed(code) {
      if (this.pressed.has(code)) {
        this.pressed.delete(code);
        return true;
      }
      return false;
    },

    /** True once for a mouse click since the last frame; then consumed. */
    wasClicked() {
      if (this.clicked) {
        this.clicked = false;
        return true;
      }
      return false;
    },

    /** A screenshot autopilot (or a test) drives the ship through here. */
    injectMove(x, y) {
      this.autoMove = { x, y };
    },
    injectDash(on) {
      this.autoDash = on;
    },
    autoMove: null,
    autoDash: false,
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onBlur() {
    keys.clear();
    input.mouseDown = false;
  }
  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.mouseDown = true;
    input.clicked = true;
  }
  function onPointerUp() {
    input.mouseDown = false;
  }
  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);

  return input;
}
