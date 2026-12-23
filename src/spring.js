export const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One number with weight. Everything that moves here is one of these.
export class Spring {
  constructor(x = 0, stiffness = 60, damping = 9) { this.x = x; this.goal = x; this.v = 0; this.k = stiffness; this.c = damping; }
  step(dt) {
    if (calmMotion.matches) { this.x = this.goal; this.v = 0; return this.x; }
    for (let i = 0; i < 4; i++) { this.v += ((this.goal - this.x) * this.k - this.v * this.c) * dt / 4; this.x += this.v * dt / 4; }
    return this.x;
  }
  set(x) { this.x = this.goal = x; this.v = 0; }
}

// The exam's own clock. It stops when you pause or leave the tab, so nobody loses time by looking away.
export const LEFT = Symbol('left the hall');
export class Clockwork {
  constructor() { this.now = 0; this.paused = false; this.jobs = new Set(); this.watchers = new Set(); }
  tick(dt) {
    for (const w of this.watchers) w(dt, this.paused);
    if (this.paused) return;
    this.now += dt;
    for (const j of [...this.jobs]) if (this.now >= j.at) { this.jobs.delete(j); j.done(); }
  }
  wait(seconds) { return new Promise((done, stop) => this.jobs.add({ at: this.now + seconds, done, stop })); }
  clear() { const all = [...this.jobs]; this.jobs.clear(); for (const j of all) j.stop(LEFT); }
}
