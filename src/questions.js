// Quick exam questions, made fresh each time. Each has four options, one right.
// difficulty is on the engine's log-odds scale. usual is how much longer than average it takes (log seconds).
// Both are starting guesses. The engine compares you with yourself, so they only have to be roughly right.

const INK = '#2b2a30', PINK = '#f3a9c4', DEEP = '#c9527f';

function options(random, answer, wrong, show = String) {
  const seen = new Set([show(answer)]), list = [];
  for (const w of random.shuffle(wrong)) {
    const s = show(w);
    if (!seen.has(s)) { seen.add(s); list.push(w); }
    if (list.length === 3) break;
  }
  if (list.length < 3) throw new Error('not enough wrong options');
  const all = random.shuffle([answer, ...list]);
  return { options: all.map(show), answer: all.indexOf(answer) };
}
const positive = list => list.filter(x => x > 0);
const tidy = x => Math.round(x * 100) / 100;

const FAMILIES = {
  // Wrong options are the slips people really make: a lost carry, one ten out, a wrong last digit.
  sum(r, L) {
    const a = L === 1 ? r.int(12, 48) : L === 2 ? r.int(36, 89) : r.int(146, 487);
    const b = L === 1 ? r.int(11, 39) : L === 2 ? r.int(27, 88) : r.int(127, 398);
    const hi = Math.max(a, b), lo = Math.min(a, b), take = hi > lo && r() < 0.4, v = take ? hi - lo : a + b;
    return { text: take ? `${hi} − ${lo}` : `${a} + ${b}`, ...options(r, v, positive([v + 10, v - 10, v + 1, v - 1, v + 2, v + 3])) };
  },
  times(r, L) {
    const a = L === 1 ? r.int(3, 9) : L === 2 ? r.int(4, 9) : r.int(12, 19);
    const b = L === 1 ? r.int(6, 12) : L === 2 ? r.int(13, 24) : r.int(12, 28), v = a * b;
    return { text: `${a} × ${b}`, ...options(r, v, positive([v + a, v - a, v + b, v - b, v + 10, v - 10])) };
  },
  part(r, L) {
    const pct = r.pick(L === 1 ? [10, 50, 25] : L === 2 ? [5, 15, 20, 30] : [12, 35, 45, 65]);
    const of = L === 1 ? 20 * r.int(2, 12) : L === 2 ? 20 * r.int(3, 16) : 100 * r.int(2, 8), v = pct * of / 100;
    return { text: `${pct}% of ${of}`, ...options(r, v, positive([v * 2, v / 2, v + of / 20, v - of / 20, v + of / 10, v + 2, v + 5].map(tidy))) };
  },
  next(r, L) {
    const s = r.int(1, 7);
    let q, v, w;
    if (L === 1) {
      const d = r.int(3, 9);
      q = [0, 1, 2, 3].map(i => s + i * d); v = s + 4 * d; w = [v + 1, v - 1, v + d, v + 2, v - 2];
    } else if (L === 2 && r() < 0.5) {
      q = [0, 1, 2, 3].map(i => s * 2 ** i); v = s * 16; w = [s * 12, s * 14, s * 10, v + s, v - 1];
    } else if (L === 2) {
      let x = s;
      q = [x]; for (let i = 1; i < 4; i++) q.push(x += i + 1);
      v = x + 5; w = [v - 1, v + 1, v + 2, v - 2, v + 5];
    } else {
      const a = r.int(2, 4), b = r.int(1, 3);
      let x = s + 3;
      q = [x]; for (let i = 1; i < 4; i++) q.push(x = x * a - b);
      v = x * a - b; w = [x * a, x * a + b, v + a, v - b - 1, v + 10, v - 10];
    }
    return { text: `${q.join('  ')}  ?`, ...options(r, v, positive(w)) };
  },
  gap(r, L) {
    const a = L === 1 ? r.int(3, 9) : L === 2 ? r.int(6, 13) : r.int(12, 18);
    const v = L === 1 ? r.int(3, 9) : L === 2 ? r.int(7, 16) : r.int(13, 24);
    return { text: `${a} × ? = ${a * v}`, ...options(r, v, positive([v + 1, v - 1, v + 2, v - 2, v + 3, v + 10])) };
  },
  letters(r, L) {
    const s = r.int(0, L === 3 ? 4 : 6), at = i => String.fromCharCode(65 + i);
    let q, v;
    if (L === 1) { const d = r.int(2, 3); q = [0, 1, 2, 3].map(i => s + i * d); v = s + 4 * d; }
    else if (L === 2) { let x = s; q = [x]; for (let i = 1; i < 4; i++) q.push(x += i); v = x + 4; }
    else { q = [0, 4, 2, 6].map(i => s + i); v = s + 4; }
    return { text: `${q.map(at).join('  ')}  ?`, ...options(r, v, [v + 1, v - 1, v + 2, v - 2, v + 3].filter(x => x >= 0 && x < 26), at) };
  },
  // A clock seen in a mirror.
  mirror(r, L) {
    const h = r.int(1, 12), m = L === 1 ? r.pick([0, 30]) : L === 2 ? 15 * r.int(0, 3) : 5 * r.int(1, 11), real = h % 12 * 60 + m;
    const say = t => { t = (t % 720 + 720) % 720; return `${Math.floor(t / 60) || 12}:${String(t % 60).padStart(2, '0')}`; };
    return {
      text: 'In a mirror. What’s the real time?', art: clockFace(720 - real),
      ...options(r, real, [720 - real, real + 60, real - 60, real + 30, 780 - real, real + 360, real + 15], say),
    };
  },
  // Which one is the same shape, only turned? The others are flipped.
  turn(r, L) {
    const shapes = ['1,0 1,1 1,2 2,2', '0,0 0,1 0,2 0,3 1,3', '1,0 0,1 1,1 1,2 2,2', '0,0 1,0 1,1 1,2 2,1', '0,0 0,1 1,1 1,2 1,3 2,1', '1,0 2,0 1,1 0,1 1,2 1,3'];
    const cells = shapes[2 * (L - 1) + r.int(0, 1)].split(' ').map(p => p.split(',').map(Number)), flip = cells.map(([x, y]) => [-x, y]);
    const key = (c, t) => normal(turned(c, t)), t0 = r.int(0, 3), right = [cells, (t0 + r.int(1, 3)) % 4], wrong = [], seen = new Set();
    for (const t of r.shuffle([0, 1, 2, 3])) if (!seen.has(key(flip, t))) { seen.add(key(flip, t)); wrong.push([flip, t]); }
    const all = r.shuffle([right, ...wrong.slice(0, 3)]);
    return { text: 'Same shape, only turned', art: blocks(cells, t0, 96), options: all.map(([c, t]) => blocks(c, t, 58)), answer: all.indexOf(right), drawn: true };
  },
  // How many cubes, counting the hidden ones?
  cubes(r, L) {
    const n = L + 1, most = L === 1 ? 2 : 3;
    const h = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) =>
      Math.max(i + j === 0 ? 2 : 0, most - Math.floor((i + j) * most / (2 * n - 1)) - (r() < 0.35 ? 1 : 0))));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) h[i][j] = Math.min(h[i][j], i ? h[i - 1][j] : 9, j ? h[i][j - 1] : 9);
    const v = h.flat().reduce((a, b) => a + b, 0);
    return { text: 'How many cubes? None float.', art: stack(h), ...options(r, v, positive([v + 1, v - 1, v + 2, v - 2, v + 3])) };
  },
  // Three by three. Shape, fill and count each follow a rule.
  grid(r, L) {
    const kinds = r.shuffle([0, 1, 2]), fills = r.shuffle([0, 1, 2]), s = r.int(0, 2);
    const cell = (i, j) => ({ k: kinds[(i + j + s) % 3], f: L > 1 ? fills[(i * 2 + j) % 3] : 2, n: L > 2 ? 1 + (i + 2 * j) % 3 : 1 });
    const v = cell(2, 2), code = c => `${c.k}${c.f}${c.n}`, wrong = [];
    for (let k = 0; k < 3; k++) for (let f = L > 1 ? 0 : 1; f < 3; f++) for (let n = 1; n <= (L > 2 ? 3 : 1); n++) {
      const c = { k, f, n };
      if (code(c) !== code(v)) wrong.push({ c, off: (k !== v.k) + (f !== v.f) + (n !== v.n) + r() * 0.5 });
    }
    wrong.sort((a, b) => a.off - b.off);
    const all = r.shuffle([v, ...wrong.slice(0, 3).map(w => w.c)]);
    return {
      text: 'What goes last?', art: board(cell), answer: all.indexOf(v), drawn: true,
      options: all.map(c => `<svg viewBox="0 0 40 40" width="58" height="58" aria-hidden="true">${mark(c, 20, 20)}</svg>`),
    };
  },
};
export const NAMES = Object.keys(FAMILIES);
const HARD = { sum: -0.5, times: 0.1, part: 0.1, next: 0, gap: 0, letters: 0.4, mirror: 0.6, turn: 0.4, cubes: 0.3, grid: 0 };
const SLOW = { sum: -0.25, times: 0, part: 0, next: -0.05, gap: 0, letters: 0.1, mirror: 0.15, turn: 0.05, cubes: 0.05, grid: 0.05 };

