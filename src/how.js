// Small working pictures of the method. The numbers in the second and fourth come from check/real.mjs.
import { Spring, Clockwork, clamp } from './spring.js';
import { scribble } from './scribble.js';
import { Clock } from './engine.js';

const $ = id => document.getElementById(id), time = new Clockwork();
let last = performance.now(); (function loop(now) { time.tick(clamp((now - last) / 1000, 0, 0.05)); last = now; requestAnimationFrame(loop); })(last);
const zigzag = (x0, x1, y, h) => { const n = Math.max(4, Math.round((x1 - x0) / 5)); let d = `M${x0} ${y}`; for (let i = 1; i <= n; i++) d += `L${(x0 + (x1 - x0) * i / n).toFixed(1)} ${(y + (i % 2 ? h : -h) * (0.85 + 0.15 * Math.sin(i * 7.3))).toFixed(1)}`; return d; };

// ---------- the gap ----------
const rows = [...document.querySelectorAll('#gap .dots')], gap = $('gap').querySelector('.press');
rows.forEach(r => { r.innerHTML = Array.from({ length: 8 }, (_, i) => `<i>${i < 7 ? scribble() : ''}</i>`).join(''); });
let pressed = false;
gap.onclick = () => { pressed = !pressed; [4, 5, 6].forEach((k, i) => setTimeout(() => rows[1].children[k].classList.toggle('lost', pressed), i * 110)); rows[1].nextElementSibling.textContent = pressed ? 4 : 7; gap.textContent = pressed ? 'Take it away' : 'Add pressure'; };

// ---------- the smear: how far off it was on real people ----------
const OFF = [[8, 6.4], [24, 4.8], [200, 2.2]], half = new Spring(6.4, 60, 6), X = v => 20 + v * 20, stops = [...$('smear').querySelectorAll('button')];
$('ticks').innerHTML = [0, 5, 10, 15, 20, 25, 30].map(v => `<text x="${X(v)}" y="138">${v}</text>`).join('') + `<text x="320" y="${innerWidth < 760 ? 172 : 164}">marks lost in 100</text>`;
const word = $('puck').querySelector('text');
const draw = () => { $('lead').setAttribute('d', zigzag(X(15 - half.x), X(15 + half.x), 62, 16)); $('puck').setAttribute('transform', `translate(${X(15)} 62)`); };
const choose = i => { half.goal = OFF[i][1]; word.textContent = OFF[i][0]; stops.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); }); $('off').textContent = `Typical miss on 8 real people: ${OFF[i][1]} marks.`; };
stops.forEach((b, i) => { b.onclick = () => choose(i); }); choose(0); draw();
time.watchers.add(dt => { const was = half.x; half.step(dt); if (Math.abs(was - half.x) > 0.002) draw(); });

// ---------- the clock, with its real rule ----------
const clock = new Clock([{ sec: 10, usual: 0 }]), long = new Spring(0.9, 90, 9), bar = document.querySelector('.bar i'), [right, wrong] = $('clock').querySelectorAll('button');
const tell = () => { const s = clock.limit({ usual: 0 }); long.goal = s / 14; $('secs').textContent = `${s.toFixed(1)} s`; right.disabled = s < 4; wrong.disabled = s > 13; for (const b of [right, wrong]) b.style.opacity = b.disabled ? 0.4 : 1; };
right.onclick = () => { for (let i = 0; i < 3; i++) clock.answer(true); tell(); }; wrong.onclick = () => { for (let i = 0; i < 3; i++) clock.answer(false); tell(); }; tell(); long.set(long.goal);
time.watchers.add(dt => { bar.style.transform = `scaleX(${clamp(long.step(dt), 0, 1).toFixed(4)})`; });

// ---------- 8 real people, first draw each (node check/real.mjs real.csv dots) ----------
const PEOPLE = [{ real: 6.7, mid: 0.1, lo: -4.9, hi: 7 }, { real: 5.6, mid: 6.3, lo: -2.2, hi: 17 }, { real: 14.5, mid: 3.8, lo: -3.1, hi: 14.9 }, { real: 19, mid: 3.6, lo: -5.4, hi: 15.3 }, { real: 11.3, mid: 3.8, lo: -2.1, hi: 14.1 }, { real: 6.8, mid: 0.2, lo: -3.3, hi: 5.8 }, { real: 7.3, mid: -0.6, lo: -6.4, hi: 6.5 }, { real: 17.3, mid: 17.7, lo: 6.4, hi: 27.5 }];
const PX = v => 34 + (v + 7) * 13;
$('people').innerHTML = `<svg viewBox="0 0 500 336" role="img" aria-label="For 5 of 8 people the true cost lies inside the range">${[0, 10, 20].map(v => `<path d="M${PX(v)} 4V300" stroke="${v ? '#f3c6d5' : '#b83e70'}" stroke-width="1.5"/><text x="${PX(v)}" y="318" text-anchor="middle">${v}</text>`).join('')}${PEOPLE.map((p, i) => { const y = 22 + i * 36, hit = p.real >= p.lo && p.real <= p.hi; return `<g class="${hit ? '' : 'miss'}"><path class="lead2" d="${zigzag(PX(p.lo), PX(p.hi), y, 8)}"/><circle cx="${PX(p.mid)}" cy="${y}" r="8"/></g><path class="truth" d="M${PX(p.real)} ${y - 14}V${y + 14}"/>`; }).join('')}<text x="${PX(27.5)}" y="334" text-anchor="end">marks lost in 100</text></svg>`;
for (const [id, n] of [['luck', 20], ['ours', 53]]) $(id).innerHTML = Array.from({ length: 100 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
