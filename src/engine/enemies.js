const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export function createEnemy(type, x, y, stage, difficultyScale = 1, dmgScale = 1) {
  const palette = stage.enemyPalette;
  const defs = {
    swarmer: { name: '异常体', hp: 96, speed: 142, radius: 16, dmg: 16, exp: 7, gold: 2, color: palette[0] },
    charger: { name: '冲锋节点', hp: 165, speed: 126, radius: 19, dmg: 24, exp: 11, gold: 3, color: palette[1] },
    shooter: { name: '脉冲发射器', hp: 142, speed: 96, radius: 18, dmg: 19, exp: 12, gold: 4, color: palette[2] },
    sniper: { name: '狙击激光塔', hp: 132, speed: 78, radius: 19, dmg: 30, exp: 15, gold: 5, color: '#fb7185' },
    bomber: { name: '算力轰炸机', hp: 175, speed: 88, radius: 22, dmg: 26, exp: 15, gold: 5, color: '#fb923c' },
    tank: { name: '重甲缓存', hp: 420, speed: 78, radius: 27, dmg: 28, exp: 24, gold: 7, color: palette[0] },
    splitter: { name: '裂变张量', hp: 195, speed: 115, radius: 21, dmg: 20, exp: 14, gold: 4, color: palette[1] },
    mini: { name: '张量碎片', hp: 62, speed: 180, radius: 12, dmg: 13, exp: 4, gold: 1, color: palette[2] },
    elite: {
      name: stage.eliteName,
      hp: 1250,
      speed: 132,
      radius: 31,
      dmg: 32,
      exp: 60,
      gold: 20,
      color: stage.accentColor,
      isElite: true,
    },
  };
  const d = defs[type] || defs.swarmer;
  const maxHp = Math.round(d.hp * difficultyScale);
  return {
    id: Math.random().toString(36).slice(2, 9),
    type,
    name: d.name,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    speed: d.speed * (1 + Math.min(0.55, (difficultyScale - 1) * 0.14)),
    radius: d.radius,
    dmg: Math.round(d.dmg * (1 + (difficultyScale - 1) * 0.24) * dmgScale),
    exp: d.exp,
    gold: d.gold,
    color: d.color,
    accent: stage.accentColor,
    isElite: !!d.isElite,
    isBoss: false,
    hitFlash: 0,
    knockX: 0,
    knockY: 0,
    slowTimer: 0,
    stunTimer: 0,
    aiTimer: 0.9 + Math.random() * 1.2,
    chargeState: null,
    sniperState: null,
    rot: Math.random() * Math.PI * 2,
    animPhase: Math.random() * Math.PI * 2,
  };
}

export function createBoss(stage, tier = 1, x, y, modeCfg = { bossHp: 1, dmg: 1, bulletSpd: 1 }) {
  const b = stage.boss;
  // Upgraded, dramatic Boss HP + Breakable Compute Shield curve!
  const tierMult = tier === 1 ? 2.1 : tier === 2 ? 3.8 : 6.4 * Math.pow(1.45, Math.max(0, tier - 3));
  const maxHp = Math.round(b.baseHp * tierMult * (modeCfg.bossHp || 1));
  const maxShield = Math.round(maxHp * 0.30);
  const tierLabel = ROMAN[Math.min(ROMAN.length - 1, tier - 1)];
  return {
    id: `boss_${stage.id}_${tier}`,
    type: 'boss',
    stageId: stage.id,
    name: `${b.name} · ${tierLabel}`,
    title: b.title || stage.name,
    tier,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    shield: maxShield,
    maxShield,
    staggerTimer: 0,
    speed: b.speed * (1.12 + (tier - 1) * 0.11),
    radius: b.radius,
    dmg: Math.round(34 * (1 + (tier - 1) * 0.28) * (modeCfg.dmg || 1)),
    exp: 170 * tier,
    gold: 80 * tier,
    color: b.color,
    accent: b.accent,
    isBoss: true,
    isElite: false,
    enraged: false,
    hitFlash: 0,
    knockX: 0,
    knockY: 0,
    slowTimer: 0,
    stunTimer: 0,
    patterns: b.patterns,
    patternIdx: 0,
    aiTimer: 1.55,
    summonCd: 2.0,
    activeAttack: null,
    rot: 0,
    animPhase: 0,
  };
}