export function question(random, name, level) {
  return { name, level, difficulty: HARD[name] + (level - 2) * 0.9, usual: SLOW[name] + (level - 2) * 0.35, ...FAMILIES[name](random, level) };
}

// A paper takes its kinds of question in turn, so calm and pressured papers carry the same mix.
export class Papers {
  constructor(random) { this.random = random; this.bag = []; this.level = 2; }
  next(level = this.level) {
    if (!this.bag.length) this.bag = this.random.shuffle(NAMES);
    return question(this.random, this.bag.pop(), level);
  }
  // Too easy or too hard hides the cost of pressure, so the level follows the first calm paper.
  place(right, of) { this.level = right / of > 0.84 ? 3 : right / of < 0.4 ? 1 : 2; }
}

// ---------- drawings ----------

const turned = (cells, times) => { let c = cells; for (let i = 0; i < times; i++) c = c.map(([x, y]) => [-y, x]); return c; };
const normal = c => { const x = Math.min(...c.map(p => p[0])), y = Math.min(...c.map(p => p[1])); return c.map(p => `${p[0] - x},${p[1] - y}`).sort().join(' '); };

function clockFace(t) {
  t = (t % 720 + 720) % 720;
  const hand = (deg, len, w) => {
    const a = (deg - 90) * Math.PI / 180;
    return `<path d="M50 50L${(50 + len * Math.cos(a)).toFixed(1)} ${(50 + len * Math.sin(a)).toFixed(1)}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
  };
  let ticks = '';
  for (let i = 0; i < 12; i++) ticks += `<path d="M50 ${i % 3 ? 8 : 6}V${i % 3 ? 12 : 15}" stroke="${INK}" stroke-width="${i % 3 ? 1.5 : 3}" transform="rotate(${i * 30} 50 50)"/>`;
  return `<svg viewBox="0 0 100 100" width="136" height="136" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#fff" stroke="${INK}" stroke-width="3"/>${ticks}${hand(t / 2, 24, 5)}${hand(t % 60 * 6, 36, 3)}<circle cx="50" cy="50" r="3.5" fill="${INK}"/></svg>`;
}

function blocks(cells, turns, size) {
  const c = turned(cells, turns), xs = c.map(p => p[0]), ys = c.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1, box = 4.2;
  return `<svg viewBox="${-(box - w) / 2} ${-(box - h) / 2} ${box} ${box}" width="${size}" height="${size}" aria-hidden="true">${c.map(([x, y]) => `<rect x="${tidy(x - x0 + 0.04)}" y="${tidy(y - y0 + 0.04)}" width=".92" height=".92" fill="${INK}"/>`).join('')}</svg>`;
}

function stack(h) {
  const n = h.length, u = 17, X = (i, j) => (j - i) * u * 0.866, Y = (i, j, k) => (i + j) * u * 0.5 - k * u;
  let s = '';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < h[i][j]; k++) {
    const p = (a, b, c) => `${X(i + a, j + b).toFixed(1)},${Y(i + a, j + b, k + c).toFixed(1)}`;
    const face = (pts, fill) => `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`;
    s += face([p(0, 0, 1), p(0, 1, 1), p(1, 1, 1), p(1, 0, 1)], '#fff') + face([p(1, 0, 1), p(1, 1, 1), p(1, 1, 0), p(1, 0, 0)], PINK) + face([p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)], DEEP);
  }
  const w = n * u * 1.8, top = -h[0][0] * u - 3, high = n * u - top + 3;
  return `<svg viewBox="${-w / 2} ${top} ${w} ${high}" width="${Math.round(150 * w / high)}" height="150" aria-hidden="true">${s}</svg>`;
}

