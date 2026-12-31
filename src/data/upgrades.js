export const RARITY_META = {
  common: { label: '普通', color: '#cbd5e1', border: 'rgba(148,163,184,0.52)', bg: 'rgba(24,35,54,0.88)' },
  rare: { label: '稀有', color: '#38bdf8', border: 'rgba(56,189,248,0.72)', bg: 'rgba(12,42,74,0.88)' },
  epic: { label: '史诗', color: '#c084fc', border: 'rgba(192,132,252,0.82)', bg: 'rgba(48,22,78,0.9)' },
  legendary: { label: '传说', color: '#fbbf24', border: 'rgba(251,191,36,0.95)', bg: 'rgba(69,42,10,0.92)' },
  evolution: { label: '超武进化', color: '#fef08a', border: '#f59e0b', bg: 'linear-gradient(135deg, rgba(120,53,15,0.94), rgba(88,28,135,0.92), rgba(14,116,144,0.86))' },
};

export const UPGRADES = [
  // ===================== 公共强化池（29 张多样构筑） =====================
  {
    id: 'atk_overclock',
    name: '算力超频',
    tag: '输出',
    rarity: 'common',
    icon: '🔥',
    maxStacks: 6,
    desc: '攻击力 +14%，所有普攻与技能伤害同步提升。',
    apply: (p) => { p.atkMult += 0.14; },
  },
  {
    id: 'rapid_inference',
    name: '极速推理',
    tag: '攻速',
    rarity: 'common',
    icon: '⚡',
    maxStacks: 5,
    desc: '普通攻击速度 +15%。',
    apply: (p) => { p.attackRateMult += 0.15; },
  },
  {
    id: 'multithread_shot',
    name: '多线程弹幕',
    tag: '弹幕',
    rarity: 'epic',
    icon: '🔱',
    maxStacks: 3,
    desc: '普攻额外发射 +1 枚弹道（散射角自动优化）。',
    apply: (p) => { p.extraProjectiles += 1; },
  },
  {
    id: 'pierce_protocol',
    name: '穿透协议',
    tag: '弹幕',
    rarity: 'rare',
    icon: '🗡️',
    maxStacks: 3,
    desc: '普攻弹道穿透次数 +2，穿透衰减降低。',
    apply: (p) => { p.pierce += 2; },
  },
  {
    id: 'ricochet_protocol',
    name: '霓虹弹射协议',
    tag: '弹幕',
    rarity: 'epic',
    icon: '🪀',
    maxStacks: 3,
    desc: '普攻弹道命中后自动向附近敌人弹射 +1 次，清群效率质变！',
    apply: (p) => { p.ricochet += 1; },
  },
  {
    id: 'gravity_shot',
    name: '微型奇点弹',
    tag: '控场',
    rarity: 'epic',
    icon: '🕳️',
    maxStacks: 2,
    desc: '每 5 次普攻额外射出一枚引力奇点球，爆炸时强力聚怪并造成范围重伤！',
    apply: (p) => { p.gravityShotLevel += 1; },
  },
  {
    id: 'crit_tensor',
    name: '暴击张量核',
    tag: '暴击',
    rarity: 'rare',
    icon: '💥',
    maxStacks: 5,
    desc: '暴击率 +8%，暴击伤害 +20%。',
    apply: (p) => { p.critRate += 0.08; p.critDmg += 0.20; },
  },
  {
    id: 'executor_algo',
    name: '终结处决算法',
    tag: '斩杀',
    rarity: 'rare',
    icon: '☠️',
    maxStacks: 3,
    desc: '对生命低于 38% 的敌人（含 Boss）造成 +35% 额外终结伤害。',
    apply: (p) => { p.executeMult += 0.35; },
  },
  {
    id: 'cdr_cache',
    name: 'KV 缓存加速',
    tag: '技能',
    rarity: 'rare',
    icon: '⏱️',
    maxStacks: 4,
    desc: 'Q / E / R 技能冷却缩减 +14%（上限 55%）。',
    apply: (p) => { p.cdr = Math.min(0.55, p.cdr + 0.14); },
  },
  {
    id: 'skill_echo',
    name: '双发技能回响',
    tag: '技能',
    rarity: 'epic',
    icon: '🔁',
    maxStacks: 2,
    desc: '施放 Q 或 E 时有 25% 概率（满层 45%）触发回响，立即返还 60% 冷却！',
    apply: (p) => { p.skillEchoChance += 0.22; },
  },
  {
    id: 'hp_redundancy',
    name: '算力容灾护甲',
    tag: '生存',
    rarity: 'common',
    icon: '❤️',
    maxStacks: 5,
    desc: '最大生命值 +32，并立即回复 32 点生命。',
    apply: (p) => { p.maxHp += 32; p.hp = Math.min(p.maxHp, p.hp + 32); },
  },
  {
    id: 'aegis_shield',
    name: '量子冗余护盾',
    tag: '生存',
    rarity: 'rare',
    icon: '🛡️',
    maxStacks: 4,
    desc: '最大护盾 +35，脱战后自动快速充能。',
    apply: (p) => { p.maxShield += 35; p.shield = Math.min(p.maxShield, p.shield + 35); },
  },
  {
    id: 'berserk_core',
    name: '背水超频核心',
    tag: '爆发',
    rarity: 'epic',
    icon: '💢',
    maxStacks: 2,
    desc: '每损失 10% 生命获得 +7% 攻击与 +3% 暴击；生命跌破 35% 时触发急救护盾（冷却 18s）。',
    apply: (p) => { p.berserkLevel += 1; },
  },
  {
    id: 'move_turbo',
    name: '轻量量化引擎',
    tag: '机动',
    rarity: 'common',
    icon: '💨',
    maxStacks: 4,
    desc: '移动速度 +13%，闪避冷却 -15%。',
    apply: (p) => { p.speedMult += 0.13; p.dashCdMult *= 0.85; },
  },
  {
    id: 'chain_lightning',
    name: '虚空电弧链',
    tag: '雷电',
    rarity: 'epic',
    icon: '🌩️',
    maxStacks: 3,
    desc: '攻击命中时 28% 概率释放连锁闪电，在多名敌人间跳跃。',
    apply: (p) => { p.chainLightning += 1; },
  },
  {
    id: 'data_virus',
    name: '数据腐蚀病毒',
    tag: '持续',
    rarity: 'rare',
    icon: '🧪',
    maxStacks: 3,
    desc: '攻击使敌人感染数据病毒，每秒持续掉血；感染者阵亡时自动传染给周围敌人！',
    apply: (p) => { p.virusLevel += 1; },
  },
  {
    id: 'orbital_blades',
    name: '环绕星轨飞刃',
    tag: '召唤',
    rarity: 'epic',
    icon: '🪐',
    maxStacks: 3,
    desc: '召唤 +2 枚高速旋转星轨光刃贴身护体，切割靠近的敌群。',
    apply: (p) => { p.orbitals += 2; },
  },
  {
    id: 'homing_swarm',
    name: '微蜂群导弹',
    tag: '召唤',
    rarity: 'rare',
    icon: '🚀',
    maxStacks: 4,
    desc: '每隔 2.2 秒自动发射追踪算力飞弹打击附近敌群。',
    apply: (p) => { p.homingLevel += 1; },
  },
  {
    id: 'death_nova',
    name: '溢出爆裂缓存',
    tag: '爆炸',
    rarity: 'rare',
    icon: '💣',
    maxStacks: 3,
    desc: '击败敌人时触发算力爆炸，对周围造成 45% 攻击力范围伤害。',
    apply: (p) => { p.explodeOnKill += 1; },
  },
  {
    id: 'vampiric_crit',
    name: '过载虹吸',
    tag: '吸血',
    rarity: 'epic',
    icon: '🩸',
    maxStacks: 3,
    desc: '暴击命中回复 3 点生命（冷却 0.35s），同时暴击率 +5%。',
    apply: (p) => { p.critHeal += 3; p.critRate += 0.05; },
  },
  {
    id: 'magnet_core',
    name: '引力收集核',
    tag: '资源',
    rarity: 'common',
    icon: '🧲',
    maxStacks: 3,
    desc: '拾取范围 +65%，经验获取效率 +16%。',
    apply: (p) => { p.pickupRadius += 70; p.expMult += 0.16; },
  },
  {
    id: 'magnet_pulse',
    name: '周期磁暴回收',
    tag: '资源',
    rarity: 'rare',
    icon: '📡',
    maxStacks: 2,
    desc: '每 9 秒自动释放全向磁力脉冲，吸回大范围内全部经验与金币并小幅加速！',
    apply: (p) => { p.magnetPulseLevel += 1; },
  },
  {
    id: 'reroll_luck',
    name: '幸运采样权重',
    tag: '幸运',
    rarity: 'rare',
    icon: '🎲',
    maxStacks: 3,
    desc: '获得 +2 次强化刷新次数，并显著提高史诗/传说卡与角色专属卡出现率！',
    apply: (p) => { p.rerolls += 2; p.luck += 0.35; },
  },
  {
    id: 'combo_amp',
    name: '持续思考 · 连击共鸣',
    tag: '连击',
    rarity: 'epic',
    icon: '🧠',
    maxStacks: 3,
    desc: '每 15 连击额外提供 +6% 最终伤害（上限 +45%）。',
    apply: (p) => { p.comboDmgScale += 0.06; },
  },
  {
    id: 'dash_clone',
    name: '残影爆破协议',
    tag: '机动',
    rarity: 'rare',
    icon: '👤',
    maxStacks: 3,
    desc: '每次闪避在起点留下全息残影，0.42 秒后爆炸并减速敌人。',
    apply: (p) => { p.dashBombLevel += 1; },
  },
  {
    id: 'frost_aura',
    name: '液冷寒霜场',
    tag: '控场',
    rarity: 'rare',
    icon: '❄️',
    maxStacks: 3,
    desc: '周身环绕低温冷却领域，持续减速并冻伤近身敌人。',
    apply: (p) => { p.frostAuraLevel += 1; },
  },
  {
    id: 'boss_slayer',
    name: '巨兽猎杀指令',
    tag: '攻坚',
    rarity: 'epic',
    icon: '🎯',
    maxStacks: 3,
    desc: '对精英怪与 Boss 造成 +28% 额外穿透伤害。',
    apply: (p) => { p.bossDmgMult += 0.28; },
  },
  {
    id: 'tibo_blessing',
    name: 'Tibo 的恩情',
    tag: '传说',
    rarity: 'legendary',
    icon: '👑',
    maxStacks: 1,
    desc: '全技能伤害 +32%、暴击率 +14%、全冷却 -16%，立即回满生命与护盾并送 +2 刷新！',
    apply: (p) => {
      p.skillDmgMult += 0.32;
      p.critRate += 0.14;
      p.cdr = Math.min(0.6, p.cdr + 0.16);
      p.hp = p.maxHp;
      p.shield = Math.max(p.shield, p.maxShield);
      p.rerolls += 2;
    },
  },
  {
    id: 'singularity_core',
    name: 'AGI 奇点核心',
    tag: '传说',
    rarity: 'legendary',
    icon: '🌟',
    maxStacks: 1,
    desc: '攻击力 +28%、弹道 +1、连锁闪电 +1、弹射 +1，技能范围全面扩大 +24%！',
    apply: (p) => {
      p.atkMult += 0.28;
      p.extraProjectiles += 1;
      p.chainLightning += 1;
      p.ricochet += 1;
      p.aoeMult += 0.24;
    },
  },

  // ===================== 01 GPT 白龙娘专属强化（5 张） =====================
  {
    id: 'gpt_triple_beam',
    name: '专属 · 多头注意力光束',
    tag: 'GPT专属',
    rarity: 'rare',
    charId: 'gpt',
    icon: '🌠',
    maxStacks: 2,
    desc: 'Q 星夜光束额外分裂出 2 道斜角星光辅束，全面覆盖扇形战场！',
    apply: (p) => { p.gptMultiBeam = (p.gptMultiBeam || 0) + 1; },
  },
  {
    id: 'gpt_core_pull',
    name: '专属 · 奇点引力坍缩',
    tag: 'GPT专属',
    rarity: 'rare',
    charId: 'gpt',
    icon: '🌀',
    maxStacks: 2,
    desc: 'E 留下的「算力奇点核心」会持续吸附周围敌群并每秒释放星光脉冲！',
    apply: (p) => { p.gptCorePull = (p.gptCorePull || 0) + 1; },
  },
  {
    id: 'gpt_drone_beam',
    name: '专属 · 龙娘射线协同',
    tag: 'GPT专属',
    rarity: 'epic',
    charId: 'gpt',
    icon: '💫',
    maxStacks: 2,
    desc: '龙娘军团的攻击升级为瞬间穿透星光射线，伤害 +40%，且放 E 额外多召 1 只！',
    apply: (p, game) => { p.gptDroneBeam = (p.gptDroneBeam || 0) + 1; game.spawnDragonDrones(1); },
  },
  {
    id: 'gpt_reset_echo',
    name: '专属 · 算力折返协议',
    tag: 'GPT专属',
    rarity: 'epic',
    charId: 'gpt',
    icon: '🔋',
    maxStacks: 2,
    desc: '每次触发 E→Q 算力折射时回复 +22 护盾，并立刻缩减 R 额度重置冷却 3 秒！',
    apply: (p) => { p.gptRefractBonus = (p.gptRefractBonus || 0) + 1; },
  },
  {
    id: 'char_gpt_leg',
    name: '专属 · 满编龙娘军团',
    tag: 'GPT传说',
    rarity: 'legendary',
    charId: 'gpt',
    icon: '🐉',
    maxStacks: 1,
    desc: '立即召唤 4 只白龙单元，龙娘军团射速翻倍且 Q 光束与折射伤害 +45%！',
    apply: (p, game) => {
      p.skillDmgMult += 0.45;
      p.dragonTurbo = true;
      game.spawnDragonDrones(4);
    },
  },

  // ===================== 02 DeepSeek 大肥鱼专属强化（5 张） =====================
  {
    id: 'ds_feast_heal',
    name: '专属 · 干饭续杯胃口',
    tag: 'DS专属',
    rarity: 'rare',
    charId: 'deepseek',
    icon: '🍚',
    maxStacks: 2,
    desc: '「干饭加速」期间每秒自动回复 3 点生命，且拾取范围 +55%！',
    apply: (p) => { p.dsFeastRegen = (p.dsFeastRegen || 0) + 3; p.pickupRadius += 55; },
  },
  {
    id: 'ds_big_vortex',
    name: '专属 · 深渊巨涡',
    tag: 'DS专属',
    rarity: 'rare',
    charId: 'deepseek',
    icon: '🌊',
    maxStacks: 2,
    desc: 'E 深海漩涡半径 +26%、持续时间 +1.6 秒，牵引吸力大幅提升！',
    apply: (p) => { p.dsBigVortex = (p.dsBigVortex || 0) + 1; },
  },
  {
    id: 'ds_wave_echo',
    name: '专属 · 樱潮破浪刃',
    tag: 'DS专属',
    rarity: 'epic',
    charId: 'deepseek',
    icon: '🌸',
    maxStacks: 2,
    desc: 'Q 浪涌冲撞结束时向四周散射 6 道追踪樱潮水刃，且对「潮湿」敌人必定暴击！',
    apply: (p) => { p.dsWaveEcho = (p.dsWaveEcho || 0) + 1; },
  },
  {
    id: 'ds_low_cost',
    name: '专属 · 深度思考降本增效',
    tag: 'DS专属',
    rarity: 'epic',
    charId: 'deepseek',
    icon: '⚙️',
    maxStacks: 2,
    desc: '干饭加速期间普攻额外 +2 枚樱潮扇刃，且技能冷却运转加快 +25%！',
    apply: (p) => { p.dsLowCost = (p.dsLowCost || 0) + 1; },
  },
  {
    id: 'char_deepseek_leg',
    name: '专属 · 干饭无极限',
    tag: 'DS传说',
    rarity: 'legendary',
    charId: 'deepseek',
    icon: '🐋',
    maxStacks: 1,
    desc: '「干饭加速」持续时间翻倍，R 海啸召唤双巨鲸交错横扫全场！',
    apply: (p) => {
      p.doubleWhale = true;
      p.skillDmgMult += 0.35;
    },
  },

  // ===================== 03 Gemini 安卓猫专属强化（5 张） =====================
  {
    id: 'gem_res_2',
    name: '专属 · 多模态高频共振',
    tag: 'Gemini专属',
    rarity: 'rare',
    charId: 'gemini',
    icon: '💠',
    maxStacks: 2,
    desc: '被动「多模态共振」改为每 2 次普攻触发一次，且电弧跳跃次数 +2！',
    apply: (p) => { p.gemFastRes = (p.gemFastRes || 0) + 1; },
  },
  {
    id: 'gem_triple_anchor',
    name: '专属 · 三重猫猫锚点',
    tag: 'Gemini专属',
    rarity: 'rare',
    charId: 'gemini',
    icon: '🐱',
    maxStacks: 2,
    desc: 'Q 全息猫猫锚点上限增至 3 个，锚点结束时自动引爆高压紫雷冲击！',
    apply: (p) => { p.gemAnchorCap = (p.gemAnchorCap || 0) + 1; },
  },
  {
    id: 'gem_net_reflect',
    name: '专属 · 星网弹幕反击',
    tag: 'Gemini专属',
    rarity: 'epic',
    charId: 'gemini',
    icon: '🪞',
    maxStacks: 2,
    desc: 'E 星穹矩阵网每拦截摧毁 1 颗敌方子弹，立刻反射 1 道追踪高压棱镜光箭！',
    apply: (p) => { p.gemNetReflect = (p.gemNetReflect || 0) + 1; },
  },
  {
    id: 'gem_blink_haste',
    name: '专属 · 量子猫步超频',
    tag: 'Gemini专属',
    rarity: 'epic',
    charId: 'gemini',
    icon: '✨',
    maxStacks: 2,
    desc: '施放 Q 量子穿梭后 3.5 秒内移速 +24%、攻速 +35%，并额外回复 +16 护盾！',
    apply: (p) => { p.gemBlinkHaste = (p.gemBlinkHaste || 0) + 1; },
  },
  {
    id: 'char_gemini_leg',
    name: '专属 · 百万上下文星网',
    tag: 'Gemini传说',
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

  // ===================== 04 Grok 赛博魔丸专属强化（5 张） =====================
  {
    id: 'grok_wide_axe',
    name: '专属 · 黑金重斧裂地斩',
    tag: 'Grok专属',
    rarity: 'rare',
    charId: 'grok',
    icon: '🪓',
    maxStacks: 2,
    desc: '普攻黑金 X 斧斩体积 +32%，并有 35% 概率直接给目标挂上猩红「X 血印」！',
    apply: (p) => { p.grokWideAxe = (p.grokWideAxe || 0) + 1; },
  },
  {
    id: 'grok_mark_spread',
    name: '专属 · X 血印瘟疫',
    tag: 'Grok专属',
    rarity: 'rare',
    charId: 'grok',
    icon: '🦇',
    maxStacks: 2,
    desc: '挂有 X 血印的敌人死亡时引发猩红血爆，并将血印传染给周围 2 名敌人！',
    apply: (p) => { p.grokMarkSpread = (p.grokMarkSpread || 0) + 1; },
  },
  {
    id: 'grok_pro_parry',
    name: '专属 · 无双魔女弹反',
    tag: 'Grok专属',
    rarity: 'epic',
    charId: 'grok',
    icon: '⚔️',
    maxStacks: 2,
    desc: 'E 完美弹反窗口延长至 0.68 秒，弹反成功立刻回复 18% 生命并缩减 R 冷却 4 秒！',
    apply: (p) => { p.grokProParry = (p.grokProParry || 0) + 1; },
  },
  {
    id: 'grok_fury_amp',
    name: '专属 · 满怒狂潮',
    tag: 'Grok专属',
    rarity: 'epic',
    charId: 'grok',
    icon: '🔥',
    maxStacks: 2,
    desc: '血怒 ≥ 60% 时攻速 +32%、暴击伤害 +38%，普攻额外释放一道远程猩红斩波！',
    apply: (p) => { p.grokFuryAmp = (p.grokFuryAmp || 0) + 1; },
  },
  {
    id: 'char_grok_leg',
    name: '专属 · 永夜血月狂潮',
    tag: 'Grok传说',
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

  // ===================== 05 Claude 克劳德大小姐专属强化（5 张） =====================
  {
    id: 'claude_audit_dot',
    name: '专属 · 红蓝批注灼烧',
    tag: 'Claude专属',
    rarity: 'rare',
    charId: 'claude',
    icon: '🖋️',
    maxStacks: 2,
    desc: '带有「违规待审」的敌人每秒受到黄金圣火灼烧伤害，且减速效果翻倍！',
    apply: (p) => { p.claudeAuditDot = (p.claudeAuditDot || 0) + 1; },
  },
  {
    id: 'claude_page_split',
    name: '专属 · 金页折叠分裂',
    tag: 'Claude专属',
    rarity: 'rare',
    charId: 'claude',
    icon: '📑',
    maxStacks: 2,
    desc: '普攻追踪金页首次命中时分裂出 1 张迷你追踪页二次打击附近敌人！',
    apply: (p) => { p.claudePageSplit = (p.claudePageSplit || 0) + 1; },
  },
  {
    id: 'claude_mobile_sanc',
    name: '专属 · 移动秋日茶会',
    tag: 'Claude专属',
    rarity: 'epic',
    charId: 'claude',
    icon: '🍵',
    maxStacks: 1,
    desc: 'E 秋日茶会结界改为缓慢跟随 Claude 移动，且在圈内持续回复护盾！',
    apply: (p) => { p.claudeMobileSanc = true; },
  },
  {
    id: 'claude_seal_auto',
    name: '专属 · 圣典护卫羽箭',
    tag: 'Claude专属',
    rarity: 'epic',
    charId: 'claude',
    icon: '🏹',
    maxStacks: 2,
    desc: '每 2.4 秒按当前印记层数自动发射追踪黄金羽箭齐射强敌！',
    apply: (p) => { p.claudeSealAuto = (p.claudeSealAuto || 0) + 1; },
  },
  {
    id: 'char_claude_leg',
    name: '专属 · 黄金全书共鸣',
    tag: 'Claude传说',
    rarity: 'legendary',
    charId: 'claude',
    icon: '📜',
    maxStacks: 1,
    desc: '典籍印记上限提高至 12 层并立即获得 +2 层，书页充能加快，绝对领域范围 +30%！',
    apply: (p) => {
      p.fastPages = true;
      p.claudeMaxSeals = 12;
      p.claudeSeals = Math.min(12, (p.claudeSeals || 0) + 2);
      p.aoeMult += 0.30;
    },
  },

  // ===================== 超频超武进化池（8 张金色终极合成） =====================
  {
    id: 'evo_gpt_prism',
    name: '超武 · 棱镜终焉死光',
    tag: 'GPT超武',
    rarity: 'evolution',
    isEvolution: true,
    charId: 'gpt',
    icon: '⚡',
    maxStacks: 1,
    recipeHint: '需持有任意 GPT 专属卡 ≥2 层（或 LV.5+ 含 1 张专属）',
    requires: (p) => countCharStacks(p, 'gpt') >= 2 || (p.level >= 5 && countCharStacks(p, 'gpt') >= 1),
    desc: '【超武进化】Q 贯穿光束升级为 3 道超宽星穹棱镜死光；龙娘军团每 2.4s 同步齐射全自动追踪激光且伤害 +35%！',
    apply: (p, game) => {
      p.evoGptPrism = true;
      p.gptMultiBeam = Math.max(p.gptMultiBeam || 0, 1);
      p.gptDroneBeam = Math.max(p.gptDroneBeam || 0, 1);
      p.atkMult += 0.22;
      game.spawnDragonDrones?.(3);
    },
  },
  {
    id: 'evo_ds_abysswhale',
    name: '超武 · 深海黑洞鲸潮',
    tag: 'DeepSeek超武',
    rarity: 'evolution',
    isEvolution: true,
    charId: 'deepseek',
    icon: '🐋',
    maxStacks: 1,
    recipeHint: '需持有任意 DeepSeek 专属卡 ≥2 层（或 LV.5+ 含 1 张专属）',
    requires: (p) => countCharStacks(p, 'deepseek') >= 2 || (p.level >= 5 && countCharStacks(p, 'deepseek') >= 1),
    desc: '【超武进化】E 漩涡吸附并粉碎敌方弹幕转化为护盾；每 4.2s 自动唤出灵体樱鲸横扫战区造成范围暴击！',
    apply: (p) => {
      p.evoDsWhale = true;
      p.evoWhaleTimer = 1.2;
      p.dsBigVortex = Math.max(p.dsBigVortex || 0, 1);
      p.aoeMult += 0.28;
      p.atkMult += 0.18;
    },
  },
  {
    id: 'evo_gem_horizon',
    name: '超武 · 量子视界矩阵',
    tag: 'Gemini超武',
    rarity: 'evolution',
    isEvolution: true,
    charId: 'gemini',
    icon: '🌌',
    maxStacks: 1,
    recipeHint: '需持有任意 Gemini 专属卡 ≥2 层（或 LV.5+ 含 1 张专属）',
    requires: (p) => countCharStacks(p, 'gemini') >= 2 || (p.level >= 5 && countCharStacks(p, 'gemini') >= 1),
    desc: '【超武进化】每 2 次普攻释放全屏霓虹量子连锁闪电；E 星网范围与反击伤害暴涨，移速 +18%！',
    apply: (p) => {
      p.evoGemHorizon = true;
      p.gemFastRes = Math.max(p.gemFastRes || 0, 1);
      p.gemNetReflect = Math.max(p.gemNetReflect || 0, 1);
      p.speedMult += 0.18;
      p.atkMult += 0.20;
    },
  },
  {
    id: 'evo_grok_calamity',
    name: '超武 · 猩红灾厄审判',
    tag: 'Grok超武',
    rarity: 'evolution',
    isEvolution: true,
    charId: 'grok',
    icon: '🩸',
    maxStacks: 1,
    recipeHint: '需持有任意 Grok 专属卡 ≥2 层（或 LV.5+ 含 1 张专属）',
    requires: (p) => countCharStacks(p, 'grok') >= 2 || (p.level >= 5 && countCharStacks(p, 'grok') >= 1),
    desc: '【超武进化】暴击必定降下猩红天雷并触发额外吸血，暴击率 +14%、暴击伤害 +45%，每 3.2s 爆发交叉血月斩！',
    apply: (p) => {
      p.evoGrokCalamity = true;
      p.evoGrokTimer = 1.5;
      p.critRate = Math.min(0.95, p.critRate + 0.14);
      p.critDmg += 0.45;
      p.atkMult += 0.18;
    },
  },
  {
    id: 'evo_claude_codex',
    name: '超武 · 宪法圣典终章',
    tag: 'Claude超武',
    rarity: 'evolution',
    isEvolution: true,
    charId: 'claude',
    icon: '⚖️',
    maxStacks: 1,
    recipeHint: '需持有任意 Claude 专属卡 ≥2 层（或 LV.5+ 含 1 张专属）',
    requires: (p) => countCharStacks(p, 'claude') >= 2 || (p.level >= 5 && countCharStacks(p, 'claude') >= 1),
    desc: '【超武进化】典籍印记上限 +4 并立即获得 +2 层，每凝结 1 层印记触发全屏圣光脉冲清弹幕，圣典羽箭双倍齐射！',
    apply: (p) => {
      p.evoClaudeCodex = true;
      p.claudeMaxSeals = (p.claudeMaxSeals || 8) + 4;
      p.claudeSeals = Math.min(p.claudeMaxSeals, (p.claudeSeals || 0) + 2);
      p.claudeSealAuto = Math.max(p.claudeSealAuto || 0, 2);
      p.atkMult += 0.20;
    },
  },
  {
    id: 'evo_uni_starfall',
    name: '超武 · 零点星陨协议',
    tag: '通用超武',
    rarity: 'evolution',
    isEvolution: true,
    icon: '☄️',
    maxStacks: 1,
    recipeHint: '需持有「引力奇点」或「算力环刃」',
    requires: (p) => (p.upgradeStacks.gravity_shot || 0) >= 1 || (p.upgradeStacks.orbital_blades || 0) >= 1,
    desc: '【超武进化】每 3.4 秒自动锁定最强敌人降下重力塌缩 + 天基星陨激光轰炸，对 Boss 与精英伤害 +25%！',
    apply: (p) => {
      p.evoStarfall = true;
      p.evoStarfallTimer = 1.0;
      p.bossDmgMult += 0.25;
      p.atkMult += 0.14;
    },
  },
  {
    id: 'evo_uni_zero_storm',
    name: '超武 · 绝对零度风暴',
    tag: '通用超武',
    rarity: 'evolution',
    isEvolution: true,
    icon: '❄️',
    maxStacks: 1,
    recipeHint: '需持有「绝对零度」或「过载爆裂」',
    requires: (p) => (p.upgradeStacks.frost_aura || 0) >= 1 || (p.upgradeStacks.death_nova || 0) >= 1,
    desc: '【超武进化】周围永久展开超大极寒风暴结界，持续冻结重创敌人并周期性爆裂冰晶新星，生命上限 +40！',
    apply: (p) => {
      p.evoZeroStorm = true;
      p.frostAuraLevel = Math.max(p.frostAuraLevel || 0, 2) + 1;
      p.maxHp += 40;
      p.hp = Math.min(p.maxHp, p.hp + 40);
      p.shield = Math.max(p.shield, p.maxShield + 35);
    },
  },
  {
    id: 'evo_uni_thunderlord',
    name: '超武 · 雷神超导超链',
    tag: '通用超武',
    rarity: 'evolution',
    isEvolution: true,
    icon: '🌩️',
    maxStacks: 1,
    recipeHint: '需持有「连锁闪电」或「极速推理」≥2层',
    requires: (p) => (p.upgradeStacks.chain_lightning || 0) >= 1 || (p.upgradeStacks.rapid_inference || 0) >= 2,
    desc: '【超武进化】攻速 +28%、移速 +14%，普攻超高概率触发 6 跳高压紫电链并附带暴击增幅！',
    apply: (p) => {
      p.evoThunderlord = true;
      p.chainLightning = (p.chainLightning || 0) + 3;
      p.attackRateMult += 0.28;
      p.speedMult += 0.14;
      p.critRate = Math.min(0.95, p.critRate + 0.08);
    },
  },
];

function countCharStacks(player, charId) {
  let total = 0;
  for (const u of UPGRADES) {
    if (u.charId === charId && !u.isEvolution) {
      total += player.upgradeStacks[u.id] || 0;
    }
  }
  return total;
}

export function rollUpgradeChoices(player, count = 3, opts = {}) {
  const guaranteeHighTier = !!opts.guaranteeHighTier;
  const pool = UPGRADES.filter((u) => {
    if (u.charId && u.charId !== player.char.id) return false;
    const stacks = player.upgradeStacks[u.id] || 0;
    if (stacks >= u.maxStacks) return false;
    if (u.requires && !u.requires(player)) return false;
    return true;
  });
  const luck = player.luck || 0;

  const evoPool = pool.filter((u) => u.isEvolution);
  const highPool = pool.filter((u) => u.isEvolution || u.rarity === 'legendary' || u.rarity === 'epic');
  const charPool = pool.filter((u) => u.charId === player.char.id && !u.isEvolution);
  const picked = [];
  const usedIds = new Set();

  const pickFrom = (candidates) => {
    const weighted = candidates
      .filter((u) => !usedIds.has(u.id))
      .map((item) => {
        let w = item.rarity === 'evolution' ? 54 : item.rarity === 'common' ? 36 : item.rarity === 'rare' ? 28 + luck * 8 : item.rarity === 'epic' ? 18 + luck * 10 : 9 + luck * 8;
        if (item.charId) w *= 1.35;
        if (guaranteeHighTier && item.rarity === 'common') w *= 0.15;
        return { item, w };
      });
    if (weighted.length === 0) return null;
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    for (const entry of weighted) {
      r -= entry.w;
      if (r <= 0) return entry.item;
    }
    return weighted[weighted.length - 1].item;
  };

  // High priority for unlocked Mythic Evolution cards so players get the exhilarating build payoff!
  if (evoPool.length > 0 && (guaranteeHighTier || Math.random() < 0.72)) {
    const evo = pickFrom(evoPool);
    if (evo) {
      picked.push(evo);
      usedIds.add(evo.id);
    }
  } else if (guaranteeHighTier && highPool.length > 0) {
    const hi = pickFrom(highPool);
    if (hi) {
      picked.push(hi);
      usedIds.add(hi.id);
    }
  }

  if (picked.length < count && charPool.length > 0 && Math.random() < 0.60 + luck * 0.12) {
    const first = pickFrom(charPool);
    if (first) {
      picked.push(first);
      usedIds.add(first.id);
    }
  }

  while (picked.length < count) {
    const src = guaranteeHighTier && picked.length === 1 && highPool.length > 0 ? highPool : pool;
    const next = pickFrom(src) || pickFrom(pool);
    if (!next) break;
    picked.push(next);
    usedIds.add(next.id);
  }
  return picked;
}

// ===================== 禁忌黑市遗物 & 风险契约池（Brotato / Hades 风格） =====================
export const BLACK_MARKET_POOL = [
  {
    id: 'bm_glass_cannon',
    name: '禁忌契约 · 玻璃大炮',
    icon: '😈',
    cursed: true,
    costGold: 0,
    hpCostPct: 0.35,
    costLabel: '🩸 献祭 35% 生命上限',
    tag: '禁忌契约',
    desc: '【高风险巨回报】最大生命 -35%，但所有伤害永久 +65%、暴击率 +20%！',
    apply: (p) => {
      p.maxHp = Math.max(60, Math.round(p.maxHp * 0.65));
      p.hp = Math.min(p.hp, p.maxHp);
      p.atkMult += 0.65;
      p.critRate = Math.min(0.95, p.critRate + 0.20);
    },
  },
  {
    id: 'bm_blood_box',
    name: '血之献祭 · 恶魔盲盒',
    icon: '🩸',
    cursed: true,
    costGold: 0,
    hpCostPct: 0.32,
    costLabel: '🩸 扣除 32% 当前生命',
    tag: '禁忌契约',
    desc: '以鲜血换取命运：立刻获得 1 次高阶/超武 3 选 1 强化，且本局攻击 +22%！',
    openUpgrade: true,
    apply: (p) => {
      p.hp = Math.max(15, Math.round(p.hp * 0.68));
      p.atkMult += 0.22;
    },
  },
  {
    id: 'bm_prism_split',
    name: '弹幕裂变棱镜',
    icon: '🔱',
    costGold: 55,
    costLabel: '🪙 55 金币',
    tag: '流派质变',
    desc: '所有普攻弹道额外 +2 发、穿透 +2，瞬间化身满屏弹幕炮台！',
    apply: (p) => {
      p.extraProjectiles += 2;
      p.pierce += 2;
    },
  },
  {
    id: 'bm_zero_cd',
    name: '零冷却超频核心',
    icon: '⚡',
    costGold: 50,
    costLabel: '🪙 50 金币',
    tag: '技能狂潮',
    desc: 'Q / E 技能冷却缩减 +32%，闪避冷却 -25%，连招无缝倾泻！',
    apply: (p) => {
      p.cdr = Math.min(0.68, p.cdr + 0.32);
      p.dashCdMult = Math.max(0.45, p.dashCdMult * 0.75);
    },
  },
  {
    id: 'bm_shield_breaker',
    name: '弑神破盾器',
    icon: '💥',
    costGold: 45,
    costLabel: '🪙 45 金币',
    tag: 'Boss克星',
    desc: '对 Boss 算力护盾伤害 ×2.2，对 Boss 与精英最终伤害 +35%！',
    apply: (p) => {
      p.bossShieldMult = (p.bossShieldMult || 1) * 2.2;
      p.bossDmgMult += 0.35;
    },
  },
  {
    id: 'bm_undying_totem',
    name: '量子不死图腾',
    icon: '🛡️',
    costGold: 65,
    costLabel: '🪙 65 金币',
    tag: '绝境保命',
    desc: '立刻获得 +1 次免死复活机会（触发时满血重启并清空全场弹幕）并 +50 护盾！',
    apply: (p) => {
      p.revivesLeft = (p.revivesLeft || 0) + 1;
      p.shield = Math.min(p.maxShield + 120, p.shield + 50);
    },
  },
  {
    id: 'bm_ult_battery',
    name: '终极充能电池',
    icon: '🌌',
    costGold: 50,
    costLabel: '🪙 50 金币',
    tag: '大招爆发',
    desc: '立即刷新大招 R 冷却，大招冷却 -35%，且每次开大后 5 秒伤害 +35%！',
    apply: (p) => {
      p.cooldowns.r = 0;
      p.ultCdrBonus = Math.min(0.45, (p.ultCdrBonus || 0) + 0.35);
      p.ultAmpRelic = true;
    },
  },
  {
    id: 'bm_greed_engine',
    name: '贪婪磁暴引擎',
    icon: '🧲',
    costGold: 35,
    costLabel: '🪙 35 金币',
    tag: '滚雪球',
    desc: '金币与经验获取 +60%，拾取范围翻倍，滚雪球发育起飞！',
    apply: (p) => {
      p.greedMult = (p.greedMult || 1) + 0.60;
      p.pickupRange = Math.min(540, p.pickupRange * 2.0);
    },
  },
  {
    id: 'bm_berserk_vamp',
    name: '狂战嗜血芯片',
    icon: '🔥',
    costGold: 45,
    costLabel: '🪙 45 金币',
    tag: '续航狂战',
    desc: '每次击杀回复 3 生命，且攻速 +25%、暴击伤害 +40%！',
    apply: (p) => {
      p.killHeal = (p.killHeal || 0) + 3;
      p.attackRateMult += 0.25;
      p.critDmg += 0.40;
    },
  },
  {
    id: 'bm_evo_catalyst',
    name: '超武催化剂',
    icon: '🌟',
    costGold: 60,
    costLabel: '🪙 60 金币',
    tag: '必出高阶',
    desc: '立刻触发 1 次保底高阶/超武强化 3 选 1，同时附赠 +2 次刷新次数！',
    openUpgrade: true,
    apply: (p) => {
      p.rerolls = (p.rerolls || 0) + 2;
    },
  },
];

export function rollBlackMarketStock(excludeIds = new Set(), count = 4) {
  const cursed = BLACK_MARKET_POOL.filter((x) => x.cursed && !excludeIds.has(x.id));
  const relics = BLACK_MARKET_POOL.filter((x) => !x.cursed && !excludeIds.has(x.id));
  const pick = [];
  // Always guarantee 1 thrilling 0-Gold Cursed Blood Pact so even broke players face an exciting gamble!
  if (cursed.length > 0) {
    pick.push(cursed[Math.floor(Math.random() * cursed.length)]);
  }
  const shuffled = [...relics].sort(() => Math.random() - 0.5);
  for (const r of shuffled) {
    if (pick.length >= count) break;
    pick.push(r);
  }
  return pick.map((item) => ({ ...item, sold: false }));
}
