import { getCharacterById } from '../data/characters.js';
import { getStageById } from '../data/stages.js';
import { rollUpgradeChoices } from '../data/upgrades.js';
import { VFXSystem } from './vfx.js';
import { fireBasicAttack, castSkill, grantClaudePages } from './skills.js';
import { createEnemy, createBoss, updateEnemyAI, renderEnemy } from './enemies.js';
import { WorldMap } from './world.js';

export class GameEngine {
  constructor({ canvas, assets, audio, save, input, callbacks }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.audio = audio;
    this.save = save;
    this.input = input;
    this.callbacks = callbacks;

    this.width = 1280;
    this.height = 720;
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    this.world = new WorldMap(3200, 3200);
    this.arena = this.world.bounds;
    this.camera = { x: 0, y: 0 };
    this.vfx = new VFXSystem();

    this.state = 'idle'; // idle | playing | paused | levelup | gameover
    this.time = 0;
    this.elapsed = 0;
    this.lastFrame = 0;
    this.rafId = null;

    this.char = getCharacterById('gpt');
    this.stage = getStageById('void');
    this.player = null;
    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.pickups = [];
    this.drones = [];
    this.scheduledEvents = [];
    this.ambientMotes = [];

    this.kills = 0;
    this.gold = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.bossesDefeated = 0;
    this.nextBossTier = 1;
    this.nextBossTime = 50;
    this.nextEliteTime = 26;
    this.spawnTimer = 0.6;
    this.bossWarnText = '';
    this.bossWarnTimer = 0;
    this.parrySuccesses = 0;
    this.maxClaudeSeals = 0;
    this.victoryShown = false;
    this.endlessMode = false;

    this.showcase = { title: '', sub: '', timer: 0 };
    this.initAmbientMotes();
  }

  get feedback() {
    return this.save.data.settings.feedback;
  }

