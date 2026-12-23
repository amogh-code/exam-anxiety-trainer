// Pretend students with a known cost sit one whole visit. Does the engine find it, and does it stay quiet when there is none?
import { measure, rng, logistic, PRESSURES } from '../src/engine.js';
import { Papers } from '../src/questions.js';

const many = +(process.argv[2] || 150), random = rng(23);
for (const cost of [0, 0.6, 1.2, 2]) {
  let inside = 0, costs = 0, bluff = 0, worst = 0, off = 0, lost = 0;
  for (let i = 0; i < many; i++) {
    const skill = 0.6 + random() * 1.4, papers = new Papers(random), trials = [], target = random.pick(PRESSURES.slice(0, 5));
    const sit = (pressure, n) => { for (let q = 0; q < n; q++) { const { difficulty } = papers.next(), hit = pressure === target ? cost : pressure === 'works' ? cost : 0; trials.push({ pressure, difficulty, right: random() < 0.25 + 0.75 * logistic(skill - difficulty - hit), sec: 7 * Math.exp(random.normal() * 0.4) }); } };
    sit(null, 6); sit(null, 2); sit('works', 8);
    for (const p of PRESSURES.slice(0, 5)) { sit(null, 2); sit(p, 6); }
    const m = measure(trials, { draws: 600, seed: i }).costs, one = m[target], real = 75 * trials.reduce((s, t) => s + logistic(skill - t.difficulty) - logistic(skill - t.difficulty - cost), 0) / trials.length;
    inside += real >= one.lo && real <= one.hi; costs += one.verdict === 'costs'; bluff += one.verdict === 'bluff'; off += Math.abs(one.mid - real); lost += real;
    worst += PRESSURES.slice(0, 5).every(p => m[p].mid <= one.mid);
  }
  const pct = x => `${Math.round(100 * x / many)}%`;
  console.log(`cost ${cost}: true cost inside the band ${pct(inside)}, says "costs you" ${pct(costs)}, says "all bluff" ${pct(bluff)}, picks the right culprit of five ${pct(worst)}, off by ${(off / many).toFixed(1)} marks, true cost on average ${(lost / many).toFixed(1)}`);
}
