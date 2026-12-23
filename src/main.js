// The director: decides what the hall does, what the sheet asks and when.
import { measure, Clock, rng } from './engine.js';
import { Papers } from './questions.js';
import { Clockwork, LEFT, clamp } from './spring.js';
import { Sound } from './sound.js';
import { Sheet, el } from './sheet.js';
import { createMap, icon, LABEL } from './map.js';
import { createHall } from './hall.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const stage = $('stage'), wall = $('wall'), bellButton = $('bell'), leaveButton = $('leave');
const time = new Clockwork(), sound = new Sound(), sheet = new Sheet($('sheet'), time, sound), map = createMap($('chart'), time);
const random = rng(Date.now() >>> 0), papers = new Papers(random);
const trials = [], tense = {}, tuck = on => window.Amogh?.tuck?.(on);
let calmTense = null, visits = 0, onBell = null, playing = false;

// Before the 3D hall has loaded, or where it can't run, the same visit works on a flat painted wall.
const flat = new Proxy({ state: {}, seats: null, bell: on => stage.classList.toggle('nobell', !on), say: (wide, narrow) => { wall.textContent = [].concat(narrow && innerWidth < innerHeight ? narrow : wide).join(' '); }, strike: p => rang(p), portrait: () => innerWidth < innerHeight }, { get: (o, k) => (k in o ? o[k] : ['sun', 'tube', 'glow', 'roll', 'lean', 'yaw'].includes(k) ? {} : () => {}), set: () => true });
let hall = flat, words = ['Ring the bell.'], drawn = null;
function say(wide, narrow) { words = [wide, narrow]; hall.say(wide, narrow); wall.textContent = [].concat(wide).join(' '); }
function board(fn) { drawn = fn; hall.board(fn); }

// ---------- one loop for everything outside the hall ----------
let last = performance.now();
(function loop(now) { const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now; time.tick(dt); requestAnimationFrame(loop); })(last);

function rang(power) {
  sound.bell(power); navigator.vibrate?.(18);
  stage.classList.remove('hit'); void stage.offsetWidth; stage.classList.add('hit');
  const f = onBell; onBell = null; f?.();
}
bellButton.addEventListener('pointerdown', () => sound.wake()); bellButton.addEventListener('click', () => { sound.wake(); if (hall === flat) rang(1); });
const bellRung = () => new Promise(done => { onBell = done; });
$('quiet').onclick = e => { const off = sound.on; sound.mute(off); e.currentTarget.setAttribute('aria-pressed', off); };

// ---------- pausing and leaving ----------
function pause(on) { if (!playing) return; time.paused = on; $('pause').hidden = !on; if (on) { hall.stop(); $('pause').firstElementChild.focus(); } else hall.start(); }
$('pause').firstElementChild.onclick = () => pause(false);
addEventListener('keydown', e => { if (e.key === 'Escape') pause(!time.paused); });
document.addEventListener('visibilitychange', () => document.hidden && pause(true));
leaveButton.onclick = () => { pause(false); time.clear(); };
function play(on) { playing = on; tuck(on); leaveButton.hidden = !on; root.classList.toggle('sitting', on); if (on) scrollTo({ top: 0, behavior: 'instant' }); }

// ---------- pressures ----------
const chalk = (big, small) => board((g, w, h) => { g.textAlign = 'center'; g.font = '700 170px Khand'; g.fillText(big, w / 2, h * 0.38); g.font = '500 74px Khand'; g.globalAlpha = 0.85; g.fillText(small, w / 2, h * 0.86); });
const somewhere = () => { const s = random.pick(hall.seats?.filter(s => s.row > 2) || [{ x: random() * 6 - 3, z: -2 }]); return [s.x, 1.1, s.z]; };
const NOISE = [
  () => sound.play(random.pick(['cough1', 'cough2']), somewhere(), 1.3), () => sound.play(random.pick(['chair1', 'chair2', 'chair3']), somewhere(), 1.6), () => sound.play(random.pick(['throat1', 'throat2']), somewhere(), 1.2),
  () => sound.tin(somewhere()), () => { sound.thump([0.4, 0.6, 1.2]); sheet.shake(1); if (hall.roll) hall.roll.v = (random() - 0.5) * 0.5; },
];
let noisy = false; async function racket(gap) { noisy = true; let i = random.int(0, 4); try { while (noisy) { NOISE[i++ % NOISE.length](); await time.wait(gap * (0.6 + random() * 0.9)); } } catch (e) { if (e !== LEFT) throw e; } }
let finished = 0; const rank = n => { finished += n; for (let i = 0; i < n; i++) { hall.hand(finished - i); } sound.play(random.pick(['chair1', 'chair3', 'page']), somewhere(), 1.2); chalk(`${Math.min(55, 38 + finished)}th of 56`, 'that’s you'); };
const watched = near => { hall.guard('desk', () => sound.play('throat2', [0.9, 1.5, -1.4], 0.9)); sound.play('walk', [0.9, 0, -3], 1.5); if (hall.yaw) hall.yaw.goal = hall.portrait() ? -0.08 : -0.05; };
let score = 100;

