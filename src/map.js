// The pressure map: how tense each pressure made you, against the marks it cost you.
import { Spring, clamp } from './spring.js?v=251890a6';

export const ICON = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.500V12l3.5 2.5"/>',
  eyes: '<path d="M2 12s3.8-6.5 10-6.500S22 12 22 12s-3.8 6.5-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/>',
  rivals: '<path d="M5 21v-9M5 12 3.5 7M5 12l1.5-5M12 21v-13M12 8l-1.5-5M12 8l1.5-5M19 21v-9M19 12l-1.5-5M19 12l1.5-5"/>',
  stakes: '<path d="M4 4v16h17M7 7l4 5 3-2 6 7M20 12.500V17h-4.5"/>',
  racket: '<path d="M3 9.500v5h4l5 4v-13l-5 4zM15.5 9c1.5 1.7 1.5 4.3 0 6M18.5 6.500c3 3 3 8 0 11"/>',
  works: '<path d="M13 2 4.5 13.500H11L9.5 22 19 10h-6.500z"/>',
};
for (const k in ICON) ICON[k] = ICON[k].replace(/(\.\d)00/g, '$1');
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
const SHORT = { eyes: 'Watched', stakes: 'Stakes', works: 'All of it' };
export const LABEL = { clock: 'The clock', eyes: 'Being watched', rivals: 'Rivals', stakes: 'High stakes', racket: 'Noise', works: 'Worst exam' };

// Shown until you have sat something yourself.
export const SAMPLE = {
  clock: { tense: 4, mid: 17, lo: 8, hi: 27, drag: 0.82 }, eyes: { tense: 9, mid: 3, lo: -2, hi: 9, drag: 1.04 }, rivals: { tense: 6.5, mid: 7, lo: 1, hi: 15, drag: 0.97 },
  stakes: { tense: 7.6, mid: 12, lo: 4, hi: 21, drag: 1.21 }, racket: { tense: 2.4, mid: 5, lo: 0, hi: 12, drag: 1.12 },
};

export const sentence = (name, c, sample) => {
  const who = sample ? 'this student' : 'you', what = { clock: 'The clock', eyes: 'Being watched', rivals: 'Fast rivals', stakes: 'High stakes', racket: 'Noise', works: 'All of it at once' }[name];
  const range = `${Math.max(0, Math.round(c.lo))} to ${Math.max(1, Math.round(c.hi))}`;
  if (c.lo >= 3) return `${what} costs ${who} about ${Math.round(c.mid)} marks in 100. Likely ${range}.`;
  if (c.hi <= 9) return `${what} costs ${who} almost nothing. At most about ${Math.max(1, Math.round(c.hi))} marks in 100.`;
  return `${what} costs ${who} somewhere between ${range.replace('to', 'and')} marks in 100. More goes would narrow it.`;
};