export function updateEnemyAI(game, e, dt) {
  const p = (game.findNearestAlivePlayer && game.findNearestAlivePlayer(e.x, e.y)) || game.player;
  if (!p) return;
  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
  if (e.bloodMarkTimer > 0) e.bloodMarkTimer = Math.max(0, e.bloodMarkTimer - dt);
  if (e.wetTimer > 0) e.wetTimer = Math.max(0, e.wetTimer - dt);
  if (e.auditTimer > 0) {
    e.auditTimer = Math.max(0, e.auditTimer - dt);
    // Claude Exclusive: 红蓝批注灼烧 DOT
    if (p.claudeAuditDot > 0) {
      e.auditTick = (e.auditTick ?? 0.5) - dt;
      if (e.auditTick <= 0) {
        e.auditTick = 0.5;
        game.damageEnemy(e, game.getPlayerAttackPower() * (0.38 * p.claudeAuditDot), { noChain: true, color: '#fbbf24' });
        if (e.hp <= 0) return;
      }
    }
  }
  if (e.virusTimer > 0) {
    e.virusTimer = Math.max(0, e.virusTimer - dt);
    e.virusTick = (e.virusTick ?? 0.5) - dt;
    if (e.virusTick <= 0) {
      e.virusTick = 0.5;
      const vDmg = game.getPlayerAttackPower() * (0.28 * Math.max(1, p.virusLevel || 1));
      game.damageEnemy(e, vDmg, { noChain: true, color: '#4ade80' });
      game.vfx.spawnParticles(e.x, e.y, { count: 2, color: '#4ade80', speedMax: 75, sizeMax: 3.2 });
      if (e.hp <= 0) return;
    }
  }
  if (e.stunTimer > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    return;
  }

  let speedMult = e.slowTimer > 0 ? 0.56 : 1.0;
  if (e.auditTimer > 0 && p.claudeAuditDot > 0) speedMult = Math.min(speedMult, 0.34);
  const bSpd = game.difficultyCfg?.bulletSpd || 1;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  e.rot += dt * (e.isBoss ? 1.3 : 2.3);
  e.animPhase = (e.animPhase || 0) + dt * (e.type === 'swarmer' ? 11 : 7);

  // Decay hit knockback smoothly
  if (e.knockX || e.knockY) {
    e.x += e.knockX * dt;
    e.y += e.knockY * dt;
    e.knockX *= Math.exp(-12 * dt);
    e.knockY *= Math.exp(-12 * dt);
  }

  if (e.isBoss) {
    updateBossAI(game, e, dt, dist, ang, speedMult);
    return;
  }

  // Sniper lock-on railgun state
  if (e.sniperState) {
    e.sniperState.t -= dt;
    if (e.sniperState.t > 0.35) {
      e.sniperState.ang = ang; // Tracks early, locks final 0.35s so player can dodge!
    }
    if (e.sniperState.t <= 0) {
      const sa = e.sniperState.ang;
      game.spawnEnemyBullet(e.x, e.y, Math.cos(sa) * 620 * bSpd, Math.sin(sa) * 620 * bSpd, 8, e.dmg, '#fb7185');
      game.vfx.spawnBeam(e.x, e.y, e.x + Math.cos(sa) * 650, e.y + Math.sin(sa) * 650, {
        color: '#f43f5e', coreColor: '#ffe4e6', width: 9, duration: 0.16,
      });
      e.sniperState = null;
    }
    return;
  }

  // Charger lunge state
  if (e.chargeState) {
    e.chargeState.t -= dt;
    if (e.chargeState.phase === 'telegraph') {
      if (e.chargeState.t <= 0) {
        e.chargeState.phase = 'dash';
        e.chargeState.t = 0.36;
      }
      return;
    }
    e.x += Math.cos(e.chargeState.ang) * e.speed * 4.1 * dt;
    e.y += Math.sin(e.chargeState.ang) * e.speed * 4.1 * dt;
    if (e.chargeState.t <= 0) e.chargeState = null;
    if (game.world) game.world.resolveCircleCollision(e, 0.85);
    else clampToArena(e, game.arena);
    return;
  }

  if (e.type === 'sniper') {
    const desiredDist = 360;
    const moveDir = dist > desiredDist ? 1 : dist < 240 ? -0.8 : 0.15;
    e.x += Math.cos(ang) * moveDir * e.speed * speedMult * dt;
    e.y += Math.sin(ang) * moveDir * e.speed * speedMult * dt;
    e.aiTimer -= dt;
    if (e.aiTimer <= 0 && dist < 560) {
      e.aiTimer = 3.1;
      e.sniperState = { t: 1.05, ang };
    }
  } else if (e.type === 'bomber') {
    const desiredDist = 290;
    const moveDir = dist > desiredDist ? 1 : dist < 190 ? -0.6 : 0.2;
    e.x += (Math.cos(ang) * moveDir + Math.cos(ang + Math.PI / 2) * 0.45) * e.speed * speedMult * dt;
    e.y += (Math.sin(ang) * moveDir + Math.sin(ang + Math.PI / 2) * 0.45) * e.speed * speedMult * dt;
    e.aiTimer -= dt;
    if (e.aiTimer <= 0 && dist < 520) {
      e.aiTimer = 2.8;
      const move = game.input.getMoveVector();
      const tx = Math.max(game.arena.left + 70, Math.min(game.arena.right - 70, p.x + move.x * 110 + (Math.random() - 0.5) * 70));
      const ty = Math.max(game.arena.top + 70, Math.min(game.arena.bottom - 70, p.y + move.y * 110 + (Math.random() - 0.5) * 70));
      game.vfx.zones.push({ kind: 'bomb_warn', x: tx, y: ty, radius: 66, life: 1.1, maxLife: 1.1, dmg: e.dmg });
    }
  } else if (e.type === 'shooter' || (e.isElite && dist < 380)) {
    const desiredDist = e.isElite ? 220 : 260;
    const moveDir = dist > desiredDist ? 1 : dist < desiredDist - 55 ? -0.65 : 0.25;
    e.x += (Math.cos(ang) * moveDir + Math.cos(ang + Math.PI / 2) * 0.4) * e.speed * speedMult * dt;
    e.y += (Math.sin(ang) * moveDir + Math.sin(ang + Math.PI / 2) * 0.4) * e.speed * speedMult * dt;
    e.aiTimer -= dt;
    if (e.aiTimer <= 0) {
      e.aiTimer = e.isElite ? 1.45 : 1.85;
      const count = e.isElite ? 7 : (game.elapsed > 85 ? 3 : 1);
      const spd = (e.isElite ? 345 : 320) * bSpd;
      for (let i = 0; i < count; i++) {
        const a = ang + (i - (count - 1) / 2) * 0.22;
        game.spawnEnemyBullet(e.x, e.y, Math.cos(a) * spd, Math.sin(a) * spd, e.isElite ? 8 : 6.5, e.dmg, e.accent);
      }
    }
  } else if (e.type === 'charger') {
    e.x += Math.cos(ang) * e.speed * speedMult * dt;
    e.y += Math.sin(ang) * e.speed * speedMult * dt;
    e.aiTimer -= dt;
    if (e.aiTimer <= 0 && dist < 340) {
      e.aiTimer = 2.6;
      e.chargeState = { phase: 'telegraph', t: 0.42, ang };
    }
  } else {
    e.x += Math.cos(ang) * e.speed * speedMult * dt;
    e.y += Math.sin(ang) * e.speed * speedMult * dt;
  }

  if (!e.isBoss && game.world) {
    game.world.resolveCircleCollision(e, 0.85);
  } else {
    clampToArena(e, game.arena);
  }
}

