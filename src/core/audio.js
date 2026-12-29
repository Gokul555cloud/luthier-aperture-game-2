/* ==========================================================================
   Procedural Acoustic Engine — Web Audio Plucked Strings, Wood Body & Brass
   ========================================================================== */
window.LuthierGame = window.LuthierGame || {};

(function (LG) {
  class AcousticAudio {
    constructor(stateStore) {
      this.store = stateStore;
      this.ctx = null;
      this.master = null;
      this.reverb = null;
      this._unlocked = false;
      this._lastTickAt = 0;
    }

    unlock() {
      if (this._unlocked && this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.store.get().muted ? 0 : 0.42;

        // Subtle warm workshop room reverb impulse
        this.reverb = this.ctx.createConvolver();
        this.reverb.buffer = this._createRoomImpulse(1.25, 2.8);

        const reverbGain = this.ctx.createGain();
        reverbGain.gain.value = 0.22;

        this.master.connect(this.ctx.destination);
        this.master.connect(this.reverb);
        this.reverb.connect(reverbGain);
        reverbGain.connect(this.ctx.destination);

        this._unlocked = true;
      } catch (_err) {
        this._unlocked = false;
      }
    }

    setMuted(muted) {
      if (!this.master || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, now, 0.03);
    }

    _createRoomImpulse(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const buffer = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          data[i] = (Math.random() * 2 - 1) * env * 0.45;
        }
      }
      return buffer;
    }

    _ready() {
      return this.ctx && this.master && !this.store.get().muted && this.ctx.state === "running";
    }

    // Subtle mechanical brass gear tick as an iris blade rotates
    playIrisTick(apertureNorm) {
      if (!this._ready()) return;
      const nowMs = performance.now();
      if (nowMs - this._lastTickAt < 42) return;
      this._lastTickAt = nowMs;

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520 + apertureNorm * 320, t);
      osc.frequency.exponentialRampToValueAtTime(220 + apertureNorm * 90, t + 0.025);

      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.035);
    }

    // Warm confirmation chime when an iris enters the target sweet spot
    playSweetSpotLock(freq = 587.33) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * 1.5, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 2, t + 0.14);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.26);
    }

    // Plucked acoustic string using filtered sawtooth + wood body resonance
    playPluck(freq, openness = 0.6, aligned = false) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = "sawtooth";
      osc2.type = "triangle";

      const detune = aligned ? 1.001 : 0.965 + openness * 0.07;
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * detune * 2, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      const cutoff = 650 + openness * 2400;
      filter.frequency.setValueAtTime(cutoff * 1.8, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.35), t + 0.85);
      filter.Q.value = aligned ? 4.2 : 1.5;

      const gain = this.ctx.createGain();
      const peak = aligned ? 0.24 : 0.14;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (aligned ? 1.35 : 0.55));

      const body = this.ctx.createBiquadFilter();
      body.type = "peaking";
      body.frequency.value = 190 + openness * 140;
      body.Q.value = 2.4;
      body.gain.value = 5.5;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(body);
      body.connect(gain);
      gain.connect(this.master);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 1.45);
      osc2.stop(t + 1.45);
    }

    // Lush arpeggiated chord bloom for completing an order
    playChordBloom(freqs, count = 2) {
      if (!this._ready()) return;
      const spread = 0.055;
      freqs.forEach((f, idx) => {
        setTimeout(() => {
          this.playPluck(f, 0.85, true);
        }, Math.round(idx * spread * 1000));
      });
      if (count >= 3) {
        // High harmonic shimmer bell for 3-machine grand chord
        const t = this.ctx.currentTime + 0.14;
        const bell = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        bell.type = "sine";
        bell.frequency.setValueAtTime(1174.66, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        bell.connect(gain);
        gain.connect(this.master);
        bell.start(t);
        bell.stop(t + 0.95);
      }
    }

    // Dull muted wood thud when a string goes slack / miss
    playMissThud() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.22);

      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.28);
    }

    // Brass lever latch click
    playLeverClick() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.05);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 620;

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.06);
    }

    // Filtered noise steam hiss for pressure spikes, relief vents & redline warning
    playPressureHiss(intensity = 0.5, isWarning = false) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const duration = isWarning ? 0.36 : 0.22;
      const len = Math.floor(this.ctx.sampleRate * duration);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(isWarning ? 2400 : 1650, t);
      filter.frequency.exponentialRampToValueAtTime(isWarning ? 3400 : 900, t + duration);
      filter.Q.value = isWarning ? 2.6 : 1.4;

      const gain = this.ctx.createGain();
      const peak = Math.min(0.28, 0.08 + intensity * 0.18);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t);

      // Subtle brass warning ping when entering/spiking inside CRITICAL redline zone
      if (isWarning) {
        const ping = this.ctx.createOscillator();
        const pg = this.ctx.createGain();
        ping.type = "triangle";
        ping.frequency.setValueAtTime(698.46, t);
        ping.frequency.exponentialRampToValueAtTime(523.25, t + 0.18);
        pg.gain.setValueAtTime(0.11, t);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        ping.connect(pg);
        pg.connect(this.master);
        ping.start(t);
        ping.stop(t + 0.24);
      }
    }

    // Crisp woody fret-slide click + tuned string harmonic preview
    playFretSlide(freq, fretIndex = 1) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      const click = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      click.type = "triangle";
      click.frequency.setValueAtTime(340 + fretIndex * 115, t);
      click.frequency.exponentialRampToValueAtTime(180 + fretIndex * 70, t + 0.045);
      cg.gain.setValueAtTime(0.08, t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      click.connect(cg);
      cg.connect(this.master);
      click.start(t);
      click.stop(t + 0.055);

      this.playPluck(freq, 0.35 + fretIndex * 0.2, true);
    }
  }

  LG.AcousticAudio = AcousticAudio;
})(window.LuthierGame);
