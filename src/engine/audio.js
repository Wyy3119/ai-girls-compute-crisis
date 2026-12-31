/**
 * High-Impact Multi-Track Web Audio Synthesizer & Neural Anime Voice Player
 * - 5-track procedural cyber-anime soundtrack (Kick/Snare/Hi-Hat + Filtered Saw Bass + Chord Pads + 32-step Composed Stage Melodies)
 * - Instant dramatic shift into 156 BPM Heroic Boss Rock Theme when Boss locks the arena!
 * - Studio neural Chinese anime voice playback (assets/voices/*.mp3) with automatic BGM ducking!
 */

const STAGE_TRACKS = {
  void: {
    bpm: 134,
    chords: [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
      [164.81, 207.65, 246.94], // E7
    ],
    bass: [110, 110, 110, 130.81, 87.31, 87.31, 98, 98, 98, 98, 123.47, 98, 82.41, 82.41, 98, 103.83],
    melody: [
      659.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 523.25,
      587.33, 0, 523.25, 440.0, 523.25, 0, 0, 0,
      659.25, 0, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25,
      830.61, 0, 783.99, 659.25, 587.33, 0, 493.88, 0,
    ],
  },
  deepsea: {
    bpm: 128,
    chords: [
      [196.0, 233.08, 293.66], // Gm
      [155.56, 196.0, 233.08], // Eb
      [174.61, 220.0, 261.63], // F
      [146.83, 185.0, 220.0],  // D
    ],
    bass: [98, 98, 116.54, 98, 77.78, 77.78, 98, 77.78, 87.31, 87.31, 110, 87.31, 73.42, 73.42, 92.5, 110],
    melody: [
      587.33, 0, 698.46, 783.99, 698.46, 0, 587.33, 466.16,
      523.25, 0, 587.33, 622.25, 587.33, 0, 0, 0,
      783.99, 0, 698.46, 587.33, 698.46, 622.25, 587.33, 523.25,
      587.33, 0, 523.25, 466.16, 440.0, 0, 0, 0,
    ],
  },
  city: {
    bpm: 138,
    chords: [
      [246.94, 293.66, 369.99], // Bm
      [196.0, 246.94, 293.66],  // G
      [220.0, 277.18, 329.63],  // A
      [185.0, 220.0, 277.18],   // F#m
    ],
    bass: [123.47, 123.47, 146.83, 123.47, 98, 98, 123.47, 98, 110, 110, 138.59, 110, 92.5, 92.5, 110, 123.47],
    melody: [
      739.99, 0, 659.25, 587.33, 739.99, 0, 880.0, 739.99,
      659.25, 0, 587.33, 493.88, 587.33, 0, 659.25, 0,
      739.99, 0, 880.0, 987.77, 880.0, 739.99, 659.25, 739.99,
      659.25, 0, 587.33, 554.37, 493.88, 0, 0, 0,
    ],
  },
  server: {
    bpm: 140,
    chords: [
      [164.81, 196.0, 246.94],  // Em
      [196.0, 246.94, 293.66],  // G
      [174.61, 220.0, 261.63],  // F
      [146.83, 185.0, 220.0],   // D/B
    ],
    bass: [82.41, 82.41, 98, 82.41, 98, 98, 123.47, 98, 87.31, 87.31, 110, 87.31, 73.42, 82.41, 92.5, 98],
    melody: [
      659.25, 0, 659.25, 739.99, 783.99, 0, 659.25, 587.33,
      523.25, 0, 587.33, 659.25, 523.25, 0, 493.88, 0,
      659.25, 783.99, 987.77, 0, 880.0, 783.99, 659.25, 587.33,
      622.25, 0, 587.33, 493.88, 659.25, 0, 0, 0,
    ],
  },
  forest: {
    bpm: 130,
    chords: [
      [261.63, 329.63, 392.0],  // C
      [220.0, 261.63, 329.63],  // Am
      [174.61, 220.0, 261.63],  // F
      [196.0, 246.94, 293.66],  // G
    ],
    bass: [130.81, 130.81, 98, 130.81, 110, 110, 130.81, 110, 87.31, 87.31, 110, 87.31, 98, 98, 123.47, 146.83],
    melody: [
      523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
      587.33, 0, 659.25, 523.25, 440.0, 0, 523.25, 0,
      659.25, 0, 783.99, 880.0, 1046.5, 0, 880.0, 783.99,
      659.25, 0, 587.33, 523.25, 587.33, 0, 0, 0,
    ],
  },
};