function spawnBossSummonPortals(game, b, count = 8) {
  // Synchronized Tactical Formation Encirclement Ring (8-10 units in disciplined perimeter ring!)
  const stagePools = {
    void: ['swarmer', 'shooter', 'swarmer', 'splitter', 'swarmer', 'sniper', 'charger', 'tank'],
    deepsea: ['charger', 'shooter', 'swarmer', 'bomber', 'charger', 'shooter', 'swarmer', 'tank'],
    city: ['sniper', 'shooter', 'charger', 'swarmer', 'sniper', 'shooter', 'bomber', 'charger'],
    server: ['bomber', 'charger', 'swarmer', 'tank', 'bomber', 'charger', 'shooter', 'sniper'],
    forest: ['splitter', 'shooter', 'swarmer', 'charger', 'splitter', 'sniper', 'swarmer', 'tank'],
  };
  const pool = stagePools[b.stageId] || stagePools.void;
  game.bossWarnText = `⚔ ${b.name} 发动战阵包围召唤 (${count} 单位)!`;
  game.bossWarnTimer = 1.9;
  game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: b.radius + 280, color: b.accent, fill: b.color, lineWidth: 7, duration: 0.65, runes: true });
  game.vfx.spawnBeam(b.x, b.y - 420, b.x, b.y, { color: b.accent, coreColor: '#ffffff', width: 34, duration: 0.45 });
  game.audio.playSkill('e');
  const cx = game.bossArena?.active ? game.bossArena.x : b.x;
  const cy = game.bossArena?.active ? game.bossArena.y : b.y;
  const ringR = game.bossArena?.active ? Math.max(210, game.bossArena.radius - 75) : 290;
  const baseAng = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = baseAng + (i / count) * Math.PI * 2;
    const sx = Math.max(game.arena.left + 70, Math.min(game.arena.right - 70, cx + Math.cos(a) * ringR));
    const sy = Math.max(game.arena.top + 70, Math.min(game.arena.bottom - 70, cy + Math.sin(a) * ringR));
    const minionType = pool[i % pool.length];
    game.vfx.zones.push({
      kind: 'boss_summon_portal',
      x: sx,
      y: sy,
      radius: 40,
      life: 1.15 + (i % 2) * 0.16,
      maxLife: 1.15 + (i % 2) * 0.16,
      color: b.color,
      accent: b.accent,
      minionType,
    });
  }
}

