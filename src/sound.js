// The room's sound. Recordings are CC0 clips; the bell, clock, phone and thumps are worked out here.
const CLIPS = ['chair1', 'chair2', 'chair3', 'cough1', 'cough2', 'throat1', 'throat2', 'chalk', 'page', 'pencil', 'walk', 'fan', 'room'];
// How a round metal plate with a free edge really rings (its first seven notes, as ratios; Leissa, 1969).
const PLATE = [[1, 1, 4.6], [1.73, 0.55, 3.4], [2.33, 0.8, 2.8], [3.91, 0.34, 1.7], [4.11, 0.42, 1.5], [6.3, 0.22, 0.8], [6.71, 0.2, 0.7], [9.2, 0.12, 0.35]];

export class Sound {
  static plate = PLATE;
  constructor(names = CLIPS) { this.names = names; this.on = false; this.clips = {}; this.beds = {}; }
  // Off until someone turns it on. Browsers also want a touch first.
  wake() {
    if (!this.on) return;
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(), n = Math.floor(c.sampleRate * 1.9), tail = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = tail.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const t = i / n, w = Math.random() * 2 - 1; low += (w - low) * (0.75 - 0.6 * t); d[i] = low * (1 - t) ** 3.2; } }
    this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0;
    const limit = c.createDynamicsCompressor(); this.out.connect(limit).connect(c.destination);
    this.hall = c.createConvolver(); this.hall.buffer = tail; const wet = c.createGain(); wet.gain.value = 0.5; this.hall.connect(wet).connect(this.out);
    this.loading = Promise.all(this.names.map(async name => {
      try { const r = await fetch(new URL(`../assets/sound/${name}.mp3`, import.meta.url)); this.clips[name] = await c.decodeAudioData(await r.arrayBuffer()); } catch { /* a missing clip is silence, not a failure */ }
    })).then(() => { this.bed('room', 0.55); this.bed('fan', 0.35); });
  }
  turn(on) { this.on = on; this.wake(); if (this.out) this.out.gain.setTargetAtTime(this.on ? 0.9 : 0, this.ctx.currentTime, 0.05); }
  bed(name, level, seconds = 0.8) {
    if (!this.ctx) return;
    if (!this.beds[name]) {
      if (!this.clips[name]) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.clips[name]; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.out); s.start(); this.beds[name] = g.gain;
    }
    this.beds[name].setTargetAtTime(level, this.ctx.currentTime, seconds / 3);
  }
  // Somewhere in the hall: x right, y up, z towards you. The listener looks down the hall, along -z.
  place(at, wet = 0.5) {
    const c = this.ctx, g = c.createGain();
    if (at) { const p = new PannerNode(c, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: 0.9, positionX: at[0], positionY: (at[1] ?? 1.1) - 1.38, positionZ: at[2] - 0.25 }); g.connect(p).connect(this.out); } else g.connect(this.out);
    const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.hall);
    return g;
  }
  play(name, at, level = 1, rate = 1) {
    const b = this.clips[name]; if (!this.ctx || !b) return;
    const s = this.ctx.createBufferSource(), g = this.place(at); s.buffer = b; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = level; s.connect(g); s.start(); return s;
  }
  tone(freq, level, decay, { at, type = 'sine', wet = 0.4, bend = 1, delay = 0 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, t + decay);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.003); g.gain.exponentialRampToValueAtTime(1e-4, t + decay); o.connect(g).connect(this.place(at, wet)); o.start(t); o.stop(t + decay + 0.05);
  }
  hiss(level, decay, freq, { at, q = 1, wet = 0.4, delay = 0 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, n = Math.ceil(c.sampleRate * decay), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = level; s.connect(f).connect(g).connect(this.place(at, wet)); s.start(t);
  }
  bell(power = 1) {
    for (const [ratio, level, decay] of PLATE) for (const d of [-0.0016, 0.0021]) this.tone(312 * ratio * (1 + d), 0.17 * level * power * (ratio > 3 ? power : 1), decay, { wet: 0.7 });
    this.hiss(0.5 * power, 0.05, 2600); this.tone(120, 0.3 * power, 0.12);
  }
  tick(level = 0.1) { this.hiss(level * 3, 0.022, 3300, { at: [1.6, 2.2, -3.2], q: 3, wet: 0.8 }); this.tone(1500, level * 0.5, 0.03, { at: [1.6, 2.2, -3.2] }); }
  heart(level = 0.4) { this.tone(56, level, 0.17, { bend: 0.6, wet: 0 }); this.tone(50, level * 0.7, 0.2, { bend: 0.6, wet: 0, delay: 0.19 }); }
  phone(at) { for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) this.tone(i % 2 ? 1046 : 1318, 0.16, 0.09, { at, type: 'square', delay: r * 1.3 + i * 0.065 }); }
  thump(at) { this.tone(82, 0.9, 0.22, { at, bend: 0.5 }); this.hiss(0.6, 0.09, 420, { at }); }
  tin(at) { for (let i = 0; i < 9; i++) { const d = i * 0.06 * (1 + Math.random()); this.hiss(0.5, 0.05, 1800 + Math.random() * 3000, { at, q: 4, delay: d }); this.tone(1700 + Math.random() * 2600, 0.12, 0.12, { at, delay: d }); } this.tone(210, 0.4, 0.12, { at }); }
  clunk() { this.tone(70, 0.8, 0.3, { bend: 0.5, wet: 1 }); this.hiss(0.5, 0.05, 900, { wet: 1 }); }
  buzz() { this.tone(100, 0.12, 0.5, { type: 'sawtooth', wet: 0.6 }); this.tone(200, 0.05, 0.4, { type: 'square', wet: 0.6 }); }
}
