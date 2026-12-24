/**
 * Procedural Web Audio API synthesizer tuned for a deep 2.2L mHawk Diesel SUV engine:
 * low throaty cylinder rumble, subtle turbo spool whistle, automatic D1–D6 gear shift drops,
 * road/wind noise, tire screech, authoritative dual-tone SUV horn, scrape, near-miss, and crash.
 * Zero external audio files.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Diesel SUV Engine synth
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private clatterLfo: OscillatorNode | null = null;
  private clatterDepth: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Subtle turbocharger whistle
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;

  // Continuous noise layers
  private noiseBuffer: AudioBuffer | null = null;
  private roadGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;

  // Dual-tone SUV Horn
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private hornActive = false;

  private muted = false;
  private initialized = false;
  private lastGear = 1;
  private shiftDip = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.46;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Shared 2-second pink/white noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
      }
      this.noiseBuffer = noiseBuf;

      // --- Deep Diesel SUV Engine ---
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      engineFilter.Q.value = 3.0;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;

      // Main coarse sawtooth cylinder growl
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 36;

      // Secondary square harmonic (adds gritty diesel character)
      const osc2 = ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 72;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.22;

      // Heavy low-end sub-bass chest thump
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.value = 18;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.72;

      // Gentle diesel firing-order clatter LFO on filter cutoff
      const clatterLfo = ctx.createOscillator();
      clatterLfo.type = 'sine';
      clatterLfo.frequency.value = 16;
      const clatterDepth = ctx.createGain();
      clatterDepth.gain.value = 48;
      clatterLfo.connect(clatterDepth);
      clatterDepth.connect(engineFilter.frequency);

      osc1.connect(engineFilter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(engineFilter);
      subOsc.connect(subGain);
      subGain.connect(engineFilter);

      engineFilter.connect(engineGain);
      engineGain.connect(master);

      osc1.start();
      osc2.start();
      subOsc.start();
      clatterLfo.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineSubOsc = subOsc;
      this.clatterLfo = clatterLfo;
      this.clatterDepth = clatterDepth;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // --- Subtle Turbo Whistle ---
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1200;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(master);
      turboOsc.start();
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      // --- Road & Wind Noise ---
      const roadSource = ctx.createBufferSource();
      roadSource.buffer = noiseBuf;
      roadSource.loop = true;

      const roadFilter = ctx.createBiquadFilter();
      roadFilter.type = 'bandpass';
      roadFilter.frequency.value = 160;
      roadFilter.Q.value = 0.55;

      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;

      roadSource.connect(roadFilter);
      roadFilter.connect(roadGain);
      roadGain.connect(master);
      roadSource.start();

      this.roadFilter = roadFilter;
      this.roadGain = roadGain;

      // --- Tire Screech ---
      const screechSource = ctx.createBufferSource();
      screechSource.buffer = noiseBuf;
      screechSource.loop = true;

      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1520;
      screechFilter.Q.value = 8.5;

      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;

      screechSource.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      screechSource.start();

      this.screechFilter = screechFilter;
      this.screechGain = screechGain;

      // --- Authoritative Dual-Tone SUV Horn (Scorpio-style F/A dual trumpet) ---
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 2100;

      const hornGain = ctx.createGain();
      hornGain.gain.value = 0;

      const hornOsc1 = ctx.createOscillator();
      hornOsc1.type = 'sawtooth';
      hornOsc1.frequency.value = 398;

      const hornOsc2 = ctx.createOscillator();
      hornOsc2.type = 'sawtooth';
      hornOsc2.frequency.value = 498;

      hornOsc1.connect(hornFilter);
      hornOsc2.connect(hornFilter);
      hornFilter.connect(hornGain);
      hornGain.connect(master);

      hornOsc1.start();
      hornOsc2.start();

      this.hornOsc1 = hornOsc1;
      this.hornOsc2 = hornOsc2;
      this.hornGain = hornGain;

      this.initialized = true;
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.46, now, 0.04);
    }
  }

  public update(params: {
    active: boolean;
    speedKmh: number;
    rpm: number; // 0.14..1
    gear: number;
    throttle: boolean;
    braking: boolean;
    steerAbs: number;
    dt: number;
  }): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!params.active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.06);
      this.roadGain?.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
      this.hornGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    // Noticeable torque pause & RPM dip on heavy automatic diesel upshift
    if (params.gear > this.lastGear && params.throttle) {
      this.shiftDip = 0.21;
    }
    this.lastGear = params.gear;
    this.shiftDip = Math.max(0, this.shiftDip - params.dt);

    const speedNorm = Math.min(1, params.speedKmh / 195);
    const rpmClamped = Math.max(0.14, Math.min(1, params.rpm));
    // Deeper fundamental pitch range for heavy 4-cylinder diesel SUV
    const baseFreq = 32 + rpmClamped * 94 + params.gear * 3.8;
    const loadBoost = params.throttle && this.shiftDip <= 0 ? 1.0 : 0.52;

    if (
      this.engineOsc1 &&
      this.engineOsc2 &&
      this.engineSubOsc &&
      this.engineFilter &&
      this.engineGain
    ) {
      this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.502, now, 0.04);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(
        130 + rpmClamped * 440 * loadBoost,
        now,
        0.045
      );
      if (this.clatterLfo && this.clatterDepth) {
        this.clatterLfo.frequency.setTargetAtTime(12 + rpmClamped * 24, now, 0.05);
        this.clatterDepth.gain.setTargetAtTime(
          (1 - speedNorm * 0.55) * 52,
          now,
          0.08
        );
      }

      const targetEngineGain =
        this.shiftDip > 0 ? 0.09 : 0.14 + rpmClamped * 0.16 * loadBoost;
      this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.04);
    }

    // Subtle turbo spool whine under hard diesel acceleration above 40 km/h
    if (this.turboOsc && this.turboGain) {
      const turboOn = params.throttle && this.shiftDip <= 0 && params.speedKmh > 35;
      this.turboOsc.frequency.setTargetAtTime(1150 + rpmClamped * 1450, now, 0.06);
      this.turboGain.gain.setTargetAtTime(
        turboOn ? rpmClamped * 0.016 : 0,
        now,
        0.08
      );
    }

    if (this.roadFilter && this.roadGain) {
      this.roadFilter.frequency.setTargetAtTime(140 + speedNorm * 560, now, 0.08);
      this.roadGain.gain.setTargetAtTime(speedNorm * 0.21, now, 0.08);
    }

    const brakeScreech =
      params.braking && params.speedKmh > 40
        ? Math.min(1, (params.speedKmh - 40) / 75) * 0.15
        : 0;
    const turnScreech =
      params.steerAbs > 0.6 && params.speedKmh > 92
        ? (params.steerAbs - 0.6) * 0.2 * speedNorm
        : 0;
    const targetScreech = Math.min(0.2, Math.max(brakeScreech, turnScreech));

    if (this.screechGain && this.screechFilter) {
      this.screechFilter.frequency.setTargetAtTime(1380 + speedNorm * 480, now, 0.05);
      this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);
    }
  }

  public setHorn(active: boolean): void {
    if (this.hornActive === active) return;
    this.hornActive = active;
    if (!this.initialized || !this.ctx || !this.hornGain || !this.hornOsc1 || !this.hornOsc2) {
      return;
    }
    const now = this.ctx.currentTime;
    if (active) {
      this.hornOsc1.frequency.setValueAtTime(398, now);
      this.hornOsc2.frequency.setValueAtTime(498, now);
      this.hornGain.gain.setTargetAtTime(0.32, now, 0.015);
    } else {
      this.hornGain.gain.setTargetAtTime(0, now, 0.025);
    }
  }

  public playCrash(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(115, now);
    thud.frequency.exponentialRampToValueAtTime(24, now + 0.42);
    thudGain.gain.setValueAtTime(0.92, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.5);

    const crunch = this.ctx.createBufferSource();
    crunch.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.58);
    filter.Q.value = 1.1;
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.8, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    crunch.connect(filter);
    filter.connect(cGain);
    cGain.connect(this.masterGain);
    crunch.start(now);
    crunch.stop(now + 0.68);
  }

  public playScrape(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1150;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.16);
  }

  public playNearMiss(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(840, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + 0.36);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.4);
  }

  public dispose(): void {
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSubOsc?.stop();
      this.clatterLfo?.stop();
      this.turboOsc?.stop();
      this.hornOsc1?.stop();
      this.hornOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // Already closed
    }
    this.initialized = false;
    this.ctx = null;
  }
}
