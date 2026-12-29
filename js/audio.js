class SoundManager {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.ambienceEnabled = false;
    this.ambienceNode = null;
    this.musicEnabled = false;
    this.volume = 0.7;
    this.masterGain = null;
    this.musicNodes = [];
    this.lastMovementSound = 0;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  setSfx(enabled) {
    this.sfxEnabled = enabled;
  }

  setVolume(value) {
    const numeric = Number(value);
    this.volume = Number.isFinite(numeric)
      ? Math.max(0, Math.min(1, numeric))
      : 0.7;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this._ensureContext().currentTime, 0.02);
    }
  }

  setAmbience(enabled) {
    this.ambienceEnabled = enabled;
    if (!enabled && this.ambienceNode) {
      try {
        this.ambienceNode.stop();
      } catch {}
      this.ambienceNode = null;
    } else if (enabled && !this.ambienceNode) {
      this._startAmbience();
    }
  }

  _startAmbience() {
    const ctx = this._ensureContext();
    if (!ctx || !this.ambienceEnabled || this.ambienceNode) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 58;
    gain.gain.value = 0.025;
    osc.connect(gain);
    this._gainDestination(gain);
    osc.start();
    this.ambienceNode = osc;
  }

  _gainDestination(gain) {
    gain.connect(this.masterGain || this.ctx.destination);
  }

  setMusic(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (!this.musicEnabled) {
      this.musicNodes.forEach((node) => {
        try {
          node.stop();
        } catch {}
      });
      this.musicNodes = [];
      return;
    }
    this._startMusic();
  }

  _startMusic() {
    const ctx = this._ensureContext();
    if (!ctx || !this.musicEnabled || this.musicNodes.length > 0) return;

    [43.65, 65.41].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = index === 0 ? "sine" : "triangle";
      osc.frequency.value = frequency;
      gain.gain.value = index === 0 ? 0.018 : 0.008;
      osc.connect(gain);
      this._gainDestination(gain);
      osc.start();
      this.musicNodes.push(osc);
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 0.006;
    lfo.connect(lfoGain);
    lfoGain.connect(this.musicNodes[0].frequency);
    lfo.start();
    this.musicNodes.push(lfo);
  }

  playClick() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    this._gainDestination(gain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playGateToggle(isOpen) {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(isOpen ? 180 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(isOpen ? 360 : 140, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    this._gainDestination(gain);
    osc.start(now);
    osc.stop(now + 0.125);
  }

  playPantograph() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    this._gainDestination(gain);
    osc.start(now);
    osc.stop(now + 0.105);
  }

  playWin() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      this._gainDestination(gain);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  playMovement() {
    if (!this.sfxEnabled) return;
    const nowPerformance = performance.now();
    if (nowPerformance - this.lastMovementSound < 130) return;
    this.lastMovementSound = nowPerformance;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.055);
    gain.gain.setValueAtTime(0.018, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    this._gainDestination(gain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playDrawing() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.035);
    gain.gain.setValueAtTime(0.012, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    this._gainDestination(gain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playFailure() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;
    [196, 146].forEach((freq, index) => {
      const now = ctx.currentTime + index * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      this._gainDestination(gain);
      osc.start(now);
      osc.stop(now + 0.17);
    });
  }

  playLevelComplete() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;
    [392, 523.25, 659.25, 783.99].forEach((freq, index) => {
      const now = ctx.currentTime + index * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      this._gainDestination(gain);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }
}

export const sound = new SoundManager();