function mark({ k, f, n }, x, y) {
  const fill = ['none', PINK, INK][f], r = [11, 7.5, 5.6][n - 1], a = `fill="${fill}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`;
  let s = '';
  for (let i = 0; i < n; i++) {
    const cx = x + (i - (n - 1) / 2) * r * 2.25;
    s += k === 0 ? `<circle cx="${cx}" cy="${y}" r="${r * 0.92}" ${a}/>`
      : k === 1 ? `<rect x="${cx - r * 0.85}" y="${y - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" ${a}/>`
        : `<polygon points="${cx},${y - r} ${cx + r},${y + r * 0.8} ${cx - r},${y + r * 0.8}" ${a}/>`;
  }
  return s;
}

function board(cell) {
  let s = '';
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    s += `<rect x="${j * 42 + 1}" y="${i * 42 + 1}" width="40" height="40" fill="#fff" stroke="#e58bb0"/>`;
    s += i === 2 && j === 2 ? `<text x="${j * 42 + 21}" y="${i * 42 + 29}" text-anchor="middle" font-size="22" fill="${INK}">?</text>` : mark(cell(i, j), j * 42 + 21, i * 42 + 21);
  }
  return `<svg viewBox="0 0 126 126" width="150" height="150" aria-hidden="true">${s}</svg>`;
}