const PRESSURE = {
  clock: { wall: 'Beat the clock.', ticking: true, before() { hall.state.clockRate = 5; }, each() {} },
  eyes: { wall: ['She’s watching you.'], narrow: ['She’s', 'watching you.'], before: watched, each(i) { hall.state.stare = clamp(i * 0.24, 0, 1); if (i === 3) sound.play('throat1', [0.9, 1.5, -1.4], 1); } },
  rivals: { wall: ['They’re all faster.'], narrow: ['They’re all', 'faster.'], before() { finished = 0; rank(1); }, each(i) { if (i) rank(random.int(1, 3)); } },
  stakes: { wall: ['One slip and it’s gone.'], narrow: ['One slip and', 'it’s gone.'], before() { score = 100; chalk('100', 'goes on the notice board'); }, each() {}, after(t) { if (!t.right) { score = Math.max(0, score - 20); sound.play('chalk', [0, 2, -10], 2.5); sheet.shake(0.5); chalk(String(score), 'everyone will see this'); } } },
  racket: { wall: 'Good luck.', before() { racket(1.5); setTimeout(() => sound.phone(somewhere()), 5000); }, each() {}, end() { noisy = false; } },
};

function settle() {
  noisy = false; Object.assign(hall.state, { stare: 0, stretch: 0, flicker: 0, fan: 1, clockRate: 1, breath: 0 }); if (hall.yaw) hall.yaw.goal = 0; if (hall.sun) { hall.sun.goal = 1; hall.tube.goal = 0.12; hall.glow.goal = 0; }
  hall.handsDown(); hall.guard('away'); board(null); $('dark').style.opacity = 0; sound.bed('fan', 0.35, 3); sound.bed('room', 0.55, 3); stage.classList.remove('night');
}

// ---------- asking questions ----------
async function ask(pressure, { n, of, limit = null, dry = 0 }) {
  const q = papers.next(), a = await sheet.ask(q, { n, of, limit: limit ? limit(q) : null, dry });
  const t = { pressure, right: a.right, sec: a.sec, out: a.out, difficulty: q.difficulty, usual: q.usual, at: trials.length }; trials.push(t); return t;
}
const calmOnes = () => trials.filter(t => !t.pressure);

async function sit(name) {
  const p = PRESSURE[name], clock = new Clock(calmOnes());
  say(p.wall, p.narrow); hall.state.exam = true; hall.bell(false); await time.wait(0.9); sheet.up();
  for (let i = 0; i < 2; i++) await ask(null, { n: i, of: 8 });
  p.before(); await time.wait(0.5);
  for (let i = 0; i < 6; i++) { p.each(i); const t = await ask(name, { n: i + 2, of: 8, limit: p.ticking ? q => clock.limit(q) : null }); if (p.ticking) clock.answer(t.right); p.after?.(t); }
  p.end?.(); settle(); tense[name] = await sheet.scale('How tense was that?', 10, 'asleep', 'shaking');
}

