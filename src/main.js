import { SaveManager } from './engine/storage.js?v=34';
import { SoundEngine } from './engine/audio.js?v=35';
import { AssetStore } from './engine/assets.js?v=24';
import { InputController } from './engine/input.js?v=24';
import { GameEngine } from './engine/game.js?v=34';
import { CoopManager } from './engine/coop.js?v=22';
import { HudController } from './ui/hud.js?v=24';
import { ScreenManager } from './ui/screens.js?v=34';

// Compatibility polyfill for older mobile Safari / Android WebView / WeChat browsers lacking Canvas roundRect
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function roundRectPolyfill(x, y, w, h, radii = 0) {
    const r = Math.max(0, Math.min(Array.isArray(radii) ? radii[0] : radii, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r);
    this.lineTo(x + w, y + h - r);
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.lineTo(x + r, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r);
    this.lineTo(x, y + r);
    this.quadraticCurveTo(x, y, x + r, y);
    this.closePath();
    return this;
  };
}

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const save = new SaveManager();
  const audio = new SoundEngine(save);
  const assets = new AssetStore();
  const hud = new HudController();

  let screens = null;
  let game = null;
  let coop = null;

  const input = new InputController(canvas, {
    isPlaying: () => game && game.state === 'playing',
    isLevelUp: () => game && (game.state === 'levelup' || game._isChoosingUpgrade),
    onPickUpgrade: (idx) => screens && screens.selectLevelUpChoice(idx),
    onRerollUpgrade: () => screens && screens.rerollLevelUpChoices(),
    onSkill: (slot) => game && game.triggerSkill(slot),
    onDash: () => game && game.triggerDash(),
    onMarket: () => screens && screens.openBlackMarket?.(),
    onToggleAuto: () => {
      save.data.settings.autoAttack = !save.data.settings.autoAttack;
      save.save();
      hud.syncLayout(save.data.settings);
    },
    onPause: () => {
      if (game && game.state === 'playing' && screens) screens.showPause();
    },
  });

  game = new GameEngine({
    canvas,
    assets,
    audio,
    save,
    input,
    callbacks: {
      onHudUpdate: (g) => hud.update(g),
      onLevelUp: (choices, player, customSub) => screens && screens.showLevelUp(choices, player, customSub),
      onGameOver: (payload) => screens && screens.showGameOver(payload),
    },
  });

  coop = new CoopManager({
    save,
    game,
    callbacks: {
      onStatus: (text) => screens && screens.setCoopStatus(text, coop.net.connected),
      onPing: () => screens && screens.renderCoopRoom(coop.getRoomSnapshot()),
      onRoomUpdate: (snap) => screens && screens.renderCoopRoom(snap),
      onError: (msg) => screens && screens.showCoopError(msg),
      onMatchStart: (payload, isHost) => screens && screens.launchCoopMatch(payload, isHost),
      onHostLeftMidGame: () => {
        if (screens) {
          screens.showTitle();
          screens.openCoop();
          screens.showCoopError('房主已离开，联机战局已结束');
        }
      },
    },
  });
  game.setCoop(coop);

  screens = new ScreenManager({ save, audio, assets, game, hud, coop });

  // Reliably unlock & auto-resume Web Audio on any user gesture or app/tab return (fixes iOS/Safari/Chrome silent suspension!)
  const ensureAudio = () => {
    if (!audio.ctx || audio.ctx.state !== 'running') {
      audio.unlock();
    }
  };
  window.addEventListener('pointerdown', ensureAudio, { passive: true });
  window.addEventListener('touchend', ensureAudio, { passive: true });
  window.addEventListener('click', ensureAudio, { passive: true });
  window.addEventListener('keydown', ensureAudio, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ensureAudio();
  });

  await assets.preloadAll();
  screens.showTitle();

  // Auto-open Co-op Lobby pre-filled when opening a friend's invite link (?room=XXXXXX)!
  try {
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    if (inviteRoom && inviteRoom.trim().length >= 4) {
      screens.openCoop(inviteRoom.trim());
    }
  } catch {}
}

bootstrap();
