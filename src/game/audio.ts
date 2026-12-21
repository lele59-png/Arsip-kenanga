// Procedural Web Audio API horror sound engine

export class HorrorAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  private heartbeatTimer = 0;
  private emfTickTimer = 0;
  private stepTimer = 0;
  private lowSanityEventTimer = 4.5;

  constructor() {
    try {
      const savedMute = localStorage.getItem('arsip_kenanga_mute');
      if (savedMute === '1') this.muted = true;
    } catch {
      // ignore storage errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('arsip_kenanga_mute', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      // Generate reusable noise buffer
      const length = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Eerie low ambient drone
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 140;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0;

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc1.frequency.value = 46;

      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.value = 48.5;

      this.droneOsc1.connect(this.droneFilter);
      this.droneOsc2.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      this.droneOsc1.start();
      this.droneOsc2.start();
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  private ambientPreset: 'classic' | 'binaural' | 'whispers' = 'classic';

  public setAmbientPreset(preset: 'classic' | 'binaural' | 'whispers'): void {
    this.ambientPreset = preset;
    if (!this.ctx || !this.droneOsc1 || !this.droneOsc2 || !this.droneFilter) return;
    const now = this.ctx.currentTime;
    if (preset === 'binaural') {
      // Deep Binaural Drone (theta/delta entrainment 40Hz / 44Hz)
      this.droneOsc1.type = 'sine';
      this.droneOsc2.type = 'sine';
      this.droneOsc1.frequency.setTargetAtTime(40, now, 0.2);
      this.droneOsc2.frequency.setTargetAtTime(44.5, now, 0.2);
      this.droneFilter.frequency.setTargetAtTime(95, now, 0.2);
    } else if (preset === 'whispers') {
      // Whispering ethereal drone (hollow formant harmonics)
      this.droneOsc1.type = 'triangle';
      this.droneOsc2.type = 'sawtooth';
      this.droneOsc1.frequency.setTargetAtTime(62, now, 0.2);
      this.droneOsc2.frequency.setTargetAtTime(124, now, 0.2);
      this.droneFilter.frequency.setTargetAtTime(320, now, 0.2);
    } else {
      // Classic eerie low horror drone
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc2.type = 'triangle';
      this.droneOsc1.frequency.setTargetAtTime(46, now, 0.2);
      this.droneOsc2.frequency.setTargetAtTime(48.5, now, 0.2);
      this.droneFilter.frequency.setTargetAtTime(140, now, 0.2);
    }
  }

  public updateAmbience(
    dt: number,
    playing: boolean,
    sanity: number,
    emfLevel: number,
    emfActive: boolean,
    ghostDist: number,
    isMoving: boolean,
    isSprinting: boolean,
    isStone: boolean,
  ): void {
    if (!this.ctx || !this.droneGain || !this.droneOsc1 || !this.droneOsc2 || !this.droneFilter) return;

    const now = this.ctx.currentTime;
    const panic = Math.max(0, Math.min(1, (100 - sanity) / 100));
    const danger = Math.max(0, Math.min(1, 1 - ghostDist / 160));

    // Drone swells with low sanity or approaching ghost
    const targetVol = playing ? 0.045 + panic * 0.08 + danger * 0.11 : 0.028;
    this.droneGain.gain.setTargetAtTime(targetVol, now, 0.25);
    this.droneFilter.frequency.setTargetAtTime(110 + panic * 180 + danger * 240, now, 0.25);
    this.droneOsc2.frequency.setTargetAtTime(48 + panic * 4.5 + danger * 6, now, 0.3);

    if (!playing || this.muted) return;

    // Heartbeat when sanity < 68 or ghost nearby
    if (sanity < 68 || danger > 0.2) {
      const bpm = 52 + panic * 64 + danger * 55;
      const interval = 60 / bpm;
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= interval) {
        this.heartbeatTimer = 0;
        const vol = Math.min(0.45, 0.08 + panic * 0.2 + danger * 0.22);
        this.playHeartbeat(vol);
      }
    }

    // EMF crackling beep
    if (emfActive && emfLevel >= 2) {
      const interval = Math.max(0.09, 0.55 - emfLevel * 0.09);
      this.emfTickTimer += dt;
      if (this.emfTickTimer >= interval) {
        this.emfTickTimer = 0;
        this.playEmfPing(emfLevel);
      }
    }

    // Footsteps
    if (isMoving) {
      const stepInterval = isSprinting ? 0.24 : 0.36;
      this.stepTimer += dt;
      if (this.stepTimer >= stepInterval) {
        this.stepTimer = 0;
        this.playFootstep(isStone, isSprinting);
      }
    } else {
      this.stepTimer = 0.2;
    }

    // Extra eerie ambient audio events when Sanity < 50%
    if (sanity < 50) {
      this.lowSanityEventTimer -= dt;
      if (this.lowSanityEventTimer <= 0) {
        const dread = (50 - sanity) / 50; // 0..1
        this.lowSanityEventTimer = Math.max(3.2, 9.8 - dread * 5.8) + Math.random() * 2.4;
        const roll = Math.random();
        if (roll < 0.24) {
          this.playWallKnock();
        } else if (roll < 0.46) {
          this.playFallingObject();
        } else if (roll < 0.65) {
          this.playDoorCreak();
        } else if (roll < 0.84) {
          this.playDistantFootsteps();
        } else {
          this.playWhisper();
        }
      }
    } else {
      this.lowSanityEventTimer = 3.2;
    }
  }

  private playHeartbeat(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const thump = (offset: number, freq: number, gainAmt: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gainAmt, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };
    thump(0, 68, volume);
    thump(0.18, 56, volume * 0.72);
  }

  private playFootstep(stone: boolean, sprint: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (stone ? 720 : 280) + Math.random() * 140;
    filter.Q.value = stone ? 2.4 : 1.6;

    const g = this.ctx.createGain();
    const vol = sprint ? 0.14 : 0.08;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (stone ? 0.07 : 0.11));

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.5, 0.12);
  }

  private playEmfPing(level: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    const base = 520 + level * 145;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + 0.04);
    g.gain.setValueAtTime(0.018 + level * 0.008, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playClick(pitch = 680): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.055);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playFlashlight(mode: 'OFF' | 'NORMAL' | 'UV'): void {
    this.playClick(mode === 'UV' ? 920 : mode === 'NORMAL' ? 620 : 380);
  }

  public playStunFlash(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Capacitor pop + bright ring
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.42);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      n.connect(ng);
      ng.connect(this.masterGain);
      n.start(now, 0, 0.18);
    }
  }

  public playClueFound(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.16, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.48);
    });
  }

  public playDeduction(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 440, 587.33, 659.25];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.18, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.7);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.72);
    });
  }

  public playGhostStinger(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Dissonant horror chord
    const freqs = [138.59, 146.83, 277.18, 523.25];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.88, now + 0.65);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 820;
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.72);
    });
  }

  private connectWithPan(node: AudioNode, pan: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.masterGain);
    } else {
      node.connect(this.masterGain);
    }
  }

  public playWhisper(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const pan = (Math.random() - 0.5) * 1.4;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + Math.random() * 680, now);
    filter.frequency.linearRampToValueAtTime(380 + Math.random() * 140, now + 0.92);
    filter.Q.value = 7.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.26);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
    src.connect(filter);
    filter.connect(g);
    this.connectWithPan(g, pan);
    src.start(now, Math.random() * 0.5, 1.05);
  }

  public playDoorCreak(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 1.15 + Math.random() * 0.55;
    const pan = Math.random() < 0.5 ? -0.65 : 0.65;

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sawtooth';
    const startF = 115 + Math.random() * 35;
    carrier.frequency.setValueAtTime(startF, now);
    carrier.frequency.exponentialRampToValueAtTime(startF * 0.62, now + dur * 0.45);
    carrier.frequency.exponentialRampToValueAtTime(startF * 1.22, now + dur * 0.85);
    carrier.frequency.exponentialRampToValueAtTime(startF * 0.78, now + dur);

    // Subtle stick-slip wobble on hinge pitch
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(14, now);
    lfo.frequency.linearRampToValueAtTime(7, now + dur);
    lfoGain.gain.value = 9;
    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.linearRampToValueAtTime(980, now + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(410, now + dur);
    bp.Q.value = 5.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.12);
    g.gain.linearRampToValueAtTime(0.032, now + dur * 0.42);
    g.gain.linearRampToValueAtTime(0.075, now + dur * 0.68);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    carrier.connect(bp);
    bp.connect(g);
    this.connectWithPan(g, pan);

    lfo.start(now);
    carrier.start(now);
    lfo.stop(now + dur + 0.05);
    carrier.stop(now + dur + 0.05);
  }

  public playDistantFootsteps(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const steps = 3 + Math.floor(Math.random() * 2);
    const startPan = Math.random() < 0.5 ? -0.8 : 0.8;
    const dir = -startPan;
    const base = this.ctx.currentTime;

    for (let i = 0; i < steps; i++) {
      const t = base + i * (0.48 + Math.random() * 0.08);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260 + Math.random() * 110;

      const g = this.ctx.createGain();
      const vol = 0.055 + (i / steps) * 0.035;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      src.connect(filter);
      filter.connect(g);
      this.connectWithPan(g, startPan + (dir * i) / steps);
      src.start(t, Math.random() * 0.4, 0.22);
    }
  }

  public playWallKnock(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const base = this.ctx.currentTime;
    const pan = (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.4);
    const knocks = 3 + (Math.random() > 0.65 ? 1 : 0);

    for (let i = 0; i < knocks; i++) {
      const t = base + i * (0.28 + Math.random() * 0.08);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 + Math.random() * 28, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.08);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18 + Math.random() * 0.05, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      osc.connect(g);
      this.connectWithPan(g, pan);
      osc.start(t);
      osc.stop(t + 0.12);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 460 + Math.random() * 140;
        bp.Q.value = 2.8;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.09, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        src.connect(bp);
        bp.connect(ng);
        this.connectWithPan(ng, pan);
        src.start(t, Math.random() * 0.5, 0.07);
      }
    }
  }

  public playFallingObject(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const base = this.ctx.currentTime;
    const pan = (Math.random() - 0.5) * 1.5;

    // Initial startled crash + 3 decaying floor bounces
    const hits = [
      { delay: 0, vol: 0.24, freq: 920, dur: 0.18 },
      { delay: 0.17, vol: 0.13, freq: 680, dur: 0.11 },
      { delay: 0.31, vol: 0.075, freq: 520, dur: 0.08 },
      { delay: 0.42, vol: 0.04, freq: 440, dur: 0.06 },
    ];

    for (const hit of hits) {
      const t = base + hit.delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(hit.freq + Math.random() * 220, t);
      bp.Q.value = 1.8;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(hit.vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + hit.dur);

      src.connect(bp);
      bp.connect(g);
      this.connectWithPan(g, pan);
      src.start(t, Math.random() * 0.4, hit.dur + 0.02);

      // Subtle low body thud on first drop
      if (hit.delay === 0) {
        const osc = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(110, t);
        osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
        og.gain.setValueAtTime(0.22, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(og);
        this.connectWithPan(og, pan);
        osc.start(t);
        osc.stop(t + 0.2);
      }
    }
  }

  public playPageFlip(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.11);
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.3, 0.16);
  }

  public playStampThud(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Heavy wooden desk thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);

    // Crisp rubber-ink slap
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920;
      bp.Q.value = 1.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now, 0, 0.09);
    }
  }

  public playPolaroidClick(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // 1. Flash capacitor charge whine
    const charge = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    charge.type = 'sine';
    charge.frequency.setValueAtTime(650, now);
    charge.frequency.exponentialRampToValueAtTime(1850, now + 0.28);
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.15, now + 0.1);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    charge.connect(cg);
    cg.connect(this.masterGain);
    charge.start(now);
    charge.stop(now + 0.35);

    // 2. Shutter click & mechanical snap
    const click = this.ctx.createOscillator();
    const clg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(320, now + 0.28);
    click.frequency.exponentialRampToValueAtTime(80, now + 0.36);
    clg.gain.setValueAtTime(0.25, now + 0.28);
    clg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    click.connect(clg);
    clg.connect(this.masterGain);
    click.start(now + 0.28);
    click.stop(now + 0.4);

    // 3. Photo ejection whir noise
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now + 0.34);
      bp.frequency.linearRampToValueAtTime(2200, now + 0.75);
      bp.Q.value = 4.5;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now + 0.34);
      ng.gain.linearRampToValueAtTime(0.12, now + 0.4);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now + 0.34, 0, 0.5);
    }
  }

  public playCreakyWood(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.45 + Math.random() * 0.25;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const startF = 85 + Math.random() * 35;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 1.6, now + dur * 0.5);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.8, now + dur);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 6.0;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  public playHintChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.001, now + i * 0.09);
      g.gain.linearRampToValueAtTime(0.12, now + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.45);
    });
  }

  public playPianoNote(freq: number): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    // Slightly detuned antique piano feel
    osc2.frequency.setValueAtTime(freq * 1.003, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.28);
    osc2.stop(now + 1.28);
  }

  public playDoorUnlock(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playClick(260);
    setTimeout(() => this.playClick(420), 110);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.45);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 340;
    g.gain.setValueAtTime(0.14, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    osc.start(now + 0.14);
    osc.stop(now + 0.5);
  }

  public playHeal(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [392, 523.25, 659.25];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.1);
      g.gain.setValueAtTime(0.14, now + i * 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.55);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.58);
    });
  }

  public playBellToll(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const partials = [220, 440, 524, 659];
    partials.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.16 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 2.2 - idx * 0.3);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.3);
    });
  }

  public playFlashlightSputter(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850 + Math.random() * 900;
    bp.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    n.start(now, Math.random() * 0.4, 0.06);
  }

  public playArchivistDread(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [196, 207.65, 311.13]; // hollow icy minor-second cluster
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 1.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 2 ? 0.09 : 0.11, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(g);
      this.connectWithPan(g, idx === 0 ? -0.45 : idx === 1 ? 0.45 : 0);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  public playStoryChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [293.66, 349.23, 440, 523.25];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.075, now + i * 0.07 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.07 + 1.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 1.5);
    });
  }

  public playPenScratch(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Sequence of irregular cursive fountain-pen strokes across rough parchment
    const strokes: Array<{ start: number; dur: number; fStart: number; fEnd: number; vol: number }> = [
      { start: 0.0, dur: 0.085, fStart: 2800, fEnd: 4100, vol: 0.09 },
      { start: 0.11, dur: 0.125, fStart: 3500, fEnd: 2450, vol: 0.11 },
      { start: 0.27, dur: 0.068, fStart: 2950, fEnd: 4400, vol: 0.085 },
      { start: 0.37, dur: 0.155, fStart: 3900, fEnd: 2600, vol: 0.1 },
      { start: 0.59, dur: 0.11, fStart: 2650, fEnd: 3850, vol: 0.08 },
      { start: 0.74, dur: 0.19, fStart: 3400, fEnd: 2300, vol: 0.095 },
    ];

    strokes.forEach((st, idx) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const t = now + st.start;
      const pan = -0.18 + (idx / strokes.length) * 0.36; // slight left-to-right writing motion

      // Primary metal nib friction layer
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(st.fStart + (Math.random() - 0.5) * 320, t);
      bp.frequency.exponentialRampToValueAtTime(st.fEnd + (Math.random() - 0.5) * 280, t + st.dur);
      bp.Q.value = 3.8 + Math.random() * 1.6;

      // Subtle micro-flutter on paper grain
      const grainGain = this.ctx.createGain();
      grainGain.gain.setValueAtTime(0.001, t);
      grainGain.gain.linearRampToValueAtTime(st.vol, t + Math.min(0.018, st.dur * 0.25));
      grainGain.gain.setValueAtTime(st.vol * 0.72, t + st.dur * 0.55);
      grainGain.gain.exponentialRampToValueAtTime(0.001, t + st.dur);

      src.connect(bp);
      bp.connect(grainGain);
      this.connectWithPan(grainGain, pan);
      src.start(t, Math.random() * 0.8, st.dur + 0.03);

      // Soft lower parchment drag body
      const bodySrc = this.ctx.createBufferSource();
      bodySrc.buffer = this.noiseBuffer;
      const bodyBp = this.ctx.createBiquadFilter();
      bodyBp.type = 'bandpass';
      bodyBp.frequency.setValueAtTime(780 + Math.random() * 240, t);
      bodyBp.Q.value = 1.5;

      const bodyG = this.ctx.createGain();
      bodyG.gain.setValueAtTime(0.001, t);
      bodyG.gain.linearRampToValueAtTime(st.vol * 0.34, t + 0.015);
      bodyG.gain.exponentialRampToValueAtTime(0.001, t + st.dur);

      bodySrc.connect(bodyBp);
      bodyBp.connect(bodyG);
      this.connectWithPan(bodyG, pan);
      bodySrc.start(t, Math.random() * 0.8, st.dur + 0.03);

      // Occasional tiny nib catch / ink tick at stroke start
      if (idx === 0 || idx === 3 || idx === 5) {
        const tick = this.ctx.createOscillator();
        const tg = this.ctx.createGain();
        tick.type = 'triangle';
        tick.frequency.setValueAtTime(1900 + Math.random() * 500, t);
        tick.frequency.exponentialRampToValueAtTime(620, t + 0.012);
        tg.gain.setValueAtTime(0.025, t);
        tg.gain.exponentialRampToValueAtTime(0.0005, t + 0.014);
        tick.connect(tg);
        this.connectWithPan(tg, pan);
        tick.start(t);
        tick.stop(t + 0.018);
      }
    });
  }

  public playPaperSinge(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Gentle warm paper edge hiss / ember flare
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(980, now);
    hp.frequency.exponentialRampToValueAtTime(2400, now + 0.35);
    hp.Q.value = 1.2;
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.065, now + 0.08);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    hiss.connect(hp);
    hp.connect(hg);
    hg.connect(this.masterGain);
    hiss.start(now, Math.random() * 0.4, 0.62);

    // Delicate dry ember crackles
    const crackles = [0.06, 0.14, 0.25, 0.39, 0.52];
    crackles.forEach((offset) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const t = now + offset + Math.random() * 0.03;
      const c = this.ctx.createBufferSource();
      c.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.value = 2600 + Math.random() * 1400;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.06 + Math.random() * 0.035, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      c.connect(bp);
      bp.connect(cg);
      this.connectWithPan(cg, (Math.random() - 0.5) * 0.8);
      c.start(t, Math.random() * 0.5, 0.03);
    });
  }

  public playJumpscare(kind: 'caught' | 'sanity' | 'corridor' = 'caught', intensity = 1): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const scale = Math.max(0.45, Math.min(1.15, intensity));

    if (kind === 'caught') {
      // 1. Sub-bass chest punch slam
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(108, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
      subG.gain.setValueAtTime(0.48 * scale, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      sub.connect(subG);
      subG.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.65);

      // 2. Screeching dissonant bowed-metal cluster
      const cluster = [233.08, 246.94, 493.88, 932.33, 1318.5];
      cluster.forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(f * (1 + (Math.random() - 0.5) * 0.04), now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.92);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1100 + idx * 320, now);
        bp.frequency.exponentialRampToValueAtTime(520, now + 0.9);
        bp.Q.value = 3.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((0.12 / (idx * 0.35 + 1)) * scale, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.96);
        osc.connect(bp);
        bp.connect(g);
        this.connectWithPan(g, idx % 2 === 0 ? -0.55 : 0.55);
        osc.start(now);
        osc.stop(now + 1.0);
      });

      // 3. Sharp shriek noise burst
      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2200, now);
        bp.frequency.exponentialRampToValueAtTime(640, now + 0.48);
        bp.Q.value = 1.6;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.32 * scale, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(this.masterGain);
        n.start(now, Math.random() * 0.3, 0.54);
      }
      return;
    }

    if (kind === 'sanity') {
      // Ear-ringing tinnitus shriek + violent gasp + low drop
      [1864.66, 2093.0].forEach((f, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.linearRampToValueAtTime(f * 0.94, now + 1.3);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.095 * scale, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
        osc.connect(g);
        this.connectWithPan(g, idx === 0 ? -0.35 : 0.35);
        osc.start(now);
        osc.stop(now + 1.4);
      });

      const drop = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drop.type = 'sawtooth';
      drop.frequency.setValueAtTime(165, now);
      drop.frequency.exponentialRampToValueAtTime(32, now + 0.85);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      dg.gain.setValueAtTime(0.26 * scale, now);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      drop.connect(lp);
      lp.connect(dg);
      dg.connect(this.masterGain);
      drop.start(now);
      drop.stop(now + 0.92);

      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1400;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.24 * scale, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        n.connect(hp);
        hp.connect(ng);
        ng.connect(this.masterGain);
        n.start(now, Math.random() * 0.4, 0.45);
      }
      return;
    }

    // 'corridor': directional startling shadow sting in dark hallway
    const pan = Math.random() < 0.5 ? -0.78 : 0.78;
    const hit = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    hit.type = 'triangle';
    hit.frequency.setValueAtTime(92, now);
    hit.frequency.exponentialRampToValueAtTime(30, now + 0.34);
    hg.gain.setValueAtTime(0.32 * scale, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    hit.connect(hg);
    this.connectWithPan(hg, pan);
    hit.start(now);
    hit.stop(now + 0.38);

    [311.13, 329.63, 622.25].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.82, now + 0.46);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1280;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.095 * scale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(bp);
      bp.connect(g);
      this.connectWithPan(g, pan);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  public playThunder(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.exponentialRampToValueAtTime(18, now + 1.2);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.5);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now, 0, 1.8);
    }
  }
}
