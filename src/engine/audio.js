/**
 * Lush Anime-Style Web Audio Soundtrack & VOICEVOX Japanese Seiyuu Voice Engine
 * - Warm Blue-Archive / Future-Bass synth aesthetics: velvety Rhodes chords, crystalline bell plucks,
 *   warm sub-bass, real Web Audio feedback-delay echo bus, and soft non-fatiguing drums (ZERO harsh square/saw buzz!)
 * - Dynamic transition to dramatic minor-key Boss Battle Theme during Boss Arena Lockdown
 * - Plays authentic VOICEVOX Japanese anime seiyuu MP3 clips (assets/voices/*.mp3) with silky BGM ducking!
 */

const STAGE_TRACKS = {
  void: {
    bpm: 126,
    chords: [
      [220.0, 261.63, 329.63, 392.0],   // Am7
      [174.61, 220.0, 261.63, 329.63],  // Fmaj7
      [196.0, 246.94, 293.66, 392.0],   // G6
      [164.81, 246.94, 293.66, 329.63], // Em7
    ],
    bass: [110, 110, 110, 130.81, 87.31, 87.31, 98, 98, 98, 98, 123.47, 98, 82.41, 82.41, 98, 110],
    melody: [
      659.25, 0, 587.33, 0, 523.25, 0, 587.33, 659.25,
      783.99, 0, 659.25, 0, 523.25, 0, 0, 0,
      587.33, 0, 659.25, 0, 783.99, 0, 880.0, 783.99,
      659.25, 0, 587.33, 523.25, 587.33, 0, 0, 0,
    ],
  },
  deepsea: {
    bpm: 122,
    chords: [
      [196.0, 246.94, 293.66, 369.99],  // Gmaj7
      [164.81, 196.0, 246.94, 293.66],  // Em7
      [261.63, 329.63, 392.0, 493.88],  // Cmaj7
      [293.66, 369.99, 440.0, 523.25],  // D7
    ],
    bass: [98, 98, 123.47, 98, 82.41, 82.41, 98, 82.41, 130.81, 130.81, 98, 130.81, 146.83, 146.83, 110, 146.83],
    melody: [
      587.33, 0, 739.99, 0, 783.99, 0, 739.99, 587.33,
      659.25, 0, 587.33, 0, 493.88, 0, 0, 0,
      523.25, 0, 659.25, 0, 783.99, 0, 739.99, 659.25,
      587.33, 0, 493.88, 0, 440.0, 0, 0, 0,
    ],
  },
  city: {
    bpm: 128,
    chords: [
      [246.94, 293.66, 369.99, 440.0],  // Bm7
      [196.0, 246.94, 293.66, 369.99],  // Gmaj7
      [220.0, 277.18, 329.63, 392.0],   // A7
      [185.0, 220.0, 277.18, 329.63],   // F#m7
    ],
    bass: [123.47, 123.47, 146.83, 123.47, 98, 98, 123.47, 98, 110, 110, 138.59, 110, 92.5, 92.5, 110, 123.47],
    melody: [
      739.99, 0, 659.25, 0, 587.33, 0, 659.25, 739.99,
      880.0, 0, 739.99, 0, 587.33, 0, 0, 0,
      659.25, 0, 739.99, 0, 880.0, 0, 987.77, 880.0,
      739.99, 0, 659.25, 587.33, 554.37, 0, 0, 0,
    ],
  },
  server: {
    bpm: 132,
    chords: [
      [164.81, 196.0, 246.94, 293.66],  // Em7
      [261.63, 329.63, 392.0, 493.88],  // Cmaj7
      [220.0, 261.63, 329.63, 392.0],   // Am7
      [246.94, 293.66, 369.99, 440.0],  // Bm7
    ],
    bass: [82.41, 82.41, 98, 82.41, 130.81, 130.81, 98, 130.81, 110, 110, 130.81, 110, 123.47, 123.47, 98, 110],
    melody: [
      659.25, 0, 739.99, 0, 783.99, 0, 659.25, 587.33,
      523.25, 0, 587.33, 0, 659.25, 0, 0, 0,
      783.99, 0, 880.0, 0, 987.77, 0, 880.0, 783.99,
      739.99, 0, 659.25, 0, 587.33, 0, 0, 0,
    ],
  },
  forest: {
    bpm: 124,
    chords: [
      [261.63, 329.63, 392.0, 493.88],  // Cmaj7
      [220.0, 261.63, 329.63, 392.0],   // Am7
      [174.61, 220.0, 261.63, 329.63],  // Fmaj7
      [196.0, 246.94, 293.66, 392.0],   // G6
    ],
    bass: [130.81, 130.81, 98, 130.81, 110, 110, 130.81, 110, 87.31, 87.31, 110, 87.31, 98, 98, 123.47, 130.81],
    melody: [
      523.25, 0, 659.25, 0, 783.99, 0, 880.0, 783.99,
      659.25, 0, 587.33, 0, 523.25, 0, 0, 0,
      659.25, 0, 783.99, 0, 1046.5, 0, 880.0, 783.99,
      659.25, 0, 587.33, 523.25, 587.33, 0, 0, 0,
    ],
  },
};

