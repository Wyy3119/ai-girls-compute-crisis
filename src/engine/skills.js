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
  if (p.anim) {
    p.anim.attackRecoil = 1.0;
    p.anim.attackAngle = aimAngle;
    p.anim.attackSwingDir = -(p.anim.attackSwingDir || 1);
  }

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
        ricochet: p.ricochet || 0,
        life: 0.9,
        shape: 'star',
      });
    }
    p.resource = Math.min(100, p.resource + 4);
  } else if (cid === 'deepseek') {
    const extraFeast = (p.feastTimer > 0 && p.dsLowCost > 0) ? 2 * p.dsLowCost : 0;
    const shots = 2 + totalShots + extraFeast;
    const spread = Math.min(0.18, 0.92 / Math.max(3, shots));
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
        ricochet: p.ricochet || 0,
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
        ricochet: p.ricochet || 0,
        life: 0.78,
        shape: 'prism',
      });
    }
    // Every 3rd attack (or every 2nd with 多模态高频共振 / 超武量子视界!): Multimodal Resonance chain wave!
    const resInterval = (p.gemFastRes > 0 || p.evoGemHorizon) ? 2 : 3;
    if (p.attackCounter % resInterval === 0) {
      game.spawnPlayerBullet({
        x: p.x,
        y: p.y,
        vx: Math.cos(aimAngle) * 760,
        vy: Math.sin(aimAngle) * 760,
        radius: p.evoGemHorizon ? 19 : 15,
        dmg: baseDmg * (p.evoGemHorizon ? 1.65 : 1.25),
        color: p.evoGemHorizon ? '#fde047' : '#a5f3fc',
        secondary: '#818cf8',
        pierce: (p.evoGemHorizon ? 5 : 3) + p.pierce,
        ricochet: p.ricochet || 0,
        life: 0.86,
        shape: 'wave',
        forceChain: true,
        chainJumps: (p.evoGemHorizon ? 6 : 3) + (p.gemFastRes || 0) * 2,
      });
    }
    p.resource = Math.min(100, p.resource + 5);
  } else if (cid === 'grok') {
    const spread = 0.22;
    const axeRad = 18 * (1 + 0.32 * (p.grokWideAxe || 0));
    const markChance = p.grokWideAxe > 0 ? Math.min(0.65, 0.35 * p.grokWideAxe) : 0;
    for (let i = 0; i < totalShots; i++) {
      const ang = aimAngle + (i - (totalShots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 24,
        y: p.y + Math.sin(ang) * 24,
        vx: Math.cos(ang) * 690,
        vy: Math.sin(ang) * 690,
        radius: axeRad,
        dmg: baseDmg * 1.12,
        color: '#f43f5e',
        secondary: '#fbbf24',
        pierce: 2 + p.pierce,
        ricochet: p.ricochet || 0,
        applyBloodMarkChance: markChance,
        life: 0.56,
        shape: 'crescent',
      });
    }
    // Grok 满怒狂潮: extra long-range crimson-gold slash wave when Blood Fury >= 60%!
    if (p.grokFuryAmp > 0 && p.resource >= 60) {
      game.spawnPlayerBullet({
        x: p.x + Math.cos(aimAngle) * 26,
        y: p.y + Math.sin(aimAngle) * 26,
        vx: Math.cos(aimAngle) * 880,
        vy: Math.sin(aimAngle) * 880,
        radius: 16,
        dmg: baseDmg * (0.95 + 0.3 * p.grokFuryAmp),
        color: '#fbbf24',
        secondary: '#f43f5e',
        pierce: 3 + p.pierce,
        ricochet: p.ricochet || 0,
        applyBloodMarkChance: Math.max(0.4, markChance),
        life: 0.88,
        shape: 'crescent',
      });
    }
    p.resource = Math.min(100, p.resource + 5);
  } else {
    // Claude: Homing Golden Pages (only primary page grants 1 page per volley to prevent multishot exploit)
    const shots = 1 + totalShots;
    const spread = 0.24;
    for (let i = 0; i < shots; i++) {
      const ang = aimAngle + (i - (shots - 1) / 2) * spread;
      game.spawnPlayerBullet({
        x: p.x + Math.cos(ang) * 20,
        y: p.y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 610,
        vy: Math.sin(ang) * 610,
        radius: 9,
        dmg: baseDmg * 0.74,
        color: '#fb923c',
        secondary: '#fbbf24',
        pierce: p.pierce,
        ricochet: p.ricochet || 0,
        splitCount: p.claudePageSplit || 0,
        life: 1.0,
        shape: 'page',
        homing: 3.1,
        grantPage: i === 0,
      });
    }
  }

  // Public Pool Upgrade: 微型奇点弹 — every 5th basic attack launches a pulling Gravity Singularity Orb!
  if (p.gravityShotLevel > 0 && p.attackCounter % 5 === 0) {
    game.spawnPlayerBullet({
      x: p.x + Math.cos(aimAngle) * 24,
      y: p.y + Math.sin(aimAngle) * 24,
      vx: Math.cos(aimAngle) * 380,
      vy: Math.sin(aimAngle) * 380,
      radius: 15,
      dmg: baseDmg * (1.85 + p.gravityShotLevel * 0.75),
      color: '#c084fc',
      secondary: '#38bdf8',
      pierce: 0,
      life: 1.35,
      shape: 'gravity',
      isGravityOrb: true,
      gravityLvl: p.gravityShotLevel,
    });
  }
}