  initAmbientMotes() {
    this.ambientMotes = Array.from({ length: 34 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: (Math.random() - 0.5) * 18,
      vy: -8 - Math.random() * 20,
      r: 1.4 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  startRun(charId, stageId) {
    this.char = getCharacterById(charId);
    this.stage = getStageById(stageId);
    this.world.init(this.stage, this.assets.get(`stage:${this.stage.id}`));
    this.arena = this.world.bounds;
    const meta = this.save.getMetaBonuses();
    const base = this.char.stats;

    this.player = {
      char: this.char,
      x: this.world.width / 2,
      y: this.world.height / 2,
      vx: 0,
      vy: 0,
      radius: 19,
      flipX: false,
      aimAngle: 0,
      hp: base.hp + meta.hpBonus,
      maxHp: base.hp + meta.hpBonus,
      shield: meta.shieldBonus,
      maxShield: meta.shieldBonus,
      shieldRegenDelay: 0,
      level: 1,
      exp: 0,
      expNext: 45,
      atkMult: 1 + meta.atkMult,
      attackRateMult: 1,
      speedMult: 1 + meta.speedMult,
      critRate: base.critRate + meta.critRate,
      critDmg: base.critDmg + meta.critDmg,
      cdr: meta.cdr,
      skillDmgMult: 1,
      aoeMult: 1,
      bossDmgMult: 1,
      extraProjectiles: 0,
      pierce: 0,
      pickupRadius: 105,
      expMult: 1,
      dashCdMult: 1,
      chainLightning: 0,
      orbitals: 0,
      homingLevel: 0,
      homingTimer: 1.6,
      explodeOnKill: 0,
      critHeal: 0,
      critHealCd: 0,
      comboDmgScale: 0,
      dashBombLevel: 0,
      frostAuraLevel: 0,
      frostTick: 0,
      revivesLeft: meta.revives,
      invuln: 0.5,
      hitFlash: 0,
      attackTimer: 0,
      attackCounter: 0,
      dashCd: 0,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      cooldowns: { q: 0, e: 0, r: 0 },
      resource: 0,
      feastTimer: 0,
      shrineBuffTimer: 0,
      starnetTimer: 0,
      starnetNodes: 5,
      starnetDmg: 0,
      starnetTick: 0,
      parryTimer: 0,
      bloodMoonTimer: 0,
      bloodBoltTimer: 0,
      claudePages: 0,
      claudeSeals: 0,
      upgradeStacks: {},
      walkPhase: 0,
    };

    this.enemies.length = 0;
    this.playerBullets.length = 0;
    this.enemyBullets.length = 0;
    this.pickups.length = 0;
    this.drones.length = 0;
    this.scheduledEvents.length = 0;
    this.vfx.reset();

    this.elapsed = 0;
    this.kills = 0;
    this.gold = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.bossesDefeated = 0;
    this.nextBossTier = 1;
    this.nextBossTime = 48;
    this.nextEliteTime = 22;
    this.spawnTimer = 0.5;
    this.bossWarnText = '';
    this.bossWarnTimer = 0;
    this.parrySuccesses = 0;
    this.maxClaudeSeals = 0;
    this.victoryShown = false;
    this.endlessMode = false;

    this.setSkillShowcase(
      this.char.passive.name,
      `${this.char.outfit} · ${this.save.data.settings.autoAttack ? '自动普攻' : '手动普攻'}`
    );

    this.camera.x = this.player.x - this.width / 2;
    this.camera.y = this.player.y - this.height / 2;

    if (this.char.id === 'gpt') this.spawnDragonDrones(2);

    // Spawn an immediate lively opening skirmish wave around player!
    for (let i = 0; i < 8; i++) this.spawnSingleEnemy('swarmer');

    this.state = 'playing';
    this.audio.unlock();
    this.audio.startBgm(stageId);
    this.startLoop();
  }

  setSkillShowcase(title, sub) {
    this.showcase.title = title;
    this.showcase.sub = sub;
    this.showcase.timer = 4.5;
  }

  startLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.lastFrame = performance.now();
    const tick = (now) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.time += rawDt;
      try {
        if (this.state === 'playing') {
          if (this.vfx.hitstopTimer > 0) {
            this.vfx.hitstopTimer = Math.max(0, this.vfx.hitstopTimer - rawDt);
            this.vfx.update(rawDt * 0.25);
          } else {
            this.update(rawDt);
          }
        }
        this.render();
        if (this.callbacks.onHudUpdate && this.player) {
          this.callbacks.onHudUpdate(this);
        }
      } catch (err) {
        console.error('Game loop error:', err);
      }
      if (this.state !== 'idle') {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.state = 'idle';
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.stopBgm();
  }

  pause() {
    if (this.state === 'playing') this.state = 'paused';
  }

  resume(force = false) {
    if (force || this.state === 'paused' || this.state === 'levelup') {
      this.state = 'playing';
      this.vfx.hitstopTimer = 0;
      this.lastFrame = performance.now();
      if (!this.rafId) this.startLoop();
    }
  }

  getPlayerAttackPower() {
    const p = this.player;
    const comboMult = 1 + Math.min(0.6, Math.floor(this.combo / 10) * p.comboDmgScale);
    const levelMult = 1 + (p.level - 1) * 0.04;
    const bloodMult = p.bloodMoonTimer > 0 ? 1.25 : 1;
    const shrineMult = p.shrineBuffTimer > 0 ? 1.28 : 1;
    return p.char.stats.atk * p.atkMult * comboMult * levelMult * bloodMult * shrineMult;
  }

  triggerDash() {
    const p = this.player;
    if (!p || this.state !== 'playing' || p.dashCd > 0) return;
    const move = this.input.getMoveVector();
    let dx = move.moving ? move.x : Math.cos(p.aimAngle);
    let dy = move.moving ? move.y : Math.sin(p.aimAngle);
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    if (p.dashBombLevel > 0) {
      const bx = p.x;
      const by = p.y;
      const dmg = this.getPlayerAttackPower() * (1.8 + p.dashBombLevel * 0.8);
      this.vfx.spawnAfterimage(bx, by, this.assets.get(`sprite:${p.char.id}`), p.char.primaryColor, p.flipX, 58, 0.48);
      this.scheduledEvents.push({ type: 'dash_bomb', x: bx, y: by, timer: 0.42, dmg, radius: 130 * p.aoeMult });
    }

    p.dashDirX = dx;
    p.dashDirY = dy;
    p.dashTimer = 0.2;
    p.invuln = Math.max(p.invuln, 0.3);
    p.dashCd = 1.65 * p.dashCdMult;
    this.audio.playDash();
    this.vfx.spawnParticles(p.x, p.y, { count: 14, color: p.char.primaryColor, secondaryColor: '#ffffff', speedMax: 200 });
  }

  triggerSkill(slot) {
    if (!this.player || this.state !== 'playing') return;
    castSkill(this, slot, this.player.aimAngle);
  }

  spawnDragonDrones(count = 1) {
    const cap = 6;
    for (let i = 0; i < count; i++) {
      if (this.drones.length >= cap) {
        this.drones[0].life = 14;
        this.drones.push(this.drones.shift());
      } else {
        this.drones.push({
          angle: (this.drones.length / cap) * Math.PI * 2,
          fireTimer: 0.35 + Math.random() * 0.35,
          life: 14,
        });
      }
    }
  }

  spawnPlayerBullet(b) {
    this.playerBullets.push({
      hitIds: new Set(),
      pierce: 0,
      homing: 0,
      ...b,
    });
  }

  spawnEnemyBullet(x, y, vx, vy, radius, dmg, color = '#fb7185') {
    this.enemyBullets.push({ x, y, vx, vy, radius, dmg, color, life: 4.5 });
  }

  findNearestEnemy(x, y, maxRange = 9999, excludeId = null) {
    let best = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.id === excludeId) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  spawnSingleEnemy(forcedType = null) {
    const diffScale = 1 + this.elapsed / 95 + (this.stage.difficulty - 1) * 0.12;
    const p = this.player;
    let x = p.x + 680;
    let y = p.y;
    // Spawn cleanly just outside the active viewport perimeter in the 3200x3200 world
    for (let tries = 0; tries < 14; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 660 + Math.random() * 170;
      const cx = Math.max(this.arena.left + 40, Math.min(this.arena.right - 40, p.x + Math.cos(ang) * dist));
      const cy = Math.max(this.arena.top + 40, Math.min(this.arena.bottom - 40, p.y + Math.sin(ang) * dist));
      if (!this.world.hitsPillar(cx, cy, 24)) {
        x = cx;
        y = cy;
        break;
      }
    }

    let type = forcedType;
    if (!type) {
      const r = Math.random();
      if (this.elapsed < 20) type = r < 0.72 ? 'swarmer' : 'shooter';
      else if (this.elapsed < 55) type = r < 0.45 ? 'swarmer' : r < 0.68 ? 'charger' : r < 0.88 ? 'shooter' : 'splitter';
      else type = r < 0.35 ? 'swarmer' : r < 0.56 ? 'charger' : r < 0.74 ? 'shooter' : r < 0.88 ? 'splitter' : 'tank';
    }
    const e = createEnemy(type, x, y, this.stage, diffScale);
    this.enemies.push(e);
    this.vfx.spawnRing(x, y, { startR: 6, endR: e.radius * 1.8, color: e.color, duration: 0.3 });
    return e;
  }

  spawnBossEncounter() {
    const p = this.player;
    const ang = p.aimAngle || 0;
    const bx = Math.max(this.arena.left + 120, Math.min(this.arena.right - 120, p.x + Math.cos(ang) * 430));
    const by = Math.max(this.arena.top + 120, Math.min(this.arena.bottom - 120, p.y + Math.sin(ang) * 320));
    const boss = createBoss(this.stage, this.nextBossTier, bx, by);
    this.enemies.push(boss);
    this.nextBossTier += 1;
    this.nextBossTime = this.elapsed + 68;
    this.bossWarnText = `⚠️ ${boss.name} 降临!`;
    this.bossWarnTimer = 2.6;
    this.audio.playBossWarn();
    this.vfx.flashScreen(boss.color, 0.28);
    this.vfx.spawnRing(bx, by, { startR: 25, endR: 290, color: boss.accent, lineWidth: 7, duration: 0.75, runes: true });
    this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 12 });
  }

  triggerBonusUpgradeModal(customSub) {
    const choices = rollUpgradeChoices(this.player, 3);
    if (choices.length > 0 && this.state === 'playing') {
      this.state = 'levelup';
      this.callbacks.onLevelUp(choices, this.player, customSub);
    } else {
      this.player.atkMult += 0.1;
      this.vfx.spawnBanner(this.player.x, this.player.y - 42, '🌟 补给超频 · 攻击 +10%!', '#fde047');
    }
  }

  damageEnemy(e, rawAmount, { forceCrit = false, heavy = false, skill = false, noChain = false, color = null } = {}) {
    if (!e || e.hp <= 0) return;
    const p = this.player;
    const isCrit = forceCrit || Math.random() < p.critRate;
    let dmg = rawAmount * (isCrit ? p.critDmg : 1) * (0.94 + Math.random() * 0.12);
    if (e.isBoss || e.isElite) dmg *= p.bossDmgMult;
    dmg = Math.max(1, Math.round(dmg));

    e.hp -= dmg;
    if (this.feedback.hitFlash) e.hitFlash = 0.09;

    // Combo tracking
    this.combo += 1;
    this.comboTimer = 3.2;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    if (p.char.id === 'gpt' && this.combo % 15 === 0) {
      this.spawnDragonDrones(1);
    }

    // Audio & Hit feedback
    this.audio.playHit(isCrit, heavy);
    if (isCrit || heavy) {
      this.vfx.triggerFeedback(this.feedback, {
        heavy,
        crit: isCrit,
        shake: heavy ? 7.5 : 4.2,
        hitstop: heavy ? 0.036 : 0.018,
        vibrateMs: heavy ? 22 : 12,
      });
    }

    this.vfx.spawnDamageNumber(e.x, e.y - e.radius * 0.6, dmg, {
      crit: isCrit,
      heavy,
      color: color || null,
      fb: this.feedback,
    });

    if (this.feedback.critVfx && (isCrit || heavy)) {
      this.vfx.spawnParticles(e.x, e.y, {
        count: heavy ? 11 : 6,
        color: isCrit ? '#fde047' : p.char.primaryColor,
        secondaryColor: p.char.secondaryColor,
        speedMax: 240,
        sizeMax: 5.5,
        shape: 'star',
      });
    } else {
      this.vfx.spawnParticles(e.x, e.y, { count: 3, color: p.char.primaryColor, speedMax: 130, sizeMax: 3.5 });
    }

    // Grok passive: Crit crimson lightning + Blood Fury & lifesteal
    if (p.char.id === 'grok' && isCrit) {
      p.resource = Math.min(100, p.resource + 6);
      if (!noChain) {
        const other = this.findNearestEnemy(e.x, e.y, 190, e.id);
        if (other) {
          this.vfx.spawnLightning(e.x, e.y, other.x, other.y, { color: '#f43f5e', duration: 0.2 });
          this.damageEnemy(other, rawAmount * 0.45, { noChain: true });
        }
      }
      if ((p.resource >= 80 || p.bloodMoonTimer > 0) && p.critHealCd <= 0) {
        const heal = p.bloodMoonTimer > 0 ? 5 : 2;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        p.critHealCd = 0.25;
      }
    }

    // Generic crit heal upgrade
    if (isCrit && p.critHeal > 0 && p.critHealCd <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + p.critHeal);
      p.critHealCd = 0.35;
    }

    // Chain lightning upgrade
    if (!noChain && p.chainLightning > 0 && Math.random() < 0.28 + p.chainLightning * 0.08) {
      this.triggerChainLightning(e, rawAmount * (0.45 + p.chainLightning * 0.14), 2 + p.chainLightning);
    }

    if (e.hp <= 0) this.handleEnemyDeath(e);
  }