function updateBossAI(game, b, dt, dist, ang, speedMult) {
  const bSpd = game.difficultyCfg?.bulletSpd || 1;
  if (b.summonCd > 0) b.summonCd = Math.max(0, b.summonCd - dt);

  // Overload Stagger State (after Compute Shield breaks: Boss pauses casting & takes 1.8x damage!)
  if (b.staggerTimer > 0) {
    b.staggerTimer = Math.max(0, b.staggerTimer - dt);
    if (Math.random() < dt * 10) {
      const a = Math.random() * Math.PI * 2;
      game.vfx.spawnLightning(b.x, b.y, b.x + Math.cos(a) * (b.radius + 32), b.y + Math.sin(a) * (b.radius + 32), {
        color: '#fde047', duration: 0.16, width: 2.2, jagged: 12,
      });
    }
    return;
  }

  // Check Phase 2 Enrage at 50% HP: dramatic shockwave + refreshed Phase-2 Shield + portal escort summon!
  if (!b.enraged && b.hp <= b.maxHp * 0.5) {
    b.enraged = true;
    b.shield = Math.round(b.maxHp * 0.24);
    b.maxShield = Math.max(b.maxShield || 1, b.shield);
    game.vfx.spawnRing(b.x, b.y, { startR: 30, endR: 420, color: '#f43f5e', fill: '#f43f5e', lineWidth: 9, duration: 0.78, runes: true });
    game.vfx.spawnRing(b.x, b.y, { startR: 18, endR: 280, color: '#fde047', lineWidth: 5, duration: 0.58 });
    game.vfx.spawnBanner(b.x, b.y - 84, `🔥 ${b.name} 狂暴二阶段 · 算力护盾重构!`, '#fb7185');
    game.vfx.flashScreen('#f43f5e', 0.24);
    game.audio.playBossWarn();
    game.vfx.triggerFeedback(game.feedback, { heavy: true, shake: 9.5, hitstop: 0.045, priority: 'event' });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 335 * bSpd, Math.sin(a) * 335 * bSpd, 8.5, b.dmg * 0.88, '#fb7185');
    }
    const existingMinions = game.enemies.filter((x) => !x.isBoss && x.hp > 0).length;
    if (existingMinions < 9) {
      spawnBossSummonPortals(game, b, 8);
    }
    // Tighten Boss Arena Lockdown in Phase 2 Desperation!
    if (game.bossArena?.active) {
      game.bossArena.targetRadius = Math.max(385, game.bossArena.radius - 85);
      game.audio.playArenaLock?.();
    }
  }

  // Handle active telegraph/firing attack
  if (b.activeAttack) {
    const atk = b.activeAttack;
    atk.t += dt;
    if (atk.kind === 'cross_laser' || atk.kind === 'void_prism_web') {
      const isPrism = atk.kind === 'void_prism_web';
      const warnDur = b.enraged ? 0.92 : 1.12;
      const fireDur = isPrism ? 1.35 : 0.95;
      if (atk.t >= warnDur && !atk.fired) {
        atk.fired = true;
        game.audio.playSkill('q');
        game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: b.radius + 135, color: isPrism ? '#c084fc' : '#fb7185', lineWidth: 6, duration: 0.42, runes: true });
        game.vfx.triggerFeedback(game.feedback, { heavy: true, shake: 7.8, priority: 'event' });
      }
      if (atk.fired) {
        const spinSpd = isPrism ? (b.enraged ? 0.68 : 0.48) : (b.enraged ? 0.56 : 0.34);
        atk.baseAngle += spinSpd * dt;
        const arms = isPrism ? (b.enraged ? 6 : 4) : (b.enraged ? 4 : 2);
        const targets = game.getAlivePlayers ? game.getAlivePlayers() : [game.player];
        for (let i = 0; i < arms; i++) {
          const a = atk.baseAngle + (i * Math.PI) / arms;
          const x1 = b.x - Math.cos(a) * 950;
          const y1 = b.y - Math.sin(a) * 950;
          const x2 = b.x + Math.cos(a) * 950;
          const y2 = b.y + Math.sin(a) * 950;
          for (const tp of targets) {
            if (distPointToSeg(tp.x, tp.y, x1, y1, x2, y2) <= 24) {
              game.damagePlayer(b.dmg * 1.18, b.x, b.y, tp);
            }
          }
        }
        // Prism web also emits sparkling void orbs while sweeping!
        if (isPrism) {
          atk.orbTick = (atk.orbTick || 0) - dt;
          if (atk.orbTick <= 0) {
            atk.orbTick = 0.28;
            for (let k = 0; k < arms; k++) {
              const oa = atk.baseAngle + (k * Math.PI * 2) / arms + Math.PI / arms;
              game.spawnEnemyBullet(b.x, b.y, Math.cos(oa) * 280 * bSpd, Math.sin(oa) * 280 * bSpd, 7.5, b.dmg * 0.78, '#a855f7');
            }
          }
        }
      }
      if (atk.t >= warnDur + fireDur) b.activeAttack = null;
      return;
    }

    if (atk.kind === 'phantom_blitz') {
      // Triple Blink-Dash Ambush leaving electric crimson trails & danmaku bursts!
      atk.stepT = (atk.stepT || 0) + dt;
      const tp = (game.findNearestAlivePlayer && game.findNearestAlivePlayer(b.x, b.y)) || game.player;
      if (atk.phase === 'warn') {
        if (atk.stepT >= (b.enraged ? 0.36 : 0.46)) {
          atk.phase = 'dash';
          atk.stepT = 0;
          atk.startX = b.x;
          atk.startY = b.y;
          const dashD = Math.min(360, Math.hypot(tp.x - b.x, tp.y - b.y) + 120);
          atk.endX = b.x + Math.cos(atk.ang) * dashD;
          atk.endY = b.y + Math.sin(atk.ang) * dashD;
          if (game.bossArena?.active) {
            const dxA = atk.endX - game.bossArena.x;
            const dyA = atk.endY - game.bossArena.y;
            const dA = Math.hypot(dxA, dyA) || 1;
            const lim = game.bossArena.radius - b.radius - 14;
            if (dA > lim) { atk.endX = game.bossArena.x + (dxA / dA) * lim; atk.endY = game.bossArena.y + (dyA / dA) * lim; }
          }
          game.audio.playDash();
          game.vfx.spawnBeam(atk.startX, atk.startY, atk.endX, atk.endY, { color: '#f43f5e', coreColor: '#ffffff', width: 32, duration: 0.35 });
        }
      } else {
        const f = Math.min(1, atk.stepT / 0.18);
        b.x = atk.startX + (atk.endX - atk.startX) * f;
        b.y = atk.startY + (atk.endY - atk.startY) * f;
        clampToArena(b, game.arena);
        if (f >= 1) {
          // Radial Danmaku burst at end of every blink!
          const cnt = b.enraged ? 14 : 10;
          for (let i = 0; i < cnt; i++) {
            const a = (i / cnt) * Math.PI * 2 + atk.left * 0.3;
            game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 320 * bSpd, Math.sin(a) * 320 * bSpd, 8.5, b.dmg * 0.85, '#f43f5e');
          }
          game.vfx.spawnRing(b.x, b.y, { startR: 20, endR: 165, color: '#fb7185', lineWidth: 6, duration: 0.35 });
          atk.left -= 1;
          if (atk.left <= 0) {
            b.activeAttack = null;
          } else {
            atk.phase = 'warn';
            atk.stepT = 0;
            atk.ang = Math.atan2(tp.y - b.y, tp.x - b.x);
          }
        }
      }
      return;
    }

    if (atk.kind === 'charge') {
      if (atk.t < 0.65) {
        return; // telegraphing
      }
      b.x += Math.cos(atk.ang) * b.speed * 5.4 * dt;
      b.y += Math.sin(atk.ang) * b.speed * 5.4 * dt;
      clampToArena(b, game.arena);
      if (Math.random() < 0.6) {
        game.vfx.spawnParticles(b.x, b.y, { count: 2, color: b.accent, secondaryColor: '#fb7185', speedMax: 160, shape: 'star' });
      }
      if (atk.t >= 1.2) {
        game.vfx.spawnRing(b.x, b.y, { startR: 20, endR: 210, color: b.accent, fill: b.color, lineWidth: 7, duration: 0.46, runes: true });
        game.audio.playHit(true, true);
        const cnt = b.enraged ? 18 : 12;
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 290 * bSpd, Math.sin(a) * 290 * bSpd, 8, b.dmg * 0.85, b.accent);
        }
        b.activeAttack = null;
      }
      return;
    }

    if (atk.kind === 'spiral_barrage') {
      atk.shotTimer -= dt;
      if (atk.shotTimer <= 0) {
        atk.shotTimer = b.enraged ? 0.10 : 0.13;
        atk.spin += 0.34;
        const arms = b.enraged ? 6 : 4;
        for (let i = 0; i < arms; i++) {
          const a = atk.spin + (i * Math.PI * 2) / arms;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 275 * bSpd, Math.sin(a) * 275 * bSpd, 7.5, b.dmg * 0.82, i % 2 === 0 ? b.color : b.accent);
        }
      }
      if (atk.t >= 2.25) b.activeAttack = null;
      return;
    }
  }

  // Gentle pursuit
  const moveSpeed = b.speed * speedMult * (b.enraged ? 1.22 : 1.0);
  if (dist > 150) {
    b.x += Math.cos(ang) * moveSpeed * dt;
    b.y += Math.sin(ang) * moveSpeed * dt;
  } else {
    b.x += Math.cos(ang + Math.PI / 2) * moveSpeed * 0.72 * dt;
    b.y += Math.sin(ang + Math.PI / 2) * moveSpeed * 0.72 * dt;
  }
  clampToArena(b, game.arena);

  b.aiTimer -= dt;
  if (b.aiTimer <= 0) {
    let pattern = b.patterns[b.patternIdx % b.patterns.length];
    b.patternIdx += 1;
    // Relentless, exciting Boss tempo (1.45s normal / 1.05s enraged!)
    b.aiTimer = b.enraged ? 1.05 : 1.48;

    // Smart formation summon: maintain a commanding Boss-led legion (8-10 units) without lag spam!
    if (pattern === 'boss_summon') {
      const minionCount = game.enemies.filter((x) => !x.isBoss && x.hp > 0).length;
      if (minionCount >= 10 || b.summonCd > 0) {
        pattern = b.patterns[b.patternIdx % b.patterns.length];
        b.patternIdx += 1;
      }
    }

    const tp = (game.findNearestAlivePlayer && game.findNearestAlivePlayer(b.x, b.y)) || game.player;

    if (pattern === 'boss_summon') {
      b.summonCd = b.enraged ? 10.5 : 13.5;
      spawnBossSummonPortals(game, b, b.enraged ? 10 : 8);
    } else if (pattern === 'phantom_blitz') {
      game.bossWarnText = '⚡ 绝影三连突袭预警!';
      game.bossWarnTimer = 1.5;
      b.activeAttack = { kind: 'phantom_blitz', phase: 'warn', t: 0, stepT: 0, ang, left: b.enraged ? 3 : 2 };
    } else if (pattern === 'void_prism_web') {
      game.bossWarnText = '虚空棱镜扫射预警!';
      game.bossWarnTimer = 1.7;
      b.activeAttack = { kind: 'void_prism_web', t: 0, baseAngle: ang, fired: false, orbTick: 0.1 };
      if (b.enraged) {
        // Phase 2 overlapping pressure: fire simultaneous radial bullet curtain!
        for (let k = 0; k < 14; k++) {
          const oa = ang + (k / 14) * Math.PI * 2;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(oa) * 260 * bSpd, Math.sin(oa) * 260 * bSpd, 8, b.dmg * 0.82, '#e879f9');
        }
      }
    } else if (pattern === 'void_singularity') {
      game.bossWarnText = '虚空奇点引力塌缩!';
      game.bossWarnTimer = 1.6;
      const sx = Math.max(game.arena.left + 120, Math.min(game.arena.right - 120, tp.x + (Math.random() - 0.5) * 140));
      const sy = Math.max(game.arena.top + 120, Math.min(game.arena.bottom - 120, tp.y + (Math.random() - 0.5) * 140));
      game.vfx.zones.push({
        kind: 'boss_singularity', x: sx, y: sy, radius: b.enraged ? 185 : 155,
        life: 3.6, maxLife: 3.6, dmg: b.dmg * 1.15, tickTimer: 0.4,
      });
      game.vfx.spawnRing(sx, sy, { startR: 180, endR: 18, color: '#a855f7', lineWidth: 5, duration: 0.55, runes: true });
    } else if (pattern === 'abyss_cyclones') {
      game.bossWarnText = '深渊旋转水龙卷来袭!';
      game.bossWarnTimer = 1.6;
      const cnt = b.enraged ? 3 : 2;
      for (let i = 0; i < cnt; i++) {
        const a = ang + ((i - (cnt - 1) / 2) * 1.05);
        game.vfx.zones.push({
          kind: 'boss_cyclone',
          x: b.x + Math.cos(a) * 85,
          y: b.y + Math.sin(a) * 85,
          vx: Math.cos(a) * 165,
          vy: Math.sin(a) * 165,
          curve: (i % 2 === 0 ? 1 : -1) * 0.72,
          radius: 74,
          life: 4.4,
          maxLife: 4.4,
          dmg: b.dmg * 0.92,
          tickTimer: 0.2,
        });
      }
      game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: 220, color: '#38bdf8', fill: '#0ea5e9', lineWidth: 6, duration: 0.45 });
    } else if (pattern === 'tidal_rings') {
      game.bossWarnText = '双旋深海潮汐环!';
      game.bossWarnTimer = 1.4;
      const cnt = b.enraged ? 22 : 16;
      for (let i = 0; i < cnt; i++) {
        const a = ang + (i / cnt) * Math.PI * 2;
        game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 330 * bSpd, Math.sin(a) * 330 * bSpd, 8.5, b.dmg * 0.9, '#38bdf8');
        if (i % 2 === 0) {
          const a2 = a + Math.PI / cnt;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(a2) * 235 * bSpd, Math.sin(a2) * 235 * bSpd, 8, b.dmg * 0.85, '#f472b6');
        }
      }
      game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: b.radius + 175, color: '#38bdf8', lineWidth: 6, duration: 0.45 });
      game.vfx.spawnRing(b.x, b.y, { startR: b.radius * 0.8, endR: b.radius + 130, color: '#f472b6', lineWidth: 4, duration: 0.38 });
    } else if (pattern === 'neon_laser_grid') {
      game.bossWarnText = '全息激光迷宫墙预警!';
      game.bossWarnTimer = 1.7;
      const horiz = Math.random() < 0.5;
      const lines = b.enraged ? 3 : 2;
      for (let i = 0; i < lines; i++) {
        const offset = (i - (lines - 1) / 2) * 165;
        const cx = Math.max(game.arena.left + 90, Math.min(game.arena.right - 90, tp.x + (horiz ? 0 : offset)));
        const cy = Math.max(game.arena.top + 90, Math.min(game.arena.bottom - 90, tp.y + (horiz ? offset : 0)));
        game.vfx.zones.push({
          kind: 'boss_laser_wall',
          x: cx,
          y: cy,
          ang: horiz ? 0 : Math.PI / 2,
          length: 760,
          gapPos: (Math.random() - 0.5) * 240,
          gapWidth: 118,
          life: 1.85,
          maxLife: 1.85,
          warnDur: 1.05,
          dmg: b.dmg * 1.2,
          fired: false,
        });
      }
    } else if (pattern === 'magma_pillars') {
      game.bossWarnText = '熔核喷发柱连锁引爆!';
      game.bossWarnTimer = 1.6;
      const count = b.enraged ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const d = i === 0 ? 15 : 105 + Math.random() * 140;
        const mx = Math.max(game.arena.left + 85, Math.min(game.arena.right - 85, tp.x + Math.cos(a) * d));
        const my = Math.max(game.arena.top + 85, Math.min(game.arena.bottom - 85, tp.y + Math.sin(a) * d));
        game.vfx.zones.push({
          kind: 'boss_magma',
          x: mx,
          y: my,
          radius: 78,
          life: 0.95 + i * 0.14,
          maxLife: 0.95 + i * 0.14,
          dmg: b.dmg * 1.22,
        });
      }
    } else if (pattern === 'vine_snare_ring') {
      game.bossWarnText = '翡翠藤蔓封锁圈 · 从金色缺口突围!';
      game.bossWarnTimer = 1.8;
      game.vfx.zones.push({
        kind: 'boss_vine_ring',
        x: tp.x,
        y: tp.y,
        startR: 265,
        endR: 120,
        radius: 265,
        gapAngle: Math.random() * Math.PI * 2,
        gapSpan: 0.68,
        life: 3.4,
        maxLife: 3.4,
        warnDur: 0.85,
        dmg: b.dmg * 1.05,
      });
      game.vfx.spawnRing(tp.x, tp.y, { startR: 270, endR: 250, color: '#34d399', lineWidth: 5, duration: 0.5, runes: true });
    } else if (pattern === 'petal_barrage') {
      game.bossWarnText = '圣林曼陀罗花弹幕!';
      game.bossWarnTimer = 1.5;
      const petals = b.enraged ? 24 : 18;
      for (let i = 0; i < petals; i++) {
        const a = ang + (i / petals) * Math.PI * 2;
        const waveSpd = (230 + Math.sin(i * 3) * 95) * bSpd;
        game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * waveSpd, Math.sin(a) * waveSpd, 8, b.dmg * 0.86, i % 2 === 0 ? '#34d399' : '#fbbf24');
      }
      game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: b.radius + 170, color: '#fbbf24', lineWidth: 6, duration: 0.45, runes: true });
    } else if (pattern === 'cross_laser') {
      game.bossWarnText = '交叉射线预警!';
      game.bossWarnTimer = 1.6;
      b.activeAttack = { kind: 'cross_laser', t: 0, baseAngle: ang, fired: false };
      if (b.enraged) {
        game.vfx.zones.push({ kind: 'slow_enemy', x: tp.x, y: tp.y, radius: 78, life: 5.0, maxLife: 5.0 });
      }
    } else if (pattern === 'bullet_ring') {
      const count = b.enraged ? 24 : 16;
      for (let i = 0; i < count; i++) {
        const a = ang + (i / count) * Math.PI * 2;
        game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 335 * bSpd, Math.sin(a) * 335 * bSpd, 8, b.dmg * 0.9, '#fb7185');
        if (b.enraged && i % 2 === 0) {
          const a2 = a + Math.PI / count;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(a2) * 245 * bSpd, Math.sin(a2) * 245 * bSpd, 7.5, b.dmg * 0.85, '#c084fc');
        }
      }
      game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: b.radius + 120, color: '#fb7185', duration: 0.35 });
    } else if (pattern === 'slow_zones') {
      game.bossWarnText = '减速力场展开!';
      game.bossWarnTimer = 1.5;
      const num = b.enraged ? 4 : 3;
      for (let i = 0; i < num; i++) {
        const zx = Math.max(game.arena.left + 90, Math.min(game.arena.right - 90, tp.x + (Math.random() - 0.5) * 280));
        const zy = Math.max(game.arena.top + 90, Math.min(game.arena.bottom - 90, tp.y + (Math.random() - 0.5) * 240));
        game.vfx.zones.push({ kind: 'slow_enemy', x: zx, y: zy, radius: 78, life: 6.0, maxLife: 6.0 });
      }
    } else if (pattern === 'bombardment') {
      game.bossWarnText = '高能饱和轰炸!';
      game.bossWarnTimer = 1.5;
      const num = b.enraged ? 7 : 5;
      for (let i = 0; i < num; i++) {
        const zx = Math.max(game.arena.left + 80, Math.min(game.arena.right - 80, tp.x + (Math.random() - 0.5) * 320));
        const zy = Math.max(game.arena.top + 80, Math.min(game.arena.bottom - 80, tp.y + (Math.random() - 0.5) * 260));
        game.vfx.zones.push({
          kind: 'bomb_warn',
          x: zx,
          y: zy,
          radius: 82,
          life: 1.05,
          maxLife: 1.05,
          dmg: b.dmg * 1.25,
        });
      }
    } else if (pattern === 'charge' || pattern === 'dash_burst') {
      game.bossWarnText = '狂暴冲锋预警!';
      game.bossWarnTimer = 1.2;
      b.activeAttack = { kind: 'charge', t: 0, ang };
    } else if (pattern === 'spiral_barrage') {
      game.bossWarnText = '螺旋弹幕风暴!';
      game.bossWarnTimer = 1.5;
      b.activeAttack = { kind: 'spiral_barrage', t: 0, spin: ang, shotTimer: 0.05 };
    }
  }
}

