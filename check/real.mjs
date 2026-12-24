// Can a few dozen answers tell what pressure costs someone? Checked against real people whose true cost is known.
import { readFileSync } from 'node:fs';
import { measure, rng, quantile } from '../src/engine.js';

const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').slice(1).map(l => { const [p, h, r, s, k] = l.split(','); return { p, h: +h, right: +r, sec: +s, k }; });
// Every other person set the engine's starting assumptions. The rest, below, were never used for that.
const people = [...new Set(rows.map(r => r.p))].filter((_, i) => i % 2 === 1), tries = +(process.argv[3] || 30), random = rng(11);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
// How hard each kind of word is, from everyone else's calm answers.
const kinds = [...new Set(rows.map(r => r.k))], hard = {};
for (const k of kinds) { const a = mean(rows.filter(r => r.k === k && !r.h).map(r => r.right)); hard[k] = -Math.log(Math.max(0.02, (a - 0.5) / Math.max(0.02, 1 - a))); }
const mid = mean(Object.values(hard)); for (const k of kinds) hard[k] -= mid;

// `node check/real.mjs real.csv dots` prints one visit's worth of answers from each person, first draw, nothing picked. It feeds the chart in made.html.
const one = (p, calm, hurried, seed) => {
  const mine = rows.filter(r => r.p === p), a = mine.filter(r => !r.h), b = mine.filter(r => r.h), pick = (l, m) => Array.from({ length: m }, () => random.pick(l));
  const trials = random.shuffle([...pick(a, calm), ...pick(b, hurried)]).map(r => ({ pressure: r.h ? 'clock' : null, right: r.right, sec: r.sec * 12, difficulty: hard[r.k], usual: 0 }));
  const m = measure(trials, { guess: 0.5, seed }).costs.clock, round = x => Math.round(x * 10) / 10;
  return { real: round(100 * (mean(a.map(r => r.right)) - mean(b.map(r => r.right)))), mid: round(m.mid), lo: round(m.lo), hi: round(m.hi) };
};
if (process.argv[3] === 'dots') { console.log(JSON.stringify(people.map((p, i) => one(p, 14, 8, i + 1)))); process.exit(); }

for (const [calm, hurried] of [[14, 8], [40, 24], [200, 200]]) {
  let inside = 0, near = [], raw = [], slower = 0, n = 0; const truth = [], guess = [];
  for (const p of people) {
    const mine = rows.filter(r => r.p === p), a = mine.filter(r => !r.h), b = mine.filter(r => r.h), real = 100 * (mean(a.map(r => r.right)) - mean(b.map(r => r.right)));
    const got = [];
    for (let t = 0; t < tries; t++) {
      const pick = (l, m) => Array.from({ length: m }, () => random.pick(l)), A = pick(a, calm), B = pick(b, hurried);
      const trials = random.shuffle([...A, ...B]).map(r => ({ pressure: r.h ? 'clock' : null, right: r.right, sec: r.sec * 12, difficulty: hard[r.k], usual: 0 }));
      const m = measure(trials, { guess: 0.5, draws: 700, seed: t + 1 }).costs.clock;
      inside += real >= m.lo && real <= m.hi; near.push(Math.abs(m.mid - real)); raw.push(Math.abs(100 * (mean(A.map(r => r.right)) - mean(B.map(r => r.right))) - real)); slower += m.drag.mid < 1; n++; got.push(m.mid);
    }
    truth.push(real); guess.push(mean(got));
  }
  console.log(`${calm} calm + ${hurried} hurried: true cost inside the band ${(100 * inside / n).toFixed(0)}% of the time (band aims for 80%), off by ${mean(near).toFixed(1)} marks (plain subtraction: ${mean(raw).toFixed(1)}), spotted the rushing ${(100 * slower / n).toFixed(0)}%, average true ${mean(truth).toFixed(1)} average said ${mean(guess).toFixed(1)}`);
}