export function grantClaudePages(game, count = 1) {
  const p = game.player;
  if (p.char.id !== 'claude') return;
  const maxSeals = p.claudeMaxSeals || 8;
  const mult = p.fastPages ? 1.5 : 1;
  p.claudePages = (p.claudePages || 0) + count * mult;
  while (p.claudePages >= 12) {
    p.claudePages -= 12;
    const prevSeals = p.claudeSeals || 0;
    p.claudeSeals = Math.min(maxSeals, prevSeals + 1);
    game.maxClaudeSeals = Math.max(game.maxClaudeSeals, p.claudeSeals);
    game.vfx.spawnRing(p.x, p.y, { startR: 15, endR: 145, color: '#fbbf24', duration: 0.45, runes: true });
    game.vfx.spawnBanner(
      p.x,
      p.y - 36,
      p.claudeSeals >= maxSeals ? `典籍满印 · 印记 ×${p.claudeSeals} (MAX)` : `典籍凝结 · 印记 ×${p.claudeSeals}`,
      '#fde047'
    );
    game.audio.playSkill('e');
    // Launch celebratory golden quill volley (10 quills + bullet clear pulse when 超武宪法圣典终章 unlocked!)
    const atk = game.getPlayerAttackPower() * (1 + p.claudeSeals * 0.08);
    const quillCount = p.evoClaudeCodex ? 10 : 6;
    if (p.evoClaudeCodex) {
      game.enemyBullets = game.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 270);
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 270, color: '#fde047', fill: '#fb923c', lineWidth: 6, duration: 0.48, runes: true });
    }
    for (let i = 0; i < quillCount; i++) {
      const ang = (i / quillCount) * Math.PI * 2;
      game.spawnPlayerBullet({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 630,
        vy: Math.sin(ang) * 630,
        radius: p.evoClaudeCodex ? 10 : 9,
        dmg: atk * (p.evoClaudeCodex ? 1.15 : 0.9),
        color: '#fde047',
        secondary: '#fb923c',
        pierce: p.evoClaudeCodex ? 2 : 1,
        life: 1.05,
        shape: 'page',
        homing: 4.5,
      });
    }
  }
  p.resource = Math.floor(p.claudePages);
}

