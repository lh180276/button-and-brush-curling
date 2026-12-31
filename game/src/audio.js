// Synthesised rink sound with WebAudio — no audio files, no network.
// Stone rumble follows the delivered stone's speed, granite clacks on
// contact, brush swishes while sweeping, and a soft crowd swell scores an end.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumble = null;
    this.brush = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  noiseBuffer(seconds = 2) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // brown-ish, like granite on pebbled ice
      data[i] = last * 2.4;
    }
    return buffer;
  }

  startLoops() {
    if (!this.ensure() || this.rumble) return;
    const mk = (freq, q) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(3);
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start();
      return { src, filter, gain };
    };
    this.rumble = mk(180, 0.7);
    this.brush = mk(2400, 0.5);
  }

  /** Call every frame: stoneSpeed 0..7, sweep 0..1. */
  updateLoops(stoneSpeed, sweep) {
    if (!this.ctx || !this.rumble) return;
    const t = this.ctx.currentTime;
    const rumbleLevel = Math.min(0.5, stoneSpeed * 0.085);
    this.rumble.gain.gain.setTargetAtTime(rumbleLevel, t, 0.08);
    this.rumble.filter.frequency.setTargetAtTime(120 + stoneSpeed * 46, t, 0.1);
    this.brush.gain.gain.setTargetAtTime(sweep * 0.16, t, 0.05);
  }

  clack(strength = 0.6) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32 * strength + 0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  release() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  crowd(good = true) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2.4);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(good ? 900 : 520, t);
    filter.frequency.linearRampToValueAtTime(good ? 1250 : 420, t + 0.7);
    filter.Q.value = 0.45;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(good ? 0.22 : 0.1, t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + 2.3);
  }

  uiClick() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 740;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.1);
  }
}
