import { SaveManager } from './engine/storage.js?v=13';
import { SoundEngine } from './engine/audio.js';
import { AssetStore } from './engine/assets.js?v=15';
import { InputController } from './engine/input.js?v=10';
import { GameEngine } from './engine/game.js?v=15';
import { HudController } from './ui/hud.js?v=13';
import { ScreenManager } from './ui/screens.js?v=15';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const save = new SaveManager();
  const audio = new SoundEngine(save);
  const assets = new AssetStore();
  const hud = new HudController();

  let screens = null;
  let game = null;

  const input = new InputController(canvas, {
    isPlaying: () => game && game.state === 'playing',
    isLevelUp: () => game && game.state === 'levelup',
    onPickUpgrade: (idx) => screens && screens.selectLevelUpChoice(idx),
    onRerollUpgrade: () => screens && screens.rerollLevelUpChoices(),
    onSkill: (slot) => game && game.triggerSkill(slot),
    onDash: () => game && game.triggerDash(),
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

  screens = new ScreenManager({ save, audio, assets, game, hud });

  // Unlock Web Audio cleanly on first pointer/key gesture
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce);
  window.addEventListener('keydown', unlockOnce);

  await assets.preloadAll();
  screens.showTitle();
}

bootstrap();
