/**
 * Open-World Map System (3200x3200) for AI Girls: Compute Crisis.
 * - Builds seamless mirrored floor tiles from each stage's artwork (zero visible seams).
 * - Places stage-themed collidable cover pillars & decorative ground ruins.
 * - Manages interactive Supply Chests (shoot to break for rewards / bonus upgrade card)
 *   and Healing/Overcharge Shrines (stand inside ring to charge & trigger buff).
 * - Renders tactical Minimap Radar & off-screen directional edge indicators.
 */

export class WorldMap {
  constructor(width = 3200, height = 3200) {
    this.width = width;
    this.height = height;
    this.borderPad = 92;
    this.bounds = {
      left: this.borderPad,
      right: width - this.borderPad,
      top: this.borderPad,
      bottom: height - this.borderPad,
    };
    this.stage = null;
    this.floorPattern = null;
    this.floorTileCanvas = null;
    this.pillars = [];
    this.decals = [];
    this.chests = [];
    this.shrines = [];
    this.chestRespawnTimer = 18;
  }

  init(stage, stageImg) {
    this.stage = stage;
    this.pillars = [];
    this.decals = [];
    this.chests = [];
    this.shrines = [];
    this.chestRespawnTimer = 18;
    this.buildSeamlessFloor(stageImg, stage);
    this.generateLayout(stage);
  }

