function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export class HudController {
  constructor() {
    this.el = {
      root: document.getElementById('hud'),
      avatar: document.getElementById('hud-avatar'),
      level: document.getElementById('hud-level'),
      hpFill: document.getElementById('hud-hp-fill'),
      shieldFill: document.getElementById('hud-shield-fill'),
      hpText: document.getElementById('hud-hp-text'),
      expFill: document.getElementById('hud-exp-fill'),
      expText: document.getElementById('hud-exp-text'),
      resLabel: document.getElementById('hud-res-label'),
      resFill: document.getElementById('hud-res-fill'),
      resVal: document.getElementById('hud-res-val'),
      buffs: document.getElementById('hud-buffs'),
      showcaseChar: document.getElementById('hud-showcase-char'),
      showcaseSub: document.getElementById('hud-showcase-sub'),
      showcaseTitle: document.getElementById('hud-showcase-title'),
      bossHud: document.getElementById('boss-hud'),
      bossName: document.getElementById('boss-name'),
      bossPct: document.getElementById('boss-pct'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossWarn: document.getElementById('boss-warn-banner'),
      kills: document.getElementById('hud-kills'),
      gold: document.getElementById('hud-gold'),
      stageName: document.getElementById('hud-stage-name'),
      timer: document.getElementById('hud-timer'),
      autoBtn: document.getElementById('btn-toggle-auto'),
      comboBox: document.getElementById('hud-combo'),
      comboNum: document.getElementById('hud-combo-num'),
      controls: document.getElementById('hud-controls'),
      lblQ: document.getElementById('lbl-skill-q'),
      lblE: document.getElementById('lbl-skill-e'),
      lblR: document.getElementById('lbl-skill-r'),
      cdQ: document.getElementById('cd-skill-q'),
      cdE: document.getElementById('cd-skill-e'),
      cdR: document.getElementById('cd-skill-r'),
      cdDash: document.getElementById('cd-skill-dash'),
      btnQ: document.getElementById('btn-skill-q'),
      btnE: document.getElementById('btn-skill-e'),
      btnR: document.getElementById('btn-skill-r'),
      btnDash: document.getElementById('btn-skill-dash'),
    };
    this._lastCharId = null;
  }

  show(visible) {
    this.el.root.classList.toggle('hidden', !visible);
  }

  syncLayout(settings) {
    this.el.controls.classList.toggle('mirrored', !!settings.mirrorHud);
    this.el.autoBtn.classList.toggle('active', !!settings.autoAttack);
    this.el.autoBtn.textContent = settings.autoAttack ? '自动普攻' : '手动普攻';
  }

  update(game) {
    const p = game.player;
    if (!p) return;

    if (this._lastCharId !== p.char.id) {
      this._lastCharId = p.char.id;
      this.el.avatar.src = p.char.portrait;
      this.el.resLabel.textContent = p.char.resource.name;
      this.el.lblQ.textContent = p.char.skills.q.name;
      this.el.lblE.textContent = p.char.skills.e.name;
      this.el.lblR.textContent = p.char.skills.r.name;
      this.el.showcaseChar.textContent = `${p.char.index} / ${p.char.name}`;
    }

    this.el.level.textContent = `LV.${p.level}`;
    const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    const shPct = p.maxShield > 0 ? Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100)) : 0;
    this.el.hpFill.style.width = `${hpPct}%`;
    this.el.shieldFill.style.width = `${shPct}%`;
    this.el.hpText.textContent =
      p.shield > 0
        ? `${Math.ceil(p.hp)} (+${Math.ceil(p.shield)}) / ${p.maxHp}`
        : `${Math.ceil(p.hp)} / ${p.maxHp}`;

    const expPct = Math.min(100, Math.round((p.exp / p.expNext) * 100));
    this.el.expFill.style.width = `${expPct}%`;
    this.el.expText.textContent = `EXP ${expPct}%`;

    if (p.char.id === 'claude') {
      const pct = Math.min(100, ((p.claudePages || 0) / 12) * 100);
      this.el.resFill.style.width = `${pct}%`;
      this.el.resVal.textContent = `${p.claudePages || 0}/12 印记×${p.claudeSeals || 0}`;
    } else {
      const pct = Math.min(100, (p.resource / p.char.resource.max) * 100);
      this.el.resFill.style.width = `${pct}%`;
      this.el.resVal.textContent = `${Math.round(p.resource)}%`;
    }

    // Active buffs
    const chips = [];
    if (p.shrineBuffTimer > 0) chips.push(`<span class="buff-chip gold">超频祭坛 ${p.shrineBuffTimer.toFixed(1)}s</span>`);
    if (p.feastTimer > 0) chips.push(`<span class="buff-chip">干饭加速 ${p.feastTimer.toFixed(1)}s</span>`);
    if (p.bloodMoonTimer > 0) chips.push(`<span class="buff-chip crimson">血月降临 ${p.bloodMoonTimer.toFixed(1)}s</span>`);
    if (p.starnetTimer > 0) chips.push(`<span class="buff-chip">星网展开 ${p.starnetTimer.toFixed(1)}s</span>`);
    if (game.drones.length > 0) chips.push(`<span class="buff-chip gold">龙娘军团 ×${game.drones.length}</span>`);
    if (p.revivesLeft > 0) chips.push(`<span class="buff-chip gold">重置复活 ×${p.revivesLeft}</span>`);
    this.el.buffs.innerHTML = chips.join('');

    this.el.showcaseTitle.textContent = game.showcase.title || p.char.passive.name;
    this.el.showcaseSub.textContent = `${p.char.outfit} · ${game.save.data.settings.autoAttack ? '自动普攻' : '手动普攻'}`;

    // Boss bar
    const boss = game.enemies.find((e) => e.isBoss);
    if (boss) {
      this.el.bossHud.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      this.el.bossName.textContent = boss.enraged ? `${boss.name} [狂暴]` : boss.name;
      this.el.bossPct.textContent = `${Math.ceil(pct)}%`;
      this.el.bossHpFill.style.width = `${pct}%`;
    } else {
      this.el.bossHud.classList.add('hidden');
    }

    if (game.bossWarnTimer > 0 && game.bossWarnText) {
      this.el.bossWarn.classList.remove('hidden');
      this.el.bossWarn.textContent = game.bossWarnText;
    } else {
      this.el.bossWarn.classList.add('hidden');
    }

    // Top right stats
    this.el.kills.textContent = String(game.kills);
    this.el.gold.textContent = String(game.gold);
    this.el.stageName.textContent = game.stage.name;
    this.el.timer.textContent = fmtTime(game.elapsed);

    if (game.combo >= 3) {
      this.el.comboBox.classList.remove('hidden');
      this.el.comboNum.textContent = `${game.combo}x`;
    } else {
      this.el.comboBox.classList.add('hidden');
    }

    // Skill cooldown masks
    this.updateCd(this.el.btnQ, this.el.cdQ, p.cooldowns.q);
    this.updateCd(this.el.btnE, this.el.cdE, p.cooldowns.e);
    this.updateCd(this.el.btnR, this.el.cdR, p.cooldowns.r);
    this.updateCd(this.el.btnDash, this.el.cdDash, p.dashCd);
  }

  updateCd(btn, cdEl, val) {
    if (val > 0.05) {
      btn.classList.add('on-cd');
      cdEl.classList.remove('hidden');
      cdEl.textContent = val.toFixed(1);
    } else {
      btn.classList.remove('on-cd');
      cdEl.classList.add('hidden');
    }
  }
}
