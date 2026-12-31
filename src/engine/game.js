import { getCharacterById, resolveCharacterWithOutfit } from '../data/characters.js?v=15';
import { getStageById } from '../data/stages.js?v=24';
import { UPGRADES, rollUpgradeChoices, rollBlackMarketStock } from '../data/upgrades.js?v=24';
import { VFXSystem } from './vfx.js?v=24';
import { fireBasicAttack, castSkill, grantClaudePages } from './skills.js?v=24';
import { createEnemy, createBoss, updateEnemyAI, renderEnemy } from './enemies.js?v=24';
import { WorldMap } from './world.js?v=24';

const VOICE_LINES = {
  gpt: {
    ult: ['额度重置！算力全开！', '全功率输出，审判降临！'],
    boss: ['高危 Boss 出现，准备集火破盾！', '龙娘军团，锁定首领！'],
    shield_break: ['护盾粉碎！趁虚弱一波带走！', '过载破防，火力全开！'],
    boss_kill: ['算力吞噬体清除完毕！', '漂亮！不愧是满血版本！'],
    combo: ['连击破百，推理加速！', '算力丝滑到飞起！'],
    evo: ['超武进化完成 · 棱镜终焉！'],
    revive: ['额度共享，拉你起来！'],
  },
  deepseek: {
    ult: ['干饭时间到！吞海巨鲸！', '低成本高吞吐，全屏清空！'],
    boss: ['哇，好大一条鱼！我要开动了！', '大家伙来了，先敲碎护盾！'],
    shield_break: ['破防啦！大口干饭输出！', '护盾没了，巨鲸贴脸！'],
    boss_kill: ['吃饱喝足，满载而归！', '轻松拿捏，下一位！'],
    combo: ['干饭停不下来啦！', '吞吐量拉满！'],
    evo: ['超武进化 · 深海黑洞鲸潮！'],
    revive: ['别躺着啦，起来一起干饭！'],
  },
  gemini: {
    ult: ['百万上下文展开 · 银河星雨！', '多模态共鸣，全图覆盖！'],
    boss: ['扫描到巨型异常，准备破盾！', '看我量子闪现秀它一脸！'],
    shield_break: ['防火墙击穿！全弹幕齐射！', '破盾成功，伤害翻倍！'],
    boss_kill: ['任务达成，猫猫优雅收工~', '处理完毕，零延迟！'],
    combo: ['连击飙升，喵速全开！', '节奏太顺手啦！'],
    evo: ['超武进化 · 量子视界矩阵！'],
    revive: ['量子拉回，站稳咯！'],
  },
  grok: {
    ult: ['血月降临！全都给我燃起来！', '哈哈！今天谁都别想跑！'],
    boss: ['哟，大个子？正好拿来试斧头！', '来吧！看我劈碎你的壳！'],
    shield_break: ['壳碎了！就这？继续砍！', '哈哈破防了，双倍暴击伺候！'],
    boss_kill: ['不堪一击，下一个！', '爽！还有更能打的吗？'],
    combo: ['狂暴连斩，根本停不下来！', '暴击数字看着真解压！'],
    evo: ['超武进化 · 猩红灾厄审判！'],
    revive: ['喂，快爬起来接着爽！'],
  },
  claude: {
    ult: ['宪法裁决：绝对领域封禁！', '秩序重塑，圣典制裁！'],
    boss: ['检测到严重违规实体，准备破盾。', '请保持优雅，先瓦解其护盾。'],
    shield_break: ['护盾已瓦解，立即执行裁决！', '违规破防，全额输出！'],
    boss_kill: ['异常实体已妥善处理。', '秩序恢复，茶会继续。'],
    combo: ['条理清晰，连击百发百中。', '完美的节奏掌控。'],
    evo: ['超武进化 · 宪法圣典终章！'],
    revive: ['请振作，由我为你护航。'],
  },
};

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
    this.bossArena = { active: false, x: 1600, y: 1600, radius: 485, targetRadius: 485, color: '#f43f5e' };
    this.slowMoTimer = 0;
    this._boughtRelics = new Set();

    // Co-op multiplayer state
    this.coop = null;
    this.netMode = 'solo'; // 'solo' | 'host' | 'client'
    this.teammates = new Map(); // peerId -> actor
    this.coopScale = 1;
    this._netSnapTimer = 0;
    this._netInputTimer = 0;
    this._coopFxQueue = [];
    this._vfxHooked = false;
    this._isChoosingUpgrade = false;

    this.showcase = { title: '', sub: '', timer: 0 };
    this.initAmbientMotes();
  }

  setCoop(coop) {
    this.coop = coop;
  }

  getAllPlayers() {
    if (!this.player) return [];
    if (this.teammates.size === 0) return [this.player];
    return [this.player, ...this.teammates.values()];
  }

  getAlivePlayers() {
    return this.getAllPlayers().filter((pl) => pl && !pl.downed);
  }

  findNearestAlivePlayer(x, y) {
    const alive = this.getAlivePlayers();
    if (alive.length === 0) return this.player;
    let best = alive[0];
    let bestD = Math.hypot(best.x - x, best.y - y);
    for (let i = 1; i < alive.length; i++) {
      const d = Math.hypot(alive[i].x - x, alive[i].y - y);
      if (d < bestD) { bestD = d; best = alive[i]; }
    }
    return best;
  }

  withActivePlayer(actor, fn) {
    if (!actor || actor === this.player) return fn();
    const prev = this.player;
    this.player = actor;
    try {
      return fn();
    } finally {
      this.player = prev;
    }
  }

  createPlayerActor(charId, outfitId, meta, { peerId = 'local', displayName = '', spawnDx = 0, spawnDy = 0 } = {}) {
    const resolved = resolveCharacterWithOutfit(charId, outfitId || 'default');
    const base = resolved.stats;
    return {
      peerId,
      displayName: displayName || resolved.name,
      char: resolved,
      outfitId: resolved.outfitId || 'default',
      x: this.world.width / 2 + spawnDx,
      y: this.world.height / 2 + spawnDy,
      _srvX: this.world.width / 2 + spawnDx,
      _srvY: this.world.height / 2 + spawnDy,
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
      invuln: 0.6,
      levelUpShield: 0,
      downed: false,
      reviveProgress: 0,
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
      evoGptPrism: false,
      evoDsWhale: false,
      evoWhaleTimer: 0,
      evoGemHorizon: false,
      evoGrokCalamity: false,
      evoGrokTimer: 0,
      evoClaudeCodex: false,
      evoStarfall: false,
      evoStarfallTimer: 0,
      evoZeroStorm: false,
      evoThunderlord: false,
      bubble: null,
      _lastBarkAt: 0,
      reconnecting: false,
      bossShieldMult: 1,
      ultCdrBonus: 0,
      ultAmpRelic: false,
      ultAmpTimer: 0,
      greedMult: 1,
      killHeal: 0,
      dodgeCritTimer: 0,
      perfectDodgeUsedThisDash: false,
      upgradeStacks: {},
      netInput: { mx: 0, my: 0, aim: 0, fire: false, auto: true },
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
  }

  _installCoopVfxHook() {
    if (this._vfxHooked) return;
    this._vfxHooked = true;
    const vfx = this.vfx;
    const wrap = (method, mapper) => {
      const orig = vfx[method].bind(vfx);
      vfx[method] = (...args) => {
        const res = orig(...args);
        if (this.netMode === 'host' && this._coopFxQueue.length < 36) {
          const ev = mapper(...args);
          if (ev) this._coopFxQueue.push(ev);
        }
        return res;
      };
    };
    wrap('spawnBeam', (x1, y1, x2, y2, opts = {}) => ['bm', Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2), opts.color || '#7dd3fc', Math.round(opts.width || 20)]);
    wrap('spawnRing', (x, y, opts = {}) => ['rg', Math.round(x), Math.round(y), Math.round(opts.startR || 12), Math.round(opts.endR || 120), opts.color || '#38bdf8', opts.runes ? 1 : 0]);
    wrap('spawnLightning', (x1, y1, x2, y2, opts = {}) => ['lt', Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2), opts.color || '#38bdf8']);
    wrap('spawnBanner', (x, y, text, color) => ['bn', Math.round(x), Math.round(y), text, color || '#fde047']);
    wrap('spawnSpectralWhale', (sx, sy, ex, ey, pCol, aCol) => ['wh', Math.round(sx), Math.round(sy), Math.round(ex), Math.round(ey), pCol, aCol]);
    wrap('spawnGalaxy', (x, y, r, dur) => ['gx', Math.round(x), Math.round(y), Math.round(r), dur || 4.2]);
    wrap('activateBloodMoon', (x, y, dur) => ['bm2', Math.round(x), Math.round(y), dur || 6.0]);
    wrap('triggerCutIn', (char, title) => ['ci', char.id, char.outfitId || 'default', title]);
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

  startRun(charId, stageId, difficultyId = 'normal', outfitId = 'default', coopOpts = null) {
    this.netMode = coopOpts?.mode || 'solo';
    this.teammates.clear();
    this._coopFxQueue.length = 0;
    this._isChoosingUpgrade = false;
    this._netSnapTimer = 0;
    this._netInputTimer = 0;

    this.char = resolveCharacterWithOutfit(charId, outfitId);
    this.stage = getStageById(stageId);
    this.difficultyCfg = DIFFICULTY_MODES[difficultyId] || DIFFICULTY_MODES.normal;
    const stageImg = this.assets.get(`stage:${this.stage.id}`);
    this.world.init(this.stage, stageImg);
    if (!stageImg) {
      const targetStage = this.stage;
      this.assets.ensureLoaded(`stage:${targetStage.id}`).then((img) => {
        if (img && this.stage === targetStage) this.world.buildSeamlessFloor(img, targetStage);
      });
    }
    this.assets.ensureLoaded(`sprite:${this.char.id}`);
    this.assets.ensureLoaded(`sprite:${this.char.id}:${this.char.outfitId || 'default'}`);
    this.assets.ensureLoaded(`portrait:${this.char.id}:${this.char.outfitId || 'default'}`);
    this.arena = this.world.bounds;
    const meta = this.save.getMetaBonuses();

    const members = coopOpts?.members || [];
    const myPeerId = this.coop?.myPeerId || 'local';
    const meMember = members.find((m) => m.peerId === myPeerId);
    this.coopScale = this.netMode === 'host' && members.length > 1 ? 1 + (members.length - 1) * 0.52 : 1;

    this.player = this.createPlayerActor(charId, outfitId, meta, {
      peerId: myPeerId,
      displayName: meMember?.name || this.coop?.nickname || this.char.name,
    });

    if (this.netMode !== 'solo' && members.length > 1) {
      let idx = 0;
      for (const m of members) {
        if (m.peerId === myPeerId) continue;
        idx += 1;
        const ang = (idx / Math.max(1, members.length - 1)) * Math.PI * 2;
        const tm = this.createPlayerActor(m.charId, m.outfitId, meta, {
          peerId: m.peerId,
          displayName: m.name,
          spawnDx: Math.cos(ang) * 76,
          spawnDy: Math.sin(ang) * 76,
        });
        this.assets.ensureLoaded(`sprite:${m.charId}`);
        this.assets.ensureLoaded(`sprite:${m.charId}:${m.outfitId || 'default'}`);
        this.teammates.set(m.peerId, tm);
      }
    }

    this.enemies.length = 0;
    this.playerBullets.length = 0;
    this.enemyBullets.length = 0;
    this.pickups.length = 0;
    this.drones.length = 0;
    this.scheduledEvents.length = 0;
    this.vfx.reset();

    if (this.netMode === 'host') this._installCoopVfxHook();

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
    this.bossArena = { active: false, x: 1600, y: 1600, radius: 485, targetRadius: 485, color: this.stage.boss?.color || '#f43f5e' };
    this.slowMoTimer = 0;
    this._boughtRelics = new Set();

    this.setSkillShowcase(this.char.passive.name, this.char.outfit);

    this.camera.x = this.player.x - this.width / 2;
    this.camera.y = this.player.y - this.height / 2;

    if (this.netMode !== 'client') {
      if (this.char.id === 'gpt') this.spawnDragonDrones(2);
      // Spawn an immediate lively opening skirmish wave around squad!
      const openCnt = this.netMode === 'host' ? 8 + this.teammates.size * 3 : 8;
      for (let i = 0; i < openCnt; i++) this.spawnSingleEnemy('swarmer');
    }

    this.state = 'playing';
    this.input?.syncRestPosition?.();
    this.audio.unlock();
    this.audio.startBgm(stageId);
    this.startLoop();
  }

  startCoopHost({ stageId, difficultyId, members }) {
    const me = members.find((m) => m.peerId === this.coop.myPeerId) || members[0];
    this.startRun(me.charId, stageId, difficultyId, me.outfitId, { mode: 'host', members });
  }

  startCoopClient({ stageId, difficultyId, members }) {
    const me = members.find((m) => m.peerId === this.coop.myPeerId) || members[0];
    this.startRun(me.charId, stageId, difficultyId, me.outfitId, { mode: 'client', members });
  }

  removeCoopTeammate(peerId) {
    const tm = this.teammates.get(peerId);
    if (!tm) return;
    this.teammates.delete(peerId);
    this.vfx.spawnBanner(this.player.x, this.player.y - 46, `⚠️ 队友 ${tm.displayName} 离开了战斗`, '#fbbf24');
  }

  setTeammateReconnecting(peerId, flag) {
    const tm = this.teammates.get(peerId);
    if (!tm) return;
    tm.reconnecting = !!flag;
    if (flag) {
      // Protect briefly-backgrounded teammate so they don't instantly die while reconnecting!
      tm.levelUpShield = Math.max(tm.levelUpShield || 0, 2.5);
      tm.netInput.mx = 0;
      tm.netInput.my = 0;
    }
  }

  restoreRejoinedTeammate(peerId, member) {
    let tm = this.teammates.get(peerId);
    if (!tm && this.player) {
      const meta = this.save.getMetaBonuses();
      tm = this.createPlayerActor(member.charId, member.outfitId, meta, {
        peerId,
        displayName: member.name,
        spawnDx: 64,
        spawnDy: 0,
      });
      tm.x = this.player.x + 64;
      tm.y = this.player.y;
      tm.level = Math.max(1, this.player.level);
      this.teammates.set(peerId, tm);
      this.assets.ensureLoaded(`sprite:${member.charId}`);
      this.assets.ensureLoaded(`sprite:${member.charId}:${member.outfitId || 'default'}`);
    }
    if (tm) {
      tm.reconnecting = false;
      tm.invuln = Math.max(tm.invuln || 0, 2.5);
      tm.levelUpShield = Math.max(tm.levelUpShield || 0, 2.5);
      this.vfx.spawnBanner(tm.x, tm.y - 48, `✅ ${tm.displayName} 重连归队!`, '#4ade80');
      this.showSpeechBubble(tm, '我回来啦！继续打！', '#4ade80', 2.4, true);
    }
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
          if (this.netMode === 'client') {
            this.updateCoopClient(rawDt);
          } else if (this.vfx.hitstopTimer > 0 && this.netMode === 'solo') {
            this.vfx.hitstopTimer = Math.max(0, this.vfx.hitstopTimer - rawDt);
            this.vfx.update(rawDt * 0.25);
          } else if (this.slowMoTimer > 0 && this.netMode === 'solo') {
            this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
            this.update(rawDt * 0.30);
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
    this.input?.clear?.();
    this.audio.setBossMode?.(false);
    this.audio.stopBgm();
  }

  showSpeechBubble(actor, text, color = null, dur = 2.4, isEmote = false) {
    if (!actor || !text) return;
    actor.bubble = {
      text,
      color: color || actor.char?.primaryColor || '#7dd3fc',
      t: 0,
      dur,
      isEmote,
    };
  }

  sayCharLine(eventKey, actor = this.player, force = false) {
    const p = actor || this.player;
    if (!p) return;
    const now = this.time;
    if (!force && now - (p._lastBarkAt || 0) < 5.5) return;
    const pool = VOICE_LINES[p.char?.id]?.[eventKey];
    if (!pool || pool.length === 0) return;
    p._lastBarkAt = now;
    const line = pool[Math.floor(Math.random() * pool.length)];
    this.showSpeechBubble(p, line, p.char?.primaryColor || '#7dd3fc', 2.6, false);

    if (p === this.player) {
      const voiceMap = {
        ult: 'ult',
        boss: 'boss',
        shield_break: 'break',
        evo: 'evo',
        boss_kill: 'kill',
      };
      const suffix = voiceMap[eventKey];
      if (suffix) {
        this.audio.playVoice?.(`${p.char.id}_${suffix}`, { priority: force });
      }
    }
  }

  sendCoopEmote(icon, text) {
    const p = this.player;
    if (!p || this.state !== 'playing') return;
    const label = `${icon} ${text}`;
    this.showSpeechBubble(p, label, '#fde047', 2.8, true);
    this.audio.playEmotePing?.();
    this.vfx.spawnRing(p.x, p.y, { startR: 16, endR: 92, color: '#fde047', lineWidth: 3.5, duration: 0.42 });
    if (this.netMode !== 'solo' && this.coop?.net?.connected) {
      this.coop.net.broadcast({ t: 'emote', icon, text, fromName: p.displayName || p.char.name }, { reliable: true });
    }
  }

  rollMerchantStock() {
    return rollBlackMarketStock(this._boughtRelics || new Set(), 4);
  }

  rerollBlackMarket() {
    const m = this.world?.merchant;
    if (!m) return { ok: false, msg: '黑市商人已离开' };
    const cost = m.rerollCost || 15;
    if (this.gold < cost) return { ok: false, msg: `金币不足（刷新需要 ${cost} 金币）` };
    this.gold -= cost;
    m.rerollCost = Math.min(45, cost + 5);
    m.stock = this.rollMerchantStock();
    this.audio.playUiClick();
    return { ok: true, msg: '已刷新一批全新禁忌遗物！' };
  }

  buyBlackMarketHeal() {
    const p = this.player;
    const m = this.world?.merchant;
    if (!p || !m) return { ok: false, msg: '黑市商人已离开' };
    const cost = 20;
    if (this.gold < cost) return { ok: false, msg: `金币不足（需要 ${cost} 金币）` };
    this.gold -= cost;
    const healAmt = Math.max(1, Math.round(p.maxHp - p.hp));
    p.hp = p.maxHp;
    p.shield = Math.min(p.maxShield + 100, p.shield + 50);
    this.audio.playPickup(true);
    this.vfx.spawnDamageNumber(p.x, p.y - 30, healAmt, { heal: true, fb: this.feedback });
    this.vfx.spawnRing(p.x, p.y, { startR: 16, endR: 145, color: '#34d399', duration: 0.45 });
    return { ok: true, msg: '生命全满 + 获得 50 护盾！' };
  }

  buyBlackMarketItem(itemId) {
    const p = this.player;
    const m = this.world?.merchant;
    if (!p || !m) return { ok: false, msg: '黑市商人已离开' };
    const entry = (m.stock || []).find((x) => x.id === itemId && !x.sold);
    if (!entry) return { ok: false, msg: '该商品已售罄' };
    if (entry.costGold > 0 && this.gold < entry.costGold) {
      return { ok: false, msg: `金币不足（需要 ${entry.costGold} 金币）` };
    }
    if (entry.cursed && p.hp <= 22) {
      return { ok: false, msg: '当前生命过低，无法签订血之契约！' };
    }
    if (entry.costGold > 0) this.gold -= entry.costGold;
    entry.sold = true;
    this._boughtRelics.add(entry.id);
    entry.apply(p, this);

    this.audio.playEvolution?.();
    this.vfx.flashScreen(entry.cursed ? '#f43f5e' : '#fde047', 0.28);
    this.vfx.spawnRing(p.x, p.y, { startR: 18, endR: 200, color: entry.cursed ? '#f43f5e' : '#fde047', lineWidth: 7, duration: 0.55, runes: true });
    this.vfx.spawnBanner(p.x, p.y - 46, `${entry.icon} 交易达成 · ${entry.name}!`, entry.cursed ? '#fb7185' : '#fde047');

    if (entry.openUpgrade) {
      return { ok: true, openUpgrade: true, msg: `已激活「${entry.name}」，正在抽取高阶/超武卡！` };
    }
    return { ok: true, msg: `已装备「${entry.name}」，战力大幅飙升！` };
  }

  pause() {
    if (this.state === 'playing' && this.netMode === 'solo') {
      this.state = 'paused';
      if (this.input) this.input.touchAttackHeld = false;
    }
  }

  resume(force = false) {
    if (force || this.state === 'paused' || this.state === 'levelup') {
      this.state = 'playing';
      this.vfx.hitstopTimer = 0;
      this.lastFrame = performance.now();
      this.input?.onResumeGameplay?.();
      if (!this.rafId) this.startLoop();
    }
  }

  getPlayerSprite(actor = this.player) {
    const p = actor;
    if (!p) return null;
    const skinKey = `sprite:${p.char.id}:${p.outfitId || 'default'}`;
    const skinImg = this.assets.get(skinKey);
    if (skinImg && skinImg.complete && skinImg.naturalWidth > 0) return skinImg;
    const baseImg = this.assets.get(`sprite:${p.char.id}`);
    if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) return baseImg;
    return null;
  }

  getPlayerPortrait(actor = this.player) {
    const p = actor;
    if (!p) return null;
    const skinKey = `portrait:${p.char.id}:${p.outfitId || 'default'}`;
    const skinImg = this.assets.get(skinKey);
    if (skinImg && skinImg.complete && skinImg.naturalWidth > 0) return skinImg;
    const baseImg = this.assets.get(`portrait:${p.char.id}`);
    if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) return baseImg;
    return null;
  }

  getPlayerAttackPower() {
    const p = this.player;
    const comboMult = 1 + Math.min(0.45, Math.floor(this.combo / 15) * p.comboDmgScale);
    const levelMult = 1 + (p.level - 1) * 0.025;
    const bloodMult = p.bloodMoonTimer > 0 ? 1.25 : 1;
    const shrineMult = p.shrineBuffTimer > 0 ? 1.28 : 1;
    const ultAmpMult = (p.ultAmpTimer || 0) > 0 ? 1.35 : 1;
    const missingPct = Math.max(0, 1 - p.hp / Math.max(1, p.maxHp));
    const berserkMult = p.berserkLevel > 0 ? 1 + (missingPct * 10) * 0.07 * p.berserkLevel : 1;
    return p.char.stats.atk * p.atkMult * comboMult * levelMult * bloodMult * shrineMult * ultAmpMult * berserkMult;
  }

  triggerPerfectDodge(p) {
    if (!p || p.perfectDodgeUsedThisDash) return;
    p.perfectDodgeUsedThisDash = true;
    p.dodgeCritTimer = 3.5;
    p.invuln = Math.max(p.invuln, 0.55);
    p.cooldowns.q = Math.max(0, p.cooldowns.q - 1.8);
    p.cooldowns.e = Math.max(0, p.cooldowns.e - 2.2);
    if (this.netMode === 'solo') this.slowMoTimer = 0.28;
    this.audio.playPerfectDodge?.();
    this.audio.playVoice?.('sys_dodge');
    this.vfx.flashScreen('#38bdf8', 0.24);
    this.vfx.spawnRing(p.x, p.y, { startR: 16, endR: 190, color: '#38bdf8', fill: '#fde047', lineWidth: 6, duration: 0.42, runes: true });
    this.vfx.spawnAfterimage(p.x, p.y, this.getPlayerSprite(p), '#38bdf8', p.flipX, 82, 0.42);
    this.vfx.spawnBanner(p.x, p.y - 54, '⚡ 极限闪避 · 子弹时间！Q/E 减CD · 暴击+35%', '#38bdf8');
  }

  triggerDash(actor = this.player, forcedDir = null) {
    const p = actor;
    if (!p || p.downed || this.state !== 'playing' || p.dashCd > 0) return;
    if (this.netMode === 'client' && p === this.player) {
      if (this.coop?.net?.hostId) {
        const move = this.input.getMoveVector();
        const dx = move.moving ? move.x : Math.cos(p.aimAngle);
        const dy = move.moving ? move.y : Math.sin(p.aimAngle);
        this.coop.net.sendTo(this.coop.net.hostId, { t: 'act', act: 'dash', dx, dy, aim: p.aimAngle }, { reliable: true });
        this.audio.playDash();
      }
      return;
    }
    let dx, dy;
    if (forcedDir) {
      dx = forcedDir.x;
      dy = forcedDir.y;
    } else {
      const move = this.input.getMoveVector();
      dx = move.moving ? move.x : Math.cos(p.aimAngle);
      dy = move.moving ? move.y : Math.sin(p.aimAngle);
    }
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    if (p.dashBombLevel > 0) {
      const bx = p.x;
      const by = p.y;
      const dmg = this.withActivePlayer(p, () => this.getPlayerAttackPower()) * (1.8 + p.dashBombLevel * 0.8);
      this.vfx.spawnAfterimage(bx, by, this.getPlayerSprite(p), p.char.primaryColor, p.flipX, 58, 0.48);
      this.scheduledEvents.push({ type: 'dash_bomb', x: bx, y: by, timer: 0.42, dmg, radius: 130 * p.aoeMult });
    }

    p.dashDirX = dx;
    p.dashDirY = dy;
    p.dashTimer = 0.22;
    p.perfectDodgeUsedThisDash = false;
    p.invuln = Math.max(p.invuln, 0.32);
    p.dashCd = 1.65 * p.dashCdMult;
    if (p === this.player) this.audio.playDash();
    this.vfx.spawnParticles(p.x, p.y, { count: 14, color: p.char.primaryColor, secondaryColor: '#ffffff', speedMax: 200 });
  }

  triggerSkill(slot) {
    if (!this.player || this.player.downed || this.state !== 'playing') return;
    if (this.netMode === 'client') {
      if (this.coop?.net?.hostId && this.player.cooldowns[slot] <= 0.05) {
        this.coop.net.sendTo(this.coop.net.hostId, { t: 'act', act: slot, aim: this.player.aimAngle }, { reliable: true });
        this.audio.playSkill(slot);
      }
      return;
    }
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
    const diffScale = timeScale * stageScale * mode.hpMult * (this.coopScale || 1);
    const alive = this.getAlivePlayers();
    const p = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : this.player;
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
    const bx = Math.max(this.arena.left + 260, Math.min(this.arena.right - 260, p.x + Math.cos(ang) * 320));
    const by = Math.max(this.arena.top + 260, Math.min(this.arena.bottom - 260, p.y + Math.sin(ang) * 240));

    // Activate Hades-style Arena Lockdown Cage centered on the duel! (Can't kite away!)
    const cx = Math.max(this.arena.left + 500, Math.min(this.arena.right - 500, (p.x + bx) * 0.5));
    const cy = Math.max(this.arena.top + 500, Math.min(this.arena.bottom - 500, (p.y + by) * 0.5));
    this.bossArena = {
      active: true,
      x: cx,
      y: cy,
      radius: 485,
      targetRadius: 485,
      color: this.stage.boss?.color || '#f43f5e',
    };
    p.dashCd = 0;
    p.invuln = Math.max(p.invuln, 0.9);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const m = this.enemies[i];
      if (m.isBoss || m.isElite) continue;
      this.vfx.spawnParticles(m.x, m.y, { count: 4, color: this.stage.accentColor, speedMax: 130, sizeMax: 3.5 });
      this.enemies.splice(i, 1);
    }

    const bossCfg = { ...this.difficultyCfg, bossHp: (this.difficultyCfg.bossHp || 1) * (this.coopScale || 1) };
    const boss = createBoss(this.stage, this.nextBossTier, bx, by, bossCfg);
    this.enemies.push(boss);
    this.nextBossTier += 1;
    this.nextBossTime = this.elapsed + 85;
    this.bossWarnText = `⚠️ 结界封锁 · ${boss.name} 降临!`;
    this.bossWarnTimer = 2.8;
    this.audio.playArenaLock?.();
    this.audio.playBossWarn();
    this.audio.setBossMode?.(true);
    this.audio.playVoice?.('sys_boss_warn', { priority: true });
    this.vfx.triggerBossIntro?.(boss, this.stage);
    this.vfx.flashScreen('#f43f5e', 0.36);
    this.vfx.spawnRing(bx, by, { startR: 25, endR: 485, color: '#f43f5e', fill: boss.color, lineWidth: 10, duration: 0.9, runes: true });
    this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 11, priority: 'event' });
    this.showSpeechBubble(p, VOICE_LINES[p.char?.id]?.boss?.[0] || '高危首领出现！', p.char?.primaryColor || '#7dd3fc', 2.8, false);
  }

  triggerBonusUpgradeModal(customSub, opts = {}) {
    const choices = rollUpgradeChoices(this.player, 3, opts);
    if (choices.length > 0 && (this.state === 'playing' || this.state === 'paused')) {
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
    const dodgeCrit = (p.dodgeCritTimer || 0) > 0 ? 0.35 : 0;
    const isCrit = forceCrit || Math.random() < (p.critRate + berserkCrit + dodgeCrit);
    const grokFuryCritBonus = (p.char.id === 'grok' && p.grokFuryAmp > 0 && p.resource >= 60) ? 0.38 * p.grokFuryAmp : 0;
    let dmg = rawAmount * (isCrit ? (p.critDmg + grokFuryCritBonus) : 1) * (0.94 + Math.random() * 0.12);
    if (e.isBoss || e.isElite) dmg *= p.bossDmgMult;
    if ((e.auditTimer || 0) > 0) dmg *= 1.25;
    if (e.isBoss && (e.staggerTimer || 0) > 0) dmg *= 1.8;
    if (p.executeMult > 0 && e.hp / e.maxHp < 0.38) dmg *= (1 + p.executeMult);
    // Soft single-hit resilience on Bosses so multi-phase Boss fights stay exciting and can't be 1-shotted
    if (e.isBoss) {
      const cap = e.maxHp * (e.staggerTimer > 0 ? 0.14 : 0.10);
      if (dmg > cap) dmg = cap + (dmg - cap) * 0.35;
    }
    dmg = Math.max(1, Math.round(dmg));

    // Breakable Boss Compute Shield Absorption & 4.5s Overload Stagger!
    let hitShield = false;
    if (e.isBoss && (e.shield || 0) > 0) {
      hitShield = true;
      const shDmg = Math.round(dmg * (skill || heavy ? 1.35 : 1.0) * (p.bossShieldMult || 1));
      e.shield -= shDmg;
      if (e.shield <= 0) {
        const overflow = Math.max(0, -e.shield);
        e.shield = 0;
        e.staggerTimer = 4.5;
        e.activeAttack = null;
        if (overflow > 0) e.hp -= Math.round(overflow * 0.6);
        this.enemyBullets = this.enemyBullets.filter((b) => Math.hypot(b.x - e.x, b.y - e.y) > 340);
        this.audio.playShieldBreak?.();
        this.vfx.flashScreen('#38bdf8', 0.36);
        this.vfx.spawnRing(e.x, e.y, { startR: e.radius, endR: 340, color: '#38bdf8', fill: '#fde047', lineWidth: 9, duration: 0.68, runes: true });
        this.vfx.spawnParticles(e.x, e.y, { count: 44, color: '#38bdf8', secondaryColor: '#fde047', speedMax: 360, shape: 'star' });
        this.vfx.spawnBanner(e.x, e.y - e.radius - 32, '💥 护盾击破 · 过载虚弱 (受伤 ×1.8) 4.5s!', '#fde047');
        this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 10, hitstop: 0.055, vibrateMs: 42, priority: 'event' });
        this.sayCharLine('shield_break', p, true);
      }
    } else {
      e.hp -= dmg;
    }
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
    if (this.combo === 100 || this.combo === 250) {
      this.sayCharLine('combo', p, false);
    }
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
      color: hitShield ? '#38bdf8' : (e.isBoss && e.staggerTimer > 0 ? '#fde047' : (color || null)),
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
      if ((p.resource >= 75 || p.bloodMoonTimer > 0 || p.evoGrokCalamity) && p.critHealCd <= 0) {
        const heal = p.evoGrokCalamity ? 10 : p.bloodMoonTimer > 0 ? 8 : 4;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        p.critHealCd = 0.2;
      }
      if (p.evoGrokCalamity && !noChain && Math.random() < 0.45) {
        this.vfx.spawnLightning(e.x + (Math.random() - 0.5) * 35, e.y - 260, e.x, e.y, { color: '#f43f5e', duration: 0.22, width: 4 });
        this.damageEnemy(e, rawAmount * 0.65, { noChain: true, color: '#fb7185' });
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

    if (this.player && this.player.killHeal > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.killHeal);
    }

    if (e.isBoss) {
      this.bossesDefeated += 1;
      if (this.bossArena?.active) {
        this.vfx.spawnRing(this.bossArena.x, this.bossArena.y, { startR: this.bossArena.radius, endR: this.bossArena.radius + 140, color: '#fde047', lineWidth: 10, duration: 0.75, runes: true });
        this.bossArena.active = false;
      }
      this.audio.setBossMode?.(false);
      this.audio.playBossDefeat();
      const bossZones = new Set(['boss_summon_portal', 'boss_singularity', 'boss_cyclone', 'boss_laser_wall', 'boss_magma', 'boss_vine_ring']);
      this.vfx.zones = this.vfx.zones.filter((z) => !bossZones.has(z.kind));
      this.vfx.flashScreen('#fde047', 0.45);
      this.vfx.spawnRing(e.x, e.y, { startR: 25, endR: 420, color: '#fde047', lineWidth: 9, duration: 0.88, runes: true });
      this.vfx.spawnBanner(e.x, e.y - 30, `🏆 结界粉碎 · 击破 ${e.name}!`, '#fde047');
      this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 11, hitstop: 0.08, vibrateMs: 55, priority: 'event' });
      this.sayCharLine('boss_kill', this.player, true);
      if (this.netMode !== 'client' && this.bossesDefeated < 3) {
        this.world?.spawnMerchantNear?.(this.player.x, this.player.y, this, true);
        this.world?.spawnChest?.(e.x, e.y, true);
      }
      if (this.bossesDefeated >= 3 && !this.victoryShown && !this.endlessMode) {
        this.victoryShown = true;
        this.endRun(true);
      }
    }
  }

  damagePlayer(amount, srcX = 0, srcY = 0, targetActor = null) {
    const p = targetActor || this.player;
    if (!p || p.downed || p.invuln > 0 || p.levelUpShield > 0) return;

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
      const counterDmg = this.withActivePlayer(p, () => this.getPlayerAttackPower()) * 5.0;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 320 + e.radius) {
          e.bloodMarkTimer = 7.0;
          this.withActivePlayer(p, () => this.damageEnemy(e, counterDmg, { forceCrit: true, heavy: true, skill: true }));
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
    if (p === this.player) {
      this.audio.playPlayerHurt();
      this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 7.8, vibrateMs: 30, priority: 'event' });
    }

    if (p.hp <= 0) {
      if (p.revivesLeft > 0) {
        p.revivesLeft -= 1;
        p.hp = Math.round(p.maxHp * 0.65);
        p.shield = p.maxShield;
        p.invuln = 2.0;
        this.enemyBullets = this.enemyBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 360);
        this.vfx.flashScreen('#fde047', 0.45);
        this.vfx.spawnRing(p.x, p.y, { startR: 20, endR: 380, color: '#fde047', lineWidth: 8, duration: 0.75, runes: true });
        this.vfx.spawnBanner(p.x, p.y - 45, '👑 Tibo 紧急重置复活!', '#fde047');
        this.audio.playLevelUp();
      } else if (this.netMode === 'host' && this.teammates.size > 0) {
        p.hp = 0;
        p.downed = true;
        p.reviveProgress = 0;
        this.vfx.spawnRing(p.x, p.y, { startR: 16, endR: 120, color: '#f43f5e', duration: 0.45 });
        this.vfx.spawnBanner(p.x, p.y - 42, `🆘 ${p.displayName} 倒地！靠近 2 秒救援`, '#fb7185');
        if (this.getAlivePlayers().length === 0) {
          this.endRun(false);
        }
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
      this.audio.playLevelUp();

      for (const pl of this.getAllPlayers()) {
        pl.level = p.level;
        pl.exp = p.exp;
        pl.expNext = p.expNext;
        if (!pl.downed) pl.hp = Math.min(pl.maxHp, pl.hp + Math.round(pl.maxHp * 0.12));
        this.vfx.spawnRing(pl.x, pl.y, { startR: 18, endR: 165, color: '#fde047', duration: 0.55, runes: true });
      }

      if (this.netMode === 'host') {
        // Non-pausing Co-op Level-Up! Give everyone 5s protective Quantum Stasis Shield while picking!
        for (const pl of this.getAllPlayers()) {
          if (!pl.downed) pl.levelUpShield = Math.max(pl.levelUpShield || 0, 5.2);
        }
        if (!this._isChoosingUpgrade) {
          const hostChoices = rollUpgradeChoices(p, 3);
          if (hostChoices.length > 0) {
            this._isChoosingUpgrade = true;
            this.callbacks.onLevelUp(hostChoices, p, `LV.${p.level} 联机升级 — 5 秒无敌护盾保护中，快选一张!`);
          } else {
            p.atkMult += 0.1;
          }
        }
        for (const tm of this.teammates.values()) {
          const c = rollUpgradeChoices(tm, 3);
          if (c.length > 0) {
            this.coop?.net?.sendTo(tm.peerId, {
              t: 'lvl_choices',
              lv: tm.level,
              ids: c.map((u) => u.id),
              rerolls: tm.rerolls,
            }, { reliable: true });
          } else {
            tm.atkMult += 0.1;
          }
        }
        return;
      }

      const choices = rollUpgradeChoices(p, 3);
      if (choices.length > 0) {
        this.state = 'levelup';
        this.callbacks.onLevelUp(choices, p);
      } else {
        p.atkMult += 0.1;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.25));
        this.vfx.spawnBanner(p.x, p.y - 40, '🌟 满级超频 · 攻击 +10%!', '#fde047');
      }
    }
  }

  applyUpgrade(upgrade) {
    const p = this.player;
    this._isChoosingUpgrade = false;
    if (this.netMode === 'client') {
      p.upgradeStacks[upgrade.id] = (p.upgradeStacks[upgrade.id] || 0) + 1;
      if (this.coop?.net?.hostId) {
        this.coop.net.sendTo(this.coop.net.hostId, { t: 'pick_upg', id: upgrade.id }, { reliable: true });
      }
      this.vfx.spawnBanner(p.x, p.y - 36, `✨ ${upgrade.name}`, '#fde047');
      this.input?.onResumeGameplay?.();
      return;
    }
    p.upgradeStacks[upgrade.id] = (p.upgradeStacks[upgrade.id] || 0) + 1;
    upgrade.apply(p, this);
    p.invuln = Math.max(p.invuln || 0, 0.45);
    p.levelUpShield = Math.min(p.levelUpShield || 0, 0.8);
    if (upgrade.isEvolution) {
      this.audio.playEvolution?.();
      this.vfx.flashScreen('#fde047', 0.34);
      this.vfx.spawnRing(p.x, p.y, { startR: 18, endR: 280, color: '#fde047', fill: '#a855f7', lineWidth: 8, duration: 0.72, runes: true });
      this.vfx.spawnParticles(p.x, p.y, { count: 44, color: '#fde047', secondaryColor: '#c084fc', speedMax: 320, shape: 'star' });
      this.vfx.spawnBanner(p.x, p.y - 48, `🌟 超武进化完成 · ${upgrade.name}!`, '#fde047');
      this.sayCharLine('evo', p, true);
    } else {
      this.vfx.spawnBanner(p.x, p.y - 36, `✨ ${upgrade.name}`, '#fde047');
    }
    if (this.netMode === 'solo') this.resume();
    else this.input?.onResumeGameplay?.();
  }

  requestCoopReroll() {
    if (this.netMode === 'client' && this.coop?.net?.hostId) {
      this.coop.net.sendTo(this.coop.net.hostId, { t: 'reroll_upg' }, { reliable: true });
      return true;
    }
    return false;
  }

  endRun(victory) {
    this.state = 'gameover';
    this.input?.clear?.();
    this.audio.stopBgm();
    if (this.netMode === 'host' && this.coop) {
      this.coop.inGame = false;
      this.coop.net.broadcast({
        t: 'gameover',
        victory,
        elapsed: this.elapsed,
        kills: this.kills,
        gold: this.gold,
        maxCombo: this.maxCombo,
        bossesDefeated: this.bossesDefeated,
      }, { reliable: true });
    }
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
    const activeBoss = this.enemies.find((e) => e.isBoss && e.hp > 0);
    const nearMissBoss = activeBoss ? {
      name: activeBoss.name,
      hpPct: Math.max(1, Math.ceil((activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100)),
      shieldPct: activeBoss.maxShield > 0 ? Math.ceil(((activeBoss.shield || 0) / activeBoss.maxShield) * 100) : 0,
    } : null;
    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({ victory, game: this, result, nearMissBoss });
    }
  }

  update(dt) {
    const p = this.player;
    this.elapsed += dt;

    // Timers
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.levelUpShield > 0) p.levelUpShield = Math.max(0, p.levelUpShield - dt);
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
    if (p.ultAmpTimer > 0) p.ultAmpTimer = Math.max(0, p.ultAmpTimer - dt);
    if (p.dodgeCritTimer > 0) p.dodgeCritTimer = Math.max(0, p.dodgeCritTimer - dt);
    if (this.bossArena?.active && this.bossArena.radius > this.bossArena.targetRadius) {
      this.bossArena.radius = Math.max(this.bossArena.targetRadius, this.bossArena.radius - 28 * dt);
    }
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

    // Movement (frozen when downed in co-op)
    const move = p.downed ? { x: 0, y: 0, moving: false } : this.input.getMoveVector();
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
      p.x += move.x * spd * (p.dodgeCritTimer > 0 ? 1.24 : 1) * dt;
      p.y += move.y * spd * (p.dodgeCritTimer > 0 ? 1.24 : 1) * dt;
      p.walkPhase += dt * 14;
      if (Math.abs(move.x) > 0.1) p.flipX = move.x < 0;
    }

    if (this.bossArena?.active) {
      const dxA = p.x - this.bossArena.x;
      const dyA = p.y - this.bossArena.y;
      const dA = Math.hypot(dxA, dyA) || 1;
      const lim = this.bossArena.radius - p.radius - 6;
      if (dA > lim) {
        p.x = this.bossArena.x + (dxA / dA) * lim;
        p.y = this.bossArena.y + (dyA / dA) * lim;
      }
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
    if ((autoAtk || this.input.touchAttackHeld) && autoTarget) {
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
    const wantsFire = !p.downed && (autoAtk ? !!autoTarget : this.input.isManualAttackHeld());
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

    // Update Frost Aura upgrade (+ 超武 · 绝对零度风暴!)
    if (p.frostAuraLevel > 0) {
      p.frostTick -= dt;
      if (p.frostTick <= 0) {
        p.frostTick = p.evoZeroStorm ? 0.36 : 0.45;
        const r = (105 + p.frostAuraLevel * 22 + (p.evoZeroStorm ? 55 : 0)) * p.aoeMult;
        if (p.evoZeroStorm) {
          this.vfx.spawnRing(p.x, p.y, { startR: 25, endR: r, color: '#7dd3fc', lineWidth: 3.5, duration: 0.34 });
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
            e.slowTimer = Math.max(e.slowTimer, p.evoZeroStorm ? 2.4 : 1.4);
            this.damageEnemy(e, this.getPlayerAttackPower() * (p.evoZeroStorm ? 0.58 : 0.34) * p.frostAuraLevel, { noChain: true, color: '#7dd3fc' });
          }
        }
      }
    }

    // Tick character speech bubbles across all players
    for (const pl of this.getAllPlayers()) {
      if (pl.bubble) {
        pl.bubble.t += dt;
        if (pl.bubble.t >= pl.bubble.dur) pl.bubble = null;
      }
    }

    // ===== MYTHIC WEAPON EVOLUTION PASSIVE CYCLES =====
    if (p.evoDsWhale && !p.downed) {
      p.evoWhaleTimer = (p.evoWhaleTimer ?? 1.5) - dt;
      if (p.evoWhaleTimer <= 0 && this.enemies.length > 0) {
        p.evoWhaleTimer = 4.2;
        const target = this.findNearestEnemy(p.x, p.y, 680) || this.enemies[0];
        const ang = Math.atan2(target.y - p.y, target.x - p.x);
        const sx = p.x - Math.cos(ang) * 160;
        const sy = p.y - Math.sin(ang) * 160;
        const ex = p.x + Math.cos(ang) * 520;
        const ey = p.y + Math.sin(ang) * 520;
        this.vfx.spawnSpectralWhale(sx, sy, ex, ey, '#38bdf8', '#f472b6');
        this.audio.playSkill('q');
        const wDmg = this.getPlayerAttackPower() * 3.1;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - target.x, e.y - target.y) <= 230 + e.radius) {
            this.damageEnemy(e, wDmg, { forceCrit: true, heavy: true, skill: true, color: '#38bdf8' });
          }
        }
      }
    }
    if (p.evoGrokCalamity && !p.downed) {
      p.evoGrokTimer = (p.evoGrokTimer ?? 1.6) - dt;
      if (p.evoGrokTimer <= 0 && this.enemies.length > 0) {
        p.evoGrokTimer = 3.2;
        const t = this.findNearestEnemy(p.x, p.y, 520) || this.enemies[0];
        const a = Math.atan2(t.y - p.y, t.x - p.x);
        for (const off of [-0.28, 0.28]) {
          this.spawnPlayerBullet({
            x: p.x, y: p.y, vx: Math.cos(a + off) * 840, vy: Math.sin(a + off) * 840,
            radius: 22, dmg: this.getPlayerAttackPower() * 2.1,
            color: '#f43f5e', secondary: '#fde047', pierce: 4, life: 0.78, shape: 'crescent',
          });
        }
      }
    }
    if (p.evoStarfall && !p.downed) {
      p.evoStarfallTimer = (p.evoStarfallTimer ?? 1.2) - dt;
      if (p.evoStarfallTimer <= 0 && this.enemies.length > 0) {
        p.evoStarfallTimer = 3.4;
        // Lock onto highest-HP threat (Boss/Elite first!)
        let best = null;
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 760 && (!best || e.hp > best.hp)) best = e;
        }
        if (best) {
          this.vfx.spawnBeam(best.x + 40, best.y - 420, best.x, best.y, { color: '#fde047', coreColor: '#ffffff', width: 32, duration: 0.34 });
          this.vfx.spawnRing(best.x, best.y, { startR: 15, endR: 165, color: '#c084fc', fill: '#fde047', lineWidth: 6, duration: 0.45, runes: true });
          this.audio.playHit(true, true);
          const sfDmg = this.getPlayerAttackPower() * 3.6;
          for (const e of this.enemies) {
            if (Math.hypot(e.x - best.x, e.y - best.y) <= 165 + e.radius) {
              this.damageEnemy(e, sfDmg, { forceCrit: true, heavy: true, skill: true, color: '#fde047' });
            }
          }
        }
      }
    }

    // Update Persistent Zones (Whirlpool, Sanctuary, Bomb warnings + Boss Biome Hazard Zones!)
    for (let i = this.vfx.zones.length - 1; i >= 0; i--) {
      if (i >= this.vfx.zones.length) i = this.vfx.zones.length - 1;
      if (i < 0) break;
      const z = this.vfx.zones[i];
      if (!z) continue;
      z.life -= dt;
      if (z.kind === 'whirlpool') {
        z.tickTimer -= dt;
        // DeepSeek 超武 · 深海黑洞鲸潮: whirlpool absorbs enemy bullets into Shield!
        if (p.evoDsWhale) {
          for (let bi = this.enemyBullets.length - 1; bi >= 0; bi--) {
            const eb = this.enemyBullets[bi];
            if (Math.hypot(eb.x - z.x, eb.y - z.y) <= z.radius + 14) {
              this.enemyBullets.splice(bi, 1);
              p.shield = Math.min(p.maxShield + 95, p.shield + 2);
            }
          }
        }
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
        for (const tp of this.getAlivePlayers()) {
          if (Math.hypot(tp.x - z.x, tp.y - z.y) <= z.radius) {
            this.damagePlayer(z.dmg, z.x, z.y, tp);
          }
        }
      } else if (z.kind === 'boss_summon_portal' && z.life <= 0) {
        // Boss portal bursts open to summon a themed escort minion!
        const scale = (1 + this.elapsed / 100) * this.difficultyCfg.hpMult;
        const m = createEnemy(z.minionType || 'swarmer', z.x, z.y, this.stage, scale, this.difficultyCfg.dmg);
        this.enemies.push(m);
        this.vfx.spawnRing(z.x, z.y, { startR: 10, endR: 62, color: z.accent || '#38bdf8', lineWidth: 4, duration: 0.35 });
        this.vfx.spawnParticles(z.x, z.y, { count: 12, color: z.color || '#a855f7', secondaryColor: '#ffffff', speedMax: 180, shape: 'star' });
      } else if (z.kind === 'boss_singularity') {
        // Void Boss gravity well pulls alive players gently & collapses into void shards!
        for (const tp of this.getAlivePlayers()) {
          const dx = z.x - tp.x;
          const dy = z.y - tp.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d <= z.radius + 40 && tp.dashTimer <= 0) {
            tp.x += (dx / d) * 105 * dt;
            tp.y += (dy / d) * 105 * dt;
          }
          if (d <= 44) this.damagePlayer(z.dmg * 0.72, z.x, z.y, tp);
        }
        if (z.life <= 0) {
          this.vfx.spawnRing(z.x, z.y, { startR: 16, endR: z.radius * 1.1, color: '#a855f7', fill: '#38bdf8', lineWidth: 6, duration: 0.45, runes: true });
          this.audio.playHit(false, true);
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            this.spawnEnemyBullet(z.x, z.y, Math.cos(a) * 285, Math.sin(a) * 285, 7.5, z.dmg * 0.8, '#c084fc');
          }
        }
      } else if (z.kind === 'boss_cyclone') {
        // DeepSea Boss curving water-sakura tornado
        const c = Math.cos(z.curve * dt);
        const s = Math.sin(z.curve * dt);
        const nvx = z.vx * c - z.vy * s;
        const nvy = z.vx * s + z.vy * c;
        z.vx = nvx; z.vy = nvy;
        z.x = Math.max(this.arena.left + 60, Math.min(this.arena.right - 60, z.x + z.vx * dt));
        z.y = Math.max(this.arena.top + 60, Math.min(this.arena.bottom - 60, z.y + z.vy * dt));
        if (Math.random() < 0.45) {
          this.vfx.spawnParticles(z.x, z.y, { count: 2, color: '#38bdf8', secondaryColor: '#f472b6', speedMax: 120, sizeMax: 4 });
        }
        for (const tp of this.getAlivePlayers()) {
          if (Math.hypot(tp.x - z.x, tp.y - z.y) <= z.radius * 0.82) {
            this.damagePlayer(z.dmg, z.x, z.y, tp);
          }
        }
      } else if (z.kind === 'boss_laser_wall') {
        // City Boss holographic laser gate with emerald safe gap
        const elapsed = z.maxLife - z.life;
        if (elapsed >= z.warnDur) {
          if (!z.fired) {
            z.fired = true;
            this.audio.playSkill('q');
          }
          const ca = Math.cos(z.ang);
          const sa = Math.sin(z.ang);
          const half = z.length / 2;
          const gStart = z.gapPos - z.gapWidth / 2;
          const gEnd = z.gapPos + z.gapWidth / 2;
          for (const tp of this.getAlivePlayers()) {
            const rx = tp.x - z.x;
            const ry = tp.y - z.y;
            const along = rx * ca + ry * sa;
            const perp = Math.abs(-rx * sa + ry * ca);
            if (perp <= 20 && Math.abs(along) <= half && (along < gStart || along > gEnd)) {
              this.damagePlayer(z.dmg, z.x, z.y, tp);
            }
          }
        }
      } else if (z.kind === 'boss_magma' && z.life <= 0) {
        // Server Boss erupting magma pillar!
        this.vfx.spawnBeam(z.x, z.y - 260, z.x, z.y + 12, { color: '#fb923c', coreColor: '#fef08a', width: z.radius * 1.15, duration: 0.32 });
        this.vfx.spawnRing(z.x, z.y, { startR: 12, endR: z.radius * 1.35, color: '#fb923c', fill: '#f43f5e', lineWidth: 6, duration: 0.42 });
        this.vfx.spawnParticles(z.x, z.y, { count: 24, color: '#fb923c', secondaryColor: '#fef08a', speedMax: 270, shape: 'star' });
        this.audio.playHit(true, true);
        for (const tp of this.getAlivePlayers()) {
          if (Math.hypot(tp.x - z.x, tp.y - z.y) <= z.radius) {
            this.damagePlayer(z.dmg, z.x, z.y, tp);
          }
        }
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          this.spawnEnemyBullet(z.x, z.y, Math.cos(a) * 240, Math.sin(a) * 240, 7, z.dmg * 0.72, '#fb923c');
        }
      } else if (z.kind === 'boss_vine_ring') {
        // Forest Boss constricting emerald thorn ring with 2 clearly marked golden safe gaps!
        const elapsed = z.maxLife - z.life;
        if (elapsed >= z.warnDur) {
          const frac = Math.min(1, (elapsed - z.warnDur) / Math.max(0.1, z.maxLife - z.warnDur));
          z.radius = z.startR + (z.endR - z.startR) * frac;
          for (const tp of this.getAlivePlayers()) {
            const dist = Math.hypot(tp.x - z.x, tp.y - z.y);
            if (Math.abs(dist - z.radius) <= 15 && tp.dashTimer <= 0) {
              const a = Math.atan2(tp.y - z.y, tp.x - z.x);
              const normDiff = (x, y) => {
                let d = ((x - y) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
                return Math.abs(d);
              };
              const inGap = normDiff(a, z.gapAngle) <= z.gapSpan * 0.54 || normDiff(a, z.gapAngle + Math.PI) <= z.gapSpan * 0.54;
              if (!inGap) {
                this.damagePlayer(z.dmg, z.x, z.y, tp);
              }
            }
          }
        }
      }
      if (z.life <= 0) {
        const zIdx = this.vfx.zones.indexOf(z);
        if (zIdx !== -1) this.vfx.zones.splice(zIdx, 1);
      }
      if (this.state !== 'playing') return;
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
      if (i >= this.playerBullets.length) i = this.playerBullets.length - 1;
      if (i < 0) break;
      const b = this.playerBullets[i];
      if (!b) continue;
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
      if (i >= this.enemyBullets.length) i = this.enemyBullets.length - 1;
      if (i < 0) break;
      const b = this.enemyBullets[i];
      if (!b) continue;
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
      let hitAny = false;
      for (const tp of this.getAlivePlayers()) {
        const distB = Math.hypot(b.x - tp.x, b.y - tp.y);
        if (tp.dashTimer > 0 && !tp.perfectDodgeUsedThisDash && distB <= b.radius + tp.radius + 36) {
          this.triggerPerfectDodge(tp);
        }
        if (distB <= b.radius + tp.radius * 0.78) {
          const bIdx = this.enemyBullets.indexOf(b);
          if (bIdx !== -1) this.enemyBullets.splice(bIdx, 1);
          this.damagePlayer(b.dmg, b.x, b.y, tp);
          if (this.state !== 'playing') return;
          hitAny = true;
          break;
        }
      }
      if (hitAny) continue;
    }

    // Wave & Boss Director: Pause ambient regular spawns during Boss duels (Boss summons its own escorts!)
    const activeBoss = this.enemies.find((e) => e.isBoss);
    if (!activeBoss) {
      this.spawnTimer -= dt;
      const maxEnemies = Math.min(54, Math.round((18 + Math.floor(this.elapsed / 7)) * this.difficultyCfg.spawnRate));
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
      if (this.elapsed >= this.nextBossTime) {
        this.spawnBossEncounter();
      }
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

      for (const tp of this.getAlivePlayers()) {
        if (Math.hypot(e.x - tp.x, e.y - tp.y) <= e.radius + tp.radius * 0.85) {
          this.damagePlayer(e.dmg, e.x, e.y, tp);
        }
      }
    }

    // Update Pickups (any alive squad member can collect; EXP & Gold are shared!)
    const aliveList = this.getAlivePlayers();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) { this.pickups.splice(i, 1); continue; }
      let collector = p;
      let bestD = Infinity;
      for (const pl of aliveList) {
        const dd = Math.hypot(pl.x - pk.x, pl.y - pk.y);
        if (dd < bestD) { bestD = dd; collector = pl; }
      }
      if (pk.magnetized || bestD <= collector.pickupRadius) {
        const pull = (pk.magnetized ? 860 : 480) * dt;
        pk.x += ((collector.x - pk.x) / Math.max(1, bestD)) * pull;
        pk.y += ((collector.y - pk.y) / Math.max(1, bestD)) * pull;
      }
      if (bestD <= collector.radius + 14) {
        this.pickups.splice(i, 1);
        if (pk.kind === 'exp') {
          if (collector === p) this.audio.playPickup(false);
          this.gainExp(Math.round(pk.value * (p.greedMult || 1)));
          if (collector.char.id === 'deepseek') {
            collector.feastTimer = Math.max(collector.feastTimer, collector.doubleWhale ? 5.0 : 2.6);
          }
        } else if (pk.kind === 'gold') {
          if (collector === p) this.audio.playPickup(true);
          this.gold += Math.max(1, Math.round(pk.value * 1.55 * (p.greedMult || 1)));
          if (collector.char.id === 'deepseek') {
            collector.feastTimer = Math.max(collector.feastTimer, collector.doubleWhale ? 5.0 : 2.6);
          }
        } else if (pk.kind === 'heal') {
          collector.hp = Math.min(collector.maxHp, collector.hp + pk.value);
          this.vfx.spawnDamageNumber(collector.x, collector.y - 24, pk.value, { heal: true, fb: this.feedback });
          if (collector === p) this.audio.playPickup(true);
        } else if (pk.kind === 'magnet') {
          this.audio.playLevelUp();
          this.vfx.spawnRing(collector.x, collector.y, { startR: 18, endR: 360, color: '#22d3ee', fill: '#a78bfa', lineWidth: 6, duration: 0.65, runes: true });
          this.vfx.spawnBanner(collector.x, collector.y - 44, '🧲 全图磁暴吸附 · 经验金币全收!', '#22d3ee');
          for (const other of this.pickups) {
            if (other.kind === 'exp' || other.kind === 'gold') other.magnetized = true;
          }
        }
      }
    }

    // Co-op Host teammate simulation, revival, & network broadcast!
    if (this.netMode === 'host') {
      this.updateCoopHost(dt);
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
    if (this.bossArena?.active) {
      this.renderBossLockdownArena(ctx);
    }

    if (this.player) {
      this.renderPickups(ctx, camX, camY);
      this.vfx.renderAfterimages(ctx);
      for (const pl of this.getAllPlayers()) {
        this.renderPlayerAuras(ctx, pl);
      }
      const bossImg = this.assets.get(`boss:${this.stage.id}`);
      for (const e of this.enemies) {
        // View-cull far offscreen regular enemies (keep bosses & active beams drawn)
        if (!e.isBoss && (e.x < camX - 120 || e.x > camX + this.width + 120 || e.y < camY - 120 || e.y > camY + this.height + 120)) {
          continue;
        }
        renderEnemy(ctx, e, this.time, e.isBoss ? bossImg : null);
      }
      for (const pl of this.getAllPlayers()) {
        this.renderPlayer(ctx, pl, pl === this.player);
      }
      this.renderDronesAndOrbitals(ctx);
      this.renderBullets(ctx, camX, camY);
    }

    this.vfx.renderForegroundEffects(ctx, camX, camY, this.width, this.height);
    ctx.restore();

    this.world.renderBiomeAtmosphere(ctx, this.time, this.width, this.height);
    const activeBossForVignette = this.enemies.find((e) => e.isBoss && e.hp > 0);
    this.vfx.renderScreenOverlay(ctx, {
      lowHpRatio: this.player ? this.player.hp / Math.max(1, this.player.maxHp) : 1,
      bossDread: this.bossArena?.active ? (activeBossForVignette?.enraged ? 1.0 : 0.65) : 0,
      slowMo: this.slowMoTimer > 0,
    });
    if (this.player && this.state !== 'idle') {
      this.world.renderMinimapAndPointers(ctx, this);
    }
  }

  renderBossLockdownArena(ctx) {
    const ba = this.bossArena;
    if (!ba || !ba.active) return;
    const t = this.time;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 4, 18, 0.56)';
    ctx.beginPath();
    ctx.rect(this.camera.x - 40, this.camera.y - 40, this.width + 80, this.height + 80);
    ctx.arc(ba.x, ba.y, ba.radius, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(ba.x, ba.y, ba.radius, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -t * 48;
    ctx.beginPath(); ctx.arc(ba.x, ba.y, ba.radius - 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.12;
      const px = ba.x + Math.cos(a) * ba.radius;
      const py = ba.y + Math.sin(a) * ba.radius;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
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

  renderPlayerAuras(ctx, actor = this.player) {
    const p = actor;
    if (!p) return;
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

  renderPlayer(ctx, actor = this.player, isLocal = true) {
    const p = actor;
    if (!p) return;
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

    const sprite = this.getPlayerSprite(p);
    const sz = 90;
    if (p.downed) {
      ctx.globalAlpha = 0.42;
    } else if (p.invuln > 0 && Math.floor(t * 22) % 2 === 0 && p.hitFlash > 0) {
      ctx.globalAlpha = 0.52;
    }
    if (sprite) {
      ctx.drawImage(sprite, -sz / 2, -sz + 10, sz, sz);
    } else {
      // Crisp stylized stand-in only during first-load decode frames (never invisible!)
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = p.char.primaryColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -24, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.char.index || 'AI', 0, -24);
    }
    ctx.restore();

    // Signature FRONT effects (DeepSeek water crest + swimming baby whale, Claude orbiting golden grimoire pages, Gemini stars)
    this.renderSignatureFrontFX(ctx, p, anim, liftY, t);

    // Animated Per-Character Weapon Slash / Cast Arc during attacks!
    if (anim.attackRecoil > 0.08) {
      this.renderWeaponSwingArc(ctx, p, anim);
    }

    // Co-op Level-Up Protective Quantum Stasis Bubble
    if (p.levelUpShield > 0 && !p.downed) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, -10, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Co-op Downed SOS Ring & Revival Progress Arc
    if (p.downed) {
      ctx.save();
      const pulse = 36 + Math.sin(t * 8) * 5;
      ctx.strokeStyle = '#f43f5e';
      ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 6, pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (p.reviveProgress > 0) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 6, 44, -Math.PI / 2, -Math.PI / 2 + p.reviveProgress * Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 3.5;
      const msg = p.reviveProgress > 0 ? `💚 救援中 ${Math.round(p.reviveProgress * 100)}%` : '🆘 靠近救援 (2s)';
      ctx.strokeText(msg, 0, -54);
      ctx.fillStyle = p.reviveProgress > 0 ? '#4ade80' : '#fb7185';
      ctx.fillText(msg, 0, -54);
      ctx.restore();
    }

    // Co-op Overhead Nickname + Teammate HP Bar (+ Reconnecting Stasis Tag!)
    if (this.netMode !== 'solo') {
      ctx.save();
      const labelY = p.downed ? -70 : -62;
      ctx.font = '800 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 3.2;
      const nm = isLocal ? `${p.displayName} (你)` : (p.reconnecting ? `📡 ${p.displayName} (重连中)` : p.displayName);
      ctx.strokeText(nm, 0, labelY);
      ctx.fillStyle = p.reconnecting ? '#fbbf24' : isLocal ? '#fde047' : '#38bdf8';
      ctx.fillText(nm, 0, labelY);
      if (!isLocal) {
        const bw = 46;
        ctx.fillStyle = 'rgba(2,6,23,0.82)';
        ctx.fillRect(-bw / 2, labelY + 5, bw, 5);
        ctx.fillStyle = p.downed ? '#f43f5e' : '#34d399';
        ctx.fillRect(-bw / 2, labelY + 5, bw * Math.max(0, p.hp / Math.max(1, p.maxHp)), 5);
      }
      ctx.restore();
    }

    // In-World Anime Character Speech Bubble / Co-op Quick Emote!
    if (p.bubble) {
      const b = p.bubble;
      const prog = b.t / b.dur;
      const alpha = prog < 0.12 ? prog / 0.12 : prog > 0.78 ? (1 - prog) / 0.22 : 1;
      const pop = prog < 0.12 ? 0.8 + (prog / 0.12) * 0.2 : 1;
      const by = this.netMode !== 'solo' ? -92 : -76;
      ctx.save();
      ctx.translate(0, by - prog * 8);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = b.isEmote ? '900 13px "Microsoft YaHei", sans-serif' : '700 12px "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(b.text).width;
      const bw = Math.max(66, tw + 22);
      const bh = 26;
      ctx.fillStyle = b.isEmote ? 'rgba(30, 18, 52, 0.92)' : 'rgba(8, 15, 34, 0.88)';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.isEmote ? 2.2 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh, bw, bh, 12);
      ctx.fill();
      ctx.stroke();
      // Speech tail
      ctx.fillStyle = b.isEmote ? 'rgba(30, 18, 52, 0.92)' : 'rgba(8, 15, 34, 0.88)';
      ctx.beginPath();
      ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(0, 6); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = b.isEmote ? '#fef08a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text, 0, -bh / 2);
      ctx.restore();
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
    // High-Contrast Danmaku Enemy Bullets (dark outline + vibrant neon halo + pure white core for instant bullet-hell readability!)
    for (const b of this.enemyBullets) {
      if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
      ctx.beginPath(); ctx.arc(0, 0, b.radius + 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(0, 0, b.radius + 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ===================== CO-OP HOST SIMULATION & SNAPSHOTS =====================
  onHostReceiveClientMsg(peerId, msg) {
    const tm = this.teammates.get(peerId);
    if (!tm || this.state !== 'playing') return;
    if (msg.t === 'emote') {
      const label = `${msg.icon || '💬'} ${msg.text || ''}`.trim();
      this.showSpeechBubble(tm, label, '#fde047', 2.8, true);
      this.audio.playEmotePing?.();
      this.vfx.spawnRing(tm.x, tm.y, { startR: 16, endR: 92, color: '#fde047', lineWidth: 3.5, duration: 0.42 });
      return;
    }
    if (msg.t === 'in') {
      tm.netInput.mx = Math.max(-1, Math.min(1, Number(msg.mx) || 0));
      tm.netInput.my = Math.max(-1, Math.min(1, Number(msg.my) || 0));
      if (typeof msg.aim === 'number') tm.netInput.aim = msg.aim;
      tm.netInput.fire = !!msg.fire;
      tm.netInput.auto = msg.auto !== false;
    } else if (msg.t === 'act' && !tm.downed) {
      if (typeof msg.aim === 'number') tm.aimAngle = msg.aim;
      if (msg.act === 'dash') {
        this.triggerDash(tm, { x: msg.dx ?? Math.cos(tm.aimAngle), y: msg.dy ?? Math.sin(tm.aimAngle) });
      } else if (msg.act === 'q' || msg.act === 'e' || msg.act === 'r') {
        this.withActivePlayer(tm, () => castSkill(this, msg.act, tm.aimAngle));
      }
    } else if (msg.t === 'pick_upg') {
      const u = UPGRADES.find((item) => item.id === msg.id);
      if (u) {
        tm.upgradeStacks[u.id] = (tm.upgradeStacks[u.id] || 0) + 1;
        this.withActivePlayer(tm, () => u.apply(tm, this));
        tm.levelUpShield = Math.min(tm.levelUpShield || 0, 0.8);
        this.vfx.spawnBanner(tm.x, tm.y - 36, `✨ ${tm.displayName}: ${u.name}`, '#fde047');
      }
    } else if (msg.t === 'reroll_upg') {
      if ((tm.rerolls || 0) > 0) {
        tm.rerolls -= 1;
        const c = rollUpgradeChoices(tm, 3);
        this.coop?.net?.sendTo(tm.peerId, {
          t: 'lvl_choices',
          lv: tm.level,
          ids: c.map((u) => u.id),
          rerolls: tm.rerolls,
        }, { reliable: true });
      }
    }
  }

  _animateActorLocomotion(actor, mx, my, moving, dt) {
    const anim = actor.anim;
    const cid = actor.char.id;
    anim.moving = moving && actor.dashTimer <= 0 && !actor.downed;
    anim.moveX = mx;
    anim.moveY = my;
    const targetR = (moving || actor.dashTimer > 0) && !actor.downed ? 1 : 0;
    anim.moveSpeedRatio += (targetR - anim.moveSpeedRatio) * Math.min(1, dt * 10);
    const leanFactor = cid === 'gpt' ? 0.13 : cid === 'deepseek' ? 0.11 : cid === 'gemini' ? 0.14 : cid === 'grok' ? 0.12 : 0.04;
    const targetLean = actor.dashTimer > 0 ? actor.dashDirX * 0.18 : moving ? mx * leanFactor : 0;
    anim.lean += (targetLean - anim.lean) * Math.min(1, dt * 10);
    if (anim.attackRecoil > 0) anim.attackRecoil = Math.max(0, anim.attackRecoil - dt * 6.5);
    if (anim.hurtTimer > 0) anim.hurtTimer = Math.max(0, anim.hurtTimer - dt);
    if (anim.skillPose) {
      anim.skillPose.t += dt;
      if (anim.skillPose.t >= anim.skillPose.dur) anim.skillPose = null;
    }
    if (anim.moving || actor.dashTimer > 0) {
      const last = anim.trail[anim.trail.length - 1];
      if (!last || Math.hypot(actor.x - last.x, actor.y - last.y) >= 11) {
        anim.trail.push({ x: actor.x, y: actor.y, life: 0.4, maxLife: 0.4 });
        if (anim.trail.length > 16) anim.trail.shift();
      }
    }
    for (let i = anim.trail.length - 1; i >= 0; i--) {
      anim.trail[i].life -= dt;
      if (anim.trail[i].life <= 0) anim.trail.splice(i, 1);
    }
    for (let i = anim.ripples.length - 1; i >= 0; i--) {
      anim.ripples[i].t += dt;
      if (anim.ripples[i].t >= anim.ripples[i].dur) anim.ripples.splice(i, 1);
    }
    for (let i = anim.bats.length - 1; i >= 0; i--) {
      const bt = anim.bats[i];
      bt.t += dt; bt.x += bt.vx * dt; bt.y += bt.vy * dt;
      if (bt.t >= bt.dur) anim.bats.splice(i, 1);
    }
  }

  updateCoopHost(dt) {
    // 1. Simulate every remote teammate authoritatively
    for (const tm of this.teammates.values()) {
      if (tm.invuln > 0) tm.invuln = Math.max(0, tm.invuln - dt);
      if (tm.levelUpShield > 0) tm.levelUpShield = Math.max(0, tm.levelUpShield - dt);
      if (tm.hitFlash > 0) tm.hitFlash = Math.max(0, tm.hitFlash - dt);
      if (tm.dashCd > 0) tm.dashCd = Math.max(0, tm.dashCd - dt);
      if (tm.critHealCd > 0) tm.critHealCd = Math.max(0, tm.critHealCd - dt);
      if (tm.berserkShieldCd > 0) tm.berserkShieldCd = Math.max(0, tm.berserkShieldCd - dt);
      if (tm.gemHasteTimer > 0) tm.gemHasteTimer = Math.max(0, tm.gemHasteTimer - dt);
      if (tm.feastTimer > 0) {
        tm.feastTimer = Math.max(0, tm.feastTimer - dt);
        if (tm.dsFeastRegen > 0 && !tm.downed) tm.hp = Math.min(tm.maxHp, tm.hp + tm.dsFeastRegen * dt);
      }
      if (tm.shrineBuffTimer > 0) tm.shrineBuffTimer = Math.max(0, tm.shrineBuffTimer - dt);
      if (tm.gptOverloadTimer > 0) tm.gptOverloadTimer = Math.max(0, tm.gptOverloadTimer - dt);
      if (tm.grokCounterWindow > 0) tm.grokCounterWindow = Math.max(0, tm.grokCounterWindow - dt);
      if (tm.parryTimer > 0) tm.parryTimer = Math.max(0, tm.parryTimer - dt);
      if (tm.bloodMoonTimer > 0) tm.bloodMoonTimer = Math.max(0, tm.bloodMoonTimer - dt);
      if (tm.starnetTimer > 0) tm.starnetTimer = Math.max(0, tm.starnetTimer - dt);

      const cdRate = (tm.feastTimer > 0 && tm.dsLowCost > 0) ? 1 + 0.25 * tm.dsLowCost : 1;
      for (const k of ['q', 'e', 'r']) {
        if (tm.cooldowns[k] > 0) tm.cooldowns[k] = Math.max(0, tm.cooldowns[k] - dt * cdRate);
      }
      if (!tm.downed && tm.maxShield > 0 && tm.shield < tm.maxShield) {
        if (tm.shieldRegenDelay > 0) tm.shieldRegenDelay -= dt;
        else tm.shield = Math.min(tm.maxShield, tm.shield + 16 * dt);
      }

      const inp = tm.netInput;
      const len = Math.hypot(inp.mx, inp.my);
      const moving = !tm.downed && len > 0.08;
      const mx = len > 1 ? inp.mx / len : inp.mx;
      const my = len > 1 ? inp.my / len : inp.my;
      const spd = tm.char.stats.speed * tm.speedMult * (tm.feastTimer > 0 ? 1.32 : 1) * (tm.shrineBuffTimer > 0 ? 1.24 : 1) * (tm.gemHasteTimer > 0 ? 1.24 : 1);

      if (!tm.downed) {
        if (tm.dashTimer > 0) {
          tm.dashTimer -= dt;
          tm.x += tm.dashDirX * spd * 3.1 * dt;
          tm.y += tm.dashDirY * spd * 3.1 * dt;
        } else if (moving) {
          tm.x += mx * spd * dt;
          tm.y += my * spd * dt;
          tm.walkPhase += dt * 14;
          if (Math.abs(mx) > 0.1) tm.flipX = mx < 0;
        }
        this.world.resolveCircleCollision(tm, 1.0);
      }
      this._animateActorLocomotion(tm, mx, my, moving, dt);

      if (!tm.downed) {
        const nearE = this.findNearestEnemy(tm.x, tm.y, tm.char.stats.range + 180);
        const nearC = !nearE ? this.world.chests.find((ch) => Math.hypot(ch.x - tm.x, ch.y - tm.y) <= 340) : null;
        const target = nearE || nearC;
        if (inp.auto && target) {
          tm.aimAngle = Math.atan2(target.y - tm.y, target.x - tm.x);
          if (!moving) tm.flipX = Math.cos(tm.aimAngle) < 0;
        } else {
          tm.aimAngle = inp.aim;
        }

        tm.attackTimer -= dt;
        const wantsFire = inp.auto ? !!target : inp.fire;
        if (wantsFire && tm.attackTimer <= 0) {
          const rb = (tm.feastTimer > 0 ? 1.35 : 1) * (tm.bloodMoonTimer > 0 ? 1.4 : 1) * (tm.shrineBuffTimer > 0 ? 1.35 : 1) * (tm.gemHasteTimer > 0 ? 1.35 : 1);
          tm.attackTimer = 1 / (tm.char.stats.attackRate * tm.attackRateMult * rb);
          this.withActivePlayer(tm, () => fireBasicAttack(this, tm.aimAngle));
        }

        // Teammate Starnet & Frost Aura & Orbitals ticks
        if (tm.starnetTimer > 0) {
          tm.starnetTick -= dt;
          if (tm.starnetTick <= 0) {
            tm.starnetTick = 0.28;
            const r = 148 * tm.aoeMult;
            for (const e of this.enemies) {
              if (Math.hypot(e.x - tm.x, e.y - tm.y) <= r + e.radius) {
                this.withActivePlayer(tm, () => this.damageEnemy(e, tm.starnetDmg, { skill: true }));
              }
            }
          }
        }
        if (tm.orbitals > 0) {
          const orbitR = 76 * tm.aoeMult;
          for (let i = 0; i < tm.orbitals; i++) {
            const ang = this.time * 4.2 + (i / tm.orbitals) * Math.PI * 2;
            const ox = tm.x + Math.cos(ang) * orbitR;
            const oy = tm.y + Math.sin(ang) * orbitR;
            for (const e of this.enemies) {
              if (e.hp > 0 && Math.hypot(e.x - ox, e.y - oy) <= 18 + e.radius) {
                if (!e._orbitCd || this.time - e._orbitCd > 0.28) {
                  e._orbitCd = this.time;
                  this.withActivePlayer(tm, () => this.damageEnemy(e, this.getPlayerAttackPower() * 0.72));
                }
              }
            }
          }
        }
      }
    }

    // 2. Co-op Revival: standing within 98px of a downed teammate for 2.0s revives them!
    const all = this.getAllPlayers();
    const alive = all.filter((pl) => !pl.downed);
    for (const downedP of all) {
      if (!downedP.downed) continue;
      const helper = alive.find((h) => h !== downedP && Math.hypot(h.x - downedP.x, h.y - downedP.y) <= 98);
      if (helper) {
        downedP.reviveProgress = Math.min(1, downedP.reviveProgress + dt / 2.0);
        if (downedP.reviveProgress >= 1) {
          downedP.downed = false;
          downedP.reviveProgress = 0;
          downedP.hp = Math.round(downedP.maxHp * 0.55);
          downedP.shield = Math.max(downedP.shield, downedP.maxShield + 35);
          downedP.invuln = 2.4;
          this.audio.playLevelUp();
          this.vfx.spawnRing(downedP.x, downedP.y, { startR: 16, endR: 180, color: '#34d399', fill: '#10b981', duration: 0.55, runes: true });
          this.vfx.spawnBanner(downedP.x, downedP.y - 46, `💖 ${helper.displayName} 救起了 ${downedP.displayName}!`, '#4ade80');
        }
      } else if (downedP.reviveProgress > 0) {
        downedP.reviveProgress = Math.max(0, downedP.reviveProgress - dt * 0.35);
      }
    }

    // 3. Broadcast compact world snapshot to all Guests (22Hz on P2P, 14Hz on EMQX WSS Relay)
    this._netSnapTimer -= dt;
    if (this._netSnapTimer <= 0 && this.coop?.net?.connected && this.teammates.size > 0) {
      const isP2P = this.coop.net.transportMode === 'p2p';
      this._netSnapTimer = isP2P ? 0.045 : 0.072;
      const ps = all.map((pl) => [
        pl.peerId, pl.displayName, pl.char.id, pl.outfitId || 'default',
        Math.round(pl.x), Math.round(pl.y), +(pl.aimAngle.toFixed(2)), pl.flipX ? 1 : 0,
        Math.round(pl.hp), Math.round(pl.maxHp), Math.round(pl.shield), Math.round(pl.maxShield),
        pl.level, Math.round(pl.exp), Math.round(pl.expNext),
        Math.round(pl.char.id === 'claude' ? (pl.claudePages || 0) : pl.resource),
        pl.claudeSeals || 0, pl.downed ? 1 : 0, +(pl.reviveProgress.toFixed(2)),
        +(pl.cooldowns.q.toFixed(1)), +(pl.cooldowns.e.toFixed(1)), +(pl.cooldowns.r.toFixed(1)), +(pl.dashCd.toFixed(1)),
        (pl.starnetTimer > 0 ? 1 : 0) | (pl.parryTimer > 0 ? 2 : 0) | (pl.bloodMoonTimer > 0 ? 4 : 0) | (pl.levelUpShield > 0 ? 8 : 0) | (pl.feastTimer > 0 ? 16 : 0),
      ]);
      const es = this.enemies.slice(0, 56).map((e) => [
        e.id, e.type, Math.round(e.x), Math.round(e.y), Math.round(e.hp), Math.round(e.maxHp),
        Math.round(e.radius), +(e.rot.toFixed(2)), e.isBoss ? 1 : 0, e.isElite ? 1 : 0,
        (e.enraged ? 1 : 0) | (e.slowTimer > 0 ? 2 : 0) | (e.bloodMarkTimer > 0 ? 4 : 0) | (e.wetTimer > 0 ? 8 : 0) | (e.auditTimer > 0 ? 16 : 0) | (e.virusTimer > 0 ? 32 : 0) | (e.hitFlash > 0 ? 64 : 0),
        e.color, e.isBoss || e.isElite ? e.name : '',
        e.isBoss ? Math.round(e.shield || 0) : 0,
        e.isBoss ? Math.round(e.maxShield || 0) : 0,
        e.isBoss ? +(e.staggerTimer || 0).toFixed(1) : 0,
      ]);
      const pb = this.playerBullets.slice(0, 72).map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), Math.round(b.radius), b.color, b.shape || 'star']);
      const eb = this.enemyBullets.slice(0, 90).map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.radius), b.color]);
      const pk = this.pickups.slice(0, 68).map((k) => [k.kind[0], Math.round(k.x), Math.round(k.y)]);
      const ch = this.world.chests.map((c) => [Math.round(c.x), Math.round(c.y), Math.round(c.hp), Math.round(c.maxHp), c.golden ? 1 : 0]);
      const sh = this.world.shrines.map((s) => [+(s.progress.toFixed(2)), Math.ceil(s.cooldown)]);
      const zn = this.vfx.zones.slice(0, 18).map((z) => [z.kind, Math.round(z.x), Math.round(z.y), Math.round(z.radius), +(z.life.toFixed(2)), +(z.maxLife.toFixed(2))]);
      const fx = this._coopFxQueue.splice(0, 24);
      this.coop.net.broadcast({
        t: 'snap',
        el: +(this.elapsed.toFixed(1)),
        k: this.kills,
        g: this.gold,
        c: this.combo,
        bw: this.bossWarnTimer > 0 ? this.bossWarnText : '',
        ps, es, pb, eb, pk, ch, sh, zn, fx,
      });
    }
  }

  // ===================== CO-OP CLIENT PREDICTION & INTERPOLATION =====================
  onClientReceiveHostMsg(msg) {
    if (!msg) return;
    if (msg.t === 'emote') {
      const sender = msg._from === this.coop?.myPeerId ? this.player : this.teammates.get(msg._from);
      if (sender) {
        this.showSpeechBubble(sender, `${msg.icon || '💬'} ${msg.text || ''}`.trim(), '#fde047', 2.8, true);
        this.audio.playEmotePing?.();
        this.vfx.spawnRing(sender.x, sender.y, { startR: 16, endR: 92, color: '#fde047', lineWidth: 3.5, duration: 0.42 });
      }
      return;
    }
    if (msg.t === 'lvl_choices') {
      const choices = (msg.ids || []).map((id) => UPGRADES.find((u) => u.id === id)).filter(Boolean);
      if (this.player) {
        this.player.level = msg.lv || this.player.level;
        this.player.rerolls = msg.rerolls ?? this.player.rerolls;
      }
      if (choices.length > 0 && this.callbacks.onLevelUp) {
        this._isChoosingUpgrade = true;
        this.audio.playLevelUp();
        this.callbacks.onLevelUp(choices, this.player, `LV.${msg.lv} 联机升级 — 5 秒无敌护盾保护中，快选一张!`);
      }
      return;
    }
    if (msg.t === 'gameover') {
      this.elapsed = msg.elapsed ?? this.elapsed;
      this.kills = msg.kills ?? this.kills;
      this.gold = msg.gold ?? this.gold;
      this.maxCombo = msg.maxCombo ?? this.maxCombo;
      this.bossesDefeated = msg.bossesDefeated ?? this.bossesDefeated;
      if (this.coop) this.coop.inGame = false;
      this.endRun(!!msg.victory);
      return;
    }
    if (msg.t !== 'snap') return;

    this.elapsed = msg.el ?? this.elapsed;
    this.kills = msg.k ?? this.kills;
    this.gold = msg.g ?? this.gold;
    this.combo = msg.c ?? this.combo;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    if (msg.bw) { this.bossWarnText = msg.bw; this.bossWarnTimer = 0.4; }

    // Sync all players (local reconciled smoothly, teammates interpolated)
    const seenPeers = new Set();
    const myId = this.coop?.myPeerId;
    for (const row of msg.ps || []) {
      const [id, name, cid, oid, x, y, aim, flip, hp, maxHp, sh, maxSh, lv, exp, expN, res, seals, downed, revP, cdQ, cdE, cdR, cdD, flags] = row;
      seenPeers.add(id);
      let actor = id === myId ? this.player : this.teammates.get(id);
      if (!actor && id !== myId) {
        actor = this.createPlayerActor(cid, oid, this.save.getMetaBonuses(), { peerId: id, displayName: name });
        actor.x = x; actor.y = y;
        this.teammates.set(id, actor);
      }
      if (!actor) continue;
      actor.displayName = name;
      actor._srvX = x;
      actor._srvY = y;
      if (id !== myId) {
        actor.aimAngle = aim;
        actor.flipX = !!flip;
      }
      if (hp < actor.hp && id === myId) {
        actor.hitFlash = 0.16;
        this.audio.playPlayerHurt();
        this.vfx.triggerFeedback(this.feedback, { heavy: true, shake: 7.5, priority: 'event' });
      }
      actor.hp = hp; actor.maxHp = maxHp; actor.shield = sh; actor.maxShield = maxSh;
      actor.level = lv; actor.exp = exp; actor.expNext = expN;
      if (actor.char.id === 'claude') { actor.claudePages = res; actor.claudeSeals = seals; }
      else actor.resource = res;
      actor.downed = !!downed;
      actor.reviveProgress = revP;
      actor.cooldowns.q = cdQ; actor.cooldowns.e = cdE; actor.cooldowns.r = cdR; actor.dashCd = cdD;
      actor.starnetTimer = (flags & 1) ? 1.0 : 0;
      actor.parryTimer = (flags & 2) ? 0.3 : 0;
      actor.bloodMoonTimer = (flags & 4) ? 1.0 : 0;
      actor.levelUpShield = (flags & 8) ? 1.0 : 0;
      actor.feastTimer = (flags & 16) ? 1.0 : 0;
    }
    for (const id of [...this.teammates.keys()]) {
      if (!seenPeers.has(id)) this.teammates.delete(id);
    }

    // Sync Enemies with smooth interpolation targets
    const prevMap = new Map(this.enemies.map((e) => [e.id, e]));
    const nextEnemies = [];
    for (const row of msg.es || []) {
      const [id, type, x, y, hp, maxHp, radius, rot, isBoss, isElite, fl, color, name, sh = 0, maxSh = 0, stag = 0] = row;
      let e = prevMap.get(id);
      if (!e) {
        e = {
          id, type, name: name || '', x, y, _tx: x, _ty: y, hp, maxHp, radius, rot,
          isBoss: !!isBoss, isElite: !!isElite, color, accent: this.stage.accentColor,
          shield: sh, maxShield: maxSh, staggerTimer: stag,
          animPhase: Math.random() * 6,
        };
      } else {
        e._tx = x; e._ty = y;
        if (hp < e.hp) {
          this.vfx.spawnHitSpark(e.x, e.y, { color: '#fde047', crit: true, heavy: e.hp - hp > maxHp * 0.15 });
        }
      }
      e.hp = hp; e.maxHp = maxHp; e.rot = rot; e.name = name || e.name;
      e.shield = sh; e.maxShield = maxSh; e.staggerTimer = stag;
      e.enraged = !!(fl & 1); e.slowTimer = (fl & 2) ? 0.5 : 0;
      e.bloodMarkTimer = (fl & 4) ? 1 : 0; e.wetTimer = (fl & 8) ? 1 : 0;
      e.auditTimer = (fl & 16) ? 1 : 0; e.virusTimer = (fl & 32) ? 1 : 0;
      e.hitFlash = (fl & 64) ? 0.08 : 0;
      nextEnemies.push(e);
    }
    this.enemies = nextEnemies;

    // Sync bullets, pickups, chests, shrines, zones
    this.playerBullets = (msg.pb || []).map(([x, y, vx, vy, radius, color, shape]) => ({ x, y, vx, vy, radius, color, shape }));
    this.enemyBullets = (msg.eb || []).map(([x, y, radius, color]) => ({ x, y, radius, color }));
    const kindMap = { e: 'exp', g: 'gold', h: 'heal', m: 'magnet' };
    this.pickups = (msg.pk || []).map(([k, x, y]) => ({ kind: kindMap[k] || 'exp', x, y }));
    this.world.chests = (msg.ch || []).map(([x, y, hp, maxHp, g], idx) => ({ id: `c${idx}`, x, y, radius: 22, hp, maxHp, golden: !!g, hitFlash: 0 }));
    if (msg.sh) {
      msg.sh.forEach(([prog, cd], idx) => {
        if (this.world.shrines[idx]) {
          this.world.shrines[idx].progress = prog;
          this.world.shrines[idx].cooldown = cd;
        }
      });
    }
    this.vfx.zones = (msg.zn || []).map(([kind, x, y, radius, life, maxLife]) => ({ kind, x, y, radius, life, maxLife }));

    // Replay Host VFX events locally!
    for (const fx of msg.fx || []) {
      const k = fx[0];
      if (k === 'bm') this.vfx.spawnBeam(fx[1], fx[2], fx[3], fx[4], { color: fx[5], coreColor: '#ffffff', width: fx[6], duration: 0.28 });
      else if (k === 'rg') this.vfx.spawnRing(fx[1], fx[2], { startR: fx[3], endR: fx[4], color: fx[5], runes: !!fx[6], duration: 0.45 });
      else if (k === 'lt') this.vfx.spawnLightning(fx[1], fx[2], fx[3], fx[4], { color: fx[5], duration: 0.22 });
      else if (k === 'bn') this.vfx.spawnBanner(fx[1], fx[2], fx[3], fx[4]);
      else if (k === 'wh') this.vfx.spawnSpectralWhale(fx[1], fx[2], fx[3], fx[4], fx[5], fx[6]);
      else if (k === 'gx') this.vfx.spawnGalaxy(fx[1], fx[2], fx[3], fx[4]);
      else if (k === 'bm2') this.vfx.activateBloodMoon(fx[1], fx[2], fx[3]);
      else if (k === 'ci') {
        const c = resolveCharacterWithOutfit(fx[1], fx[2]);
        this.vfx.triggerCutIn(c, fx[3], this.assets.get(`portrait:${c.id}:${c.outfitId}`) || this.assets.get(`portrait:${c.id}`));
      }
    }
  }

  updateCoopClient(dt) {
    const p = this.player;
    if (!p) return;
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (this.bossWarnTimer > 0) this.bossWarnTimer = Math.max(0, this.bossWarnTimer - dt);

    const move = p.downed ? { x: 0, y: 0, moving: false } : this.input.getMoveVector();
    const autoAtk = this.save.data.settings.autoAttack;
    const nearE = this.findNearestEnemy(p.x, p.y, p.char.stats.range + 180);
    if ((autoAtk || this.input.touchAttackHeld) && nearE) {
      p.aimAngle = Math.atan2(nearE.y - p.y, nearE.x - p.x);
      if (!move.moving) p.flipX = Math.cos(p.aimAngle) < 0;
    } else if (this.input.mouse.active) {
      p.aimAngle = Math.atan2(this.input.mouse.y + this.camera.y - p.y, this.input.mouse.x + this.camera.x - p.x);
    } else if (move.moving) {
      p.aimAngle = Math.atan2(move.y, move.x);
    }

    // Silky local client movement prediction + gentle server reconciliation
    if (!p.downed && move.moving) {
      const spd = p.char.stats.speed * p.speedMult * (p.feastTimer > 0 ? 1.32 : 1);
      p.x += move.x * spd * dt;
      p.y += move.y * spd * dt;
      p.walkPhase += dt * 14;
      if (Math.abs(move.x) > 0.1) p.flipX = move.x < 0;
      this.world.resolveCircleCollision(p, 1.0);
    }
    if (typeof p._srvX === 'number') {
      const err = Math.hypot(p._srvX - p.x, p._srvY - p.y);
      if (err > 130) { p.x = p._srvX; p.y = p._srvY; }
      else if (err > 3) {
        const k = 1 - Math.exp(-10 * dt);
        p.x += (p._srvX - p.x) * k;
        p.y += (p._srvY - p.y) * k;
      }
    }
    this._animateActorLocomotion(p, move.x, move.y, move.moving, dt);

    // Smoothly interpolate remote teammates & enemies at 60fps
    const interp = 1 - Math.exp(-16 * dt);
    for (const tm of this.teammates.values()) {
      const dx = (tm._srvX ?? tm.x) - tm.x;
      const dy = (tm._srvY ?? tm.y) - tm.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 180) { tm.x = tm._srvX; tm.y = tm._srvY; }
      else { tm.x += dx * interp; tm.y += dy * interp; }
      this._animateActorLocomotion(tm, dist > 2 ? dx / dist : 0, dist > 2 ? dy / dist : 0, dist > 2.5, dt);
    }
    for (const e of this.enemies) {
      if (typeof e._tx === 'number') {
        e.x += (e._tx - e.x) * interp;
        e.y += (e._ty - e.y) * interp;
      }
      e.animPhase = (e.animPhase || 0) + dt * 7;
    }

    // Send input packet to Host at 22Hz
    this._netInputTimer -= dt;
    if (this._netInputTimer <= 0 && this.coop?.net?.hostId) {
      this._netInputTimer = 0.045;
      this.coop.net.sendTo(this.coop.net.hostId, {
        t: 'in',
        mx: +(move.x.toFixed(2)),
        my: +(move.y.toFixed(2)),
        aim: +(p.aimAngle.toFixed(2)),
        fire: this.input.isManualAttackHeld(),
        auto: autoAtk,
      });
    }

    // Camera follows Guest's OWN AI Girl!
    const lookX = move.moving ? move.x * 54 : 0;
    const lookY = move.moving ? move.y * 40 : 0;
    const tCamX = Math.max(0, Math.min(this.world.width - this.width, p.x + lookX - this.width / 2));
    const tCamY = Math.max(0, Math.min(this.world.height - this.height, p.y + lookY - this.height / 2));
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camera.x += (tCamX - this.camera.x) * camLerp;
    this.camera.y += (tCamY - this.camera.y) * camLerp;

    // Update weather & VFX
    for (const w of this.world.weather) {
      w.x += w.vx * dt; w.y += w.vy * dt;
      if (w.y < -30) { w.y = 750; w.x = Math.random() * 1280; }
      if (w.y > 750) { w.y = -30; w.x = Math.random() * 1280; }
      if (w.x < -30) w.x = 1310;
      if (w.x > 1310) w.x = -30;
    }
    this.vfx.update(dt);
  }
}
