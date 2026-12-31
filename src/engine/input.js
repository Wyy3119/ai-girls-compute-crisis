export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, active: false };
    this.joy = {
      active: false,
      pointerId: null,
      pointerType: null,
      dx: 0,
      dy: 0,
      originX: 88,
      originY: 632,
      maxR: 48,
      followR: 54,
    };
    this.activeTouches = new Map();
    this.touchAttackHeld = false;
    this._atkPointerId = null;
    this._lastTouchTs = 0;
    this._joyZone = null;
    this._joyKnob = null;

    this._onKeyDown = (e) => this.handleKeyDown(e);
    this._onKeyUp = (e) => this.handleKeyUp(e);
    this._onMouseMove = (e) => this.handleMouseMove(e);
    this._onMouseDown = (e) => this.handleMouseDown(e);
    this._onMouseUp = () => { this.mouse.down = false; };
    this._onBlur = () => this.clear();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);

    this.bindVirtualControls();
  }

  isMirrored() {
    return !!document.getElementById('hud-controls')?.classList.contains('mirrored');
  }

  getRestOrigin() {
    return { x: this.isMirrored() ? 1192 : 88, y: 632 };
  }

  clientToGame(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    if (document.body.classList.contains('mobile-force-landscape')) {
      // Canvas is CSS-rotated 90deg clockwise: physical +Y -> game +X, physical -X -> game +Y
      return {
        x: ((clientY - rect.top) / rect.height) * this.canvas.width,
        y: (1 - (clientX - rect.left) / rect.width) * this.canvas.height,
      };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  isInMoveHalf(gx, gy) {
    if (gy < -24 || gy > this.canvas.height + 24) return false;
    if (this.isMirrored()) {
      return gx >= 620 && gx <= this.canvas.width + 24;
    }
    return gx >= -24 && gx <= 660;
  }

  clampJoyOrigin(ox, oy) {
    const mirrored = this.isMirrored();
    const minX = mirrored ? 630 : 66;
    const maxX = mirrored ? 1214 : 650;
    return {
      x: Math.max(minX, Math.min(maxX, ox)),
      y: Math.max(76, Math.min(654, oy)),
    };
  }

  syncRestPosition() {
    if (this.joy.active) return;
    const rest = this.getRestOrigin();
    this.joy.originX = rest.x;
    this.joy.originY = rest.y;
    if (this._joyZone) {
      this._joyZone.classList.remove('active');
      this._joyZone.style.left = `${rest.x}px`;
      this._joyZone.style.top = `${rest.y}px`;
    }
    if (this._joyKnob) {
      this._joyKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  _startJoystick(pointerId, pointerType, gx, gy, customOrigin = null) {
    const orig = this.clampJoyOrigin(
      customOrigin ? customOrigin.x : gx,
      customOrigin ? customOrigin.y : gy
    );
    this.joy.active = true;
    this.joy.pointerId = pointerId;
    this.joy.pointerType = pointerType;
    this.joy.originX = orig.x;
    this.joy.originY = orig.y;
    this.joy.dx = 0;
    this.joy.dy = 0;
    if (this._joyZone) {
      this._joyZone.classList.add('active');
      this._joyZone.style.left = `${orig.x}px`;
      this._joyZone.style.top = `${orig.y}px`;
    }
    if (this._joyKnob) {
      this._joyKnob.style.transform = 'translate(0px, 0px)';
    }
    if (customOrigin) {
      this._updateJoystickTo(gx, gy);
    }
  }

  _updateJoystickTo(gx, gy) {
    const { maxR, followR } = this.joy;
    let dx = gx - this.joy.originX;
    let dy = gy - this.joy.originY;
    const dist = Math.hypot(dx, dy);

    // Dynamic follow-drag: when thumb drags past rim, the wheel smoothly slides along behind the finger!
    if (dist > followR) {
      const pull = dist - followR;
      const ux = dx / dist;
      const uy = dy / dist;
      const next = this.clampJoyOrigin(this.joy.originX + ux * pull, this.joy.originY + uy * pull);
      this.joy.originX = next.x;
      this.joy.originY = next.y;
      dx = gx - this.joy.originX;
      dy = gy - this.joy.originY;
    }

    const clampedDist = Math.hypot(dx, dy);
    let knobX = dx;
    let knobY = dy;
    if (clampedDist > maxR) {
      knobX = (dx / clampedDist) * maxR;
      knobY = (dy / clampedDist) * maxR;
    }

    if (clampedDist < 5) {
      this.joy.dx = 0;
      this.joy.dy = 0;
    } else {
      const norm = Math.min(1, clampedDist / maxR);
      this.joy.dx = (dx / clampedDist) * norm;
      this.joy.dy = (dy / clampedDist) * norm;
    }

    if (this._joyZone) {
      this._joyZone.style.left = `${this.joy.originX}px`;
      this._joyZone.style.top = `${this.joy.originY}px`;
    }
    if (this._joyKnob) {
      this._joyKnob.style.transform = `translate(${knobX}px, ${knobY}px)`;
    }
  }

  _releaseJoystick() {
    this.joy.active = false;
    this.joy.pointerId = null;
    this.joy.pointerType = null;
    this.joy.dx = 0;
    this.joy.dy = 0;
    this.syncRestPosition();
  }

  // Called immediately when gameplay resumes (e.g. right after picking a Roguelike Upgrade card):
  // Seamless continuity — keeps existing held thumb active OR immediately adopts any finger resting/sliding on the move half!
  onResumeGameplay() {
    if (this.joy.active) {
      const pt = this.activeTouches.get(this.joy.pointerId);
      if (pt) {
        this._updateJoystickTo(pt.x, pt.y);
        return;
      }
      if (this.joy.pointerType !== 'mouse') {
        this._releaseJoystick();
      }
    }

    for (const pt of this.activeTouches.values()) {
      if (pt.startedOnButton || pt.startedOnCard) continue;
      if (!this.isInMoveHalf(pt.x, pt.y)) continue;
      const moveDx = pt.x - pt.startX;
      const moveDy = pt.y - pt.startY;
      const moveDist = Math.hypot(moveDx, moveDy);
      if (moveDist > 6) {
        // Place wheel origin right behind finger along its live drag direction so motion resumes on Frame 1!
        const back = Math.min(moveDist, this.joy.followR);
        const orig = {
          x: pt.x - (moveDx / moveDist) * back,
          y: pt.y - (moveDy / moveDist) * back,
        };
        this._startJoystick(pt.id, pt.type, pt.x, pt.y, orig);
      } else {
        this._startJoystick(pt.id, pt.type, pt.x, pt.y);
      }
      return;
    }
  }

  handleKeyDown(e) {
    const code = e.code;
    if (this.callbacks.isLevelUp && this.callbacks.isLevelUp()) {
      if (code === 'Digit1' || code === 'Numpad1') { this.callbacks.onPickUpgrade?.(0); return; }
      if (code === 'Digit2' || code === 'Numpad2') { this.callbacks.onPickUpgrade?.(1); return; }
      if (code === 'Digit3' || code === 'Numpad3') { this.callbacks.onPickUpgrade?.(2); return; }
      if (code === 'KeyF') { this.callbacks.onRerollUpgrade?.(); return; }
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
    else if (code === 'KeyB') this.callbacks.onMarket?.();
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
    if (performance.now() - this._lastTouchTs < 550) return;
    const pt = this.clientToGame(e.clientX, e.clientY);
    this.mouse.x = pt.x;
    this.mouse.y = pt.y;
    this.mouse.active = true;
  }

  handleMouseDown(e) {
    if (performance.now() - this._lastTouchTs < 550) return;
    if (e.button === 0) {
      this.handleMouseMove(e);
      this.mouse.down = true;
    }
  }

  bindVirtualControls() {
    this._joyZone = document.getElementById('joystick-zone');
    this._joyKnob = document.getElementById('joystick-knob');
    this.syncRestPosition();

    window.addEventListener('hud-layout-change', () => this.syncRestPosition());

    // Prevent iOS Safari / WeChat scroll or edge-swipe hijack during active joystick drag
    window.addEventListener('touchmove', (e) => {
      if (this.callbacks.isPlaying() && this.joy.active) {
        e.preventDefault();
      }
    }, { passive: false });

    // Global continuous pointer tracking: enables full left-half floating follow-drag AND seamless post-levelup continuity!
    window.addEventListener('pointerdown', (e) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (isTouch) this._lastTouchTs = performance.now();

      const target = e.target;
      const hitJoyZone = !!(target && target.closest && target.closest('#joystick-zone'));
      const hitUiBtn = !!(target && target.closest && target.closest('button, .skill-btn, .hud-icon-btn, a, input, select, label'));
      const hitCard = !!(target && target.closest && target.closest('.upgrade-card, .btn-reroll'));
      const inModalOrOverlay = !!(target && target.closest && target.closest('.modal-screen:not(.hidden), .overlay-screen:not(.hidden)'));

      const pt = this.clientToGame(e.clientX, e.clientY);

      if (isTouch) {
        this.activeTouches.set(e.pointerId, {
          id: e.pointerId,
          type: e.pointerType,
          x: pt.x,
          y: pt.y,
          startX: pt.x,
          startY: pt.y,
          prevX: pt.x,
          prevY: pt.y,
          movedDist: 0,
          startedOnButton: hitUiBtn,
          startedOnCard: hitCard,
          startedInModal: inModalOrOverlay,
        });
      }

      if (!this.callbacks.isPlaying() || inModalOrOverlay || hitUiBtn) return;

      // Touch anywhere on the movement half (or mouse explicitly grabbing the visual joystick ring) activates floating follow-drag wheel
      if (!this.joy.active && ((isTouch && this.isInMoveHalf(pt.x, pt.y)) || (!isTouch && e.button === 0 && hitJoyZone))) {
        e.preventDefault();
        this._startJoystick(e.pointerId, e.pointerType, pt.x, pt.y);
      }
    }, { passive: false });

    window.addEventListener('pointermove', (e) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (isTouch) this._lastTouchTs = performance.now();

      const g = this.clientToGame(e.clientX, e.clientY);
      const tracked = isTouch ? this.activeTouches.get(e.pointerId) : null;
      if (tracked) {
        tracked.prevX = tracked.x;
        tracked.prevY = tracked.y;
        tracked.movedDist += Math.hypot(g.x - tracked.x, g.y - tracked.y);
        tracked.x = g.x;
        tracked.y = g.y;
      }

      // Keep tracking the active joystick pointer smoothly (even while Level-Up modal is open so zero re-swipe is needed!)
      if (this.joy.active && e.pointerId === this.joy.pointerId) {
        if (this.callbacks.isPlaying() && isTouch) e.preventDefault();
        this._updateJoystickTo(g.x, g.y);
        return;
      }

      // Auto-adopt ANY sliding finger on the movement half once gameplay is active (eliminates post-levelup "must re-swipe" stutter!)
      if (isTouch && this.callbacks.isPlaying() && !this.joy.active && this.isInMoveHalf(g.x, g.y)) {
        if (tracked && tracked.startedOnButton) return;
        const anchor = tracked ? { x: tracked.prevX, y: tracked.prevY } : { x: g.x, y: g.y };
        this._startJoystick(e.pointerId, e.pointerType, g.x, g.y, anchor);
      }
    }, { passive: false });

    const onPointerEnd = (e) => {
      this.activeTouches.delete(e.pointerId);
      if (this._atkPointerId === e.pointerId) {
        this._atkPointerId = null;
        this.touchAttackHeld = false;
      }
      if (this.joy.active && e.pointerId === this.joy.pointerId) {
        this._releaseJoystick();
        // If another thumb is already sliding on the movement half, smoothly hand off without stopping!
        if (this.callbacks.isPlaying()) {
          this.onResumeGameplay();
        }
      }
    };
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);

    const bindBtn = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.pointerType === 'touch' || e.pointerType === 'pen') this._lastTouchTs = performance.now();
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
        if (e.pointerType === 'touch' || e.pointerType === 'pen') this._lastTouchTs = performance.now();
        this._atkPointerId = e.pointerId;
        this.touchAttackHeld = true;
        try { atkBtn.setPointerCapture(e.pointerId); } catch {}
      });
      const endAtk = (e) => {
        if (this._atkPointerId !== null && e && e.pointerId !== this._atkPointerId) return;
        this._atkPointerId = null;
        this.touchAttackHeld = false;
      };
      atkBtn.addEventListener('pointerup', endAtk);
      atkBtn.addEventListener('pointercancel', endAtk);
    }
  }

  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.joy.active && (Math.abs(this.joy.dx) > 0.06 || Math.abs(this.joy.dy) > 0.06)) {
      x = this.joy.dx;
      y = this.joy.dy;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, moving: len > 0.06 };
  }

  isManualAttackHeld() {
    return this.mouse.down || this.touchAttackHeld;
  }

  clear() {
    this.keys.clear();
    this.mouse.down = false;
    this.touchAttackHeld = false;
    this._atkPointerId = null;
    this.activeTouches.clear();
    this._releaseJoystick();
  }
}
