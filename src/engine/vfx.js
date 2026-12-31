export class VFXSystem {
  constructor() {
    this.particles = [];
    this.hitSparks = [];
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
    this.cutIn = null;
    this.bossIntro = null;
    this.screenFlash = { alpha: 0, color: '#ffffff' };
    this.shakeTime = 0;
    this.shakeDuration = 0.14;
    this.shakeMag = 0;
    this.shakeAngle = 0;
    this.shakePhase = 0;
    this.shakeCooldown = 0;
    this.hitstopTimer = 0;
    this.hitstopCooldown = 0;
  }

  reset() {
    this.particles.length = 0;
    this.hitSparks.length = 0;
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
    this.cutIn = null;
    this.bossIntro = null;
    this.screenFlash.alpha = 0;
    this.shakeTime = 0;
    this.shakeDuration = 0.14;
    this.shakeMag = 0;
    this.shakeCooldown = 0;
    this.hitstopTimer = 0;
    this.hitstopCooldown = 0;
  }

  triggerFeedback(fb, { heavy = false, crit = false, shake = 5, hitstop = 0.032, vibrateMs = 18, priority = 'normal' } = {}) {
    if (!fb) return;
    const isHeavyOnly = !!fb.heavyOnly;
    const smartLimit = fb.smartShakeLimit !== false;
    const isEvent = priority === 'event';

    if (fb.screenShake && shake > 0 && (!isHeavyOnly || heavy || isEvent)) {
      let allowShake = true;
      if (smartLimit) {
        if (!isEvent && !heavy) {
          // Routine rapid crits rely on crisp hit-slash sparks + flash + pop numbers instead of shaking the camera!
          allowShake = false;
        } else if (!isEvent && this.shakeCooldown > 0) {
          allowShake = false;
        }
      }
      if (allowShake) {
        const mult = (fb.shakeIntensity ?? 55) / 100;
        const rawMag = shake * mult * (isEvent ? 1.05 : heavy ? 0.92 : 0.65);
        const cap = smartLimit ? (isEvent ? 10.5 : 5.8) : 18;
        const mag = Math.min(cap, rawMag);
        if (mag > 0.35 && (isEvent || mag >= this.shakeMag * 0.85)) {
          this.shakeMag = mag;
          this.shakeDuration = isEvent ? 0.18 : 0.11;
          this.shakeTime = this.shakeDuration;
          this.shakeAngle = Math.random() * Math.PI * 2;
          this.shakePhase = 0;
          if (!isEvent && smartLimit) {
            this.shakeCooldown = 0.30;
          }
        }
      }
    }
    if (fb.hitstop && heavy && this.hitstopCooldown <= 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, Math.min(0.052, hitstop * 1.1));
      this.hitstopCooldown = 0.42;
    }
    if (fb.vibration > 0 && navigator.vibrate && (isEvent || heavy)) {
      const ms = Math.round(vibrateMs * (fb.vibration / 100));
      if (ms >= 6) {
        try { navigator.vibrate(ms); } catch {}
      }
    }
  }

  spawnHitSpark(x, y, { color = '#fde047', secondary = '#ffffff', crit = false, heavy = false, angle = null } = {}) {
    if (this.hitSparks.length >= 44) this.hitSparks.shift();
    this.hitSparks.push({
      x,
      y,
      color,
      secondary,
      angle: angle !== null ? angle : Math.random() * Math.PI,
      size: heavy ? 30 : crit ? 22 : 14,
      crit,
      heavy,
      t: 0,
      duration: heavy ? 0.19 : crit ? 0.15 : 0.11,
    });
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
    if (this.damageNumbers.length >= 68) this.damageNumbers.shift();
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

  triggerCutIn(char, title, portraitImg) {
    this.cutIn = {
      char,
      title,
      portraitImg,
      t: 0,
      duration: 1.18,
    };
  }

  triggerBossIntro(boss, stage) {
    this.bossIntro = {
      name: boss.name,
      title: boss.title || stage?.name || '高危算力首领',
      stageName: stage?.name || '',
      color: boss.color || '#f43f5e',
      accent: boss.accent || '#fde047',
      t: 0,
      duration: 1.85,
    };
  }

  update(dt) {
    if (this.hitstopCooldown > 0) {
      this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt);
    }
    if (this.shakeCooldown > 0) {
      this.shakeCooldown = Math.max(0, this.shakeCooldown - dt);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.shakePhase += dt * 52;
      if (this.shakeTime === 0) this.shakeMag = 0;
    }
    for (let i = this.hitSparks.length - 1; i >= 0; i--) {
      const s = this.hitSparks[i];
      s.t += dt;
      if (s.t >= s.duration) this.hitSparks.splice(i, 1);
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
    if (this.cutIn) {
      this.cutIn.t += dt;
      if (this.cutIn.t >= this.cutIn.duration) this.cutIn = null;
    }
    if (this.bossIntro) {
      this.bossIntro.t += dt;
      if (this.bossIntro.t >= this.bossIntro.duration) this.bossIntro = null;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMag <= 0) return { x: 0, y: 0 };
    // Smooth quadratic-damped directional recoil thump (clean punch, zero harsh jitter!)
    const ratio = Math.min(1, this.shakeTime / Math.max(0.06, this.shakeDuration));
    const decay = ratio * ratio;
    const wave = Math.cos(this.shakePhase);
    const perp = Math.sin(this.shakePhase * 1.45) * 0.42;
    const m = this.shakeMag * decay;
    const ca = Math.cos(this.shakeAngle);
    const sa = Math.sin(this.shakeAngle);
    return {
      x: (ca * wave - sa * perp) * m,
      y: (sa * wave + ca * perp) * m,
    };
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
      } else if (z.kind === 'singularity') {
        // GPT E Singularity Core (shoot with Q beam to refract 6 lasers!)
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, z.radius);
        g.addColorStop(0, 'rgba(255,255,255,0.92)');
        g.addColorStop(0.45, 'rgba(167,139,250,0.68)');
        g.addColorStop(1, 'rgba(125,211,252,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(time * 2.8);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        this.drawRunePolygon(ctx, 0, 0, z.radius * 0.72, 6);
        ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.fillText('Q 折射', 0, z.radius + 14);
      } else if (z.kind === 'holo_anchor') {
        // Gemini Q Holo-Cat Anchor (links with E Starnet!)
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.rotate(-time * 3.2);
        ctx.strokeStyle = '#38bdf8';
        this.drawRunePolygon(ctx, 0, 0, z.radius * 0.68, 4);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#c4b5fd';
        ctx.fillText('E 光链', 0, z.radius + 13);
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
      } else if (z.kind === 'boss_summon_portal') {
        const prog = 1 - z.life / z.maxLife;
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, z.radius);
        grad.addColorStop(0, 'rgba(255,255,255,0.85)');
        grad.addColorStop(0.5, z.color + '88');
        grad.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();
        const bw = (1 - prog * 0.55) * 28;
        ctx.fillStyle = z.accent + '55';
        ctx.fillRect(-bw / 2, -260, bw, 260);
        ctx.strokeStyle = z.accent;
        ctx.lineWidth = 2.5;
        ctx.rotate(time * 3.8);
        this.drawRunePolygon(ctx, 0, 0, z.radius * (0.65 + prog * 0.35), 6);
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, z.radius * Math.max(0.1, prog), 0, Math.PI * 2); ctx.stroke();
      } else if (z.kind === 'boss_singularity') {
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, z.radius);
        grad.addColorStop(0, 'rgba(15, 23, 42, 0.95)');
        grad.addColorStop(0.28, 'rgba(168, 85, 247, 0.72)');
        grad.addColorStop(0.68, 'rgba(56, 189, 248, 0.25)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(-time * 3.4);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 3;
        this.drawRunePolygon(ctx, 0, 0, z.radius * 0.78, 6);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, z.radius * (0.4 + 0.5 * ((time * 1.4) % 1)), 0, Math.PI * 2); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#020617';
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (z.kind === 'boss_cyclone') {
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, z.radius);
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
        grad.addColorStop(0.55, 'rgba(14, 165, 233, 0.45)');
        grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(time * 7.5);
        for (let arm = 0; arm < 3; arm++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.strokeStyle = arm === 0 ? '#f472b6' : '#38bdf8';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          for (let s = 0; s < 14; s++) {
            const rad = (s / 14) * z.radius;
            const a = s * 0.42;
            if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.stroke();
        }
      } else if (z.kind === 'boss_laser_wall') {
        ctx.rotate(z.ang);
        const half = z.length / 2;
        const gStart = z.gapPos - z.gapWidth / 2;
        const gEnd = z.gapPos + z.gapWidth / 2;
        const elapsed = z.maxLife - z.life;
        const segs = [[-half, gStart], [gEnd, half]];
        if (elapsed < z.warnDur) {
          const pulse = 0.25 + 0.2 * Math.sin(time * 24);
          ctx.fillStyle = `rgba(232, 121, 249, ${pulse})`;
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          for (const [s0, s1] of segs) {
            if (s1 <= s0) continue;
            ctx.fillRect(s0, -14, s1 - s0, 28);
            ctx.strokeRect(s0, -14, s1 - s0, 28);
          }
          ctx.setLineDash([]);
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(gStart, 0); ctx.lineTo(gEnd, 0); ctx.stroke();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          for (const [s0, s1] of segs) {
            if (s1 <= s0) continue;
            ctx.fillStyle = 'rgba(232, 121, 249, 0.72)';
            ctx.fillRect(s0, -24, s1 - s0, 48);
            ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
            ctx.fillRect(s0, -12, s1 - s0, 24);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(s0, -5, s1 - s0, 10);
          }
        }
      } else if (z.kind === 'boss_magma') {
        const prog = 1 - z.life / z.maxLife;
        ctx.fillStyle = `rgba(249, 115, 22, ${0.18 + prog * 0.35})`;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(250, 204, 21, ${0.25 + prog * 0.45})`;
        ctx.beginPath(); ctx.arc(0, 0, z.radius * Math.max(0.08, prog), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.rotate(time * 2.5);
        this.drawRunePolygon(ctx, 0, 0, z.radius * 0.65, 4);
      } else if (z.kind === 'boss_vine_ring') {
        const elapsed = z.maxLife - z.life;
        const active = elapsed >= z.warnDur;
        const r = z.radius;
        const g1 = z.gapAngle;
        const g2 = z.gapAngle + Math.PI;
        const span = z.gapSpan;
        ctx.lineCap = 'round';
        for (const [a0, a1] of [[g1 + span / 2, g2 - span / 2], [g2 + span / 2, g1 + Math.PI * 2 - span / 2]]) {
          ctx.strokeStyle = active ? 'rgba(16, 185, 129, 0.92)' : 'rgba(52, 211, 153, 0.45)';
          ctx.lineWidth = active ? 16 : 8;
          ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
          if (active) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 3.5;
            ctx.setLineDash([10, 8]);
            ctx.beginPath(); ctx.arc(0, 0, r, a0, a1); ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(0, 0, r, g1 - span / 2, g1 + span / 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r, g2 - span / 2, g2 + span / 2); ctx.stroke();
        ctx.setLineDash([]);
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

  renderForegroundEffects(ctx, camX = null, camY = null, viewW = 1280, viewH = 720) {
    const cull = camX !== null && camY !== null;
    const minX = cull ? camX - 60 : -1e9;
    const maxX = cull ? camX + viewW + 60 : 1e9;
    const minY = cull ? camY - 60 : -1e9;
    const maxY = cull ? camY + viewH + 60 : 1e9;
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

    // Particles (viewport-culled for rock-solid 60 FPS!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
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

    // Directional Impact Cross-Slash Sparks (punchy anime hit-feel without shaking the camera!)
    if (this.hitSparks.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of this.hitSparks) {
        if (s.x < minX || s.x > maxX || s.y < minY || s.y > maxY) continue;
        const p = s.t / s.duration;
        const alpha = 1 - p;
        const len = s.size * (0.75 + p * 0.85);
        const thick = (s.heavy ? 5.2 : s.crit ? 3.8 : 2.6) * (1 - p * 0.6);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = alpha * 0.95;

        // Primary diagonal anime impact slash
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(-len, 0); ctx.lineTo(0, -thick); ctx.lineTo(len, 0); ctx.lineTo(0, thick);
        ctx.closePath();
        ctx.fill();

        // Secondary cross flare on crits / heavy impacts
        if (s.crit || s.heavy) {
          ctx.fillStyle = s.secondary;
          ctx.beginPath();
          ctx.moveTo(0, -len * 0.65); ctx.lineTo(thick * 0.72, 0); ctx.lineTo(0, len * 0.65); ctx.lineTo(-thick * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        }
        // Crisp impact flash core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, thick * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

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

  renderScreenOverlay(ctx, { lowHpRatio = 1, bossDread = 0, slowMo = false } = {}) {
    // Low-HP Heartbeat Vignette / Boss Dread Edge Pressure / Perfect-Dodge Bullet-Time Tint!
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    if (slowMo) {
      ctx.save();
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, W * 0.68);
      g.addColorStop(0, 'rgba(56, 189, 248, 0)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0.30)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (bossDread > 0.02) {
      ctx.save();
      const pulse = 0.72 + 0.28 * Math.sin(performance.now() * 0.005);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.68);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, `rgba(136, 19, 55, ${(0.34 * bossDread * pulse).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (lowHpRatio < 0.32) {
      ctx.save();
      const danger = (0.32 - lowHpRatio) / 0.32;
      const beat = 0.55 + 0.45 * Math.sin(performance.now() * 0.011);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.30, W / 2, H / 2, W * 0.66);
      g.addColorStop(0, 'rgba(225, 29, 72, 0)');
      g.addColorStop(1, `rgba(225, 29, 72, ${(0.42 * danger * beat).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    if (this.screenFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenFlash.alpha;
      ctx.fillStyle = this.screenFlash.color;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }

    // Anime Ultimate Portrait Cut-In Banner!
    if (this.cutIn) {
      const c = this.cutIn;
      const p = c.t / c.duration;
      const slideIn = p < 0.16 ? p / 0.16 : 1;
      const slideOut = p > 0.78 ? (p - 0.78) / 0.22 : 0;
      const easeIn = 1 - Math.pow(1 - slideIn, 3);
      const alpha = (1 - slideOut) * Math.min(1, slideIn * 1.4);
      const W = ctx.canvas.width;
      const bandY = 266;
      const bandH = 112;
      const offsetX = (1 - easeIn) * -360 + slideOut * 300;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(offsetX, 0);

      // Diagonal energy slash band across unobstructed center viewport
      const grad = ctx.createLinearGradient(140, bandY, W * 0.88, bandY);
      grad.addColorStop(0, 'rgba(6, 10, 26, 0)');
      grad.addColorStop(0.08, 'rgba(6, 10, 26, 0.94)');
      grad.addColorStop(0.5, c.char.primaryColor + 'cc');
      grad.addColorStop(0.86, c.char.secondaryColor + '55');
      grad.addColorStop(1, 'rgba(6, 10, 26, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(150, bandY);
      ctx.lineTo(W * 0.88, bandY - 14);
      ctx.lineTo(W * 0.83, bandY + bandH - 14);
      ctx.lineTo(132, bandY + bandH);
      ctx.closePath();
      ctx.fill();

      // Crisp neon border rails
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(150, bandY); ctx.lineTo(W * 0.88, bandY - 14);
      ctx.moveTo(132, bandY + bandH); ctx.lineTo(W * 0.83, bandY + bandH - 14);
      ctx.stroke();

      // Speed lines
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const ly = bandY + 14 + i * 17;
        const lx = ((c.t * 900 + i * 130) % 540) + 260;
        ctx.beginPath();
        ctx.moveTo(lx, ly); ctx.lineTo(lx + 110, ly - 2);
        ctx.stroke();
      }

      // Character portrait framed in glowing parallelogram (clear of HUD & minimap!)
      if (c.portraitImg) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(188, bandY - 14);
        ctx.lineTo(322, bandY - 16);
        ctx.lineTo(304, bandY + bandH + 10);
        ctx.lineTo(170, bandY + bandH + 12);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(c.portraitImg, 164, bandY - 22, 166, 166);
        ctx.restore();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(188, bandY - 14);
        ctx.lineTo(322, bandY - 16);
        ctx.lineTo(304, bandY + bandH + 10);
        ctx.lineTo(170, bandY + bandH + 12);
        ctx.closePath();
        ctx.stroke();
      }

      // Ultimate label text
      ctx.font = '900 13px "Segoe UI", sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`ULTIMATE OVERDRIVE // ${c.char.enName}`, 342, bandY + 34);

      ctx.font = '900 32px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 6;
      ctx.strokeText(c.title, 342, bandY + 76);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.title, 342, bandY + 76);

      ctx.restore();
    }

    // Dramatic Anime "WARNING // BOSS 降临" Arrival Banner!
    if (this.bossIntro) {
      const bi = this.bossIntro;
      const p = bi.t / bi.duration;
      const slideIn = p < 0.16 ? p / 0.16 : 1;
      const slideOut = p > 0.80 ? (p - 0.80) / 0.20 : 0;
      const alpha = (1 - slideOut) * Math.min(1, slideIn * 1.4);
      const W = ctx.canvas.width;
      const cy = 228;
      const bh = 96;

      ctx.save();
      ctx.globalAlpha = alpha;

      const bg = ctx.createLinearGradient(0, cy, W, cy);
      bg.addColorStop(0, 'rgba(15, 4, 12, 0.18)');
      bg.addColorStop(0.18, 'rgba(24, 6, 18, 0.94)');
      bg.addColorStop(0.5, 'rgba(88, 12, 36, 0.94)');
      bg.addColorStop(0.82, 'rgba(24, 6, 18, 0.94)');
      bg.addColorStop(1, 'rgba(15, 4, 12, 0.18)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, cy, W, bh);

      const stripeShift = (bi.t * 220) % 44;
      ctx.fillStyle = '#f43f5e';
      for (let x = -44 + stripeShift; x < W + 44; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, cy); ctx.lineTo(x + 22, cy); ctx.lineTo(x + 14, cy + 7); ctx.lineTo(x - 8, cy + 7);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x, cy + bh - 7); ctx.lineTo(x + 22, cy + bh - 7); ctx.lineTo(x + 14, cy + bh); ctx.lineTo(x - 8, cy + bh);
        ctx.closePath(); ctx.fill();
      }

      const pulse = 0.72 + 0.28 * Math.sin(bi.t * 18);
      ctx.textAlign = 'center';
      ctx.font = '900 13px "Segoe UI", sans-serif';
      ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.fillText(`⚠ WARNING // HIGH-THREAT ANOMALY DETECTED · ${bi.stageName} ⚠`, W / 2, cy + 29);

      ctx.font = '900 32px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 6;
      ctx.strokeText(bi.name, W / 2, cy + 65);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(bi.name, W / 2, cy + 65);

      ctx.font = '800 13px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = bi.accent;
      ctx.fillText(`— ${bi.title} · 击破护盾触发 1.8× 过载虚弱 —`, W / 2, cy + 84);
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
