// What it does: a line-up you can question, the eight things that go wrong, and a map to play with.
import './slip.js?v=251890a6';
import { Spring, Clockwork, calmMotion, clamp } from './spring.js?v=251890a6';
import { createMap, ICON, LABEL, SAMPLE, icon } from './map.js?v=251890a6';

const $ = id => document.getElementById(id), time = new Clockwork(), small = matchMedia('(max-width:820px),(max-width:950px) and (max-height:480px)');
let last = performance.now(); (function loop(now) { time.tick(clamp((now - last) / 1000, 0, 0.05)); last = now; requestAnimationFrame(loop); })(last);

// ---------- the line-up. Height is how much each one scared her, the pile is what it took: the same made-up student as on the map. ----------
const ORDER = ['racket', 'rivals', 'eyes', 'clock', 'stakes'], NS = 'http://www.w3.org/2000/svg', box = $('suspects'), clue = $('clue');
const SAID = { racket: 'Noise. Not that scary, and it took 5.', rivals: 'Rivals. Scary enough, but they took 7.', eyes: 'Being watched. Scariest of all, and it took only 3.', stakes: 'High stakes. Close: it took 12.', clock: '<b>The clock.</b> It hardly scared her, and it took 17. The fear pointed the wrong way.' };
const thief = ORDER.reduce((a, b) => (SAMPLE[a].mid > SAMPLE[b].mid ? a : b)), told = new Set(); let men = [], coins = [];
const make = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent?.append(e); return e; };
function lineup() {
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const tiny = W < 820 || H < 420, slip = small.matches ? 0 : 168, left = tiny ? 6 : Math.max(60, W * 0.06), right = W - slip - (tiny ? 6 : 20), floor = H - (H < 420 ? 74 : tiny ? 128 : clamp(H * 0.19, 128, 176));
  const top = $('lineup').querySelector('.head').getBoundingClientRect().bottom - $('lineup').getBoundingClientRect().top + (tiny ? 6 : 4), r = tiny ? (H < 420 ? 19 : 25) : clamp(H * 0.046, 32, 46), reach = floor - top - r * 2 - 8, Y = v => floor - r * 1.2 - reach * (0.1 + 0.9 * v / 10);
  const svg = make('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Five suspects against a height chart' });
  for (let v = 0; v <= 10; v += 2) { const y = Y(v) - r; make('path', { d: `M0 ${y}H${W}`, class: 'rule' }, svg); if (!tiny) make('text', { x: 14, y: y + 19 }, svg, v === 10 ? '10 shaking' : v === 0 ? '0 calm' : v); }
  make('path', { d: `M0 ${floor}H${W}V${H + 4}H0z`, style: 'fill:#6f2a22;stroke:none' }, svg); make('path', { d: `M0 ${floor}H${W}`, style: 'stroke:#4a1914;stroke-width:8' }, svg);
  coins = []; const step = (right - left) / ORDER.length;
  men = ORDER.map((name, i) => {
    const d = SAMPLE[name], x = left + step * (i + 0.5), y = Y(d.tense), w = r * (tiny ? 1.12 : 1.25), g = make('g', { class: `sus${told.has(name) ? ' told' : ''}${told.has(name) && name === thief ? ' thief' : ''}`, tabindex: 0, role: 'button', 'aria-label': `${LABEL[name]}, scared her ${d.tense} out of 10` }, svg), up = make('g', {}, g);
    make('rect', { x: x - step / 2 + 2, y: y - r - 6, width: step - 4, height: H - y + r, fill: 'transparent', stroke: 'none' }, up);
    const s = y + r * 0.86, hip = floor - (floor - s) * 0.4, arm = Math.min(s + r * 1.3, hip - 1), bow = Math.min(s + r * 0.7, arm - 1);   // shoulders and hips
    make('path', { class: 'body', d: `M${x - w * 0.5} ${s}C${x - w * 1.02} ${s} ${x - w * 1.02} ${bow} ${x - w * 0.98} ${arm}L${x - w * 0.82} ${hip}L${x - w * 0.74} ${floor}H${x - w * 0.1}L${x} ${hip + (floor - hip) * 0.25}L${x + w * 0.1} ${floor}H${x + w * 0.74}L${x + w * 0.82} ${hip}L${x + w * 0.98} ${arm}C${x + w * 1.02} ${bow} ${x + w * 1.02} ${s} ${x + w * 0.5} ${s}z` }, up);
    make('circle', { class: 'face', cx: x, cy: y, r }, up); const sign = make('g', { class: 'sign', transform: `translate(${x - r * 0.64} ${y - r * 0.64}) scale(${r * 1.28 / 24})` }, up); sign.innerHTML = ICON[name];
    const mouth = floor + (tiny ? 21 : 30); make('text', { class: 'who', x, y: mouth }, g, tiny ? { eyes: 'Watched', stakes: 'Stakes' }[name] || LABEL[name] : LABEL[name]); if (floor - y - r > 66) make('text', { class: 'took', x, y: y + r + (floor - y - r) * 0.42 }, up, `−${d.mid}`);
    const size = H < 420 ? 4 : tiny ? Math.min(5.6, W / 66) : clamp(H * 0.0085, 6.5, 9), per = tiny ? Math.min(6, Math.floor((step - 6) / (size * 2.35))) : 7;
    const mine = Array.from({ length: d.mid }, (_, k) => {
      const row = Math.floor(k / per), n = Math.min(per, d.mid - row * per), e = make('circle', { class: 'coin lost', r: size }, svg), c = { e, name, x: x + (k % per - (n - 1) / 2) * size * 2.35, y: mouth + size * 2.6 + row * size * 2.3, from: y + r * 2.4, s: new Spring(0, 90, 9), wait: -1 };
      if (told.has(name)) { c.s.set(1); c.wait = 0; } put(c, told.has(name)); return c;
    }); coins.push(...mine);
    const hop = new Spring(0, 150, 8), press = () => question(name); g.addEventListener('click', press); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); } const at = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (at) { e.preventDefault(); men[(i + at + ORDER.length) % ORDER.length].g.focus(); } });
    g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hop.v -= 70; });
    return { name, g, up, hop };
  });
  box.replaceChildren(svg);
}
function put(c, out) { c.e.setAttribute('cx', c.x.toFixed(1)); c.e.setAttribute('cy', (c.from + (c.y - c.from) * c.s.x).toFixed(1)); c.e.style.opacity = out ? 1 : 0; }
function question(name) {
  const m = men.find(m => m.name === name); m.hop.v -= 260; clue.innerHTML = SAID[name];
  if (!told.has(name)) { told.add(name); m.g.classList.add('told'); if (name === thief) m.g.classList.add('thief'); coins.filter(c => c.name === name).forEach((c, k) => { c.s.goal = 1; c.wait = calmMotion.matches ? 0 : 0.06 + k * 0.035; }); }
}
time.watchers.add(dt => {
  for (const m of men) if (Math.abs(m.hop.x) + Math.abs(m.hop.v) > 0.02) { m.hop.step(dt); m.up.setAttribute('transform', `translate(0 ${m.hop.x.toFixed(2)})`); }
  for (const c of coins) if (c.wait >= 0 && (Math.abs(c.s.goal - c.s.x) > 0.001 || Math.abs(c.s.v) > 0.01)) { if (c.wait > 0) { c.wait = Math.max(0, c.wait - dt); if (c.wait) continue; } c.s.step(dt); put(c, true); }
});
let was = ''; const fit = () => { const now = `${box.clientWidth}x${box.clientHeight}`; if (now !== was) { was = now; lineup(); } }; new ResizeObserver(fit).observe(box); document.fonts.ready.then(() => { was = ''; fit(); });