  triggerChainLightning(sourceEnemy, dmg, jumps = 3) {
    let cur = sourceEnemy;
    const hit = new Set([sourceEnemy.id]);
    for (let i = 0; i < jumps; i++) {
      let next = null;
      let bestD = 220;
      for (const e of this.enemies) {
        if (e.hp <= 0 || hit.has(e.id)) continue;
        const d = Math.hypot(e.x - cur.x, e.y - cur.y);
        if (d < bestD) { bestD = d; next = e; }
      }
      if (!next) break;
      hit.add(next.id);
      this.vfx.spawnLightning(cur.x, cur.y, next.x, next.y, { color: '#38bdf8', duration: 0.22 });
      this.damageEnemy(next, dmg, { noChain: true });
      cur = next;
    }
  }

  handleEnemyDeath(e) {
    const p = this.player;
    this.kills += 1;
    this.vfx.spawnParticles(e.x, e.y, {
      count: e.isBoss ? 75 : e.isElite ? 34 : 12,
      color: e.color,
      secondaryColor: '#fde047',
      speedMax: e.isBoss ? 420 : 220,
      sizeMax: e.isBoss ? 8 : 5,
      shape: 'star',
    });

    // Death explosion upgrade
    if (p.explodeOnKill > 0 && !e.isBoss) {
      const r = 105 * p.aoeMult;
      this.vfx.spawnRing(e.x, e.y, { startR: 10, endR: r, color: '#fb923c', duration: 0.28 });
      const boomDmg = this.getPlayerAttackPower() * (0.45 * p.explodeOnKill);
      for (const other of this.enemies) {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, other.y - e.y) <= r) {
          this.damageEnemy(other, boomDmg, { noChain: true });
        }
      }
    }

    // Splitter spawns 2 minis
    if (e.type === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const m = createEnemy('mini', e.x + (i ? 18 : -18), e.y, this.stage, 1 + this.elapsed / 110);
        this.enemies.push(m);
      }
    }

    // Drop EXP & gold pickups
    const expOrbs = e.isBoss ? 12 : e.isElite ? 5 : 1;
    for (let i = 0; i < expOrbs; i++) {
      this.pickups.push({
        kind: 'exp',
        x: e.x + (Math.random() - 0.5) * (e.isBoss ? 85 : 22),
        y: e.y + (Math.random() - 0.5) * (e.isBoss ? 85 : 22),
        value: Math.round(e.exp / expOrbs),
        life: 24,
      });
    }
    const goldOrbs = e.isBoss ? 8 : e.isElite ? 3 : Math.random() < 0.45 ? 1 : 0;
    for (let i = 0; i < goldOrbs; i++) {
      this.pickups.push({
        kind: 'gold',
        x: e.x + (Math.random() - 0.5) * 40,
        y: e.y + (Math.random() - 0.5) * 40,
        value: Math.max(1, Math.round(e.gold / Math.max(1, goldOrbs))),
        life: 24,
      });
    }
    if (e.isElite || e.isBoss || Math.random() < 0.04) {
      this.pickups.push({ kind: 'heal', x: e.x, y: e.y, value: e.isBoss ? 50 : 22, life: 24 });
    }

    if (e.isBoss) {
      this.bossesDefeated += 1;
      this.audio.playBossDefeat();
      this.vfx.flashScreen('#fde047', 0.42);
      this.vfx.spawnRing(e.x, e.y, { startR: 25, endR: 380, color: '#fde047', lineWidth: 8, duration: 0.85, runes: true });
      this.vfx.spawnBanner(e.x, e.y - 30, `🏆 击破 ${e.name}!`, '#fde047');
      this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 16, hitstop: 0.07, vibrateMs: 55 });
      if (this.bossesDefeated >= 3 && !this.victoryShown && !this.endlessMode) {
        this.victoryShown = true;
        this.endRun(true);
      }
    }
  }

  damagePlayer(amount, srcX = 0, srcY = 0) {
    const p = this.player;
    if (!p || p.invuln > 0) return;

    // Grok 0.45s Perfect Parry!
    if (p.parryTimer > 0) {
      p.parryTimer = 0;
      p.invuln = 0.55;
      p.resource = Math.min(100, p.resource + 40);
      this.parrySuccesses += 1;
      this.audio.playParry();
      this.vfx.flashScreen('#fb7185', 0.35);
      this.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 310, color: '#fb7185', fill: '#f43f5e', lineWidth: 7, duration: 0.5, runes: true });
      this.vfx.spawnBanner(p.x, p.y - 42, '⚡ 0.3秒完美反击!', '#fde047');
      this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 12, hitstop: 0.06, vibrateMs: 40 });
      this.enemyBullets = this.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 300);
      const counterDmg = this.getPlayerAttackPower() * 5.0;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 310 + e.radius) {
          this.damageEnemy(e, counterDmg, { forceCrit: true, heavy: true, skill: true });
        }
      }
      return;
    }

    let rem = Math.max(1, Math.round(amount));
    p.shieldRegenDelay = 4.2;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, rem);
      p.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      p.hp -= rem;
      this.vfx.spawnDamageNumber(p.x, p.y - 26, rem, { color: '#fb7185', text: `-${rem}`, fb: this.feedback });
    } else {
      this.vfx.spawnBanner(p.x, p.y - 26, '护盾吸收', '#38bdf8');
    }

    p.invuln = 0.55;
    p.hitFlash = 0.16;
    this.audio.playPlayerHurt();
    this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 9, vibrateMs: 35 });

    if (p.hp <= 0) {
      if (p.revivesLeft > 0) {
        p.revivesLeft -= 1;
        p.hp = Math.round(p.maxHp * 0.65);
        p.shield = p.maxShield;
        p.invuln = 2.0;
        this.enemyBullets.length = 0;
        this.vfx.flashScreen('#fde047', 0.45);
        this.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 380, color: '#fde047', lineWidth: 8, duration: 0.75, runes: true });
        this.vfx.spawnBanner(p.x, p.y - 45, '👑 Tibo 紧急重置复活!', '#fde047');
        this.audio.playLevelUp();
      } else {
        p.hp = 0;
        this.endRun(false);
      }
    }
  }

  gainExp(amount) {
    const p = this.player;
    p.exp += Math.round(amount * p.expMult);
    if (p.exp >= p.expNext) {
      p.exp -= p.expNext;
      p.level += 1;
      p.expNext = Math.round(45 + p.level * 24 + Math.pow(p.level, 1.35) * 6);
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.12));
      this.audio.playLevelUp();
      this.vfx.spawnRing(p.x, p.y, { startR: 18, endR: 165, color: '#fde047', duration: 0.55, runes: true });
      const choices = rollUpgradeChoices(p, 3);
      if (choices.length > 0) {
        this.state = 'levelup';
        this.callbacks.onLevelUp(choices, p);
      } else {
        // All upgrades maxed in Endless Mode -> infinite overclock scaling
        p.atkMult += 0.1;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.25));
        this.vfx.spawnBanner(p.x, p.y - 40, '🌟 满级超频 · 攻击 +10%!', '#fde047');
      }
    }
  }

  applyUpgrade(upgrade) {
    const p = this.player;
    p.upgradeStacks[upgrade.id] = (p.upgradeStacks[upgrade.id] || 0) + 1;
    upgrade.apply(p, this);
    this.vfx.spawnBanner(p.x, p.y - 36, `✨ ${upgrade.name}`, '#fde047');
    this.resume();
  }

  endRun(victory) {
    this.state = 'gameover';
    this.audio.stopBgm();
    const result = this.save.recordRun({
      charId: this.char.id,
      stageId: this.stage.id,
      victory,
      elapsed: this.elapsed,
      level: this.player.level,
      kills: this.kills,
      gold: this.gold,
      maxCombo: this.maxCombo,
      bossesDefeated: this.bossesDefeated,
      parrySuccesses: this.parrySuccesses,
      claudeSeals: this.maxClaudeSeals,
    });
    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({ victory, game: this, result });
    }
  }

  update(dt) {
    const p = this.player;
    this.elapsed += dt;

    // Timers
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.critHealCd > 0) p.critHealCd = Math.max(0, p.critHealCd - dt);
    if (p.feastTimer > 0) p.feastTimer = Math.max(0, p.feastTimer - dt);
    if (p.shrineBuffTimer > 0) p.shrineBuffTimer = Math.max(0, p.shrineBuffTimer - dt);
    if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
    if (p.bloodMoonTimer > 0) p.bloodMoonTimer = Math.max(0, p.bloodMoonTimer - dt);
    if (p.starnetTimer > 0) p.starnetTimer = Math.max(0, p.starnetTimer - dt);
    if (this.bossWarnTimer > 0) this.bossWarnTimer = Math.max(0, this.bossWarnTimer - dt);
    if (this.showcase.timer > 0) this.showcase.timer = Math.max(0, this.showcase.timer - dt);
    for (const k of ['q', 'e', 'r']) {
      if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Shield regen
    if (p.maxShield > 0 && p.shield < p.maxShield) {
      if (p.shieldRegenDelay > 0) p.shieldRegenDelay -= dt;
      else p.shield = Math.min(p.maxShield, p.shield + 16 * dt);
    }

    // Check if player is inside enemy slow zone
    let inSlowZone = false;
    for (const z of this.vfx.zones) {
      if (z.kind === 'slow_enemy' && Math.hypot(p.x - z.x, p.y - z.y) <= z.radius) {
        inSlowZone = true;
        break;
      }
    }

    // Movement
    const move = this.input.getMoveVector();
    const feastSpeed = p.feastTimer > 0 ? 1.32 : 1;
    const shrineSpeed = p.shrineBuffTimer > 0 ? 1.24 : 1;
    const slowMult = inSlowZone ? 0.56 : 1;
    const spd = p.char.stats.speed * p.speedMult * feastSpeed * shrineSpeed * slowMult;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashDirX * spd * 3.1 * dt;
      p.y += p.dashDirY * spd * 3.1 * dt;
      if (Math.random() < 0.7) {
        this.vfx.spawnAfterimage(p.x, p.y, this.assets.get(`sprite:${p.char.id}`), p.char.primaryColor, p.flipX, 56, 0.22);
      }
    } else if (move.moving) {
      p.x += move.x * spd * dt;
      p.y += move.y * spd * dt;
      p.walkPhase += dt * 12;
      if (Math.abs(move.x) > 0.1) p.flipX = move.x < 0;
    }
    this.world.resolveCircleCollision(p, 1.0);

    // Smooth player-following camera with gentle movement look-ahead
    const lookX = move.moving ? move.x * 58 : 0;
    const lookY = move.moving ? move.y * 42 : 0;
    const targetCamX = Math.max(0, Math.min(this.world.width - this.width, p.x + lookX - this.width / 2));
    const targetCamY = Math.max(0, Math.min(this.world.height - this.height, p.y + lookY - this.height / 2));
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camera.x += (targetCamX - this.camera.x) * camLerp;
    this.camera.y += (targetCamY - this.camera.y) * camLerp;

    // Update Open-World Chests & Shrines
    this.world.update(this, dt);

    // Aiming & Basic Attack (world-space coordinates!)
    const autoAtk = this.save.data.settings.autoAttack;
    const nearest = this.findNearestEnemy(p.x, p.y, p.char.stats.range + 180);
    const nearestChest = !nearest
      ? this.world.chests.find((ch) => Math.hypot(ch.x - p.x, ch.y - p.y) <= 340)
      : null;
    const autoTarget = nearest || nearestChest;
    if (autoAtk && autoTarget) {
      p.aimAngle = Math.atan2(autoTarget.y - p.y, autoTarget.x - p.x);
      if (!move.moving) p.flipX = Math.cos(p.aimAngle) < 0;
    } else if (this.input.mouse.active) {
      const worldMx = this.input.mouse.x + this.camera.x;
      const worldMy = this.input.mouse.y + this.camera.y;
      p.aimAngle = Math.atan2(worldMy - p.y, worldMx - p.x);
    } else if (move.moving) {
      p.aimAngle = Math.atan2(move.y, move.x);
    }

    p.attackTimer -= dt;
    const wantsFire = autoAtk ? !!autoTarget : this.input.isManualAttackHeld();
    if (wantsFire && p.attackTimer <= 0) {
      const rateBonus =
        (p.feastTimer > 0 ? 1.35 : 1) *
        (p.bloodMoonTimer > 0 ? 1.4 : 1) *
        (p.shrineBuffTimer > 0 ? 1.35 : 1);
      p.attackTimer = 1 / (p.char.stats.attackRate * p.attackRateMult * rateBonus);
      fireBasicAttack(this, p.aimAngle);
    }

    // Update GPT Dragon Drones
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const dr = this.drones[i];
      dr.life -= dt;
      if (dr.life <= 0) { this.drones.splice(i, 1); continue; }
      dr.angle += dt * 2.5;
      dr.fireTimer -= dt;
      if (dr.fireTimer <= 0) {
        dr.fireTimer = p.dragonTurbo ? 0.42 : 0.78;
        const dx = p.x + Math.cos(dr.angle) * 64;
        const dy = p.y + Math.sin(dr.angle) * 64;
        const t = this.findNearestEnemy(dx, dy, 460);
        if (t) {
          const ang = Math.atan2(t.y - dy, t.x - dx);
          this.spawnPlayerBullet({
            x: dx, y: dy, vx: Math.cos(ang) * 780, vy: Math.sin(ang) * 780,
            radius: 6, dmg: this.getPlayerAttackPower() * 0.65,
            color: '#c4b5fd', secondary: '#7dd3fc', pierce: 1, life: 0.7, shape: 'star',
          });
        }
      }
    }

    // Update Gemini Starnet E
    if (p.starnetTimer > 0) {
      p.starnetTick -= dt;
      if (p.starnetTick <= 0) {
        p.starnetTick = 0.28;
        const r = 148 * p.aoeMult;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
            this.damageEnemy(e, p.starnetDmg, { skill: true });
          }
        }
      }
    }

    // Update Grok Blood Moon lightning strikes
    if (p.bloodMoonTimer > 0) {
      p.bloodBoltTimer -= dt;
      const nearby = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) <= 680);
      if (p.bloodBoltTimer <= 0 && nearby.length > 0) {
        p.bloodBoltTimer = 0.34;
        const t = nearby[Math.floor(Math.random() * nearby.length)];
        this.vfx.spawnLightning(t.x + (Math.random() - 0.5) * 40, this.camera.y - 30, t.x, t.y, {
          color: '#f43f5e', duration: 0.28, width: 4, jagged: 18,
        });
        this.damageEnemy(t, this.getPlayerAttackPower() * 2.1, { forceCrit: true, skill: true });
      }
    }

    // Update Orbital Blades upgrade
    if (p.orbitals > 0) {
      const orbitR = 76 * p.aoeMult;
      for (let i = 0; i < p.orbitals; i++) {
        const ang = this.time * 4.2 + (i / p.orbitals) * Math.PI * 2;
        const ox = p.x + Math.cos(ang) * orbitR;
        const oy = p.y + Math.sin(ang) * orbitR;
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - ox, e.y - oy) <= 18 + e.radius) {
            if (!e._orbitCd || this.time - e._orbitCd > 0.28) {
              e._orbitCd = this.time;
              this.damageEnemy(e, this.getPlayerAttackPower() * 0.72);
            }
          }
        }
      }
    }

    // Update Homing Micro-Swarm upgrade
    if (p.homingLevel > 0) {
      p.homingTimer -= dt;
      if (p.homingTimer <= 0) {
        p.homingTimer = Math.max(0.85, 2.2 - p.homingLevel * 0.25);
        const count = 1 + p.homingLevel;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + this.time;
          this.spawnPlayerBullet({
            x: p.x, y: p.y, vx: Math.cos(ang) * 460, vy: Math.sin(ang) * 460,
            radius: 7, dmg: this.getPlayerAttackPower() * 0.95,
            color: '#a78bfa', secondary: '#38bdf8', pierce: 0, life: 1.5, shape: 'prism', homing: 6.2,
          });
        }
      }
    }

    // Update Frost Aura upgrade
    if (p.frostAuraLevel > 0) {
      p.frostTick -= dt;
      if (p.frostTick <= 0) {
        p.frostTick = 0.45;
        const r = (105 + p.frostAuraLevel * 22) * p.aoeMult;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
            e.slowTimer = Math.max(e.slowTimer, 1.4);
            this.damageEnemy(e, this.getPlayerAttackPower() * 0.34 * p.frostAuraLevel, { noChain: true });
          }
        }
      }
    }

    // Update Persistent Zones (Whirlpool, Sanctuary, Bomb warnings)
    for (let i = this.vfx.zones.length - 1; i >= 0; i--) {
      const z = this.vfx.zones[i];
      z.life -= dt;
      if (z.kind === 'whirlpool') {
        z.tickTimer -= dt;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - z.x, e.y - z.y);
          if (d <= z.radius + e.radius) {
            if (!e.isBoss && d > 12) {
              e.x += ((z.x - e.x) / d) * 145 * dt;
              e.y += ((z.y - e.y) / d) * 145 * dt;
            }
            e.slowTimer = Math.max(e.slowTimer, 0.4);
          }
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.35;
          for (const e of this.enemies) {
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
              this.damageEnemy(e, z.dmg, { skill: true });
            }
          }
        }
      } else if (z.kind === 'sanctuary') {
        z.tickTimer -= dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.45;
          if (Math.hypot(p.x - z.x, p.y - z.y) <= z.radius) {
            p.hp = Math.min(p.maxHp, p.hp + 3);
            grantClaudePages(this, 1);
          }
          for (const e of this.enemies) {
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
              e.slowTimer = Math.max(e.slowTimer, 1.0);
              this.damageEnemy(e, z.dmg, { skill: true });
            }
          }
        }
      } else if (z.kind === 'bomb_warn' && z.life <= 0) {
        this.vfx.spawnRing(z.x, z.y, { startR: 12, endR: z.radius * 1.15, color: '#fb7185', fill: '#f43f5e', duration: 0.35 });
        this.vfx.spawnParticles(z.x, z.y, { count: 18, color: '#fb7185', secondaryColor: '#fde047', speedMax: 230 });
        this.audio.playHit(false, true);
        if (Math.hypot(p.x - z.x, p.y - z.y) <= z.radius) {
          this.damagePlayer(z.dmg, z.x, z.y);
        }
      }
      if (z.life <= 0) this.vfx.zones.splice(i, 1);
    }

    // Scheduled events (Meteor showers, dash bombs)
    for (let i = this.scheduledEvents.length - 1; i >= 0; i--) {
      const ev = this.scheduledEvents[i];
      ev.timer -= dt;
      if (ev.timer > 0) continue;
      if (ev.type === 'meteor_shower') {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * ev.radius;
        const mx = Math.max(this.arena.left + 40, Math.min(this.arena.right - 40, ev.cx + Math.cos(ang) * rad));
        const my = Math.max(this.arena.top + 40, Math.min(this.arena.bottom - 40, ev.cy + Math.sin(ang) * rad));
        this.vfx.spawnBeam(mx + 65, my - 210, mx, my, { color: '#22d3ee', coreColor: '#ffffff', width: 16, duration: 0.24 });
        this.vfx.spawnRing(mx, my, { startR: 10, endR: 92, color: '#818cf8', fill: '#22d3ee', duration: 0.34 });
        this.vfx.spawnParticles(mx, my, { count: 14, color: '#22d3ee', secondaryColor: '#c4b5fd', speedMax: 220, shape: 'star' });
        this.audio.playHit(true, false);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - mx, e.y - my) <= 95 + e.radius) {
            this.damageEnemy(e, ev.dmg, { heavy: true, skill: true });
          }
        }
        ev.remaining -= 1;
        ev.timer = ev.interval;
        if (ev.remaining <= 0) this.scheduledEvents.splice(i, 1);
      } else if (ev.type === 'dash_bomb') {
        this.vfx.spawnRing(ev.x, ev.y, { startR: 15, endR: ev.radius, color: p.char.primaryColor, duration: 0.34 });
        this.vfx.spawnParticles(ev.x, ev.y, { count: 20, color: p.char.primaryColor, speedMax: 240, shape: 'star' });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - ev.x, e.y - ev.y) <= ev.radius + e.radius) {
            e.slowTimer = Math.max(e.slowTimer, 1.5);
            this.damageEnemy(e, ev.dmg, { heavy: true });
          }
        }
        this.scheduledEvents.splice(i, 1);
      }
    }

    // Update Player Bullets
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const b = this.playerBullets[i];
      b.life -= dt;
      if (b.life <= 0) { this.playerBullets.splice(i, 1); continue; }
      if (b.homing > 0) {
        const t = this.findNearestEnemy(b.x, b.y, 400);
        if (t) {
          const desired = Math.atan2(t.y - b.y, t.x - b.x);
          const speed = Math.hypot(b.vx, b.vy);
          let cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cur += Math.max(-b.homing * dt, Math.min(b.homing * dt, diff));
          b.vx = Math.cos(cur) * speed;
          b.vy = Math.sin(cur) * speed;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < this.arena.left - 40 || b.x > this.arena.right + 40 || b.y < this.arena.top - 40 || b.y > this.arena.bottom + 40) {
        this.playerBullets.splice(i, 1);
        continue;
      }
      let remove = false;
      // Check Supply Chest hits
      for (const ch of this.world.chests) {
        if (Math.hypot(ch.x - b.x, ch.y - b.y) <= b.radius + ch.radius) {
          this.world.damageChest(this, ch, b.dmg);
          if (b.pierce <= 0) { remove = true; break; }
        }
      }
      if (remove) { this.playerBullets.splice(i, 1); continue; }
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) <= b.radius + e.radius) {
          b.hitIds.add(e.id);
          this.damageEnemy(e, b.dmg);
          if (b.chill) e.slowTimer = Math.max(e.slowTimer, b.chill);
          if (b.grantPage) grantClaudePages(this, 1);
          if (b.forceChain) this.triggerChainLightning(e, b.dmg * 0.75, 3);
          if (b.pierce > 0) {
            b.pierce -= 1;
            b.dmg *= 0.85;
          } else {
            remove = true;
            break;
          }
        }
      }
      if (remove) this.playerBullets.splice(i, 1);
    }

    // Update Enemy Bullets (blocked by world cover pillars!)
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0 || b.x < this.arena.left - 30 || b.x > this.arena.right + 30 || b.y < this.arena.top - 30 || b.y > this.arena.bottom + 30 || Math.hypot(b.x - p.x, b.y - p.y) > 1050) {
        this.enemyBullets.splice(i, 1);
        continue;
      }
      if (this.world.hitsPillar(b.x, b.y, b.radius)) {
        this.vfx.spawnParticles(b.x, b.y, { count: 4, color: b.color, speedMax: 110, sizeMax: 3.5 });
        this.enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(b.x - p.x, b.y - p.y) <= b.radius + p.radius * 0.78) {
        this.enemyBullets.splice(i, 1);
        this.damagePlayer(b.dmg, b.x, b.y);
      }
    }

    // Wave & Boss Director
    this.spawnTimer -= dt;
    const activeBoss = this.enemies.find((e) => e.isBoss);
    const maxEnemies = activeBoss ? 22 : Math.min(44, 14 + Math.floor(this.elapsed / 9));
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const batch = this.elapsed > 75 ? 3 : this.elapsed > 30 ? 2 : 1;
      for (let i = 0; i < batch; i++) this.spawnSingleEnemy();
      this.spawnTimer = Math.max(0.45, 1.35 - this.elapsed * 0.0055);
    }
    if (this.elapsed >= this.nextEliteTime) {
      this.nextEliteTime = this.elapsed + 36;
      const el = this.spawnSingleEnemy('elite');
      this.vfx.spawnBanner(el.x, el.y - 36, `⚡ ${el.name} 出现!`, '#fde047');
    }
    if (!activeBoss && this.elapsed >= this.nextBossTime) {
      this.spawnBossEncounter();
    }

    // Update Enemies & Separation + Far Wrap-Around + Player Collision
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) { this.enemies.splice(i, 1); continue; }
      // Wrap stranded regular enemies ahead of moving player so open world stays lively
      if (!e.isBoss && !e.isElite && Math.hypot(e.x - p.x, e.y - p.y) > 1380) {
        const ang = Math.random() * Math.PI * 2;
        e.x = Math.max(this.arena.left + 40, Math.min(this.arena.right - 40, p.x + Math.cos(ang) * 740));
        e.y = Math.max(this.arena.top + 40, Math.min(this.arena.bottom - 40, p.y + Math.sin(ang) * 740));
      }
      updateEnemyAI(this, e, dt);

      // Soft separation between non-boss enemies
      if (!e.isBoss) {
        for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
          const o = this.enemies[j];
          if (o.isBoss) continue;
          const dx = e.x - o.x;
          const dy = e.y - o.y;
          const d = Math.hypot(dx, dy);
          const minD = e.radius + o.radius;
          if (d > 0.1 && d < minD) {
            const push = (minD - d) * 0.35;
            e.x += (dx / d) * push;
            e.y += (dy / d) * push;
            o.x -= (dx / d) * push;
            o.y -= (dy / d) * push;
          }
        }
      }

      if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius * 0.85) {
        this.damagePlayer(e.dmg, e.x, e.y);
      }
    }

    // Update Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) { this.pickups.splice(i, 1); continue; }
      const d = Math.hypot(p.x - pk.x, p.y - pk.y);
      if (d <= p.pickupRadius) {
        const pull = 460 * dt;
        pk.x += ((p.x - pk.x) / Math.max(1, d)) * pull;
        pk.y += ((p.y - pk.y) / Math.max(1, d)) * pull;
      }
      if (d <= p.radius + 14) {
        this.pickups.splice(i, 1);
        if (pk.kind === 'exp') {
          this.audio.playPickup(false);
          this.gainExp(pk.value);
          if (p.char.id === 'deepseek') {
            p.feastTimer = Math.max(p.feastTimer, p.doubleWhale ? 5.0 : 2.6);
          }
        } else if (pk.kind === 'gold') {
          this.audio.playPickup(true);
          this.gold += pk.value;
          if (p.char.id === 'deepseek') {
            p.feastTimer = Math.max(p.feastTimer, p.doubleWhale ? 5.0 : 2.6);
          }
        } else if (pk.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + pk.value);
          this.vfx.spawnDamageNumber(p.x, p.y - 24, pk.value, { heal: true, fb: this.feedback });
          this.audio.playPickup(true);
        }
      }
    }

    // Ambient motes
    for (const m of this.ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 0) { m.y = this.height; m.x = Math.random() * this.width; }
      if (m.x < 0) m.x = this.width;
      if (m.x > this.width) m.x = 0;
    }

    this.vfx.update(dt);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const shake = this.vfx.getShakeOffset();
    const camX = this.camera.x - shake.x;
    const camY = this.camera.y - shake.y;

    // ===== WORLD SPACE PASS =====
    ctx.save();
    ctx.translate(-camX, -camY);

    this.world.renderFloor(ctx, this.camera, this.width, this.height, this.time);
    this.vfx.renderGroundEffects(ctx, this.time);
    this.world.renderProps(ctx, this.camera, this.width, this.height, this.time);

    if (this.player) {
      this.renderPickups(ctx);
      this.vfx.renderAfterimages(ctx);
      this.renderPlayerAuras(ctx);
      const bossImg = this.assets.get(`boss:${this.stage.id}`);
      for (const e of this.enemies) {
        // View-cull far offscreen regular enemies (keep bosses & active beams drawn)
        if (!e.isBoss && (e.x < camX - 120 || e.x > camX + this.width + 120 || e.y < camY - 120 || e.y > camY + this.height + 120)) {
          continue;
        }
        renderEnemy(ctx, e, this.time, e.isBoss ? bossImg : null);
      }
      this.renderPlayer(ctx);
      this.renderDronesAndOrbitals(ctx);
      this.renderBullets(ctx);
    }

    this.vfx.renderForegroundEffects(ctx);
    ctx.restore();

    // ===== SCREEN SPACE PASS (Ambient motes, flash, Minimap Radar & Off-screen Arrows) =====
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.ambientMotes) {
      ctx.globalAlpha = 0.22 + 0.22 * Math.sin(this.time * 2.5 + m.phase);
      ctx.fillStyle = this.stage.accentColor;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this.vfx.renderScreenOverlay(ctx);
    if (this.player && this.state !== 'idle') {
      this.world.renderMinimapAndPointers(ctx, this);
    }
  }

  renderPickups(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pk of this.pickups) {
      const bob = Math.sin(this.time * 6 + pk.x) * 2.5;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      if (pk.kind === 'exp') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.lineTo(-6, 0); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (pk.kind === 'gold') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-3, -7, 6, 14);
        ctx.fillRect(-7, -3, 14, 6);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderPlayerAuras(ctx) {
    const p = this.player;
    // Frost Aura
    if (p.frostAuraLevel > 0) {
      const r = (105 + p.frostAuraLevel * 22) * p.aoeMult;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Gemini Starnet laser polygon
    if (p.starnetTimer > 0) {
      const r = 148 * p.aoeMult;
      const n = p.starnetNodes;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = this.time * 2.1 + (i / n) * Math.PI * 2;
        pts.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % n];
        const c = pts[(i + 2) % n];
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
      for (const pt of pts) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Grok Parry Ring
    if (p.parryTimer > 0) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  renderPlayer(ctx) {
    const p = this.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Character glow halo under feet
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 12, 4, 0, 12, 34);
    g.addColorStop(0, p.char.glowColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 14, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Shield ring
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle aim reticle arrow
    ctx.save();
    ctx.rotate(p.aimAngle);
    ctx.fillStyle = p.char.primaryColor;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(36, 0);
    ctx.lineTo(27, -5.5);
    ctx.lineTo(27, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Walking bob & squash-stretch
    const bob = Math.sin(p.walkPhase) * 3;
    const tilt = Math.sin(p.walkPhase) * 0.05;
    ctx.translate(0, bob);
    ctx.rotate(tilt);
    if (p.flipX) ctx.scale(-1, 1);

    const sprite = this.assets.get(`sprite:${p.char.id}`);
    if (sprite) {
      const sz = 78;
      if (p.invuln > 0 && Math.floor(this.time * 20) % 2 === 0 && p.hitFlash > 0) {
        ctx.globalAlpha = 0.55;
      }
      ctx.drawImage(sprite, -sz / 2, -sz / 2 - 8, sz, sz);
    } else {
      ctx.fillStyle = p.char.primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderDronesAndOrbitals(ctx) {
    const p = this.player;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dr of this.drones) {
      const dx = p.x + Math.cos(dr.angle) * 64;
      const dy = p.y + Math.sin(dr.angle) * 64;
      ctx.fillStyle = '#c4b5fd';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 10); ctx.lineTo(dx + 8, dy); ctx.lineTo(dx, dy + 10); ctx.lineTo(dx - 8, dy); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(dx, dy, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    if (p.orbitals > 0) {
      const orbitR = 76 * p.aoeMult;
      for (let i = 0; i < p.orbitals; i++) {
        const ang = this.time * 4.2 + (i / p.orbitals) * Math.PI * 2;
        const ox = p.x + Math.cos(ang) * orbitR;
        const oy = p.y + Math.sin(ang) * orbitR;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(-8, -6); ctx.lineTo(-4, 0); ctx.lineTo(-8, 6); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  renderBullets(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.playerBullets) {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.fillStyle = b.color;
      if (b.shape === 'crescent') {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(-6, 0, b.radius, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (b.shape === 'wave') {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(-4, 0, b.radius, -0.95, 0.95);
        ctx.stroke();
      } else if (b.shape === 'page') {
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.radius * 0.9, -b.radius * 0.65, b.radius * 1.8, b.radius * 1.3);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-b.radius * 0.9, -b.radius * 0.65, b.radius * 1.8, b.radius * 1.3);
      } else if (b.shape === 'prism') {
        ctx.beginPath();
        ctx.moveTo(b.radius * 1.8, 0); ctx.lineTo(0, -b.radius * 0.65); ctx.lineTo(-b.radius * 1.2, 0); ctx.lineTo(0, b.radius * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(2, 0, b.radius * 0.35, 0, Math.PI * 2); ctx.fill();
      } else {
        // Starlight bolt
        ctx.beginPath();
        ctx.ellipse(0, 0, b.radius * 1.5, b.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(2, 0, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Enemy bullets (crisp glowing red/magenta orbs with bright cores)
    ctx.globalCompositeOperation = 'source-over';
    for (const b of this.enemyBullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(0, 0, b.radius + 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff1f2';
      ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
