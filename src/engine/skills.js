function angleTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function fireBasicAttack(game, aimAngle) {
  const p = game.player;
  const cid = p.char.id;
  const totalShots = 1 + p.extraProjectiles;
  const baseDmg = game.getPlayerAttackPower();
  game.audio.playShoot(cid);
  p.attackCounter = (p.attackCounter || 0) + 1;

  if (cid === 'gpt') {
    const spread = 0.14;
    for (let i = 0; i < totalShots; i++) {
      const ang = aimAngle + (i - (totalShots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 20,
        y: p.y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 760,
        vy: Math.sin(ang) * 760,
        radius: 8,
        dmg: baseDmg,
        color: p.char.primaryColor,
        secondary: p.char.secondaryColor,
        pierce: 1 + p.pierce,
        life: 0.9,
        shape: 'star',
      });
    }
    p.resource = Math.min(100, p.resource + 4);
  } else if (cid === 'deepseek') {
    const shots = 2 + totalShots;
    const spread = 0.18;
    for (let i = 0; i < shots; i++) {
      const ang = aimAngle + (i - (shots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 20,
        y: p.y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 660,
        vy: Math.sin(ang) * 660,
        radius: 10,
        dmg: baseDmg * 0.62,
        color: i % 2 === 0 ? '#38bdf8' : '#f472b6',
        secondary: '#bae6fd',
        pierce: p.pierce,
        life: 0.72,
        shape: 'wave',
        chill: 0.8,
      });
    }
    p.resource = Math.min(100, p.resource + 4);
  } else if (cid === 'gemini') {
    const shots = 1 + totalShots;
    const spread = 0.11;
    for (let i = 0; i < shots; i++) {
      const ang = aimAngle + (i - (shots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 22,
        y: p.y + Math.sin(ang) * 22,
        vx: Math.cos(ang) * 860,
        vy: Math.sin(ang) * 860,
        radius: 7,
        dmg: baseDmg * 0.74,
        color: '#a78bfa',
        secondary: '#38bdf8',
        pierce: p.pierce,
        life: 0.78,
        shape: 'prism',
      });
    }
    // Every 3rd attack: Multimodal Resonance chain wave!
    if (p.attackCounter % 3 === 0) {
      game.spawnPlayerBullet({
        x: p.x,
        y: p.y,
        vx: Math.cos(aimAngle) * 720,
        vy: Math.sin(aimAngle) * 720,
        radius: 15,
        dmg: baseDmg * 1.25,
        color: '#a5f3fc',
        secondary: '#818cf8',
        pierce: 3 + p.pierce,
        life: 0.82,
        shape: 'wave',
        forceChain: true,
      });
    }
    p.resource = Math.min(100, p.resource + 5);
  } else if (cid === 'grok') {
    const spread = 0.22;
    for (let i = 0; i < totalShots; i++) {
      const ang = aimAngle + (i - (totalShots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 24,
        y: p.y + Math.sin(ang) * 24,
        vx: Math.cos(ang) * 690,
        vy: Math.sin(ang) * 690,
        radius: 18,
        dmg: baseDmg * 1.12,
        color: '#f43f5e',
        secondary: '#fbbf24',
        pierce: 2 + p.pierce,
        life: 0.56,
        shape: 'crescent',
      });
    }
    p.resource = Math.min(100, p.resource + 5);
  } else {
    // Claude: Homing Golden Pages
    const shots = 1 + totalShots;
    const spread = 0.24;
    for (let i = 0; i < shots; i++) {
      const ang = aimAngle + (i - (shots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 18,
        y: p.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 610,
        vy: Math.sin(ang) * 610,
        radius: 9,
        dmg: baseDmg * 0.78,
        color: '#fb923c',
        secondary: '#fbbf24',
        pierce: p.pierce,
        life: 1.05,
        shape: 'page',
        homing: 3.4,
        grantPage: true,
      });
    }
  }
}

