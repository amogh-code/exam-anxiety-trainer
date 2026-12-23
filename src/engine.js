// Works out what pressure costs one person, from a handful of answers.
//
// Every answer is either calm or taken under one kind of pressure. Two things are estimated:
//   right or wrong:  P(right) = guess + (1 - guess) * logistic(skill - difficulty + practice - cost[pressure])
//   seconds taken:   log(seconds) = pace + usual(question) - practice + drag[pressure] + noise
// The costs start at "no effect" and lean on each other, so eight answers can't shout.

export const PRESSURES = ['clock', 'eyes', 'rivals', 'stakes', 'racket', 'works'];

// A small, fast, seedable random source (mulberry32).
export function rng(seed = 1) {
  let a = seed >>> 0, spare = null;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = list => list[Math.floor(next() * list.length)];
  next.shuffle = list => {
    const l = [...list];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  };
  next.normal = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    const r = Math.sqrt(-2 * Math.log(1 - next())), t = 2 * Math.PI * next();
    spare = r * Math.sin(t);
    return r * Math.cos(t);
  };
  return next;
}

export const logistic = x => 1 / (1 + Math.exp(-x));
export const quantile = (sorted, q) => {
  const p = (sorted.length - 1) * q, i = Math.floor(p), f = p - i;
  return sorted[i] + (f ? (sorted[i + 1] - sorted[i]) * f : 0);
};

const PRIOR = {
  skill: [1.2, 1.2],          // mean and sd on the log-odds scale
  practice: [0.15, 0.2],      // gain per 20 questions
  usual: 0.5,                 // what an unknown pressure usually costs
  shared: 0.7, own: 0.7,      // sd of the cost all pressures share, and of each one's own part
};

// Elliptical slice sampling (Murray, Adams and MacKay, 2010): exact draws for a normal prior and any likelihood.
function sample(trials, { guess, draws, random, prior = PRIOR }) {
  const n = PRESSURES.length, dim = 3 + n;             // skill, practice, shared, own...
  const mean = [prior.skill[0], prior.practice[0], prior.usual, ...Array(n).fill(0)];
  const sd = [prior.skill[1], prior.practice[1], prior.shared, ...Array(n).fill(prior.own)];
  const rows = trials.map((t, i) => ({ c: PRESSURES.indexOf(t.pressure), d: t.difficulty || 0, k: (t.at ?? i) / 20, y: t.right ? 1 : 0 }));
  const loglik = z => {
    let sum = 0;
    for (const r of rows) {
      const eta = mean[0] + sd[0] * z[0] - r.d + (mean[1] + sd[1] * z[1]) * r.k - (r.c < 0 ? 0 : mean[2] + sd[2] * z[2] + sd[3 + r.c] * z[3 + r.c]);
      const p = guess + (1 - guess) * logistic(eta);
      sum += Math.log(r.y ? p : 1 - p);
    }
    return sum;
  };
  let z = Array(dim).fill(0), now = loglik(z);
  const out = [], burn = 300;
  for (let it = 0; it < draws + burn; it++) {
    const nu = z.map(() => random.normal()), floor = now + Math.log(1 - random());
    let angle = random() * 2 * Math.PI, lo = angle - 2 * Math.PI, hi = angle;
    for (;;) {
      const c = Math.cos(angle), s = Math.sin(angle), trial = z.map((v, i) => v * c + nu[i] * s), ll = loglik(trial);
      if (ll > floor) { z = trial; now = ll; break; }
      if (angle < 0) lo = angle; else hi = angle;
      angle = lo + random() * (hi - lo);
    }
    if (it >= burn) {
      out.push({
        skill: mean[0] + sd[0] * z[0],
        practice: mean[1] + sd[1] * z[1],
        cost: PRESSURES.map((_, i) => mean[2] + sd[2] * z[2] + sd[3 + i] * z[3 + i]),
      });
    }
  }
  return out;
}

