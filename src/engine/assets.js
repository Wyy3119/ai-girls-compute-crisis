import { CHARACTERS } from '../data/characters.js?v=15';
import { STAGES } from '../data/stages.js';

export class AssetStore {
  constructor() {
    this.images = new Map();
    this.loaded = false;
  }

  loadImage(key, src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        resolve(true);
      };
      img.onerror = () => {
        resolve(false);
      };
      img.src = src;
    });
  }

  async preloadAll() {
    const tasks = [this.loadImage('title', './assets/title-key-art.png?v=2')];
    for (const ch of CHARACTERS) {
      tasks.push(this.loadImage(`portrait:${ch.id}`, ch.portrait));
      tasks.push(this.loadImage(`sprite:${ch.id}`, ch.sprite));
      for (const o of ch.outfits || []) {
        tasks.push(this.loadImage(`portrait:${ch.id}:${o.id}`, o.portrait));
        tasks.push(this.loadImage(`sprite:${ch.id}:${o.id}`, o.sprite));
      }
    }
    for (const st of STAGES) {
      tasks.push(this.loadImage(`stage:${st.id}`, st.bg));
    }
    await Promise.all(tasks);
    this.loaded = true;
  }

  get(key) {
    return this.images.get(key) || null;
  }
}