export function castSkill(game, slot, aimAngle) {
  const p = game.player;
  if (p.cooldowns[slot] > 0) return false;

  const skill = p.char.skills[slot];
  const ultExtra = slot === 'r' ? (p.ultCdrBonus || 0) : 0;
  const cdrFactor = Math.max(0.28, 1 - p.cdr - ultExtra - (p.bloodMoonTimer > 0 ? 0.25 : 0));
  p.cooldowns[slot] = skill.cooldown * cdrFactor;
  if (slot === 'r' && p.ultAmpRelic) {
    p.ultAmpTimer = 5.0;
    game.vfx.spawnBanner(p.x, p.y - 68, '🌌 终极充能电池 · 5秒全伤 +35%!', '#c084fc');
  }
  // Public Pool Upgrade: 双发技能回响 (25%/45% chance on Q/E to refund 60% CD!)
  if ((slot === 'q' || slot === 'e') && p.skillEchoChance > 0 && Math.random() < Math.min(0.45, p.skillEchoChance + 0.03)) {
    p.cooldowns[slot] *= 0.4;
    game.vfx.spawnRing(p.x, p.y, { startR: 12, endR: 92, color: '#c084fc', duration: 0.32 });
    game.vfx.spawnBanner(p.x, p.y - 58, '🔁 技能回响 · 返还 60% 冷却!', '#c084fc');
  }
  game.audio.playSkill(slot);

  if (p.anim) {
    p.anim.skillPose = { type: slot, t: 0, dur: slot === 'r' ? 0.78 : 0.38 };
    p.anim.attackRecoil = 1.0;
    p.anim.attackAngle = aimAngle;
  }
  if (slot === 'r') {
    game.vfx.triggerCutIn(p.char, skill.fullName, game.getPlayerPortrait());
    game.vfx.triggerFeedback(game.feedback, { heavy: true, shake: 8.5, vibrateMs: 32, priority: 'event' });
    game.sayCharLine?.('ult', p, true);
  }

  const cid = p.char.id;
  const sealBonus = cid === 'claude' ? 1 + (p.claudeSeals || 0) * 0.08 : 1;
  const dmgBase = game.getPlayerAttackPower() * p.skillDmgMult * sealBonus;
  const aoe = p.aoeMult;

  game.setSkillShowcase(skill.fullName, p.char.outfit);

  // ---------------- 01 GPT 白龙娘 ----------------
  if (cid === 'gpt') {
    const overloaded = (p.gptOverloadTimer || 0) > 0;
    const ovMult = overloaded ? 1.5 : 1.0;
    const ovAoe = overloaded ? aoe * 1.32 : aoe;
    if (slot === 'q') {
      // Piercing Void Starlight Beam + E→Q Singularity Refraction Combo!
      const beamLen = 780 * ovAoe;
      const x2 = p.x + Math.cos(aimAngle) * beamLen;
      const y2 = p.y + Math.sin(aimAngle) * beamLen;
      game.vfx.spawnBeam(p.x, p.y, x2, y2, { color: overloaded ? '#fde047' : '#7dd3fc', coreColor: '#ffffff', width: 32 * ovAoe, duration: 0.36 });
      game.vfx.spawnBeam(p.x, p.y, x2, y2, { color: '#a78bfa', coreColor: '#e0f2fe', width: 16 * ovAoe, duration: 0.44 });
      game.vfx.spawnParticles(p.x + Math.cos(aimAngle) * 35, p.y + Math.sin(aimAngle) * 35, {
        count: 22, color: '#7dd3fc', secondaryColor: '#c4b5fd', speedMax: 260, shape: 'star',
      });
      const hitRadius = 42 * ovAoe;
      for (const e of game.enemies) {
        if (pointToSegmentDist(e.x, e.y, p.x, p.y, x2, y2) <= hitRadius + e.radius) {
          game.damageEnemy(e, dmgBase * (p.dragonTurbo ? 4.2 : 3.2) * ovMult, { forceCrit: overloaded, heavy: true, skill: true, color: '#7dd3fc' });
        }
      }
      // GPT Exclusive: 多头注意力光束 / 超武棱镜终焉死光
      if (p.gptMultiBeam > 0 || p.evoGptPrism) {
        const offsets = (p.gptMultiBeam >= 2 || p.evoGptPrism) ? [-0.30, -0.15, 0.15, 0.30] : [-0.21, 0.21];
        for (const off of offsets) {
          const sa = aimAngle + off;
          const sx2 = p.x + Math.cos(sa) * (beamLen * (p.evoGptPrism ? 0.96 : 0.85));
          const sy2 = p.y + Math.sin(sa) * (beamLen * (p.evoGptPrism ? 0.96 : 0.85));
          game.vfx.spawnBeam(p.x, p.y, sx2, sy2, { color: p.evoGptPrism ? '#fde047' : '#c4b5fd', coreColor: '#ffffff', width: (p.evoGptPrism ? 24 : 18) * ovAoe, duration: 0.34 });
          for (const e of game.enemies) {
            if (pointToSegmentDist(e.x, e.y, p.x, p.y, sx2, sy2) <= (p.evoGptPrism ? 34 : 28) * ovAoe + e.radius) {
              game.damageEnemy(e, dmgBase * (p.evoGptPrism ? 2.75 : 2.15) * ovMult, { forceCrit: overloaded || !!p.evoGptPrism, skill: true, color: '#fde047' });
            }
          }
        }
      }
      // E → Q Combo: Check if beam strikes or resonates with an active E Singularity Core!
      const coreIdx = game.vfx.zones.findIndex(
        (z) => z.kind === 'singularity' && (pointToSegmentDist(z.x, z.y, p.x, p.y, x2, y2) <= z.radius + 55 || Math.hypot(z.x - p.x, z.y - p.y) <= 280)
      );
      if (coreIdx !== -1) {
        const core = game.vfx.zones.splice(coreIdx, 1)[0];
        game.vfx.spawnRing(core.x, core.y, { startR: 18, endR: 260 * ovAoe, color: '#fde047', fill: '#a78bfa', lineWidth: 7, duration: 0.55, runes: true });
        if (p.gptRefractBonus > 0) {
          p.shield = Math.min(p.maxShield + 95, p.shield + 22 * p.gptRefractBonus);
          p.cooldowns.r = Math.max(0, p.cooldowns.r - 3 * p.gptRefractBonus);
          game.vfx.spawnBanner(core.x, core.y - 44, `⚡ 联动 · 折射折返 (+${22 * p.gptRefractBonus}盾 · R冷却-${3 * p.gptRefractBonus}s)!`, '#fde047');
        } else {
          game.vfx.spawnBanner(core.x, core.y - 44, '⚡ 联动 · 算力折射激光矩阵!', '#fde047');
        }
        game.audio.playParry();
        // Refract into 6 radial starlight laser beams!
        for (let k = 0; k < 6; k++) {
          const ra = aimAngle + (k / 6) * Math.PI * 2;
          const rx2 = core.x + Math.cos(ra) * 520;
          const ry2 = core.y + Math.sin(ra) * 520;
          game.vfx.spawnBeam(core.x, core.y, rx2, ry2, { color: '#c4b5fd', coreColor: '#ffffff', width: 20, duration: 0.34 });
          for (const e of game.enemies) {
            if (pointToSegmentDist(e.x, e.y, core.x, core.y, rx2, ry2) <= 32 + e.radius) {
              game.damageEnemy(e, dmgBase * 2.9 * ovMult, { forceCrit: true, heavy: true, skill: true, color: '#c4b5fd' });
            }
          }
        }
        // All Dragon Drones fire synchronized laser bursts!
        for (const dr of game.drones) {
          const dx = p.x + Math.cos(dr.angle) * 64;
          const dy = p.y + Math.sin(dr.angle) * 64;
          const t = game.findNearestEnemy(dx, dy, 540);
          if (t) {
            game.vfx.spawnBeam(dx, dy, t.x, t.y, { color: '#7dd3fc', coreColor: '#ffffff', width: 10, duration: 0.24 });
            game.damageEnemy(t, dmgBase * 1.4, { skill: true });
          }
        }
      }
      if (overloaded) p.gptOverloadTimer = Math.max(0, p.gptOverloadTimer - 2.2);
      game.spawnDragonDrones(1);
    } else if (slot === 'e') {
      // Arcane Compute Storm + temporary +28 shield + shatters nearby enemy bullets + drops Singularity Core!
      const radius = 225 * ovAoe;
      p.shield = Math.min(p.maxShield + 50, p.shield + 28);
      game.enemyBullets = game.enemyBullets.filter((b) => {
        if (Math.hypot(b.x - p.x, b.y - p.y) <= radius) {
          game.vfx.spawnParticles(b.x, b.y, { count: 3, color: '#7dd3fc', speedMax: 110, sizeMax: 3 });
          return false;
        }
        return true;
      });
      game.vfx.spawnRing(p.x, p.y, { startR: 25, endR: radius, color: '#a78bfa', fill: '#7dd3fc', lineWidth: 6, duration: 0.52, runes: true });
      game.vfx.spawnRing(p.x, p.y, { startR: 15, endR: radius * 0.72, color: '#7dd3fc', lineWidth: 4, duration: 0.42 });
      game.vfx.spawnParticles(p.x, p.y, { count: 42, color: '#a78bfa', secondaryColor: '#7dd3fc', speedMax: 340, shape: 'star' });
      const sx = p.x + Math.cos(aimAngle) * 115;
      const sy = p.y + Math.sin(aimAngle) * 115;
      game.vfx.zones.push({
        kind: 'singularity',
        x: Math.max(game.arena.left + 60, Math.min(game.arena.right - 60, sx)),
        y: Math.max(game.arena.top + 60, Math.min(game.arena.bottom - 60, sy)),
        radius: 56,
        life: 5.0,
        maxLife: 5.0,
      });
      for (const e of game.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= radius + e.radius) {
          game.damageEnemy(e, dmgBase * 2.8 * ovMult, { forceCrit: overloaded, heavy: true, skill: true });
          if (!e.isBoss) {
            const ang = angleTo(p.x, p.y, e.x, e.y);
            e.x += Math.cos(ang) * 40;
            e.y += Math.sin(ang) * 40;
          }
        }
      }
      if (overloaded) p.gptOverloadTimer = Math.max(0, p.gptOverloadTimer - 2.2);
      game.spawnDragonDrones(2 + (p.gptDroneBeam || 0));
    } else if (slot === 'r') {
      // 额度重置 · 超载审判! Refreshes Q/E + empowers next Q/E with Token Overload!
      p.cooldowns.q = 0;
      p.cooldowns.e = 0;
      p.gptOverloadTimer = 6.0;
      const healAmt = Math.round(p.maxHp * 0.25);
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      p.shield = Math.min(p.maxShield + 45, p.shield + 45);
      game.vfx.spawnDamageNumber(p.x, p.y - 25, healAmt, { heal: true, fb: game.feedback });
      game.vfx.spawnBanner(p.x, p.y - 45, '👑 额度重置 · Q/E 超载就绪!', '#fde047');
      game.vfx.flashScreen('#a78bfa', 0.36);
      const rad = 420 * aoe;
      game.vfx.spawnRing(p.x, p.y, { startR: 30, endR: rad, color: '#fde047', fill: '#a78bfa', lineWidth: 8, duration: 0.72, runes: true });
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: rad * 0.78, color: '#7dd3fc', lineWidth: 6, duration: 0.6, runes: true });
      game.vfx.spawnParticles(p.x, p.y, { count: 75, color: '#fde047', secondaryColor: '#7dd3fc', speedMax: 440, sizeMax: 7, shape: 'star' });
      game.spawnDragonDrones(6);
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
      // Tidal Sakura Dash + E→Q Whirlpool Surge Detonation!
      const dist = 250 * aoe;
      const sx = p.x;
      const sy = p.y;
      const tx = Math.max(game.arena.left + 26, Math.min(game.arena.right - 26, p.x + Math.cos(aimAngle) * dist));
      const ty = Math.max(game.arena.top + 26, Math.min(game.arena.bottom - 26, p.y + Math.sin(aimAngle) * dist));
      p.invuln = Math.max(p.invuln, 0.62);
      for (let s = 0; s < 5; s++) {
        const f = s / 5;
        game.vfx.spawnAfterimage(sx + (tx - sx) * f, sy + (ty - sy) * f, game.getPlayerSprite(), p.char.primaryColor, p.flipX, 66, 0.34);
      }
      p.x = tx;
      p.y = ty;
      if (game.world) game.world.resolveCircleCollision(p, 1.0);
      game.vfx.spawnBeam(sx, sy, tx, ty, { color: '#38bdf8', coreColor: '#fbcfe8', width: 42, duration: 0.32 });
      game.vfx.spawnParticles(tx, ty, { count: 32, color: '#38bdf8', secondaryColor: '#f472b6', speedMax: 290, shape: 'petal' });
      for (const e of game.enemies) {
        if (pointToSegmentDist(e.x, e.y, sx, sy, tx, ty) <= 68 * aoe + e.radius) {
          const wetCrit = p.dsWaveEcho > 0 && (e.wetTimer || 0) > 0;
          game.damageEnemy(e, dmgBase * 3.1, { forceCrit: wetCrit, heavy: true, skill: true });
          e.slowTimer = Math.max(e.slowTimer, 2.4);
          e.wetTimer = Math.max(e.wetTimer || 0, 6.0);
        }
      }
      // DeepSeek Exclusive: 樱潮破浪刃 — scatter 6 (or 8) homing sakura blades on arrival!
      if (p.dsWaveEcho > 0) {
        const bladeCount = p.dsWaveEcho >= 2 ? 8 : 6;
        for (let k = 0; k < bladeCount; k++) {
          const ba = aimAngle + (k / bladeCount) * Math.PI * 2;
          game.spawnPlayerBullet({
            x: tx, y: ty,
            vx: Math.cos(ba) * 610, vy: Math.sin(ba) * 610,
            radius: 11,
            dmg: dmgBase * (0.95 + 0.35 * p.dsWaveEcho),
            color: k % 2 === 0 ? '#f472b6' : '#38bdf8',
            secondary: '#e0f2fe',
            pierce: 1 + p.pierce,
            homing: 5.5,
            chill: 1.0,
            forceCritWet: true,
            life: 0.95,
            shape: 'wave',
          });
        }
      }
      // E → Q Combo: Dashing through or into an active Whirlpool detonates a massive Sakura-Hydro Nova!
      const wpIdx = game.vfx.zones.findIndex(
        (z) => z.kind === 'whirlpool' && pointToSegmentDist(z.x, z.y, sx, sy, tx, ty) <= z.radius + 45
      );
      if (wpIdx !== -1) {
        const wp = game.vfx.zones.splice(wpIdx, 1)[0];
        const boomR = wp.radius * 1.48;
        game.vfx.spawnRing(wp.x, wp.y, { startR: 20, endR: boomR, color: '#f472b6', fill: '#38bdf8', lineWidth: 8, duration: 0.58, runes: true });
        game.vfx.spawnParticles(wp.x, wp.y, { count: 55, color: '#38bdf8', secondaryColor: '#f472b6', speedMax: 390, sizeMax: 7, shape: 'petal' });
        game.vfx.spawnBanner(wp.x, wp.y - 46, '🌊 联动 · 潮汐破浪引爆! 回血+清弹', '#7dd3fc');
        game.audio.playParry();
        p.cooldowns.q *= 0.4;
        p.feastTimer = Math.max(p.feastTimer || 0, 6.0);
        const healAmt = Math.round(p.maxHp * 0.10);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        game.vfx.spawnDamageNumber(p.x, p.y - 28, healAmt, { heal: true, fb: game.feedback });
        game.enemyBullets = game.enemyBullets.filter((b) => Math.hypot(b.x - wp.x, b.y - wp.y) > boomR);
        for (const e of game.enemies) {
          if (Math.hypot(e.x - wp.x, e.y - wp.y) <= boomR + e.radius) {
            e.wetTimer = Math.max(e.wetTimer || 0, 7.0);
            game.damageEnemy(e, dmgBase * 4.4, { forceCrit: true, heavy: true, skill: true, color: '#38bdf8' });
          }
        }
      }
    } else if (slot === 'e') {
      // 深海漩涡 (applies 潮湿 Soaked mark for Q detonation & R double-damage!)
      const target = game.findNearestEnemy(p.x, p.y, 440);
      const zx = target ? target.x : p.x + Math.cos(aimAngle) * 190;
      const zy = target ? target.y : p.y + Math.sin(aimAngle) * 190;
      const vortexScale = 1 + 0.26 * (p.dsBigVortex || 0);
      const vortexLife = 4.6 + 1.6 * (p.dsBigVortex || 0);
      game.vfx.zones.push({
        kind: 'whirlpool',
        x: zx,
        y: zy,
        radius: 175 * aoe * vortexScale,
        life: vortexLife,
        maxLife: vortexLife,
        pullScale: 1 + 0.45 * (p.dsBigVortex || 0),
        tickTimer: 0,
        dmg: dmgBase * (0.85 + 0.2 * (p.dsBigVortex || 0)),
      });
      game.vfx.spawnRing(zx, zy, { startR: 15, endR: 185 * aoe * vortexScale, color: '#38bdf8', duration: 0.45 });
      game.vfx.spawnBanner(zx, zy - 30, '🌀 深海漩涡 · 用Q冲入引爆!', '#38bdf8');
    } else if (slot === 'r') {
      // 吞海巨鲸 · 深海降临! Bonus Sakura companion whale if 干饭加速 active + 2x execution vs 潮湿 targets!
      const isFeast = (p.feastTimer || 0) > 0;
      const count = (p.doubleWhale ? 2 : 1) + (isFeast ? 1 : 0);
      game.vfx.flashScreen('#38bdf8', 0.34);
      game.vfx.spawnBanner(
        p.x,
        p.y - 48,
        isFeast ? '🐋 联动 · 干饭双鲸吞海降临!' : '🐋 吞海巨鲸 · 深海降临!',
        isFeast ? '#f472b6' : '#7dd3fc'
      );
      for (let i = 0; i < count; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const sy = p.y + (i - (count - 1) / 2) * 75;
        const startX = dir > 0 ? game.camera.x - 110 : game.camera.x + game.width + 110;
        const endX = dir > 0 ? game.camera.x + game.width + 110 : game.camera.x - 110;
        game.vfx.spawnSpectralWhale(startX, sy, endX, sy, i % 2 === 1 ? '#f472b6' : '#38bdf8', '#e0f2fe');
      }
      game.vfx.spawnRing(p.x, p.y, { startR: 25, endR: 480 * aoe, color: '#38bdf8', fill: '#0ea5e9', lineWidth: 7, duration: 0.85 });
      game.vfx.spawnParticles(p.x, p.y, { count: 70, color: '#38bdf8', secondaryColor: '#f472b6', speedMax: 420, shape: 'petal' });
      p.feastTimer = Math.max(p.feastTimer || 0, 6.0);
      // Giant Tidal Whale sweeps away enemy bullets across its path!
      game.enemyBullets = game.enemyBullets.filter((b) => Math.abs(b.y - p.y) > 210 || Math.hypot(b.x - p.x, b.y - p.y) > 700);
      for (const e of game.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 680 * aoe + e.radius) {
          const soakedBonus = (e.wetTimer || 0) > 0 ? 1.65 : 1.0;
          game.damageEnemy(e, dmgBase * (p.doubleWhale ? 6.4 : 4.8) * soakedBonus, { forceCrit: true, heavy: true, skill: true });
          e.slowTimer = Math.max(e.slowTimer, 3.0);
        }
      }
    }
    return true;
  }

  // ---------------- 03 Gemini 安卓猫 ----------------
  if (cid === 'gemini') {
    if (slot === 'q') {
      // 量子穿梭 + drops Holo-Cat Anchor that links with E Starnet!
      const sx = p.x;
      const sy = p.y;
      const dist = 250 * aoe;
      const tx = Math.max(game.arena.left + 26, Math.min(game.arena.right - 26, p.x + Math.cos(aimAngle) * dist));
      const ty = Math.max(game.arena.top + 26, Math.min(game.arena.bottom - 26, p.y + Math.sin(aimAngle) * dist));
      p.invuln = Math.max(p.invuln, 0.55);
      p.shield = Math.min(p.maxShield + 65, p.shield + 14 + (p.gemBlinkHaste || 0) * 16);
      if (p.gemBlinkHaste > 0) p.gemHasteTimer = 3.5;
      game.vfx.spawnAfterimage(sx, sy, game.getPlayerSprite(), p.char.primaryColor, p.flipX, 72, 0.55);
      game.vfx.spawnLightning(sx, sy, tx, ty, { color: '#38bdf8', duration: 0.35, width: 4.5, jagged: 20 });
      p.x = tx;
      p.y = ty;
      if (game.world) game.world.resolveCircleCollision(p, 1.0);

      // Leave persistent Holo-Cat Anchor at origin (cap 2, or 3-4 with 三重猫猫锚点!)
      const maxAnchors = 2 + (p.gemAnchorCap || 0);
      const anchors = game.vfx.zones.filter((z) => z.kind === 'holo_anchor');
      if (anchors.length >= maxAnchors) {
        const oldest = anchors[0];
        const idx = game.vfx.zones.indexOf(oldest);
        if (idx !== -1) {
          game.vfx.zones.splice(idx, 1);
          if (p.gemAnchorCap > 0 && game.detonateHoloAnchor) game.detonateHoloAnchor(oldest);
        }
      }
      game.vfx.zones.push({ kind: 'holo_anchor', x: sx, y: sy, radius: 34, life: 5.5, maxLife: 5.5, tickTimer: 0, dmg: dmgBase * 1.15 });

      const boomR = 165 * aoe;
      game.vfx.spawnRing(sx, sy, { startR: 12, endR: boomR, color: '#a78bfa', duration: 0.38 });
      game.vfx.spawnRing(tx, ty, { startR: 12, endR: boomR * 0.85, color: '#38bdf8', duration: 0.34 });
      for (const e of game.enemies) {
        if (Math.hypot(e.x - sx, e.y - sy) <= boomR + e.radius || Math.hypot(e.x - tx, e.y - ty) <= boomR * 0.85 + e.radius) {
          game.damageEnemy(e, dmgBase * 2.9, { heavy: true, skill: true });
        }
      }
      // E → Q Instant Tether Burst if Starnet is already active!
      if (p.starnetTimer > 0) {
        game.vfx.spawnBeam(sx, sy, tx, ty, { color: '#a78bfa', coreColor: '#ffffff', width: 22, duration: 0.35 });
        game.vfx.spawnBanner(tx, ty - 42, '⚡ 联动 · 百万上下文光链切割!', '#c4b5fd');
        for (const e of game.enemies) {
          if (pointToSegmentDist(e.x, e.y, sx, sy, tx, ty) <= 44 + e.radius) {
            game.damageEnemy(e, dmgBase * 3.0, { forceCrit: true, heavy: true, skill: true });
          }
        }
      }
    } else if (slot === 'e') {
      // 星穹矩阵网 — grants +32 quantum shield, auto-intercepts bullets & links with Q Holo-Cat Anchors!
      p.starnetTimer = 6.2;
      p.starnetNodes = p.megaStarnet ? 7 : 5;
      p.starnetDmg = dmgBase * 1.1;
      p.shield = Math.min(p.maxShield + 55, p.shield + 32);
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 185 * aoe, color: '#a78bfa', duration: 0.45, runes: true });
      const anchors = game.vfx.zones.filter((z) => z.kind === 'holo_anchor');
      if (anchors.length > 0) {
        game.vfx.spawnBanner(p.x, p.y - 42, '⚡ 联动 · 全息锚点星网串联!', '#fde047');
        game.audio.playParry();
        for (const anc of anchors) {
          anc.life = Math.max(anc.life, 5.2);
          game.vfx.spawnBeam(anc.x, anc.y, p.x, p.y, { color: '#38bdf8', coreColor: '#ffffff', width: 20, duration: 0.36 });
          for (const e of game.enemies) {
            if (pointToSegmentDist(e.x, e.y, anc.x, anc.y, p.x, p.y) <= 42 + e.radius) {
              game.damageEnemy(e, dmgBase * 2.8, { forceCrit: true, heavy: true, skill: true });
            }
          }
        }
      } else {
        game.vfx.spawnBanner(p.x, p.y - 36, '🕸️ 星穹矩阵网展开!', '#38bdf8');
      }
    } else if (slot === 'r') {
      // 银河创世! If E Starnet is active -> Prism Refraction Bonus + extend Starnet +3s!
      const rad = 360 * aoe;
      const prismCombo = p.starnetTimer > 0;
      if (prismCombo) p.starnetTimer += 3.2;
      game.vfx.flashScreen('#a78bfa', 0.32);
      game.vfx.spawnGalaxy(p.x, p.y, rad, 4.5);
      game.vfx.spawnBanner(
        p.x,
        p.y - 46,
        prismCombo ? '🌌 联动 · 棱镜星网银河创世!' : '🌌 银河创世 · 星穹流星雨!',
        prismCombo ? '#fde047' : '#c4b5fd'
      );
      game.scheduledEvents.push({
        type: 'meteor_shower',
        cx: p.x,
        cy: p.y,
        radius: rad,
        remaining: (p.megaStarnet ? 24 : 14) + (prismCombo ? 6 : 0),
        interval: p.megaStarnet ? 0.16 : 0.23,
        timer: 0.05,
        dmg: dmgBase * (prismCombo ? 2.8 : 2.4),
        prismScatter: prismCombo,
      });
    }
    return true;
  }

  // ---------------- 04 Grok 赛博魔丸 (Q ↔ E ↔ R 深度联动!) ----------------
  if (cid === 'grok') {
    if (slot === 'q') {
      // 无尽血闪:
      // - Marks every hit enemy with 猩红「X 血印」 (detonatable by E!)
      // - If cast while E 血盾/反击锋芒 (grokCounterWindow > 0) is active: +2 hits, ALL crits, lifesteal, 50% CD refund on kill!
      const empowered = (p.grokCounterWindow || 0) > 0 || p.parryTimer > 0;
      const hits = (p.bloodOverdrive ? 7 : 4) + (empowered ? 2 : 0);
      const candidates = game.enemies
        .filter((e) => Math.hypot(e.x - p.x, e.y - p.y) <= (empowered ? 540 : 440) * aoe)
        .sort((a, b) => {
          // Prioritize enemies staggered/marked by E or nearest
          const scoreA = (a.bloodMarkTimer > 0 ? -150 : 0) + Math.hypot(a.x - p.x, a.y - p.y);
          const scoreB = (b.bloodMarkTimer > 0 ? -150 : 0) + Math.hypot(b.x - p.x, b.y - p.y);
          return scoreA - scoreB;
        });

      p.invuln = Math.max(p.invuln, 0.65);
      let prevX = p.x;
      let prevY = p.y;
      let killedAny = false;

      if (empowered) {
        p.grokCounterWindow = 0;
        game.vfx.spawnBanner(p.x, p.y - 46, '⚔️ 联动 · 血盾反杀无尽斩!', '#fde047');
        game.audio.playParry();
      }

      if (candidates.length === 0) {
        const tx = Math.max(game.arena.left + 30, Math.min(game.arena.right - 30, p.x + Math.cos(aimAngle) * 220));
        const ty = Math.max(game.arena.top + 30, Math.min(game.arena.bottom - 30, p.y + Math.sin(aimAngle) * 220));
        game.vfx.spawnBeam(prevX, prevY, tx, ty, { color: '#f43f5e', coreColor: '#fbbf24', width: 24, duration: 0.3 });
        p.x = tx;
        p.y = ty;
        if (game.world) game.world.resolveCircleCollision(p, 1.0);
      } else {
        for (let i = 0; i < hits; i++) {
          const target = candidates[i % candidates.length];
          if (!target || target.hp <= 0) continue;
          game.vfx.spawnAfterimage(prevX, prevY, game.getPlayerSprite(), p.char.primaryColor, p.flipX, 70, 0.38);
          game.vfx.spawnBeam(prevX, prevY, target.x, target.y, {
            color: empowered ? '#fbbf24' : '#f43f5e',
            coreColor: '#ffffff',
            width: empowered ? 22 : 18,
            duration: 0.3,
          });
          game.vfx.spawnParticles(target.x, target.y, { count: 16, color: '#f43f5e', secondaryColor: '#fbbf24', speedMax: 270, shape: 'star' });
          // Stamp crimson X Blood Mark on target (6s) for Q → E detonation!
          target.bloodMarkTimer = 6.5;
          const preHp = target.hp;
          game.damageEnemy(target, dmgBase * (empowered ? 2.45 : 1.9), {
            forceCrit: empowered || i === hits - 1,
            heavy: true,
            skill: true,
            color: empowered ? '#fde047' : '#fb7185',
          });
          if (preHp > 0 && target.hp <= 0) killedAny = true;
          if (empowered) {
            p.hp = Math.min(p.maxHp, p.hp + 8);
          }
          // R Blood Moon synergy: drop a crimson thunderbolt at each flash strike!
          if (p.bloodMoonTimer > 0) {
            game.vfx.spawnLightning(target.x, game.camera.y - 30, target.x, target.y, { color: '#f43f5e', duration: 0.25, width: 4 });
            game.damageEnemy(target, dmgBase * 1.15, { forceCrit: true, skill: true, noChain: true });
          }
          prevX = target.x + (Math.random() - 0.5) * 32;
          prevY = target.y + (Math.random() - 0.5) * 32;
        }
        p.x = Math.max(game.arena.left + 30, Math.min(game.arena.right - 30, prevX));
        p.y = Math.max(game.arena.top + 30, Math.min(game.arena.bottom - 30, prevY));
        if (game.world) game.world.resolveCircleCollision(p, 1.0);
      }
      if (empowered && killedAny) {
        p.cooldowns.q *= 0.5;
        game.vfx.spawnBanner(p.x, p.y - 68, '🩸 处决成功 · Q冷却-50%!', '#fb7185');
      }
      p.resource = Math.min(100, p.resource + 20);
    } else if (slot === 'e') {
      // 反击 0.3秒 · 血盾 + Q→E 血印引爆!
      p.parryTimer = p.grokProParry > 0 ? 0.68 + (p.grokProParry - 1) * 0.14 : 0.48;
      p.grokCounterWindow = 4.2; // Enables E → Q empowered execution!
      p.shield = Math.min(p.maxShield + 65, p.shield + 50);
      game.vfx.spawnRing(p.x, p.y, { startR: 18, endR: 120, color: '#fb7185', lineWidth: 5, duration: 0.45 });

      // Q → E Combo: Detonate ALL crimson X Blood Marks on the battlefield!
      const marked = game.enemies.filter((e) => e.hp > 0 && (e.bloodMarkTimer || 0) > 0);
      if (marked.length > 0) {
        game.audio.playParry();
        game.vfx.flashScreen('#f43f5e', 0.24);
        game.vfx.spawnBanner(p.x, p.y - 44, `💥 联动 · 引爆 ${marked.length} 枚X血印! (Q强化就绪)`, '#fde047');
        for (const m of marked) {
          m.bloodMarkTimer = 0;
          game.vfx.spawnRing(m.x, m.y, { startR: 10, endR: 115 * aoe, color: '#f43f5e', fill: '#fbbf24', lineWidth: 6, duration: 0.42 });
          game.vfx.spawnBeam(m.x - 28, m.y - 28, m.x + 28, m.y + 28, { color: '#fbbf24', coreColor: '#ffffff', width: 10, duration: 0.28 });
          game.vfx.spawnBeam(m.x + 28, m.y - 28, m.x - 28, m.y + 28, { color: '#f43f5e', coreColor: '#ffffff', width: 10, duration: 0.28 });
          // AoE explosion around each marked target
          for (const near of game.enemies) {
            if (near.hp > 0 && Math.hypot(near.x - m.x, near.y - m.y) <= 115 * aoe + near.radius) {
              game.damageEnemy(near, dmgBase * 3.2, { forceCrit: true, heavy: true, skill: true, color: '#fbbf24' });
            }
          }
          p.hp = Math.min(p.maxHp, p.hp + 6);
          p.shield = Math.min(p.maxShield + 95, p.shield + 18);
          p.resource = Math.min(100, p.resource + 15);
        }
      } else {
        game.vfx.spawnBanner(p.x, p.y - 34, '🛡️ 血盾反击架势 · 接Q斩杀!', '#fb7185');
      }
    } else if (slot === 'r') {
      // 血月降临! Halves current Q & E CDs + stamps X Blood Marks on nearby enemies!
      const dur = p.bloodOverdrive ? 9.0 : 6.5;
      p.bloodMoonTimer = dur;
      p.grokCounterWindow = Math.max(p.grokCounterWindow || 0, 5.0);
      p.cooldowns.q *= 0.4;
      p.cooldowns.e *= 0.4;
      p.resource = 100;
      game.vfx.activateBloodMoon(p.x, p.y, dur);
      game.vfx.flashScreen('#f43f5e', 0.38);
      game.vfx.spawnRing(p.x, p.y, { startR: 25, endR: 400 * aoe, color: '#f43f5e', fill: '#881337', lineWidth: 7, duration: 0.7, runes: true });
      game.vfx.spawnBanner(p.x, p.y - 46, '🩸 血月降临 · 全场挂X血印 & Q/E极速!', '#fb7185');
      for (const e of game.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 420 * aoe + e.radius) {
          e.bloodMarkTimer = 7.5;
          game.damageEnemy(e, dmgBase * 4.5, { forceCrit: true, heavy: true, skill: true });
        }
      }
    }
    return true;
  }

  // ---------------- 05 Claude 克劳德大小姐 ----------------
  if (cid === 'claude') {
    const activeSanctuary = game.vfx.zones.find((z) => z.kind === 'sanctuary');
    const insideSanctuary = activeSanctuary && Math.hypot(p.x - activeSanctuary.x, p.y - activeSanctuary.y) <= activeSanctuary.radius + 35;

    if (slot === 'q') {
      // 秘典齐射 + E→Q 结界速读审阅! (Standing inside Tea Sanctuary doubles pages 7→12 + applies 违规待审 +25% vuln!)
      const count = insideSanctuary ? 12 : 7;
      for (let i = 0; i < count; i++) {
        const ang = aimAngle + (i - (count - 1) / 2) * (insideSanctuary ? 0.16 : 0.21);
        game.spawnPlayerBullet({
          x: p.x + Math.cos(ang) * 20,
          y: p.y + Math.sin(ang) * 20,
          vx: Math.cos(ang) * 670,
          vy: Math.sin(ang) * 670,
          radius: 12,
          dmg: dmgBase * (insideSanctuary ? 1.55 : 1.35),
          color: insideSanctuary ? '#fde047' : '#fb923c',
          secondary: '#fbbf24',
          pierce: (insideSanctuary ? 3 : 2) + p.pierce,
          life: 1.3,
          shape: 'page',
          homing: 4.8,
          applyAudit: true,
        });
      }
      grantClaudePages(game, insideSanctuary ? 5 : 3);
      if (insideSanctuary) {
        game.vfx.spawnBanner(p.x, p.y - 42, '📖 联动 · 茶会结界速读 (12金页 + 违规易伤)!', '#fde047');
        game.audio.playParry();
      }
      game.vfx.spawnParticles(p.x, p.y, { count: insideSanctuary ? 32 : 20, color: '#fb923c', secondaryColor: '#fde047', speedMax: 240, shape: 'page' });
    } else if (slot === 'e') {
      // 秋日茶会结界
      game.vfx.zones.push({
        kind: 'sanctuary',
        x: p.x,
        y: p.y,
        radius: 205 * aoe,
        life: 6.0,
        maxLife: 6.0,
        tickTimer: 0,
        dmg: dmgBase * 0.95,
      });
      const heal = Math.round(p.maxHp * 0.08);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      game.vfx.spawnDamageNumber(p.x, p.y - 24, heal, { heal: true, fb: game.feedback });
      grantClaudePages(game, 2);
      game.vfx.spawnBanner(p.x, p.y - 40, '🍵 秋日茶会结界 · 圈内放Q翻倍!', '#fbbf24');
    } else if (slot === 'r') {
      // 绝对领域 · 宪法封禁! Balanced seal multiplier (0.45/seal) + scoped bullet clear inside domain!
      const merged = !!activeSanctuary;
      const rad = (merged ? 500 : 420) * aoe;
      const seals = p.claudeSeals || 0;
      game.vfx.flashScreen('#fbbf24', 0.35);
      game.vfx.spawnRing(p.x, p.y, { startR: 35, endR: rad, color: '#fbbf24', fill: '#fb923c', lineWidth: 8, duration: 0.9, runes: true });
      game.vfx.spawnRing(p.x, p.y, { startR: 20, endR: rad * 0.72, color: '#fde047', lineWidth: 5, duration: 0.75, runes: true });
      game.vfx.spawnParticles(p.x, p.y, { count: 80, color: '#fb923c', secondaryColor: '#fde047', speedMax: 420, sizeMax: 7, shape: 'page' });
      game.vfx.spawnBanner(
        p.x,
        p.y - 48,
        merged ? `⚖️ 联动 · 双层圣典裁决 (${seals}印记)!` : `⚖️ 绝对领域 · 封禁 (${seals}印记共鸣)!`,
        '#fde047'
      );
      // Clear enemy bullets within the Golden Domain radius
      game.enemyBullets = game.enemyBullets.filter((b) => {
        if (Math.hypot(b.x - p.x, b.y - p.y) <= rad) {
          game.vfx.spawnParticles(b.x, b.y, { count: 3, color: '#fbbf24', speedMax: 120, sizeMax: 3.5 });
          return false;
        }
        return true;
      });
      const totalMult = (merged ? 5.2 : 4.4) + seals * 0.45;
      for (const e of game.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.radius) {
          const auditMult = (e.auditTimer || 0) > 0 ? 1.35 : 1.0;
          e.auditTimer = 0;
          game.damageEnemy(e, dmgBase * totalMult * auditMult, { forceCrit: true, heavy: true, skill: true });
          e.slowTimer = Math.max(e.slowTimer, e.isBoss ? 2.2 : 3.6);
          if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer || 0, 1.5);
        }
      }
      if (seals >= 2) {
        p.cooldowns.r *= 0.8;
        p.shield = Math.max(p.shield, p.maxShield + 35);
      }
      grantClaudePages(game, 3);
    }
    return true;
  }

  return false;
}
