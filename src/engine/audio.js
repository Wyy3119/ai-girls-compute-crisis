export class SoundEngine {
  constructor(saveManager) {
    this.save = saveManager;
    this.ctx = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.currentStage = 'void';
    this.bgmPlaying = false;
    this.bossMode = false;
    this.lastHitTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  get sfxGain() {
    return (this.save.data.settings.sfxVolume ?? 70) / 100;
  }

  get bgmGain() {
    return (this.save.data.settings.bgmVolume ?? 40) / 100;
  }

  playTone({ freq = 440, endFreq = null, type = 'triangle', duration = 0.12, gain = 0.18, delay = 0, attack = 0.005 }) {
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
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise({ duration = 0.1, gain = 0.15, filterFreq = 1400, delay = 0 }) {
    if (!this.ctx || this.sfxGain <= 0.01) return;
    const now = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    const peak = Math.max(0.0001, gain * this.sfxGain);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playUiClick() {
    this.unlock();
    this.playTone({ freq: 720, endFreq: 960, type: 'sine', duration: 0.06, gain: 0.12 });
  }

  playShoot(charId) {
    this.unlock();
    if (charId === 'gpt') {
      this.playTone({ freq: 680, endFreq: 420, type: 'triangle', duration: 0.07, gain: 0.09 });
    } else if (charId === 'deepseek') {
      this.playTone({ freq: 520, endFreq: 760, type: 'sine', duration: 0.08, gain: 0.09 });
    } else if (charId === 'gemini') {
      this.playTone({ freq: 920, endFreq: 540, type: 'sawtooth', duration: 0.06, gain: 0.07 });
    } else if (charId === 'grok') {
      this.playTone({ freq: 340, endFreq: 160, type: 'sawtooth', duration: 0.09, gain: 0.11 });
    } else {
      this.playTone({ freq: 780, endFreq: 1080, type: 'triangle', duration: 0.08, gain: 0.08 });
    }
  }

  playHit(isCrit = false, isHeavy = false) {
    if (!this.ctx) return;
    const now = performance.now();
    if (!isCrit && !isHeavy && now - this.lastHitTime < 42) return;
    this.lastHitTime = now;
    if (isCrit || isHeavy) {
      this.playTone({ freq: 240, endFreq: 75, type: 'square', duration: 0.11, gain: 0.18 });
      this.playTone({ freq: 1180, endFreq: 1640, type: 'triangle', duration: 0.09, gain: 0.13 });
      this.playNoise({ duration: 0.08, gain: 0.12, filterFreq: 2400 });
    } else {
      this.playTone({ freq: 320 + Math.random() * 80, endFreq: 140, type: 'triangle', duration: 0.055, gain: 0.09 });
    }
  }

  playDash() {
    this.unlock();
    this.playNoise({ duration: 0.12, gain: 0.13, filterFreq: 1800 });
    this.playTone({ freq: 420, endFreq: 860, type: 'sine', duration: 0.11, gain: 0.11 });
  }

  playSkill(slot = 'q') {
    this.unlock();
    if (slot === 'q') {
      this.playTone({ freq: 520, endFreq: 1040, type: 'sawtooth', duration: 0.16, gain: 0.15 });
      this.playNoise({ duration: 0.14, gain: 0.12, filterFreq: 2000 });
    } else if (slot === 'e') {
      this.playTone({ freq: 330, endFreq: 660, type: 'triangle', duration: 0.24, gain: 0.17 });
      this.playTone({ freq: 495, endFreq: 990, type: 'sine', duration: 0.22, gain: 0.12, delay: 0.05 });
    } else {
      // Ultimate R! Rich multi-layer anime impact chord
      this.playTone({ freq: 146.83, endFreq: 73.42, type: 'sawtooth', duration: 0.42, gain: 0.24 });
      this.playTone({ freq: 220, endFreq: 880, type: 'sawtooth', duration: 0.36, gain: 0.20 });
      this.playTone({ freq: 523.25, endFreq: 1046.5, type: 'triangle', duration: 0.45, gain: 0.19, delay: 0.06 });
      this.playTone({ freq: 659.25, endFreq: 1318.5, type: 'sine', duration: 0.48, gain: 0.16, delay: 0.12 });
      this.playTone({ freq: 783.99, endFreq: 1567.98, type: 'triangle', duration: 0.46, gain: 0.14, delay: 0.18 });
      this.playNoise({ duration: 0.34, gain: 0.19, filterFreq: 1350, delay: 0.04 });
    }
  }

  playShieldBreak() {
    this.unlock();
    this.playNoise({ duration: 0.26, gain: 0.24, filterFreq: 3600 });
    this.playTone({ freq: 180, endFreq: 52, type: 'sawtooth', duration: 0.34, gain: 0.26 });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.28, gain: 0.16, delay: 0.04 + i * 0.045 });
    });
  }

  playEvolution() {
    this.unlock();
    const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((f, i) => {
      this.playTone({ freq: f, type: i % 2 === 0 ? 'triangle' : 'sine', duration: 0.36, gain: 0.17, delay: i * 0.055 });
    });
    this.playNoise({ duration: 0.25, gain: 0.14, filterFreq: 2600, delay: 0.12 });
  }

  playAirdropComplete() {
    this.unlock();
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.26, gain: 0.16, delay: i * 0.055 });
    });
  }

  playEmotePing() {
    this.unlock();
    this.playTone({ freq: 880, endFreq: 1320, type: 'sine', duration: 0.09, gain: 0.14 });
    this.playTone({ freq: 1174.66, endFreq: 1567.98, type: 'triangle', duration: 0.11, gain: 0.12, delay: 0.07 });
  }

  playParry() {
    this.unlock();
    this.playTone({ freq: 1200, endFreq: 2400, type: 'sine', duration: 0.18, gain: 0.22 });
    this.playTone({ freq: 880, endFreq: 1760, type: 'triangle', duration: 0.24, gain: 0.18, delay: 0.04 });
    this.playNoise({ duration: 0.14, gain: 0.16, filterFreq: 3200 });
  }

  playPickup(isGold = false) {
    if (!this.ctx) return;
    this.playTone({
      freq: isGold ? 980 : 660,
      endFreq: isGold ? 1480 : 940,
      type: 'sine',
      duration: 0.07,
      gain: 0.08,
    });
  }

  playLevelUp() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.18, gain: 0.16, delay: i * 0.07 });
    });
  }

  playBossWarn() {
    this.unlock();
    for (let i = 0; i < 3; i++) {
      this.playTone({ freq: 190, endFreq: 135, type: 'sawtooth', duration: 0.22, gain: 0.2, delay: i * 0.28 });
    }
  }

  playPlayerHurt() {
    this.unlock();
    this.playTone({ freq: 180, endFreq: 68, type: 'sawtooth', duration: 0.18, gain: 0.22 });
    this.playNoise({ duration: 0.12, gain: 0.16, filterFreq: 650 });
  }

  playBossDefeat() {
    this.unlock();
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    chord.forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.45, gain: 0.14, delay: i * 0.06 });
    });
    this.playNoise({ duration: 0.4, gain: 0.16, filterFreq: 900 });
  }

  setBossMode(active) {
    const next = !!active;
    if (this.bossMode === next) return;
    this.bossMode = next;
    if (this.bgmPlaying) {
      const st = this.currentStage;
      this.stopBgm();
      this.startBgm(st);
    }
  }

  startBgm(stageId = 'void') {
    this.currentStage = stageId;
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    const scales = {
      void: [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 329.63],
      deepsea: [196, 246.94, 293.66, 329.63, 392.0, 493.88, 392.0, 293.66],
      city: [246.94, 293.66, 369.99, 440.0, 493.88, 587.33, 440.0, 369.99],
      server: [164.81, 196.0, 220.0, 246.94, 293.66, 246.94, 220.0, 196.0],
      forest: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0],
    };
    const bossScales = {
      void: [220, 261.63, 311.13, 329.63, 415.30, 440, 523.25, 311.13],
      deepsea: [196, 233.08, 293.66, 311.13, 392, 466.16, 392, 293.66],
      city: [246.94, 293.66, 349.23, 415.30, 493.88, 587.33, 493.88, 349.23],
      server: [164.81, 196, 233.08, 246.94, 311.13, 329.63, 246.94, 196],
      forest: [220, 246.94, 293.66, 329.63, 440, 493.88, 440, 329.63],
    };
    const bassSeq = [110, 110, 98, 98, 87.31, 87.31, 98, 123.47];
    const bossBassSeq = [110, 110, 130.81, 110, 98, 98, 123.47, 146.83];
    const tempoMs = this.bossMode ? 154 : 210;

    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.bgmGain <= 0.01) return;
      const isBoss = this.bossMode;
      const scale = (isBoss ? bossScales[this.currentStage] : scales[this.currentStage]) || scales.void;
      const step = this.bgmStep++;
      const now = this.ctx.currentTime;
      const vol = this.bgmGain * (isBoss ? 0.11 : 0.09);

      // Lead synth (sawtooth overdrive during Boss battles, triangle during exploration!)
      const note = scale[step % scale.length] * (isBoss ? (step % 8 === 0 ? 2 : 1) : (step % 16 >= 8 ? 1 : 0.5));
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isBoss ? (step % 4 === 0 ? 'sawtooth' : 'triangle') : 'triangle';
      osc.frequency.setValueAtTime(note, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * (isBoss && step % 4 === 0 ? 0.78 : 1), now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (isBoss ? 0.135 : 0.19));
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);

      // Driving pulse bass + Boss kick/percussion layer!
      if (step % 2 === 0) {
        const bSeq = isBoss ? bossBassSeq : bassSeq;
        const bass = bSeq[Math.floor(step / 2) % bSeq.length];
        const bOsc = this.ctx.createOscillator();
        const bG = this.ctx.createGain();
        bOsc.type = isBoss ? 'sawtooth' : 'sine';
        bOsc.frequency.setValueAtTime(bass, now);
        bG.gain.setValueAtTime(0.0001, now);
        bG.gain.linearRampToValueAtTime(vol * (isBoss ? 1.15 : 1.4), now + 0.01);
        bG.gain.exponentialRampToValueAtTime(0.0001, now + (isBoss ? 0.24 : 0.34));
        bOsc.connect(bG);
        bG.connect(this.ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.36);

        // Synthetic punchy kick on beat 0 & 4 in Boss mode
        if (isBoss && step % 4 === 0) {
          const kOsc = this.ctx.createOscillator();
          const kG = this.ctx.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(140, now);
          kOsc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
          kG.gain.setValueAtTime(vol * 2.1, now);
          kG.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
          kOsc.connect(kG);
          kG.connect(this.ctx.destination);
          kOsc.start(now);
          kOsc.stop(now + 0.13);
        }
      }
    }, tempoMs);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmPlaying = false;
  }
}