// High-tension 156 BPM Harmonic-Minor Boss Duel Rock Theme!
const BOSS_TRACK = {
  bpm: 156,
  chords: [
    [220.0, 261.63, 329.63],   // Am
    [207.65, 246.94, 329.63],  // E/G#
    [174.61, 220.0, 261.63],   // F
    [164.81, 207.65, 246.94],  // E7 (tension!)
  ],
  bass: [110, 110, 220, 110, 103.83, 103.83, 207.65, 103.83, 87.31, 87.31, 174.61, 87.31, 82.41, 82.41, 123.47, 164.81],
  melody: [
    880.0, 0, 830.61, 880.0, 1046.5, 0, 880.0, 783.99,
    830.61, 0, 659.25, 830.61, 987.77, 0, 830.61, 0,
    698.46, 0, 659.25, 698.46, 880.0, 0, 698.46, 659.25,
    659.25, 698.46, 830.61, 987.77, 1046.5, 0, 830.61, 0,
  ],
};

export class SoundEngine {
  constructor(saveManager) {
    this.save = saveManager;
    this.ctx = null;
    this.master = null;
    this.bgmBus = null;
    this.sfxBus = null;
    this.noiseBuffer = null;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.nextNoteTime = 0;
    this.currentStage = 'void';
    this.bgmPlaying = false;
    this.bossMode = false;
    this.lastHitTime = 0;

    // Neural MP3 voice pool & ducking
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
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;
      comp.connect(this.ctx.destination);

      this.master = comp;
      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = 1.0;
      this.bgmBus.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;
      this.sfxBus.connect(this.master);

      // Shared 1s white-noise buffer for fast drum hits & impact bursts
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      // Silent 1-sample unlock kick for strict mobile Safari / WeChat WebView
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
    return (this.save.data.settings.sfxVolume ?? 78) / 100;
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
    const target = active ? 0.36 : 1.0;
    try {
      this.bgmBus.gain.cancelScheduledValues(now);
      this.bgmBus.gain.setTargetAtTime(target, now, active ? 0.04 : 0.18);
    } catch {}
  }

