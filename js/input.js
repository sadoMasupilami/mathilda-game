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
      if (this.onKey && !e.repeat) this.onKey(e.code, e);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());

    if (touchRoot) this._initTouch(touchRoot);
  }

  _initTouch(root) {
    // Daumen-Zonen: Die ganze untere linke Fläche rollt (links/rechts je nach x),
    // die untere rechte Fläche springt. Die sichtbaren Knöpfe zeigen nur an, was passiert.
    // Linkshänder (body.lefty): Das CSS tauscht die Seiten – die Zuordnung folgt den Elementen von selbst.
    const buttons = [...root.querySelectorAll('[data-btn]')];
    const btn = (name) => buttons.find((b) => b.dataset.btn === name);
    const moveDir = (x) => {
      const L = btn('left')?.getBoundingClientRect();
      const R = btn('right')?.getBoundingClientRect();
      if (!L || !R || !L.width || !R.width) {
        const lefty = document.body.classList.contains('lefty'); // Roll-Knöpfe dann rechts unten
        return x < window.innerWidth * (lefty ? 0.76 : 0.12) ? 'left' : 'right';
      }
      return x < (L.right + R.left) / 2 ? 'left' : 'right';
    };
    const kindOf = (el) => {
      if (!el || !el.closest) return null;
      const b = el.closest('[data-btn]');
      if (b && root.contains(b)) return b.dataset.btn === 'jump' ? 'jump' : 'move';
      if (el.closest('.zone-jump')) return 'jump';
      if (el.closest('.zone-move')) return 'move';
      return null;
    };
    const sync = () => {
      const vals = [...this.pointers.values()];
      this.touch.left = vals.includes('left');
      this.touch.right = vals.includes('right');
      this.touch.jump = vals.includes('jump');
      for (const b of buttons) b.classList.toggle('active', vals.includes(b.dataset.btn));
    };
    this._sync = sync; // clear() muss auch die gedrückt aussehenden Knöpfe zurücksetzen
    root.addEventListener(
      'pointerdown',
      (e) => {
        const kind = kindOf(e.target);
        if (!kind) return;
        e.preventDefault();
        const name = kind === 'jump' ? 'jump' : moveDir(e.clientX);
        this.pointers.set(e.pointerId, name);
        if (name === 'jump') this.jumpQueued = true;
        sync();
      },
      { passive: false }
    );
    // Rutscht der Daumen beim Rollen, zählt nur die waagerechte Lage (nach oben/unten egal).
    window.addEventListener(
      'pointermove',
      (e) => {
        const prev = this.pointers.get(e.pointerId);
        if (prev !== 'left' && prev !== 'right') return;
        const now = moveDir(e.clientX);
        if (now !== prev) {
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
    if (this._sync) this._sync(); // sonst bleibt ein Knopf „gedrückt“, obwohl nichts mehr rollt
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
