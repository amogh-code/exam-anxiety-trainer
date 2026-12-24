// Why: a curtain between two kinds of advice, a bite out of what you know, and our own marks.
import './slip.js?v=251890a6';
import { Spring, calmMotion, clamp } from './spring.js?v=251890a6';

const $ = id => document.getElementById(id);
// ---------- the curtain. It hangs on a spring, and sways once by itself so you can see it moves. ----------
const wipe = $('wipe'), handle = $('handle'), at = new Spring(50, 170, 17); let held = false, id = 0, last = 0;
const paint = () => { wipe.style.setProperty('--at', `${at.x.toFixed(2)}%`); wipe.children[2].style.opacity = at.x < 22 ? 0 : 1; wipe.children[3].style.opacity = at.x > 78 ? 0 : 1; handle.setAttribute('aria-valuenow', Math.round(at.goal)); handle.setAttribute('aria-valuetext', at.goal > 50 ? 'mostly calm down' : 'mostly let it go wrong'); };
const run = now => { const dt = clamp((now - last) / 1000, 0.001, 0.04); last = now; at.step(dt); at.x = clamp(at.x, 0, 100); paint(); id = held || Math.abs(at.x - at.goal) > 0.05 || Math.abs(at.v) > 0.05 ? requestAnimationFrame(run) : 0; };
const go = v => { at.goal = clamp(v, 3, 97); if (!id) { last = performance.now(); id = requestAnimationFrame(run); } };
const where = e => { const r = wipe.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
wipe.addEventListener('pointerdown', e => { held = true; touched = true; wipe.setPointerCapture(e.pointerId); go(where(e)); });
wipe.addEventListener('pointermove', e => { if (held) go(where(e)); });
for (const t of ['pointerup', 'pointercancel']) wipe.addEventListener(t, () => { held = false; });
handle.addEventListener('keydown', e => { const d = { ArrowLeft: -8, ArrowRight: 8, ArrowDown: -8, ArrowUp: 8, Home: -100, End: 100 }[e.key]; if (d) { e.preventDefault(); touched = true; go(at.goal + d); } });
let touched = false; paint(); if (!calmMotion.matches) { setTimeout(() => !touched && go(76), 900); setTimeout(() => !touched && go(30), 2500); }

// ---------- what you know, and the part the room takes ----------
const bar = $('bar'), button = $('bite'), off = new Spring(0, 120, 9); let taken = false, bid = 0, blast = 0;
const lay = () => { const k = off.x; bar.style.setProperty('--dx', `${(k * 14).toFixed(1)}px`); bar.style.setProperty('--dy', `${(k * 34).toFixed(1)}px`); bar.style.setProperty('--turn', `${(k * 5).toFixed(2)}deg`); };
const fall = now => { const dt = clamp((now - blast) / 1000, 0.001, 0.04); blast = now; off.step(dt); lay(); bid = Math.abs(off.x - off.goal) > 0.001 || Math.abs(off.v) > 0.01 ? requestAnimationFrame(fall) : 0; };
const take = on => { taken = on; off.goal = on ? 1 : 0; button.textContent = on ? 'Take it back' : 'Sit in the hall'; if (!bid) { blast = performance.now(); bid = requestAnimationFrame(fall); } };
button.onclick = () => take(!taken); take(false);
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); setTimeout(() => take(true), 500); } }, { threshold: 0.6 }).observe(bar);

// ---------- our marks ----------
const rows = [...document.querySelectorAll('tbody tr')], note = $('note');
rows.forEach((r, i) => { const pick = () => { rows.forEach(o => o.classList.toggle('on', o === r)); note.textContent = r.dataset.note; }; r.onclick = pick; r.addEventListener('focus', () => { if (r.matches(':focus-visible')) pick(); }); r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(); } const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && rows[i + d]) { e.preventDefault(); rows[i + d].focus(); } }); });
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); $('sheet').classList.add('lands'); } }, { threshold: 0.4 }).observe($('sheet'));