  buildSeamlessFloor(img, stage) {
    // Extract central uncluttered floor tile from 1280x720 stage map and mirror 2x2 for zero seams
    const tileW = 420;
    const tileH = 300;
    const canvas = document.createElement('canvas');
    canvas.width = tileW * 2;
    canvas.height = tileH * 2;
    const c = canvas.getContext('2d');

    if (img && img.width > 100 && img.height > 100) {
      const sx = Math.floor(img.width * 0.2);
      const sy = Math.floor(img.height * 0.22);
      const sw = Math.floor(img.width * 0.6);
      const sh = Math.floor(img.height * 0.56);

      // Top-Left normal
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      // Top-Right flip X
      c.save();
      c.translate(tileW * 2, 0);
      c.scale(-1, 1);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.restore();
      // Bottom-Left flip Y
      c.save();
      c.translate(0, tileH * 2);
      c.scale(1, -1);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.restore();
      // Bottom-Right flip X+Y
      c.save();
      c.translate(tileW * 2, tileH * 2);
      c.scale(-1, -1);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.restore();

      // Subtle atmospheric darken so bright VFX & bullets stay crystal clear
      c.fillStyle = 'rgba(4, 8, 20, 0.24)';
      c.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      c.fillStyle = stage.ambientBg || '#080c1c';
      c.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Subtle glowing biome floor seam grid
    c.strokeStyle = stage.themeColor;
    c.globalAlpha = 0.08;
    c.lineWidth = 1;
    const step = 105;
    for (let x = 0; x <= canvas.width; x += step) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, canvas.height); c.stroke();
    }
    for (let y = 0; y <= canvas.height; y += step) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(canvas.width, y); c.stroke();
    }
    c.globalAlpha = 1;

    this.floorTileCanvas = canvas;
    this.floorPattern = null;
  }

  generateLayout(stage) {
    const cx = this.width / 2;
    const cy = this.height / 2;

    // Seeded pseudo-random per stage so every biome feels hand-crafted and well-spaced
    let seed = 0;
    for (let i = 0; i < stage.id.length; i++) seed = (seed * 31 + stage.id.charCodeAt(i)) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Decorative giant runic landmarks etched into floor (non-collidable)
    this.decals.push({ x: cx, y: cy, radius: 220, kind: 'spawn_ring' });
    const ringCoords = [
      [cx - 880, cy - 820], [cx + 880, cy - 820],
      [cx - 880, cy + 820], [cx + 880, cy + 820],
      [cx, cy - 1020], [cx, cy + 1020],
      [cx - 1060, cy], [cx + 1060, cy],
    ];
    for (const [rx, ry] of ringCoords) {
      this.decals.push({ x: rx, y: ry, radius: 145, kind: 'landmark_circle' });
    }

    // Place 28 well-spaced cover pillars (clear center spawn circle r > 320, minimum 260px apart)
    const minDist = 265;
    let attempts = 0;
    while (this.pillars.length < 28 && attempts < 500) {
      attempts++;
      const x = this.bounds.left + 160 + rand() * (this.width - this.borderPad * 2 - 320);
      const y = this.bounds.top + 160 + rand() * (this.height - this.borderPad * 2 - 320);
      if (Math.hypot(x - cx, y - cy) < 330) continue;
      if (this.pillars.some((p) => Math.hypot(p.x - x, p.y - y) < minDist)) continue;
      const radius = 32 + Math.floor(rand() * 14);
      const variant = Math.floor(rand() * 3);
      this.pillars.push({ x, y, radius, variant, pulsePhase: rand() * Math.PI * 2 });
    }

    // Place 4 Healing & Overcharge Shrines in the 4 outer quadrants
    const shrineSpots = [
      { x: cx - 760, y: cy - 720, name: '算力回复祭坛' },
      { x: cx + 760, y: cy - 720, name: '超频增幅祭坛' },
      { x: cx - 760, y: cy + 720, name: '超频增幅祭坛' },
      { x: cx + 760, y: cy + 720, name: '算力回复祭坛' },
    ];
    for (let i = 0; i < shrineSpots.length; i++) {
      const sp = shrineSpots[i];
      // Nudge away from any pillar
      let sx = sp.x;
      let sy = sp.y;
      for (const pl of this.pillars) {
        if (Math.hypot(pl.x - sx, pl.y - sy) < pl.radius + 95) {
          sx += 110;
        }
      }
      this.shrines.push({
        id: `shrine_${i}`,
        x: sx,
        y: sy,
        radius: 66,
        kind: i % 2 === 0 ? 'heal' : 'overcharge',
        name: sp.name,
        progress: 0,
        cooldown: 0,
      });
    }

    // Spawn 7 initial Supply Chests across the open map
    for (let i = 0; i < 7; i++) {
      this.spawnChest(cx, cy, true);
    }
  }

  spawnChest(refX = this.width / 2, refY = this.height / 2, initial = false) {
    if (this.chests.length >= 9) return;
    for (let tries = 0; tries < 40; tries++) {
      const x = this.bounds.left + 150 + Math.random() * (this.width - this.borderPad * 2 - 300);
      const y = this.bounds.top + 150 + Math.random() * (this.height - this.borderPad * 2 - 300);
      const distRef = Math.hypot(x - refX, y - refY);
      if (initial && (distRef < 260 || distRef > 1380)) continue;
      if (!initial && distRef < 460) continue;
      if (this.pillars.some((p) => Math.hypot(p.x - x, p.y - y) < p.radius + 70)) continue;
      if (this.chests.some((c) => Math.hypot(c.x - x, c.y - y) < 280)) continue;

      const isGolden = Math.random() < 0.35;
      this.chests.push({
        id: `chest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        x,
        y,
        radius: 22,
        hp: isGolden ? 140 : 80,
        maxHp: isGolden ? 140 : 80,
        golden: isGolden,
        hitFlash: 0,
      });
      return;
    }
  }

  resolveCircleCollision(entity, pushScale = 1.0) {
    for (const pl of this.pillars) {
      const dx = entity.x - pl.x;
      const dy = entity.y - pl.y;
      const dist = Math.hypot(dx, dy);
      const minD = entity.radius + pl.radius;
      if (dist < minD) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const overlap = (minD - dist) * pushScale;
        entity.x += nx * overlap;
        entity.y += ny * overlap;
      }
    }
    const pad = entity.radius + 6;
    entity.x = Math.max(this.bounds.left + pad, Math.min(this.bounds.right - pad, entity.x));
    entity.y = Math.max(this.bounds.top + pad, Math.min(this.bounds.bottom - pad, entity.y));
  }

  hitsPillar(x, y, radius = 4) {
    for (const pl of this.pillars) {
      if (Math.hypot(x - pl.x, y - pl.y) <= pl.radius + radius) return pl;
    }
    return null;
  }

  update(game, dt) {
    const p = game.player;

    // Periodic supply chest spawns
    this.chestRespawnTimer -= dt;
    if (this.chestRespawnTimer <= 0) {
      this.chestRespawnTimer = 22;
      this.spawnChest(p.x, p.y, false);
    }

    for (const ch of this.chests) {
      if (ch.hitFlash > 0) ch.hitFlash = Math.max(0, ch.hitFlash - dt);
    }

    // Update shrines
    for (const sh of this.shrines) {
      if (sh.cooldown > 0) {
        sh.cooldown = Math.max(0, sh.cooldown - dt);
        sh.progress = 0;
        continue;
      }
      const inRing = Math.hypot(p.x - sh.x, p.y - sh.y) <= sh.radius + p.radius * 0.5;
      if (inRing) {
        sh.progress = Math.min(1, sh.progress + dt / 1.5);
        if (sh.progress >= 1) {
          sh.progress = 0;
          sh.cooldown = 42;
          game.audio.playLevelUp();
          if (sh.kind === 'heal') {
            const healAmt = Math.round(p.maxHp * 0.45);
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            p.shield = Math.max(p.shield, p.maxShield + 35);
            game.vfx.spawnDamageNumber(p.x, p.y - 30, healAmt, { heal: true, fb: game.feedback });
            game.vfx.spawnRing(sh.x, sh.y, { startR: 20, endR: 220, color: '#34d399', fill: '#10b981', duration: 0.65, runes: true });
            game.vfx.spawnBanner(sh.x, sh.y - 45, '💚 算力祭坛激活 · 生命与护盾恢复!', '#4ade80');
          } else {
            p.shrineBuffTimer = 14;
            game.vfx.spawnRing(sh.x, sh.y, { startR: 20, endR: 240, color: '#fbbf24', fill: '#f59e0b', duration: 0.65, runes: true });
            game.vfx.spawnBanner(sh.x, sh.y - 45, '⚡ 超频祭坛激活 · 攻速移速爆发 14s!', '#fde047');
          }
          game.vfx.spawnParticles(sh.x, sh.y, {
            count: 34,
            color: sh.kind === 'heal' ? '#34d399' : '#fbbf24',
            secondaryColor: '#ffffff',
            speedMax: 280,
            shape: 'star',
          });
        }
      } else if (sh.progress > 0) {
        sh.progress = Math.max(0, sh.progress - dt * 0.6);
      }
    }
  }

  damageChest(game, chest, amount) {
    if (chest.hp <= 0) return;
    chest.hp -= amount;
    chest.hitFlash = 0.1;
    game.audio.playHit(false, false);
    game.vfx.spawnParticles(chest.x, chest.y, {
      count: 6,
      color: chest.golden ? '#fde047' : '#38bdf8',
      speedMax: 160,
    });
    if (chest.hp <= 0) {
      const idx = this.chests.indexOf(chest);
      if (idx !== -1) this.chests.splice(idx, 1);
      game.audio.playLevelUp();
      game.vfx.spawnRing(chest.x, chest.y, {
        startR: 14,
        endR: 130,
        color: chest.golden ? '#fde047' : '#38bdf8',
        duration: 0.45,
        runes: chest.golden,
      });
      game.vfx.spawnParticles(chest.x, chest.y, {
        count: 28,
        color: chest.golden ? '#fde047' : '#38bdf8',
        secondaryColor: '#c084fc',
        speedMax: 260,
        shape: 'star',
      });

      // Drop generous rewards
      for (let i = 0; i < (chest.golden ? 7 : 4); i++) {
        game.pickups.push({
          kind: 'gold',
          x: chest.x + (Math.random() - 0.5) * 65,
          y: chest.y + (Math.random() - 0.5) * 65,
          value: chest.golden ? 8 : 5,
          life: 32,
        });
      }
      for (let i = 0; i < (chest.golden ? 6 : 4); i++) {
        game.pickups.push({
          kind: 'exp',
          x: chest.x + (Math.random() - 0.5) * 70,
          y: chest.y + (Math.random() - 0.5) * 70,
          value: 26,
          life: 32,
        });
      }
      game.pickups.push({ kind: 'heal', x: chest.x, y: chest.y, value: 35, life: 32 });

      if (chest.golden) {
        game.vfx.spawnBanner(chest.x, chest.y - 36, '🎁 黄金算力箱 · 额外强化三选一!', '#fde047');
        game.triggerBonusUpgradeModal('黄金算力补给箱开启！选择一项额外强化');
      } else {
        game.vfx.spawnBanner(chest.x, chest.y - 34, '📦 补给箱开启 · 经验与金币爆发!', '#7dd3fc');
      }
    }
  }

  renderFloor(ctx, cam, viewW, viewH, time) {
    if (!this.floorPattern && this.floorTileCanvas) {
      this.floorPattern = ctx.createPattern(this.floorTileCanvas, 'repeat');
    }

    // Fill visible viewport cleanly with seamless pattern
    ctx.save();
    if (this.floorPattern) {
      ctx.fillStyle = this.floorPattern;
      ctx.fillRect(cam.x - 40, cam.y - 40, viewW + 80, viewH + 80);
    } else {
      ctx.fillStyle = this.stage?.ambientBg || '#060a18';
      ctx.fillRect(cam.x - 40, cam.y - 40, viewW + 80, viewH + 80);
    }

    // Dark abyss border outside world playable bounds
    ctx.fillStyle = 'rgba(2, 5, 14, 0.88)';
    ctx.fillRect(0, 0, this.width, this.bounds.top);
    ctx.fillRect(0, this.bounds.bottom, this.width, this.height - this.bounds.bottom);
    ctx.fillRect(0, this.bounds.top, this.bounds.left, this.bounds.bottom - this.bounds.top);
    ctx.fillRect(this.bounds.right, this.bounds.top, this.width - this.bounds.right, this.bounds.bottom - this.bounds.top);

    // Glowing energy perimeter barrier wall
    const col = this.stage?.themeColor || '#38bdf8';
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.shadowColor = col;
    ctx.shadowBlur = 14;
    ctx.strokeRect(
      this.bounds.left,
      this.bounds.top,
      this.bounds.right - this.bounds.left,
      this.bounds.bottom - this.bounds.top
    );
    ctx.shadowBlur = 0;

    // Ground runic landmark circles (view-culled)
    for (const d of this.decals) {
      if (d.x + d.radius < cam.x - 50 || d.x - d.radius > cam.x + viewW + 50 || d.y + d.radius < cam.y - 50 || d.y - d.radius > cam.y + viewH + 50) {
        continue;
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = this.stage?.accentColor || '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(time * 0.08);
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * d.radius * 0.86;
        const py = Math.sin(a) * d.radius * 0.86;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Render Shrines (ground pads)
    for (const sh of this.shrines) {
      if (sh.x + sh.radius < cam.x - 60 || sh.x - sh.radius > cam.x + viewW + 60 || sh.y + sh.radius < cam.y - 60 || sh.y - sh.radius > cam.y + viewH + 60) {
        continue;
      }
      this.renderShrine(ctx, sh, time);
    }

    ctx.restore();
  }

  renderShrine(ctx, sh, time) {
    const ready = sh.cooldown <= 0;
    const baseCol = sh.kind === 'heal' ? '#34d399' : '#fbbf24';
    ctx.save();
    ctx.translate(sh.x, sh.y);

    // Outer pad
    ctx.fillStyle = ready
      ? (sh.kind === 'heal' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)')
      : 'rgba(30, 41, 59, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, sh.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ready ? baseCol : '#475569';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, sh.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Charge progress arc
    if (ready && sh.progress > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, sh.radius - 4, -Math.PI / 2, -Math.PI / 2 + sh.progress * Math.PI * 2);
      ctx.stroke();
    }

    // Center crystal plinth
    const bob = ready ? Math.sin(time * 4) * 4 : 0;
    ctx.fillStyle = ready ? baseCol : '#64748b';
    ctx.beginPath();
    ctx.moveTo(0, -18 + bob);
    ctx.lineTo(13, bob);
    ctx.lineTo(0, 18 + bob);
    ctx.lineTo(-13, bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Label
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3;
    const text = ready
      ? (sh.progress > 0 ? `充能中 ${Math.round(sh.progress * 100)}%` : sh.name)
      : `冷却 ${Math.ceil(sh.cooldown)}s`;
    ctx.strokeText(text, 0, sh.radius + 16);
    ctx.fillStyle = ready ? baseCol : '#94a3b8';
    ctx.fillText(text, 0, sh.radius + 16);
    ctx.restore();
  }

  renderProps(ctx, cam, viewW, viewH, time) {
    // Render Pillars & Cover Landmarks (view-culled)
    const sid = this.stage?.id || 'void';
    for (const pl of this.pillars) {
      if (pl.x + pl.radius < cam.x - 80 || pl.x - pl.radius > cam.x + viewW + 80 || pl.y + pl.radius < cam.y - 80 || pl.y - pl.radius > cam.y + viewH + 80) {
        continue;
      }
      this.renderPillar(ctx, pl, sid, time);
    }

    // Render Supply Chests
    for (const ch of this.chests) {
      if (ch.x + 40 < cam.x || ch.x - 40 > cam.x + viewW || ch.y + 40 < cam.y || ch.y - 40 > cam.y + viewH) {
        continue;
      }
      this.renderChest(ctx, ch, time);
    }
  }

  renderPillar(ctx, pl, stageId, time) {
    const r = pl.radius;
    const pulse = 0.65 + 0.35 * Math.sin(time * 3 + pl.pulsePhase);
    ctx.save();
    ctx.translate(pl.x, pl.y);

    // Cast ground shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.beginPath();
    ctx.ellipse(5, r * 0.45, r * 1.12, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base plinth
    const styles = {
      void: { base: '#1e1b4b', top: '#312e81', glow: '#a78bfa', trim: '#7dd3fc' },
      deepsea: { base: '#0c273d', top: '#164e63', glow: '#38bdf8', trim: '#f472b6' },
      city: { base: '#181e36', top: '#1e293b', glow: '#22d3ee', trim: '#e879f9' },
      server: { base: '#271717', top: '#451a03', glow: '#f59e0b', trim: '#f43f5e' },
      forest: { base: '#0f2922', top: '#14532d', glow: '#34d399', trim: '#fbbf24' },
    };
    const st = styles[stageId] || styles.void;

    // Octagonal armored pedestal
    ctx.fillStyle = st.base;
    ctx.strokeStyle = st.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Raised upper cap (slight 2.5D top-down depth)
    ctx.fillStyle = st.top;
    ctx.beginPath();
    ctx.arc(0, -6, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = st.glow;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing biome centerpiece (crystal / coral lantern / server LED / bronze gear / emerald rune)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = pulse;
    const grad = ctx.createRadialGradient(0, -6, 2, 0, -6, r * 0.65);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, st.glow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -6, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  renderChest(ctx, ch, time) {
    const bob = Math.sin(time * 5 + ch.x) * 2.5;
    ctx.save();
    ctx.translate(ch.x, ch.y + bob);

    // Glow halo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
    g.addColorStop(0, ch.golden ? 'rgba(251,191,36,0.55)' : 'rgba(56,189,248,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Box silhouette
    ctx.fillStyle = ch.hitFlash > 0 ? '#ffffff' : (ch.golden ? '#92400e' : '#0c4a6e');
    ctx.strokeStyle = ch.golden ? '#fde047' : '#7dd3fc';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-18, -15, 36, 30, 6);
    ctx.fill();
    ctx.stroke();

    // Latch band
    ctx.fillStyle = ch.golden ? '#fde047' : '#38bdf8';
    ctx.fillRect(-18, -2, 36, 4);
    ctx.fillRect(-4, -6, 8, 12);

    // HP bar if damaged
    if (ch.hp < ch.maxHp) {
      ctx.fillStyle = 'rgba(2,6,23,0.85)';
      ctx.fillRect(-20, -24, 40, 5);
      ctx.fillStyle = ch.golden ? '#fde047' : '#38bdf8';
      ctx.fillRect(-20, -24, 40 * Math.max(0, ch.hp / ch.maxHp), 5);
    }

    ctx.restore();
  }

  renderMinimapAndPointers(ctx, game) {
    const p = game.player;
    if (!p) return;

    // 1. Off-screen directional edge arrows for Boss, Elites, Golden Chests, and Ready Shrines
    const cam = game.camera;
    const viewW = game.width;
    const viewH = game.height;
    const cx = viewW / 2;
    const cy = viewH / 2;

    const targets = [];
    for (const e of game.enemies) {
      if (e.isBoss) targets.push({ x: e.x, y: e.y, color: '#fb7185', label: 'BOSS', priority: 3 });
      else if (e.isElite) targets.push({ x: e.x, y: e.y, color: '#fde047', label: '精英', priority: 2 });
    }
    for (const ch of this.chests) {
      if (ch.golden) targets.push({ x: ch.x, y: ch.y, color: '#fbbf24', label: '宝箱', priority: 1 });
    }
    for (const sh of this.shrines) {
      if (sh.cooldown <= 0 && Math.hypot(sh.x - p.x, sh.y - p.y) < 1100) {
        targets.push({ x: sh.x, y: sh.y, color: sh.kind === 'heal' ? '#34d399' : '#fbbf24', label: sh.kind === 'heal' ? '回血' : '祭坛', priority: 1 });
      }
    }

    for (const t of targets) {
      const sx = t.x - cam.x;
      const sy = t.y - cam.y;
      if (sx > 36 && sx < viewW - 36 && sy > 36 && sy < viewH - 36) continue;
      const ang = Math.atan2(sy - cy, sx - cx);
      const padX = viewW / 2 - 48;
      const padY = viewH / 2 - 58;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const scale = Math.min(
        Math.abs(cos) > 0.001 ? padX / Math.abs(cos) : 9999,
        Math.abs(sin) > 0.001 ? padY / Math.abs(sin) : 9999
      );
      const ix = cx + cos * scale;
      const iy = cy + sin * scale;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.font = '800 10px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 3;
      const distM = Math.round(Math.hypot(t.x - p.x, t.y - p.y) / 16);
      const tag = `${t.label} ${distM}m`;
      ctx.strokeText(tag, ix, iy + 18);
      ctx.fillStyle = t.color;
      ctx.fillText(tag, ix, iy + 18);
      ctx.restore();
    }

    // 2. Tactical Minimap Radar (positioned cleanly below dynamic buff strip & above virtual joystick!)
    const size = 124;
    const mx = 18;
    const my = 318;
    const scaleX = size / this.width;
    const scaleY = size / this.height;

    ctx.save();
    ctx.translate(mx, my);

    // Radar glass card
    ctx.fillStyle = 'rgba(6, 12, 28, 0.78)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, 10);
    ctx.fill();
    ctx.stroke();

    // Clip interior
    ctx.beginPath();
    ctx.roundRect(2, 2, size - 4, size - 4, 8);
    ctx.clip();

    // Subtle radar crosshairs
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
    ctx.stroke();

    // Pillars
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    for (const pl of this.pillars) {
      ctx.beginPath();
      ctx.arc(pl.x * scaleX, pl.y * scaleY, Math.max(1.6, pl.radius * scaleX), 0, Math.PI * 2);
      ctx.fill();
    }

    // Shrines
    for (const sh of this.shrines) {
      ctx.fillStyle = sh.cooldown <= 0 ? (sh.kind === 'heal' ? '#34d399' : '#fbbf24') : '#475569';
      ctx.beginPath();
      ctx.arc(sh.x * scaleX, sh.y * scaleY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chests
    for (const ch of this.chests) {
      ctx.fillStyle = ch.golden ? '#fde047' : '#38bdf8';
      ctx.fillRect(ch.x * scaleX - 2, ch.y * scaleY - 2, 4, 4);
    }

    // Enemies & Bosses
    for (const e of game.enemies) {
      if (e.isBoss) {
        const pulseR = 4.5 + Math.sin(game.time * 8) * 1.4;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(e.x * scaleX, e.y * scaleY, pulseR, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.isElite) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(e.x * scaleX, e.y * scaleY, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.72)';
        ctx.fillRect(e.x * scaleX - 1, e.y * scaleY - 1, 2, 2);
      }
    }

    // Current camera viewport box
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cam.x * scaleX, cam.y * scaleY, viewW * scaleX, viewH * scaleY);

    // Player dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x * scaleX, p.y * scaleY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Label
    ctx.font = '700 9px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
    ctx.fillText('开放战区 3200m', 6, size - 5);

    ctx.restore();
  }
}
