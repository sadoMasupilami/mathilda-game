// Tastatur + Touch-Knöpfe.

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const JUMP = ['ArrowUp', 'KeyW', 'Space'];

export class Input {
  constructor(touchRoot) {
    this.keys = new Set();
    this.jumpQueued = false;
    this.touch = { left: false, right: false, jump: false };
    this.pointers = new Map();
    this.onKey = null; // für Pause etc.

    window.addEventListener('keydown', (e) => {
      if ([...LEFT, ...RIGHT, ...JUMP, 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (JUMP.includes(e.code) && !e.repeat) this.jumpQueued = true;
      this.keys.add(e.code);
      if (this.onKey && !e.repeat) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());

    if (touchRoot) this._initTouch(touchRoot);
  }

  _initTouch(root) {
    const buttons = [...root.querySelectorAll('[data-btn]')];
    const hit = (x, y) => {
      for (const b of buttons) {
        const r = b.getBoundingClientRect();
        const pad = 14;
        if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) {
          return b.dataset.btn;
        }
      }
      return null;
    };
    const sync = () => {
      const vals = [...this.pointers.values()];
      this.touch.left = vals.includes('left');
      this.touch.right = vals.includes('right');
      this.touch.jump = vals.includes('jump');
      for (const b of buttons) b.classList.toggle('active', vals.includes(b.dataset.btn));
    };
    for (const b of buttons) {
      b.addEventListener(
        'pointerdown',
        (e) => {
          e.preventDefault();
          const name = b.dataset.btn;
          this.pointers.set(e.pointerId, name);
          if (name === 'jump') this.jumpQueued = true;
          try {
            b.releasePointerCapture?.(e.pointerId);
          } catch (_) {
            /* egal */
          }
          sync();
        },
        { passive: false }
      );
    }
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.pointers.has(e.pointerId)) return;
        const prev = this.pointers.get(e.pointerId);
        const now = hit(e.clientX, e.clientY);
        if (now !== prev) {
          if (now === 'jump') this.jumpQueued = true;
          this.pointers.set(e.pointerId, now);
          sync();
        }
      },
      { passive: true }
    );
    const end = (e) => {
      if (this.pointers.delete(e.pointerId)) sync();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clear() {
    this.keys.clear();
    this.pointers.clear();
    this.touch.left = this.touch.right = this.touch.jump = false;
    this.jumpQueued = false;
  }

  get left() {
    return LEFT.some((k) => this.keys.has(k)) || this.touch.left;
  }

  get right() {
    return RIGHT.some((k) => this.keys.has(k)) || this.touch.right;
  }

  get jumpHeld() {
    return JUMP.some((k) => this.keys.has(k)) || this.touch.jump;
  }

  takeJump() {
    const j = this.jumpQueued;
    this.jumpQueued = false;
    return j;
  }
}
