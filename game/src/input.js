// Keyboard and mouse input. The game is fully playable either way:
// mouse aims and charges, arrows nudge the broom, Q/E set the handle,
// SPACE delivers, SHIFT (or S, or holding the mouse) sweeps.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.mouse = { x: view.width / 2, y: view.height / 2, down: false };
    this.keys = new Set();
    this.pressed = new Set(); // keys that went down since last frame
    this.released = new Set();
    this.mousePressed = false;
    this.mouseReleased = false;

    const toLogical = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * view.width,
        y: ((event.clientY - rect.top) / rect.height) * view.height,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toLogical(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toLogical(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mousePressed = true;
    });
    window.addEventListener('mouseup', () => {
      if (this.mouse.down) this.mouseReleased = true;
      this.mouse.down = false;
    });
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) e.preventDefault();
      if (!this.keys.has(key)) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys.delete(key);
      this.released.add(key);
    });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      const p = toLogical(t);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mousePressed = true;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      const p = toLogical(t);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      this.mouse.down = false;
      this.mouseReleased = true;
      e.preventDefault();
    }, { passive: false });
  }

  get sweeping() {
    return this.keys.has('shift') || this.keys.has('s') || this.mouse.down;
  }

  get charging() {
    return this.keys.has(' ') || this.mouse.down;
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.mousePressed = false;
    this.mouseReleased = false;
  }
}