// Everything at once, one thing after another.
const WORST = [
  () => { hall.sun.goal = 0.42; hall.tube.goal = 0.5; hall.state.flicker = 1; hall.state.clockRate = 6; },
  () => { watched(); rank(2); },
  () => { rank(3); hall.state.stare = 0.35; sound.play('cough2', somewhere(), 1.4); },
  () => { sound.clunk(); Object.assign(hall.state, { fan: 0, flicker: 0 }); hall.sun.goal = 0.022; hall.tube.k = 400; hall.tube.goal = 0; hall.glow.goal = 1; sound.bed('fan', 0, 2.5); $('dark').style.opacity = 1; stage.classList.add('night'); say('Power cut.'); },
  () => { hall.state.stare = 1; sound.heart(); },
  () => { sound.buzz(); hall.tube.k = 30; hall.tube.goal = 0.8; hall.glow.goal = 0; hall.state.flicker = 1; hall.state.stretch = 1; $('dark').style.opacity = 0; stage.classList.remove('night'); say(['Everyone else is done.'], ['Everyone else', 'is done.']); rank(6); },
  () => { sound.phone(somewhere()); NOISE[4](); },
  () => { say('Last minute.'); racket(0.9); },
];
async function worst(guess) {
  const clock = new Clock(calmOnes()); finished = 0;
  say('Your worst exam.', ['Your', 'worst exam.']); hall.state.exam = true; hall.bell(false); await time.wait(1.4); sheet.up(); let got = 0;
  for (let i = 0; i < 8; i++) { WORST[i](); await time.wait(i === 3 ? 0.9 : 0.15); const t = await ask('works', { n: i, of: 8, limit: q => clock.limit(q), dry: i === 4 ? 1 : 0 }); clock.answer(t.right); got += t.right; if (i > 3) sound.heart(0.5); }
  noisy = false; sheet.down(); sound.bell(1.2); say(' '); await time.wait(0.5); settle(); await time.wait(1.6);
  say('It’s over.'); sheet.up(); tense.works = await sheet.scale('How tense was that?', 10, 'asleep', 'shaking');
  return { guess, got };
}

// In through the nose, a second sip, then a long way out. The room breathes with you.
async function breathe() {
  say('Now breathe.'); const box = el('div', 'breathe', '<button type="button" aria-label="Hold to breathe in, let go to breathe out"><i></i><span>Hold</span></button>'), b = box.firstElementChild, lung = b.firstElementChild, word = b.lastElementChild, skip = el('button', 'skip', 'Skip'); skip.type = 'button';
  sheet.put(box, skip); let held = false, size = 0, speed = 0, out = false, round = 0, finish; const done = new Promise(ok => { finish = ok; });
  const hold = on => { held = on; }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); hold(true); }; b.onpointerup = b.onpointercancel = () => hold(false); b.oncontextmenu = e => e.preventDefault();
  b.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }; b.onkeyup = () => hold(false); skip.onclick = () => finish(false);
  const move = (dt, paused) => {
    if (paused) return;
    // 3 s to three quarters full, a shorter second sip, then 6 s to empty
    const goal = held && !out ? (size < 0.75 ? 1 / 4 : 1 / 5) : size > 0 ? -1 / 6 : 0; speed += (goal - speed) * Math.min(1, dt * 6); size = clamp(size + speed * dt, 0, 1);
    if (size >= 1) out = true; if (!held && size > 0.6) out = true; if (out && size <= 0.01) { out = false; round++; box.dataset.round = round; if (round >= 3) finish(true); }
    word.textContent = out ? 'Let go. Slowly out.' : held ? (size > 0.72 ? 'A little more' : 'Breathe in') : 'Hold'; lung.style.transform = `scale(${(0.34 + size * 0.66).toFixed(3)})`; hall.state.breath = size;
  };
  time.watchers.add(move); try { return await Promise.race([done, time.wait(1e6)]); } finally { time.watchers.delete(move); hall.state.breath = 0; }
}

// ---------- after ----------
function updateMap(name) {
  const m = measure(trials), out = {}; for (const k in m.costs) if (tense[k] !== undefined) out[k] = { ...m.costs[k], drag: m.costs[k].drag?.mid, tense: tense[k] };
  if (!Object.keys(out).length) return;
  map.set(out, name); const five = Object.entries(out).filter(([k]) => k !== 'works').sort((a, b) => b[1].mid - a[1].mid);
  if (five.length > 1) { const loud = [...five].sort((a, b) => b[1].tense - a[1].tense)[0]; $('finding').textContent = loud[0] === five[0][0] ? `Your likeliest thief: ${LABEL[loud[0]].toLowerCase()}.` : `${LABEL[loud[0]]} felt worst. ${LABEL[five[0][0]]} likely cost more.`; }
  offer();
}
const IDS = ['clock', 'eyes', 'rivals', 'stakes', 'racket'];
function offer() { $('again').replaceChildren(...IDS.map(id => { const b = el('button', tense[id] === undefined ? 'pick' : 'pick done', `${icon(id)}<span>${LABEL[id]}</span>`); b.type = 'button'; b.dataset.touch = ''; b.onclick = () => visit(id); return b; })); }

