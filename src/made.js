// How it's made: the real hall behind a switchboard, the real sum behind two rows of bubbles, the real bell.
import './slip.js?v=251890a6';
import { Spring, Clockwork, calmMotion, clamp } from './spring.js?v=251890a6';
import { scribble } from './scribble.js?v=251890a6';
import { Clock } from './engine.js?v=251890a6';
import { Sound } from './sound.js?v=251890a6';

const $ = id => document.getElementById(id), time = new Clockwork();
let last = performance.now(); (function loop(now) { time.tick(clamp((now - last) / 1000, 0, 0.05)); last = now; requestAnimationFrame(loop); })(last);
const zigzag = (x0, x1, y, h) => { const n = Math.max(4, Math.round((x1 - x0) / 5)); let d = `M${x0} ${y}`; for (let i = 1; i <= n; i++) d += `L${(x0 + (x1 - x0) * i / n).toFixed(1)} ${(y + (i % 2 ? h : -h) * (0.85 + 0.15 * Math.sin(i * 7.3))).toFixed(1)}`; return d; };

// ---------- the switchboard. Until the 3D is here (or if it can't come) the sun and tubes swap real still pictures. ----------
const room = $('room'), still = $('still'), cost = $('cost'), switches = [...document.querySelectorAll('.board button')], on = Object.fromEntries(switches.map(b => [b.dataset.s, b.getAttribute('aria-checked') === 'true']));
const upright = matchMedia('(max-width:820px) and (orientation:portrait)'); let hall = null, asked = false, failed = false, seen = true;
const picture = () => `pic/light-${on.sun && on.tube ? 'both' : on.sun ? 'sun' : on.tube ? 'tube' : 'off'}${upright.matches ? '-p' : ''}.webp`;
function set(how) {
  room.classList.toggle('dark', !on.sun && !on.tube);
  if (!hall) { const src = picture(); if (!still.src.endsWith(src)) still.src = src; }
  else {
    hall.sun.goal = on.sun ? 1 : 0.022; hall.tube.goal = on.tube ? 0.8 : 0; hall.state.fan = on.fan ? 1 : 0; hall.state.stare = on.stare ? 1 : 0;
    if (how === 'people' || how === 'all') { if (on.people) hall.enter(); else hall.leave(); }
  }
}
switches.forEach(b => {
  b.onclick = () => {
    const k = b.dataset.s; on[k] = !on[k]; navigator.vibrate?.(12); load();
    if (k === 'stare' && on.stare && !on.people) { on.people = true; hall?.enter(); } if (k === 'people' && !on.people) on.stare = false;
    for (const o of switches) o.setAttribute('aria-checked', on[o.dataset.s]); set(k);
    if (failed && !['sun', 'tube'].includes(k)) cost.textContent = 'The 3D hall can’t open here. Sun and tubes still work.';
  };
});
still.src = picture(); upright.addEventListener('change', () => set());
async function load() {
  if (asked) return; asked = true; $('load').hidden = false;
  try {
    const { createHall } = await import('./hall.js?v=251890a6');
    const real = await createHall($('hall'), document.createElement('div'), { onProgress: k => { $('load').lastElementChild.style.transform = `scaleX(${k.toFixed(3)})`; } });
    real.bell(false); if (on.people) { real.enter(); real.advance(4, false); } hall = real; set(); real.advance(1.5); room.classList.add('live');
    new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen && !document.hidden) hall.start(); else hall.stop(); }).observe(room); document.addEventListener('visibilitychange', () => { if (document.hidden || !seen) hall.stop(); else hall.start(); });
    setInterval(() => { if (!seen || document.hidden) return; const i = hall.info(); cost.textContent = `${Math.round(i.triangles / 1000)},000 triangles. ${Math.max(0.1, i.ms).toFixed(1)} ms of work a frame, on your device.`; }, 700);
  } catch (e) { failed = true; asked = true; console.warn('The 3D hall could not start here, so the still pictures stay.', e); cost.textContent = 'The 3D hall can’t open here. Sun and tubes still work.'; }
  $('load').hidden = true;
}
// A laptop opens the hall by itself. A phone waits for the first switch, to spare its data.
if (matchMedia('(hover:hover) and (pointer:fine)').matches) addEventListener('load', () => setTimeout(load, 300));