// ---------- three steps: point at one and its picture comes up ----------
const steps = [...$('steps').children]; steps.forEach(l => { const on = () => steps.forEach(o => o.classList.toggle('on', o === l)); l.addEventListener('pointerenter', on); l.addEventListener('focusin', on); });

// ---------- eight things go wrong. Laptop: run along the bubbles. Phone: swipe the strip. ----------
const reel = $('reel'), slides = [...reel.children], dots = [...$('row').children]; let at = 0, own = false, seen = false;
const show = i => { at = (i + slides.length) % slides.length; slides.forEach((s, k) => s.classList.toggle('on', k === at)); dots.forEach((d, k) => d.classList.toggle('on', k === at)); };
const go = i => { own = true; if (small.matches) { const s = slides[i]; reel.scrollTo({ left: s.offsetLeft - (reel.clientWidth - s.offsetWidth) / 2, behavior: calmMotion.matches ? 'auto' : 'smooth' }); } else show(i); };
const warm = () => { for (const s of slides) s.querySelector('img').loading = 'eager'; };
dots.forEach((d, i) => { d.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { own = true; show(i); } }); d.addEventListener('click', () => go(i)); d.addEventListener('focus', () => { if (d.matches(':focus-visible')) go(i); }); });
$('row').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || !e.buttons || small.matches) return; own = true; const r = $('row').getBoundingClientRect(); show(clamp(Math.floor((e.clientX - r.left) / r.width * 8), 0, 7)); });
reel.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; own = true; if (small.matches) return; e.preventDefault(); show(at + d); });
reel.addEventListener('scroll', () => { if (!small.matches) return; const mid = reel.scrollLeft + reel.clientWidth / 2; let best = 0; slides.forEach((s, i) => { if (Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid) < Math.abs(slides[best].offsetLeft + slides[best].offsetWidth / 2 - mid)) best = i; }); if (reel.scrollLeft > reel.scrollWidth - reel.clientWidth - 4) best = 7; if (best !== at) show(best); }, { passive: true });
new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) warm(); }, { threshold: 0.45 }).observe(reel);
if (!calmMotion.matches) setInterval(() => { if (seen && !own && !small.matches && !document.hidden) show(at + 1); }, 1700);

for (const b of document.querySelectorAll('[data-icon]')) b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon));
createMap($('chart'), time);
