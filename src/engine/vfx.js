export class VFXSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.beams = [];
    this.lightning = [];
    this.zones = [];
    this.afterimages = [];
    this.damageNumbers = [];
    this.banners = [];
    this.whales = [];
    this.galaxies = [];
    this.bloodMoon = null;
    this.screenFlash = { alpha: 0, color: '#ffffff' };
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.hitstopCooldown = 0;
  }

  reset() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.beams.length = 0;
    this.lightning.length = 0;
    this.zones.length = 0;
    this.afterimages.length = 0;
    this.damageNumbers.length = 0;
    this.banners.length = 0;
    this.whales.length = 0;
    this.galaxies.length = 0;
    this.bloodMoon = null;
    this.screenFlash.alpha = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.hitstopCooldown = 0;
  }

  triggerFeedback(fb, { heavy = false, crit = false, shake = 5, hitstop = 0.032, vibrateMs = 18 } = {}) {
    if (!fb) return;
    const isHeavyOnly = !!fb.heavyOnly;
    if (fb.screenShake && (!isHeavyOnly || heavy || crit)) {
      const mult = (fb.shakeIntensity ?? 70) / 100;
      const mag = shake * mult * (heavy ? 1.45 : crit ? 1.2 : 0.85);
      if (mag > this.shakeMag) this.shakeMag = Math.min(26, mag);
      this.shakeTime = Math.max(this.shakeTime, heavy ? 0.24 : 0.14);
    }
    if (fb.hitstop && heavy && this.hitstopCooldown <= 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, Math.min(0.06, hitstop * 1.2));
      this.hitstopCooldown = 0.38;
    }
    if (fb.vibration > 0 && navigator.vibrate && (heavy || crit)) {
      const ms = Math.round(vibrateMs * (fb.vibration / 100));
      if (ms >= 6) {
        try { navigator.vibrate(ms); } catch {}
      }
    }
  }

  flashScreen(color = '#ffffff', alpha = 0.35) {
    this.screenFlash.color = color;
    this.screenFlash.alpha = Math.max(this.screenFlash.alpha, alpha);
  }

  spawnParticles(x, y, {
    count = 10,
    color = '#7dd3fc',
    secondaryColor = null,
    speedMin = 50,
    speedMax = 210,
    sizeMin = 2,
    sizeMax = 5.5,
    lifeMin = 0.22,
    lifeMax = 0.55,
    shape = 'circle',
    gravity = 0,
    drag = 0.94,
  } = {}) {
    const cap = 520;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        life,
        maxLife: life,
        color: secondaryColor && Math.random() < 0.4 ? secondaryColor : color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        gravity,
        drag,
      });
    }
  }

  spawnRing(x, y, {
    startR = 12,
    endR = 140,
    color = '#38bdf8',
    fill = null,
    lineWidth = 4,
    duration = 0.38,
    runes = false,
  } = {}) {
    this.rings.push({ x, y, startR, endR, color, fill, lineWidth, t: 0, duration, runes });
  }

  spawnBeam(x1, y1, x2, y2, { color = '#7dd3fc', coreColor = '#ffffff', width = 26, duration = 0.28 } = {}) {
    this.beams.push({ x1, y1, x2, y2, color, coreColor, width, t: 0, duration });
  }

  spawnLightning(x1, y1, x2, y2, { color = '#38bdf8', duration = 0.22, width = 2.8, jagged = 16 } = {}) {
    const segments = 6;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const f = i / segments;
      pts.push({
        x: x1 + (x2 - x1) * f + (Math.random() - 0.5) * jagged * 2,
        y: y1 + (y2 - y1) * f + (Math.random() - 0.5) * jagged * 2,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightning.push({ pts, color, width, t: 0, duration });
  }

  spawnAfterimage(x, y, sprite, color, flipX = false, size = 56, duration = 0.26) {
    this.afterimages.push({ x, y, sprite, color, flipX, size, t: 0, duration });
  }

  spawnDamageNumber(x, y, amount, { crit = false, heal = false, heavy = false, text = null, color = null, fb = null } = {}) {
    if (fb && !fb.damageNumbers && !text) return;
    const scalePct = (fb?.damageFontSize ?? 110) / 100;
    const label = text || (heal ? `+${Math.round(amount)}` : `${Math.round(amount).toLocaleString()}${crit ? '!' : ''}`);
    const baseSize = text ? 18 : crit ? (heavy ? 31 : 25) : 17;
    this.damageNumbers.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y - 14 + (Math.random() - 0.5) * 10,
      vy: crit ? -86 : -58,
      vx: (Math.random() - 0.5) * 32,
      label,
      color: color || (heal ? '#4ade80' : crit ? (heavy ? '#fde047' : '#fbbf24') : '#f8fafc'),
      stroke: heal ? '#052e16' : crit ? '#7c2d12' : '#0f172a',
      size: Math.round(baseSize * scalePct),
      crit,
      t: 0,
      duration: crit ? 0.85 : 0.62,
    });
  }

  spawnBanner(x, y, text, color = '#7dd3fc') {
    this.banners.push({ x, y, text, color, t: 0, duration: 1.1 });
  }

  spawnSpectralWhale(startX, startY, endX, endY, primary = '#38bdf8', accent = '#f472b6') {
    this.whales.push({
      startX,
      startY,
      endX,
      endY,
      primary,
      accent,
      t: 0,
      duration: 1.35,
    });
  }

  spawnGalaxy(x, y, radius, duration = 4.2) {
    this.galaxies.push({ x, y, radius, t: 0, duration });
  }

  activateBloodMoon(x, y, duration = 6.0) {
    this.bloodMoon = { x, y, t: 0, duration };
  }

  update(dt) {
    if (this.hitstopCooldown > 0) {
      this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeMag = 0;
    }
    if (this.screenFlash.alpha > 0) {
      this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - dt * 1.45);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      if (r.t >= r.duration) this.rings.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += dt;
      if (b.t >= b.duration) this.beams.splice(i, 1);
    }

    for (let i = this.lightning.length - 1; i >= 0; i--) {
      const l = this.lightning[i];
      l.t += dt;
      if (l.t >= l.duration) this.lightning.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.t += dt;
      if (a.t >= a.duration) this.afterimages.splice(i, 1);
    }

    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.t += dt;
      if (d.t >= d.duration) { this.damageNumbers.splice(i, 1); continue; }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy *= 0.92;
    }

    for (let i = this.banners.length - 1; i >= 0; i--) {
      const b = this.banners[i];
      b.t += dt;
      if (b.t >= b.duration) this.banners.splice(i, 1);
    }

    for (let i = this.whales.length - 1; i >= 0; i--) {
      const w = this.whales[i];
      w.t += dt;
      if (w.t >= w.duration) {
        this.whales.splice(i, 1);
      } else {
        const p = w.t / w.duration;
        const wx = w.startX + (w.endX - w.startX) * p;
        const wy = w.startY + (w.endY - w.startY) * p - Math.sin(p * Math.PI) * 115;
        if (Math.random() < 0.7) {
          this.spawnParticles(wx, wy, {
            count: 3,
            color: w.primary,
            secondaryColor: w.accent,
            speedMin: 40,
            speedMax: 160,
            sizeMin: 3,
            sizeMax: 7,
            lifeMin: 0.25,
            lifeMax: 0.6,
            shape: Math.random() < 0.35 ? 'petal' : 'circle',
          });
        }
      }
    }

    for (let i = this.galaxies.length - 1; i >= 0; i--) {
      const g = this.galaxies[i];
      g.t += dt;
      if (g.t >= g.duration) this.galaxies.splice(i, 1);
    }

    if (this.bloodMoon) {
      this.bloodMoon.t += dt;
      if (this.bloodMoon.t >= this.bloodMoon.duration) this.bloodMoon = null;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMag <= 0) return { x: 0, y: 0 };
    const decay = Math.min(1, this.shakeTime / 0.14);
    const m = this.shakeMag * decay;
    return { x: (Math.random() - 0.5) * m * 2, y: (Math.random() - 0.5) * m * 2 };
  }

  renderGroundEffects(ctx, time) {
    // Blood Moon ambient domain
    if (this.bloodMoon) {
      const bm = this.bloodMoon;
      const fade = Math.min(1, bm.t * 3) * Math.min(1, (bm.duration - bm.t) * 2.5);
      ctx.save();
      ctx.translate(bm.x, bm.y);
      ctx.globalAlpha = 0.24 * fade;
      const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, 440);
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.75)');
      grad.addColorStop(0.55, 'rgba(136, 19, 55, 0.45)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 440, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 0.5);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55 * fade;
      ctx.beginPath();
      ctx.arc(0, 0, 260, 0, Math.PI * 2);
      ctx.stroke();
      this.drawRunePolygon(ctx, 0, 0, 240, 6);
      this.drawRunePolygon(ctx, 0, 0, 170, 3);
      ctx.restore();
    }

    // Galaxy vortexes
    for (const g of this.galaxies) {
      const fade = Math.min(1, g.t * 3) * Math.min(1, (g.duration - g.t) * 2);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.52 * fade;
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, g.radius);
      grad.addColorStop(0, 'rgba(255,255,255,0.85)');
      grad.addColorStop(0.3, 'rgba(34,211,238,0.65)');
      grad.addColorStop(0.65, 'rgba(129,140,248,0.42)');
      grad.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
      ctx.fill();

      // Spiral arms
      ctx.rotate(time * 1.4);
      for (let arm = 0; arm < 4; arm++) {
        ctx.save();
        ctx.rotate((arm * Math.PI) / 2);
        ctx.strokeStyle = arm % 2 === 0 ? '#22d3ee' : '#a78bfa';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let s = 0; s < 26; s++) {
          const ang = s * 0.22;
          const rad = (s / 26) * g.radius * 0.92;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Persistent zones (whirlpools, tea sanctuary, slow fields, bombardment warnings)
    for (const z of this.zones) {
      ctx.save();
      ctx.translate(z.x, z.y);
      const alpha = Math.min(1, z.life * 2.5);
      if (z.kind === 'whirlpool') {
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, z.radius);
        grad.addColorStop(0, 'rgba(56,189,248,0.55)');
        grad.addColorStop(0.7, 'rgba(14,165,233,0.22)');
        grad.addColorStop(1, 'rgba(244,114,182,0.02)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(-time * 4.5);
        for (let a = 0; a < 3; a++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.strokeStyle = a === 0 ? '#f472b6' : '#38bdf8';
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.7 * alpha;
          ctx.beginPath();
          for (let s = 0; s < 18; s++) {
            const r = (s / 18) * z.radius;
            const ang = s * 0.34;
            if (s === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
            else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          }
          ctx.stroke();
        }
      } else if (z.kind === 'sanctuary') {
        const grad = ctx.createRadialGradient(0, 0, 15, 0, 0, z.radius);
        grad.addColorStop(0, 'rgba(251,191,36,0.25)');
        grad.addColorStop(0.75, 'rgba(52,211,153,0.18)');
        grad.addColorStop(1, 'rgba(251,191,36,0.02)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.85 * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(time * 0.7);
        this.drawRunePolygon(ctx, 0, 0, z.radius * 0.84, 8);
        ctx.strokeStyle = '#34d399';
        this.drawRunePolygon(ctx, 0, 0, z.radius * 0.55, 4);
      } else if (z.kind === 'slow_enemy') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.82)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('减速', 0, 0);
      } else if (z.kind === 'bomb_warn') {
        const progress = 1 - z.life / z.maxLife;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * Math.max(0.05, progress), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  renderAfterimages(ctx) {
    for (const a of this.afterimages) {
      const p = 1 - a.t / a.duration;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.globalAlpha = p * 0.55;
      if (a.flipX) ctx.scale(-1, 1);
      if (a.sprite) {
        ctx.drawImage(a.sprite, -a.size / 2, -a.size / 2, a.size, a.size);
      } else {
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(0, 0, a.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  renderForegroundEffects(ctx) {
    // Expanding shockwave / rune rings
    for (const r of this.rings) {
      const p = r.t / r.duration;
      const ease = 1 - Math.pow(1 - p, 3);
      const rad = r.startR + (r.endR - r.startR) * ease;
      const alpha = 1 - p;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.9;
      if (r.fill) {
        ctx.fillStyle = r.fill;
        ctx.globalAlpha = alpha * 0.25;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.9;
      }
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - p * 0.55));
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      if (r.runes) {
        ctx.rotate(p * 1.4);
        this.drawRunePolygon(ctx, 0, 0, rad * 0.82, 6);
        ctx.rotate(-p * 2.2);
        this.drawRunePolygon(ctx, 0, 0, rad * 0.62, 6);
      }
      ctx.restore();
    }

    // Spectral Whales (DeepSeek R)
    for (const w of this.whales) {
      const p = w.t / w.duration;
      const x = w.startX + (w.endX - w.startX) * p;
      const y = w.startY + (w.endY - w.startY) * p - Math.sin(p * Math.PI) * 115;
      const dx = w.endX - w.startX;
      const dy = (w.endY - w.startY) - Math.cos(p * Math.PI) * 115 * Math.PI;
      const angle = Math.atan2(dy, dx);
      const alpha = Math.sin(p * Math.PI);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.95, alpha * 1.25);

      // Luminous body aura
      const grad = ctx.createLinearGradient(-130, 0, 110, 0);
      grad.addColorStop(0, 'rgba(244,114,182,0.15)');
      grad.addColorStop(0.45, 'rgba(56,189,248,0.85)');
      grad.addColorStop(1, 'rgba(224,242,254,0.95)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(115, 0);
      ctx.bezierCurveTo(75, -52, -25, -55, -105, -12);
      ctx.lineTo(-148, -42);
      ctx.quadraticCurveTo(-125, 0, -148, 42);
      ctx.lineTo(-105, 12);
      ctx.bezierCurveTo(-25, 55, 75, 52, 115, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Side fin & glowing eye
      ctx.fillStyle = 'rgba(244,114,182,0.65)';
      ctx.beginPath();
      ctx.moveTo(20, 26);
      ctx.quadraticCurveTo(-15, 72, -42, 46);
      ctx.quadraticCurveTo(-10, 32, 20, 26);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(68, -12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Beams
    for (const b of this.beams) {
      const p = b.t / b.duration;
      const alpha = 1 - p;
      const w = b.width * (1 - p * 0.45);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = w * 2.1;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.coreColor;
      ctx.lineWidth = w * 0.42;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Lightning bolts
    for (const l of this.lightning) {
      const alpha = 1 - l.t / l.duration;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * 2.2;
      ctx.beginPath();
      l.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = l.width * 0.85;
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + alpha * 0.55), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'petal' || p.shape === 'page') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.8, -p.size, p.size * 1.6, p.size * 2);
        }
        ctx.restore();
      } else if (p.shape === 'star') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 1.5, -p.size * 0.3, p.size * 3, p.size * 0.6);
        ctx.fillRect(-p.size * 0.3, -p.size * 1.5, p.size * 0.6, p.size * 3);
        ctx.restore();
      }
    }
    ctx.restore();

    // Damage numbers
    for (const d of this.damageNumbers) {
      const p = d.t / d.duration;
      const pop = p < 0.14 ? 0.65 + (p / 0.14) * 0.55 : p < 0.28 ? 1.2 - ((p - 0.14) / 0.14) * 0.2 : 1.0;
      const alpha = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${d.size}px "Segoe UI", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = d.crit ? 4.5 : 3.2;
      ctx.strokeStyle = d.stroke;
      ctx.strokeText(d.label, 0, 0);
      ctx.fillStyle = d.color;
      ctx.fillText(d.label, 0, 0);
      ctx.restore();
    }

    // Combat callout banners
    for (const b of this.banners) {
      const p = b.t / b.duration;
      const alpha = p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1;
      ctx.save();
      ctx.translate(b.x, b.y - p * 42);
      ctx.globalAlpha = alpha;
      ctx.font = '800 17px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 4;
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
    }

    // Screen flash is rendered in screen space via renderScreenOverlay(ctx)
  }

  renderScreenOverlay(ctx) {
    if (this.screenFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenFlash.alpha;
      ctx.fillStyle = this.screenFlash.color;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
  }

  drawRunePolygon(ctx, cx, cy, r, sides) {
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}
