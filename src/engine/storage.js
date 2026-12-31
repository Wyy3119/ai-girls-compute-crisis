import { ACHIEVEMENTS, FEEDBACK_PRESETS, SHOP_UPGRADES } from '../data/meta.js?v=27';

const SAVE_KEY = 'ai_girls_compute_crisis_save_v170';

const DEFAULT_SAVE = {
  crystals: 80, // Starter gift so player can test Crystal Shop right away
  shopLevels: {},
  achievements: [],
  records: [],
  playedChars: [],
  playedStages: [],
  selectedChar: 'gpt',
  selectedStage: 'void',
  selectedDifficulty: 'normal',
  selectedOutfits: {},
  nickname: '',
  settings: {
    autoAttack: true,
    mirrorHud: false,
    bgmVolume: 66,
    sfxVolume: 78,
    voiceVolume: 90,
    feedbackPreset: 'standard',
    feedback: { ...FEEDBACK_PRESETS.standard },
  },
  _autoDefaultV2: true,
  _audioV24: true,
  stats: {
    totalKills: 0,
    totalRuns: 0,
    totalBosses: 0,
    bestCombo: 0,
    bestTime: 0,
    parrySuccesses: 0,
    maxClaudeSeals: 0,
  },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return deepClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      const merged = {
        ...deepClone(DEFAULT_SAVE),
        ...parsed,
        settings: {
          ...deepClone(DEFAULT_SAVE.settings),
          ...(parsed.settings || {}),
          feedback: {
            ...deepClone(DEFAULT_SAVE.settings.feedback),
            ...(parsed.settings?.feedback || {}),
          },
        },
        stats: {
          ...deepClone(DEFAULT_SAVE.stats),
          ...(parsed.stats || {}),
        },
      };
      // One-time migration: restore auto-attack default ON & standard built-in feedback tuning
      if (!parsed._autoDefaultV2) {
        merged.settings.autoAttack = true;
        merged.settings.feedbackPreset = 'standard';
        merged.settings.feedback = { ...FEEDBACK_PRESETS.standard };
        merged._autoDefaultV2 = true;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(merged)); } catch {}
      }
      // One-time migration: ensure audible new multi-track BGM & neural voice defaults
      if (!parsed._audioV24) {
        if ((merged.settings.bgmVolume ?? 0) <= 45) merged.settings.bgmVolume = 66;
        if (merged.settings.voiceVolume === undefined) merged.settings.voiceVolume = 90;
        merged._audioV24 = true;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(merged)); } catch {}
      }
      return merged;
    } catch {
      return deepClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore quota errors
    }
  }

  getShopLevel(id) {
    return this.data.shopLevels[id] || 0;
  }

  getShopCost(upgrade) {
    const lv = this.getShopLevel(upgrade.id);
    return upgrade.baseCost + lv * upgrade.costStep;
  }

  buyShopUpgrade(id) {
    const item = SHOP_UPGRADES.find((u) => u.id === id);
    if (!item) return false;
    const lv = this.getShopLevel(id);
    if (lv >= item.maxLevel) return false;
    const cost = this.getShopCost(item);
    if (this.data.crystals < cost) return false;
    this.data.crystals -= cost;
    this.data.shopLevels[id] = lv + 1;
    this.save();
    return true;
  }

  getMetaBonuses() {
    const lv = (id) => this.getShopLevel(id);
    return {
      atkMult: lv('meta_atk') * 0.08,
      hpBonus: lv('meta_hp') * 20,
      critRate: lv('meta_crit') * 0.03,
      critDmg: lv('meta_crit') * 0.10,
      cdr: lv('meta_cdr') * 0.05,
      shieldBonus: lv('meta_shield') * 18,
      speedMult: lv('meta_speed') * 0.05,
      crystalMult: 1 + lv('meta_crystal') * 0.18,
      revives: lv('meta_revive'),
    };
  }

  applyFeedbackPreset(presetKey) {
    const preset = FEEDBACK_PRESETS[presetKey];
    if (!preset) return;
    this.data.settings.feedbackPreset = presetKey;
    this.data.settings.feedback = { ...preset };
    this.save();
  }

  recordRun(summary) {
    const bonuses = this.getMetaBonuses();
    const diffCry = summary.crystalMult || 1;
    const rawCrystals = Math.round(
      (summary.kills * 0.12 + summary.bossesDefeated * 38 + summary.level * 2.5 + summary.elapsed * 0.16) *
        bonuses.crystalMult *
        diffCry
    );
    const earnedCrystals = Math.max(10, rawCrystals);
    this.data.crystals += earnedCrystals;
    this.data.stats.totalKills += summary.kills;
    this.data.stats.totalRuns += 1;
    this.data.stats.totalBosses += summary.bossesDefeated;
    this.data.stats.bestCombo = Math.max(this.data.stats.bestCombo, summary.maxCombo);
    this.data.stats.bestTime = Math.max(this.data.stats.bestTime, summary.elapsed);
    this.data.stats.parrySuccesses += summary.parrySuccesses || 0;
    this.data.stats.maxClaudeSeals = Math.max(this.data.stats.maxClaudeSeals, summary.claudeSeals || 0);

    if (!this.data.playedChars.includes(summary.charId)) this.data.playedChars.push(summary.charId);
    if (!this.data.playedStages.includes(summary.stageId)) this.data.playedStages.push(summary.stageId);

    const record = {
      id: Date.now(),
      date: new Date().toLocaleString('zh-CN', { hour12: false }),
      charId: summary.charId,
      stageId: summary.stageId,
      victory: summary.victory,
      elapsed: Math.floor(summary.elapsed),
      level: summary.level,
      kills: summary.kills,
      gold: summary.gold,
      maxCombo: summary.maxCombo,
      bossesDefeated: summary.bossesDefeated,
      crystals: earnedCrystals,
    };
    this.data.records.unshift(record);
    if (this.data.records.length > 30) this.data.records.length = 30;

    const newlyUnlocked = this.evaluateAchievements(summary);
    let bonusCrystals = 0;
    for (const ach of newlyUnlocked) bonusCrystals += ach.reward;
    this.data.crystals += bonusCrystals;

    this.save();
    return { earnedCrystals, bonusCrystals, newlyUnlocked, record };
  }

  evaluateAchievements(summary) {
    const unlocked = new Set(this.data.achievements);
    const checks = {
      first_blood: summary.kills >= 30,
      kills_200: summary.kills >= 200,
      kills_500: summary.kills >= 500,
      combo_50: summary.maxCombo >= 50,
      combo_120: summary.maxCombo >= 120,
      boss_1: summary.bossesDefeated >= 1,
      boss_3: summary.bossesDefeated >= 3,
      lvl_15: summary.level >= 15,
      all_chars: this.data.playedChars.length >= 5,
      all_stages: this.data.playedStages.length >= 5,
      parry_master: this.data.stats.parrySuccesses >= 1,
      claude_seals: this.data.stats.maxClaudeSeals >= 3,
    };
    const newly = [];
    for (const ach of ACHIEVEMENTS) {
      if (!unlocked.has(ach.id) && checks[ach.id]) {
        unlocked.add(ach.id);
        this.data.achievements.push(ach.id);
        newly.push(ach);
      }
    }
    return newly;
  }

  resetAll() {
    this.data = deepClone(DEFAULT_SAVE);
    this.save();
  }
}
