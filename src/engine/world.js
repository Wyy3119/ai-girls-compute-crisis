/**
 * Enhanced Open-World Map System (3200x3200) for AI Girls: Compute Crisis.
 * - Seamless mirrored high-detail stage floor tiles + biome environmental floor details.
 * - 15 bespoke biome-specific cover landmarks/props (3 visual variants per stage!).
 * - Interactive Supply Chests (blue & golden bonus card chests) & Sacred Shrines.
 * - Screen-space Biome Weather & Atmospheric Lighting (cyber rain, underwater god-rays, embers, fireflies, stardust).
 * - Tactical Minimap Radar & off-screen directional edge indicators.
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
    this.paths = [];
    this.floorDetails = [];
    this.chests = [];
    this.shrines = [];
    this.merchant = null;
    this.airdrop = null;
    this.weather = [];
    this.chestRespawnTimer = 18;
    this.merchantTimer = 24;
    this.airdropTimer = 36;
  }

  init(stage, stageImg) {
    this.stage = stage;
    this.pillars = [];
    this.decals = [];
    this.paths = [];
    this.floorDetails = [];
    this.chests = [];
    this.shrines = [];
    this.merchant = null;
    this.airdrop = null;
    this.chestRespawnTimer = 18;
    this.merchantTimer = 24;
    this.airdropTimer = 36;
    this.buildSeamlessFloor(stageImg, stage);
    this.generateLayout(stage);
    this.initWeather(stage);
  }

  findOpenSpotNear(px, py, minDist = 360, maxDist = 660) {
    for (let attempt = 0; attempt < 28; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = minDist + Math.random() * (maxDist - minDist);
      const x = Math.max(this.bounds.left + 140, Math.min(this.bounds.right - 140, px + Math.cos(a) * d));
      const y = Math.max(this.bounds.top + 140, Math.min(this.bounds.bottom - 140, py + Math.sin(a) * d));
      if (this.pillars.some((pl) => Math.hypot(pl.x - x, pl.y - y) < pl.radius + 95)) continue;
      return { x, y };
    }
    return {
      x: Math.max(this.bounds.left + 160, Math.min(this.bounds.right - 160, px + 340)),
      y: Math.max(this.bounds.top + 160, Math.min(this.bounds.bottom - 160, py)),
    };
  }

  buildSeamlessFloor(img, stage) {
    const tileW = 460;
    const tileH = 330;
    const canvas = document.createElement('canvas');
    canvas.width = tileW * 2;
    canvas.height = tileH * 2;
    const c = canvas.getContext('2d');

    if (img && img.width > 100 && img.height > 100) {
      const sx = Math.floor(img.width * 0.21);
      const sy = Math.floor(img.height * 0.23);
      const sw = Math.floor(img.width * 0.58);
      const sh = Math.floor(img.height * 0.54);

      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.save(); c.translate(tileW * 2, 0); c.scale(-1, 1);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.restore();
      c.save(); c.translate(0, tileH * 2); c.scale(1, -1);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.restore();
      c.save(); c.translate(tileW * 2, tileH * 2); c.scale(-1, -1);
      c.drawImage(img, sx, sy, sw, sh, 0, 0, tileW, tileH);
      c.restore();

      // Cross-fade seam feathering along mirror axes so tile joins disappear smoothly!
      const seamCol = 'rgba(5, 9, 22, 0.34)';
      const seamV = c.createLinearGradient(tileW - 44, 0, tileW + 44, 0);
      seamV.addColorStop(0, 'rgba(5, 9, 22, 0)');
      seamV.addColorStop(0.5, seamCol);
      seamV.addColorStop(1, 'rgba(5, 9, 22, 0)');
      c.fillStyle = seamV;
      c.fillRect(tileW - 44, 0, 88, canvas.height);

      const seamH = c.createLinearGradient(0, tileH - 40, 0, tileH + 40);
      seamH.addColorStop(0, 'rgba(5, 9, 22, 0)');
      seamH.addColorStop(0.5, seamCol);
      seamH.addColorStop(1, 'rgba(5, 9, 22, 0)');
      c.fillStyle = seamH;
      c.fillRect(0, tileH - 40, canvas.width, 80);

      // Soften mirror seam lines with subtle translucent radial color wash
      const wash = c.createRadialGradient(tileW, tileH, 60, tileW, tileH, tileW * 1.15);
      wash.addColorStop(0, 'rgba(5, 9, 22, 0.14)');
      wash.addColorStop(0.5, 'rgba(5, 9, 22, 0.28)');
      wash.addColorStop(1, 'rgba(5, 9, 22, 0.18)');
      c.fillStyle = wash;
      c.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      c.fillStyle = stage.ambientBg || '#080c1c';
      c.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Fine biome-tinted floor architecture lines
    c.strokeStyle = stage.themeColor;
    c.globalAlpha = 0.065;
    c.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 115) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, canvas.height); c.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 110) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(canvas.width, y); c.stroke();
    }
    c.globalAlpha = 1;

    this.floorTileCanvas = canvas;
    this.floorPattern = null;
  }

  initWeather(stage) {
    const sid = stage.id;
    const count = sid === 'city' ? 58 : sid === 'deepsea' ? 32 : 36;
    this.weather = Array.from({ length: count }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * 720,
      vx: sid === 'city' ? -110 - Math.random() * 55 : (Math.random() - 0.5) * 26,
      vy: sid === 'city' ? 420 + Math.random() * 190 : sid === 'deepsea' || sid === 'server' ? -22 - Math.random() * 34 : -8 - Math.random() * 18,
      size: sid === 'city' ? 14 + Math.random() * 14 : 1.8 + Math.random() * 3.2,
      phase: Math.random() * Math.PI * 2,
      alt: Math.random() < 0.4,
    }));
  }

  generateLayout(stage) {
    const cx = this.width / 2;
    const cy = this.height / 2;

    let seed = 0;
    for (let i = 0; i < stage.id.length; i++) seed = (seed * 31 + stage.id.charCodeAt(i)) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Grand runic landmarks on floor
    this.decals.push({ x: cx, y: cy, radius: 245, kind: 'spawn_ring' });
    const ringCoords = [
      [cx - 880, cy - 820], [cx + 880, cy - 820],
      [cx - 880, cy + 820], [cx + 880, cy + 820],
      [cx, cy - 1020], [cx, cy + 1020],
      [cx - 1060, cy], [cx + 1060, cy],
    ];
    for (const [rx, ry] of ringCoords) {
      this.decals.push({ x: rx, y: ry, radius: 155, kind: 'landmark_circle' });
    }

    // 76 rich non-collidable environmental floor details scattered across 3200x3200 to break repetition!
    for (let i = 0; i < 76; i++) {
      const x = this.bounds.left + 120 + rand() * (this.width - this.borderPad * 2 - 240);
      const y = this.bounds.top + 120 + rand() * (this.height - this.borderPad * 2 - 240);
      this.floorDetails.push({
        x,
        y,
        r: 48 + rand() * 84,
        ang: rand() * Math.PI * 2,
        variant: Math.floor(rand() * 4),
        phase: rand() * Math.PI * 2,
      });
    }

    // 4 Sacred Shrines in quadrants + Styled Biome Pathways linking spawn plaza to all 4 shrines!
    const shrineSpots = [
      { x: cx - 760, y: cy - 720, name: '算力回复祭坛' },
      { x: cx + 760, y: cy - 720, name: '超频增幅祭坛' },
      { x: cx - 760, y: cy + 720, name: '超频增幅祭坛' },
      { x: cx + 760, y: cy + 720, name: '算力回复祭坛' },
    ];
    for (let i = 0; i < shrineSpots.length; i++) {
      const sp = shrineSpots[i];
      this.shrines.push({
        id: `shrine_${i}`,
        x: sp.x,
        y: sp.y,
        radius: 68,
        kind: i % 2 === 0 ? 'heal' : 'overcharge',
        name: sp.name,
        progress: 0,
        cooldown: 0,
      });
      this.paths.push({ x1: cx, y1: cy, x2: sp.x, y2: sp.y });
    }

    const ptSegDist = (px, py, x1, y1, x2, y2) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    };

    // Place 28 well-spaced bespoke biome cover pillars (keeping shrine pathways clear!)
    const minDist = 270;
    let attempts = 0;
    while (this.pillars.length < 28 && attempts < 620) {
      attempts++;
      const x = this.bounds.left + 160 + rand() * (this.width - this.borderPad * 2 - 320);
      const y = this.bounds.top + 160 + rand() * (this.height - this.borderPad * 2 - 320);
      if (Math.hypot(x - cx, y - cy) < 340) continue;
      if (this.shrines.some((s) => Math.hypot(s.x - x, s.y - y) < 155)) continue;
      if (this.paths.some((pt) => ptSegDist(x, y, pt.x1, pt.y1, pt.x2, pt.y2) < 88)) continue;
      if (this.pillars.some((p) => Math.hypot(p.x - x, p.y - y) < minDist)) continue;
      const radius = 32 + Math.floor(rand() * 14);
      const variant = this.pillars.length % 3;
      this.pillars.push({ x, y, radius, variant, pulsePhase: rand() * Math.PI * 2, rotOffset: rand() * Math.PI * 2 });
    }

    for (let i = 0; i < 7; i++) this.spawnChest(cx, cy, true);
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

    // Update ambient weather particles
    for (const w of this.weather) {
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      if (w.y < -30) { w.y = 750; w.x = Math.random() * 1280; }
      if (w.y > 750) { w.y = -30; w.x = Math.random() * 1280; }
      if (w.x < -30) w.x = 1310;
      if (w.x > 1310) w.x = -30;
    }

    this.chestRespawnTimer -= dt;
    if (this.chestRespawnTimer <= 0) {
      this.chestRespawnTimer = 22;
      this.spawnChest(p.x, p.y, false);
    }

    for (const ch of this.chests) {
      if (ch.hitFlash > 0) ch.hitFlash = Math.max(0, ch.hitFlash - dt);
    }

    const alivePlayers = game.getAlivePlayers ? game.getAlivePlayers() : [p];
    for (const sh of this.shrines) {
      if (sh.cooldown > 0) {
        sh.cooldown = Math.max(0, sh.cooldown - dt);
        sh.progress = 0;
        continue;
      }
      const inRing = alivePlayers.some((pl) => Math.hypot(pl.x - sh.x, pl.y - sh.y) <= sh.radius + pl.radius * 0.5);
      if (inRing) {
        sh.progress = Math.min(1, sh.progress + dt / 1.5);
        if (sh.progress >= 1) {
          sh.progress = 0;
          sh.cooldown = 42;
          game.audio.playLevelUp();
          if (sh.kind === 'heal') {
            for (const pl of alivePlayers) {
              const healAmt = Math.round(pl.maxHp * 0.45);
              pl.hp = Math.min(pl.maxHp, pl.hp + healAmt);
              pl.shield = Math.max(pl.shield, pl.maxShield + 35);
              game.vfx.spawnDamageNumber(pl.x, pl.y - 30, healAmt, { heal: true, fb: game.feedback });
            }
            game.vfx.spawnRing(sh.x, sh.y, { startR: 20, endR: 220, color: '#34d399', fill: '#10b981', duration: 0.65, runes: true });
            game.vfx.spawnBanner(sh.x, sh.y - 45, '💚 算力祭坛激活 · 全队生命与护盾恢复!', '#4ade80');
          } else {
            for (const pl of alivePlayers) pl.shrineBuffTimer = 14;
            game.vfx.spawnRing(sh.x, sh.y, { startR: 20, endR: 240, color: '#fbbf24', fill: '#f59e0b', duration: 0.65, runes: true });
            game.vfx.spawnBanner(sh.x, sh.y - 45, '⚡ 超频祭坛激活 · 全队攻速移速爆发 14s!', '#fde047');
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

    // ===== OPEN-WORLD EVENT 1: BLACK MARKET MERCHANT (Brotato/Hades Relics & Cursed Pacts!) =====
    if (this.merchant) {
      this.merchant.life -= dt;
      this.merchant.playerInside = Math.hypot(p.x - this.merchant.x, p.y - this.merchant.y) <= this.merchant.radius + p.radius * 0.5;
      if (this.merchant.life <= 0) {
        game.vfx.spawnRing(this.merchant.x, this.merchant.y, { startR: 16, endR: 110, color: '#fbbf24', duration: 0.4 });
        this.merchant = null;
        this.merchantTimer = 42;
      }
    } else if (game.netMode !== 'client' && !game.bossArena?.active) {
      this.merchantTimer -= dt;
      if (this.merchantTimer <= 0) {
        this.spawnMerchantNear(p.x, p.y, game);
      }
    }

    // ===== OPEN-WORLD EVENT 2: COMPUTE AIRDROP POD (Defend 5s -> High-Tier/Evo Card!) =====
    const hasBoss = game.enemies.some((e) => e.isBoss && e.hp > 0);
    if (this.airdrop) {
      const ad = this.airdrop;
      if (ad.fallT > 0) {
        ad.fallT = Math.max(0, ad.fallT - dt);
        if (ad.fallT === 0) {
          game.vfx.spawnRing(ad.x, ad.y, { startR: 16, endR: 185, color: '#38bdf8', fill: '#fde047', lineWidth: 6, duration: 0.55, runes: true });
          game.vfx.spawnParticles(ad.x, ad.y, { count: 28, color: '#38bdf8', secondaryColor: '#fde047', speedMax: 260, shape: 'star' });
          game.audio.playHit(true, true);
        }
      } else {
        ad.life -= dt;
        const inZone = alivePlayers.some((pl) => Math.hypot(pl.x - ad.x, pl.y - ad.y) <= ad.radius + pl.radius * 0.45);
        if (inZone) {
          ad.progress = Math.min(1, ad.progress + dt / 5.0);
          if (ad.progress >= 1) {
            // Airdrop Captured! Shower gold + guaranteed High-Tier / Evolution Upgrade Roll!
            const ax = ad.x;
            const ay = ad.y;
            this.airdrop = null;
            this.airdropTimer = 56;
            game.audio.playAirdropComplete ? game.audio.playAirdropComplete() : game.audio.playLevelUp();
            game.vfx.spawnRing(ax, ay, { startR: 20, endR: 240, color: '#fde047', fill: '#38bdf8', lineWidth: 7, duration: 0.7, runes: true });
            game.vfx.spawnParticles(ax, ay, { count: 42, color: '#fde047', secondaryColor: '#38bdf8', speedMax: 320, shape: 'star' });
            game.vfx.spawnBanner(ax, ay - 52, '📦 算力空投舱解锁 · 高阶/超武补给到手!', '#fde047');
            for (let i = 0; i < 8; i++) {
              game.pickups.push({ kind: 'gold', x: ax + (Math.random() - 0.5) * 90, y: ay + (Math.random() - 0.5) * 90, value: 8, life: 28 });
            }
            if (game.netMode !== 'client') {
              game.triggerBonusUpgradeModal('📦 算力空投舱解锁 — 高阶/超武强化 3 选 1！', { guaranteeHighTier: true });
            }
          }
        } else if (ad.progress > 0) {
          ad.progress = Math.max(0, ad.progress - dt * 0.14);
        }
        if (ad && ad.life <= 0) {
          this.airdrop = null;
          this.airdropTimer = 42;
        }
      }
    } else if (!hasBoss && game.netMode !== 'client') {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0) {
        const spot = this.findOpenSpotNear(p.x, p.y, 400, 680);
        this.airdrop = {
          x: spot.x,
          y: spot.y,
          radius: 106,
          progress: 0,
          fallT: 0.75,
          life: 48,
          maxLife: 48,
        };
        game.vfx.spawnBeam(spot.x, spot.y - 520, spot.x, spot.y, { color: '#38bdf8', coreColor: '#fef08a', width: 26, duration: 0.75 });
        game.vfx.spawnBanner(p.x, p.y - 58, '📦 算力空投舱降落！前往守点 5 秒领取高阶/超武强化', '#38bdf8');
        game.audio.playSkill('e');
      }
    }
  }

  spawnMerchantNear(px, py, game, close = false) {
    const spot = this.findOpenSpotNear(px, py, close ? 150 : 340, close ? 240 : 560);
    this.merchant = {
      x: spot.x,
      y: spot.y,
      radius: 90,
      life: 46,
      maxLife: 46,
      playerInside: false,
      stock: game.rollMerchantStock ? game.rollMerchantStock() : [],
      rerollCost: 15,
    };
    this.merchantTimer = 46;
    game.vfx.spawnRing(spot.x, spot.y, { startR: 14, endR: 170, color: '#fbbf24', fill: '#a855f7', lineWidth: 6, duration: 0.65, runes: true });
    game.vfx.spawnBanner(px, py - 56, '🛒 禁忌黑市降临！强力遗物与0金币血之契约限时交易', '#fde047');
    game.audio.playPickup(true);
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

      for (let i = 0; i < (chest.golden ? 7 : 4); i++) {
        game.pickups.push({
          kind: 'gold',
          x: chest.x + (Math.random() - 0.5) * 65,
          y: chest.y + (Math.random() - 0.5) * 65,
          value: chest.golden ? 8 : 5,
          life: 32,
        });
      }
      for (let i = 0; i < (chest.golden ? 5 : 3); i++) {
        game.pickups.push({
          kind: 'exp',
          x: chest.x + (Math.random() - 0.5) * 70,
          y: chest.y + (Math.random() - 0.5) * 70,
          value: 14,
          life: 32,
        });
      }
      game.pickups.push({ kind: 'heal', x: chest.x, y: chest.y, value: 35, life: 32 });
      if (chest.golden && Math.random() < 0.45) {
        game.pickups.push({ kind: 'magnet', x: chest.x + 22, y: chest.y, value: 1, life: 38 });
      }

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

    ctx.save();
    if (this.floorPattern) {
      ctx.fillStyle = this.floorPattern;
      ctx.fillRect(cam.x - 40, cam.y - 40, viewW + 80, viewH + 80);
    } else {
      ctx.fillStyle = this.stage?.ambientBg || '#060a18';
      ctx.fillRect(cam.x - 40, cam.y - 40, viewW + 80, viewH + 80);
    }

    // Rich biome-specific environmental floor patches (view-culled)
    const sid = this.stage?.id || 'void';
    this.renderPathways(ctx, sid, time);
    for (const fd of this.floorDetails) {
      if (fd.x + fd.r < cam.x - 40 || fd.x - fd.r > cam.x + viewW + 40 || fd.y + fd.r < cam.y - 40 || fd.y - fd.r > cam.y + viewH + 40) {
        continue;
      }
      this.renderFloorDetail(ctx, fd, sid, time);
    }

    // Grand runic landmark floor engravings (view-culled)
    for (const d of this.decals) {
      if (d.x + d.radius < cam.x - 60 || d.x - d.radius > cam.x + viewW + 60 || d.y + d.radius < cam.y - 60 || d.y - d.radius > cam.y + viewH + 60) {
        continue;
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = this.stage?.themeColor || '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, d.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = this.stage?.accentColor || '#fbbf24';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, d.radius * 0.86, 0, Math.PI * 2); ctx.stroke();

      ctx.rotate(time * 0.06);
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * d.radius * 0.86;
        const py = Math.sin(a) * d.radius * 0.86;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Inner 4-point compass cross
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * d.radius * 0.28, Math.sin(a) * d.radius * 0.28);
        ctx.lineTo(Math.cos(a) * d.radius * 0.96, Math.sin(a) * d.radius * 0.96);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ornate glowing World Boundary Containment Wall
    ctx.fillStyle = 'rgba(2, 5, 14, 0.9)';
    ctx.fillRect(0, 0, this.width, this.bounds.top);
    ctx.fillRect(0, this.bounds.bottom, this.width, this.height - this.bounds.bottom);
    ctx.fillRect(0, this.bounds.top, this.bounds.left, this.bounds.bottom - this.bounds.top);
    ctx.fillRect(this.bounds.right, this.bounds.top, this.width - this.bounds.right, this.bounds.bottom - this.bounds.top);

    const col = this.stage?.themeColor || '#38bdf8';
    const acc = this.stage?.accentColor || '#a78bfa';
    // Fast layered glow containment border (zero shadowBlur!)
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = col;
    ctx.lineWidth = 15;
    ctx.strokeRect(this.bounds.left, this.bounds.top, this.bounds.right - this.bounds.left, this.bounds.bottom - this.bounds.top);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    ctx.strokeRect(this.bounds.left, this.bounds.top, this.bounds.right - this.bounds.left, this.bounds.bottom - this.bounds.top);
    ctx.restore();
    ctx.strokeStyle = acc;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -time * 24;
    ctx.strokeRect(this.bounds.left + 8, this.bounds.top + 8, this.bounds.right - this.bounds.left - 16, this.bounds.bottom - this.bounds.top - 16);
    ctx.setLineDash([]);

    // Shrines (ground pads)
    for (const sh of this.shrines) {
      if (sh.x + sh.radius < cam.x - 60 || sh.x - sh.radius > cam.x + viewW + 60 || sh.y + sh.radius < cam.y - 60 || sh.y - sh.radius > cam.y + viewH + 60) {
        continue;
      }
      this.renderShrine(ctx, sh, time);
    }

    ctx.restore();
  }

  renderPathways(ctx, sid, time) {
    if (!this.paths || this.paths.length === 0) return;
    ctx.save();
    for (const pt of this.paths) {
      const dx = pt.x2 - pt.x1;
      const dy = pt.y2 - pt.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(pt.x1, pt.y1);
      ctx.rotate(ang);

      const start = 195;
      const end = len - 82;
      if (end <= start) { ctx.restore(); continue; }
      const segLen = end - start;

      if (sid === 'void') {
        // Void celestial ley-bridge with glowing violet rails & starlight stepping nodes
        ctx.fillStyle = 'rgba(20, 14, 48, 0.42)';
        ctx.fillRect(start, -26, segLen, 52);
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(start, -26); ctx.lineTo(end, -26);
        ctx.moveTo(start, 26); ctx.lineTo(end, 26);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
        ctx.setLineDash([14, 24]);
        ctx.lineDashOffset = -time * 22;
        ctx.beginPath(); ctx.moveTo(start, 0); ctx.lineTo(end, 0); ctx.stroke();
        ctx.setLineDash([]);
      } else if (sid === 'deepsea') {
        // Sunken Atlantis carved stone causeway with glowing aqua grout
        ctx.fillStyle = 'rgba(7, 36, 56, 0.48)';
        ctx.fillRect(start, -28, segLen, 56);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1.6;
        for (let x = start + 14; x < end - 24; x += 48) {
          ctx.strokeRect(x, -22, 38, 44);
        }
      } else if (sid === 'city') {
        // Cyberpunk elevated neon skywalk lane with glowing cyan-magenta center dashes
        ctx.fillStyle = 'rgba(9, 13, 28, 0.56)';
        ctx.fillRect(start, -30, segLen, 60);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.34)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(start, -28); ctx.lineTo(end, -28);
        ctx.moveTo(start, 28); ctx.lineTo(end, 28);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([22, 20]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath(); ctx.moveTo(start, 0); ctx.lineTo(end, 0); ctx.stroke();
        ctx.setLineDash([]);
      } else if (sid === 'server') {
        // Bolted industrial steel catwalk grating with amber caution borders
        ctx.fillStyle = 'rgba(28, 18, 16, 0.54)';
        ctx.fillRect(start, -28, segLen, 56);
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.32)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(start, -26); ctx.lineTo(end, -26);
        ctx.moveTo(start, 26); ctx.lineTo(end, 26);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1.4;
        for (let x = start; x < end; x += 24) {
          ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x, 24); ctx.stroke();
        }
      } else {
        // Data Forest: mossy garden stepping stones with golden-emerald edge glow dots!
        ctx.fillStyle = 'rgba(10, 34, 24, 0.36)';
        ctx.fillRect(start, -26, segLen, 52);
        for (let x = start + 18; x < end - 18; x += 42) {
          ctx.fillStyle = 'rgba(30, 58, 46, 0.55)';
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.ellipse(x, (x % 84 === 0 ? -5 : 5), 16, 11, 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (x % 126 < 42) {
            ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
            ctx.beginPath(); ctx.arc(x, -26, 2.2, 0, Math.PI * 2); ctx.arc(x, 26, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderFloorDetail(ctx, fd, sid, time) {
    const pulse = 0.65 + 0.35 * Math.sin(time * 2.2 + fd.phase);
    ctx.save();
    ctx.translate(fd.x, fd.y);
    ctx.rotate(fd.ang);

    if (sid === 'void') {
      // Glowing purple-cyan arcane ley cracks & crystal pools
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 5, 0, 0, fd.r);
      g.addColorStop(0, `rgba(167, 139, 250, ${0.14 * pulse})`);
      g.addColorStop(0.6, `rgba(56, 189, 248, ${0.06 * pulse})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, fd.r, 0, Math.PI * 2); ctx.fill();
      if (fd.variant === 0) {
        ctx.strokeStyle = `rgba(196, 181, 253, ${0.22 * pulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-fd.r * 0.6, 0); ctx.lineTo(-10, -8); ctx.lineTo(14, 6); ctx.lineTo(fd.r * 0.65, -4);
        ctx.stroke();
      } else if (fd.variant === 3) {
        // Floating micro-constellation glyph cluster
        ctx.fillStyle = `rgba(186, 230, 253, ${0.42 * pulse})`;
        for (let k = 0; k < 4; k++) {
          const a = k * 1.6 + fd.phase;
          ctx.beginPath(); ctx.arc(Math.cos(a) * fd.r * 0.35, Math.sin(a) * fd.r * 0.35, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (sid === 'deepsea') {
      // Shimmering underwater caustic light pools, sunken mosaics & swaying kelp fronds!
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, fd.r);
      g.addColorStop(0, `rgba(56, 189, 248, ${0.15 * pulse})`);
      g.addColorStop(0.7, `rgba(20, 184, 166, ${0.06 * pulse})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, fd.r, fd.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      if (fd.variant === 1) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.16 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, 0, fd.r * 0.55, fd.r * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (fd.variant === 3) {
        const sway = Math.sin(time * 2.4 + fd.phase) * 8;
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.36)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 9, 14);
          ctx.quadraticCurveTo(k * 12 + sway, 0, k * 8 - sway * 0.5, -18);
          ctx.stroke();
        }
      }
    } else if (sid === 'city') {
      // Cyberpunk wet neon puddles & glowing rooftop chevron markings `>>>`
      if (fd.variant === 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(232, 121, 249, ${0.28 * pulse})`;
        ctx.lineWidth = 3;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 20 - 8, -14); ctx.lineTo(k * 20 + 6, 0); ctx.lineTo(k * 20 - 8, 14);
          ctx.stroke();
        }
      } else {
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, fd.r * 0.85);
        g.addColorStop(0, `rgba(34, 211, 238, ${0.14 * pulse})`);
        g.addColorStop(0.55, `rgba(232, 121, 249, ${0.07 * pulse})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, fd.r * 0.85, fd.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (sid === 'server') {
      // Glowing molten furnace floor grates & faded yellow-black hazard strips
      if (fd.variant === 0) {
        ctx.fillStyle = 'rgba(15, 10, 12, 0.55)';
        ctx.fillRect(-34, -22, 68, 44);
        ctx.fillStyle = `rgba(249, 115, 22, ${0.28 * pulse})`;
        for (let y = -16; y <= 16; y += 8) ctx.fillRect(-30, y, 60, 4);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-34, -22, 68, 44);
      } else {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        for (let x = -40; x <= 40; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x, -7); ctx.lineTo(x + 8, -7); ctx.lineTo(x + 2, 7); ctx.lineTo(x - 6, 7);
          ctx.closePath(); ctx.fill();
        }
      }
    } else {
      // Data Forest: mossy stone clearing patches, glowing emerald-gold circuit roots & autumn leaves
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, fd.r * 0.9);
      g.addColorStop(0, `rgba(16, 185, 129, ${0.16 * pulse})`);
      g.addColorStop(0.6, `rgba(251, 191, 36, ${0.06 * pulse})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, fd.r * 0.9, 0, Math.PI * 2); ctx.fill();
      if (fd.variant === 1) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
        for (let k = 0; k < 5; k++) {
          const lx = Math.cos(k * 1.4) * fd.r * 0.4;
          const ly = Math.sin(k * 1.9) * fd.r * 0.4;
          ctx.beginPath(); ctx.ellipse(lx, ly, 5, 2.5, k, 0, Math.PI * 2); ctx.fill();
        }
      } else if (fd.variant === 3) {
        // Enchanted glowing golden-emerald wildflower buds
        for (let k = 0; k < 4; k++) {
          const fx = Math.cos(k * 1.7 + fd.phase) * fd.r * 0.32;
          const fy = Math.sin(k * 2.1 + fd.phase) * fd.r * 0.32;
          ctx.fillStyle = k % 2 === 0 ? `rgba(253, 224, 71, ${0.55 * pulse})` : `rgba(52, 211, 153, ${0.55 * pulse})`;
          ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  renderShrine(ctx, sh, time) {
    const ready = sh.cooldown <= 0;
    const baseCol = sh.kind === 'heal' ? '#34d399' : '#fbbf24';
    const subCol = sh.kind === 'heal' ? '#a7f3d0' : '#fef08a';
    ctx.save();
    ctx.translate(sh.x, sh.y);

    // Glowing floor sanctuary aura
    if (ready) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, sh.radius * 1.15);
      g.addColorStop(0, sh.kind === 'heal' ? 'rgba(52, 211, 153, 0.34)' : 'rgba(251, 191, 36, 0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, sh.radius * 1.15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Double rotating ornate rings
    ctx.strokeStyle = ready ? baseCol : '#475569';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = ready ? -time * 22 : 0;
    ctx.beginPath(); ctx.arc(0, 0, sh.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.rotate(ready ? time * 0.8 : 0);
    ctx.strokeStyle = ready ? subCol : '#334155';
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * sh.radius * 0.72, Math.sin(a) * sh.radius * 0.72);
      else ctx.lineTo(Math.cos(a) * sh.radius * 0.72, Math.sin(a) * sh.radius * 0.72);
    }
    ctx.stroke();
    ctx.restore();

    if (ready && sh.progress > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, sh.radius - 4, -Math.PI / 2, -Math.PI / 2 + sh.progress * Math.PI * 2);
      ctx.stroke();
    }

    // Levitating multifaceted crystal spire on stone plinth
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = ready ? baseCol : '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 10, 20, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const bob = ready ? Math.sin(time * 3.8) * 5 : 0;
    ctx.fillStyle = ready ? baseCol : '#64748b';
    ctx.beginPath();
    ctx.moveTo(0, -24 + bob); ctx.lineTo(13, -3 + bob); ctx.lineTo(0, 14 + bob); ctx.lineTo(-13, -3 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ready ? subCol : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(0, -24 + bob); ctx.lineTo(5, -3 + bob); ctx.lineTo(0, 14 + bob); ctx.lineTo(-5, -3 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.2;
    const text = ready
      ? (sh.progress > 0 ? `充能中 ${Math.round(sh.progress * 100)}%` : sh.name)
      : `冷却 ${Math.ceil(sh.cooldown)}s`;
    ctx.strokeText(text, 0, sh.radius + 17);
    ctx.fillStyle = ready ? baseCol : '#94a3b8';
    ctx.fillText(text, 0, sh.radius + 17);
    ctx.restore();
  }

  renderProps(ctx, cam, viewW, viewH, time) {
    const sid = this.stage?.id || 'void';
    for (const pl of this.pillars) {
      if (pl.x + pl.radius < cam.x - 95 || pl.x - pl.radius > cam.x + viewW + 95 || pl.y + pl.radius < cam.y - 95 || pl.y - pl.radius > cam.y + viewH + 95) {
        continue;
      }
      this.renderPillar(ctx, pl, sid, time);
    }

    for (const ch of this.chests) {
      if (ch.x + 48 < cam.x || ch.x - 48 > cam.x + viewW || ch.y + 48 < cam.y || ch.y - 48 > cam.y + viewH) {
        continue;
      }
      this.renderChest(ctx, ch, time);
    }

    if (this.merchant) {
      this.renderMerchant(ctx, this.merchant, time);
    }
    if (this.airdrop) {
      this.renderAirdrop(ctx, this.airdrop, time);
    }
  }

  renderMerchant(ctx, m, time) {
    const pulse = 0.7 + 0.3 * Math.sin(time * 4.5);
    const lifePct = Math.max(0, m.life / m.maxLife);
    ctx.save();
    ctx.translate(m.x, m.y);

    // Interaction aura ring
    ctx.fillStyle = m.playerInside ? 'rgba(251, 191, 36, 0.22)' : 'rgba(168, 85, 247, 0.12)';
    ctx.beginPath(); ctx.arc(0, 0, m.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = m.playerInside ? '#fde047' : 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = m.playerInside ? 3.2 : 2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath(); ctx.arc(0, 0, m.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Remaining time arc
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, m.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifePct);
    ctx.stroke();

    // Cyber stall counter & neon awning
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-30, -14, 60, 32, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#581c87';
    ctx.beginPath(); ctx.roundRect(-34, -34, 68, 18, 6); ctx.fill(); ctx.stroke();

    // Floating holographic gold emblem
    const bob = Math.sin(time * 4) * 4;
    ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.font = '900 18px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🛒', 0, -42 + bob);

    ctx.font = '800 12px "Microsoft YaHei", sans-serif';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.5;
    const label = m.playerInside ? `黑市商人 · 点按钮/按B采购` : `黑市商人 (${Math.ceil(m.life)}s)`;
    ctx.strokeText(label, 0, m.radius + 18);
    ctx.fillStyle = '#fde047';
    ctx.fillText(label, 0, m.radius + 18);
    ctx.restore();
  }

  renderAirdrop(ctx, ad, time) {
    ctx.save();
    ctx.translate(ad.x, ad.y);

    // Capture zone ring
    ctx.fillStyle = ad.progress > 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(56, 189, 248, 0.11)';
    ctx.beginPath(); ctx.arc(0, 0, ad.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 6]);
    ctx.beginPath(); ctx.arc(0, 0, ad.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Capture progress arc (5s)
    if (ad.progress > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, ad.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ad.progress);
      ctx.stroke();
    }

    // Pod body descending from sky
    const dropY = -(ad.fallT / 0.75) * 440;
    ctx.translate(0, dropY);
    // Sky beacon light shaft
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bGrad = ctx.createLinearGradient(0, -240, 0, 10);
    bGrad.addColorStop(0, 'rgba(56,189,248,0)');
    bGrad.addColorStop(1, 'rgba(56,189,248,0.42)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(-16, -240, 32, 240);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -32); ctx.lineTo(24, -10); ctx.lineTo(18, 20); ctx.lineTo(-18, 20); ctx.lineTo(-24, -10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(0, -4, 8, 0, Math.PI * 2); ctx.fill();

    ctx.font = '800 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.5;
    const pct = Math.round(ad.progress * 100);
    const label = ad.fallT > 0 ? '算力空投降落中...' : ad.progress > 0 ? `📦 解码中 ${pct}%` : `📦 算力空投 (站圈 5s)`;
    ctx.strokeText(label, 0, ad.radius + 18 - dropY);
    ctx.fillStyle = ad.progress > 0 ? '#fde047' : '#7dd3fc';
    ctx.fillText(label, 0, ad.radius + 18 - dropY);
    ctx.restore();
  }

  renderPillar(ctx, pl, sid, time) {
    const r = pl.radius;
    const pulse = 0.65 + 0.35 * Math.sin(time * 3 + pl.pulsePhase);
    ctx.save();
    ctx.translate(pl.x, pl.y);

    // Rich grounded drop shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
    ctx.beginPath();
    ctx.ellipse(6, r * 0.48, r * 1.18, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sid === 'void') {
      // ===== 01 VOID CORE: Crystal Spires / Floating Monolith / Starlight Pylon =====
      // Dark obsidian rune base
      ctx.fillStyle = '#14122e';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 8, r * 0.96, r * 0.68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (pl.variant === 0) {
        // Multi-shard faceted glowing purple-cyan crystal cluster!
        const shards = [
          { dx: -r * 0.34, dy: 4, w: r * 0.36, h: r * 0.95, tilt: -0.25, col: '#7c3aed', hi: '#c4b5fd' },
          { dx: r * 0.36, dy: 5, w: r * 0.34, h: r * 0.85, tilt: 0.28, col: '#4f46e5', hi: '#7dd3fc' },
          { dx: 0, dy: 2, w: r * 0.46, h: r * 1.38, tilt: 0, col: '#a855f7', hi: '#f0abfc' },
        ];
        for (const sh of shards) {
          ctx.save();
          ctx.translate(sh.dx, sh.dy);
          ctx.rotate(sh.tilt);
          ctx.fillStyle = sh.col;
          ctx.beginPath();
          ctx.moveTo(0, -sh.h); ctx.lineTo(sh.w, -sh.h * 0.25); ctx.lineTo(sh.w * 0.7, 6);
          ctx.lineTo(-sh.w * 0.7, 6); ctx.lineTo(-sh.w, -sh.h * 0.25); ctx.closePath();
          ctx.fill();
          ctx.fillStyle = sh.hi;
          ctx.globalAlpha = 0.75 * pulse;
          ctx.beginPath();
          ctx.moveTo(0, -sh.h); ctx.lineTo(sh.w * 0.45, -sh.h * 0.25); ctx.lineTo(0, 6); ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (pl.variant === 1) {
        // Floating obsidian obelisk with hovering rune ring
        const hov = Math.sin(time * 2.8 + pl.pulsePhase) * 4;
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.25 + hov); ctx.lineTo(r * 0.56, -r * 0.3 + hov);
        ctx.lineTo(r * 0.42, 6 + hov); ctx.lineTo(-r * 0.42, 6 + hov); ctx.lineTo(-r * 0.56, -r * 0.3 + hov);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -r * 0.35 + hov, r * 0.88, r * 0.32, 0.25, 0, Math.PI * 2); ctx.stroke();
      } else {
        // Starlight conduit orb cradled in dark metallic prongs
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -4, r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const og = ctx.createRadialGradient(0, -8, 2, 0, -8, r * 0.65);
        og.addColorStop(0, '#ffffff'); og.addColorStop(0.45, '#a78bfa'); og.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.arc(0, -8, r * 0.65, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (sid === 'deepsea') {
      // ===== 02 DEEP-SEA DATABASE: Bioluminescent Lantern / Coral Reef / Abyssal Relay =====
      ctx.fillStyle = '#082032';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 8, r * 0.96, r * 0.68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (pl.variant === 0) {
        // Carved sunken ruin column topped with glowing turquoise lantern
        ctx.fillStyle = '#133b5c';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-r * 0.48, -r * 0.95, r * 0.96, r * 1.15, 6); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createRadialGradient(0, -r * 0.82, 3, 0, -r * 0.82, r * 0.9);
        lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.35, `rgba(56, 189, 248, ${0.85 * pulse})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(0, -r * 0.82, r * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (pl.variant === 1) {
        // Vibrant glowing pink-purple coral cluster!
        const branches = [
          { ang: -0.65, len: r * 1.0, col: '#ec4899' },
          { ang: -0.2, len: r * 1.25, col: '#f472b6' },
          { ang: 0.35, len: r * 1.1, col: '#c084fc' },
          { ang: 0.75, len: r * 0.85, col: '#38bdf8' },
        ];
        for (const br of branches) {
          ctx.save();
          ctx.rotate(br.ang);
          ctx.strokeStyle = br.col;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(6, -br.len * 0.5, 0, -br.len); ctx.stroke();
          ctx.fillStyle = '#fdf2f8';
          ctx.beginPath(); ctx.arc(0, -br.len, 3.5 * pulse, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      } else {
        // Sunken Abyssal Data Dome with cyan circuit rings
        ctx.fillStyle = '#0f3d56';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, -4, r * 0.82, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, -4, r * 0.48, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.globalAlpha = pulse;
        ctx.beginPath(); ctx.arc(0, -4, 6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (sid === 'city') {
      // ===== 03 COMPUTE CITY: Blinking Server Rack / Spinning HVAC Fan / Neon Chevron Beacon =====
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(-r * 0.86, -r * 0.82, r * 1.72, r * 1.64, 8); ctx.fill(); ctx.stroke();

      if (pl.variant === 0) {
        // Cyberpunk Server Rack with blinking cyan/magenta LED strips
        for (let row = 0; row < 4; row++) {
          const ry = -r * 0.58 + row * (r * 0.34);
          ctx.fillStyle = '#020617';
          ctx.fillRect(-r * 0.64, ry, r * 1.28, r * 0.22);
          const blink = Math.sin(time * 5 + row * 1.7 + pl.pulsePhase) > 0;
          ctx.fillStyle = row % 2 === 0 ? (blink ? '#22d3ee' : '#0284c7') : (blink ? '#f472b6' : '#9333ea');
          ctx.fillRect(-r * 0.56, ry + 3, r * 0.72, r * 0.1);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(r * 0.36, ry + 3, 6, r * 0.1);
        }
      } else if (pl.variant === 1) {
        // Animated spinning rooftop cooling fan under steel housing!
        ctx.fillStyle = '#020617';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.rotate(time * 3.8 + pl.rotOffset);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        for (let b = 0; b < 4; b++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath(); ctx.ellipse(r * 0.3, 0, r * 0.28, r * 0.12, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = '#e879f9';
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      } else {
        // Neon Holographic Beacon
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(4, 0); ctx.lineTo(-12, 10); ctx.stroke();
        ctx.strokeStyle = '#22d3ee';
        ctx.beginPath(); ctx.moveTo(-2, -10); ctx.lineTo(14, 0); ctx.lineTo(-2, 10); ctx.stroke();
        ctx.restore();
      }
    } else if (sid === 'server') {
      // ===== 04 ABANDONED SERVER: Spinning Bronze Cog / Molten Furnace Chimney / Rusted Cabinet =====
      if (pl.variant === 0) {
        // Giant slowly rotating bronze cogwheel!
        ctx.save();
        ctx.rotate(time * 0.7 + pl.rotOffset);
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 8; i++) {
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(r * 0.65, -7, r * 0.36, 14);
          ctx.strokeRect(r * 0.65, -7, r * 0.36, 14);
        }
        ctx.fillStyle = '#451a03';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.globalAlpha = pulse;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (pl.variant === 1) {
        // Overheated molten furnace chimney grate
        ctx.fillStyle = '#291515';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const fg = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 0.66);
        fg.addColorStop(0, '#fef08a'); fg.addColorStop(0.5, `rgba(249, 115, 22, ${0.85 * pulse})`); fg.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2); ctx.fill();
        // Iron grate bars
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, -8); ctx.lineTo(r * 0.6, -8);
        ctx.moveTo(-r * 0.6, 8); ctx.lineTo(r * 0.6, 8);
        ctx.moveTo(0, -r * 0.6); ctx.lineTo(0, r * 0.6);
        ctx.stroke();
      } else {
        // Rusted derelict cabinet with flickering amber beacon
        ctx.fillStyle = '#271a18';
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pulse > 0.72 ? '#fbbf24' : '#b45309';
        ctx.beginPath(); ctx.arc(0, -4, 9, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // ===== 05 DATA FOREST: Lush Glowing Ancient Tree / Mossy Rune Stone / Fantasy Mushroom Cluster =====
      if (pl.variant === 0) {
        // Ancient Glowing Data-Tree with layered emerald canopy & golden firefly pods!
        ctx.fillStyle = '#3b2416';
        ctx.beginPath(); ctx.ellipse(0, 12, r * 0.42, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        const puffs = [
          { dx: -r * 0.42, dy: -6, pr: r * 0.56, col: '#065f46' },
          { dx: r * 0.42, dy: -4, pr: r * 0.54, col: '#047857' },
          { dx: 0, dy: -r * 0.46, pr: r * 0.64, col: '#059669' },
          { dx: 0, dy: -12, pr: r * 0.52, col: '#10b981' },
        ];
        for (const pf of puffs) {
          ctx.fillStyle = pf.col;
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(pf.dx, pf.dy, pf.pr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        // Glowing golden-cyan data berries in canopy
        ctx.fillStyle = '#fde047';
        ctx.globalAlpha = pulse;
        for (let k = 0; k < 5; k++) {
          const a = k * 1.25 + pl.rotOffset;
          ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.42, -16 + Math.sin(a) * r * 0.32, 3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (pl.variant === 1) {
        // Mossy Standing Rune Stone etched with glowing golden runes!
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.15); ctx.lineTo(r * 0.68, -r * 0.35); ctx.lineTo(r * 0.55, 14);
        ctx.lineTo(-r * 0.55, 14); ctx.lineTo(-r * 0.68, -r * 0.35); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.9 * pulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, 2);
        ctx.moveTo(-10, -r * 0.38); ctx.lineTo(10, -r * 0.38);
        ctx.moveTo(-7, -r * 0.56); ctx.lineTo(7, -r * 0.2);
        ctx.moveTo(7, -r * 0.56); ctx.lineTo(-7, -r * 0.2);
        ctx.stroke();
      } else {
        // Bioluminescent Emerald & Warm Amber Giant Mushroom Cluster!
        const shrooms = [
          { dx: -r * 0.38, dy: 4, cr: r * 0.42, col: '#10b981', dot: '#a7f3d0' },
          { dx: r * 0.36, dy: 6, cr: r * 0.36, col: '#f59e0b', dot: '#fef08a' },
          { dx: 0, dy: -8, cr: r * 0.56, col: '#34d399', dot: '#fde047' },
        ];
        for (const sm of shrooms) {
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(sm.dx - 4, sm.dy, 8, 12);
          ctx.fillStyle = sm.col;
          ctx.strokeStyle = '#064e3b';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(sm.dx, sm.dy, sm.cr, sm.cr * 0.62, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = sm.dot;
          ctx.beginPath(); ctx.arc(sm.dx - sm.cr * 0.3, sm.dy - sm.cr * 0.25, 3, 0, Math.PI * 2);
          ctx.arc(sm.dx + sm.cr * 0.22, sm.dy - sm.cr * 0.32, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  renderChest(ctx, ch, time) {
    const bob = Math.sin(time * 5 + ch.x) * 2.5;
    ctx.save();
    ctx.translate(ch.x, ch.y + bob);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
    g.addColorStop(0, ch.golden ? 'rgba(251,191,36,0.62)' : 'rgba(56,189,248,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = ch.hitFlash > 0 ? '#ffffff' : (ch.golden ? '#78350f' : '#0c4a6e');
    ctx.strokeStyle = ch.golden ? '#fde047' : '#7dd3fc';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.roundRect(-20, -16, 40, 32, 7); ctx.fill(); ctx.stroke();

    // Beveled metallic lid highlight & glowing lock diamond
    ctx.fillStyle = ch.golden ? 'rgba(253,224,71,0.35)' : 'rgba(186,230,253,0.28)';
    ctx.fillRect(-17, -13, 34, 8);
    ctx.fillStyle = ch.golden ? '#fde047' : '#38bdf8';
    ctx.fillRect(-20, -2, 40, 4);
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();

    if (ch.hp < ch.maxHp) {
      ctx.fillStyle = 'rgba(2,6,23,0.85)';
      ctx.fillRect(-22, -25, 44, 5);
      ctx.fillStyle = ch.golden ? '#fde047' : '#38bdf8';
      ctx.fillRect(-22, -25, 44 * Math.max(0, ch.hp / ch.maxHp), 5);
    }

    ctx.restore();
  }

  renderBiomeAtmosphere(ctx, time, viewW, viewH) {
    const sid = this.stage?.id || 'void';
    ctx.save();

    // Soft cinematic atmospheric edge vignette tinted per biome
    const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewW * 0.32, viewW / 2, viewH / 2, viewW * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    const tint =
      sid === 'deepsea' ? 'rgba(6, 30, 52, 0.34)'
      : sid === 'city' ? 'rgba(20, 8, 36, 0.34)'
      : sid === 'server' ? 'rgba(42, 12, 10, 0.36)'
      : sid === 'forest' ? 'rgba(5, 28, 18, 0.34)'
      : 'rgba(14, 8, 34, 0.34)';
    vig.addColorStop(1, tint);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.globalCompositeOperation = 'lighter';

    // Underwater & Forest slanted light rays (subtle god-rays!)
    if (sid === 'deepsea' || sid === 'forest') {
      const rayCol = sid === 'deepsea' ? 'rgba(56, 189, 248, 0.055)' : 'rgba(253, 224, 71, 0.05)';
      ctx.fillStyle = rayCol;
      for (let i = 0; i < 4; i++) {
        const rx = 180 + i * 310 + Math.sin(time * 0.5 + i) * 36;
        ctx.beginPath();
        ctx.moveTo(rx, 0); ctx.lineTo(rx + 95, 0);
        ctx.lineTo(rx - 75, viewH); ctx.lineTo(rx - 185, viewH);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Biome weather particles!
    for (const w of this.weather) {
      if (sid === 'city') {
        // Slanted cyberpunk neon rain streaks!
        ctx.strokeStyle = w.alt ? 'rgba(232, 121, 249, 0.28)' : 'rgba(56, 189, 248, 0.3)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x + w.vx * 0.045, w.y + w.vy * 0.045);
        ctx.stroke();
      } else if (sid === 'deepsea') {
        // Rising ocean bubbles
        const bx = w.x + Math.sin(time * 2.5 + w.phase) * 8;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(bx, w.y, w.size, 0, Math.PI * 2); ctx.stroke();
      } else if (sid === 'server') {
        // Glowing fiery furnace embers
        ctx.globalAlpha = 0.38 + 0.35 * Math.sin(time * 5 + w.phase);
        ctx.fillStyle = w.alt ? '#fde047' : '#f97316';
        ctx.beginPath(); ctx.arc(w.x, w.y, w.size * 0.75, 0, Math.PI * 2); ctx.fill();
      } else if (sid === 'forest') {
        // Enchanted golden & emerald fireflies
        ctx.globalAlpha = 0.3 + 0.45 * Math.sin(time * 3.4 + w.phase);
        ctx.fillStyle = w.alt ? '#fde047' : '#34d399';
        ctx.beginPath(); ctx.arc(w.x + Math.sin(time + w.phase) * 10, w.y, w.size * 0.85, 0, Math.PI * 2); ctx.fill();
      } else {
        // Void arcane stardust
        ctx.globalAlpha = 0.25 + 0.35 * Math.sin(time * 3 + w.phase);
        ctx.fillStyle = w.alt ? '#c4b5fd' : '#7dd3fc';
        ctx.beginPath(); ctx.arc(w.x, w.y, w.size * 0.7, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.restore();
  }

  renderMinimapAndPointers(ctx, game) {
    const p = game.player;
    if (!p) return;

    const cam = game.camera;
    const viewW = game.width;
    const viewH = game.height;
    const cx = viewW / 2;
    const cy = viewH / 2;

    const targets = [];
    if (game.teammates && game.teammates.size > 0) {
      for (const tm of game.teammates.values()) {
        targets.push({
          x: tm.x,
          y: tm.y,
          color: tm.downed ? '#f43f5e' : '#22d3ee',
          label: tm.downed ? `🆘救${tm.displayName || '队友'}` : (tm.displayName || '队友'),
          priority: tm.downed ? 4 : 2,
        });
      }
    }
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
    if (this.merchant) {
      targets.push({ x: this.merchant.x, y: this.merchant.y, color: '#fbbf24', label: '🛒黑市', priority: 2 });
    }
    if (this.airdrop) {
      targets.push({ x: this.airdrop.x, y: this.airdrop.y, color: '#38bdf8', label: '📦空投', priority: 3 });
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
      let iy = cy + sin * scale;
      if (game.netMode !== 'solo' && iy < 82 && Math.abs(ix - cx) < 240) iy = 82;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(-7, -8); ctx.lineTo(-3, 0); ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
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

    // Tactical Minimap Radar
    const size = 124;
    const mx = 18;
    const my = 318;
    const scaleX = size / this.width;
    const scaleY = size / this.height;

    ctx.save();
    ctx.translate(mx, my);

    ctx.fillStyle = 'rgba(6, 12, 28, 0.78)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(0, 0, size, size, 10); ctx.fill(); ctx.stroke();

    ctx.beginPath(); ctx.roundRect(2, 2, size - 4, size - 4, 8); ctx.clip();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
    for (const pl of this.pillars) {
      ctx.beginPath(); ctx.arc(pl.x * scaleX, pl.y * scaleY, Math.max(1.6, pl.radius * scaleX), 0, Math.PI * 2); ctx.fill();
    }

    for (const sh of this.shrines) {
      ctx.fillStyle = sh.cooldown <= 0 ? (sh.kind === 'heal' ? '#34d399' : '#fbbf24') : '#475569';
      ctx.beginPath(); ctx.arc(sh.x * scaleX, sh.y * scaleY, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    for (const ch of this.chests) {
      ctx.fillStyle = ch.golden ? '#fde047' : '#38bdf8';
      ctx.fillRect(ch.x * scaleX - 2, ch.y * scaleY - 2, 4, 4);
    }

    if (this.merchant) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(this.merchant.x * scaleX, this.merchant.y * scaleY, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    if (this.airdrop) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(this.airdrop.x * scaleX, this.airdrop.y * scaleY, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    for (const pk of game.pickups) {
      if (pk.kind !== 'magnet') continue;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.arc(pk.x * scaleX, pk.y * scaleY, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    for (const e of game.enemies) {
      if (e.isBoss) {
        const pulseR = 4.5 + Math.sin(game.time * 8) * 1.4;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath(); ctx.arc(e.x * scaleX, e.y * scaleY, pulseR, 0, Math.PI * 2); ctx.fill();
      } else if (e.isElite) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(e.x * scaleX, e.y * scaleY, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.72)';
        ctx.fillRect(e.x * scaleX - 1, e.y * scaleY - 1, 2, 2);
      }
    }

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cam.x * scaleX, cam.y * scaleY, viewW * scaleX, viewH * scaleY);

    if (game.teammates && game.teammates.size > 0) {
      for (const tm of game.teammates.values()) {
        ctx.fillStyle = tm.downed ? '#f43f5e' : '#34d399';
        ctx.beginPath(); ctx.arc(tm.x * scaleX, tm.y * scaleY, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x * scaleX, p.y * scaleY, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '700 9px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.82)';
    ctx.fillText(this.stage?.name || '战区雷达', 6, size - 5);

    ctx.restore();
  }
}