// Dramatic, melodic, lush Minor-Key Boss Duel Soundtrack (intense yet silky & pleasant!)
const BOSS_TRACK = {
  bpm: 148,
  chords: [
    [220.0, 261.63, 329.63, 440.0],   // Am
    [174.61, 220.0, 261.63, 349.23],  // F
    [146.83, 174.61, 220.0, 293.66],  // Dm
    [164.81, 207.65, 246.94, 329.63], // E7
  ],
  bass: [110, 110, 164.81, 110, 87.31, 87.31, 130.81, 87.31, 73.42, 73.42, 110, 73.42, 82.41, 82.41, 123.47, 164.81],
  melody: [
    880.0, 0, 783.99, 880.0, 1046.5, 0, 880.0, 783.99,
    698.46, 0, 659.25, 698.46, 880.0, 0, 698.46, 0,
    587.33, 0, 659.25, 698.46, 880.0, 0, 698.46, 587.33,
    659.25, 0, 830.61, 987.77, 880.0, 0, 0, 0,
  ],
};

export class SoundEngine {
  constructor(saveManager) {
    this.save = saveManager;
    this.ctx = null;
    this.master = null;
    this.bgmBus = null;
    this.echoSend = null;
    this.sfxBus = null;
    this.noiseBuffer = null;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.nextNoteTime = 0;
    this.currentStage = 'void';
    this.bgmPlaying = false;
    this.bossMode = false;
    this.lastHitTime = 0;
    this.lastShootTime = 0;

    // VOICEVOX Japanese anime seiyuu MP3 cache & silky BGM ducking
    this.voiceCache = new Map();
    this.currentVoiceAudio = null;
    this._duckTimer = null;
    this._lastVoiceAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 22;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.18;
      comp.connect(this.ctx.destination);
      this.master = comp;

      // Warm BGM Bus with gentle hi-shelf taming so music ALWAYS feels smooth & lush
      const bgmTone = this.ctx.createBiquadFilter();
      bgmTone.type = 'lowpass';
      bgmTone.frequency.value = 3600;
      bgmTone.connect(this.master);

      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = 1.0;
      this.bgmBus.connect(bgmTone);

      // Silky Feedback-Delay Echo Bus (gives Blue-Archive studio depth to chimes & piano!)
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.23;
      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1650;
      const fbGain = this.ctx.createGain();
      fbGain.gain.value = 0.26;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.34;
      delay.connect(echoFilter);
      echoFilter.connect(fbGain);
      fbGain.connect(delay);
      echoFilter.connect(wetGain);
      wetGain.connect(this.bgmBus);
      this.echoSend = delay;

      // Soft-filtered SFX bus (prevents harsh metallic spikes)
      const sfxTone = this.ctx.createBiquadFilter();
      sfxTone.type = 'lowpass';
      sfxTone.frequency.value = 4800;
      sfxTone.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;
      this.sfxBus.connect(sfxTone);

      // Shared soft noise buffer
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
      try {
        const b = this.ctx.createBuffer(1, 1, 22050);
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.ctx.destination);
        s.start(0);
      } catch {}
    }
  }

  get sfxGain() {
    return (this.save.data.settings.sfxVolume ?? 72) / 100;
  }

  get bgmGain() {
    return (this.save.data.settings.bgmVolume ?? 66) / 100;
  }

  get voiceGain() {
    return (this.save.data.settings.voiceVolume ?? 90) / 100;
  }

  _duckBgm(active) {
    if (!this.ctx || !this.bgmBus) return;
    const now = this.ctx.currentTime;
    const target = active ? 0.34 : 1.0;
    try {
      this.bgmBus.gain.cancelScheduledValues(now);
      this.bgmBus.gain.setTargetAtTime(target, now, active ? 0.05 : 0.22);
    } catch {}
  }

  /**
   * Play authentic Japanese VOICEVOX anime seiyuu voice clip (assets/voices/<clipId>.mp3)
   */
  playVoice(clipId, { priority = false } = {}) {
    if (!clipId || this.voiceGain <= 0.02) return;
    const now = performance.now();
    if (!priority && now - this._lastVoiceAt < 2600) return;
    this._lastVoiceAt = now;
    this.unlock();

    try {
      if (this.currentVoiceAudio) {
        this.currentVoiceAudio.pause();
        this.currentVoiceAudio.currentTime = 0;
      }
      let audio = this.voiceCache.get(clipId);
      if (!audio) {
        audio = new Audio(`./assets/voices/${clipId}.mp3?v=35`);
        audio.preload = 'auto';
        audio.playsInline = true;
        this.voiceCache.set(clipId, audio);
      }
      audio.volume = Math.max(0, Math.min(1, this.voiceGain));
      if (audio.readyState >= 1) {
        try { audio.currentTime = 0; } catch {}
      }
      this.currentVoiceAudio = audio;

      const restore = () => {
        clearTimeout(this._duckTimer);
        this._duckBgm(false);
      };
      audio.onended = restore;
      audio.onerror = () => {
        this.voiceCache.delete(clipId);
        restore();
      };

      this._duckBgm(true);
      clearTimeout(this._duckTimer);
      this._duckTimer = setTimeout(restore, 7000);
      const pr = audio.play();
      if (pr && pr.catch) pr.catch(restore);
    } catch {
      this._duckBgm(false);
    }
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.12, gain = 0.16, delay = 0, attack = 0.008, cutoff = null, bus = null }) {
    if (!this.ctx || this.sfxGain <= 0.01) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    const peak = Math.max(0.0001, gain * this.sfxGain);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const dest = bus || this.sfxBus || this.ctx.destination;
    if (cutoff) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(cutoff, now);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  playNoise({ duration = 0.1, gain = 0.12, filterFreq = 1600, delay = 0, filterType = 'bandpass', bus = null }) {
    if (!this.ctx || !this.noiseBuffer || this.sfxGain <= 0.01) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    const peak = Math.max(0.0001, gain * this.sfxGain);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus || this.sfxBus || this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playUiClick() {
    this.unlock();
    this.playTone({ freq: 880, endFreq: 1174.66, type: 'sine', duration: 0.065, gain: 0.11 });
  }

  playShoot(charId) {
    this.unlock();
    // Ultra-clean, subtle rhythmic pluck (rate-limited so auto-attack NEVER sounds annoying!)
    const now = performance.now();
    if (now - this.lastShootTime < 82) return;
    this.lastShootTime = now;
    if (charId === 'gpt') {
      this.playTone({ freq: 740, endFreq: 520, type: 'sine', duration: 0.055, gain: 0.045 });
    } else if (charId === 'deepseek') {
      this.playTone({ freq: 580, endFreq: 840, type: 'sine', duration: 0.06, gain: 0.045 });
    } else if (charId === 'gemini') {
      this.playTone({ freq: 980, endFreq: 660, type: 'triangle', duration: 0.05, gain: 0.04, cutoff: 2000 });
    } else if (charId === 'grok') {
      this.playTone({ freq: 340, endFreq: 190, type: 'triangle', duration: 0.065, gain: 0.055, cutoff: 1400 });
    } else {
      this.playTone({ freq: 820, endFreq: 1120, type: 'sine', duration: 0.06, gain: 0.045 });
    }
  }

  playHit(isCrit = false, isHeavy = false) {
    if (!this.ctx) return;
    const now = performance.now();
    if (!isCrit && !isHeavy && now - this.lastHitTime < 55) return;
    this.lastHitTime = now;
    if (isCrit || isHeavy) {
      // Soft punchy sub-thud + crystalline anime crit sparkle (zero harsh square buzz!)
      this.playTone({ freq: 175, endFreq: 62, type: 'sine', duration: 0.10, gain: 0.14 });
      this.playTone({ freq: 1318.5, endFreq: 1760, type: 'sine', duration: 0.09, gain: 0.085 });
      this.playNoise({ duration: 0.055, gain: 0.06, filterFreq: 2600 });
    } else {
      this.playTone({ freq: 260 + Math.random() * 55, endFreq: 130, type: 'sine', duration: 0.048, gain: 0.055 });
    }
  }

  playDash() {
    this.unlock();
    this.playNoise({ duration: 0.11, gain: 0.085, filterFreq: 2200 });
    this.playTone({ freq: 440, endFreq: 880, type: 'sine', duration: 0.10, gain: 0.085 });
  }

  playPerfectDodge() {
    this.unlock();
    // Silky crystalline time-warp bell chime + deep warm sub-drop!
    this.playTone({ freq: 1567.98, endFreq: 2093.0, type: 'sine', duration: 0.24, gain: 0.16 });
    this.playTone({ freq: 1046.5, endFreq: 1567.98, type: 'triangle', duration: 0.26, gain: 0.11, delay: 0.03, cutoff: 2600 });
    this.playTone({ freq: 150, endFreq: 48, type: 'sine', duration: 0.28, gain: 0.20 });
  }

  playArenaLock() {
    this.unlock();
    // Deep dramatic resonant barrier seal (cinematic sub-boom + harmonic shimmer)
    this.playTone({ freq: 110, endFreq: 38, type: 'sine', duration: 0.55, gain: 0.26 });
    this.playTone({ freq: 220, endFreq: 110, type: 'triangle', duration: 0.42, gain: 0.14, cutoff: 700 });
    this.playNoise({ duration: 0.26, gain: 0.12, filterFreq: 520, filterType: 'lowpass' });
  }

  playSkill(slot = 'q') {
    this.unlock();
    if (slot === 'q') {
      this.playTone({ freq: 587.33, endFreq: 1174.66, type: 'triangle', duration: 0.15, gain: 0.12, cutoff: 2400 });
      this.playTone({ freq: 880, endFreq: 1318.5, type: 'sine', duration: 0.13, gain: 0.09, delay: 0.02 });
    } else if (slot === 'e') {
      this.playTone({ freq: 392.0, endFreq: 783.99, type: 'sine', duration: 0.22, gain: 0.13 });
      this.playTone({ freq: 587.33, endFreq: 1174.66, type: 'triangle', duration: 0.22, gain: 0.10, delay: 0.04, cutoff: 2400 });
    } else {
      // Ultimate R: Warm epic anime chord bloom!
      this.playTone({ freq: 130.81, endFreq: 65.41, type: 'sine', duration: 0.48, gain: 0.22 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone({ freq: f, type: 'sine', duration: 0.45, gain: 0.12, delay: i * 0.045 });
        this.playTone({ freq: f * 0.5, type: 'triangle', duration: 0.42, gain: 0.08, delay: i * 0.045, cutoff: 1800 });
      });
    }
  }

  playShieldBreak() {
    this.unlock();
    this.playTone({ freq: 150, endFreq: 46, type: 'sine', duration: 0.36, gain: 0.24 });
    this.playNoise({ duration: 0.20, gain: 0.13, filterFreq: 3400 });
    [659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.30, gain: 0.12, delay: 0.03 + i * 0.04 });
    });
  }

  playEvolution() {
    this.unlock();
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.38, gain: 0.13, delay: i * 0.05 });
    });
  }

  playAirdropComplete() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.28, gain: 0.13, delay: i * 0.055 });
    });
  }

  playEmotePing() {
    this.unlock();
    this.playTone({ freq: 987.77, endFreq: 1318.5, type: 'sine', duration: 0.09, gain: 0.11 });
    this.playTone({ freq: 1318.5, endFreq: 1567.98, type: 'sine', duration: 0.11, gain: 0.10, delay: 0.06 });
  }

  playParry() {
    this.unlock();
    this.playTone({ freq: 1174.66, endFreq: 2349.32, type: 'sine', duration: 0.20, gain: 0.16 });
    this.playTone({ freq: 880, endFreq: 1760, type: 'triangle', duration: 0.22, gain: 0.11, delay: 0.03, cutoff: 2800 });
  }

  playPickup(isGold = false) {
    if (!this.ctx) return;
    this.playTone({
      freq: isGold ? 1046.5 : 783.99,
      endFreq: isGold ? 1567.98 : 1046.5,
      type: 'sine',
      duration: 0.065,
      gain: 0.06,
    });
  }

  playLevelUp() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.22, gain: 0.13, delay: i * 0.06 });
    });
  }

  playBossWarn() {
    this.unlock();
    // Dramatic orchestral-synth pulse warning (deep & tense, NEVER shrill!)
    for (let i = 0; i < 2; i++) {
      this.playTone({ freq: 220, endFreq: 146.83, type: 'triangle', duration: 0.30, gain: 0.18, delay: i * 0.34, cutoff: 900 });
      this.playTone({ freq: 440, endFreq: 329.63, type: 'sine', duration: 0.26, gain: 0.11, delay: i * 0.34 + 0.04 });
    }
  }

  playPlayerHurt() {
    this.unlock();
    this.playTone({ freq: 165, endFreq: 68, type: 'triangle', duration: 0.15, gain: 0.16, cutoff: 650 });
    this.playNoise({ duration: 0.08, gain: 0.09, filterFreq: 550 });
  }

  playBossDefeat() {
    this.unlock();
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.55, gain: 0.14, delay: i * 0.06 });
    });
  }

  // ===================== LUSH ANIME FUTURE-BASS BGM ENGINE =====================
  setBossMode(active) {
    const next = !!active;
    if (this.bossMode === next) return;
    this.bossMode = next;
    if (this.bgmPlaying && this.ctx) {
      this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.02);
    }
  }

  startBgm(stageId = 'void') {
    this.currentStage = stageId;
    this.unlock();
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.04 : 0;

    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
        this.nextNoteTime = this.ctx.currentTime + 0.03;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this._scheduleBgmStep(this.bgmStep, this.nextNoteTime);
        const track = this.bossMode ? BOSS_TRACK : (STAGE_TRACKS[this.currentStage] || STAGE_TRACKS.void);
        const stepSec = 60 / track.bpm / 4;
        this.nextNoteTime += stepSec;
        this.bgmStep = (this.bgmStep + 1) % 32;
      }
    }, 35);
  }

  _scheduleBgmStep(step, t) {
    const vol = this.bgmGain;
    if (vol <= 0.01 || !this.bgmBus) return;
    const isBoss = this.bossMode;
    const track = isBoss ? BOSS_TRACK : (STAGE_TRACKS[this.currentStage] || STAGE_TRACKS.void);
    const step16 = step % 16;
    const bar = Math.floor(step / 8) % 4;
    const out = this.bgmBus;
    const echo = this.echoSend || out;

    // 1. SOFT ROUNDED KICK DRUM
    const playKick = isBoss
      ? (step16 === 0 || step16 === 3 || step16 === 4 || step16 === 8 || step16 === 10 || step16 === 12)
      : (step16 % 4 === 0);
    if (playKick) {
      const kOsc = this.ctx.createOscillator();
      const kG = this.ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(isBoss ? 125 : 108, t);
      kOsc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      kG.gain.setValueAtTime(0.0001, t);
      kG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.34 : 0.27), t + 0.006);
      kG.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      kOsc.connect(kG); kG.connect(out);
      kOsc.start(t); kOsc.stop(t + 0.16);
    }

    // 2. MELLOW FUTURE-BASS CLAP / RIMSHOT
    if (step16 === 4 || step16 === 12) {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(1650, t);
        f.Q.value = 1.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * (isBoss ? 0.14 : 0.10), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
        src.connect(f); f.connect(g); g.connect(out);
        src.start(t); src.stop(t + 0.11);
      }
    }

    // 3. DELICATE AIRY HI-HAT
    if (this.noiseBuffer && (step16 % 2 === 1)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(8400, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol * (isBoss ? 0.048 : 0.032), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      src.connect(f); f.connect(g); g.connect(out);
      src.start(t); src.stop(t + 0.04);
    }

    // 4. WARM SMOOTH SUB-BASS (Pure sine + velvet triangle, zero harsh buzz!)
    if (step % 2 === 0) {
      const bFreq = track.bass[(step / 2) % track.bass.length];
      const bOsc = this.ctx.createOscillator();
      const bG = this.ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bFreq, t);
      bG.gain.setValueAtTime(0.0001, t);
      bG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.24 : 0.20), t + 0.012);
      bG.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      bOsc.connect(bG); bG.connect(out);
      bOsc.start(t); bOsc.stop(t + 0.26);

      const hOsc = this.ctx.createOscillator();
      const hFilt = this.ctx.createBiquadFilter();
      const hG = this.ctx.createGain();
      hOsc.type = 'triangle';
      hOsc.frequency.setValueAtTime(bFreq * 2, t);
      hFilt.type = 'lowpass';
      hFilt.frequency.setValueAtTime(isBoss ? 520 : 380, t);
      hG.gain.setValueAtTime(0.0001, t);
      hG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.11 : 0.08), t + 0.01);
      hG.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      hOsc.connect(hFilt); hFilt.connect(hG); hG.connect(out);
      hOsc.start(t); hOsc.stop(t + 0.21);
    }

    // 5. VELVETY RHODES ELECTRIC PIANO CHORDS (Lush 7th/maj7 anime harmonies!)
    if (step % 8 === 0) {
      const chord = track.chords[bar % track.chords.length];
      const dur = isBoss ? 0.65 : 0.92;
      for (const cf of chord) {
        const pOsc = this.ctx.createOscillator();
        const pFilt = this.ctx.createBiquadFilter();
        const pG = this.ctx.createGain();
        pOsc.type = 'triangle';
        pOsc.frequency.setValueAtTime(cf, t);
        pFilt.type = 'lowpass';
        pFilt.frequency.setValueAtTime(isBoss ? 1250 : 980, t);
        pG.gain.setValueAtTime(0.0001, t);
        pG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.075 : 0.068), t + 0.038);
        pG.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        pOsc.connect(pFilt); pFilt.connect(pG);
        pG.connect(out);
        pG.connect(echo);
        pOsc.start(t); pOsc.stop(t + dur + 0.04);
      }
    }

    // 6. SHIMMERING CRYSTALLINE ANIME BELL-PLUCK LEAD (Routed to lush echo reverb!)
    const mFreq = track.melody[step % track.melody.length];
    if (mFreq > 0) {
      const dur = isBoss ? 0.24 : 0.34;
      // Pure crystal fundamental
      const m1 = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      m1.type = 'sine';
      m1.frequency.setValueAtTime(mFreq, t);
      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(vol * (isBoss ? 0.145 : 0.125), t + 0.01);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      m1.connect(g1); g1.connect(out); g1.connect(echo);
      m1.start(t); m1.stop(t + dur + 0.03);

      // Gentle bell overtone sparkle
      const m2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      m2.type = 'triangle';
      m2.frequency.setValueAtTime(mFreq * 2, t);
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(vol * (isBoss ? 0.036 : 0.025), t + 0.006);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.55);
      m2.connect(g2); g2.connect(echo);
      m2.start(t); m2.stop(t + dur * 0.6);
    }
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmPlaying = false;
  }
}
