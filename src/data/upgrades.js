export const RARITY_META = {
  common: { label: '普通', color: '#94a3b8', border: 'rgba(148,163,184,0.45)', bg: 'rgba(30,41,59,0.75)' },
  rare: { label: '稀有', color: '#38bdf8', border: 'rgba(56,189,248,0.65)', bg: 'rgba(12,42,74,0.78)' },
  epic: { label: '史诗', color: '#c084fc', border: 'rgba(192,132,252,0.75)', bg: 'rgba(48,22,78,0.82)' },
  legendary: { label: '传说', color: '#fbbf24', border: 'rgba(251,191,36,0.9)', bg: 'rgba(69,42,10,0.85)' },
};

export const UPGRADES = [
  {
    id: 'atk_overclock',
    name: '算力超频',
    rarity: 'common',
    icon: '🔥',
    maxStacks: 6,
    desc: '攻击力 +18%，技能基础伤害同步提升。',
    apply: (p) => { p.atkMult += 0.18; },
  },
  {
    id: 'rapid_inference',
    name: '极速推理',
    rarity: 'common',
    icon: '⚡',
    maxStacks: 5,
    desc: '普通攻击速度 +20%。',
    apply: (p) => { p.attackRateMult += 0.20; },
  },
  {
    id: 'multithread_shot',
    name: '多线程弹幕',
    rarity: 'epic',
    icon: '🔱',
    maxStacks: 3,
    desc: '普攻额外发射 +1 枚弹道（散射角自动优化）。',
    apply: (p) => { p.extraProjectiles += 1; },
  },
  {
    id: 'pierce_protocol',
    name: '穿透协议',
    rarity: 'rare',
    icon: '🗡️',
    maxStacks: 3,
    desc: '普攻弹道穿透次数 +2，穿透后伤害衰减更低。',
    apply: (p) => { p.pierce += 2; },
  },
  {
    id: 'crit_tensor',
    name: '暴击张量核',
    rarity: 'rare',
    icon: '💥',
    maxStacks: 5,
    desc: '暴击率 +10%，暴击伤害 +25%。',
    apply: (p) => { p.critRate += 0.10; p.critDmg += 0.25; },
  },
  {
    id: 'cdr_cache',
    name: 'KV 缓存加速',
    rarity: 'rare',
    icon: '⏱️',
    maxStacks: 4,
    desc: 'Q / E / R 技能冷却缩减 +14%（上限 55%）。',
    apply: (p) => { p.cdr = Math.min(0.55, p.cdr + 0.14); },
  },
  {
    id: 'hp_redundancy',
    name: '算力容灾护甲',
    rarity: 'common',
    icon: '❤️',
    maxStacks: 5,
    desc: '最大生命值 +40，并立即回复 40 点生命。',
    apply: (p) => { p.maxHp += 40; p.hp = Math.min(p.maxHp, p.hp + 40); },
  },
  {
    id: 'aegis_shield',
    name: '量子冗余护盾',
    rarity: 'rare',
    icon: '🛡️',
    maxStacks: 4,
    desc: '最大护盾 +35，脱战 4 秒后自动快速充能。',
    apply: (p) => { p.maxShield += 35; p.shield = Math.min(p.maxShield, p.shield + 35); },
  },
  {
    id: 'move_turbo',
    name: '轻量量化引擎',
    rarity: 'common',
    icon: '💨',
    maxStacks: 4,
    desc: '移动速度 +14%，闪避冷却 -15%。',
    apply: (p) => { p.speedMult += 0.14; p.dashCdMult *= 0.85; },
  },
  {
    id: 'chain_lightning',
    name: '虚空电弧链',
    rarity: 'epic',
    icon: '🌩️',
    maxStacks: 3,
    desc: '攻击命中时 28% 概率释放连锁闪电，在最多 4 名敌人间跳跃。',
    apply: (p) => { p.chainLightning += 1; },
  },
  {
    id: 'orbital_blades',
    name: '环绕星轨飞刃',
    rarity: 'epic',
    icon: '🪐',
    maxStacks: 3,
    desc: '召唤 +2 枚高速旋转星轨光刃贴身护体，切割靠近的敌群。',
    apply: (p) => { p.orbitals += 2; },
  },
  {
    id: 'homing_swarm',
    name: '微蜂群导弹',
    rarity: 'rare',
    icon: '🚀',
    maxStacks: 4,
    desc: '每隔 2.2 秒自动发射追踪算力飞弹打击附近敌群。',
    apply: (p) => { p.homingLevel += 1; },
  },
  {
    id: 'death_nova',
    name: '溢出爆裂缓存',
    rarity: 'rare',
    icon: '💣',
    maxStacks: 3,
    desc: '击败敌人时触发算力爆炸，对周围造成 45% 攻击力范围伤害。',
    apply: (p) => { p.explodeOnKill += 1; },
  },
  {
    id: 'vampiric_crit',
    name: '过载虹吸',
    rarity: 'epic',
    icon: '🩸',
    maxStacks: 3,
    desc: '暴击命中回复 3 点生命（冷却 0.35s），同时暴击率 +5%。',
    apply: (p) => { p.critHeal += 3; p.critRate += 0.05; },
  },
  {
    id: 'magnet_core',
    name: '引力收集核',
    rarity: 'common',
    icon: '🧲',
    maxStacks: 3,
    desc: '拾取范围 +65%，经验获取效率 +20%。',
    apply: (p) => { p.pickupRadius += 70; p.expMult += 0.20; },
  },
  {
    id: 'combo_amp',
    name: '持续思考 · 连击共鸣',
    rarity: 'epic',
    icon: '🧠',
    maxStacks: 3,
    desc: '每 10 连击额外提供 +6% 最终伤害（上限 +60%）。',
    apply: (p) => { p.comboDmgScale += 0.06; },
  },
  {
    id: 'dash_clone',
    name: '残影爆破协议',
    rarity: 'rare',
    icon: '👤',
    maxStacks: 3,
    desc: '每次闪避在起点留下全息残影，0.45 秒后爆炸并减速敌人。',
    apply: (p) => { p.dashBombLevel += 1; },
  },
  {
    id: 'frost_aura',
    name: '液冷寒霜场',
    rarity: 'rare',
    icon: '❄️',
    maxStacks: 3,
    desc: '周身环绕低温冷却领域，持续减速并冻伤近身敌人。',
    apply: (p) => { p.frostAuraLevel += 1; },
  },
  {
    id: 'boss_slayer',
    name: '巨兽猎杀指令',
    rarity: 'epic',
    icon: '🎯',
    maxStacks: 3,
    desc: '对精英怪与 Boss 造成 +32% 额外穿透伤害。',
    apply: (p) => { p.bossDmgMult += 0.32; },
  },
  {
    id: 'tibo_blessing',
    name: 'Tibo 的恩情',
    rarity: 'legendary',
    icon: '👑',
    maxStacks: 1,
    desc: '全技能伤害 +35%、暴击率 +15%、全冷却 -18%，立即回满生命与护盾！',
    apply: (p) => {
      p.skillDmgMult += 0.35;
      p.critRate += 0.15;
      p.cdr = Math.min(0.6, p.cdr + 0.18);
      p.hp = p.maxHp;
      p.shield = p.maxShield;
    },
  },
  {
    id: 'singularity_core',
    name: 'AGI 奇点核心',
    rarity: 'legendary',
    icon: '🌟',
    maxStacks: 1,
    desc: '攻击力 +30%、弹道 +1、连锁闪电 +1，技能范围全面扩大 +25%！',
    apply: (p) => {
      p.atkMult += 0.30;
      p.extraProjectiles += 1;
      p.chainLightning += 1;
      p.aoeMult += 0.25;
    },
  },
  {
    id: 'char_gpt_leg',
    name: '专属 · 满编龙娘军团',
    rarity: 'legendary',
    charId: 'gpt',
    icon: '🐉',
    maxStacks: 1,
    desc: '立即召唤 4 只白龙单元，龙娘军团射速翻倍且光束伤害 +45%。',
    apply: (p, game) => {
      p.skillDmgMult += 0.45;
      p.dragonTurbo = true;
      game.spawnDragonDrones(4);
    },
  },
  {
    id: 'char_deepseek_leg',
    name: '专属 · 干饭无极限',
    rarity: 'legendary',
    charId: 'deepseek',
    icon: '🐋',
    maxStacks: 1,
    desc: '「干饭加速」持续时间翻倍，海啸召唤双巨鲸交错横扫全场！',
    apply: (p) => {
      p.doubleWhale = true;
      p.skillDmgMult += 0.35;
    },
  },
  {
    id: 'char_gemini_leg',
    name: '专属 · 百万上下文星网',
    rarity: 'legendary',
    charId: 'gemini',
    icon: '🌌',
    maxStacks: 1,
    desc: '星网节点增加至 7 枚，银河创世流星数量翻倍并附带连锁电弧！',
    apply: (p) => {
      p.megaStarnet = true;
      p.skillDmgMult += 0.35;
    },
  },
  {
    id: 'char_grok_leg',
    name: '专属 · 永夜血月狂潮',
    rarity: 'legendary',
    charId: 'grok',
    icon: '🩸',
    maxStacks: 1,
    desc: '无尽血闪斩击次数 +3，血月持续时间延长至 9 秒且暴伤 +45%！',
    apply: (p) => {
      p.bloodOverdrive = true;
      p.critDmg += 0.45;
    },
  },
  {
    id: 'char_claude_leg',
    name: '专属 · 黄金全书共鸣',
    rarity: 'legendary',
    charId: 'claude',
    icon: '📜',
    maxStacks: 1,
    desc: '立即获得 +3 层典籍印记，书页充能速度翻倍，绝对领域范围 +35%！',
    apply: (p) => {
      p.claudeSeals = (p.claudeSeals || 0) + 3;
      p.fastPages = true;
      p.aoeMult += 0.35;
    },
  },
];

export function rollUpgradeChoices(player, count = 3) {
  const pool = UPGRADES.filter((u) => {
    if (u.charId && u.charId !== player.char.id) return false;
    const stacks = player.upgradeStacks[u.id] || 0;
    return stacks < u.maxStacks;
  });
  const weighted = [];
  for (const item of pool) {
    const w = item.rarity === 'common' ? 40 : item.rarity === 'rare' ? 28 : item.rarity === 'epic' ? 16 : 9;
    weighted.push({ item, w });
  }
  const picked = [];
  while (picked.length < count && weighted.length > 0) {
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (let i = 0; i < weighted.length; i++) {
      r -= weighted[i].w;
      if (r <= 0) { idx = i; break; }
    }
    picked.push(weighted[idx].item);
    weighted.splice(idx, 1);
  }
  return picked;
}