// ---------- the sum ----------
const rows = { calm: [14, 12], tense: [8, 4] }, X = v => 26 + (v + 10) / 90 * (width - 52); let width = 600, plain = 0, job = 0, busy = false, again = false, worker;
const lo = new Spring(5, 90, 13), mid = new Spring(20, 90, 13), hi = new Spring(36, 90, 13), sub = new Spring(36, 90, 13);
for (const id in rows) {
  const row = $(id), n = rows[id][0]; row.innerHTML = Array.from({ length: n }, () => `<i>${scribble()}</i>`).join('');
  const put = v => { v = clamp(v, 0, n); if (v === rows[id][1] && row.dataset.up) return; row.dataset.up = 1; rows[id][1] = v; [...row.children].forEach((c, i) => c.classList.toggle('on', i < v)); row.setAttribute('aria-valuenow', v); row.nextElementSibling.textContent = v; work(); };
  const from = e => { const a = row.firstElementChild.getBoundingClientRect(), z = row.lastElementChild.getBoundingClientRect(), one = (z.left - a.left) / (n - 1); return Math.round((e.clientX - a.left) / one + 0.1); };
  let held = false; row.addEventListener('pointerdown', e => { held = true; row.setPointerCapture(e.pointerId); put(from(e)); }); row.addEventListener('pointermove', e => { if (held) put(from(e)); }); for (const t of ['pointerup', 'pointercancel']) row.addEventListener(t, () => { held = false; });
  row.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); put(rows[id][1] + d); } }); put(rows[id][1]);
}
worker = null; try { worker = new Worker(new URL('./sum.worker.js?v=251890a6', import.meta.url), { type: 'module' }); worker.onmessage = e => done(e.data); worker.onerror = () => { worker = null; busy = false; work(); }; } catch { /* the page can do it too */ }
work();
function trials() { // the calm answers first, then the ones under pressure, wrong ones spread out
  const out = []; for (const [id, pressure] of [['calm', null], ['tense', 'clock']]) { const [n, k] = rows[id]; for (let i = 0; i < n; i++) out.push({ pressure, right: Math.floor((i + 1) * k / n) > Math.floor(i * k / n), sec: 6, difficulty: 0, usual: 0, at: out.length }); } return out;
}
function work() {
  if (!rows.tense) return; plain = 100 * (rows.calm[1] / 14 - rows.tense[1] / 8); sub.goal = plain; if (busy) { again = true; return; }
  if (worker === undefined) return; busy = true; const data = { id: ++job, trials: trials() };
  if (worker) worker.postMessage(data); else import('./engine.js?v=251890a6').then(({ measure }) => { const from = performance.now(), m = measure(data.trials, { draws: 3000 }).costs.clock; done({ ...m, ms: performance.now() - from }); });
}
function done(m) {
  busy = false; lo.goal = m.lo; mid.goal = m.mid; hi.goal = m.hi; const r = Math.round;
  $('verdict').textContent = m.hi < 9 ? `Pressure takes almost nothing here. At most about ${Math.max(1, r(m.hi))}.` : `Pressure takes about ${Math.max(0, r(m.mid))} marks. Likely ${Math.max(0, r(m.lo))} to ${r(m.hi)}.`;
  $('took').textContent = `3,000 possible students weighed in ${m.ms < 10 ? m.ms.toFixed(1) : r(m.ms)} ms, just now, on your device.`; if (again) { again = false; work(); }
}
const scale = $('scale'); let drawn = '';
function draw() {
  const y = 48, x = v => X(clamp(v, -10, 80)), id = [lo.x, mid.x, hi.x, sub.x, width].map(v => v.toFixed(1)).join(); if (id === drawn) return; drawn = id; const left = x(sub.x) + 150 > width;
  scale.innerHTML = `<path d="M${X(-10)} 82H${X(80)}" stroke="#b83e70" stroke-width="2"/>${[0, 20, 40, 60, 80].map(v => `<path d="M${X(v)} 78v8" stroke="#b83e70" stroke-width="2"/><text x="${X(v)}" y="104">${v}</text>`).join('')}<path class="lead2" d="${zigzag(x(lo.x), x(hi.x), y, 13)}"/><circle class="mid" cx="${x(mid.x)}" cy="${y}" r="11"/><path class="naive" d="M${x(sub.x)} 68l-9 12h18z"/><text class="tagged us" x="${clamp(x(mid.x), 40, width - 40)}" y="24">our sum</text><text class="tagged" x="${x(sub.x) + (left ? -75 : 75)}" y="77">plain subtraction</text>`;
}
new ResizeObserver(() => { width = scale.clientWidth || width; scale.setAttribute('viewBox', `0 0 ${width} 118`); drawn = ''; draw(); }).observe(scale);
time.watchers.add(dt => { for (const s of [lo, mid, hi, sub]) s.step(dt); draw(); });

