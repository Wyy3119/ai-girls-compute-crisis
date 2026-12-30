import { getCharacterById, resolveCharacterWithOutfit } from '../data/characters.js?v=15';
import { getStageById } from '../data/stages.js';
import { rollUpgradeChoices } from '../data/upgrades.js?v=10';
import { VFXSystem } from './vfx.js?v=13';
import { fireBasicAttack, castSkill, grantClaudePages } from './skills.js?v=13';
import { createEnemy, createBoss, updateEnemyAI, renderEnemy } from './enemies.js?v=13';
import { WorldMap } from './world.js?v=10';

export const DIFFICULTY_MODES = {
  normal: { id: 'normal', label: '标准挑战', hpMult: 0.88, bossHp: 0.88, dmg: 0.88, bulletSpd: 0.94, spawnRate: 0.95, crystalMult: 1.0 },
  hard: { id: 'hard', label: '困难模式', hpMult: 1.18, bossHp: 1.22, dmg: 1.08, bulletSpd: 1.08, spawnRate: 1.10, crystalMult: 1.35 },
  inferno: { id: 'inferno', label: '炼狱弹幕', hpMult: 1.55, bossHp: 1.65, dmg: 1.28, bulletSpd: 1.20, spawnRate: 1.25, crystalMult: 1.8 },
};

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
    this.nextBossTime = 55;
    this.nextEliteTime = 26;
    this.nextTideTime = 42;
    this.spawnTimer = 0.55;
    this.difficultyCfg = DIFFICULTY_MODES.normal;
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

  startRun(charId, stageId, difficultyId = 'normal', outfitId = 'default') {
    this.char = resolveCharacterWithOutfit(charId, outfitId);
    this.stage = getStageById(stageId);
    this.difficultyCfg = DIFFICULTY_MODES[difficultyId] || DIFFICULTY_MODES.normal;
    this.world.init(this.stage, this.assets.get(`stage:${this.stage.id}`));
    this.arena = this.world.bounds;
    const meta = this.save.getMetaBonuses();
    const base = this.char.stats;

    this.player = {
      char: this.char,
      outfitId: this.char.outfitId || 'default',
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
      expNext: 125,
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
      ricochet: 0,
      gravityShotLevel: 0,
      executeMult: 0,
      skillEchoChance: 0,
      berserkLevel: 0,
      berserkShieldCd: 0,
      virusLevel: 0,
      magnetPulseLevel: 0,
      magnetPulseTimer: 7.0,
      rerolls: 2,
      luck: 0,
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
      gptOverloadTimer: 0,
      grokCounterWindow: 0,
      gemHasteTimer: 0,
      starnetTimer: 0,
      starnetNodes: 5,
      starnetDmg: 0,
      starnetTick: 0,
      parryTimer: 0,
      bloodMoonTimer: 0,
      bloodBoltTimer: 0,
      claudePages: 0,
      claudeSeals: 0,
      claudeMaxSeals: 8,
      claudeSealAutoTimer: 2.2,
      gptMultiBeam: 0,
      gptCorePull: 0,
      gptDroneBeam: 0,
      gptRefractBonus: 0,
      dsFeastRegen: 0,
      dsBigVortex: 0,
      dsWaveEcho: 0,
      dsLowCost: 0,
      gemFastRes: 0,
      gemAnchorCap: 0,
      gemNetReflect: 0,
      gemBlinkHaste: 0,
      grokWideAxe: 0,
      grokMarkSpread: 0,
      grokProParry: 0,
      grokFuryAmp: 0,
      claudeAuditDot: 0,
      claudePageSplit: 0,
      claudeMobileSanc: false,
      claudeSealAuto: 0,
      upgradeStacks: {},
      walkPhase: 0,
      anim: {
        moving: false,
        moveX: 0,
        moveY: 0,
        moveSpeedRatio: 0,
        lean: 0,
        hopHeight: 0,
        stepTimer: 0,
        attackRecoil: 0,
        attackAngle: 0,
        attackSwingDir: 1,
        skillPose: null,
        hurtTimer: 0,
        trail: [],
        ripples: [],
        bats: [],
      },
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
    this.nextBossTime = 55;
    this.nextEliteTime = 25;
    this.nextTideTime = 42;
    this.spawnTimer = 0.45;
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

  getPlayerSprite() {
    const p = this.player;
    if (!p) return null;
    return this.assets.get(`sprite:${p.char.id}:${p.outfitId || 'default'}`) || this.assets.get(`sprite:${p.char.id}`);
  }

  getPlayerPortrait() {
    const p = this.player;
    if (!p) return null;
    return this.assets.get(`portrait:${p.char.id}:${p.outfitId || 'default'}`) || this.assets.get(`portrait:${p.char.id}`);
  }

  getPlayerAttackPower() {
    const p = this.player;
    const comboMult = 1 + Math.min(0.45, Math.floor(this.combo / 15) * p.comboDmgScale);
    const levelMult = 1 + (p.level - 1) * 0.025;
    const bloodMult = p.bloodMoonTimer > 0 ? 1.25 : 1;
    const shrineMult = p.shrineBuffTimer > 0 ? 1.28 : 1;
    const missingPct = Math.max(0, 1 - p.hp / Math.max(1, p.maxHp));
    const berserkMult = p.berserkLevel > 0 ? 1 + (missingPct * 10) * 0.07 * p.berserkLevel : 1;
    return p.char.stats.atk * p.atkMult * comboMult * levelMult * bloodMult * shrineMult * berserkMult;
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
      this.vfx.spawnAfterimage(bx, by, this.getPlayerSprite(), p.char.primaryColor, p.flipX, 58, 0.48);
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
      ricochet: 0,
      homing: 0,
      ...b,
    });
  }

  detonateHoloAnchor(z) {
    const p = this.player;
    const r = 148 * p.aoeMult;
    const dmg = this.getPlayerAttackPower() * (2.0 + (p.gemAnchorCap || 1) * 0.7);
    this.vfx.spawnRing(z.x, z.y, { startR: 12, endR: r, color: '#a78bfa', fill: '#38bdf8', lineWidth: 5, duration: 0.36, runes: true });
    this.vfx.spawnParticles(z.x, z.y, { count: 22, color: '#a78bfa', secondaryColor: '#38bdf8', speedMax: 270, shape: 'star' });
    this.audio.playHit(true, true);
    for (const e of this.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= r + e.radius) {
        this.damageEnemy(e, dmg, { heavy: true, skill: true, color: '#c4b5fd' });
      }
    }
  }

  detonateGravityOrb(b) {
    const p = this.player;
    const lvl = b.gravityLvl || 1;
    const r = (135 + lvl * 34) * p.aoeMult;
    this.vfx.spawnRing(b.x, b.y, { startR: r * 0.85, endR: 14, color: '#c084fc', fill: '#4c1d95', lineWidth: 6, duration: 0.36, runes: true });
    this.vfx.spawnRing(b.x, b.y, { startR: 12, endR: r, color: '#38bdf8', lineWidth: 3.5, duration: 0.38 });
    this.vfx.spawnParticles(b.x, b.y, { count: 24, color: '#c084fc', secondaryColor: '#38bdf8', speedMax: 240, shape: 'star' });
    this.audio.playHit(true, true);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - b.x, e.y - b.y);
      if (d <= r + e.radius) {
        if (!e.isBoss && d > 16) {
          e.x += ((b.x - e.x) / d) * Math.min(d * 0.65, 92);
          e.y += ((b.y - e.y) / d) * Math.min(d * 0.65, 92);
        }
        e.slowTimer = Math.max(e.slowTimer, 1.5);
        this.damageEnemy(e, b.dmg, { heavy: true, color: '#c084fc' });
      }
    }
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
    const mode = this.difficultyCfg;
    const stageScale = 1 + (this.stage.difficulty - 1) * 0.18;
    const timeScale = 1 + this.elapsed / 46 + Math.pow(this.elapsed / 115, 2) * 1.45;
    const diffScale = timeScale * stageScale * mode.hpMult;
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
      if (this.elapsed < 22) type = r < 0.62 ? 'swarmer' : r < 0.85 ? 'shooter' : 'charger';
      else if (this.elapsed < 60) type = r < 0.34 ? 'swarmer' : r < 0.54 ? 'charger' : r < 0.72 ? 'shooter' : r < 0.84 ? 'sniper' : r < 0.94 ? 'splitter' : 'bomber';
      else type = r < 0.24 ? 'swarmer' : r < 0.42 ? 'charger' : r < 0.56 ? 'shooter' : r < 0.70 ? 'sniper' : r < 0.82 ? 'bomber' : r < 0.92 ? 'splitter' : 'tank';
    }
    const e = createEnemy(type, x, y, this.stage, diffScale, mode.dmg);
    this.enemies.push(e);
    this.vfx.spawnRing(x, y, { startR: 6, endR: e.radius * 1.8, color: e.color, duration: 0.3 });
    return e;
  }

  spawnTideWave() {
    const p = this.player;
    const count = Math.min(18, 9 + Math.floor(this.elapsed / 35));
    this.bossWarnText = '⚠️ 算力潮汐 · 四面合围!';
    this.bossWarnTimer = 2.2;
    this.audio.playBossWarn();
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = 560;
      const x = Math.max(this.arena.left + 45, Math.min(this.arena.right - 45, p.x + Math.cos(ang) * dist));
      const y = Math.max(this.arena.top + 45, Math.min(this.arena.bottom - 45, p.y + Math.sin(ang) * dist));
      const t = i % 3 === 0 ? 'charger' : i % 5 === 0 ? 'sniper' : 'swarmer';
      const stageScale = 1 + (this.stage.difficulty - 1) * 0.18;
      const diffScale = (1 + this.elapsed / 46 + Math.pow(this.elapsed / 115, 2) * 1.45) * stageScale * this.difficultyCfg.hpMult;
      const e = createEnemy(t, x, y, this.stage, diffScale, this.difficultyCfg.dmg);
      this.enemies.push(e);
      this.vfx.spawnRing(x, y, { startR: 8, endR: 36, color: '#fb7185', duration: 0.35 });
    }
  }

  spawnBossEncounter() {
    const p = this.player;
    const ang = p.aimAngle || 0;
    const bx = Math.max(this.arena.left + 120, Math.min(this.arena.right - 120, p.x + Math.cos(ang) * 430));
    const by = Math.max(this.arena.top + 120, Math.min(this.arena.bottom - 120, p.y + Math.sin(ang) * 320));
    const boss = createBoss(this.stage, this.nextBossTier, bx, by, this.difficultyCfg);
    this.enemies.push(boss);
    this.nextBossTier += 1;
    this.nextBossTime = this.elapsed + 80;
    this.bossWarnText = `⚠️ ${boss.name} 降临!`;
    this.bossWarnTimer = 2.6;
    this.audio.playBossWarn();
    this.vfx.flashScreen(boss.color, 0.28);
    this.vfx.spawnRing(bx, by, { startR: 25, endR: 290, color: boss.accent, lineWidth: 7, duration: 0.75, runes: true });
    this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 9.5, priority: 'event' });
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
    const missingPct = Math.max(0, 1 - p.hp / Math.max(1, p.maxHp));
    const berserkCrit = p.berserkLevel > 0 ? (missingPct * 10) * 0.03 * p.berserkLevel : 0;
    const isCrit = forceCrit || Math.random() < (p.critRate + berserkCrit);
    const grokFuryCritBonus = (p.char.id === 'grok' && p.grokFuryAmp > 0 && p.resource >= 60) ? 0.38 * p.grokFuryAmp : 0;
    let dmg = rawAmount * (isCrit ? (p.critDmg + grokFuryCritBonus) : 1) * (0.94 + Math.random() * 0.12);
    if (e.isBoss || e.isElite) dmg *= p.bossDmgMult;
    if ((e.auditTimer || 0) > 0) dmg *= 1.25;
    if (p.executeMult > 0 && e.hp / e.maxHp < 0.38) dmg *= (1 + p.executeMult);
    // Soft single-hit resilience on Bosses so multi-phase Boss fights stay exciting and can't be 1-shotted
    if (e.isBoss) {
      const cap = e.maxHp * 0.11;
      if (dmg > cap) dmg = cap + (dmg - cap) * 0.35;
    }
    dmg = Math.max(1, Math.round(dmg));

    e.hp -= dmg;
    if (this.feedback.hitFlash) e.hitFlash = 0.09;
    // Tactile hit knockback on regular enemies
    if (!e.isBoss) {
      const kd = Math.hypot(e.x - p.x, e.y - p.y) || 1;
      const push = heavy ? 190 : 85;
      e.knockX = ((e.x - p.x) / kd) * push;
      e.knockY = ((e.y - p.y) / kd) * push;
    }

    // Combo tracking
    this.combo += 1;
    this.comboTimer = 3.2;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    if (p.char.id === 'gpt' && this.combo % 15 === 0) {
      this.spawnDragonDrones(1);
    }

    // Audio & Hit feedback (punchy directional cross-slash sparks on crits/heavy + smart throttled camera thump!)
    this.audio.playHit(isCrit, heavy);
    if (this.feedback.critVfx && (isCrit || heavy)) {
      this.vfx.spawnHitSpark(e.x, e.y, {
        color: isCrit ? '#fde047' : p.char.primaryColor,
        secondary: p.char.secondaryColor,
        crit: isCrit,
        heavy,
      });
    }
    if (isCrit || heavy) {
      this.vfx.triggerFeedback(this.feedback, {
        heavy,
        crit: isCrit,
        shake: heavy ? 4.8 : 0,
        hitstop: heavy ? 0.032 : 0,
        vibrateMs: heavy ? 18 : 8,
        priority: heavy && skill ? 'skill' : 'normal',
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
      if ((p.resource >= 75 || p.bloodMoonTimer > 0) && p.critHealCd <= 0) {
        const heal = p.bloodMoonTimer > 0 ? 8 : 4;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        p.critHealCd = 0.2;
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

    // Data Virus DOT infection
    if (!noChain && p.virusLevel > 0) {
      e.virusTimer = Math.max(e.virusTimer || 0, 4.5);
      if (e.virusTick === undefined) e.virusTick = 0.45;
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

    // Data Virus contagion spread on death!
    if (p.virusLevel > 0 && (e.virusTimer || 0) > 0) {
      this.vfx.spawnRing(e.x, e.y, { startR: 10, endR: 135, color: '#4ade80', duration: 0.34 });
      const targets = this.enemies
        .filter((o) => o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) <= 220)
        .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
        .slice(0, 2 + p.virusLevel);
      for (const t of targets) {
        t.virusTimer = 4.5;
        t.virusTick = 0.4;
        this.vfx.spawnLightning(e.x, e.y, t.x, t.y, { color: '#4ade80', duration: 0.22, width: 2.2 });
      }
    }

    // Grok Exclusive: X 血印瘟疫 — burst crimson AoE & spread X-Blood Mark to 2 nearby enemies!
    if (p.grokMarkSpread > 0 && (e.bloodMarkTimer || 0) > 0) {
      const r = 125 * p.aoeMult;
      this.vfx.spawnRing(e.x, e.y, { startR: 10, endR: r, color: '#f43f5e', fill: '#fbbf24', duration: 0.32 });
      const spreadDmg = this.getPlayerAttackPower() * (1.5 * p.grokMarkSpread);
      let spreadCnt = 0;
      for (const other of this.enemies) {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, other.y - e.y) <= r + other.radius) {
          this.damageEnemy(other, spreadDmg, { noChain: true, color: '#fb7185' });
          if (spreadCnt < 2 && other.hp > 0) {
            other.bloodMarkTimer = 6.5;
            spreadCnt += 1;
          }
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
    if (e.isElite || e.isBoss || Math.random() < 0.065) {
      this.pickups.push({ kind: 'heal', x: e.x, y: e.y, value: e.isBoss ? 55 : 26, life: 26 });
    }
    // Rare Magnet Vacuum Orb from Elites (38%) & Bosses (100%)!
    if (e.isBoss || (e.isElite && Math.random() < 0.38)) {
      this.pickups.push({ kind: 'magnet', x: e.x + 18, y: e.y - 12, value: 1, life: 38 });
    }

    if (e.isBoss) {
      this.bossesDefeated += 1;
      this.audio.playBossDefeat();
      this.vfx.flashScreen('#fde047', 0.42);
      this.vfx.spawnRing(e.x, e.y, { startR: 25, endR: 380, color: '#fde047', lineWidth: 8, duration: 0.85, runes: true });
      this.vfx.spawnBanner(e.x, e.y - 30, `🏆 击破 ${e.name}!`, '#fde047');
      this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 11, hitstop: 0.06, vibrateMs: 50, priority: 'event' });
      if (this.bossesDefeated >= 3 && !this.victoryShown && !this.endlessMode) {
        this.victoryShown = true;
        this.endRun(true);
      }
    }
  }

  damagePlayer(amount, srcX = 0, srcY = 0) {
    const p = this.player;
    if (!p || p.invuln > 0) return;

    // Grok 0.45s Perfect Parry! Immediately resets Q and unlocks golden execution combo!
    if (p.parryTimer > 0) {
      p.parryTimer = 0;
      p.invuln = 0.65;
      p.grokCounterWindow = 5.0;
      p.cooldowns.q = 0;
      p.resource = Math.min(100, p.resource + 45);
      if (p.grokProParry > 0) {
        const healAmt = Math.round(p.maxHp * (0.18 * p.grokProParry));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        p.cooldowns.r = Math.max(0, p.cooldowns.r - 4 * p.grokProParry);
        this.vfx.spawnDamageNumber(p.x, p.y - 26, healAmt, { heal: true, fb: this.feedback });
      }
      this.parrySuccesses += 1;
      this.audio.playParry();
      this.vfx.flashScreen('#fb7185', 0.35);
      this.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 310, color: '#fb7185', fill: '#f43f5e', lineWidth: 7, duration: 0.5, runes: true });
      this.vfx.spawnBanner(
        p.x,
        p.y - 42,
        p.grokProParry > 0 ? '⚡ 无双弹反 · 回血+R减CD & Q处决就绪!' : '⚡ 0.3秒完美反击 · Q刷新处决就绪!',
        '#fde047'
      );
      this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 9.5, hitstop: 0.055, vibrateMs: 36, priority: 'event' });
      this.enemyBullets = this.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 320);
      const counterDmg = this.getPlayerAttackPower() * 5.0;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 320 + e.radius) {
          e.bloodMarkTimer = 7.0;
          this.damageEnemy(e, counterDmg, { forceCrit: true, heavy: true, skill: true });
        }
      }
      return;
    }

    let rem = Math.max(1, Math.round(amount));
    p.shieldRegenDelay = 5.2;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, rem);
      p.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      p.hp -= rem;
      this.vfx.spawnDamageNumber(p.x, p.y - 26, rem, { color: '#fb7185', text: `-${rem}`, fb: this.feedback });
      // Public Pool Upgrade: 背水超频核心 emergency shield below 35% HP!
      if (p.berserkLevel > 0 && p.hp > 0 && p.hp / p.maxHp < 0.35 && p.berserkShieldCd <= 0) {
        const shAmt = 65 * p.berserkLevel;
        p.shield = Math.max(p.shield, p.maxShield + shAmt);
        p.berserkShieldCd = 18;
        this.vfx.spawnRing(p.x, p.y, { startR: 16, endR: 155, color: '#f43f5e', duration: 0.45, runes: true });
        this.vfx.spawnBanner(p.x, p.y - 48, `💢 背水急救护盾 +${shAmt}!`, '#fb7185');
      }
    } else {
      this.vfx.spawnBanner(p.x, p.y - 26, '护盾吸收', '#38bdf8');
    }

    p.invuln = 0.52;
    p.hitFlash = 0.18;
    if (p.anim) p.anim.hurtTimer = 0.28;
    this.audio.playPlayerHurt();
    this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 7.8, vibrateMs: 30, priority: 'event' });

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
      p.expNext = Math.round(75 + p.level * 42 + Math.pow(p.level, 1.68) * 12);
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
      crystalMult: this.difficultyCfg?.crystalMult || 1,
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
    if (p.berserkShieldCd > 0) p.berserkShieldCd = Math.max(0, p.berserkShieldCd - dt);
    if (p.gemHasteTimer > 0) p.gemHasteTimer = Math.max(0, p.gemHasteTimer - dt);
    if (p.feastTimer > 0) {
      p.feastTimer = Math.max(0, p.feastTimer - dt);
      if (p.dsFeastRegen > 0) p.hp = Math.min(p.maxHp, p.hp + p.dsFeastRegen * dt);
    }
    if (p.shrineBuffTimer > 0) p.shrineBuffTimer = Math.max(0, p.shrineBuffTimer - dt);
    if (p.gptOverloadTimer > 0) p.gptOverloadTimer = Math.max(0, p.gptOverloadTimer - dt);
    if (p.grokCounterWindow > 0) p.grokCounterWindow = Math.max(0, p.grokCounterWindow - dt);
    if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
    if (p.bloodMoonTimer > 0) p.bloodMoonTimer = Math.max(0, p.bloodMoonTimer - dt);
    if (p.starnetTimer > 0) p.starnetTimer = Math.max(0, p.starnetTimer - dt);
    if (this.bossWarnTimer > 0) this.bossWarnTimer = Math.max(0, this.bossWarnTimer - dt);
    if (this.showcase.timer > 0) this.showcase.timer = Math.max(0, this.showcase.timer - dt);
    const cdTickRate = (p.feastTimer > 0 && p.dsLowCost > 0) ? 1 + 0.25 * p.dsLowCost : 1;
    for (const k of ['q', 'e', 'r']) {
      if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt * cdTickRate);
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
    const gemHasteSpd = p.gemHasteTimer > 0 ? 1 + 0.16 + 0.08 * (p.gemBlinkHaste || 1) : 1;
    const slowMult = inSlowZone ? 0.56 : 1;
    const spd = p.char.stats.speed * p.speedMult * feastSpeed * shrineSpeed * gemHasteSpd * slowMult;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashDirX * spd * 3.1 * dt;
      p.y += p.dashDirY * spd * 3.1 * dt;
      if (Math.random() < 0.78) {
        this.vfx.spawnAfterimage(p.x, p.y, this.getPlayerSprite(), p.char.primaryColor, p.flipX, 74, 0.25);
      }
    } else if (move.moving) {
      p.x += move.x * spd * dt;
      p.y += move.y * spd * dt;
      p.walkPhase += dt * 14;
      if (Math.abs(move.x) > 0.1) p.flipX = move.x < 0;
    }

    // Update Signature Character Locomotion State (Fly / Swim / Hover-Skate / Shadow-Glide / Graceful Stride)
    const anim = p.anim;
    anim.moving = move.moving && p.dashTimer <= 0;
    anim.moveX = move.x;
    anim.moveY = move.y;
    const targetSpeedRatio = (move.moving || p.dashTimer > 0) ? 1 : 0;
    anim.moveSpeedRatio += (targetSpeedRatio - anim.moveSpeedRatio) * Math.min(1, dt * 10);

    // Smooth bank/tilt ONLY along travel direction (zero side-to-side wobble!)
    const cid = p.char.id;
    const leanFactor = cid === 'gpt' ? 0.13 : cid === 'deepseek' ? 0.11 : cid === 'gemini' ? 0.14 : cid === 'grok' ? 0.12 : 0.04;
    const targetLean = p.dashTimer > 0 ? p.dashDirX * 0.18 : move.moving ? move.x * leanFactor : 0;
    anim.lean += (targetLean - anim.lean) * Math.min(1, dt * 10);

    if (anim.attackRecoil > 0) anim.attackRecoil = Math.max(0, anim.attackRecoil - dt * 6.5);
    if (anim.hurtTimer > 0) anim.hurtTimer = Math.max(0, anim.hurtTimer - dt);
    if (anim.skillPose) {
      anim.skillPose.t += dt;
      if (anim.skillPose.t >= anim.skillPose.dur) anim.skillPose = null;
    }

    // Record smooth ribbon trail positions for Fly / Swim / Hover-Skate / Shadow-Glide
    if (anim.moving || p.dashTimer > 0) {
      const last = anim.trail[anim.trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 10) {
        anim.trail.push({ x: p.x, y: p.y, life: 0.42, maxLife: 0.42 });
        if (anim.trail.length > 18) anim.trail.shift();
      }
    }
    for (let i = anim.trail.length - 1; i >= 0; i--) {
      anim.trail[i].life -= dt;
      if (anim.trail[i].life <= 0) anim.trail.splice(i, 1);
    }

    // Character-specific periodic locomotion emitters (water ripples / rune footprints / shadow bats / stardust)
    for (let i = anim.ripples.length - 1; i >= 0; i--) {
      anim.ripples[i].t += dt;
      if (anim.ripples[i].t >= anim.ripples[i].dur) anim.ripples.splice(i, 1);
    }
    for (let i = anim.bats.length - 1; i >= 0; i--) {
      const bt = anim.bats[i];
      bt.t += dt;
      bt.x += bt.vx * dt;
      bt.y += bt.vy * dt;
      if (bt.t >= bt.dur) anim.bats.splice(i, 1);
    }

    if (anim.moving || p.dashTimer > 0) {
      anim.stepTimer -= dt;
      if (anim.stepTimer <= 0) {
        if (cid === 'deepseek') {
          anim.stepTimer = 0.14;
          anim.ripples.push({ x: p.x, y: p.y + 18, t: 0, dur: 0.72, kind: 'wave', ang: Math.atan2(move.y, move.x) });
          this.vfx.spawnParticles(p.x - move.x * 16, p.y + 18, {
            count: 4, color: '#38bdf8', secondaryColor: '#f472b6', speedMin: 20, speedMax: 72, sizeMin: 2.2, sizeMax: 4.5, lifeMin: 0.28, lifeMax: 0.55, shape: 'petal',
          });
        } else if (cid === 'gpt') {
          anim.stepTimer = 0.12;
          this.vfx.spawnParticles(p.x - move.x * 14, p.y + 4, {
            count: 3, color: '#bae6fd', secondaryColor: '#c4b5fd', speedMin: 16, speedMax: 58, sizeMin: 2, sizeMax: 4.5, lifeMin: 0.28, lifeMax: 0.55, shape: 'star',
          });
        } else if (cid === 'gemini') {
          anim.stepTimer = 0.15;
          anim.ripples.push({ x: p.x, y: p.y + 18, t: 0, dur: 0.5, kind: 'chevron', ang: Math.atan2(move.y, move.x) });
          this.vfx.spawnParticles(p.x - move.x * 14, p.y + 18, {
            count: 3, color: '#c084fc', secondaryColor: '#38bdf8', speedMin: 18, speedMax: 60, sizeMin: 2, sizeMax: 4, lifeMin: 0.22, lifeMax: 0.42, shape: 'star',
          });
        } else if (cid === 'grok') {
          anim.stepTimer = 0.13;
          // Bold fluttering gothic bat swarm (2 bats per burst!)
          for (let b = 0; b < 2; b++) {
            anim.bats.push({
              x: p.x + (Math.random() - 0.5) * 34,
              y: p.y - 6 + (Math.random() - 0.5) * 30,
              vx: -move.x * 68 + (Math.random() - 0.5) * 55,
              vy: -move.y * 68 - 22 + (Math.random() - 0.5) * 42,
              t: 0,
              dur: 0.85 + Math.random() * 0.25,
              scale: 0.95 + Math.random() * 0.45,
              phase: Math.random() * Math.PI * 2,
            });
          }
          this.vfx.spawnParticles(p.x - move.x * 10, p.y + 12, {
            count: 3, color: '#f43f5e', secondaryColor: '#fbbf24', speedMin: 24, speedMax: 78, sizeMin: 2, sizeMax: 4.2, lifeMin: 0.22, lifeMax: 0.42, shape: 'star',
          });
        } else {
          // Claude: ornate golden-amber filigree step seal + glowing quill sparks
          anim.stepTimer = 0.24;
          anim.ripples.push({ x: p.x, y: p.y + 24, t: 0, dur: 0.72, kind: 'rune' });
          this.vfx.spawnParticles(p.x, p.y + 14, {
            count: 3, color: '#fb923c', secondaryColor: '#fde047', speedMin: 14, speedMax: 45, sizeMin: 2, sizeMax: 4, lifeMin: 0.28, lifeMax: 0.52, shape: 'star',
          });
        }
      }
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
        (p.shrineBuffTimer > 0 ? 1.35 : 1) *
        (p.gemHasteTimer > 0 ? 1 + 0.25 + 0.10 * (p.gemBlinkHaste || 1) : 1) *
        (p.char.id === 'grok' && p.grokFuryAmp > 0 && p.resource >= 60 ? 1 + 0.32 * p.grokFuryAmp : 1);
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
        dr.fireTimer = p.dragonTurbo ? 0.36 : 0.62;
        const dx = p.x + Math.cos(dr.angle) * 64;
        const dy = p.y + Math.sin(dr.angle) * 64;
        const t = this.findNearestEnemy(dx, dy, 480);
        if (t) {
          if (p.gptDroneBeam > 0) {
            const ang = Math.atan2(t.y - dy, t.x - dx);
            const bx2 = dx + Math.cos(ang) * 480;
            const by2 = dy + Math.sin(ang) * 480;
            this.vfx.spawnBeam(dx, dy, bx2, by2, { color: '#7dd3fc', coreColor: '#ffffff', width: 9, duration: 0.16 });
            const beamDmg = this.getPlayerAttackPower() * (0.68 * (1 + 0.4 * p.gptDroneBeam));
            const bdx = bx2 - dx;
            const bdy = by2 - dy;
            const lenSq = bdx * bdx + bdy * bdy || 1;
            for (const en of this.enemies) {
              if (en.hp <= 0) continue;
              let tt = ((en.x - dx) * bdx + (en.y - dy) * bdy) / lenSq;
              tt = Math.max(0, Math.min(1, tt));
              if (Math.hypot(en.x - (dx + tt * bdx), en.y - (dy + tt * bdy)) <= 16 + en.radius) {
                this.damageEnemy(en, beamDmg, { color: '#7dd3fc' });
              }
            }
          } else {
            const ang = Math.atan2(t.y - dy, t.x - dx);
            this.spawnPlayerBullet({
              x: dx, y: dy, vx: Math.cos(ang) * 780, vy: Math.sin(ang) * 780,
              radius: 6, dmg: this.getPlayerAttackPower() * 0.65,
              color: '#c4b5fd', secondary: '#7dd3fc', pierce: 1, life: 0.7, shape: 'star',
            });
          }
        }
      }
    }

    // Claude Exclusive: 圣典护卫羽箭 — auto-fires golden quills based on Seal stacks!
    if (p.char.id === 'claude' && p.claudeSealAuto > 0) {
      p.claudeSealAutoTimer -= dt;
      if (p.claudeSealAutoTimer <= 0) {
        p.claudeSealAutoTimer = Math.max(1.5, 2.4 - (p.claudeSealAuto - 1) * 0.45);
        const nearTarget = this.findNearestEnemy(p.x, p.y, 580);
        if (nearTarget) {
          const cnt = Math.max(1, Math.min(6, (p.claudeSeals || 1)));
          const baseAng = Math.atan2(nearTarget.y - p.y, nearTarget.x - p.x);
          const qDmg = this.getPlayerAttackPower() * (0.78 + 0.32 * p.claudeSealAuto);
          for (let k = 0; k < cnt; k++) {
            const a = baseAng + (k - (cnt - 1) / 2) * 0.24;
            this.spawnPlayerBullet({
              x: p.x, y: p.y, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650,
              radius: 8, dmg: qDmg, color: '#fde047', secondary: '#fb923c',
              pierce: 1, life: 1.05, shape: 'page', homing: 6.2,
            });
          }
        }
      }
    }

    // Public Pool Upgrade: 周期磁暴回收 — periodic magnetic vacuum pulse!
    if (p.magnetPulseLevel > 0) {
      p.magnetPulseTimer -= dt;
      if (p.magnetPulseTimer <= 0) {
        p.magnetPulseTimer = 9.0;
        const pullR = 550 + p.magnetPulseLevel * 180;
        for (const pk of this.pickups) {
          if (pk.kind !== 'heal' && Math.hypot(pk.x - p.x, pk.y - p.y) <= pullR) {
            pk.magnetized = true;
          }
        }
        this.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 260, color: '#22d3ee', lineWidth: 4, duration: 0.48 });
        this.vfx.spawnBanner(p.x, p.y - 36, '📡 磁暴回收脉冲!', '#22d3ee');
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
        const pullSpd = 145 * (z.pullScale || 1);
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - z.x, e.y - z.y);
          if (d <= z.radius + e.radius) {
            if (!e.isBoss && d > 12) {
              e.x += ((z.x - e.x) / d) * pullSpd * dt;
              e.y += ((z.y - e.y) / d) * pullSpd * dt;
            }
            e.slowTimer = Math.max(e.slowTimer, 0.4);
          }
        }
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.35;
          for (const e of this.enemies) {
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
              e.wetTimer = Math.max(e.wetTimer || 0, 5.0);
              this.damageEnemy(e, z.dmg, { skill: true });
            }
          }
        }
      } else if (z.kind === 'singularity' && p.gptCorePull > 0) {
        // GPT Exclusive: 奇点引力坍缩 — pull nearby enemies & pulse starlight!
        const pullR = 205 + p.gptCorePull * 45;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - z.x, e.y - z.y);
          if (!e.isBoss && d <= pullR + e.radius && d > 16) {
            e.x += ((z.x - e.x) / d) * (155 + p.gptCorePull * 35) * dt;
            e.y += ((z.y - e.y) / d) * (155 + p.gptCorePull * 35) * dt;
          }
        }
        z.tickTimer = (z.tickTimer || 0) - dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.55;
          this.vfx.spawnRing(z.x, z.y, { startR: 12, endR: 145, color: '#a78bfa', duration: 0.28 });
          const pDmg = this.getPlayerAttackPower() * (0.75 * p.gptCorePull);
          for (const e of this.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - z.x, e.y - z.y) <= 145 + e.radius) {
              this.damageEnemy(e, pDmg, { skill: true, color: '#c4b5fd' });
            }
          }
        }
      } else if (z.kind === 'holo_anchor') {
        // Gemini Q ↔ E Live Tether Laser Tick when Starnet is active!
        if (p.starnetTimer > 0) {
          z.tickTimer = (z.tickTimer || 0) - dt;
          if (z.tickTimer <= 0) {
            z.tickTimer = 0.25;
            const dx = p.x - z.x;
            const dy = p.y - z.y;
            const lenSq = dx * dx + dy * dy || 1;
            for (const e of this.enemies) {
              let t = ((e.x - z.x) * dx + (e.y - z.y) * dy) / lenSq;
              t = Math.max(0, Math.min(1, t));
              const d = Math.hypot(e.x - (z.x + t * dx), e.y - (z.y + t * dy));
              if (d <= 28 + e.radius) {
                this.damageEnemy(e, z.dmg, { skill: true, color: '#a78bfa' });
              }
            }
          }
        }
        if (z.life <= 0 && p.gemAnchorCap > 0) {
          this.detonateHoloAnchor(z);
        }
      } else if (z.kind === 'sanctuary') {
        // Claude Exclusive: 移动秋日茶会 — Sanctuary drifts smoothly to follow Claude!
        if (p.claudeMobileSanc) {
          const dP = Math.hypot(p.x - z.x, p.y - z.y);
          if (dP > 18) {
            z.x += ((p.x - z.x) / dP) * 115 * dt;
            z.y += ((p.y - z.y) / dP) * 115 * dt;
          }
        }
        z.tickTimer -= dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.6;
          if (Math.hypot(p.x - z.x, p.y - z.y) <= z.radius) {
            p.hp = Math.min(p.maxHp, p.hp + 2);
            if (p.claudeMobileSanc) p.shield = Math.min(p.maxShield + 60, p.shield + 6);
            grantClaudePages(this, 1);
          }
          for (const e of this.enemies) {
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
              e.slowTimer = Math.max(e.slowTimer, (e.auditTimer || 0) > 0 ? 2.0 : 1.0);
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
        // Gemini E+R Prism Refraction Scatter!
        if (ev.prismScatter) {
          for (let k = 0; k < 3; k++) {
            const sa = (k / 3) * Math.PI * 2 + Math.random();
            this.spawnPlayerBullet({
              x: mx, y: my, vx: Math.cos(sa) * 580, vy: Math.sin(sa) * 580,
              radius: 7, dmg: ev.dmg * 0.45, color: '#c4b5fd', secondary: '#38bdf8',
              pierce: 1, life: 0.9, shape: 'prism', homing: 5.5,
            });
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
      if (b.life <= 0) {
        if (b.isGravityOrb) this.detonateGravityOrb(b);
        this.playerBullets.splice(i, 1);
        continue;
      }
      if (b.isGravityOrb) {
        const pullR = 145 + (b.gravityLvl || 1) * 28;
        for (const en of this.enemies) {
          if (en.isBoss || en.hp <= 0) continue;
          const d = Math.hypot(en.x - b.x, en.y - b.y);
          if (d <= pullR && d > 14) {
            en.x += ((b.x - en.x) / d) * 185 * dt;
            en.y += ((b.y - en.y) / d) * 185 * dt;
          }
        }
      }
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
          if (b.isGravityOrb) {
            this.detonateGravityOrb(b);
            remove = true;
            break;
          }
          const forceCrit = !!(b.forceCritWet && (e.wetTimer || 0) > 0);
          this.damageEnemy(e, b.dmg, { forceCrit });
          if (b.chill) { e.slowTimer = Math.max(e.slowTimer, b.chill); e.wetTimer = Math.max(e.wetTimer || 0, 3.5); }
          if (b.applyAudit) e.auditTimer = 6.5;
          if (b.applyBloodMarkChance && Math.random() < b.applyBloodMarkChance) {
            e.bloodMarkTimer = Math.max(e.bloodMarkTimer || 0, 6.5);
          }
          if (b.grantPage) grantClaudePages(this, 1);
          if (b.forceChain) this.triggerChainLightning(e, b.dmg * 0.75, b.chainJumps || 3);
          // Claude Exclusive: 金页折叠分裂
          if (b.splitCount > 0 && !b.hasSplit) {
            b.hasSplit = true;
            for (let s = 0; s < b.splitCount; s++) {
              const sa = Math.atan2(b.vy, b.vx) + (s === 0 ? 0.85 : -0.85);
              this.spawnPlayerBullet({
                x: e.x, y: e.y, vx: Math.cos(sa) * 560, vy: Math.sin(sa) * 560,
                radius: 6.5, dmg: b.dmg * 0.68, color: '#fde047', secondary: '#fb923c',
                pierce: 0, life: 0.82, shape: 'page', homing: 6.2, hitIds: new Set([e.id]),
              });
            }
          }
          // Public Pool: 霓虹弹射协议 ricochet bounce to nearest unhit enemy!
          if (b.ricochet > 0) {
            let bounceTarget = null;
            let bestD = 320;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || b.hitIds.has(cand.id)) continue;
              const d = Math.hypot(cand.x - b.x, cand.y - b.y);
              if (d < bestD) { bestD = d; bounceTarget = cand; }
            }
            if (bounceTarget) {
              const spd = Math.hypot(b.vx, b.vy) || 680;
              const na = Math.atan2(bounceTarget.y - b.y, bounceTarget.x - b.x);
              b.vx = Math.cos(na) * spd;
              b.vy = Math.sin(na) * spd;
              b.ricochet -= 1;
              b.life = Math.max(b.life, 0.52);
              b.dmg *= 0.92;
              this.vfx.spawnParticles(b.x, b.y, { count: 4, color: '#fde047', secondaryColor: b.color, speedMax: 130, sizeMax: 3.2 });
              continue;
            }
          }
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
      // Gemini E Starnet actively intercepts & vaporizes incoming enemy bullets on its outer laser ring!
      if (p.starnetTimer > 0) {
        const netR = 148 * p.aoeMult;
        const distP = Math.hypot(b.x - p.x, b.y - p.y);
        if (distP <= netR + 10 && distP >= netR - 28) {
          this.vfx.spawnParticles(b.x, b.y, { count: 5, color: '#38bdf8', secondaryColor: '#a78bfa', speedMax: 140, sizeMax: 3.5 });
          // Gemini Exclusive: 星网弹幕反击 — reflect intercepted bullet into homing prism bolt!
          if (p.gemNetReflect > 0) {
            const target = this.findNearestEnemy(b.x, b.y, 580);
            const ra = target ? Math.atan2(target.y - b.y, target.x - b.x) : Math.atan2(-b.vy, -b.vx);
            this.spawnPlayerBullet({
              x: b.x, y: b.y, vx: Math.cos(ra) * 760, vy: Math.sin(ra) * 760,
              radius: 8, dmg: this.getPlayerAttackPower() * (1.1 + 0.45 * p.gemNetReflect),
              color: '#38bdf8', secondary: '#a78bfa', pierce: 1, life: 1.0, shape: 'prism', homing: 7.5,
            });
          }
          this.enemyBullets.splice(i, 1);
          continue;
        }
      }
      if (Math.hypot(b.x - p.x, b.y - p.y) <= b.radius + p.radius * 0.78) {
        this.enemyBullets.splice(i, 1);
        this.damagePlayer(b.dmg, b.x, b.y);
      }
    }

    // Wave & Boss Director (challenging, escalating wave pressure!)
    this.spawnTimer -= dt;
    const activeBoss = this.enemies.find((e) => e.isBoss);
    const maxEnemies = activeBoss ? 28 : Math.min(58, Math.round((18 + Math.floor(this.elapsed / 7)) * this.difficultyCfg.spawnRate));
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const batch = this.elapsed > 75 ? 4 : this.elapsed > 25 ? 3 : 2;
      for (let i = 0; i < batch; i++) this.spawnSingleEnemy();
      this.spawnTimer = Math.max(0.32, (1.15 - this.elapsed * 0.0052) / this.difficultyCfg.spawnRate);
    }
    if (this.elapsed >= this.nextEliteTime) {
      this.nextEliteTime = this.elapsed + (this.difficultyCfg.id === 'inferno' ? 24 : 34);
      const el = this.spawnSingleEnemy('elite');
      this.vfx.spawnBanner(el.x, el.y - 36, `⚡ ${el.name} 出现!`, '#fde047');
    }
    if (this.elapsed >= this.nextTideTime) {
      this.nextTideTime = this.elapsed + 44;
      this.spawnTideWave();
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
      if (pk.magnetized || d <= p.pickupRadius) {
        const pull = (pk.magnetized ? 860 : 480) * dt;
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
        } else if (pk.kind === 'magnet') {
          this.audio.playLevelUp();
          this.vfx.spawnRing(p.x, p.y, { startR: 18, endR: 360, color: '#22d3ee', fill: '#a78bfa', lineWidth: 6, duration: 0.65, runes: true });
          this.vfx.spawnBanner(p.x, p.y - 44, '🧲 全图磁暴吸附 · 经验金币全收!', '#22d3ee');
          for (const other of this.pickups) {
            if (other.kind === 'exp' || other.kind === 'gold') other.magnetized = true;
          }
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
      this.renderPickups(ctx, camX, camY);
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
      this.renderBullets(ctx, camX, camY);
    }

    this.vfx.renderForegroundEffects(ctx, camX, camY, this.width, this.height);
    ctx.restore();

    // ===== SCREEN SPACE PASS (Biome weather/lighting, screen flash, Minimap Radar & Off-screen Arrows) =====
    this.world.renderBiomeAtmosphere(ctx, this.time, this.width, this.height);
    this.vfx.renderScreenOverlay(ctx);
    if (this.player && this.state !== 'idle') {
      this.world.renderMinimapAndPointers(ctx, this);
    }
  }

  renderPickups(ctx, camX = 0, camY = 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const minX = camX - 40;
    const maxX = camX + this.width + 40;
    const minY = camY - 40;
    const maxY = camY + this.height + 40;
    for (const pk of this.pickups) {
      if (pk.x < minX || pk.x > maxX || pk.y < minY || pk.y > maxY) continue;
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
      } else if (pk.kind === 'magnet') {
        const pr = 11 + Math.sin(this.time * 8) * 2.2;
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, pr * 0.56, Math.PI * 0.15, Math.PI * 1.15); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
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
      // Draw live Context Tether Lasers to all active Q Holo-Cat Anchors!
      for (const z of this.vfx.zones) {
        if (z.kind !== 'holo_anchor') continue;
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 10;
        ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(z.x, z.y); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(z.x, z.y); ctx.stroke();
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
    const anim = p.anim;
    const t = this.time;
    const cid = p.char.id;
    const spdR = anim.moveSpeedRatio || 0;

    // World-space locomotion trails & ripples behind the character (Fly contrails / Swim wakes / Cyber skate / Shadow bats / Golden rune steps)
    this.renderLocomotionTrails(ctx, p, anim, t);

    // Compute per-character signature altitude & poise (NO jelly side-wiggle, NO pogo-hop!)
    let liftY = 0;
    let rot = anim.lean;
    let ultAscend = 0;

    if (cid === 'gpt') {
      // 01 GPT 白龙娘: Graceful winged levitation & wind-flight!
      liftY = 8 + spdR * 8 + Math.sin(t * 3.6) * 3.5;
    } else if (cid === 'deepseek') {
      // 02 DeepSeek 大肥鱼: Smooth wave-riding swim glide!
      liftY = 3 + Math.sin(t * 4.2) * (1.8 + spdR * 2.2);
    } else if (cid === 'gemini') {
      // 03 Gemini 安卓猫: Sleek hover-skate glide above glowing cyber rings!
      liftY = 4 + spdR * 5 + Math.sin(t * 4.8) * 1.6;
    } else if (cid === 'grok') {
      // 04 Grok 赛博魔丸: Sinister gothic shadow-skimming float!
      liftY = 5 + spdR * 6 + Math.sin(t * 4.0) * 2.2;
    } else {
      // 05 Claude 克劳德大小姐: Poised, dignified noble walk (barely 1.5px serene glide!)
      liftY = spdR > 0.1 ? Math.abs(Math.sin(p.walkPhase * 0.55)) * 2.2 : Math.sin(t * 2.4) * 1.0;
    }

    if (anim.skillPose) {
      const sp = anim.skillPose;
      const prog = sp.t / sp.dur;
      const arc = Math.sin(prog * Math.PI);
      if (sp.type === 'r') {
        ultAscend = arc;
        liftY += arc * 14;
      } else {
        liftY += arc * 4;
      }
    }

    if (anim.hurtTimer > 0) {
      rot += Math.sin(anim.hurtTimer * 44) * 0.08;
    }

    ctx.save();
    ctx.translate(p.x, p.y);

    // Dynamic ground shadow (smaller & softer for flying GPT, watery oval for swimming DeepSeek!)
    const shadowScale = Math.max(0.55, 1 - liftY / 42);
    ctx.fillStyle = cid === 'deepseek' ? 'rgba(14, 116, 144, 0.45)' : 'rgba(2, 6, 23, 0.54)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 26 * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Character glow halo under feet
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 18, 4, 0, 18, 36);
    g.addColorStop(0, p.char.glowColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 20, 36 * shadowScale, 16 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ultimate Ascension Radiant Pillar!
    if (ultAscend > 0.05) {
      ctx.globalAlpha = ultAscend * 0.72;
      const pilGrad = ctx.createLinearGradient(0, -140, 0, 40);
      pilGrad.addColorStop(0, 'rgba(255,255,255,0)');
      pilGrad.addColorStop(0.5, p.char.primaryColor);
      pilGrad.addColorStop(1, p.char.secondaryColor);
      ctx.fillStyle = pilGrad;
      ctx.fillRect(-34 * ultAscend, -140, 68 * ultAscend, 175);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 22, 54 * ultAscend, 22 * ultAscend, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Signature BACK effects (GPT flapping crystal dragon wings, Gemini cyber hover ring, DeepSeek wave base, Grok shadow aura)
    this.renderSignatureBackFX(ctx, p, anim, liftY, t);

    // Shield ring
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -liftY * 0.5, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle aim reticle arrow
    ctx.save();
    ctx.rotate(p.aimAngle);
    ctx.fillStyle = p.char.primaryColor;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.lineTo(33, -5.5);
    ctx.lineTo(33, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Render crisp, distortion-free canonical ZipZipPipe chibi sprite
    ctx.save();
    ctx.translate(0, -liftY + 24);
    ctx.rotate(rot);
    if (p.flipX) ctx.scale(-1, 1);

    const sprite = this.getPlayerSprite();
    const sz = 82;
    if (p.invuln > 0 && Math.floor(t * 22) % 2 === 0 && p.hitFlash > 0) {
      ctx.globalAlpha = 0.52;
    }
    if (sprite) {
      ctx.drawImage(sprite, -sz / 2, -sz + 8, sz, sz);
    } else {
      ctx.fillStyle = p.char.primaryColor;
      ctx.beginPath();
      ctx.arc(0, -24, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Signature FRONT effects (DeepSeek water crest + swimming baby whale, Claude orbiting golden grimoire pages, Gemini stars)
    this.renderSignatureFrontFX(ctx, p, anim, liftY, t);

    // Animated Per-Character Weapon Slash / Cast Arc during attacks!
    if (anim.attackRecoil > 0.08) {
      this.renderWeaponSwingArc(ctx, p, anim);
    }

    ctx.restore();
  }

  renderLocomotionTrails(ctx, p, anim, t) {
    const cid = p.char.id;
    ctx.save();

    // Ground ripples / chevrons / ornate step seals
    for (const rp of anim.ripples) {
      const f = rp.t / rp.dur;
      const alpha = 1 - f;
      ctx.save();
      ctx.translate(rp.x, rp.y);
      ctx.globalCompositeOperation = 'lighter';
      if (rp.kind === 'wave') {
        // DeepSeek layered aqua-sakura wake ripples + white seafoam dots
        ctx.globalAlpha = alpha * 0.78;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6 * (1 - f * 0.45);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14 + f * 38, 6 + f * 17, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f9a8d4';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8 + f * 24, 4 + f * 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Sparkling seafoam beads
        ctx.fillStyle = '#e0f2fe';
        for (let k = 0; k < 4; k++) {
          const a = k * (Math.PI / 2) + f * 1.4;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * (14 + f * 36), Math.sin(a) * (6 + f * 16), 1.8 * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (rp.kind === 'chevron') {
        // Gemini holographic speed chevrons `>>` along skate path
        ctx.rotate(rp.ang || 0);
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-8, -12); ctx.lineTo(4, 0); ctx.lineTo(-8, 12);
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-16, -9); ctx.lineTo(-6, 0); ctx.lineTo(-16, 9);
        ctx.stroke();
      } else {
        // Claude Baroque golden-terracotta starburst step seal
        ctx.globalAlpha = alpha * 0.78;
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 14 + f * 16, 7 + f * 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI + f * 0.5;
          const rx = 12 + f * 12;
          const ry = 6 + f * 6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -rx, Math.sin(a) * -ry);
          ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // High-craft character-specific flowing ribbon trails!
    if (anim.trail.length >= 2 && cid !== 'claude') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 1; i < anim.trail.length; i++) {
        const a = anim.trail[i - 1];
        const b = anim.trail[i];
        const frac = b.life / b.maxLife;
        if (cid === 'gpt') {
          // Twin braided celestial silk-aurora ribbons (honors equipped outfit palette!)
          const wave = Math.sin(t * 9 + i * 0.65) * 9 * frac;
          ctx.globalAlpha = frac * 0.52;
          ctx.strokeStyle = p.char.primaryColor;
          ctx.lineWidth = 9 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y + wave); ctx.lineTo(b.x, b.y + wave); ctx.stroke();
          ctx.strokeStyle = p.char.secondaryColor;
          ctx.lineWidth = 6 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y - wave); ctx.lineTo(b.x, b.y - wave); ctx.stroke();
          ctx.globalAlpha = frac * 0.85;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y + wave); ctx.lineTo(b.x, b.y + wave); ctx.stroke();
        } else if (cid === 'deepseek') {
          // Luminous layered surf wake matching outfit theme
          ctx.globalAlpha = frac * 0.45;
          ctx.strokeStyle = p.char.primaryColor;
          ctx.lineWidth = 28 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y + 18); ctx.lineTo(b.x, b.y + 18); ctx.stroke();
          ctx.globalAlpha = frac * 0.65;
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 8 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y + 18); ctx.lineTo(b.x, b.y + 18); ctx.stroke();
        } else if (cid === 'gemini') {
          // Dual parallel neon hover-skate light rails!
          const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
          const ox = Math.cos(ang) * 9;
          const oy = Math.sin(ang) * 9;
          ctx.globalAlpha = frac * 0.72;
          ctx.strokeStyle = p.char.primaryColor;
          ctx.lineWidth = 4.2 * frac;
          ctx.beginPath(); ctx.moveTo(a.x + ox, a.y + 20 + oy); ctx.lineTo(b.x + ox, b.y + 20 + oy); ctx.stroke();
          ctx.strokeStyle = p.char.secondaryColor;
          ctx.beginPath(); ctx.moveTo(a.x - ox, a.y + 20 - oy); ctx.lineTo(b.x - ox, b.y + 20 - oy); ctx.stroke();
        } else if (cid === 'grok') {
          // Rich gothic shadow streak matching outfit palette
          ctx.globalAlpha = frac * 0.62;
          ctx.strokeStyle = p.char.primaryColor;
          ctx.lineWidth = 18 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y + 14); ctx.lineTo(b.x, b.y + 14); ctx.stroke();
          ctx.globalAlpha = frac * 0.75;
          ctx.strokeStyle = p.char.secondaryColor;
          ctx.lineWidth = 3.2 * frac;
          ctx.beginPath(); ctx.moveTo(a.x, a.y + 14); ctx.lineTo(b.x, b.y + 14); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Grok BOLD high-contrast gothic shadow bats (honors equipped outfit accent!)
    for (const bt of anim.bats) {
      const f = bt.t / bt.dur;
      const alpha = f < 0.12 ? f / 0.12 : Math.max(0, 1 - Math.pow((f - 0.12) / 0.88, 1.5));
      this.drawGothicBat(ctx, bt.x, bt.y, bt.scale || 1.15, t * 22 + bt.phase, alpha, p.char.primaryColor, p.char.secondaryColor);
    }

    ctx.restore();
  }

  drawGothicBat(ctx, x, y, sc, wingPhase, alpha, edgeCol = '#fb7185', boneCol = '#fbbf24') {
    const flap = Math.sin(wingPhase) * 8;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = Math.min(1, alpha);

    // Sculpted scalloped bat wings + tiny pointed ears (fast zero-shadowBlur double glow pass!)
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(-2.5, -7.5);
    ctx.lineTo(-4.5, -3);
    ctx.quadraticCurveTo(-11, -11 + flap, -19, -2 + flap);
    ctx.quadraticCurveTo(-14, 3 + flap * 0.4, -10, 5);
    ctx.quadraticCurveTo(-6, 1.5, -3, 4.5);
    ctx.lineTo(0, 6);
    ctx.lineTo(3, 4.5);
    ctx.quadraticCurveTo(6, 1.5, 10, 5);
    ctx.quadraticCurveTo(14, 3 + flap * 0.4, 19, -2 + flap);
    ctx.quadraticCurveTo(11, -11 + flap, 4.5, -3);
    ctx.lineTo(2.5, -7.5);
    ctx.closePath();

    // Cheap vivid outer glow stroke (zero GPU shadowBlur cost!)
    ctx.globalAlpha = Math.min(1, alpha) * 0.45;
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 6.2;
    ctx.stroke();

    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = '#14030b';
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 2.2;
    ctx.fill();
    ctx.stroke();

    // Inner golden wing bone accent + glowing eyes
    ctx.strokeStyle = boneCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-3, -1); ctx.quadraticCurveTo(-9, -4 + flap * 0.5, -14, -1 + flap * 0.7);
    ctx.moveTo(3, -1); ctx.quadraticCurveTo(9, -4 + flap * 0.5, 14, -1 + flap * 0.7);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-1.8, -1.5, 1.2, 0, Math.PI * 2);
    ctx.arc(1.8, -1.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderSignatureBackFX(ctx, p, anim, liftY, t) {
    const cid = p.char.id;
    const spdR = anim.moveSpeedRatio || 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (cid === 'gpt') {
      // Celestial Rotating Star-Astrolabe Halo behind GPT's shoulders (complements her hand-drawn dragon wings!)
      ctx.translate(0, -liftY - 12);
      const haloR = 38 + spdR * 5;
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, haloR * 1.25);
      g.addColorStop(0, 'rgba(186, 230, 253, 0.38)');
      g.addColorStop(0.6, 'rgba(167, 139, 250, 0.16)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, haloR * 1.25, 0, Math.PI * 2); ctx.fill();

      // Rotating fine outer celestial ring with golden-cyan star notches
      ctx.save();
      ctx.rotate(t * 0.75);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([18, 10]);
      ctx.beginPath(); ctx.arc(0, 0, haloR, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const sx = Math.cos(a) * haloR;
        const sy = Math.sin(a) * haloR;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 5); ctx.lineTo(sx + 2, sy - 2); ctx.lineTo(sx + 5, sy);
        ctx.lineTo(sx + 2, sy + 2); ctx.lineTo(sx, sy + 5); ctx.lineTo(sx - 2, sy + 2);
        ctx.lineTo(sx - 5, sy); ctx.lineTo(sx - 2, sy - 2); ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Counter-rotating inner violet-silver ring
      ctx.save();
      ctx.rotate(-t * 1.15);
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, 0, haloR * 0.72, 0.4, Math.PI * 1.6); ctx.stroke();
      ctx.restore();
    } else if (cid === 'deepseek') {
      // Lush bioluminescent ocean cauldron + swirling water caustic rings
      ctx.translate(0, 18);
      const wg = ctx.createRadialGradient(0, 0, 4, 0, 0, 46 + spdR * 10);
      wg.addColorStop(0, 'rgba(56, 189, 248, 0.62)');
      wg.addColorStop(0.55, 'rgba(14, 165, 233, 0.25)');
      wg.addColorStop(0.8, 'rgba(244, 114, 182, 0.16)');
      wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 46 + spdR * 10, 20 + spdR * 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Swirling double water-ribbon arcs
      ctx.save();
      ctx.scale(1, 0.44);
      ctx.rotate(t * 2.2);
      for (let i = 0; i < 2; i++) {
        ctx.rotate(Math.PI);
        ctx.strokeStyle = i === 0 ? 'rgba(125, 211, 252, 0.85)' : 'rgba(244, 114, 182, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 36 + spdR * 6, 0, Math.PI * 0.75);
        ctx.stroke();
      }
      ctx.restore();
    } else if (cid === 'gemini') {
      // High-tech tilted 3D holographic hex-prism skate deck with iridescent Gemini gradient!
      ctx.translate(0, 20);
      ctx.save();
      ctx.scale(1, 0.42);
      const grad = ctx.createLinearGradient(-36, -36, 36, 36);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.5, '#a78bfa');
      grad.addColorStop(1, '#f472b6');

      ctx.rotate(t * 1.8);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.6;
      const rHex = 34 + spdR * 7;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rHex, Math.sin(a) * rHex);
        else ctx.lineTo(Math.cos(a) * rHex, Math.sin(a) * rHex);
      }
      ctx.stroke();

      ctx.rotate(-t * 3.4);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, rHex * 0.68, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (cid === 'grok') {
      // Deep crimson-gold gothic magic floor ring + crackling scarlet shadow aura
      ctx.translate(0, 16);
      const gr = ctx.createRadialGradient(0, -10, 6, 0, -10, 48 + spdR * 12);
      gr.addColorStop(0, 'rgba(244, 63, 94, 0.52)');
      gr.addColorStop(0.55, 'rgba(136, 19, 55, 0.3)');
      gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(0, -10, 48 + spdR * 12, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.scale(1, 0.44);
      ctx.rotate(-t * 1.6);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 38 + spdR * 6, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
        ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      // 05 Claude: Ornate Baroque Golden-Terracotta Sacred Geometry & 8-Ray Starburst Floor Seal!
      ctx.translate(0, 22);
      ctx.save();
      ctx.scale(1, 0.44);
      const rSeal = 40 + spdR * 4;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rSeal);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
      g.addColorStop(0.65, 'rgba(251, 146, 60, 0.22)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rSeal, 0, Math.PI * 2); ctx.fill();

      ctx.rotate(t * 0.65);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, rSeal, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, rSeal * 0.78, 0, Math.PI * 2); ctx.stroke();

      // Iconic 8-ray Anthropic-inspired starburst compass inside seal!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const inner = i % 2 === 0 ? 10 : 16;
        const outer = i % 2 === 0 ? rSeal * 0.96 : rSeal * 0.74;
        ctx.strokeStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
        ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  renderSignatureFrontFX(ctx, p, anim, liftY, t) {
    const cid = p.char.id;
    const spdR = anim.moveSpeedRatio || 0;
    ctx.save();

    if (cid === 'deepseek') {
      // Sleek luminous spectral water-spirit ribbon weaving gracefully in a figure-8 + foaming sakura crest!
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 17, 29 + spdR * 5, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Flowing translucent bioluminescent water-dragon/koi ribbon orbiting smoothly
      const segs = 12;
      for (let s = segs - 1; s >= 0; s--) {
        const ph = t * 3.4 - s * 0.17;
        const rx = Math.cos(ph) * 38;
        const ry = -8 + Math.sin(ph * 2) * 11;
        const sz = (1 - s / segs) * 6.5;
        ctx.globalAlpha = (1 - s / segs) * 0.85;
        ctx.fillStyle = s < 3 ? '#e0f2fe' : s % 2 === 0 ? '#38bdf8' : '#f472b6';
        ctx.beginPath();
        ctx.arc(rx, ry, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cid === 'grok') {
      // Two BOLD permanent orbiting gothic bats circling Grok (matching outfit palette!)
      for (let i = 0; i < 2; i++) {
        const a = t * 2.6 + i * Math.PI;
        const bx = Math.cos(a) * 42;
        const by = -14 + Math.sin(a) * 18;
        const sc = 0.88 + 0.28 * Math.sin(a);
        this.drawGothicBat(ctx, bx, by, sc, t * 20 + i * 2.2, 0.96, p.char.primaryColor, p.char.secondaryColor);
      }
    } else if (cid === 'claude') {
      // 3 sculpted curved illuminated parchment pages with golden calligraphy strokes (NO flat squares!)
      for (let i = 0; i < 3; i++) {
        const a = t * 1.9 + (i * Math.PI * 2) / 3;
        const px = Math.cos(a) * 38;
        const py = -12 + Math.sin(a) * 14;
        const depth = 0.72 + 0.28 * Math.sin(a);
        const flutter = Math.sin(t * 5 + i * 1.7) * 3;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(t * 3 + i) * 0.24);
        ctx.scale(depth, depth);
        // Lightweight warm amber backing halo (zero shadowBlur!)
        ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 1.5;
        // Curved open parchment page silhouette
        ctx.beginPath();
        ctx.moveTo(-7, -9);
        ctx.quadraticCurveTo(0, -11 + flutter * 0.4, 7, -8);
        ctx.quadraticCurveTo(9, 0, 7, 9);
        ctx.quadraticCurveTo(0, 7 + flutter * 0.4, -7, 8);
        ctx.quadraticCurveTo(-5, 0, -7, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Delicate golden script lines inside parchment
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-4, -4); ctx.lineTo(4, -3.5);
        ctx.moveTo(-4, 0); ctx.lineTo(3.5, 0.5);
        ctx.moveTo(-4, 4); ctx.lineTo(2.5, 4.2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (cid === 'gemini') {
      // 3 iridescent holographic prism shards + star-cross flares orbiting in 3D!
      ctx.globalCompositeOperation = 'lighter';
      const cols = ['#38bdf8', '#c084fc', '#f472b6'];
      for (let i = 0; i < 3; i++) {
        const a = t * 2.8 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 36;
        const sy = -liftY - 14 + Math.sin(a) * 14;
        const sr = 6.5 + Math.sin(t * 7 + i) * 1.6;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.moveTo(0, -sr * 1.3); ctx.lineTo(sr * 0.35, -sr * 0.35);
        ctx.lineTo(sr * 1.3, 0); ctx.lineTo(sr * 0.35, sr * 0.35);
        ctx.lineTo(0, sr * 1.3); ctx.lineTo(-sr * 0.35, sr * 0.35);
        ctx.lineTo(-sr * 1.3, 0); ctx.lineTo(-sr * 0.35, -sr * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  renderWeaponSwingArc(ctx, p, anim) {
    const prog = 1 - anim.attackRecoil; // 0 -> 1
    const alpha = anim.attackRecoil;
    const cid = p.char.id;
    const dir = anim.attackSwingDir || 1;
    ctx.save();
    ctx.translate(0, -anim.hopHeight);
    ctx.rotate(anim.attackAngle);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.9;

    const sweepStart = (-1.15 + prog * 0.8) * dir;
    const sweepEnd = (0.35 + prog * 1.15) * dir;
    const a0 = Math.min(sweepStart, sweepEnd);
    const a1 = Math.max(sweepStart, sweepEnd);

    if (cid === 'grok') {
      // Massive black-gold-crimson X-axe cleave crescent!
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 14 * alpha;
      ctx.beginPath(); ctx.arc(10, 0, 56, a0, a1); ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5 * alpha;
      ctx.beginPath(); ctx.arc(10, 0, 62, a0, a1); ctx.stroke();
    } else if (cid === 'gemini') {
      // Criss-cross twin neon prism slash
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 8 * alpha;
      ctx.beginPath(); ctx.arc(12, 0, 44, a0, a1); ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath(); ctx.arc(12, 0, 50, -a1, -a0); ctx.stroke();
    } else if (cid === 'deepseek') {
      // Flowing sakura-water fan ribbon
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 10 * alpha;
      ctx.beginPath(); ctx.arc(8, 0, 46, a0, a1); ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath(); ctx.arc(8, 0, 53, a0, a1); ctx.stroke();
    } else if (cid === 'claude') {
      // Illuminated golden grimoire rune ring burst
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath(); ctx.arc(24, 0, 14 + prog * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath(); ctx.arc(24, 0, 10 + prog * 14, a0, a1); ctx.stroke();
    } else {
      // GPT Starlight wand sweep
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 9 * alpha;
      ctx.beginPath(); ctx.arc(10, 0, 48, a0, a1); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath(); ctx.arc(10, 0, 48, a0, a1); ctx.stroke();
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

  renderBullets(ctx, camX = 0, camY = 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const minX = camX - 60;
    const maxX = camX + this.width + 60;
    const minY = camY - 60;
    const maxY = camY + this.height + 60;
    for (const b of this.playerBullets) {
      if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
      const ang = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.fillStyle = b.color;
      if (b.shape === 'gravity') {
        // Swirling Micro Singularity Orb
        ctx.fillStyle = '#2e1065';
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.18, this.time * 8, this.time * 8 + Math.PI * 1.5); ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.72, -this.time * 10, -this.time * 10 + Math.PI * 1.4); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      } else if (b.shape === 'crescent') {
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

    // Enemy bullets (crisp glowing red/magenta orbs with bright cores, view-culled!)
    ctx.globalCompositeOperation = 'source-over';
    for (const b of this.enemyBullets) {
      if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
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
