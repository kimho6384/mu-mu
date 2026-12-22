// Web Audio API Synthesizer SFX & Faction Ambient BGM Engine
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.sfxVol = 0.85;
      this.bgmVol = 0.32;
      this.sfxGain = null;
      this.bgmGain = null;
      this._noiseBuf = null;
      this._bgmTimer = null;
      this._bgmFaction = 'JEONGPA';
      this._bgmStep = 0;
    }
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.sfxGain = this.ctx.createGain();
          this.bgmGain = this.ctx.createGain();
          this.sfxGain.connect(this.ctx.destination);
          this.bgmGain.connect(this.ctx.destination);
          this._applyVolumes();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this._noiseBuf) {
        const len = Math.floor(this.ctx.sampleRate * 0.25);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this._noiseBuf = buf;
      }
    }
    _out() {
      return this.sfxGain || (this.ctx && this.ctx.destination);
    }
    _applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const sfx = this.enabled ? Math.max(0, Math.min(1, this.sfxVol)) : 0;
      const bgm = this.enabled ? Math.max(0, Math.min(1, this.bgmVol)) : 0;
      if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(sfx, now, 0.03);
      if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(bgm, now, 0.06);
    }
    setVolumes(sfxVol, bgmVol, muted) {
      if (typeof sfxVol === 'number') this.sfxVol = Math.max(0, Math.min(1, sfxVol));
      if (typeof bgmVol === 'number') this.bgmVol = Math.max(0, Math.min(1, bgmVol));
      if (typeof muted === 'boolean') this.enabled = !muted;
      this._applyVolumes();
    }
    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
      this._applyVolumes();
      return this.enabled;
    }
    startBgm(factionKey) {
      if (factionKey) this._bgmFaction = factionKey;
      if (this._bgmTimer) return;
      this._bgmStep = 0;
      const tick = () => {
        if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || !this.bgmGain || this.bgmVol <= 0.005) return;
        const fk = this._bgmFaction;
        const now = this.ctx.currentTime;
        const scales = {
          JEONGPA: [293.66, 329.63, 369.99, 440.00, 493.88, 587.33],
          SAPA:    [146.83, 174.61, 196.00, 220.00, 261.63, 293.66],
          CHEONMA: [138.59, 146.83, 174.61, 207.65, 220.00, 277.18]
        };
        const scale = scales[fk] || scales.JEONGPA;
        const step = this._bgmStep++;

        // Gentle plucked pentatonic note (guzheng / flute vibe)
        if (step % 2 === 0 || (fk === 'JEONGPA' && Math.random() < 0.45)) {
          const idx = (step * (fk === 'CHEONMA' ? 2 : 3) + (Math.random() < 0.35 ? 1 : 0)) % scale.length;
          const freq = scale[idx] * (fk === 'JEONGPA' && Math.random() < 0.25 ? 2 : 1);
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = fk === 'JEONGPA' ? 'triangle' : (fk === 'SAPA' ? 'sine' : 'sawtooth');
          const flt = this.ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(fk === 'JEONGPA' ? 1600 : (fk === 'SAPA' ? 920 : 620), now);
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(fk === 'CHEONMA' ? 0.08 : 0.11, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + (fk === 'JEONGPA' ? 1.55 : 1.25));
          osc.connect(flt); flt.connect(gain); gain.connect(this.bgmGain);
          osc.start(now); osc.stop(now + 1.65);
        }

        // Low ambient drone / taiko pulse every 4 beats
        if (step % 4 === 0) {
          const drone = this.ctx.createOscillator();
          const dGain = this.ctx.createGain();
          drone.type = 'sine';
          const root = fk === 'JEONGPA' ? 146.83 : (fk === 'SAPA' ? 73.42 : 69.30);
          drone.frequency.setValueAtTime(root, now);
          if (fk === 'CHEONMA') {
            drone.frequency.exponentialRampToValueAtTime(root * 0.88, now + 0.45);
          }
          dGain.gain.setValueAtTime(0.001, now);
          dGain.gain.linearRampToValueAtTime(fk === 'JEONGPA' ? 0.09 : 0.14, now + 0.18);
          dGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
          drone.connect(dGain); dGain.connect(this.bgmGain);
          drone.start(now); drone.stop(now + 2.3);
        }
      };
      this._bgmTimer = setInterval(tick, 680);
    }
    updateBgmFaction(factionKey) {
      this._bgmFaction = factionKey || 'JEONGPA';
    }
    stopBgm() {
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    }
    playUiClick() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now); osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
      gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.065);
    }
    playEquip() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [330, 495].forEach((f, i) => {
        const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.05);
        gain.gain.setValueAtTime(0.14, now + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.14);
        osc.connect(gain); gain.connect(this._out());
        osc.start(now + i * 0.05); osc.stop(now + i * 0.05 + 0.15);
      });
    }
    playQuestComplete() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.07);
        gain.gain.setValueAtTime(0.18, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.30);
        osc.connect(gain); gain.connect(this._out());
        osc.start(now + i * 0.07); osc.stop(now + i * 0.07 + 0.32);
      });
    }
    playSlash(step) {
      if (!this.enabled) return; this.init(); if (!this.ctx || !this._noiseBuf) return;
      const now = this.ctx.currentTime;
      const dur = step === 3 ? 0.17 : 0.13;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.6, now);
      const startFreq = step === 1 ? 2600 : (step === 2 ? 3100 : 2100);
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + dur);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.01, now);
      nGain.gain.linearRampToValueAtTime(step === 3 ? 0.42 : 0.30, now + 0.022);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter); filter.connect(nGain); nGain.connect(this._out());
      src.start(now); src.stop(now + dur + 0.01);

      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(step === 1 ? 520 : (step === 2 ? 620 : 410), now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.10);
    }
    playKiai() {
      if (!this.enabled) return; this.init(); if (!this.ctx || !this._noiseBuf) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const baseF = 148 + Math.random() * 24;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.72, now + 0.13);

      const f1 = this.ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.setValueAtTime(760, now); f1.Q.setValueAtTime(4.5, now);
      const f2 = this.ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.setValueAtTime(1240, now); f2.Q.setValueAtTime(5.0, now);
      const vGain = this.ctx.createGain();
      vGain.gain.setValueAtTime(0.001, now);
      vGain.gain.linearRampToValueAtTime(0.24, now + 0.018);
      vGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(f1); osc.connect(f2);
      f1.connect(vGain); f2.connect(vGain);
      vGain.connect(this._out());
      osc.start(now); osc.stop(now + 0.15);

      const breath = this.ctx.createBufferSource(); breath.buffer = this._noiseBuf;
      const bf = this.ctx.createBiquadFilter(); bf.type = 'highpass'; bf.frequency.setValueAtTime(1100, now);
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.14, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      breath.connect(bf); bf.connect(bGain); bGain.connect(this._out());
      breath.start(now); breath.stop(now + 0.07);
    }
    speakSkill(_skillName) {
      // 모바일/데스크탑 TTS 제거: 기계음(국어책 낭독) 및 안드로이드 오디오 스레드 스터터링 방지
    }
    playWhirlTick() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, now); osc.frequency.exponentialRampToValueAtTime(115, now + 0.11);
      gain.gain.setValueAtTime(0.14, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.13);
    }
    playSlamExplosion() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now); osc.frequency.exponentialRampToValueAtTime(26, now + 0.42);
      gain.gain.setValueAtTime(0.35, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.45);
    }
    playHit(isCrit) {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = isCrit ? 'square' : 'sine';
      osc.frequency.setValueAtTime(isCrit ? 165 : 120, now); osc.frequency.exponentialRampToValueAtTime(35, now + 0.12);
      gain.gain.setValueAtTime(isCrit ? 0.28 : 0.19, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.14);
    }
    playBreakthrough() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 554, 659, 880].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.22, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);
        osc.connect(gain); gain.connect(this._out());
        osc.start(now + idx * 0.08); osc.stop(now + idx * 0.08 + 0.36);
      });
    }
    playLoot(high) {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(high ? 587 : 440, now);
      osc.frequency.setValueAtTime(high ? 880 : 659, now + 0.08);
      gain.gain.setValueAtTime(0.2, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.28);
    }
    playPotion() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now); osc.frequency.exponentialRampToValueAtTime(720, now + 0.22);
      gain.gain.setValueAtTime(0.22, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.25);
    }
    playDash() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(390, now); osc.frequency.exponentialRampToValueAtTime(125, now + 0.18);
      gain.gain.setValueAtTime(0.15, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.2);
    }
    playPlayerHurt() {
      if (!this.enabled) return; this.init(); if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now); osc.frequency.linearRampToValueAtTime(60, now + 0.22);
      gain.gain.setValueAtTime(0.24, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(gain); gain.connect(this._out());
      osc.start(now); osc.stop(now + 0.24);
    }
  }
  const sound = new SoundEngine();
