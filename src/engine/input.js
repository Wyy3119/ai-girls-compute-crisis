export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, active: false };
    this.joy = { active: false, pointerId: null, dx: 0, dy: 0, originX: 0, originY: 0 };
    this.touchAttackHeld = false;

    this._onKeyDown = (e) => this.handleKeyDown(e);
    this._onKeyUp = (e) => this.handleKeyUp(e);
    this._onMouseMove = (e) => this.handleMouseMove(e);
    this._onMouseDown = (e) => this.handleMouseDown(e);
    this._onMouseUp = () => { this.mouse.down = false; };
    this._onBlur = () => { this.keys.clear(); this.mouse.down = false; this.touchAttackHeld = false; };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);

    this.bindVirtualControls();
  }

  handleKeyDown(e) {
    const code = e.code;
    if (this.callbacks.isLevelUp && this.callbacks.isLevelUp()) {
      if (code === 'Digit1' || code === 'Numpad1') { this.callbacks.onPickUpgrade?.(0); return; }
      if (code === 'Digit2' || code === 'Numpad2') { this.callbacks.onPickUpgrade?.(1); return; }
      if (code === 'Digit3' || code === 'Numpad3') { this.callbacks.onPickUpgrade?.(2); return; }
      if (code === 'KeyR') { this.callbacks.onRerollUpgrade?.(); return; }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.callbacks.isPlaying()) e.preventDefault();
    }
    this.keys.add(code);
    if (!this.callbacks.isPlaying()) return;
    if (code === 'KeyQ') this.callbacks.onSkill('q');
    else if (code === 'KeyE') this.callbacks.onSkill('e');
    else if (code === 'KeyR') this.callbacks.onSkill('r');
    else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') this.callbacks.onDash();
    else if (code === 'Tab') {
      e.preventDefault();
      this.callbacks.onToggleAuto();
    } else if (code === 'Escape') {
      this.callbacks.onPause();
    }
  }

  handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  handleMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (document.body.classList.contains('mobile-force-landscape')) {
      // Canvas is CSS-rotated 90deg clockwise: physical +Y -> canvas +X, physical -X -> canvas +Y
      this.mouse.x = ((e.clientY - rect.top) / rect.height) * this.canvas.width;
      this.mouse.y = (1 - (e.clientX - rect.left) / rect.width) * this.canvas.height;
    } else {
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    }
    this.mouse.active = true;
  }

  handleMouseDown(e) {
    if (e.button === 0) {
      this.handleMouseMove(e);
      this.mouse.down = true;
    }
  }

  bindVirtualControls() {
    const zone = document.getElementById('joystick-zone');
    const knob = document.getElementById('joystick-knob');
    if (zone && knob) {
      const maxR = 46;
      const updateKnob = (clientX, clientY) => {
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const uiScale = window.__gameUiScale || 1;
        let dx, dy;
        if (document.body.classList.contains('mobile-force-landscape')) {
          // Physical touch deltas mapped accurately into 90deg-rotated landscape coordinates!
          dx = (clientY - cy) / uiScale;
          dy = -(clientX - cx) / uiScale;
        } else {
          dx = (clientX - cx) / uiScale;
          dy = (clientY - cy) / uiScale;
        }
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        this.joy.dx = dx / maxR;
        this.joy.dy = dy / maxR;
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
      };

      zone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        zone.setPointerCapture(e.pointerId);
        this.joy.active = true;
        this.joy.pointerId = e.pointerId;
        updateKnob(e.clientX, e.clientY);
      });
      zone.addEventListener('pointermove', (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
        updateKnob(e.clientX, e.clientY);
      });
      const release = (e) => {
        if (e.pointerId !== this.joy.pointerId) return;
        this.joy.active = false;
        this.joy.pointerId = null;
        this.joy.dx = 0;
        this.joy.dy = 0;
        knob.style.transform = 'translate(0px, 0px)';
      };
      zone.addEventListener('pointerup', release);
      zone.addEventListener('pointercancel', release);
    }

    const bindBtn = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.callbacks.isPlaying()) fn();
      });
    };

    bindBtn('btn-skill-q', () => this.callbacks.onSkill('q'));
    bindBtn('btn-skill-e', () => this.callbacks.onSkill('e'));
    bindBtn('btn-skill-r', () => this.callbacks.onSkill('r'));
    bindBtn('btn-skill-dash', () => this.callbacks.onDash());

    const atkBtn = document.getElementById('btn-skill-atk');
    if (atkBtn) {
      atkBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.touchAttackHeld = true;
      });
      const endAtk = () => { this.touchAttackHeld = false; };
      atkBtn.addEventListener('pointerup', endAtk);
      atkBtn.addEventListener('pointercancel', endAtk);
      atkBtn.addEventListener('pointerleave', endAtk);
    }
  }

  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.joy.active && (Math.abs(this.joy.dx) > 0.08 || Math.abs(this.joy.dy) > 0.08)) {
      x = this.joy.dx;
      y = this.joy.dy;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, moving: len > 0.08 };
  }

  isManualAttackHeld() {
    return this.mouse.down || this.touchAttackHeld;
  }

  clear() {
    this.keys.clear();
    this.mouse.down = false;
    this.touchAttackHeld = false;
    this.joy.active = false;
    this.joy.dx = 0;
    this.joy.dy = 0;
  }
}
