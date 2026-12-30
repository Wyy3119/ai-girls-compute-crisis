import { CHARACTERS } from '../data/characters.js?v=15';
import { STAGES } from '../data/stages.js?v=19';

export class AssetStore {
  constructor() {
    this.images = new Map();
    this.sources = new Map();
    this.pending = new Map();
    this.loaded = false;
    this._registerSources();
  }

  _registerSources() {
    this.sources.set('title', './assets/title-key-art.jpg?v=19');
    for (const ch of CHARACTERS) {
      this.sources.set(`portrait:${ch.id}`, ch.portrait);
      this.sources.set(`sprite:${ch.id}`, ch.sprite);
      for (const o of ch.outfits || []) {
        this.sources.set(`portrait:${ch.id}:${o.id}`, o.portrait);
        this.sources.set(`sprite:${ch.id}:${o.id}`, o.sprite);
      }
    }
    for (const st of STAGES) {
      this.sources.set(`stage:${st.id}`, st.bg);
    }
  }

  loadImage(key, src, retries = 2) {
    const existing = this.images.get(key);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      return Promise.resolve(existing);
    }
    if (this.pending.has(key)) return this.pending.get(key);

    const p = new Promise((resolve) => {
      const attempt = (left, url = src) => {
        const img = new Image();
        const finish = () => {
          if (img.naturalWidth > 0) {
            this.images.set(key, img);
            this.pending.delete(key);
            resolve(img);
          } else if (left > 0) {
            const bust = src + (src.includes('?') ? '&' : '?') + 'r=' + left;
            setTimeout(() => attempt(left - 1, bust), 350);
          } else {
            this.pending.delete(key);
            resolve(null);
          }
        };
        img.onload = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(finish, finish);
          } else {
            finish();
          }
        };
        img.onerror = () => {
          if (left > 0) {
            const bust = src + (src.includes('?') ? '&' : '?') + 'r=' + left;
            setTimeout(() => attempt(left - 1, bust), 400);
          } else {
            this.pending.delete(key);
            resolve(null);
          }
        };
        img.src = url;
      };
      attempt(retries, src);
    });
    this.pending.set(key, p);
    return p;
  }

  ensureLoaded(key) {
    const src = this.sources.get(key);
    if (!src) return Promise.resolve(null);
    return this.loadImage(key, src, 2);
  }

  async preloadAll() {
    // Priority Phase 1: Load all 5 default chibi sprites FIRST (~350KB total) so characters ALWAYS appear immediately on mobile!
    const coreSprites = CHARACTERS.map((ch) => this.ensureLoaded(`sprite:${ch.id}`));
    await Promise.all(coreSprites);
    this.loaded = true;

    // Phase 2 (background, non-blocking): Warm up lightweight compressed stages + default portraits
    const bgTasks = [
      this.ensureLoaded('title'),
      ...STAGES.map((st) => this.ensureLoaded(`stage:${st.id}`)),
      ...CHARACTERS.map((ch) => this.ensureLoaded(`portrait:${ch.id}`)),
    ];
    Promise.all(bgTasks).catch(() => {});
  }

  get(key) {
    const img = this.images.get(key);
    if (img && img.complete && img.naturalWidth > 0) return img;
    // Automatically trigger on-demand load with retry if requested before warm-up finished!
    if (this.sources.has(key) && !this.pending.has(key)) {
      this.ensureLoaded(key);
    }
    return null;
  }
}
