const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export function createEnemy(type, x, y, stage, difficultyScale = 1) {
  const palette = stage.enemyPalette;
  const defs = {
    swarmer: { name: '异常体', hp: 56, speed: 125, radius: 16, dmg: 12, exp: 12, gold: 2, color: palette[0] },
    charger: { name: '冲锋节点', hp: 92, speed: 112, radius: 19, dmg: 18, exp: 20, gold: 3, color: palette[1] },
    shooter: { name: '脉冲发射器', hp: 82, speed: 88, radius: 18, dmg: 14, exp: 22, gold: 4, color: palette[2] },
    tank: { name: '重甲缓存', hp: 220, speed: 70, radius: 26, dmg: 22, exp: 36, gold: 6, color: palette[0] },
    splitter: { name: '裂变张量', hp: 110, speed: 105, radius: 21, dmg: 16, exp: 24, gold: 4, color: palette[1] },
    mini: { name: '张量碎片', hp: 38, speed: 165, radius: 12, dmg: 10, exp: 8, gold: 1, color: palette[2] },
    elite: {
      name: stage.eliteName,
      hp: 580,
      speed: 118,
      radius: 30,
      dmg: 24,
      exp: 95,
      gold: 18,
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
    speed: d.speed * (1 + Math.min(0.45, (difficultyScale - 1) * 0.14)),
    radius: d.radius,
    dmg: Math.round(d.dmg * (1 + (difficultyScale - 1) * 0.25)),
    exp: d.exp,
    gold: d.gold,
    color: d.color,
    accent: stage.accentColor,
    isElite: !!d.isElite,
    isBoss: false,
    hitFlash: 0,
    slowTimer: 0,
    stunTimer: 0,
    aiTimer: 1.0 + Math.random() * 1.4,
    chargeState: null,
    rot: Math.random() * Math.PI * 2,
  };
}

export function createBoss(stage, tier = 1, x, y) {
  const b = stage.boss;
  const tierScale = 1 + (tier - 1) * 0.85;
  const maxHp = Math.round(b.baseHp * tierScale);
  const tierLabel = ROMAN[Math.min(ROMAN.length - 1, tier - 1)];
  return {
    id: `boss_${stage.id}_${tier}`,
    type: 'boss',
    stageId: stage.id,
    name: `${b.name} · ${tierLabel}`,
    tier,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    speed: b.speed * (1 + (tier - 1) * 0.08),
    radius: b.radius,
    dmg: Math.round(24 * (1 + (tier - 1) * 0.22)),
    exp: 260 * tier,
    gold: 55 * tier,
    color: b.color,
    accent: b.accent,
    isBoss: true,
    isElite: false,
    enraged: false,
    hitFlash: 0,
    slowTimer: 0,
    stunTimer: 0,
    patterns: b.patterns,
    patternIdx: 0,
    aiTimer: 1.8,
    activeAttack: null,
    rot: 0,
  };
}

export function updateEnemyAI(game, e, dt) {
  const p = game.player;
  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
  if (e.stunTimer > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    return;
  }

  const speedMult = e.slowTimer > 0 ? 0.52 : 1.0;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  e.rot += dt * (e.isBoss ? 1.1 : 2.0);

  if (e.isBoss) {
    updateBossAI(game, e, dt, dist, ang, speedMult);
    return;
  }

  // Charger lunge state
  if (e.chargeState) {
    e.chargeState.t -= dt;
    if (e.chargeState.phase === 'telegraph') {
      if (e.chargeState.t <= 0) {
        e.chargeState.phase = 'dash';
        e.chargeState.t = 0.34;
      }
      return;
    }
    e.x += Math.cos(e.chargeState.ang) * e.speed * 3.8 * dt;
    e.y += Math.sin(e.chargeState.ang) * e.speed * 3.8 * dt;
    if (e.chargeState.t <= 0) e.chargeState = null;
    clampToArena(e, game.arena);
    return;
  }

  if (e.type === 'shooter' || (e.isElite && dist < 340)) {
    const desiredDist = e.isElite ? 200 : 250;
    const moveDir = dist > desiredDist ? 1 : dist < desiredDist - 55 ? -0.65 : 0.25;
    e.x += (Math.cos(ang) * moveDir + Math.cos(ang + Math.PI / 2) * 0.35) * e.speed * speedMult * dt;
    e.y += (Math.sin(ang) * moveDir + Math.sin(ang + Math.PI / 2) * 0.35) * e.speed * speedMult * dt;
    e.aiTimer -= dt;
    if (e.aiTimer <= 0) {
      e.aiTimer = e.isElite ? 1.7 : 2.2;
      const count = e.isElite ? 5 : 1;
      for (let i = 0; i < count; i++) {
        const a = ang + (i - (count - 1) / 2) * 0.24;
        game.spawnEnemyBullet(e.x, e.y, Math.cos(a) * 265, Math.sin(a) * 265, e.isElite ? 8 : 6, e.dmg, e.accent);
      }
    }
  } else if (e.type === 'charger') {
    e.x += Math.cos(ang) * e.speed * speedMult * dt;
    e.y += Math.sin(ang) * e.speed * speedMult * dt;
    e.aiTimer -= dt;
    if (e.aiTimer <= 0 && dist < 310) {
      e.aiTimer = 3.2;
      e.chargeState = { phase: 'telegraph', t: 0.45, ang };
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

function updateBossAI(game, b, dt, dist, ang, speedMult) {
  // Check Phase 2 Enrage at 50% HP
  if (!b.enraged && b.hp <= b.maxHp * 0.5) {
    b.enraged = true;
    game.vfx.spawnRing(b.x, b.y, { startR: 30, endR: 320, color: '#f43f5e', lineWidth: 7, duration: 0.65, runes: true });
    game.vfx.spawnBanner(b.x, b.y - 72, `⚠️ ${b.name} 狂暴阶段!`, '#fb7185');
    game.audio.playBossWarn();
    game.vfx.triggerFeedback(game.feedback, { heavy: true, shake: 12, hitstop: 0.05 });
  }

  // Handle active telegraph/firing attack
  if (b.activeAttack) {
    const atk = b.activeAttack;
    atk.t += dt;
    if (atk.kind === 'cross_laser') {
      const warnDur = b.enraged ? 0.95 : 1.15;
      const fireDur = 0.85;
      if (atk.t >= warnDur && !atk.fired) {
        atk.fired = true;
        game.audio.playSkill('q');
        game.vfx.triggerFeedback(game.feedback, { heavy: true, shake: 9 });
      }
      if (atk.fired) {
        atk.baseAngle += (b.enraged ? 0.55 : 0.32) * dt;
        // Check laser hit vs player
        const arms = b.enraged ? 4 : 2;
        for (let i = 0; i < arms; i++) {
          const a = atk.baseAngle + (i * Math.PI) / arms;
          const x1 = b.x - Math.cos(a) * 900;
          const y1 = b.y - Math.sin(a) * 900;
          const x2 = b.x + Math.cos(a) * 900;
          const y2 = b.y + Math.sin(a) * 900;
          const d = distPointToSeg(game.player.x, game.player.y, x1, y1, x2, y2);
          if (d <= 24) {
            game.damagePlayer(b.dmg * 1.15, b.x, b.y);
          }
        }
      }
      if (atk.t >= warnDur + fireDur) b.activeAttack = null;
      return;
    }

    if (atk.kind === 'charge') {
      if (atk.t < 0.65) {
        return; // telegraphing
      }
      b.x += Math.cos(atk.ang) * b.speed * 5.2 * dt;
      b.y += Math.sin(atk.ang) * b.speed * 5.2 * dt;
      clampToArena(b, game.arena);
      if (atk.t >= 1.2) {
        // Impact bullet burst
        const cnt = b.enraged ? 14 : 10;
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 260, Math.sin(a) * 260, 8, b.dmg * 0.85, b.accent);
        }
        b.activeAttack = null;
      }
      return;
    }

    if (atk.kind === 'spiral_barrage') {
      atk.shotTimer -= dt;
      if (atk.shotTimer <= 0) {
        atk.shotTimer = b.enraged ? 0.11 : 0.15;
        atk.spin += 0.36;
        const arms = b.enraged ? 5 : 4;
        for (let i = 0; i < arms; i++) {
          const a = atk.spin + (i * Math.PI * 2) / arms;
          game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 255, Math.sin(a) * 255, 7, b.dmg * 0.8, b.color);
        }
      }
      if (atk.t >= 2.2) b.activeAttack = null;
      return;
    }
  }

  // Gentle pursuit
  const moveSpeed = b.speed * speedMult * (b.enraged ? 1.2 : 1.0);
  if (dist > 140) {
    b.x += Math.cos(ang) * moveSpeed * dt;
    b.y += Math.sin(ang) * moveSpeed * dt;
  } else {
    b.x += Math.cos(ang + Math.PI / 2) * moveSpeed * 0.7 * dt;
    b.y += Math.sin(ang + Math.PI / 2) * moveSpeed * 0.7 * dt;
  }
  clampToArena(b, game.arena);

  b.aiTimer -= dt;
  if (b.aiTimer <= 0) {
    const pattern = b.patterns[b.patternIdx % b.patterns.length];
    b.patternIdx += 1;
    b.aiTimer = b.enraged ? 2.4 : 3.2;

    if (pattern === 'cross_laser') {
      game.bossWarnText = '交叉射线预警!';
      game.bossWarnTimer = 1.6;
      b.activeAttack = { kind: 'cross_laser', t: 0, baseAngle: ang, fired: false };
    } else if (pattern === 'bullet_ring') {
      const count = b.enraged ? 20 : 14;
      for (let i = 0; i < count; i++) {
        const a = ang + (i / count) * Math.PI * 2;
        game.spawnEnemyBullet(b.x, b.y, Math.cos(a) * 265, Math.sin(a) * 265, 8, b.dmg * 0.85, '#fb7185');
      }
      game.vfx.spawnRing(b.x, b.y, { startR: b.radius, endR: b.radius + 95, color: '#fb7185', duration: 0.35 });
    } else if (pattern === 'slow_zones') {
      game.bossWarnText = '减速力场展开!';
      game.bossWarnTimer = 1.5;
      const num = b.enraged ? 3 : 2;
      for (let i = 0; i < num; i++) {
        const zx = Math.max(game.arena.left + 90, Math.min(game.arena.right - 90, game.player.x + (Math.random() - 0.5) * 260));
        const zy = Math.max(game.arena.top + 90, Math.min(game.arena.bottom - 90, game.player.y + (Math.random() - 0.5) * 220));
        game.vfx.zones.push({ kind: 'slow_enemy', x: zx, y: zy, radius: 74, life: 6.5, maxLife: 6.5 });
      }
    } else if (pattern === 'bombardment') {
      game.bossWarnText = '高能饱和轰炸!';
      game.bossWarnTimer = 1.5;
      const num = b.enraged ? 5 : 3;
      for (let i = 0; i < num; i++) {
        const zx = Math.max(game.arena.left + 80, Math.min(game.arena.right - 80, game.player.x + (Math.random() - 0.5) * 260));
        const zy = Math.max(game.arena.top + 80, Math.min(game.arena.bottom - 80, game.player.y + (Math.random() - 0.5) * 220));
        game.vfx.zones.push({
          kind: 'bomb_warn',
          x: zx,
          y: zy,
          radius: 78,
          life: 1.15,
          maxLife: 1.15,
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

  // Telegraph lines for chargers & boss attacks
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
    if (atk.kind === 'cross_laser') {
      const arms = e.enraged ? 4 : 2;
      for (let i = 0; i < arms; i++) {
        ctx.save();
        ctx.rotate(atk.baseAngle + (i * Math.PI) / arms);
        if (!atk.fired) {
          const pulse = 0.22 + 0.16 * Math.sin(time * 22);
          ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
          ctx.fillRect(-900, -19, 1800, 38);
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-900, -19); ctx.lineTo(900, -19);
          ctx.moveTo(-900, 19); ctx.lineTo(900, 19);
          ctx.stroke();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(244, 63, 94, 0.65)';
          ctx.fillRect(-900, -24, 1800, 48);
          ctx.fillStyle = '#fff1f2';
          ctx.fillRect(-900, -10, 1800, 20);
        }
        ctx.restore();
      }
    } else if (atk.kind === 'charge' && atk.t < 0.65) {
      ctx.save();
      ctx.rotate(atk.ang);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.fillRect(0, -e.radius * 0.85, 520, e.radius * 1.7);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(0, -e.radius * 0.85, 520, e.radius * 1.7);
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
  const pulse = 1 + Math.sin(time * 7 + e.rot) * 0.06;
  ctx.scale(pulse, pulse);

  if (e.isElite) {
    ctx.save();
    ctx.rotate(time * 1.6);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  const fill = e.hitFlash > 0 ? '#ffffff' : e.color;
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;

  if (e.type === 'swarmer' || e.type === 'mini') {
    // Sleek glowing cyber-orb / drone with tentacles/fins
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'charger') {
    ctx.rotate(e.rot);
    ctx.beginPath();
    ctx.moveTo(e.radius * 1.25, 0);
    ctx.lineTo(-e.radius * 0.85, -e.radius * 0.85);
    ctx.lineTo(-e.radius * 0.35, 0);
    ctx.lineTo(-e.radius * 0.85, e.radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'shooter') {
    ctx.rotate(time * 2);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius * 1.15 : e.radius * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Tank / Splitter / Elite armored octagon
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + e.rot * 0.25;
      const r = e.radius;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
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
}
