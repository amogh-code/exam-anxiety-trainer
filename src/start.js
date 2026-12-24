// Home: a film in three acts, one guess, and a stub that tears off.
import { Spring, Clockwork, calmMotion, clamp } from './spring.js?v=251890a6';
import { scribble } from './scribble.js?v=251890a6';
import { visited } from './slip.js?v=251890a6';

const $ = id => document.getElementById(id), stub = $('stub'), bar = document.querySelector('.slip'), thumb = bar.querySelector('.go'), skips = [...document.querySelectorAll('.skip')], go = $('go'), film = $('film');
const phone = matchMedia('(max-width:820px),(max-width:950px) and (max-height:480px)');

// ---------- the film: 3 s, 3.4 s and 3 s ----------
const ACTS = [0, 3, 6.42], acts = [...$('acts').children];
let act = 0; const show = i => { if (i !== act) { act = i; acts.forEach((l, k) => l.classList.toggle('on', k === i)); } };
acts.forEach((l, i) => { l.firstElementChild.onclick = () => { film.currentTime = ACTS[i] + (calmMotion.matches ? 2.2 : 0.02); show(i); if (!calmMotion.matches) film.play().catch(() => {}); }; });
film.addEventListener('timeupdate', () => show(film.currentTime < ACTS[1] ? 0 : film.currentTime < ACTS[2] ? 1 : 2));
// It only runs while it can be seen, and stays still for people who asked for less motion.
new IntersectionObserver(e => { if (e[0].isIntersecting && !calmMotion.matches) film.play().catch(() => {}); else film.pause(); }, { threshold: 0.2 }).observe(film);

// ---------- the ticket hangs from its string ----------
const time = new Clockwork(), sway = new Spring(0, 26, 3), ticket = $('ticket');
time.watchers.add(dt => { const was = sway.x; sway.step(dt); if (Math.abs(sway.x - was) > 0.0004) ticket.style.transform = `rotate(${sway.x.toFixed(3)}deg)`; });
if (!phone.matches && !calmMotion.matches) { sway.x = -1.6; $('top').addEventListener('pointermove', e => { sway.goal = (e.clientX / innerWidth - 0.5) * 0.9; }); $('top').addEventListener('pointerleave', () => { sway.goal = 0; }); }
let last = performance.now(); (function loop(now) { time.tick(clamp((now - last) / 1000, 0, 0.05)); last = now; requestAnimationFrame(loop); })(last);

// ---------- tearing off the stub ----------
let leaving = false;
const ready = () => { if (ready.done) return; ready.done = true; for (const [href, as] of [['vendor/three.js?v=251890a6', 'script'], ['assets/hall.glb', 'fetch']]) { const l = document.createElement('link'); l.rel = 'prefetch'; l.as = as; l.href = href; document.head.append(l); } };
function tear(href) { if (leaving) return; leaving = true; ready(); if (calmMotion.matches) { location.href = href; return; } navigator.vibrate?.(20); stub.classList.remove('back'); (phone.matches ? bar : stub).classList.add('torn'); sway.v -= 14; setTimeout(() => { location.href = href; }, 430); }
addEventListener('pageshow', () => { leaving = false; stub.classList.remove('torn'); bar.classList.remove('torn'); stub.style.transform = ''; });
for (const a of [go, thumb, ...skips]) a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); if (!pulled) tear(a.href); });
for (const a of [go, thumb]) { a.addEventListener('pointerenter', ready); a.addEventListener('pointerdown', ready); }
let pull = null, pulled = false;
stub.addEventListener('pointerdown', e => { pull = { x: e.clientX, y: e.clientY, id: e.pointerId }; pulled = false; stub.classList.remove('back'); });
stub.addEventListener('pointermove', e => {
  if (!pull || leaving) return; const dx = e.clientX - pull.x, dy = e.clientY - pull.y, far = Math.max(0, dx + dy * 0.5);
  if (far > 8 && !pulled) { pulled = true; stub.setPointerCapture(pull.id); }
  if (pulled) stub.style.transform = `translate(${dx * 0.4}px,${Math.max(0, dy) * 0.4}px) rotate(${clamp(far * 0.05, 0, 12)}deg)`; pull.far = far;
});
const drop = () => { if (!pull) return; const far = pull.far || 0; pull = null; if (!pulled) return; if (far > 80) tear(go.href); else { stub.classList.add('back'); stub.style.transform = ''; } setTimeout(() => { pulled = false; }, 0); };
stub.addEventListener('pointerup', drop); stub.addEventListener('pointercancel', drop);
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat && !/^(A|BUTTON|SUMMARY)$/.test(document.activeElement?.tagName) && !document.activeElement?.closest?.('.blob')) { e.preventDefault(); tear(go.href); } });

if (visited()) for (const a of skips) { a.textContent = 'Welcome back. To your map'; a.href = 'play.html#map'; }

// ---------- one guess ----------
const marks = [...document.querySelectorAll('.marks button')];
marks.forEach(b => { b.onclick = () => { b.classList.add('mine'); b.firstElementChild.insertAdjacentHTML('beforeend', scribble()); b.parentElement.classList.add('done'); marks.forEach(o => { o.disabled = true; }); $('told').hidden = false; }; });

// ---------- three sheets on a string: each shows its second picture when you point at it, or, on a phone, as it passes ----------
const sheets = [...document.querySelectorAll('.hung a')];
if (matchMedia('(hover:hover)').matches) for (const a of sheets) { const on = v => () => a.classList.toggle('shown', v); a.addEventListener('pointerenter', on(true)); a.addEventListener('pointerleave', on(false)); a.addEventListener('focus', on(true)); a.addEventListener('blur', on(false)); }
else { const seen = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('shown', e.isIntersecting)), { rootMargin: '-46% 0px -34% 0px' }); for (const a of sheets) seen.observe(a); }
