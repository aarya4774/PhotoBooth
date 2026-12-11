class BoothAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicPlaying = false;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicVolume = 0.22;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (!enabled && this.musicPlaying) {
      this.stopAmbientMusic();
    }
  }

  isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  /** Minimalist crystalline countdown tick */
  playCountdownBeep(step: number) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    const freq = step === 1 ? 987.77 : step === 2 ? 783.99 : 659.25;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Crisp precision camera shutter */
  playShutterSound() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.065);
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      const env = Math.exp(-i / (bufferSize * 0.16));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2600, now);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = "triangle";
    thudOsc.frequency.setValueAtTime(140, now + 0.045);
    thudOsc.frequency.exponentialRampToValueAtTime(58, now + 0.095);
    thudGain.gain.setValueAtTime(0.15, now + 0.045);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now + 0.045);
    thudOsc.stop(now + 0.11);
  }

  /** Gentle mechanical printer hum during Stage 1/2 */
  playPrinterMechanism(durationSec = 2.8) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const motorOsc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    motorOsc.type = "sawtooth";
    motorOsc.frequency.setValueAtTime(92, now);

    lfo.type = "sine";
    lfo.frequency.setValueAtTime(7.5, now);
    lfoGain.gain.setValueAtTime(6, now);
    lfo.connect(lfoGain);
    lfoGain.connect(motorOsc.frequency);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(280, now);

    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.04, now + 0.25);
    masterGain.gain.setValueAtTime(0.036, now + Math.max(0.4, durationSec - 0.5));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    motorOsc.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    motorOsc.start(now);
    lfo.start(now);
    motorOsc.stop(now + durationSec + 0.05);
    lfo.stop(now + durationSec + 0.05);
  }

  /** Soft paper emergence whisper */
  playPaperEmergence(durationSec = 2.4) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * 0.35;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(1400, now);
    hp.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /** Subtle warm glass completion chime */
  playCompletionChime() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.085 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.95);
    });
  }

  playWarmChime() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [392.0, 493.88, 587.33];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.05, now + idx * 0.06 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.6);
    });
  }

  toggleAmbientMusic(): boolean {
    if (this.musicPlaying) {
      this.stopAmbientMusic();
      return false;
    }
    this.startAmbientMusic();
    return true;
  }

  setMusicVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicVolume * 0.16,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  startAmbientMusic() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || this.musicPlaying) return;

    this.musicPlaying = true;
    const master = ctx.createGain();
    master.gain.setValueAtTime(this.musicVolume * 0.16, ctx.currentTime);
    master.connect(ctx.destination);
    this.musicGain = master;

    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    let step = 0;

    const triggerChord = () => {
      if (!this.musicPlaying || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const chord = chords[step % chords.length];
      step += 1;

      chord.forEach((freq, i) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        const lpf = this.ctx.createBiquadFilter();

        osc.type = i === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);

        lpf.type = "lowpass";
        lpf.frequency.setValueAtTime(860, now);

        noteGain.gain.setValueAtTime(0.0001, now + i * 0.08);
        noteGain.gain.linearRampToValueAtTime(0.2, now + i * 0.08 + 0.45);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + 3.4);

        osc.connect(lpf);
        lpf.connect(noteGain);
        noteGain.connect(this.musicGain);

        osc.start(now + i * 0.08);
        osc.stop(now + 3.5);
      });
    };

    triggerChord();
    this.musicTimer = window.setInterval(triggerChord, 3200);
  }

  stopAmbientMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicGain && this.ctx) {
      try {
        this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      } catch {
        // ignore
      }
      this.musicGain = null;
    }
  }
}

export const boothAudio = new BoothAudioEngine();