function clampToArena(e, arena) {
  const pad = e.radius + 8;
  e.x = Math.max(arena.left + pad, Math.min(arena.right - pad, e.x));
  e.y = Math.max(arena.top + pad, Math.min(arena.bottom - pad, e.y));
}

function distPointToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function renderEnemy(ctx, e, time, bossSprite = null) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Telegraph lines for chargers, snipers & boss attacks
  if (e.sniperState) {
    ctx.save();
    ctx.rotate(e.sniperState.ang);
    const locked = e.sniperState.t <= 0.35;
    ctx.strokeStyle = locked ? '#ffffff' : 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = locked ? 3 : 1.8;
    ctx.setLineDash(locked ? [] : [8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(660, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (e.chargeState && e.chargeState.phase === 'telegraph') {
    ctx.save();
    ctx.rotate(e.chargeState.ang);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.fillRect(0, -14, 240, 28);
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -14, 240, 28);
    ctx.restore();
  }

  if (e.isBoss && e.activeAttack) {
    const atk = e.activeAttack;
    if (atk.kind === 'cross_laser' || atk.kind === 'void_prism_web') {
      const isPrism = atk.kind === 'void_prism_web';
      const arms = isPrism ? (e.enraged ? 6 : 4) : (e.enraged ? 4 : 2);
      const outerCol = isPrism ? 'rgba(168, 85, 247, 0.72)' : 'rgba(244, 63, 94, 0.68)';
      const midCol = isPrism ? 'rgba(56, 189, 248, 0.85)' : 'rgba(251, 113, 133, 0.88)';
      for (let i = 0; i < arms; i++) {
        ctx.save();
        ctx.rotate(atk.baseAngle + (i * Math.PI) / arms);
        if (!atk.fired) {
          const pulse = 0.24 + 0.18 * Math.sin(time * 24);
          ctx.fillStyle = isPrism ? `rgba(168, 85, 247, ${pulse})` : `rgba(244, 63, 94, ${pulse})`;
          ctx.fillRect(-950, -20, 1900, 40);
          ctx.strokeStyle = isPrism ? '#e879f9' : '#fb7185';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([16, 10]);
          ctx.beginPath();
          ctx.moveTo(-950, -20); ctx.lineTo(950, -20);
          ctx.moveTo(-950, 20); ctx.lineTo(950, 20);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          const wobble = 1 + Math.sin(time * 36 + i) * 0.12;
          ctx.fillStyle = outerCol;
          ctx.fillRect(-950, -30 * wobble, 1900, 60 * wobble);
          ctx.fillStyle = midCol;
          ctx.fillRect(-950, -16 * wobble, 1900, 32 * wobble);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-950, -7, 1900, 14);
        }
        ctx.restore();
      }
    } else if (atk.kind === 'phantom_blitz' && atk.phase === 'warn') {
      ctx.save();
      ctx.rotate(atk.ang);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.30)';
      ctx.fillRect(0, -34, 380, 68);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 8]);
      ctx.strokeRect(0, -34, 380, 68);
      ctx.setLineDash([]);
      ctx.restore();
    } else if (atk.kind === 'charge' && atk.t < 0.65) {
      ctx.save();
      ctx.rotate(atk.ang);
      const pulse = 0.22 + 0.14 * Math.sin(time * 22);
      ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.fillRect(0, -e.radius * 0.9, 560, e.radius * 1.8);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.8;
      ctx.strokeRect(0, -e.radius * 0.9, 560, e.radius * 1.8);
      // Animated directional warning chevrons along charge lane
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 3;
      const shift = (time * 340) % 90;
      for (let x = 40 + shift; x < 520; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x - 16, -22); ctx.lineTo(x + 8, 0); ctx.lineTo(x - 16, 22);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, e.radius * 0.72, e.radius * 0.92, e.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.isBoss) {
    renderAnimatedBoss(ctx, e, time, bossSprite);
  } else {
    renderRegularEnemy(ctx, e, time);
  }

  // Slow frost tint ring
  if (e.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Synergy Status Marks: Grok X-Blood Mark, DeepSeek Soaked, Claude Audit Vuln!
  if (e.bloodMarkTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 3;
    const ms = Math.min(18, e.radius * 0.72);
    ctx.beginPath();
    ctx.moveTo(-ms, -ms); ctx.lineTo(ms, ms);
    ctx.moveTo(ms, -ms); ctx.lineTo(-ms, ms);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  if (e.wetTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (e.auditTimer > 0) {
    ctx.save();
    ctx.rotate(time * 2.5);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(-e.radius * 0.85, -e.radius * 0.85, e.radius * 1.7, e.radius * 1.7);
    ctx.restore();
  }
  if (e.virusTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 6, time * 3, time * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#4ade80';
    for (let k = 0; k < 3; k++) {
      const a = time * 4 + k * 2.1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (e.radius + 4), Math.sin(a) * (e.radius + 4), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Mini HP bar for damaged non-boss enemies
  if (!e.isBoss && (e.hp < e.maxHp || e.isElite)) {
    const bw = e.isElite ? 66 : 36;
    const bh = e.isElite ? 6 : 4;
    const by = -e.radius - 13;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-bw / 2, by, bw, bh);
    ctx.fillStyle = e.isElite ? '#fbbf24' : '#fb7185';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    if (e.isElite) {
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 3;
      ctx.strokeText(e.name, 0, by - 5);
      ctx.fillText(e.name, 0, by - 5);
    }
  }

  ctx.restore();
}

function renderRegularEnemy(ctx, e, time) {
  const hover = Math.sin(e.animPhase || time * 5) * 2.2;
  const pulse = 1 + Math.sin(time * 6 + e.rot) * 0.035;
  const r = e.radius;
  ctx.translate(0, hover);
  ctx.scale(pulse, pulse);

  if (e.isElite) {
    ctx.save();
    ctx.rotate(time * 1.5);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 3 orbiting golden elite crown gems
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const flash = e.hitFlash > 0;
  const fill = flash ? '#ffffff' : e.color;
  ctx.strokeStyle = '#090d1a';
  ctx.lineWidth = 2.4;

  if (e.type === 'sniper') {
    // Sleek Twin-Rail Cyber Sniper Prism with charging optical lens
    ctx.rotate(e.sniperState ? e.sniperState.ang : e.rot);
    // Rear stabilizers
    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.55); ctx.lineTo(-r * 1.15, -r * 0.92); ctx.lineTo(-r * 0.85, -r * 0.25); ctx.closePath();
    ctx.moveTo(-r * 0.3, r * 0.55); ctx.lineTo(-r * 1.15, r * 0.92); ctx.lineTo(-r * 0.85, r * 0.25); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Twin forward railgun barrels
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(r * 1.45, -r * 0.24); ctx.lineTo(r * 0.1, -r * 0.72); ctx.lineTo(-r * 0.9, -r * 0.28); ctx.lineTo(-r * 0.5, -r * 0.1); ctx.closePath();
    ctx.moveTo(r * 1.45, r * 0.24); ctx.lineTo(r * 0.1, r * 0.72); ctx.lineTo(-r * 0.9, r * 0.28); ctx.lineTo(-r * 0.5, r * 0.1); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Glowing sniper optic lens
    const locked = e.sniperState && e.sniperState.t <= 0.35;
    ctx.fillStyle = locked ? '#ffffff' : '#f43f5e';
    ctx.beginPath(); ctx.arc(r * 0.25, 0, locked ? 6 : 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(r * 0.32, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'bomber') {
    // Heavy Siege Mortar Hex-Pod with glowing central ordnance core & hazard corner plates
    ctx.rotate(time * 0.9);
    ctx.fillStyle = flash ? '#ffffff' : '#1e1b2e';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08);
      else ctx.lineTo(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 3 armored orange-amber bumper petals
    ctx.fillStyle = fill;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.roundRect(r * 0.42, -r * 0.36, r * 0.58, r * 0.72, 3);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Recessed glowing bomb bay
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2); ctx.fill();
    const glow = 0.72 + 0.28 * Math.sin(time * 12);
    ctx.fillStyle = flash ? '#ffffff' : `rgba(253, 224, 71, ${glow})`;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'swarmer' || e.type === 'mini') {
    // Cyber-Wasp / Void Mite Drone with animated fluttering neon wing-fins & visor eye!
    const wingFlap = Math.sin((e.animPhase || time * 11) * 1.6) * 0.35;
    // Left & right translucent energy wing fins
    ctx.fillStyle = flash ? '#ffffff' : e.accent;
    ctx.globalAlpha = 0.72;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.45 + wingFlap));
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, side * r * 0.85, r * 0.62, r * 0.26, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Armored insectoid shell
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(r * 1.05, 0);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.92, -r * 0.88, -r * 0.52);
    ctx.lineTo(-r * 1.05, 0);
    ctx.lineTo(-r * 0.88, r * 0.52);
    ctx.quadraticCurveTo(r * 0.35, r * 0.92, r * 1.05, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Dark cyber visor + glowing pupil
    ctx.fillStyle = '#090d1a';
    ctx.beginPath(); ctx.ellipse(r * 0.25, 0, r * 0.38, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#fef08a';
    ctx.beginPath(); ctx.arc(r * 0.36, 0, Math.max(2.6, r * 0.2), 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'charger') {
    // Razor Spear-Striker with thruster flame & swept interceptor wings
    ctx.rotate(e.chargeState ? e.chargeState.ang : e.rot);
    // Thruster flame cone behind tail
    const jet = 0.75 + 0.35 * Math.sin(time * 24);
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.28); ctx.lineTo(-r * (1.25 + jet * 0.35), 0); ctx.lineTo(-r * 0.4, r * 0.28);
    ctx.closePath();
    ctx.fill();
    // Swept dual wings
    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(r * 0.65, 0); ctx.lineTo(-r * 0.95, -r * 1.05); ctx.lineTo(-r * 0.45, 0); ctx.lineTo(-r * 0.95, r * 1.05);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Inner spearhead hull
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(r * 1.38, 0); ctx.lineTo(-r * 0.35, -r * 0.56); ctx.lineTo(-r * 0.15, 0); ctx.lineTo(-r * 0.35, r * 0.56);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(r * 0.45, 0, 4.2, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'shooter') {
    // Arcane Pulse Turret: counter-rotating 3-blade crystal halo + dark hex core
    ctx.save();
    ctx.rotate(time * 2.2);
    ctx.fillStyle = fill;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(r * 1.24, 0);
      ctx.lineTo(r * 0.52, -r * 0.36);
      ctx.lineTo(r * 0.35, 0);
      ctx.lineTo(r * 0.52, r * 0.36);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    // Inner dark emitter chassis
    ctx.fillStyle = flash ? '#ffffff' : '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'splitter') {
    // Twin-Core Quantum Prism (nested counter-rotating diamonds hinting at split!)
    ctx.save();
    ctx.rotate(time * 1.8);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.12); ctx.lineTo(r * 1.12, 0); ctx.lineTo(0, r * 1.12); ctx.lineTo(-r * 1.12, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(-time * 2.8);
    ctx.fillStyle = flash ? '#ffffff' : '#0f172a';
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2;
    ctx.fillRect(-r * 0.52, -r * 0.52, r * 1.04, r * 1.04);
    ctx.strokeRect(-r * 0.52, -r * 0.52, r * 1.04, r * 1.04);
    // Twin glowing cores
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-r * 0.22, 0, 3.4, 0, Math.PI * 2);
    ctx.arc(r * 0.22, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Tank / Elite Armored Bastion Dreadnought with 4 heavy shield pauldrons & glowing reactor core!
    ctx.save();
    ctx.rotate(e.rot * 0.25);
    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 4 heavy colored armor shield plates on corners
    ctx.fillStyle = fill;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.roundRect(r * 0.48, -r * 0.34, r * 0.56, r * 0.68, 4);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    // Glowing inner reactor & visor ring
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.isElite ? '#fde047' : '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, e.isElite ? 7.5 : 5.5, 0, Math.PI * 2); ctx.fill();
  }
}

function renderAnimatedBoss(ctx, b, time, bossSprite) {
  const hoverY = Math.sin(time * 3.2) * 6;
  ctx.translate(0, hoverY);

  // Outer boss aura ring
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraR = b.radius * (b.enraged ? 1.85 : 1.55);
  const grad = ctx.createRadialGradient(0, 0, b.radius * 0.3, 0, 0, auraR);
  grad.addColorStop(0, b.enraged ? 'rgba(244,63,94,0.55)' : 'rgba(56,189,248,0.38)');
  grad.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Rotating magic/tech orbit ring
  ctx.rotate(time * (b.enraged ? 1.8 : 0.9));
  ctx.strokeStyle = b.enraged ? '#fb7185' : b.accent;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, b.radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (bossSprite) {
    const s = b.radius * 2.5;
    ctx.drawImage(bossSprite, -s / 2, -s / 2, s, s);
    if (b.hitFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Bespoke high-detail animated vector/pixel-feel Boss artwork per stage!
  const flash = b.hitFlash > 0;
  const bodyCol = flash ? '#ffffff' : '#1e1b4b';
  const trimCol = flash ? '#ffffff' : b.color;
  const glowCol = b.enraged ? '#fb7185' : b.accent;

  // Stage-specific appendages
  if (b.stageId === 'deepsea') {
    // Sweeping abyssal kraken tentacles
    for (let i = 0; i < 6; i++) {
      ctx.save();
      const baseA = (i / 6) * Math.PI * 2 + Math.sin(time * 2.4 + i) * 0.2;
      ctx.rotate(baseA);
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(55, Math.sin(time * 5 + i) * 26, b.radius * 1.45, Math.cos(time * 4 + i) * 20);
      ctx.stroke();
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  } else if (b.stageId === 'void') {
    // Floating arcane dragon crystal wings
    for (let side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(Math.sin(time * 3.8) * 0.16);
      ctx.fillStyle = trimCol;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, -10);
      ctx.lineTo(86, -42);
      ctx.lineTo(68, 6);
      ctx.lineTo(94, 24);
      ctx.lineTo(24, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (b.stageId === 'city') {
    // Orbiting holographic laser server blades
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(time * 1.5 + (i * Math.PI) / 2);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 2.5;
      ctx.fillRect(b.radius * 0.82, -12, 26, 24);
      ctx.strokeRect(b.radius * 0.82, -12, 26, 24);
      ctx.restore();
    }
  } else if (b.stageId === 'server') {
    // Giant spinning furnace gear teeth
    ctx.save();
    ctx.rotate(time * 1.2);
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(b.radius * 0.78, -10, 22, 20);
      ctx.strokeRect(b.radius * 0.78, -10, 22, 20);
    }
    ctx.restore();
  } else {
    // Forest guardian orbiting golden sacred shields
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate(-time * 0.8 + (i * Math.PI) / 3);
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.radius * 1.22, 0);
      ctx.lineTo(b.radius * 0.92, -15);
      ctx.lineTo(b.radius * 0.92, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Armored core carapace
  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = i % 2 === 0 ? b.radius : b.radius * 0.84;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner glowing reactor eye
  const eyeGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, b.radius * 0.48);
  eyeGrad.addColorStop(0, '#ffffff');
  eyeGrad.addColorStop(0.45, glowCol);
  eyeGrad.addColorStop(1, 'rgba(15,23,42,0.1)');
  ctx.fillStyle = eyeGrad;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Slit pupil
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Breakable Hexagonal Compute Shield Barrier!
  if (b.shield > 0) {
    const shRatio = Math.max(0.15, b.shield / Math.max(1, b.maxShield));
    const shR = b.radius + 22;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.rotate(-time * 0.75);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.12 + 0.08 * shRatio})`;
    ctx.strokeStyle = b.enraged ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * shR, Math.sin(a) * shR);
      else ctx.lineTo(Math.cos(a) * shR, Math.sin(a) * shR);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Shield progress arc indicator
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, shR + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shRatio);
    ctx.stroke();
    ctx.restore();
  }

  // Overload Staggered Vulnerable State Halo (1.8x Damage Window!)
  if (b.staggerTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([8, 6]);
    ctx.rotate(time * 3.5);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.font = '900 13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 4;
    const tag = `💥 过载虚弱 ×1.8 (${b.staggerTimer.toFixed(1)}s)`;
    ctx.strokeText(tag, 0, -b.radius - 26);
    ctx.fillStyle = '#fde047';
    ctx.fillText(tag, 0, -b.radius - 26);
    ctx.restore();
  }
}
