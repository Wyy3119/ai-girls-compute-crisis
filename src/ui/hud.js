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
      bossStatusPill: document.getElementById('boss-status-pill'),
      bossPct: document.getElementById('boss-pct'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossShieldTrack: document.getElementById('boss-shield-track'),
      bossShieldFill: document.getElementById('boss-shield-fill'),
      bossWarn: document.getElementById('boss-warn-banner'),
      marketPill: document.getElementById('btn-open-market'),
      marketPillGold: document.getElementById('market-pill-gold'),
      coopEmoteBar: document.getElementById('coop-emote-bar'),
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
      coopStrip: document.getElementById('hud-coop-strip'),
    };
    this._lastCharId = null;
  }

  show(visible) {
    this.el.root.classList.toggle('hidden', !visible);
  }

  syncLayout(settings) {
    this.el.controls.classList.toggle('mirrored', !!settings.mirrorHud);
    if (this.el.autoBtn) {
      this.el.autoBtn.classList.toggle('active', !!settings.autoAttack);
      this.el.autoBtn.textContent = settings.autoAttack ? '自动普攻' : '手动普攻';
    }
    window.dispatchEvent(new CustomEvent('hud-layout-change', { detail: { mirrored: !!settings.mirrorHud } }));
  }

  update(game) {
    const p = game.player;
    if (!p) return;

    const charKey = `${p.char.id}:${p.char.outfitId || 'default'}`;
    if (this._lastCharId !== charKey) {
      this._lastCharId = charKey;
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
    if ((p.dodgeCritTimer || 0) > 0) chips.push(`<span class="buff-chip">⚡ 极限闪避暴击+35% ${p.dodgeCritTimer.toFixed(1)}s</span>`);
    if ((p.ultAmpTimer || 0) > 0) chips.push(`<span class="buff-chip gold">🌌 终极增幅+35% ${p.ultAmpTimer.toFixed(1)}s</span>`);
    if (p.gptOverloadTimer > 0) chips.push(`<span class="buff-chip gold">Token超载 ${p.gptOverloadTimer.toFixed(1)}s</span>`);
    if (p.grokCounterWindow > 0) chips.push(`<span class="buff-chip gold">反击锋芒·接Q必暴 ${p.grokCounterWindow.toFixed(1)}s</span>`);
    if (p.gemHasteTimer > 0) chips.push(`<span class="buff-chip">量子猫步 ${p.gemHasteTimer.toFixed(1)}s</span>`);
    if (p.feastTimer > 0) chips.push(`<span class="buff-chip">干饭加速 ${p.feastTimer.toFixed(1)}s</span>`);
    if (p.bloodMoonTimer > 0) chips.push(`<span class="buff-chip crimson">血月降临 ${p.bloodMoonTimer.toFixed(1)}s</span>`);
    if (p.starnetTimer > 0) chips.push(`<span class="buff-chip">星网展开 ${p.starnetTimer.toFixed(1)}s</span>`);
    if (p.berserkLevel > 0 && p.hp / p.maxHp < 0.72) chips.push(`<span class="buff-chip crimson">背水超频 +${Math.round((1 - p.hp / p.maxHp) * 70 * p.berserkLevel)}%</span>`);
    if (game.drones.length > 0) chips.push(`<span class="buff-chip gold">龙娘军团 ×${game.drones.length}</span>`);
    if (p.revivesLeft > 0) chips.push(`<span class="buff-chip gold">重置复活 ×${p.revivesLeft}</span>`);
    this.el.buffs.innerHTML = chips.join('');

    this.el.showcaseTitle.textContent = game.showcase.title || p.char.passive.name;
    this.el.showcaseSub.textContent = p.char.outfit;

    // Boss bar + Compute Shield sub-bar + Overload Stagger badge!
    const boss = game.enemies.find((e) => e.isBoss);
    if (boss) {
      this.el.bossHud.classList.remove('hidden');
      const pct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      this.el.bossName.textContent = boss.enraged ? `${boss.name} [狂暴]` : boss.name;
      this.el.bossPct.textContent = `${Math.ceil(pct)}%`;
      this.el.bossHpFill.style.width = `${pct}%`;

      if (this.el.bossShieldTrack && this.el.bossShieldFill) {
        const hasShield = (boss.shield || 0) > 0 && (boss.maxShield || 0) > 0;
        this.el.bossShieldTrack.classList.toggle('hidden', !hasShield);
        if (hasShield) {
          const shPct = Math.max(0, Math.min(100, (boss.shield / boss.maxShield) * 100));
          this.el.bossShieldFill.style.width = `${shPct}%`;
        }
      }
      if (this.el.bossStatusPill) {
        if ((boss.staggerTimer || 0) > 0) {
          this.el.bossStatusPill.classList.remove('hidden');
          this.el.bossStatusPill.classList.add('staggered');
          this.el.bossStatusPill.textContent = `💥 过载虚弱 ×1.8 (${boss.staggerTimer.toFixed(1)}s)`;
        } else if ((boss.shield || 0) > 0) {
          this.el.bossStatusPill.classList.remove('hidden', 'staggered');
          const shPct = Math.ceil((boss.shield / Math.max(1, boss.maxShield)) * 100);
          this.el.bossStatusPill.textContent = `🛡️ 算力护盾 ${shPct}%`;
        } else {
          this.el.bossStatusPill.classList.add('hidden');
        }
      }
    } else {
      this.el.bossHud.classList.add('hidden');
    }

    // Open-World Black Market Merchant floating trigger pill
    if (this.el.marketPill) {
      const showMarket = !!(game.world?.merchant?.playerInside && game.state === 'playing');
      this.el.marketPill.classList.toggle('hidden', !showMarket);
      if (showMarket && this.el.marketPillGold) {
        this.el.marketPillGold.textContent = `🪙 ${game.gold}`;
      }
    }

    // Co-op quick emote bar visibility
    if (this.el.coopEmoteBar) {
      this.el.coopEmoteBar.classList.toggle('hidden', game.netMode === 'solo');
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

    // Skill cooldown masks & Live Synergy Combo-Ready Glow!
    const comboFlags = this.computeComboReady(game);
    this.updateCd(this.el.btnQ, this.el.cdQ, p.cooldowns.q, comboFlags.q);
    this.updateCd(this.el.btnE, this.el.cdE, p.cooldowns.e, comboFlags.e);
    this.updateCd(this.el.btnR, this.el.cdR, p.cooldowns.r, comboFlags.r);
    this.updateCd(this.el.btnDash, this.el.cdDash, p.dashCd, false);

    // Co-op Squad Strip + Live Ping / Reconnect Badge
    if (this.el.coopStrip) {
      if (game.netMode !== 'solo' && game.coop) {
        const modeTxt = game.coop.reconnecting
          ? '🔄 自动重连中...'
          : game.coop.net.transportMode === 'p2p' ? '🟢 P2P' : '🟡 中继';
        const pingTxt = !game.coop.reconnecting && game.coop.net.pingMs > 0 ? ` ${game.coop.net.pingMs}ms` : '';
        const tmHtml = [...game.teammates.values()].map((tm) => {
          const pct = Math.max(0, Math.min(100, Math.round((tm.hp / Math.max(1, tm.maxHp)) * 100)));
          return `
            <div class="coop-mate-chip ${tm.downed ? 'downed' : ''}">
              <img src="${tm.char.portrait}" alt="${tm.displayName}" />
              <div class="cm-info">
                <span>${tm.reconnecting ? '📡 ' : ''}${tm.displayName || tm.char.name}</span>
                <div class="cm-hp"><div style="width:${pct}%"></div></div>
              </div>
              ${tm.downed ? '<b class="cm-sos">🆘</b>' : ''}
            </div>
          `;
        }).join('');
        this.el.coopStrip.innerHTML = `<span class="coop-net-pill">${modeTxt}${pingTxt} · 房${game.coop.roomCode}</span>${tmHtml}`;
        this.el.coopStrip.classList.remove('hidden');
      } else {
        this.el.coopStrip.classList.add('hidden');
        this.el.coopStrip.innerHTML = '';
      }
    }
  }

  computeComboReady(game) {
    const p = game.player;
    const cid = p.char.id;
    const zones = game.vfx.zones;
    let q = false, e = false, r = false;
    if (cid === 'gpt') {
      const hasCore = zones.some((z) => z.kind === 'singularity');
      const ov = (p.gptOverloadTimer || 0) > 0;
      q = hasCore || ov;
      e = ov;
    } else if (cid === 'deepseek') {
      q = zones.some((z) => z.kind === 'whirlpool');
      r = (p.feastTimer || 0) > 0;
    } else if (cid === 'gemini') {
      e = zones.some((z) => z.kind === 'holo_anchor');
      q = p.starnetTimer > 0;
      r = p.starnetTimer > 0;
    } else if (cid === 'grok') {
      q = (p.grokCounterWindow || 0) > 0 || p.parryTimer > 0;
      e = game.enemies.some((en) => en.hp > 0 && (en.bloodMarkTimer || 0) > 0);
    } else if (cid === 'claude') {
      const sanc = zones.find((z) => z.kind === 'sanctuary');
      q = !!(sanc && Math.hypot(p.x - sanc.x, p.y - sanc.y) <= sanc.radius + 35);
      r = !!sanc || (p.claudeSeals || 0) >= 2;
    }
    return { q, e, r };
  }

  updateCd(btn, cdEl, val, comboReady = false) {
    const ready = val <= 0.05;
    if (!ready) {
      btn.classList.add('on-cd');
      btn.classList.remove('combo-ready');
      cdEl.classList.remove('hidden');
      cdEl.textContent = val.toFixed(1);
    } else {
      btn.classList.remove('on-cd');
      btn.classList.toggle('combo-ready', !!comboReady);
      cdEl.classList.add('hidden');
    }
  }
}
