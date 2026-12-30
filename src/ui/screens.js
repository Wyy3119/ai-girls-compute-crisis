import { CHARACTERS, getCharacterById, getCharacterOutfit } from '../data/characters.js?v=15';
import { STAGES, getStageById } from '../data/stages.js';
import { UPGRADES, RARITY_META, rollUpgradeChoices } from '../data/upgrades.js?v=10';
import { ACHIEVEMENTS, FEEDBACK_PRESETS, GUIDE_SECTIONS, SHOP_UPGRADES } from '../data/meta.js?v=13';
import { VFXSystem } from '../engine/vfx.js?v=13';

export class ScreenManager {
  constructor({ save, audio, assets, game, hud, coop = null }) {
    this.save = save;
    this.audio = audio;
    this.assets = assets;
    this.game = game;
    this.hud = hud;
    this.coop = coop;

    this.returnToPause = false;
    this.returnToSelect = false;
    this.lobbyTab = 'skills'; // 'skills' | 'cards'
    this.currentLevelUpChoices = [];
    this.currentLevelUpSub = null;
    this.previewVfx = new VFXSystem();
    this.previewDummyFlash = 0;
    this.previewDummyShake = 0;
    this.previewRaf = null;
    this.previewRunning = false;

    this.titleFxRaf = null;
    this.titleFxRunning = false;
    this.titleMotes = Array.from({ length: 42 }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * 720,
      vx: (Math.random() - 0.5) * 14,
      vy: -10 - Math.random() * 24,
      r: 1.4 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      col: Math.random() < 0.45 ? '#7dd3fc' : Math.random() < 0.7 ? '#c4b5fd' : '#fde047',
    }));

    this.lobbyRaf = null;
    this.lobbyRunning = false;
    this.lobbyBurstTimer = 0;
    this.lobbyBurstParticles = [];

    this.setupMobileLandscape();
    this.bindEvents();
    this.refreshCrystals();
  }

  setupMobileLandscape() {
    const shell = document.getElementById('game-shell');
    if (!shell) return;
    const isTouchPhone = () =>
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|MicroMessenger/i.test(navigator.userAgent);

    const applyLayout = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const portrait = vh > vw;
      const smallOrTouch = isTouchPhone() || vw < 1180 || vh < 660;

      if (portrait && (isTouchPhone() || vw <= 920)) {
        // Automatic Smart-Landscape 90deg Rotation + exact 1280x720 proportional scale!
        const scale = Math.min(vh / 1280, vw / 720);
        window.__gameUiScale = scale;
        document.body.classList.add('mobile-scaled-shell', 'mobile-force-landscape');
        shell.style.transform = `rotate(90deg) scale(${scale})`;
      } else if (smallOrTouch) {
        // Native Landscape Phone / Tablet / Compact Window: scale exact 1280x720 cleanly!
        const scale = Math.min(vw / 1280, vh / 720);
        window.__gameUiScale = scale;
        document.body.classList.add('mobile-scaled-shell');
        document.body.classList.remove('mobile-force-landscape');
        shell.style.transform = `scale(${scale})`;
      } else {
        window.__gameUiScale = 1;
        document.body.classList.remove('mobile-scaled-shell', 'mobile-force-landscape');
        shell.style.transform = '';
      }
    };

    applyLayout();
    window.addEventListener('resize', applyLayout);
    window.addEventListener('orientationchange', () => setTimeout(applyLayout, 120));

    // Also attempt native Fullscreen + Landscape Orientation Lock on first mobile tap (Android Chrome/Edge)
    this.tryLockNativeLandscape = () => {
      if (!isTouchPhone()) return;
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } catch {}
    };
  }

  refreshCrystals() {
    const val = String(this.save.data.crystals);
    ['title-crystals', 'select-crystals', 'meta-crystals'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });
    const badge = document.getElementById('badge-shop-dot');
    if (badge) {
      const canBuyAny = SHOP_UPGRADES.some((u) => {
        const lv = this.save.getShopLevel(u.id);
        return lv < u.maxLevel && this.save.data.crystals >= this.save.getShopCost(u);
      });
      badge.classList.toggle('hidden', !canBuyAny);
    }
  }

  hideAllOverlays() {
    ['screen-title', 'screen-select', 'modal-levelup', 'modal-pause', 'modal-gameover', 'modal-settings', 'modal-meta', 'modal-coop'].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
    this.stopPreviewLoop();
    this.stopTitleFxLoop();
    this.stopLobbyPreviewLoop();
  }

  refreshTitleMeta() {
    const cid = this.save.data.selectedChar || 'gpt';
    const oid = this.save.data.selectedOutfits?.[cid] || 'default';
    const sid = this.save.data.selectedStage || 'void';
    const ch = getCharacterById(cid);
    const skin = getCharacterOutfit(ch, oid);
    const st = getStageById(sid);

    const av = document.getElementById('quick-deploy-avatar');
    const lbl = document.getElementById('quick-deploy-label');
    if (av) av.src = skin.portrait;
    if (lbl) lbl.textContent = `${ch.name} · ${skin.name} · ${st.name}`;

    const strip = document.getElementById('title-career-strip');
    if (strip) {
      const stats = this.save.data.stats;
      const achCnt = (this.save.data.achievements || []).length;
      if (stats.totalRuns > 0) {
        strip.innerHTML = `
          <span class="career-chip">🏆 成就<strong>${achCnt}/${ACHIEVEMENTS.length}</strong></span>
          <span class="career-chip">⚔️ 累计击破<strong>${stats.totalKills.toLocaleString()}</strong></span>
          <span class="career-chip">🔥 最高连击<strong>${stats.bestCombo}x</strong></span>
          <span class="career-chip">👑 Boss 击破<strong>${stats.totalBosses}</strong></span>
        `;
      } else {
        strip.innerHTML = `
          <span class="career-chip">✨ 初始赠送<strong>80 结晶</strong>（可立即强化）</span>
          <span class="career-chip">👗 全部角色<strong>15 套换装</strong>免费切换</span>
          <span class="career-chip">🎯 支持<strong>自动/手动普攻</strong>与键鼠触控</span>
        `;
      }
    }
  }

  startTitleFxLoop() {
    if (this.titleFxRunning) return;
    const canvas = document.getElementById('title-fx-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    this.titleFxRunning = true;
    let last = performance.now();
    let t = 0;

    const tick = (now) => {
      if (!this.titleFxRunning) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Subtle diagonal celestial light beams
      for (let i = 0; i < 3; i++) {
        const bx = 260 + i * 380 + Math.sin(t * 0.45 + i * 2) * 55;
        const g = ctx.createLinearGradient(bx, 0, bx - 160, 720);
        g.addColorStop(0, i === 1 ? 'rgba(167, 139, 250, 0.08)' : 'rgba(56, 189, 248, 0.07)');
        g.addColorStop(0.6, 'rgba(56, 189, 248, 0.02)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx, 0); ctx.lineTo(bx + 110, 0);
        ctx.lineTo(bx - 120, 720); ctx.lineTo(bx - 240, 720);
        ctx.closePath();
        ctx.fill();
      }

      // Floating cyber starlight particles
      for (const m of this.titleMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -20) { m.y = 740; m.x = Math.random() * 1280; }
        if (m.x < -20) m.x = 1300;
        if (m.x > 1300) m.x = -20;
        const tw = 0.35 + 0.55 * Math.sin(t * 2.8 + m.phase);
        ctx.globalAlpha = tw;
        ctx.fillStyle = m.col;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        if (m.r > 3.1) {
          ctx.fillRect(m.x - m.r * 2.2, m.y - 0.6, m.r * 4.4, 1.2);
          ctx.fillRect(m.x - 0.6, m.y - m.r * 2.2, 1.2, m.r * 4.4);
        }
      }
      ctx.restore();
      this.titleFxRaf = requestAnimationFrame(tick);
    };
    this.titleFxRaf = requestAnimationFrame(tick);
  }

  stopTitleFxLoop() {
    this.titleFxRunning = false;
    if (this.titleFxRaf) {
      cancelAnimationFrame(this.titleFxRaf);
      this.titleFxRaf = null;
    }
  }

  triggerOutfitSparkleBurst(color = '#fde047', secondary = '#7dd3fc') {
    this.lobbyBurstTimer = 0.65;
    this.lobbyBurstParticles = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 48 + Math.random() * 88;
      return {
        x: 85,
        y: 88,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        col: i % 2 === 0 ? color : secondary,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.65,
      };
    });
  }

  startLobbyPreviewLoop() {
    if (this.lobbyRunning) return;
    const canvas = document.getElementById('select-preview-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    this.lobbyRunning = true;
    let last = performance.now();
    let t = 0;

    const tick = (now) => {
      if (!this.lobbyRunning) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (this.lobbyBurstTimer > 0) this.lobbyBurstTimer = Math.max(0, this.lobbyBurstTimer - dt);

      const cid = this.save.data.selectedChar || 'gpt';
      const oid = this.save.data.selectedOutfits?.[cid] || 'default';
      const ch = getCharacterById(cid);
      const skin = getCharacterOutfit(ch, oid);
      const sprite = this.assets.get(`sprite:${cid}:${oid}`) || this.assets.get(`sprite:${cid}`);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 12;

      // Ground glow pad matching equipped outfit
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy + 36, 4, cx, cy + 36, 56);
      g.addColorStop(0, skin.glowColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy + 36, 56, 22, 0, 0, Math.PI * 2); ctx.fill();

      // Signature rotating floor ring per character
      ctx.save();
      ctx.translate(cx, cy + 34);
      ctx.scale(1, 0.42);
      ctx.rotate(t * (cid === 'grok' ? -1.4 : 1.1));
      ctx.strokeStyle = skin.primaryColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = skin.secondaryColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // GPT back celestial star astrolabe
      if (cid === 'gpt') {
        ctx.save();
        ctx.translate(cx, cy - 12);
        ctx.rotate(t * 0.8);
        ctx.strokeStyle = skin.primaryColor;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([14, 8]);
        ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.restore();

      // Soft ground shadow
      const lift = cid === 'claude' ? Math.sin(t * 2.4) * 2.0 : 5 + Math.sin(t * 3.6) * 4.0;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 38, 30, 10, 0, 0, Math.PI * 2); ctx.fill();

      // Crisp equipped chibi sprite
      if (sprite) {
        const sz = 104;
        ctx.drawImage(sprite, cx - sz / 2, cy - sz + 36 - lift, sz, sz);
      }

      // Signature front accent orbiters (matching equipped skin colors!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const a = t * 2.2 + (i * Math.PI * 2) / 3;
        const ox = cx + Math.cos(a) * 48;
        const oy = cy - 4 + Math.sin(a) * 18;
        ctx.fillStyle = i % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
        ctx.beginPath(); ctx.arc(ox, oy, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ox, oy, 1.5, 0, Math.PI * 2); ctx.fill();
      }

      // Dress-up sparkle burst when user changes outfit!
      if (this.lobbyBurstTimer > 0) {
        const prog = 1 - this.lobbyBurstTimer / 0.65;
        ctx.strokeStyle = skin.primaryColor;
        ctx.globalAlpha = (1 - prog) * 0.9;
        ctx.lineWidth = 3.5 * (1 - prog);
        ctx.beginPath(); ctx.arc(cx, cy - 6, 18 + prog * 68, 0, Math.PI * 2); ctx.stroke();
      }
      for (let i = this.lobbyBurstParticles.length - 1; i >= 0; i--) {
        const pt = this.lobbyBurstParticles[i];
        pt.life -= dt;
        if (pt.life <= 0) { this.lobbyBurstParticles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        ctx.globalAlpha = pt.life / pt.maxLife;
        ctx.fillStyle = pt.col;
        ctx.fillRect(pt.x - pt.size, pt.y - 1.1, pt.size * 2, 2.2);
        ctx.fillRect(pt.x - 1.1, pt.y - pt.size, 2.2, pt.size * 2);
      }
      ctx.restore();

      this.lobbyRaf = requestAnimationFrame(tick);
    };
    this.lobbyRaf = requestAnimationFrame(tick);
  }

  stopLobbyPreviewLoop() {
    this.lobbyRunning = false;
    if (this.lobbyRaf) {
      cancelAnimationFrame(this.lobbyRaf);
      this.lobbyRaf = null;
    }
  }

  showTitle() {
    this.game.stop();
    this.hud.show(false);
    this.hideAllOverlays();
    this.refreshCrystals();
    this.refreshTitleMeta();
    document.getElementById('screen-title').classList.remove('hidden');
    this.startTitleFxLoop();
  }

  showSelect() {
    this.hideAllOverlays();
    this.refreshCrystals();
    this.renderRoster();
    const chk = document.getElementById('chk-select-auto');
    if (chk) chk.checked = !!this.save.data.settings.autoAttack;
    document.getElementById('screen-select').classList.remove('hidden');
    this.startLobbyPreviewLoop();
  }

  renderRoster(triggerPop = false) {
    const selectedCharId = this.save.data.selectedChar || 'gpt';
    const selectedStageId = this.save.data.selectedStage || 'void';
    const selectedDiff = this.save.data.selectedDifficulty || 'normal';
    const ch = getCharacterById(selectedCharId);
    const activeOutfitId = this.save.data.selectedOutfits?.[ch.id] || 'default';
    const activeSkin = getCharacterOutfit(ch, activeOutfitId);
    const st = getStageById(selectedStageId);
    const meta = this.save.getMetaBonuses();

    // Dynamic full-viewport lobby backdrop & theme glow matching equipped outfit!
    const bgImg = document.getElementById('lobby-stage-bg');
    if (bgImg) bgImg.src = st.bg;
    const glow = document.getElementById('lobby-theme-glow');
    if (glow) {
      glow.style.background = `radial-gradient(circle at 22% 40%, ${activeSkin.glowColor.replace(/0\.\d+\)/, '0.32)')}, rgba(5, 9, 24, 0.90) 64%)`;
    }

    // Left Heroine Stage
    const stageEl = document.getElementById('heroine-stage');
    if (stageEl) {
      stageEl.style.borderColor = activeSkin.primaryColor;
      stageEl.style.boxShadow = `0 18px 46px rgba(0,0,0,0.6), 0 0 28px ${activeSkin.glowColor.replace(/0\.\d+\)/, '0.26)')}`;
    }
    const lgImg = document.getElementById('heroine-portrait-lg');
    if (lgImg) {
      lgImg.src = activeSkin.portrait;
      if (triggerPop) {
        lgImg.classList.remove('pop');
        void lgImg.offsetWidth;
        lgImg.classList.add('pop');
      }
    }
    const idxPill = document.getElementById('heroine-index-pill');
    if (idxPill) idxPill.textContent = `NO.${ch.index}`;
    const tagsEl = document.getElementById('heroine-role-tags');
    if (tagsEl) {
      tagsEl.innerHTML = (ch.roleTags || []).map((t) => `<span class="role-tag" style="border-color:${activeSkin.primaryColor}88;">${t}</span>`).join('');
    }
    const enEl = document.getElementById('heroine-en');
    if (enEl) { enEl.textContent = `${ch.enName} // ${activeSkin.name}`; enEl.style.color = activeSkin.primaryColor; }
    const nameEl = document.getElementById('heroine-name');
    if (nameEl) nameEl.textContent = ch.name;
    const tagEl = document.getElementById('heroine-tagline');
    if (tagEl) tagEl.textContent = ch.tagline;

    // 3-Outfit Wardrobe Dock
    const wardrobe = document.getElementById('lobby-wardrobe');
    if (wardrobe) {
      wardrobe.innerHTML = `
        <span class="outfit-label">👗 角色换装</span>
        <div class="outfit-pills">
          ${(ch.outfits || []).map((o) => `
            <button class="outfit-pill ${o.id === activeSkin.id ? 'active' : ''}" data-outfit="${o.id}" style="${o.id === activeSkin.id ? `border-color:${o.swatch}; box-shadow:0 0 12px ${o.glowColor};` : ''}">
              <span class="outfit-dot" style="background:${o.swatch}; color:${o.swatch};"></span>
              <span>${o.name}</span>
            </button>
          `).join('')}
        </div>
      `;
      wardrobe.querySelectorAll('.outfit-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playPickup(true);
          if (!this.save.data.selectedOutfits) this.save.data.selectedOutfits = {};
          this.save.data.selectedOutfits[ch.id] = btn.dataset.outfit;
          this.save.save();
          const newSkin = getCharacterOutfit(ch, btn.dataset.outfit);
          this.triggerOutfitSparkleBurst(newSkin.primaryColor, newSkin.secondaryColor);
          this.renderRoster(true);
        });
      });
    }

    // 5-Heroine Bottom Roster Strip
    const charBox = document.getElementById('char-roster');
    charBox.innerHTML = CHARACTERS.map((c) => {
      const skin = getCharacterOutfit(c, this.save.data.selectedOutfits?.[c.id] || 'default');
      const isAct = c.id === selectedCharId;
      return `
      <div class="char-tile ${isAct ? 'active' : ''}" data-char="${c.id}" style="${isAct ? `border-color:${skin.primaryColor}; box-shadow:0 0 18px ${skin.glowColor};` : ''}">
        <img src="${skin.portrait}" alt="${c.name}" />
        <span class="ct-idx">${c.index}</span>
        <span class="ct-name">${c.name.replace(/^[^ ]+ /, '')}</span>
      </div>
    `;
    }).join('');
    charBox.querySelectorAll('.char-tile').forEach((el) => {
      el.addEventListener('click', () => {
        this.audio.playUiClick();
        const cid = el.dataset.char;
        this.save.data.selectedChar = cid;
        const picked = getCharacterById(cid);
        this.save.data.selectedStage = picked.stageId;
        this.save.save();
        this.renderRoster(true);
      });
    });

    // Right Tactical Card (Visual Stat Bars + Interactive Tabs: Skills vs 5 Exclusive Cards)
    const hpVal = ch.stats.hp + meta.hpBonus;
    const atkVal = Math.round(ch.stats.atk * (1 + meta.atkMult));
    const critVal = Math.round((ch.stats.critRate + meta.critRate) * 100);
    const spdVal = Math.round(ch.stats.speed * (1 + meta.speedMult));
    const pct = (v, max) => Math.max(18, Math.min(100, Math.round((v / max) * 100)));

    const exclCards = UPGRADES.filter((u) => u.charId === ch.id);
    const tabBodyHtml = this.lobbyTab === 'cards'
      ? `
        <div class="exclusive-cards-grid">
          ${exclCards.map((u) => {
            const rm = RARITY_META[u.rarity] || RARITY_META.rare;
            return `
              <div class="excl-card-mini ${u.rarity === 'legendary' ? 'legendary' : ''}" style="border-color:${rm.border};">
                <div class="excl-head">
                  <span class="excl-title">${u.icon} ${u.name.replace(/^专属 · /, '')}</span>
                  <span class="excl-rar" style="color:${rm.color}; border:1px solid ${rm.border};">${rm.label}</span>
                </div>
                <div class="excl-desc">${u.desc}</div>
              </div>
            `;
          }).join('')}
        </div>
      `
      : `
        <div class="synergy-banner"><strong>🔗 核心技能联动</strong>${ch.synergy}</div>
        <div class="skill-card-grid">
          <div class="skill-card-item">
            <div class="skill-card-head">
              <div class="skill-card-title"><span class="skill-key-badge passive">被动</span>${ch.passive.name}</div>
              <span class="skill-cd-tag">${ch.resource.name}</span>
            </div>
            <div class="skill-card-desc">${ch.passive.desc}</div>
          </div>
          <div class="skill-card-item">
            <div class="skill-card-head">
              <div class="skill-card-title"><span class="skill-key-badge">Q</span>${ch.skills.q.fullName}</div>
              <span class="skill-cd-tag">CD ${ch.skills.q.cooldown}s</span>
            </div>
            <div class="skill-card-desc">${ch.skills.q.desc}</div>
          </div>
          <div class="skill-card-item">
            <div class="skill-card-head">
              <div class="skill-card-title"><span class="skill-key-badge">E</span>${ch.skills.e.fullName}</div>
              <span class="skill-cd-tag">CD ${ch.skills.e.cooldown}s</span>
            </div>
            <div class="skill-card-desc">${ch.skills.e.desc}</div>
          </div>
          <div class="skill-card-item">
            <div class="skill-card-head">
              <div class="skill-card-title"><span class="skill-key-badge ult">R</span>${ch.skills.r.fullName}</div>
              <span class="skill-cd-tag">CD ${ch.skills.r.cooldown}s</span>
            </div>
            <div class="skill-card-desc">${ch.skills.r.desc}</div>
          </div>
        </div>
      `;

    const detail = document.getElementById('char-detail-card');
    detail.innerHTML = `
      <div class="stat-bars-grid">
        <div class="stat-bar-card">
          <div class="stat-bar-head"><span>生命上限</span><strong>${hpVal}</strong></div>
          <div class="stat-meter"><div class="stat-meter-fill" style="width:${pct(hpVal, 220)}%; background:linear-gradient(90deg,#10b981,#34d399);"></div></div>
        </div>
        <div class="stat-bar-card">
          <div class="stat-bar-head"><span>基础攻击</span><strong>${atkVal}</strong></div>
          <div class="stat-meter"><div class="stat-meter-fill" style="width:${pct(atkVal, 42)}%; background:linear-gradient(90deg,#f59e0b,#fb7185);"></div></div>
        </div>
        <div class="stat-bar-card">
          <div class="stat-bar-head"><span>初始暴击</span><strong>${critVal}%</strong></div>
          <div class="stat-meter"><div class="stat-meter-fill" style="width:${pct(critVal, 38)}%; background:linear-gradient(90deg,#a855f7,#f472b6);"></div></div>
        </div>
        <div class="stat-bar-card">
          <div class="stat-bar-head"><span>移动速度</span><strong>${spdVal}</strong></div>
          <div class="stat-meter"><div class="stat-meter-fill" style="width:${pct(spdVal, 320)}%; background:linear-gradient(90deg,#0284c7,#38bdf8);"></div></div>
        </div>
      </div>

      <div class="tactical-tabs">
        <div class="tactical-tab-btns">
          <button class="tactical-tab-btn ${this.lobbyTab === 'skills' ? 'active' : ''}" data-tab="skills">⚔️ 技能与联动</button>
          <button class="tactical-tab-btn ${this.lobbyTab === 'cards' ? 'active' : ''}" data-tab="cards">✨ 专属肉鸽卡 (${exclCards.length})</button>
        </div>
        <span class="tactical-outfit-badge" style="border-color:${activeSkin.primaryColor}88; color:${activeSkin.primaryColor};">当前穿搭：${activeSkin.name}</span>
      </div>

      <div class="tactical-tab-body">${tabBodyHtml}</div>
    `;

    detail.querySelectorAll('.tactical-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.lobbyTab = btn.dataset.tab;
        this.renderRoster(false);
      });
    });

    // 5-Stage Panoramic Selector
    const bossLabel = document.getElementById('stage-boss-preview');
    if (bossLabel) bossLabel.textContent = `Boss：${st.boss.name} · ${'★'.repeat(st.difficulty)}`;

    const stageBox = document.getElementById('stage-roster');
    stageBox.innerHTML = STAGES.map((s) => `
      <div class="stage-tile ${s.id === selectedStageId ? 'active' : ''}" data-stage="${s.id}">
        <img src="${s.bg}" alt="${s.name}" />
        ${s.id === ch.stageId ? '<span class="st-home">本命</span>' : ''}
        <span class="st-diff">Lv.${s.difficulty}</span>
        <span class="st-label">${s.name}</span>
      </div>
    `).join('');
    stageBox.querySelectorAll('.stage-tile').forEach((el) => {
      el.addEventListener('click', () => {
        this.audio.playUiClick();
        this.save.data.selectedStage = el.dataset.stage;
        this.save.save();
        this.renderRoster(false);
      });
    });

    // Difficulty Pills
    const diffBox = document.getElementById('difficulty-row');
    if (diffBox) {
      const diffs = [
        { id: 'normal', label: '⚔️ 标准挑战', sub: '均衡爽快 · 结晶 1.0x' },
        { id: 'hard', label: '🔥 困难模式', sub: '敌血+18% · 结晶 1.35x' },
        { id: 'inferno', label: '💀 炼狱弹幕', sub: '敌血+55% · 结晶 1.8x' },
      ];
      diffBox.innerHTML = diffs.map((d) => `
        <button class="diff-btn ${d.id} ${d.id === selectedDiff ? 'active' : ''}" data-diff="${d.id}">
          ${d.label}<small>${d.sub}</small>
        </button>
      `).join('');
      diffBox.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playUiClick();
          this.save.data.selectedDifficulty = btn.dataset.diff;
          this.save.save();
          this.renderRoster(false);
        });
      });
    }
  }

  launchSelectedRun() {
    this.tryLockNativeLandscape?.();
    this.audio.unlock();
    this.audio.playSkill('e');
    this.hideAllOverlays();
    this.hud.show(true);
    this.hud.syncLayout(this.save.data.settings);
    const charId = this.save.data.selectedChar || 'gpt';
    const outfitId = this.save.data.selectedOutfits?.[charId] || 'default';
    this.game.startRun(
      charId,
      this.save.data.selectedStage,
      this.save.data.selectedDifficulty || 'normal',
      outfitId
    );
  }

  openCoop(prefillCode = '') {
    this.audio.playUiClick();
    const nickEl = document.getElementById('inp-coop-nick');
    if (nickEl && this.coop) nickEl.value = this.save.data.nickname || this.coop.nickname;
    const codeEl = document.getElementById('inp-coop-code');
    if (codeEl && prefillCode) codeEl.value = prefillCode.toUpperCase();
    this.showCoopError('');
    this.renderCoopRoom(this.coop ? this.coop.getRoomSnapshot() : { inRoom: false });
    document.getElementById('modal-coop').classList.remove('hidden');
  }

  setCoopStatus(text, online = false) {
    const pill = document.getElementById('coop-status-pill');
    if (!pill) return;
    pill.textContent = text;
    pill.classList.toggle('online', !!online);
  }

  showCoopError(msg) {
    const el = document.getElementById('coop-entry-error');
    if (!el) return;
    if (!msg) { el.classList.add('hidden'); el.textContent = ''; }
    else { el.textContent = msg; el.classList.remove('hidden'); }
  }

  renderCoopRoom(snap) {
    const entryView = document.getElementById('coop-entry-view');
    const roomView = document.getElementById('coop-room-view');
    if (!entryView || !roomView) return;

    if (!snap || !snap.inRoom) {
      entryView.classList.remove('hidden');
      roomView.classList.add('hidden');
      this.setCoopStatus('未连接', false);
      return;
    }

    entryView.classList.add('hidden');
    roomView.classList.remove('hidden');
    const modeLabel = snap.transportMode === 'p2p' ? '🟢 P2P 极速直连' : '🟡 国内中继已就绪';
    const pingLabel = snap.pingMs > 0 ? ` · ${snap.pingMs}ms` : '';
    this.setCoopStatus(`${modeLabel}${pingLabel}`, true);

    const codeEl = document.getElementById('coop-room-code');
    if (codeEl) codeEl.textContent = snap.roomCode;

    // 4-Slot Squad Grid
    const squadGrid = document.getElementById('coop-squad-grid');
    if (squadGrid) {
      const slots = [];
      for (let i = 0; i < 4; i++) {
        const m = snap.members[i];
        if (m) {
          const ch = getCharacterById(m.charId);
          const skin = getCharacterOutfit(ch, m.outfitId);
          const isMe = m.peerId === this.coop.myPeerId;
          slots.push(`
            <div class="coop-slot filled ${m.ready || m.isHost ? 'ready' : ''}">
              <img src="${skin.portrait}" alt="${m.name}" style="border-color:${skin.primaryColor};" />
              <div class="coop-slot-name">${m.name}${isMe ? ' (你)' : ''}</div>
              <div class="coop-slot-sub">${ch.name} · ${skin.name}</div>
              <span class="coop-slot-badge ${m.isHost ? 'host' : m.ready ? 'ready' : ''}">
                ${m.isHost ? '👑 房主' : m.ready ? '✅ 已准备' : '等待准备...'}
              </span>
            </div>
          `);
        } else {
          slots.push(`<div class="coop-slot empty"><span style="font-size:22px;">➕</span><small style="color:#94a3b8;">等待好友加入<br/>(发送邀请链接)</small></div>`);
        }
      }
      squadGrid.innerHTML = slots.join('');
    }

    // Inline Character & Outfit Picker for local player
    const myCharId = this.save.data.selectedChar || 'gpt';
    const myCh = getCharacterById(myCharId);
    const myOutfitId = this.save.data.selectedOutfits?.[myCharId] || 'default';

    const charPills = document.getElementById('coop-char-pills');
    if (charPills) {
      charPills.innerHTML = CHARACTERS.map((c) => `
        <button class="coop-mini-pill ${c.id === myCharId ? 'active' : ''}" data-cchar="${c.id}">${c.index} ${c.name.replace(/^[^ ]+ /, '')}</button>
      `).join('');
      charPills.querySelectorAll('[data-cchar]').forEach((b) => {
        b.addEventListener('click', () => {
          this.audio.playUiClick();
          const cid = b.dataset.cchar;
          const oid = this.save.data.selectedOutfits?.[cid] || 'default';
          this.coop.updateMySelection({ charId: cid, outfitId: oid });
        });
      });
    }

    const outfitPills = document.getElementById('coop-outfit-pills');
    if (outfitPills) {
      outfitPills.innerHTML = (myCh.outfits || []).map((o) => `
        <button class="coop-mini-pill ${o.id === myOutfitId ? 'active' : ''}" data-coutfit="${o.id}">👗 ${o.name}</button>
      `).join('');
      outfitPills.querySelectorAll('[data-coutfit]').forEach((b) => {
        b.addEventListener('click', () => {
          this.audio.playPickup(true);
          this.coop.updateMySelection({ outfitId: b.dataset.coutfit });
        });
      });
    }

    // Stage & Difficulty (editable by Host, visible to Guests)
    const hostHint = document.getElementById('coop-host-only-hint');
    if (hostHint) hostHint.textContent = snap.isHost ? '（房主可切换）' : '（由房主决定）';

    const stagePills = document.getElementById('coop-stage-pills');
    if (stagePills) {
      stagePills.innerHTML = STAGES.map((s) => `
        <button class="coop-mini-pill ${s.id === snap.stageId ? 'active' : ''}" data-cstage="${s.id}" ${snap.isHost ? '' : 'disabled'}>${s.name}</button>
      `).join('');
      if (snap.isHost) {
        stagePills.querySelectorAll('[data-cstage]').forEach((b) => {
          b.addEventListener('click', () => {
            this.audio.playUiClick();
            this.coop.setRoomConfig({ stageId: b.dataset.cstage });
          });
        });
      }
    }

    const diffPills = document.getElementById('coop-diff-pills');
    if (diffPills) {
      const diffs = [
        { id: 'normal', label: '⚔️ 标准' },
        { id: 'hard', label: '🔥 困难 1.35x' },
        { id: 'inferno', label: '💀 炼狱 1.8x' },
      ];
      diffPills.innerHTML = diffs.map((d) => `
        <button class="coop-mini-pill ${d.id === snap.difficultyId ? 'active' : ''}" data-cdiff="${d.id}" ${snap.isHost ? '' : 'disabled'}>${d.label}</button>
      `).join('');
      if (snap.isHost) {
        diffPills.querySelectorAll('[data-cdiff]').forEach((b) => {
          b.addEventListener('click', () => {
            this.audio.playUiClick();
            this.coop.setRoomConfig({ difficultyId: b.dataset.cdiff });
          });
        });
      }
    }

    // Footer buttons (Host starts, Guest toggles Ready)
    const btnReady = document.getElementById('btn-coop-ready');
    const btnStart = document.getElementById('btn-coop-start');
    if (btnStart) btnStart.classList.toggle('hidden', !snap.isHost);
    if (btnReady) {
      btnReady.classList.toggle('hidden', snap.isHost);
      const me = snap.members.find((m) => m.peerId === this.coop.myPeerId);
      btnReady.textContent = me?.ready ? '↩ 取消准备' : '✅ 准备就绪';
    }
  }

  launchCoopMatch(payload, isHost) {
    this.tryLockNativeLandscape?.();
    this.audio.unlock();
    this.audio.playSkill('r');
    this.hideAllOverlays();
    this.hud.show(true);
    this.hud.syncLayout(this.save.data.settings);
    if (isHost) this.game.startCoopHost(payload);
    else this.game.startCoopClient(payload);
  }

  renderBuildStrip(containerId, player) {
    const strip = document.getElementById(containerId);
    if (!strip || !player) return;
    const entries = Object.entries(player.upgradeStacks || {}).filter(([, v]) => v > 0);
    if (entries.length === 0) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }
    const chips = entries.map(([id, cnt]) => {
      const u = UPGRADES.find((item) => item.id === id);
      if (!u) return '';
      return `<span class="build-chip ${u.charId ? 'char-chip' : ''}" title="${u.desc}">${u.icon} ${u.name.replace(/^专属 · /, '')} <b>×${cnt}</b></span>`;
    }).join('');
    strip.innerHTML = `<span class="build-strip-label">当前构筑 (${entries.length})：</span>${chips}`;
    strip.classList.remove('hidden');
  }

  selectLevelUpChoice(idx) {
    if (!this.game || (this.game.state !== 'levelup' && !this.game._isChoosingUpgrade)) return;
    const item = this.currentLevelUpChoices[idx];
    if (!item) return;
    this.audio.playUiClick();
    document.getElementById('modal-levelup').classList.add('hidden');
    this.currentLevelUpChoices = [];
    this.game.applyUpgrade(item);
  }

  rerollLevelUpChoices() {
    if (!this.game || (this.game.state !== 'levelup' && !this.game._isChoosingUpgrade)) return;
    const p = this.game.player;
    if (!p || (p.rerolls || 0) <= 0) return;
    this.audio.playSkill('q');
    if (this.game.netMode === 'client') {
      this.game.requestCoopReroll();
      return;
    }
    p.rerolls -= 1;
    const prevIds = new Set(this.currentLevelUpChoices.map((c) => c.id));
    let fresh = rollUpgradeChoices(p, 3);
    for (let attempt = 0; attempt < 4; attempt++) {
      if (fresh.some((u) => !prevIds.has(u.id))) break;
      fresh = rollUpgradeChoices(p, 3);
    }
    this.showLevelUp(fresh, p, this.currentLevelUpSub);
  }

  showLevelUp(choices, player, customSubtitle = null) {
    this.currentLevelUpChoices = choices;
    this.currentLevelUpSub = customSubtitle;
    document.getElementById('levelup-sub').textContent =
      customSubtitle || `LV.${player.level} 达成 — 请选择 1 张肉鸽强化卡（含角色专属卡池）`;
    const box = document.getElementById('upgrade-cards');
    box.innerHTML = choices.map((u, idx) => {
      const rm = RARITY_META[u.rarity] || RARITY_META.common;
      const curStack = player.upgradeStacks[u.id] || 0;
      const isChar = !!u.charId;
      return `
        <div class="upgrade-card ${isChar ? 'char-exclusive' : ''}" data-idx="${idx}" style="border-color:${isChar && u.rarity !== 'legendary' ? 'rgba(251,191,36,0.78)' : rm.border}; background:${rm.bg};">
          <div class="uc-top">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="uc-key">${idx + 1}</span>
              <span class="uc-icon">${u.icon}</span>
            </div>
            <div class="uc-top-right">
              <span class="uc-tag ${isChar ? 'char-tag' : ''}">${u.tag || '通用'}</span>
              <span class="uc-rarity" style="color:${rm.color}; border:1px solid ${rm.border};">${rm.label}</span>
            </div>
          </div>
          <div class="uc-name">${u.name}</div>
          <div class="uc-desc">${u.desc}</div>
          <div class="uc-stack">
            <span>当前层数：${curStack} / ${u.maxStacks}</span>
            ${isChar ? '<span style="color:#fde047;">★ 角色专属流派</span>' : ''}
          </div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('.upgrade-card').forEach((card) => {
      card.addEventListener('click', () => this.selectLevelUpChoice(Number(card.dataset.idx)));
    });

    const rerolls = player.rerolls || 0;
    const rerollBtn = document.getElementById('btn-reroll-upgrades');
    const rerollCount = document.getElementById('reroll-count');
    if (rerollCount) rerollCount.textContent = String(rerolls);
    if (rerollBtn) rerollBtn.disabled = rerolls <= 0;

    this.renderBuildStrip('levelup-build-strip', player);
    document.getElementById('modal-levelup').classList.remove('hidden');
  }

  showPause() {
    if (this.game.state !== 'playing') return;
    this.game.pause();
    this.renderBuildStrip('pause-build-strip', this.game.player);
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
    const smartChk = document.getElementById('chk-fb-smart');
    if (smartChk) smartChk.checked = fb.smartShakeLimit !== false;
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
    this.previewVfx.triggerFeedback(fb, { heavy, crit: heavy, shake: heavy ? 7.5 : 0, hitstop: 0.036, vibrateMs: 24, priority: heavy ? 'event' : 'normal' });
    this.previewVfx.spawnHitSpark(340, 152, { color: heavy ? '#fde047' : '#38bdf8', secondary: '#ffffff', crit: heavy, heavy });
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
      body.innerHTML = `<div class="compendium-grid">${CHARACTERS.map((c) => {
        const exclusive = UPGRADES.filter((u) => u.charId === c.id);
        return `
        <div class="comp-char-box">
          <img src="${c.portrait}" alt="${c.name}" />
          <div>
            <h3 style="font-size:16px;">${c.index} / ${c.name} <span style="font-size:12px;color:#38bdf8;">${c.outfit}</span></h3>
            <p style="font-size:12px;color:#cbd5e1;margin-top:2px;">${c.tagline}</p>
            <p style="font-size:11px;color:#fde047;margin-top:3px;font-weight:700;">🔗 技能联动：${c.synergy}</p>
            <div class="comp-skills-grid">
              <div class="comp-skill-mini"><strong>被动 · ${c.passive.name}</strong>${c.passive.desc}</div>
              <div class="comp-skill-mini"><strong>Q · ${c.skills.q.fullName}</strong>${c.skills.q.desc}</div>
              <div class="comp-skill-mini"><strong>E · ${c.skills.e.fullName}</strong>${c.skills.e.desc}</div>
              <div class="comp-skill-mini"><strong>R · ${c.skills.r.fullName}</strong>${c.skills.r.desc}</div>
            </div>
            <div class="comp-char-cards">
              ${exclusive.map((u) => `<span class="comp-card-pill" title="${u.desc}">${u.icon} ${u.name.replace(/^专属 · /, '')}</span>`).join('')}
            </div>
          </div>
        </div>
      `;
      }).join('')}</div>`;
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

    document.getElementById('btn-quick-deploy')?.addEventListener('click', () => {
      this.launchSelectedRun();
    });

    // Co-op Lobby bindings
    const openCoopFn = () => this.openCoop();
    document.getElementById('btn-open-coop')?.addEventListener('click', openCoopFn);
    document.getElementById('btn-nav-coop')?.addEventListener('click', openCoopFn);
    document.getElementById('btn-coop-close')?.addEventListener('click', () => {
      this.audio.playUiClick();
      if (this.coop?.inRoom && !this.coop.inGame) this.coop.leave();
      document.getElementById('modal-coop').classList.add('hidden');
    });
    document.getElementById('btn-coop-create')?.addEventListener('click', async () => {
      if (!this.coop) return;
      this.audio.playUiClick();
      this.showCoopError('');
      const nick = document.getElementById('inp-coop-nick')?.value;
      this.coop.setNickname(nick);
      try {
        await this.coop.createRoom();
      } catch (err) {
        this.showCoopError(err?.message || '创建房间失败，请重试');
      }
    });
    document.getElementById('btn-coop-join')?.addEventListener('click', async () => {
      if (!this.coop) return;
      this.audio.playUiClick();
      this.showCoopError('');
      const nick = document.getElementById('inp-coop-nick')?.value;
      const code = document.getElementById('inp-coop-code')?.value;
      this.coop.setNickname(nick);
      try {
        await this.coop.joinRoom(code);
      } catch (err) {
        this.showCoopError(err?.message || '加入房间失败，请核对房间码');
      }
    });
    document.getElementById('btn-coop-copy')?.addEventListener('click', async () => {
      if (!this.coop) return;
      this.audio.playPickup(true);
      const url = this.coop.getInviteUrl();
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        const tmp = document.createElement('input');
        tmp.value = url;
        document.body.appendChild(tmp);
        tmp.select();
        try { document.execCommand('copy'); } catch {}
        tmp.remove();
      }
      const toast = document.getElementById('coop-copy-toast');
      if (toast) {
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 2600);
      }
    });
    document.getElementById('btn-coop-leave')?.addEventListener('click', () => {
      this.audio.playUiClick();
      this.coop?.leave();
    });
    document.getElementById('btn-coop-ready')?.addEventListener('click', () => {
      if (!this.coop) return;
      this.audio.playPickup(true);
      const me = this.coop.members.find((m) => m.peerId === this.coop.myPeerId);
      this.coop.updateMySelection({ ready: !(me?.ready) });
    });
    document.getElementById('btn-coop-start')?.addEventListener('click', () => {
      this.coop?.startCoopMatch();
    });

    document.getElementById('btn-select-shop')?.addEventListener('click', () => {
      this.returnToSelect = true;
      this.openMeta('shop');
    });

    document.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.returnToSelect = false;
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
      this.refreshCrystals();
      if (this.returnToSelect) {
        this.returnToSelect = false;
        this.renderRoster(false);
      }
    });

    // Keyboard ergonomics inside Full-Viewport Character Select Lobby (←/→ switch, Enter deploy, Esc back)
    window.addEventListener('keydown', (e) => {
      const sel = document.getElementById('screen-select');
      const metaOpen = !document.getElementById('modal-meta')?.classList.contains('hidden');
      const setOpen = !document.getElementById('modal-settings')?.classList.contains('hidden');
      if (!sel || sel.classList.contains('hidden') || metaOpen || setOpen) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        const dir = (e.code === 'ArrowRight' || e.code === 'KeyD') ? 1 : -1;
        const curIdx = CHARACTERS.findIndex((c) => c.id === (this.save.data.selectedChar || 'gpt'));
        const next = CHARACTERS[(curIdx + dir + CHARACTERS.length) % CHARACTERS.length];
        this.audio.playUiClick();
        this.save.data.selectedChar = next.id;
        this.save.data.selectedStage = next.stageId;
        this.save.save();
        this.renderRoster(true);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        this.launchSelectedRun();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.audio.playUiClick();
        this.showTitle();
      }
    });

    document.getElementById('chk-select-auto').addEventListener('change', (e) => {
      this.save.data.settings.autoAttack = e.target.checked;
      this.save.save();
    });

    document.getElementById('btn-launch-run').addEventListener('click', () => this.launchSelectedRun());
    document.getElementById('btn-reroll-upgrades')?.addEventListener('click', () => this.rerollLevelUpChoices());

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
      if (this.game.netMode !== 'solo') {
        this.coop?.leave();
        this.showTitle();
        return;
      }
      this.game.endRun(false);
    });

    // Game Over buttons
    document.getElementById('btn-go-retry').addEventListener('click', () => {
      if (this.game.netMode !== 'solo') {
        this.coop?.leave();
        this.showTitle();
        this.openCoop();
        return;
      }
      this.launchSelectedRun();
    });
    document.getElementById('btn-go-title').addEventListener('click', () => {
      if (this.coop?.inRoom) this.coop.leave();
      this.showTitle();
    });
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
    if (document.getElementById('chk-fb-smart')) {
      bindChk('chk-fb-smart', (v) => { this.save.data.settings.feedback.smartShakeLimit = v; });
    }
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