  /**
   * Play pre-rendered studio Chinese neural anime voice clip (assets/voices/<clipId>.mp3)
   * Automatically ducks BGM so voice lines cut cleanly through intense Boss music!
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
        audio = new Audio(`./assets/voices/${clipId}.mp3?v=24`);
        audio.preload = 'auto';
        this.voiceCache.set(clipId, audio);
      }
      audio.volume = Math.max(0, Math.min(1, this.voiceGain));
      audio.currentTime = 0;
      this.currentVoiceAudio = audio;

      const restore = () => {
        clearTimeout(this._duckTimer);
        this._duckBgm(false);
      };
      audio.onended = restore;
      audio.onerror = restore;

      this._duckBgm(true);
      clearTimeout(this._duckTimer);
      this._duckTimer = setTimeout(restore, 3600);
      const pr = audio.play();
      if (pr && pr.catch) pr.catch(restore);
    } catch {
      this._duckBgm(false);
    }
  }

  playTone({ freq = 440, endFreq = null, type = 'triangle', duration = 0.12, gain = 0.18, delay = 0, attack = 0.005, bus = null }) {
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
    osc.connect(g);
    g.connect(bus || this.sfxBus || this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise({ duration = 0.1, gain = 0.15, filterFreq = 1400, delay = 0, filterType = 'bandpass', bus = null }) {
    if (!this.ctx || !this.noiseBuffer || this.sfxGain <= 0.01) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    const peak = Math.max(0.0001, gain * this.sfxGain);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus || this.sfxBus || this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playUiClick() {
    this.unlock();
    this.playTone({ freq: 720, endFreq: 980, type: 'sine', duration: 0.06, gain: 0.14 });
  }

  playShoot(charId) {
    this.unlock();
    if (charId === 'gpt') {
      this.playTone({ freq: 680, endFreq: 420, type: 'triangle', duration: 0.065, gain: 0.08 });
    } else if (charId === 'deepseek') {
      this.playTone({ freq: 520, endFreq: 760, type: 'sine', duration: 0.07, gain: 0.08 });
    } else if (charId === 'gemini') {
      this.playTone({ freq: 920, endFreq: 540, type: 'sawtooth', duration: 0.055, gain: 0.065 });
    } else if (charId === 'grok') {
      this.playTone({ freq: 340, endFreq: 160, type: 'sawtooth', duration: 0.08, gain: 0.10 });
    } else {
      this.playTone({ freq: 780, endFreq: 1080, type: 'triangle', duration: 0.07, gain: 0.075 });
    }
  }

  playHit(isCrit = false, isHeavy = false) {
    if (!this.ctx) return;
    const now = performance.now();
    if (!isCrit && !isHeavy && now - this.lastHitTime < 45) return;
    this.lastHitTime = now;
    if (isCrit || isHeavy) {
      this.playTone({ freq: 240, endFreq: 70, type: 'square', duration: 0.11, gain: 0.17 });
      this.playTone({ freq: 1180, endFreq: 1680, type: 'triangle', duration: 0.09, gain: 0.13 });
      this.playNoise({ duration: 0.08, gain: 0.12, filterFreq: 2400 });
    } else {
      this.playTone({ freq: 320 + Math.random() * 80, endFreq: 140, type: 'triangle', duration: 0.055, gain: 0.08 });
    }
  }

  playDash() {
    this.unlock();
    this.playNoise({ duration: 0.12, gain: 0.14, filterFreq: 1800 });
    this.playTone({ freq: 420, endFreq: 860, type: 'sine', duration: 0.11, gain: 0.12 });
  }

  playPerfectDodge() {
    this.unlock();
    // Stylish Bayonetta / ZZZ bullet-time shimmer + bass drop!
    this.playTone({ freq: 1567.98, endFreq: 2637.02, type: 'sine', duration: 0.22, gain: 0.22 });
    this.playTone({ freq: 1174.66, endFreq: 2093.0, type: 'triangle', duration: 0.24, gain: 0.16, delay: 0.03 });
    this.playTone({ freq: 180, endFreq: 55, type: 'sine', duration: 0.28, gain: 0.24 });
    this.playNoise({ duration: 0.16, gain: 0.14, filterFreq: 3800, filterType: 'highpass' });
  }

  playArenaLock() {
    this.unlock();
    // Heavy ominous steel-prison lockdown slam!
    this.playTone({ freq: 120, endFreq: 36, type: 'sawtooth', duration: 0.55, gain: 0.30 });
    this.playNoise({ duration: 0.35, gain: 0.24, filterFreq: 420, filterType: 'lowpass' });
    this.playTone({ freq: 520, endFreq: 190, type: 'square', duration: 0.28, gain: 0.16, delay: 0.06 });
  }

  playSkill(slot = 'q') {
    this.unlock();
    if (slot === 'q') {
      this.playTone({ freq: 520, endFreq: 1040, type: 'sawtooth', duration: 0.16, gain: 0.16 });
      this.playNoise({ duration: 0.14, gain: 0.12, filterFreq: 2000 });
    } else if (slot === 'e') {
      this.playTone({ freq: 330, endFreq: 660, type: 'triangle', duration: 0.24, gain: 0.18 });
      this.playTone({ freq: 495, endFreq: 990, type: 'sine', duration: 0.22, gain: 0.13, delay: 0.05 });
    } else {
      this.playTone({ freq: 146.83, endFreq: 65.41, type: 'sawtooth', duration: 0.44, gain: 0.26 });
      this.playTone({ freq: 220, endFreq: 880, type: 'sawtooth', duration: 0.36, gain: 0.20 });
      this.playTone({ freq: 523.25, endFreq: 1046.5, type: 'triangle', duration: 0.45, gain: 0.19, delay: 0.06 });
      this.playTone({ freq: 659.25, endFreq: 1318.5, type: 'sine', duration: 0.48, gain: 0.16, delay: 0.12 });
      this.playTone({ freq: 783.99, endFreq: 1567.98, type: 'triangle', duration: 0.46, gain: 0.15, delay: 0.18 });
      this.playNoise({ duration: 0.34, gain: 0.19, filterFreq: 1350, delay: 0.04 });
    }
  }

  playShieldBreak() {
    this.unlock();
    this.playNoise({ duration: 0.28, gain: 0.26, filterFreq: 3600 });
    this.playTone({ freq: 180, endFreq: 48, type: 'sawtooth', duration: 0.38, gain: 0.28 });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.30, gain: 0.17, delay: 0.04 + i * 0.045 });
    });
  }

  playEvolution() {
    this.unlock();
    const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((f, i) => {
      this.playTone({ freq: f, type: i % 2 === 0 ? 'triangle' : 'sine', duration: 0.38, gain: 0.18, delay: i * 0.055 });
    });
    this.playNoise({ duration: 0.26, gain: 0.15, filterFreq: 2600, delay: 0.12 });
  }

  playAirdropComplete() {
    this.unlock();
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.28, gain: 0.17, delay: i * 0.055 });
    });
  }

  playEmotePing() {
    this.unlock();
    this.playTone({ freq: 880, endFreq: 1320, type: 'sine', duration: 0.09, gain: 0.15 });
    this.playTone({ freq: 1174.66, endFreq: 1567.98, type: 'triangle', duration: 0.11, gain: 0.13, delay: 0.07 });
  }

  playParry() {
    this.unlock();
    this.playTone({ freq: 1200, endFreq: 2400, type: 'sine', duration: 0.18, gain: 0.24 });
    this.playTone({ freq: 880, endFreq: 1760, type: 'triangle', duration: 0.24, gain: 0.19, delay: 0.04 });
    this.playNoise({ duration: 0.14, gain: 0.16, filterFreq: 3200 });
  }

  playPickup(isGold = false) {
    if (!this.ctx) return;
    this.playTone({
      freq: isGold ? 980 : 660,
      endFreq: isGold ? 1480 : 940,
      type: 'sine',
      duration: 0.07,
      gain: 0.09,
    });
  }

  playLevelUp() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.20, gain: 0.17, delay: i * 0.065 });
    });
  }

  playBossWarn() {
    this.unlock();
    for (let i = 0; i < 3; i++) {
      this.playTone({ freq: 210, endFreq: 130, type: 'sawtooth', duration: 0.24, gain: 0.24, delay: i * 0.26 });
      this.playTone({ freq: 420, endFreq: 260, type: 'square', duration: 0.18, gain: 0.12, delay: i * 0.26 + 0.03 });
    }
  }

  playPlayerHurt() {
    this.unlock();
    this.playTone({ freq: 180, endFreq: 68, type: 'sawtooth', duration: 0.18, gain: 0.22 });
    this.playNoise({ duration: 0.12, gain: 0.16, filterFreq: 650 });
  }

  playBossDefeat() {
    this.unlock();
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.50, gain: 0.17, delay: i * 0.06 });
    });
    this.playNoise({ duration: 0.45, gain: 0.18, filterFreq: 950 });
  }

  // ===================== 5-TRACK PRECISION SEQUENCER BGM ENGINE =====================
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

    // 35ms precision lookahead scheduler (silky tight drums & melodies even under heavy combat!)
    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
        this.nextNoteTime = this.ctx.currentTime + 0.03;
      }
      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this._scheduleBgmStep(this.bgmStep, this.nextNoteTime);
        const track = this.bossMode ? BOSS_TRACK : (STAGE_TRACKS[this.currentStage] || STAGE_TRACKS.void);
        const stepSec = 60 / track.bpm / 4; // 16th-note grid!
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

    // 1. PUNCHY KICK DRUM (4-on-the-floor; double-kick drive in Boss Theme!)
    const playKick = isBoss
      ? (step16 === 0 || step16 === 3 || step16 === 4 || step16 === 8 || step16 === 10 || step16 === 12 || step16 === 14)
      : (step16 % 4 === 0);
    if (playKick) {
      const kOsc = this.ctx.createOscillator();
      const kG = this.ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(isBoss ? 165 : 145, t);
      kOsc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      kG.gain.setValueAtTime(vol * (isBoss ? 0.44 : 0.34), t);
      kG.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      kOsc.connect(kG); kG.connect(out);
      kOsc.start(t); kOsc.stop(t + 0.15);
    }

    // 2. SNARE / CYBER CLAP (Beats 2 & 4 + boss fill!)
    if (step16 === 4 || step16 === 12 || (isBoss && step === 31)) {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.setValueAtTime(1100, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol * (isBoss ? 0.24 : 0.16), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        src.connect(f); f.connect(g); g.connect(out);
        src.start(t); src.stop(t + 0.12);
      }
      const sOsc = this.ctx.createOscillator();
      const sG = this.ctx.createGain();
      sOsc.type = 'triangle';
      sOsc.frequency.setValueAtTime(210, t);
      sOsc.frequency.exponentialRampToValueAtTime(110, t + 0.06);
      sG.gain.setValueAtTime(vol * 0.16, t);
      sG.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      sOsc.connect(sG); sG.connect(out);
      sOsc.start(t); sOsc.stop(t + 0.08);
    }

    // 3. CRISP 16TH HI-HATS (Off-beat shimmer)
    if (this.noiseBuffer && (step16 % 2 === 1 || isBoss)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(6800, t);
      const g = this.ctx.createGain();
      const open = step16 % 4 === 2;
      g.gain.setValueAtTime(vol * (open ? 0.095 : 0.055), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (open ? 0.09 : 0.035));
      src.connect(f); f.connect(g); g.connect(out);
      src.start(t); src.stop(t + 0.10);
    }

    // 4. PUMPING FILTERED SAWTOOTH SYNTH BASS (8th-note groove!)
    if (step % 2 === 0) {
      const bFreq = track.bass[(step / 2) % track.bass.length];
      const bOsc = this.ctx.createOscillator();
      const bFilt = this.ctx.createBiquadFilter();
      const bG = this.ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bFreq, t);
      bFilt.type = 'lowpass';
      bFilt.frequency.setValueAtTime(isBoss ? 1150 : 820, t);
      bFilt.frequency.exponentialRampToValueAtTime(210, t + 0.19);
      bG.gain.setValueAtTime(0.0001, t);
      bG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.25 : 0.21), t + 0.01);
      bG.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      bOsc.connect(bFilt); bFilt.connect(bG); bG.connect(out);
      bOsc.start(t); bOsc.stop(t + 0.23);
    }

    // 5. WARM HARMONIC CHORD PAD STABS (Every bar)
    if (step % 8 === 0) {
      const chord = track.chords[bar % track.chords.length];
      const dur = isBoss ? 0.58 : 0.78;
      for (const cf of chord) {
        const pOsc = this.ctx.createOscillator();
        const pFilt = this.ctx.createBiquadFilter();
        const pG = this.ctx.createGain();
        pOsc.type = isBoss ? 'sawtooth' : 'triangle';
        pOsc.frequency.setValueAtTime(cf, t);
        pFilt.type = 'lowpass';
        pFilt.frequency.setValueAtTime(isBoss ? 1800 : 1200, t);
        pG.gain.setValueAtTime(0.0001, t);
        pG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.085 : 0.07), t + 0.04);
        pG.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        pOsc.connect(pFilt); pFilt.connect(pG); pG.connect(out);
        pOsc.start(t); pOsc.stop(t + dur + 0.03);
      }
    }

    // 6. CATCHY HEROIC ANIME LEAD MELODY (Detuned dual-voice synth lead!)
    const mFreq = track.melody[step % track.melody.length];
    if (mFreq > 0) {
      const leadDur = isBoss ? 0.16 : 0.21;
      for (const detune of [-6, 6]) {
        const mOsc = this.ctx.createOscillator();
        const mFilt = this.ctx.createBiquadFilter();
        const mG = this.ctx.createGain();
        mOsc.type = isBoss ? 'sawtooth' : 'square';
        mOsc.frequency.setValueAtTime(mFreq, t);
        mOsc.detune.setValueAtTime(detune, t);
        mFilt.type = 'lowpass';
        mFilt.frequency.setValueAtTime(isBoss ? 3400 : 2200, t);
        mG.gain.setValueAtTime(0.0001, t);
        mG.gain.linearRampToValueAtTime(vol * (isBoss ? 0.10 : 0.078), t + 0.01);
        mG.gain.exponentialRampToValueAtTime(0.0001, t + leadDur);
        mOsc.connect(mFilt); mFilt.connect(mG); mG.connect(out);
        mOsc.start(t); mOsc.stop(t + leadDur + 0.02);
      }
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
