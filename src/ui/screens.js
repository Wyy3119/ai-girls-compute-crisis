import { CHARACTERS, getCharacterById } from '../data/characters.js';
import { STAGES, getStageById } from '../data/stages.js';
import { RARITY_META } from '../data/upgrades.js';
import { ACHIEVEMENTS, FEEDBACK_PRESETS, GUIDE_SECTIONS, SHOP_UPGRADES } from '../data/meta.js';
import { VFXSystem } from '../engine/vfx.js';

export class ScreenManager {
  constructor({ save, audio, assets, game, hud }) {
    this.save = save;
    this.audio = audio;
    this.assets = assets;
    this.game = game;
    this.hud = hud;

    this.returnToPause = false;
    this.previewVfx = new VFXSystem();
    this.previewDummyFlash = 0;
    this.previewDummyShake = 0;
    this.previewRaf = null;
    this.previewRunning = false;

    this.bindEvents();
    this.refreshCrystals();
  }

  refreshCrystals() {
    const val = String(this.save.data.crystals);
    ['title-crystals', 'select-crystals', 'meta-crystals'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });
  }

  hideAllOverlays() {
    ['screen-title', 'screen-select', 'modal-levelup', 'modal-pause', 'modal-gameover', 'modal-settings', 'modal-meta'].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
    this.stopPreviewLoop();
  }

  showTitle() {
    this.game.stop();
    this.hud.show(false);
    this.hideAllOverlays();
    this.refreshCrystals();
    document.getElementById('screen-title').classList.remove('hidden');
  }

  showSelect() {
    this.hideAllOverlays();
    this.refreshCrystals();
    this.renderRoster();
    const chk = document.getElementById('chk-select-auto');
    if (chk) chk.checked = !!this.save.data.settings.autoAttack;
    document.getElementById('screen-select').classList.remove('hidden');
  }

  renderRoster() {
    const selectedCharId = this.save.data.selectedChar || 'gpt';
    const selectedStageId = this.save.data.selectedStage || 'void';

    const charBox = document.getElementById('char-roster');
    charBox.innerHTML = CHARACTERS.map((c) => `
      <div class="char-tile ${c.id === selectedCharId ? 'active' : ''}" data-char="${c.id}">
        <img src="${c.portrait}" alt="${c.name}" />
        <span class="ct-idx">${c.index}</span>
        <span class="ct-name">${c.name.replace(/^[^ ]+ /, '')}</span>
      </div>
    `).join('');

    charBox.querySelectorAll('.char-tile').forEach((el) => {
      el.addEventListener('click', () => {
        this.audio.playUiClick();
        const cid = el.dataset.char;
        this.save.data.selectedChar = cid;
        const ch = getCharacterById(cid);
        this.save.data.selectedStage = ch.stageId;
        this.save.save();
        this.renderRoster();
      });
    });

    const stageBox = document.getElementById('stage-roster');
    stageBox.innerHTML = STAGES.map((s) => `
      <div class="stage-tile ${s.id === selectedStageId ? 'active' : ''}" data-stage="${s.id}">
        <img src="${s.bg}" alt="${s.name}" />
        <span class="st-diff">Lv.${s.difficulty}</span>
        <span class="st-label">${s.name}</span>
      </div>
    `).join('');

    stageBox.querySelectorAll('.stage-tile').forEach((el) => {
      el.addEventListener('click', () => {
        this.audio.playUiClick();
        this.save.data.selectedStage = el.dataset.stage;
        this.save.save();
        this.renderRoster();
      });
    });

    const ch = getCharacterById(selectedCharId);
    const st = getStageById(selectedStageId);
    const meta = this.save.getMetaBonuses();
    const detail = document.getElementById('char-detail-card');
    detail.innerHTML = `
      <div class="cd-top">
        <img class="cd-portrait" src="${ch.portrait}" alt="${ch.name}" />
        <div>
          <div class="cd-title">${ch.index} / ${ch.name}</div>
          <div class="cd-sub">${ch.outfit} · 当前战区：${st.name}（Boss：${st.boss.name}）</div>
          <p class="cd-tag">${ch.tagline}</p>
        </div>
      </div>
      <div class="cd-stats">
        <div class="cd-stat"><span>生命上限</span><strong>${ch.stats.hp + meta.hpBonus}</strong></div>
        <div class="cd-stat"><span>基础攻击</span><strong>${Math.round(ch.stats.atk * (1 + meta.atkMult))}</strong></div>
        <div class="cd-stat"><span>初始暴击</span><strong>${Math.round((ch.stats.critRate + meta.critRate) * 100)}%</strong></div>
        <div class="cd-stat"><span>移动速度</span><strong>${Math.round(ch.stats.speed * (1 + meta.speedMult))}</strong></div>
      </div>
      <div class="cd-skills">
        <div class="cd-skill-row"><strong>被动 · ${ch.passive.name}</strong>${ch.passive.desc}</div>
        <div class="cd-skill-row"><strong>Q · ${ch.skills.q.fullName}</strong>${ch.skills.q.desc}</div>
        <div class="cd-skill-row"><strong>E · ${ch.skills.e.fullName}</strong>${ch.skills.e.desc}</div>
        <div class="cd-skill-row"><strong>R · ${ch.skills.r.fullName}</strong>${ch.skills.r.desc}</div>
      </div>
    `;
  }

  launchSelectedRun() {
    this.audio.unlock();
    this.audio.playSkill('e');
    this.hideAllOverlays();
    this.hud.show(true);
    this.hud.syncLayout(this.save.data.settings);
    this.game.startRun(this.save.data.selectedChar, this.save.data.selectedStage);
  }

  showLevelUp(choices, player, customSubtitle = null) {
    document.getElementById('levelup-sub').textContent =
      customSubtitle || `LV.${player.level} 达成 — 请选择 1 张肉鸽强化卡`;
    const box = document.getElementById('upgrade-cards');
    box.innerHTML = choices.map((u, idx) => {
      const rm = RARITY_META[u.rarity] || RARITY_META.common;
      const curStack = player.upgradeStacks[u.id] || 0;
      return `
        <div class="upgrade-card" data-idx="${idx}" style="border-color:${rm.border}; background:${rm.bg};">
          <div class="uc-top">
            <span class="uc-icon">${u.icon}</span>
            <span class="uc-rarity" style="color:${rm.color}; border:1px solid ${rm.border};">${rm.label}</span>
          </div>
          <div class="uc-name">${u.name}</div>
          <div class="uc-desc">${u.desc}</div>
          <div class="uc-stack">当前层数：${curStack} / ${u.maxStacks}</div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('.upgrade-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.audio.playUiClick();
        const item = choices[Number(card.dataset.idx)];
        document.getElementById('modal-levelup').classList.add('hidden');
        this.game.applyUpgrade(item);
      });
    });

    document.getElementById('modal-levelup').classList.remove('hidden');
  }

  showPause() {
    if (this.game.state !== 'playing') return;
    this.game.pause();
    document.getElementById('modal-pause').classList.remove('hidden');
  }

  showGameOver({ victory, game, result }) {
    this.refreshCrystals();
    const badge = document.getElementById('go-badge');
    badge.textContent = victory ? '🏆 算力危机解除 · 通关胜利!' : '算力过载 · 战局结束';
    badge.classList.toggle('victory', victory);
    document.getElementById('go-title').textContent = victory ? 'III 阶巨兽已被击破!' : '战斗结算';
    document.getElementById('go-subtitle').textContent = `${game.stage.name} · ${game.char.name} · LV.${game.player.level}`;

    const totalCry = result.earnedCrystals + result.bonusCrystals;
    const mins = Math.floor(game.elapsed / 60);
    const secs = Math.floor(game.elapsed % 60);
    document.getElementById('go-stats').innerHTML = `
      <div class="go-stat"><span>存活时长</span><strong>${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}</strong></div>
      <div class="go-stat"><span>击破敌群</span><strong>${game.kills}</strong></div>
      <div class="go-stat"><span>最高连击</span><strong>${game.maxCombo}x</strong></div>
      <div class="go-stat"><span>击败 Boss</span><strong>${game.bossesDefeated}</strong></div>
      <div class="go-stat"><span>局内金币</span><strong>${game.gold}</strong></div>
      <div class="go-stat crystal"><span>获得紫色结晶</span><strong>+${totalCry} ◆</strong></div>
    `;

    const achBox = document.getElementById('go-achievements');
    if (result.newlyUnlocked.length > 0) {
      achBox.innerHTML = result.newlyUnlocked
        .map((a) => `<span class="go-ach-pill">${a.icon} 新成就：${a.name} (+${a.reward}◆)</span>`)
        .join('');
    } else {
      achBox.innerHTML = '';
    }

    document.getElementById('btn-go-endless').classList.toggle('hidden', !victory);
    document.getElementById('modal-gameover').classList.remove('hidden');
  }

  openSettings(fromPause = false) {
    this.returnToPause = fromPause;
    if (fromPause) {
      document.getElementById('modal-pause').classList.add('hidden');
    }
    this.renderSettingsValues();
    document.getElementById('modal-settings').classList.remove('hidden');
    this.startPreviewLoop();
  }

  renderSettingsValues() {
    const s = this.save.data.settings;
    const fb = s.feedback;

    const presetBox = document.getElementById('fb-presets');
    presetBox.innerHTML = Object.entries(FEEDBACK_PRESETS).map(([k, v]) => `
      <button class="preset-btn ${s.feedbackPreset === k ? 'active' : ''}" data-preset="${k}">${v.label}</button>
    `).join('');
    presetBox.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.save.applyFeedbackPreset(btn.dataset.preset);
        this.renderSettingsValues();
        this.triggerPreviewHit(true);
      });
    });

    const setRange = (id, valId, val) => {
      document.getElementById(id).value = val;
      document.getElementById(valId).textContent = `${val}%`;
    };
    setRange('rng-shake', 'val-shake', fb.shakeIntensity);
    setRange('rng-font', 'val-font', fb.damageFontSize);
    setRange('rng-vib', 'val-vib', fb.vibration);
    setRange('rng-bgm', 'val-bgm', s.bgmVolume);
    setRange('rng-sfx', 'val-sfx', s.sfxVolume);

    document.getElementById('chk-fb-shake').checked = !!fb.screenShake;
    document.getElementById('chk-fb-nums').checked = !!fb.damageNumbers;
    document.getElementById('chk-fb-hitstop').checked = !!fb.hitstop;
    document.getElementById('chk-fb-flash').checked = !!fb.hitFlash;
    document.getElementById('chk-fb-crit').checked = !!fb.critVfx;
    document.getElementById('chk-mirror-hud').checked = !!s.mirrorHud;
  }

  triggerPreviewHit(heavy = true) {
    this.audio.unlock();
    const fb = this.save.data.settings.feedback;
    const dmg = heavy ? 1120 + Math.floor(Math.random() * 340) : 220 + Math.floor(Math.random() * 90);
    this.audio.playHit(heavy, heavy);
    if (fb.hitFlash) this.previewDummyFlash = 0.14;
    this.previewDummyShake = heavy ? 10 : 5;
    this.previewVfx.triggerFeedback(fb, { heavy, crit: heavy, shake: heavy ? 9 : 4, hitstop: 0.04, vibrateMs: 28 });
    this.previewVfx.spawnBeam(120, 152, 338, 152, {
      color: heavy ? '#fbbf24' : '#38bdf8',
      coreColor: '#ffffff',
      width: heavy ? 22 : 11,
      duration: 0.24,
    });
    if (fb.critVfx || !heavy) {
      this.previewVfx.spawnRing(340, 152, { startR: 12, endR: heavy ? 95 : 55, color: heavy ? '#fde047' : '#38bdf8', duration: 0.35, runes: heavy });
      this.previewVfx.spawnParticles(340, 152, {
        count: heavy ? 22 : 10,
        color: heavy ? '#fde047' : '#38bdf8',
        secondaryColor: '#f43f5e',
        speedMax: 240,
        shape: 'star',
      });
    }
    this.previewVfx.spawnDamageNumber(340, 118, dmg, { crit: heavy, heavy, fb });
  }

  startPreviewLoop() {
    if (this.previewRunning) return;
    this.previewRunning = true;
    const canvas = document.getElementById('preview-canvas');
    const ctx = canvas.getContext('2d');
    let last = performance.now();

    const step = (now) => {
      if (!this.previewRunning) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (this.previewVfx.hitstopTimer > 0) {
        this.previewVfx.hitstopTimer = Math.max(0, this.previewVfx.hitstopTimer - dt);
        this.previewVfx.update(dt * 0.2);
      } else {
        this.previewVfx.update(dt);
        if (this.previewDummyFlash > 0) this.previewDummyFlash = Math.max(0, this.previewDummyFlash - dt);
        if (this.previewDummyShake > 0) this.previewDummyShake = Math.max(0, this.previewDummyShake - dt * 35);
      }

      const sh = this.previewVfx.getShakeOffset();
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.translate(sh.x, sh.y);

      const bg = this.assets.get(`stage:${this.save.data.selectedStage || 'void'}`);
      if (bg) {
        ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(4, 9, 22, 0.35)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = '#091126';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Draw selected AI girl on left
      const charId = this.save.data.selectedChar || 'gpt';
      const spr = this.assets.get(`sprite:${charId}`);
      if (spr) {
        ctx.drawImage(spr, 70, 96, 102, 102);
      }

      // Draw training dummy on right
      const dx = 340 + (Math.random() - 0.5) * this.previewDummyShake;
      const dy = 152;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = this.previewDummyFlash > 0 ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = this.previewDummyFlash > 0 ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('测试木桩', 0, 0);
      ctx.restore();

      this.previewVfx.renderForegroundEffects(ctx);
      ctx.restore();
      this.previewRaf = requestAnimationFrame(step);
    };
    this.previewRaf = requestAnimationFrame(step);
  }

  stopPreviewLoop() {
    this.previewRunning = false;
    if (this.previewRaf) {
      cancelAnimationFrame(this.previewRaf);
      this.previewRaf = null;
    }
  }

  openMeta(kind) {
    this.audio.playUiClick();
    this.refreshCrystals();
    const titleEl = document.getElementById('meta-title');
    const descEl = document.getElementById('meta-desc');
    const body = document.getElementById('meta-body');

    if (kind === 'shop') {
      titleEl.textContent = '💎 结晶商店';
      descEl.textContent = '消耗紫色结晶永久强化全角色底层算力属性（实时生效并自动存档）';
      const renderShop = () => {
        this.refreshCrystals();
        body.innerHTML = `<div class="shop-grid">${SHOP_UPGRADES.map((u) => {
          const lv = this.save.getShopLevel(u.id);
          const maxed = lv >= u.maxLevel;
          const cost = this.save.getShopCost(u);
          const canBuy = !maxed && this.save.data.crystals >= cost;
          return `
            <div class="shop-card">
              <div class="shop-info">
                <h4>${u.icon} ${u.name} <small style="color:#fbbf24">Lv.${lv}/${u.maxLevel}</small></h4>
                <p>${u.desc}</p>
                <div class="shop-per">${u.perLevelText}</div>
              </div>
              <button class="btn-buy" data-buy="${u.id}" ${canBuy ? '' : 'disabled'}>
                ${maxed ? '已满级' : `◆ ${cost} 强化`}
              </button>
            </div>
          `;
        }).join('')}</div>`;
        body.querySelectorAll('[data-buy]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.save.buyShopUpgrade(btn.dataset.buy)) {
              this.audio.playLevelUp();
              renderShop();
            }
          });
        });
      };
      renderShop();
    } else if (kind === 'compendium') {
      titleEl.textContent = '📖 技能图鉴 · 全 AI 娘档案';
      descEl.textContent = '查看五位 AI 娘完整被动机制与 Q/E/R 技能详情';
      body.innerHTML = `<div class="compendium-grid">${CHARACTERS.map((c) => `
        <div class="comp-char-box">
          <img src="${c.portrait}" alt="${c.name}" />
          <div>
            <h3 style="font-size:16px;">${c.index} / ${c.name} <span style="font-size:12px;color:#38bdf8;">${c.outfit}</span></h3>
            <p style="font-size:12px;color:#94a3b8;margin-top:2px;">${c.tagline}</p>
            <div class="comp-skills-grid">
              <div class="comp-skill-mini"><strong>被动 · ${c.passive.name}</strong>${c.passive.desc}</div>
              <div class="comp-skill-mini"><strong>Q · ${c.skills.q.fullName}</strong>${c.skills.q.desc}</div>
              <div class="comp-skill-mini"><strong>E · ${c.skills.e.fullName}</strong>${c.skills.e.desc}</div>
              <div class="comp-skill-mini"><strong>R · ${c.skills.r.fullName}</strong>${c.skills.r.desc}</div>
            </div>
          </div>
        </div>
      `).join('')}</div>`;
    } else if (kind === 'achievements') {
      const done = new Set(this.save.data.achievements);
      titleEl.textContent = `🏆 成就 (${done.size} / ${ACHIEVEMENTS.length})`;
      descEl.textContent = '达成条件自动解锁并立即发放紫色结晶奖励';
      body.innerHTML = `<div class="ach-grid">${ACHIEVEMENTS.map((a) => `
        <div class="ach-card ${done.has(a.id) ? 'done' : ''}">
          <h4>${a.icon} ${a.name} ${done.has(a.id) ? '✅' : ''}</h4>
          <p>${a.desc}</p>
          <div class="ach-reward">奖励：◆ ${a.reward} 结晶</div>
        </div>
      `).join('')}</div>`;
    } else if (kind === 'records') {
      const recs = this.save.data.records;
      const st = this.save.data.stats;
      titleEl.textContent = '📊 战绩记录';
      descEl.textContent = `总出击 ${st.totalRuns} 次 · 累计击破 ${st.totalKills} · 击败 Boss ${st.totalBosses} · 历史最高连击 ${st.bestCombo}x`;
      if (recs.length === 0) {
        body.innerHTML = `<p style="text-align:center;color:#94a3b8;padding:40px 0;">暂无战绩记录，快去开始第一场算力危机吧！</p>`;
      } else {
        body.innerHTML = `
          <table class="records-table">
            <thead><tr><th>时间</th><th>AI 娘</th><th>战区</th><th>结果</th><th>等级</th><th>击破</th><th>最高连击</th><th>Boss</th><th>结晶</th></tr></thead>
            <tbody>${recs.map((r) => `
              <tr>
                <td>${r.date}</td>
                <td>${getCharacterById(r.charId).name}</td>
                <td>${getStageById(r.stageId).name}</td>
                <td style="color:${r.victory ? '#fbbf24' : '#fb7185'};font-weight:800;">${r.victory ? '通关' : '撤退'}</td>
                <td>LV.${r.level}</td>
                <td>${r.kills}</td>
                <td>${r.maxCombo}x</td>
                <td>${r.bossesDefeated}</td>
                <td style="color:#c084fc;font-weight:800;">+${r.crystals}◆</td>
              </tr>
            `).join('')}</tbody>
          </table>
        `;
      }
    } else {
      titleEl.textContent = '📘 指南与制作出处';
      descEl.textContent = 'AI GIRLS / COMPUTE CRISIS V1.7.0 · 操作教程与致敬说明';
      body.innerHTML = GUIDE_SECTIONS.map((sec) => `
        <div class="guide-block">
          <h3>${sec.title}</h3>
          <ul>${sec.items.map((it) => `<li>${it}</li>`).join('')}</ul>
        </div>
      `).join('') + `
        <div class="guide-block">
          <h3>制作与角色出处声明（非商用同人）</h3>
          <ul>
            <li>AI 娘经典角色人设与立绘/Q版原图源自画师 <strong>ZipZipPipe</strong>（Pixiv 18604994 / Bilibili 4168597），其中 DeepSeek 鲸鱼娘原始形象创作者为 <strong>上善无形</strong>；非商业同人再创作遵循 <strong>CC BY-NC-SA 4.0</strong> 署名与非商用规范。</li>
            <li>本作品基于 HTML5 Canvas 2D + Web Audio API 实时合成音效构建，零外部框架依赖，电脑端与移动端触控均流畅运行；存档自动保存于本地浏览器。</li>
          </ul>
        </div>
      `;
    }

    document.getElementById('modal-meta').classList.remove('hidden');
  }

  bindEvents() {
    document.getElementById('btn-start-select').addEventListener('click', () => {
      this.audio.playUiClick();
      this.showSelect();
    });

    document.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.open;
        if (target === 'settings') this.openSettings(false);
        else this.openMeta(target);
      });
    });

    document.querySelectorAll('[data-back="title"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.showTitle();
      });
    });

    document.getElementById('btn-meta-close').addEventListener('click', () => {
      this.audio.playUiClick();
      document.getElementById('modal-meta').classList.add('hidden');
    });

    document.getElementById('chk-select-auto').addEventListener('change', (e) => {
      this.save.data.settings.autoAttack = e.target.checked;
      this.save.save();
    });

    document.getElementById('btn-launch-run').addEventListener('click', () => this.launchSelectedRun());

    // HUD buttons
    document.getElementById('btn-hud-pause').addEventListener('click', () => this.showPause());
    document.getElementById('btn-hud-feedback').addEventListener('click', () => {
      if (this.game.state === 'playing') {
        this.game.pause();
        this.openSettings(true);
      }
    });
    document.getElementById('btn-toggle-auto').addEventListener('click', () => {
      this.audio.playUiClick();
      this.save.data.settings.autoAttack = !this.save.data.settings.autoAttack;
      this.save.save();
      this.hud.syncLayout(this.save.data.settings);
    });

    // Pause buttons
    const resumeFn = () => {
      this.audio.playUiClick();
      document.getElementById('modal-pause').classList.add('hidden');
      this.game.resume();
    };
    document.getElementById('btn-pause-resume').addEventListener('click', resumeFn);
    document.getElementById('btn-pause-resume-x').addEventListener('click', resumeFn);
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.openSettings(true));
    document.getElementById('btn-pause-restart').addEventListener('click', () => this.launchSelectedRun());
    document.getElementById('btn-pause-quit').addEventListener('click', () => {
      document.getElementById('modal-pause').classList.add('hidden');
      this.game.endRun(false);
    });

    // Game Over buttons
    document.getElementById('btn-go-retry').addEventListener('click', () => this.launchSelectedRun());
    document.getElementById('btn-go-title').addEventListener('click', () => this.showTitle());
    document.getElementById('btn-go-shop').addEventListener('click', () => {
      this.showTitle();
      this.openMeta('shop');
    });
    document.getElementById('btn-go-endless').addEventListener('click', () => {
      document.getElementById('modal-gameover').classList.add('hidden');
      this.game.endlessMode = true;
      this.game.audio.startBgm(this.game.stage.id);
      this.game.resume(true);
    });

    // Settings controls
    const bindRange = (id, valId, cb) => {
      document.getElementById(id).addEventListener('input', (e) => {
        const v = Number(e.target.value);
        document.getElementById(valId).textContent = `${v}%`;
        cb(v);
        this.save.save();
      });
    };
    bindRange('rng-shake', 'val-shake', (v) => { this.save.data.settings.feedback.shakeIntensity = v; });
    bindRange('rng-font', 'val-font', (v) => { this.save.data.settings.feedback.damageFontSize = v; });
    bindRange('rng-vib', 'val-vib', (v) => { this.save.data.settings.feedback.vibration = v; });
    bindRange('rng-bgm', 'val-bgm', (v) => { this.save.data.settings.bgmVolume = v; });
    bindRange('rng-sfx', 'val-sfx', (v) => { this.save.data.settings.sfxVolume = v; });

    const bindChk = (id, cb) => {
      document.getElementById(id).addEventListener('change', (e) => {
        cb(e.target.checked);
        this.save.save();
      });
    };
    bindChk('chk-fb-shake', (v) => { this.save.data.settings.feedback.screenShake = v; });
    bindChk('chk-fb-nums', (v) => { this.save.data.settings.feedback.damageNumbers = v; });
    bindChk('chk-fb-hitstop', (v) => { this.save.data.settings.feedback.hitstop = v; });
    bindChk('chk-fb-flash', (v) => { this.save.data.settings.feedback.hitFlash = v; });
    bindChk('chk-fb-crit', (v) => { this.save.data.settings.feedback.critVfx = v; });
    bindChk('chk-mirror-hud', (v) => {
      this.save.data.settings.mirrorHud = v;
      this.hud.syncLayout(this.save.data.settings);
    });

    document.getElementById('btn-test-hit').addEventListener('click', () => this.triggerPreviewHit(true));
    document.getElementById('btn-test-combo').addEventListener('click', () => {
      [0, 120, 240, 360, 500].forEach((ms, i) => {
        setTimeout(() => this.triggerPreviewHit(i === 4), ms);
      });
    });

    document.getElementById('btn-settings-close').addEventListener('click', () => {
      this.audio.playUiClick();
      this.stopPreviewLoop();
      document.getElementById('modal-settings').classList.add('hidden');
      if (this.returnToPause) {
        this.returnToPause = false;
        this.game.resume();
      }
    });
  }
}