async function choose() {
  for (;;) {
    say('Which one gets you?', ['Which one', 'gets you?']); play(true); tuck(false);
    const left = IDS.filter(id => tense[id] === undefined), id = await sheet.pick(null, [...IDS.map(id => ({ id, done: tense[id] !== undefined, html: `${icon(id)}<span>${LABEL[id]}</span>` })), { id: 'map', main: true, html: left.length === 5 ? 'See your map' : 'Your map grew' }], 'five');
    if (id === 'map') return; tuck(true); sheet.down(); await sit(id); updateMap(id); sheet.down(); await time.wait(0.5); sheet.up();
  }
}

async function first() {
  hall.enter(); play(true); await time.wait(1.5); say('First, in peace.', ['First,', 'in peace.']); hall.bell(false); hall.state.exam = true; await time.wait(1.1); sheet.up();
  let right = 0; for (let i = 0; i < 6; i++) right += (await ask(null, { n: i, of: 6 })).right; papers.place(right, 6);
  calmTense = await sheet.scale('How tense was that?', 10, 'asleep', 'shaking');
  const guess = await sheet.scale('Next, the worst exam ever. How many of 8 will you get?', 8);
  sheet.down(); hall.state.exam = false; hall.bell(true); say('Ring it again.', ['Ring', 'it again.']); stage.classList.remove('nobell'); await Promise.race([bellRung(), time.wait(1e6)]); await time.wait(0.9);
  const r = await worst(guess), before = tense.works; sheet.root.classList.add('tall'); await breathe(); sheet.root.classList.remove('tall');
  const after = await sheet.scale('And now?', 10, 'asleep', 'shaking'); updateMap('works');
  say([`You said ${r.guess}. You got ${r.got}.`], [`You said ${r.guess}.`, `You got ${r.got}.`]); sound.play('chalk', [0, 2, -10], 2);
  const head = el('div'); head.append(sheet.strips([{ label: 'You said', n: r.guess }, { label: 'You got', n: r.got }], 8), el('p', 'small', `Tense: ${calmTense} in peace, ${before} in the worst of it, ${after} now. The rivals were made up.`));
  await sheet.pick(head, [{ id: 'go', main: true, html: r.got > r.guess ? 'Better than you feared. So what does cost you?' : 'Find out which part did it' }]);
  await choose();
}

// ---------- coming in and going out ----------
async function visit(id) {
  if (playing) return;
  try {
    if (!Object.keys(tense).length) { if (id) { scrollTo({ top: 0, behavior: 'smooth' }); say('Ring the bell.', ['Ring', 'the bell.']); return; } await first(); }
    else { play(true); hall.enter(); await time.wait(0.4); if (id) { await sit(id); updateMap(id); } else { hall.bell(false); hall.state.exam = true; sheet.up(); await choose(); } }
  } catch (e) { if (e !== LEFT) console.error(e); }
  visits++; sheet.down(); settle(); hall.state.exam = false; play(false); hall.bell(true); hall.leave(); stage.classList.remove('nobell'); say('Ring the bell.', ['Ring', 'the bell.']); wait();
  if (Object.keys(tense).length) $('map').scrollIntoView({ behavior: 'smooth' });
}
const wait = () => bellRung().then(() => visit());
offer(); wait(); say('Ring the bell.', ['Ring', 'the bell.']);

// ---------- the 3D hall takes over when it is ready ----------
const canvas = $('hall');
(async () => {
  try {
    await Promise.all([document.fonts.load('700 100px Khand'), document.fonts.load('500 50px Khand')]);
    const real = await createHall(canvas, bellButton, { onStrike: rang });
    hall = real; real.state.exam = playing && stage.classList.contains('nobell');
    real.bell(!stage.classList.contains('nobell')); if (playing) real.enter(); real.say(...words); if (drawn) real.board(drawn);
    real.onTick = () => playing && sound.tick(real.state.clockRate > 1 ? 0.22 : 0.05);
    real.advance(0.1); stage.classList.remove('plain'); let seen = true; const go = () => (seen && !document.hidden && !time.paused ? real.start() : real.stop());
    new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }).observe(stage); document.addEventListener('visibilitychange', go); go();
    if (location.hash === '#lab') Object.assign(window, { hall: real, time, sheet, trials, tense, updateMap });
  } catch (e) { console.warn('The 3D hall could not start, so the painted wall stays.', e); }
})();
