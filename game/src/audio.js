// Synthesised sound for Cinder Clash: every effect is built from WebAudio
// oscillators and noise, so the game ships no audio files at all. The
// mixer stays silent until the player first interacts (browsers require a
// gesture before audio), and M toggles mute. Nothing here throws when
// audio is unavailable: a missing AudioContext just means silence.

const NOTE_NAMES = {
  hit: 150,
  block: 320,
  special: 740,
  jump: 520,
  ko: 70,
  bell: 880,
  click: 660,
};

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.enabled = true;
  }

  /** Create the context on the first user gesture; safe to call often. */
  unlock() {
    if (this.context || typeof window === 'undefined') return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) {
      this.enabled = false;
      return;
    }
    try {
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.35;
      this.master.connect(this.context.destination);
    } catch {
      this.enabled = false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setValueAtTime(muted ? 0 : 0.35, this.context.currentTime);
    }
  }

  /** A short oscillator blip: frequency, seconds, shape, and slide. */
  tone(freq, duration, type = 'square', slideTo = null, volume = 0.5) {
    if (!this.enabled || !this.context || this.muted) return;
    try {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // A blip is decoration; never let it break the fight.
    }
  }

  /** A burst of filtered noise, for impacts and whooshes. */
  noise(duration, volume = 0.4, lowpass = 1200) {
    if (!this.enabled || !this.context || this.muted) return;
    try {
      const now = this.context.currentTime;
      const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
    } catch {
      // Noise is decoration; never let it break the fight.
    }
  }

  playHit() {
    this.tone(NOTE_NAMES.hit, 0.09, 'square', 70, 0.55);
    this.noise(0.08, 0.35, 900);
  }

  playBlock() {
    this.tone(NOTE_NAMES.block, 0.05, 'triangle', 240, 0.4);
  }

  playSpecial() {
    this.tone(NOTE_NAMES.special, 0.22, 'sawtooth', 180, 0.4);
    this.noise(0.18, 0.2, 3200);
  }

  playJump() {
    this.tone(NOTE_NAMES.jump, 0.12, 'sine', 900, 0.25);
  }

  playKo() {
    this.tone(NOTE_NAMES.ko, 0.5, 'sawtooth', 32, 0.6);
    this.noise(0.45, 0.5, 500);
  }

  playBell() {
    this.tone(NOTE_NAMES.bell, 0.35, 'sine', null, 0.4);
    this.tone(NOTE_NAMES.bell * 1.5, 0.4, 'sine', null, 0.25);
  }

  playClick() {
    this.tone(NOTE_NAMES.click, 0.06, 'sine', null, 0.3);
  }
}