export function grantClaudePages(game, count = 1) {
  const p = game.player;
  if (p.char.id !== 'claude') return;
  const mult = p.fastPages ? 2 : 1;
  p.claudePages = (p.claudePages || 0) + count * mult;
  while (p.claudePages >= 12) {
    p.claudePages -= 12;
    p.claudeSeals = (p.claudeSeals || 0) + 1;
    game.maxClaudeSeals = Math.max(game.maxClaudeSeals, p.claudeSeals);
    game.vfx.spawnRing(p.x, p.y, { startR: 15, endR: 150, color: '#fbbf24', duration: 0.45, runes: true });
    game.vfx.spawnBanner(p.x, p.y - 36, `典籍凝结 · 印记 ×${p.claudeSeals}`, '#fde047');
    game.audio.playSkill('e');
    // Launch celebratory golden quill volley
    const atk = game.getPlayerAttackPower() * (1 + p.claudeSeals * 0.12);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      game.spawnPlayerBullet({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 620,
        vy: Math.sin(ang) * 620,
        radius: 10,
        dmg: atk * 1.1,
        color: '#fde047',
        secondary: '#34d399',
        pierce: 2,
        life: 1.1,
        shape: 'page',
        homing: 5.0,
      });
    }
  }
  p.resource = p.claudePages;
}

