// TOP CHIEF: The Culinary Showdown — Procedural Web Audio Engine
// Zero external audio files required: 100% offline-ready, crisp tactile feedback.
// Follows Assignment 4 Audio Discipline: low-passed ambient jazz, no constant sizzle masking warnings,
// unique cues for grease-fire telegraph, Ghost whisper, Cleaver Slam, and 3-pitch wooden-spoon UI ticks.

class TopChiefAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicPlaying = false;
    this.musicTimer = null;
    this.beatIndex = 0;
    this.urgency = 0; // 0..1 as countdown nears end
    this.sizzleNode = null;
    this.sizzleGain = null;
    this.sizzleFilter = null;
    this.chargeOsc = null;
    this.chargeGain = null;
    this.uiTickVariant = 0;
    this.heartbeatTimer = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.72;
    this.masterGain.connect(this.ctx.destination);

    // Low-passed music bus per Assignment 4 Audio Discipline (never masks high-freq warnings)
    const musicLP = this.ctx.createBiquadFilter();
    musicLP.type = 'lowpass';
    musicLP.frequency.value = 1450;
    musicLP.Q.value = 0.7;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.24;
    this.musicGain.connect(musicLP);
    musicLP.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.85;
    this.sfxGain.connect(this.masterGain);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // --- "STREET SIZZLE" UPBEAT JAZZ LOOP (speeds up with timer urgency!) ---
  startMusic() {
    this.init();
    if (!this.ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.beatIndex = 0;
    this._scheduleNextBeat();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopSizzle();
    this.stopCharge();
  }

  setUrgency(u) {
    this.urgency = Math.max(0, Math.min(1, u));
  }

  _scheduleNextBeat() {
    if (!this.musicPlaying || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Tempo rises smoothly from 118 BPM to 148 BPM in the final seconds
    const bpm = 118 + this.urgency * 30;
    const eighthMs = (60 / bpm / 2) * 1000;
    const swing = (this.beatIndex % 2 === 1) ? 0.82 : 1.18;

    // Walking upright jazz bassline in D minor / G7 / Cmaj7 / A7
    const bassNotes = [
      146.83, 174.61, 220.00, 196.00,
      196.00, 246.94, 293.66, 261.63,
      130.81, 164.81, 196.00, 246.94,
      220.00, 196.00, 174.61, 164.81
    ];
    if (this.beatIndex % 2 === 0) {
      const freq = bassNotes[(this.beatIndex / 2) % bassNotes.length];
      this._playJazzBass(now, freq, 0.28);
    }

    // Brushed ride cymbal on swing eighth notes
    this._playBrushHit(now, this.beatIndex % 2 === 0 ? 0.08 : 0.045);

    // Warm electric piano comp chords on off-beats
    if (this.beatIndex % 4 === 2) {
      const chords = [
        [293.66, 349.23, 440.00, 523.25], // Dm7
        [392.00, 493.88, 587.33, 698.46], // G7
        [261.63, 329.63, 392.00, 493.88], // Cmaj7
        [220.00, 277.18, 329.63, 392.00], // A7
      ];
      const bar = Math.floor(this.beatIndex / 8) % chords.length;
      chords[bar].forEach(f => this._playRhodesNote(now, f, 0.16, 0.045));
    }

    this.beatIndex = (this.beatIndex + 1) % 32;
    this.musicTimer = setTimeout(() => this._scheduleNextBeat(), eighthMs * swing);
  }

  _playJazzBass(time, freq, dur) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.45, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playRhodesNote(time, freq, dur, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playBrushHit(time, vol) {
    const bufSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 3200;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(time);
  }

  // --- UI FEEDBACK (Assignment 4: 3-pitch wooden-spoon tick on hover, crisp ding on click) ---
  playUIHover() {
    this.init();
    if (!this.ctx || this.muted) return;
    const pitches = [520, 585, 650];
    const freq = pitches[this.uiTickVariant % 3];
    this.uiTickVariant++;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.032);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  playUIClick() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.07);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  // --- GAMEPLAY SFX ---
  playPickup(isWrong = false) {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isWrong ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isWrong ? 220 : 440, t);
    osc.frequency.exponentialRampToValueAtTime(isWrong ? 155 : 680, t + 0.09);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playChop(streak = 1) {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Crisp wooden board thock + steel slice
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const basePitch = 210 + Math.min(streak, 10) * 28;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(basePitch * 1.4, t);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.45, t + 0.045);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);

    // Quick knife metallic swish
    this._playNoiseBurst(t, 0.03, 2800, 0.16);
  }

  startCharge() {
    this.init();
    if (!this.ctx || this.muted || this.chargeOsc) return;
    const t = this.ctx.currentTime;
    this.chargeOsc = this.ctx.createOscillator();
    this.chargeGain = this.ctx.createGain();
    this.chargeOsc.type = 'sawtooth';
    this.chargeOsc.frequency.setValueAtTime(110, t);
    this.chargeOsc.frequency.linearRampToValueAtTime(340, t + 1.2);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;

    this.chargeGain.gain.setValueAtTime(0.02, t);
    this.chargeGain.gain.linearRampToValueAtTime(0.22, t + 1.15);

    this.chargeOsc.connect(lp);
    lp.connect(this.chargeGain);
    this.chargeGain.connect(this.sfxGain);
    this.chargeOsc.start(t);
  }

  stopCharge() {
    if (this.chargeOsc) {
      try { this.chargeOsc.stop(); } catch (_) {}
      this.chargeOsc.disconnect();
      this.chargeOsc = null;
    }
    if (this.chargeGain) {
      this.chargeGain.disconnect();
      this.chargeGain = null;
    }
  }

  playCleaverSlam() {
    this.stopCharge();
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Heavy bass thud
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.24);
    g.gain.setValueAtTime(0.65, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    sub.connect(g);
    g.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.3);

    // Metallic ring + wood crack
    this._playNoiseBurst(t, 0.12, 1600, 0.38);
    const ring = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1180, t);
    ring.frequency.exponentialRampToValueAtTime(880, t + 0.22);
    rg.gain.setValueAtTime(0.24, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    ring.connect(rg);
    rg.connect(this.sfxGain);
    ring.start(t);
    ring.stop(t + 0.25);
  }

  playDash(overOil = false) {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._playNoiseBurst(t, 0.18, overOil ? 2200 : 1200, 0.24);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(overOil ? 380 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(overOil ? 760 : 520, t + 0.14);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  updateSizzle(active, heat01) {
    if (!active || this.muted) {
      this.stopSizzle();
      return;
    }
    this.init();
    if (!this.ctx) return;
    if (!this.sizzleNode) {
      const bufSize = this.ctx.sampleRate * 1.5;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.value = 0.04;

      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start();

      this.sizzleNode = src;
      this.sizzleFilter = bp;
      this.sizzleGain = g;
    }
    const t = this.ctx.currentTime;
    this.sizzleFilter.frequency.setTargetAtTime(1800 + heat01 * 3800, t, 0.06);
    this.sizzleGain.gain.setTargetAtTime(0.03 + heat01 * 0.14, t, 0.06);
  }

  stopSizzle() {
    if (this.sizzleNode) {
      try { this.sizzleNode.stop(); } catch (_) {}
      this.sizzleNode.disconnect();
      this.sizzleNode = null;
      this.sizzleFilter = null;
      this.sizzleGain = null;
    }
  }

  playFireWarning() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Rapid double pulse warning per Assignment 2/4
    [0, 0.13].forEach(offset => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(640, t + offset);
      osc.frequency.linearRampToValueAtTime(840, t + offset + 0.08);
      g.gain.setValueAtTime(0.16, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.095);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.1);
    });
  }

  playFirePutOut() {
    this.init();
    if (!this.ctx || this.muted) return;
    this._playNoiseBurst(this.ctx.currentTime, 0.25, 1900, 0.34);
  }

  playGhostWhisper() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Ethereal airy minor-9th shimmer
    [587.33, 739.99, 880, 1108.73, 1318.5].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.07);
      osc.frequency.linearRampToValueAtTime(f * 1.03, t + idx * 0.07 + 0.65);
      g.gain.setValueAtTime(0.001, t + idx * 0.07);
      g.gain.linearRampToValueAtTime(0.09, t + idx * 0.07 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.72);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + idx * 0.07);
      osc.stop(t + idx * 0.07 + 0.75);
    });
  }

  playPowerup() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.06);
      g.gain.setValueAtTime(0.2, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.24);
    });
  }

  playPlateDrop(good = true) {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(good ? 720 : 340, t);
    osc.frequency.exponentialRampToValueAtTime(good ? 1080 : 240, t + 0.12);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playServeFanfare(win = true) {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392.00, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.11);
      g.gain.setValueAtTime(0.26, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.38);
    });
  }

  playCoin() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [987.77, 1318.51].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.18, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.22);
    });
  }

  // Assignment 4 Audio Discipline: Unique steal chime when Sneaky Sly swipes an ingredient!
  playStealAlert() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [740, 554.37, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.075);
      g.gain.setValueAtTime(0.24, t + i * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.075);
      osc.stop(t + i * 0.075 + 0.15);
    });
  }

  // Punchy Snatch Back grab sound when Nour takes her item back from Sneaky Sly!
  playSnatchBack() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._playNoiseBurst(t, 0.08, 2200, 0.3);
    [587.33, 987.77, 1174.66].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.045);
      g.gain.setValueAtTime(0.26, t + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.2);
    });
  }

  playHeartbeat() {
    this.init();
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.16].forEach((off, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 74 : 58, t + off);
      osc.frequency.exponentialRampToValueAtTime(34, t + off + 0.12);
      g.gain.setValueAtTime(idx === 0 ? 0.32 : 0.22, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.15);
    });
  }

  _playNoiseBurst(time, dur, freq, vol) {
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(time);
  }
}

window.TopChiefAudio = TopChiefAudio;