// ---------- the clock, with its real rule ----------
const clock = new Clock([{ sec: 10, usual: 0 }]), long = new Spring(0.6, 90, 9), bar = document.querySelector('.fuse i'), [right, wrong] = $('clock').querySelectorAll('button'); let was = -1;
const tell = () => { const s = clock.limit({ usual: 0 }); long.goal = s / 15; $('secs').textContent = `${s.toFixed(1)} s`; right.disabled = s < 4; wrong.disabled = s > 14; };
right.onclick = () => { for (let i = 0; i < 3; i++) clock.answer(true); tell(); }; wrong.onclick = () => { for (let i = 0; i < 3; i++) clock.answer(false); tell(); }; tell(); long.set(long.goal);
time.watchers.add(dt => { const k = clamp(long.step(dt), 0, 1); if (Math.abs(k - was) > 0.0004) { was = k; bar.style.transform = `scaleX(${k.toFixed(4)})`; } });

// ---------- the bell ----------
const NOTES = Sound.plate, sound = new Sound([]), gong = $('gong'), face = gong.firstElementChild, swing = new Spring(0, 60, 1.6); $('notes').innerHTML = NOTES.map(() => '<div><i></i></div>').join(''); const bars = [...document.querySelectorAll('#notes i')]; let since = 99, rest = true;
gong.onclick = () => { sound.turn(true); sound.bell(1); since = 0; rest = false; swing.v += calmMotion.matches ? 0 : 240; navigator.vibrate?.(30); };
time.watchers.add(dt => { if (rest) return; since += dt; swing.step(dt); face.style.transform = `perspective(700px) rotateY(${clamp(swing.x, -40, 40).toFixed(2)}deg)`; bars.forEach((b, i) => { const [, level, decay] = NOTES[i]; b.style.transform = `scaleX(${(Math.sqrt(level) * Math.exp(-since * 3.2 / decay)).toFixed(4)})`; }); if (since > 9) { rest = true; bars.forEach(b => { b.style.transform = 'scaleX(0)'; }); } });

// ---------- 8 real people, first draw each (node check/real.mjs real.csv dots) ----------
const PEOPLE = [{ real: 6.7, mid: 0.1, lo: -4.9, hi: 7 }, { real: 5.6, mid: 6.3, lo: -2.2, hi: 17 }, { real: 14.5, mid: 3.8, lo: -3.1, hi: 14.9 }, { real: 19, mid: 3.6, lo: -5.4, hi: 15.3 }, { real: 11.3, mid: 3.8, lo: -2.1, hi: 14.1 }, { real: 6.8, mid: 0.2, lo: -3.3, hi: 5.8 }, { real: 7.3, mid: -0.6, lo: -6.4, hi: 6.5 }, { real: 17.3, mid: 17.7, lo: 6.4, hi: 27.5 }];
const PX = v => 34 + (v + 7) * 13;
$('people').innerHTML = `<svg viewBox="0 0 500 340" role="img" aria-label="For 5 of 8 people the true cost lies inside the range">${[0, 10, 20].map(v => `<path d="M${PX(v)} 4V300" stroke="${v ? '#f3c6d5' : '#b83e70'}" stroke-width="1.5"/><text x="${PX(v)}" y="318" text-anchor="middle">${v}</text>`).join('')}${PEOPLE.map((p, i) => { const y = 22 + i * 36, hit = p.real >= p.lo && p.real <= p.hi; return `<g class="${hit ? '' : 'miss'}"><path class="lead2" d="${zigzag(PX(p.lo), PX(p.hi), y, 8)}"/><circle cx="${PX(p.mid)}" cy="${y}" r="8"/></g><path class="truth" d="M${PX(p.real)} ${y - 14}V${y + 14}"/>`; }).join('')}<text x="${PX(27.5)}" y="338" text-anchor="end">marks lost in 100</text></svg>`;
for (const [id, n] of [['luck', 20], ['ours', 53]]) $(id).innerHTML = Array.from({ length: 100 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