export function castSkill(game, slot, aimAngle) {
  const p = game.player;
  if (p.cooldowns[slot] > 0) return false;

  const skill = p.char.skills[slot];
  const cdrFactor = Math.max(0.35, 1 - p.cdr - (p.bloodMoonTimer > 0 ? 0.25 : 0));
  p.cooldowns[slot] = skill.cooldown * cdrFactor;
  game.audio.playSkill(slot);

  const cid = p.char.id;
  const sealBonus = cid === 'claude' ? 1 + (p.claudeSeals || 0) * 0.12 : 1;
  const dmgBase = game.getPlayerAttackPower() * p.skillDmgMult * sealBonus;
  const aoe = p.aoeMult;

  game.setSkillShowcase(skill.fullName, `${p.char.outfit} · ${game.save.data.settings.autoAttack ? '自动普攻' : '手动普攻'}`);

  // ---------------- 01 GPT 白龙娘 ----------------
  if (cid === 'gpt') {
    if (slot === 'q') {
      // Piercing Void Starlight Beam
      const beamLen = 780 * aoe;
      const x2 = p.x + Math.cos(aimAngle) * beamLen;
      const y2 = p.y + Math.sin(aimAngle) * beamLen;
      game.vfx.spawnBeam(p.x, p.y, x2, y2, { color: '#7dd3fc', coreColor: '#ffffff', width: 32 * aoe, duration: 0.36 });
      game.vfx.spawnBeam(p.x, p.y, x2, y2, { color: '#a78bfa', coreColor: '#e0f2fe', width: 16 * aoe, duration: 0.44 });
      game.vfx.spawnParticles(p.x + Math.cos(aimAngle) * 35, p.y + Math.sin(aimAngle) * 35, {
        count: 22, color: '#7dd3fc', secondaryColor: '#c4b5fd', speedMax: 260, shape: 'star',
      });
      const hitRadius = 42 * aoe;
      for (const e of game.enemies) {
        if (pointToSegmentDist(e.x, e.y, p.x, p.y, x2, y2) <= hitRadius + e.radius) {
          game.damageEnemy(e, dmgBase * (p.dragonTurbo ? 4.2 : 3.2), { heavy: true, skill: true, color: '#7dd3fc' });
        }
      }
      game.spawnDragonDrones(1);
    } else if (slot === 'e') {
      // Arcane Compute Storm
      const radius = 215 * aoe;
      game.vfx.spawnRing(p.x, p.y, { startR: 25, endR: radius, color: '#a78bfa', fill: '#7dd3fc', lineWidth: 6, duration: 0.52, runes: true });
      game.vfx.spawnRing(p.x, p.y, { startR: 15, endR: radius * 0.72, color: '#7dd3fc', lineWidth: 4, duration: 0.42 });
      game.vfx.spawnParticles(p.x, p.y, { count: 42, color: '#a78bfa', secondaryColor: '#7dd3fc', speedMax: 340, shape: 'star' });
      for (const e of game.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= radius + e.radius) {
          game.damageEnemy(e, dmgBase * 2.8, { heavy: true, skill: true });
          if (!e.isBoss) {
            const ang = angleTo(p.x, p.y, e.x, e.y);
            e.x += Math.cos(ang) * 40;
            e.y += Math.sin(ang) * 40;
          }
        }
      }
      game.spawnDragonDrones(2);
    } else if (slot === 'r') {
      // 额度重置 · 超载审判!
      p.cooldowns.q = 0;
      p.cooldowns.e = 0;
      const healAmt = Math.round(p.maxHp * 0.25);
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      p.shield = Math.min(p.maxShield, p.shield + 45);
      game.vfx.spawnDamageNumber(p.x, p.y - 25, healAmt, { heal: true, fb: game.feedback });
      game.vfx.spawnBanner(p.x, p.y - 45, '👑 额度重置 · 超载审判!', '#fde047');
      game.vfx.flashScreen('#a78bfa', 0.36);
      const rad = 420 * aoe;
      game.vfx.spawnRing(p.x, p.y, { startR: 30, endR: rad, color: '#fde047', fill: '#a78bfa', lineWidth: 8, duration: 0.72, runes: true });
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: rad * 0.78, color: '#7dd3fc', lineWidth: 6, duration: 0.6, runes: true });
      game.vfx.spawnParticles(p.x, p.y, { count: 75, color: '#fde047', secondaryColor: '#7dd3fc', speedMax: 440, sizeMax: 7, shape: 'star' });
      game.spawnDragonDrones(6);
      // Clear nearby enemy bullets
      game.enemyBullets = game.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > rad * 0.85);
      for (const e of game.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= rad + e.radius) {
          game.damageEnemy(e, dmgBase * 6.2, { forceCrit: true, heavy: true, skill: true });
        }
      }
    }
    return true;
  }

  // ---------------- 02 DeepSeek 大肥鱼 ----------------
  if (cid === 'deepseek') {
    if (slot === 'q') {
      // Tidal Sakura Dash
      const dist = 240 * aoe;
      const sx = p.x;
      const sy = p.y;
      const tx = Math.max(game.arena.left + 26, Math.min(game.arena.right - 26, p.x + Math.cos(aimAngle) * dist));
      const ty = Math.max(game.arena.top + 26, Math.min(game.arena.bottom - 26, p.y + Math.sin(aimAngle) * dist));
      p.invuln = Math.max(p.invuln, 0.42);
      for (let s = 0; s < 5; s++) {
        const f = s / 5;
        game.vfx.spawnAfterimage(sx + (tx - sx) * f, sy + (ty - sy) * f, game.assets.get('sprite:deepseek'), '#38bdf8', p.flipX, 58, 0.34);
      }
      p.x = tx;
      p.y = ty;
      if (game.world) game.world.resolveCircleCollision(p, 1.0);
      game.vfx.spawnBeam(sx, sy, tx, ty, { color: '#38bdf8', coreColor: '#fbcfe8', width: 42, duration: 0.32 });
      game.vfx.spawnParticles(tx, ty, { count: 32, color: '#38bdf8', secondaryColor: '#f472b6', speedMax: 290, shape: 'petal' });
      for (const e of game.enemies) {
        if (pointToSegmentDist(e.x, e.y, sx, sy, tx, ty) <= 68 * aoe + e.radius) {
          game.damageEnemy(e, dmgBase * 3.1, { heavy: true, skill: true });
          e.slowTimer = Math.max(e.slowTimer, 2.2);
        }
      }
    } else if (slot === 'e') {
      // 深海漩涡
      const target = game.findNearestEnemy(p.x, p.y, 440);
      const zx = target ? target.x : p.x + Math.cos(aimAngle) * 190;
      const zy = target ? target.y : p.y + Math.sin(aimAngle) * 190;
      game.vfx.zones.push({
        kind: 'whirlpool',
        x: zx,
        y: zy,
        radius: 175 * aoe,
        life: 4.2,
        maxLife: 4.2,
        tickTimer: 0,
        dmg: dmgBase * 0.85,
      });
      game.vfx.spawnRing(zx, zy, { startR: 15, endR: 185 * aoe, color: '#38bdf8', duration: 0.45 });
      game.vfx.spawnBanner(zx, zy - 30, '🌀 深海漩涡!', '#38bdf8');
    } else if (slot === 'r') {
      // 吞海巨鲸 · 深海降临!
      const count = p.doubleWhale ? 2 : 1;
      game.vfx.flashScreen('#38bdf8', 0.34);
      game.vfx.spawnBanner(p.x, p.y - 45, '🐋 吞海巨鲸 · 深海降临!', '#7dd3fc');
      for (let i = 0; i < count; i++) {
        const dir = i === 0 ? 1 : -1;
        const sy = p.y + (i === 0 ? 50 : -50);
        const startX = dir > 0 ? game.camera.x - 110 : game.camera.x + game.width + 110;
        const endX = dir > 0 ? game.camera.x + game.width + 110 : game.camera.x - 110;
        game.vfx.spawnSpectralWhale(startX, sy, endX, sy, '#38bdf8', '#f472b6');
      }
      game.vfx.spawnRing(p.x, p.y, { startR: 25, endR: 480 * aoe, color: '#38bdf8', fill: '#0ea5e9', lineWidth: 7, duration: 0.85 });
      game.vfx.spawnParticles(p.x, p.y, { count: 70, color: '#38bdf8', secondaryColor: '#f472b6', speedMax: 420, shape: 'petal' });
      p.feastTimer = Math.max(p.feastTimer || 0, 5.5);
      for (const e of game.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 680 * aoe + e.radius) {
          game.damageEnemy(e, dmgBase * (p.doubleWhale ? 6.8 : 5.2), { forceCrit: true, heavy: true, skill: true });
          e.slowTimer = Math.max(e.slowTimer, 3.0);
        }
      }
    }
    return true;
  }

  // ---------------- 03 Gemini 安卓猫 ----------------
  if (cid === 'gemini') {
    if (slot === 'q') {
      // 量子穿梭
      const sx = p.x;
      const sy = p.y;
      const dist = 250 * aoe;
      const tx = Math.max(game.arena.left + 26, Math.min(game.arena.right - 26, p.x + Math.cos(aimAngle) * dist));
      const ty = Math.max(game.arena.top + 26, Math.min(game.arena.bottom - 26, p.y + Math.sin(aimAngle) * dist));
      p.invuln = Math.max(p.invuln, 0.35);
      game.vfx.spawnAfterimage(sx, sy, game.assets.get('sprite:gemini'), '#22d3ee', p.flipX, 60, 0.55);
      game.vfx.spawnLightning(sx, sy, tx, ty, { color: '#22d3ee', duration: 0.35, width: 4, jagged: 22 });
      p.x = tx;
      p.y = ty;
      if (game.world) game.world.resolveCircleCollision(p, 1.0);
      const boomR = 165 * aoe;
      game.vfx.spawnRing(sx, sy, { startR: 12, endR: boomR, color: '#818cf8', duration: 0.38 });
      game.vfx.spawnRing(tx, ty, { startR: 12, endR: boomR * 0.85, color: '#22d3ee', duration: 0.34 });
      for (const e of game.enemies) {
        if (Math.hypot(e.x - sx, e.y - sy) <= boomR + e.radius || Math.hypot(e.x - tx, e.y - ty) <= boomR * 0.85 + e.radius) {
          game.damageEnemy(e, dmgBase * 2.9, { heavy: true, skill: true });
        }
      }
    } else if (slot === 'e') {
      // 星穹矩阵网
      p.starnetTimer = 5.5;
      p.starnetNodes = p.megaStarnet ? 7 : 5;
      p.starnetDmg = dmgBase * 1.05;
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 185 * aoe, color: '#22d3ee', duration: 0.45, runes: true });
      game.vfx.spawnBanner(p.x, p.y - 36, '🕸️ 星穹矩阵网展开!', '#22d3ee');
    } else if (slot === 'r') {
      // 银河创世!
      const rad = 360 * aoe;
      game.vfx.flashScreen('#22d3ee', 0.32);
      game.vfx.spawnGalaxy(p.x, p.y, rad, 4.5);
      game.vfx.spawnBanner(p.x, p.y - 46, '🌌 银河创世 · 星穹流星雨!', '#a5f3fc');
      game.scheduledEvents.push({
        type: 'meteor_shower',
        cx: p.x,
        cy: p.y,
        radius: rad,
        remaining: p.megaStarnet ? 24 : 14,
        interval: p.megaStarnet ? 0.16 : 0.25,
        timer: 0.05,
        dmg: dmgBase * 2.4,
      });
    }
    return true;
  }

  // ---------------- 04 Grok 赛博魔丸 ----------------
  if (cid === 'grok') {
    if (slot === 'q') {
      // 无尽血闪 — multi-target crimson blink slash
      const hits = p.bloodOverdrive ? 7 : 4;
      const candidates = game.enemies
        .filter((e) => Math.hypot(e.x - p.x, e.y - p.y) <= 440 * aoe)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      p.invuln = Math.max(p.invuln, 0.45);
      let prevX = p.x;
      let prevY = p.y;
      if (candidates.length === 0) {
        const tx = Math.max(game.arena.left + 30, Math.min(game.arena.right - 30, p.x + Math.cos(aimAngle) * 210));
        const ty = Math.max(game.arena.top + 30, Math.min(game.arena.bottom - 30, p.y + Math.sin(aimAngle) * 210));
        game.vfx.spawnBeam(prevX, prevY, tx, ty, { color: '#f43f5e', coreColor: '#ffe4e6', width: 22, duration: 0.3 });
        p.x = tx;
        p.y = ty;
      } else {
        for (let i = 0; i < hits; i++) {
          const target = candidates[i % candidates.length];
          if (!target || target.hp <= 0) continue;
          game.vfx.spawnAfterimage(prevX, prevY, game.assets.get('sprite:grok'), '#f43f5e', p.flipX, 58, 0.36);
          game.vfx.spawnBeam(prevX, prevY, target.x, target.y, { color: '#f43f5e', coreColor: '#ffffff', width: 18, duration: 0.28 });
          game.vfx.spawnParticles(target.x, target.y, { count: 14, color: '#f43f5e', secondaryColor: '#fde047', speedMax: 260, shape: 'star' });
          game.damageEnemy(target, dmgBase * 1.9, { forceCrit: i === hits - 1, heavy: true, skill: true });
          prevX = target.x + (Math.random() - 0.5) * 32;
          prevY = target.y + (Math.random() - 0.5) * 32;
        }
        p.x = Math.max(game.arena.left + 30, Math.min(game.arena.right - 30, prevX));
        p.y = Math.max(game.arena.top + 30, Math.min(game.arena.bottom - 30, prevY));
      }
      p.resource = Math.min(100, p.resource + 18);
    } else if (slot === 'e') {
      // 反击 0.3秒 · 血盾
      p.parryTimer = 0.45;
      p.shield = Math.min(p.maxShield + 60, p.shield + 50);
      game.vfx.spawnRing(p.x, p.y, { startR: 18, endR: 92, color: '#fb7185', lineWidth: 5, duration: 0.45 });
      game.vfx.spawnBanner(p.x, p.y - 34, '🛡️ 血盾 · 反击架势!', '#fb7185');
    } else if (slot === 'r') {
      // 血月降临!
      const dur = p.bloodOverdrive ? 9.0 : 6.0;
      p.bloodMoonTimer = dur;
      p.resource = 100;
      game.vfx.activateBloodMoon(p.x, p.y, dur);
      game.vfx.flashScreen('#f43f5e', 0.38);
      game.vfx.spawnRing(p.x, p.y, { startR: 25, endR: 400 * aoe, color: '#f43f5e', fill: '#881337', lineWidth: 7, duration: 0.7, runes: true });
      game.vfx.spawnBanner(p.x, p.y - 46, '🩸 血月降临 · 互联网嘴替超频!', '#fb7185');
      for (const e of game.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 380 * aoe + e.radius) {
          game.damageEnemy(e, dmgBase * 4.5, { forceCrit: true, heavy: true, skill: true });
        }
      }
    }
    return true;
  }

  // ---------------- 05 Claude 克劳德大小姐 ----------------
  if (cid === 'claude') {
    if (slot === 'q') {
      // 秘典齐射 (7 homing golden pages)
      const count = 7;
      for (let i = 0; i < count; i++) {
        const ang = aimAngle + (i - (count - 1) / 2) * 0.21;
        game.spawnPlayerBullet({
          x: p.x + Math.cos(ang) * 20,
          y: p.y + Math.sin(ang) * 20,
          vx: Math.cos(ang) * 650,
          vy: Math.sin(ang) * 650,
          radius: 12,
          dmg: dmgBase * 1.35,
          color: '#fbbf24',
          secondary: '#34d399',
          pierce: 2 + p.pierce,
          life: 1.25,
          shape: 'page',
          homing: 4.5,
        });
      }
      grantClaudePages(game, 3);
      game.vfx.spawnParticles(p.x, p.y, { count: 20, color: '#fbbf24', secondaryColor: '#34d399', speedMax: 220, shape: 'page' });
    } else if (slot === 'e') {
      // 秋日茶会结界
      game.vfx.zones.push({
        kind: 'sanctuary',
        x: p.x,
        y: p.y,
        radius: 195 * aoe,
        life: 5.5,
        maxLife: 5.5,
        tickTimer: 0,
        dmg: dmgBase * 0.9,
      });
      const heal = Math.round(p.maxHp * 0.14);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      game.vfx.spawnDamageNumber(p.x, p.y - 24, heal, { heal: true, fb: game.feedback });
      grantClaudePages(game, 2);
      game.vfx.spawnBanner(p.x, p.y - 40, '🍵 秋日茶会结界!', '#fbbf24');
    } else if (slot === 'r') {
      // 绝对领域 · 宪法封禁!
      const rad = 440 * aoe;
      const seals = p.claudeSeals || 0;
      game.vfx.flashScreen('#fbbf24', 0.35);
      game.vfx.spawnRing(p.x, p.y, { startR: 35, endR: rad, color: '#fbbf24', fill: '#34d399', lineWidth: 8, duration: 0.9, runes: true });
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: rad * 0.72, color: '#34d399', lineWidth: 5, duration: 0.75, runes: true });
      game.vfx.spawnParticles(p.x, p.y, { count: 80, color: '#fbbf24', secondaryColor: '#34d399', speedMax: 420, sizeMax: 7, shape: 'page' });
      game.vfx.spawnBanner(p.x, p.y - 48, `⚖️ 绝对领域 · 封禁 (${seals} 印记共鸣)!`, '#fde047');
      // Shatter ALL enemy bullets on screen!
      for (const b of game.enemyBullets) {
        game.vfx.spawnParticles(b.x, b.y, { count: 3, color: '#fbbf24', speedMax: 120, sizeMax: 3.5 });
      }
      game.enemyBullets.length = 0;
      const totalMult = 4.8 + seals * 0.95;
      for (const e of game.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.radius) {
          game.damageEnemy(e, dmgBase * totalMult, { forceCrit: true, heavy: true, skill: true });
          e.slowTimer = Math.max(e.slowTimer, e.isBoss ? 2.5 : 4.2);
          if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer || 0, 1.8);
        }
      }
      grantClaudePages(game, 4);
    }
    return true;
  }

  return false;
}