export function createMap(figure, time) {
  const NS = 'http://www.w3.org/2000/svg', note = document.createElement('figcaption'); let marks = [], data = SAMPLE, sample = true, active = null;
  const make = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
  const text = (parent, x, y, s, cls, anchor = 'middle') => { const t = make('text', { x, y, class: cls, 'text-anchor': anchor }, parent); t.textContent = s; return t; };
  function draw() {
    const W = Math.max(300, figure.clientWidth), small = W < 620, H = small ? Math.round(W * 1.16) : Math.min(560, Math.round(W * 0.58)), m = small ? { l: 34, r: 12, t: 22, b: 54 } : { l: 64, r: 40, t: 34, b: 66 };
    const svg = make('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': 'Map of how tense each pressure felt and how many marks it cost' });
    const top = Math.max(35, ...Object.values(data).map(d => Math.min(60, d.hi + 4))), X = v => m.l + (W - m.l - m.r) * (v + 0.6) / 11.2, Y = v => m.t + (H - m.t - m.b) * (1 - (clamp(v, -6, top) + 6) / (top + 6));
    for (let v = 0; v <= top; v += 10) { make('path', { d: `M${m.l} ${Y(v)}H${W - m.r}`, class: v ? 'grid' : 'zero' }, svg); text(svg, m.l - 8, Y(v) + 5, v, 'num', 'end'); }
    for (let v = 0; v <= 10; v++) { make('circle', { cx: X(v), cy: H - m.b + 16, r: small ? 9 : 11, class: 'pip' }, svg); text(svg, X(v), H - m.b + 16 + 4.5, v, 'pipnum'); }
    text(svg, m.l, H - 6, 'how tense it made you', 'axis', 'start'); text(svg, m.l - (small ? 6 : 10), small ? 12 : 16, 'marks lost in 100', 'axis', 'start');
    text(svg, W - m.r, H - 6, 'all bark', 'corner', 'end'); text(svg, X(-0.2), Y(top) + (small ? 22 : 30), 'quiet thief', 'corner', 'start');
    // keep neighbours apart
    const items = Object.entries(data).map(([name, d]) => ({ name, d, x: X(d.tense), y: Y(d.mid) })), gap = small ? 40 : 58;
    for (let k = 0; k < 60; k++) for (const a of items) for (const b of items) if (a !== b && Math.abs(a.x - b.x) < (Math.abs(a.y - b.y) < gap ? gap : a.d.hi > b.d.lo && b.d.hi > a.d.lo ? gap * 0.72 : 0)) { const s = a.x < b.x || (a.x === b.x && a.name < b.name) ? 1 : -1; a.x = clamp(a.x - s, m.l + 20, W - m.r - 20); b.x = clamp(b.x + s, m.l + 20, W - m.r - 20); }
    const taken = items.map(({ x, y, d }) => { const r = small ? 17 : 23; return [x - r, y - r, x + r, y + r]; }).concat(items.map(({ x, d }) => { const r = small ? 11 : 15; return [x - r, Y(d.hi), x + r, Y(d.lo)]; }));
    marks = items.map(({ name, d, x, y }, i) => {
      const g = make('g', { class: 'blob', tabindex: 0, role: 'button', 'aria-label': `${LABEL[name]}. ${sentence(name, d, sample)}` }, svg), body = make('g', {}, g), r = small ? 17 : 23, y0 = Y(d.hi) - y, y1 = Y(d.lo) - y;
      make('rect', { x: -r - 8, y: Math.min(y0, -r) - 6, width: 2 * r + 16, height: Math.max(y1, r) - Math.min(y0, -r) + 12, fill: 'transparent' }, body);
      let path = `M${-r * 0.6} ${y0}`; const n = Math.max(5, Math.round((y1 - y0) / 3.5)); for (let k = 1; k <= n; k++) path += `L${((k % 2 ? 1 : -1) * r * 0.6 * (0.85 + 0.15 * Math.sin(k * 7.3))).toFixed(1)} ${(y0 + (y1 - y0) * k / n).toFixed(1)}`;
      make('path', { d: path, class: 'smear' }, body); make('circle', { r, class: 'puck' }, body);
      const s = make('g', { transform: `translate(${-r * 0.62} ${-r * 0.62}) scale(${r * 1.24 / 24})`, class: 'sign' }, body); s.innerHTML = ICON[name];
      // the first free spot for the name: right, left, above, below
      const label = (small && SHORT[name]) || LABEL[name], w = label.length * 8.4 + 6, spots = [[r + 7, 5, 'start'], [-r - 7, 5, 'end'], [0, Math.min(y0, -r) - 9, 'middle'], [0, Math.max(y1, r) + 20, 'middle'], [r * 0.7 + 5, y0 + 12, 'start'], [-r * 0.7 - 5, y0 + 12, 'end']];
      const box = ([dx, dy, at]) => { const l = x + dx - (at === 'end' ? w : at === 'middle' ? w / 2 : 0); return [l, y + dy - 15, l + w, y + dy + 5]; }, hits = ([a, b, c, e]) => a < m.l - 20 || c > W - 2 || taken.some(t => a < t[2] && c > t[0] && b < t[3] && e > t[1]);
      const spot = spots.find(s => !hits(box(s))) || spots[2]; taken.push(box(spot)); text(body, spot[0], spot[1], label, 'name', spot[2]);
      const mark = { name, g, body, x, y, sx: new Spring(0, 70, 5), sy: new Spring(-H * 0.5, 50 - i * 3, 7.5) }; mark.sy.goal = 0;
      const choose = () => { active = name; marks.forEach(o => o.g.classList.toggle('on', o === mark)); note.textContent = sentence(name, d, sample); mark.sx.v += 160; mark.sy.v -= 120; };
      g.addEventListener('click', choose); g.addEventListener('focus', () => active !== name && choose()); g.addEventListener('pointerenter', e => e.pointerType === 'mouse' && active !== name && choose()); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
      return mark;
    });
    figure.replaceChildren(svg, note); const on = marks.find(k => k.name === active); if (on) on.g.classList.add('on');
    note.textContent = on ? sentence(on.name, data[on.name], sample) : sample ? 'Touch a mark. Then draw your own.' : 'Touch a mark.';
    place();
  }
  const place = () => { for (const k of marks) k.g.setAttribute('transform', `translate(${(k.x + k.sx.x).toFixed(1)} ${(k.y + k.sy.x).toFixed(1)})`); };
  let seen = false; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(figure);
  time.watchers.add(dt => { if (!seen) return; let moving = false; for (const k of marks) { k.sx.step(dt); k.sy.step(dt); moving ||= Math.abs(k.sx.v) + Math.abs(k.sy.v) > 0.02; } if (moving) place(); });
  let w = 0; new ResizeObserver(() => { if (figure.clientWidth !== w) { w = figure.clientWidth; draw(); } }).observe(figure);
  return { set(next, name) { data = next; sample = false; active = name || null; draw(); }, clear() { data = SAMPLE; sample = true; active = null; draw(); }, draw };
}