// Seconds: a small Bayesian straight-line fit on the log scale. Gives the drag of each pressure as a multiple.
function pace(trials) {
  const used = trials.filter(t => t.sec > 0 && !t.out);
  const present = PRESSURES.filter(p => used.some(t => t.pressure === p)), dim = 2 + present.length;
  // Prior: about 7 seconds a question (give or take a lot), practice near none, drag near none (sd about 30%).
  const A = Array.from({ length: dim }, (_, i) => Array.from({ length: dim }, (_, j) => (i !== j ? 0 : i === 0 ? 0.25 : i === 1 ? 25 : 11)));
  const b = Array(dim).fill(0), s2 = 0.2;
  b[0] = 0.25 * Math.log(7);
  used.forEach((t, i) => {
    const x = [1, -(t.at ?? i) / 20, ...present.map(p => (t.pressure === p ? 1 : 0))], y = Math.log(t.sec) - (t.usual || 0);
    for (let r = 0; r < dim; r++) { b[r] += x[r] * y / s2; for (let c = 0; c < dim; c++) A[r][c] += x[r] * x[c] / s2; }
  });
  const inv = invert(A), m = inv.map(row => row.reduce((s, v, i) => s + v * b[i], 0)), drag = {};
  present.forEach((p, i) => {
    const sd = Math.sqrt(inv[2 + i][2 + i]), at = m[2 + i];
    drag[p] = { mid: Math.exp(at), lo: Math.exp(at - 1.2816 * sd), hi: Math.exp(at + 1.2816 * sd) };
  });
  return { base: Math.exp(m[0]), drag };
}

function invert(M) {
  const n = M.length, A = M.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    const d = A[i][i];
    for (let j = 0; j < 2 * n; j++) A[i][j] /= d;
    for (let r = 0; r < n; r++) {
      const f = r === i ? 0 : A[r][i];
      if (f) for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[i][j];
    }
  }
  return A.map(r => r.slice(n));
}

// trials: [{ pressure: null | 'clock' ..., right, sec, out, difficulty, usual }]
// Returns, for each pressure sat, the marks it costs out of 100 on this same mix of questions.
export function measure(trials, { guess = 0.25, draws = 3000, seed = 7, prior } = {}) {
  const random = rng(seed), posterior = sample(trials, { guess, draws, random, prior });
  const mix = trials.map(t => t.difficulty || 0), mid = trials.length / 40;
  const p = eta => guess + (1 - guess) * logistic(eta);
  const time = pace(trials), costs = {};
  PRESSURES.forEach((name, c) => {
    if (!trials.some(t => t.pressure === name)) return;
    const marks = posterior.map(s => {
      let d = 0;
      for (const m of mix) { const e = s.skill - m + s.practice * mid; d += p(e) - p(e - s.cost[c]); }
      return 100 * d / mix.length;
    }).sort((a, b) => a - b);
    const more = v => marks.filter(m => m > v).length / marks.length;
    const hurts = more(4), harmless = 1 - more(8);
    costs[name] = {
      mid: quantile(marks, 0.5), lo: quantile(marks, 0.1), hi: quantile(marks, 0.9), hurts, harmless,
      drag: time.drag[name] || null,
      verdict: hurts > 0.8 ? 'costs' : harmless > 0.8 ? 'bluff' : 'unsure',
    };
  });
  return { costs, seconds: time.base };
}

// The clock's next limit. It starts 10% under your own calm pace for that question,
// tightens after three right in a row and loosens after three wrong, as in the Montreal stress task.
export class Clock {
  constructor(calm) {
    const logs = calm.filter(t => t.sec > 0).map(t => Math.log(t.sec) - (t.usual || 0)).sort((a, b) => a - b);
    this.pace = logs.length ? Math.exp(quantile(logs, 0.5)) : 7;
    this.squeeze = 0.9;
    this.run = 0;
  }
  limit(question) { return Math.min(40, Math.max(3.5, this.pace * Math.exp(question.usual || 0) * this.squeeze)); }
  answer(right) {
    this.run = right ? Math.max(1, this.run + 1) : Math.min(-1, this.run - 1);
    if (this.run >= 3) { this.squeeze *= 0.9; this.run = 0; }
    if (this.run <= -3) { this.squeeze *= 1.1; this.run = 0; }
  }
}
