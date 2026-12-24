// The director: decides what the hall does, what the sheet asks and when.
import { measure, Clock, rng } from './engine.js?v=251890a6';
import { Papers } from './questions.js?v=251890a6';
import { Clockwork, LEFT, clamp } from './spring.js?v=251890a6';
import { Sound } from './sound.js?v=251890a6';
import { Sheet, el } from './sheet.js?v=251890a6';
import { createMap, icon, LABEL } from './map.js?v=251890a6';
import { createHall } from './hall.js?v=251890a6';

const $ = id => document.getElementById(id), root = document.documentElement;
const stage = $('stage'), wall = $('wall'), bellButton = $('bell'), leaveButton = $('leave');
const time = new Clockwork(), sound = new Sound(), sheet = new Sheet($('sheet'), time, sound), map = createMap($('chart'), time);
const random = rng(Date.now() >>> 0), papers = new Papers(random);
const trials = [], tense = {}, tuck = on => window.Amogh?.tuck?.(on);
let onBell = null, playing = false;
const buzz = pattern => navigator.vibrate?.(pattern);

// Your answers stay in this browser, so the map is still there next time.
const SHELF = 'exam-hall';
const keep = () => { try { localStorage.setItem(SHELF, JSON.stringify({ trials, tense, level: papers.level })); } catch { /* private windows may refuse */ } };
try { const old = JSON.parse(localStorage.getItem(SHELF)); if (Array.isArray(old?.trials) && old.tense) { trials.push(...old.trials); Object.assign(tense, old.tense); papers.level = old.level || 2; } } catch { /* nothing kept, or not readable */ }

// Before the 3D hall has loaded, or where it can't run, the same visit works on a flat painted wall.
const flat = new Proxy({ state: {}, seats: null, bell: on => stage.classList.toggle('nobell', !on), say: (wide, narrow) => { wall.textContent = [].concat(narrow && innerWidth < innerHeight ? narrow : wide).join(' '); }, strike: p => rang(p), portrait: () => innerWidth < innerHeight }, { get: (o, k) => (k in o ? o[k] : ['sun', 'tube', 'glow', 'roll', 'lean', 'yaw'].includes(k) ? {} : () => {}), set: () => true });
let hall = flat, words = ['Ring the bell.'], drawn = null;
function say(wide, narrow) { words = [wide, narrow]; hall.say(wide, narrow); wall.textContent = [].concat(wide).join(' '); }
function board(fn) { drawn = fn; hall.board(fn); }

// ---------- one loop for everything outside the hall ----------
let last = performance.now();
(function loop(now) { const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now; if (!window.stepped) time.tick(dt); requestAnimationFrame(loop); })(last);

function rang(power) {
  sound.bell(power); buzz(30); nudge(false);
  stage.classList.remove('hit'); void stage.offsetWidth; stage.classList.add('hit');
  const f = onBell; onBell = null; f?.();
}
bellButton.addEventListener('click', () => { if (hall === flat) rang(1); });
const bellRung = () => { nudge(true); return new Promise(done => { onBell = done; }); };
let nudging = 0; function nudge(on) { clearTimeout(nudging); $('nudge').classList.remove('on'); if (on) nudging = setTimeout(() => $('nudge').classList.add('on'), 3500); }
function setSound(on) {
  sound.turn(on); const b = $('quiet'); b.setAttribute('aria-pressed', on); b.lastElementChild.textContent = on ? 'Sound on' : 'Sound off';
  if (on) sound.loading?.then(() => sound.play('page', null, 0.6));
}
$('quiet').onclick = () => setSound(!sound.on);
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.key === 'm' || e.key === 'M') setSound(!sound.on);
  else if (e.key === 'Enter' && onBell && !time.paused && document.activeElement === document.body && scrollY < innerHeight / 2) { if (hall === flat) rang(1); else hall.strike(1); }
});

// ---------- pausing and leaving ----------
function pause(on) { if (!playing) return; time.paused = on; $('pause').hidden = !on; if (on) { hall.stop(); $('pause').firstElementChild.focus(); } else hall.start(); }
$('pause').firstElementChild.onclick = () => pause(false);
addEventListener('keydown', e => { if (e.key === 'Escape') pause(!time.paused); });
document.addEventListener('visibilitychange', () => document.hidden && pause(true));
leaveButton.onclick = () => { pause(false); time.clear(); };
function play(on) { playing = on; tuck(on); leaveButton.hidden = !on; root.classList.toggle('sitting', on); if (on) { document.activeElement?.blur?.(); scrollTo({ top: 0, behavior: 'instant' }); } }

// ---------- pressures ----------
const chalk = (big, small) => board((g, w, h) => { g.textAlign = 'center'; g.font = '700 170px Khand'; g.fillText(big, w / 2, h * 0.38); g.font = '500 74px Khand'; g.globalAlpha = 0.85; g.fillText(small, w / 2, h * 0.86); });
const somewhere = () => { const s = random.pick(hall.seats?.filter(s => s.row > 2) || [{ x: random() * 6 - 3, z: -2 }]); return [s.x, 1.1, s.z]; };
const NOISE = [
  () => { sound.play(random.pick(['cough1', 'cough2']), somewhere(), 1.3); sheet.shout('cough'); }, () => { sound.play(random.pick(['chair1', 'chair2', 'chair3']), somewhere(), 1.6); sheet.shout('scraaape'); }, () => { sound.play(random.pick(['throat1', 'throat2']), somewhere(), 1.2); sheet.shout('ahem'); },
  () => { sound.tin(somewhere()); sheet.shout('clatter'); }, () => { sound.thump([0.4, 0.6, 1.2]); sheet.shout('THUD'); sheet.shake(1); buzz(60); if (hall.roll) hall.roll.v = (random() - 0.5) * 0.5; },
];
const phone = () => { sound.phone(somewhere()); sheet.shout('ring ring'); buzz([80, 60, 80, 400, 80, 60, 80]); };
let noisy = false; async function racket(gap) { noisy = true; let i = random.int(0, 4); try { while (noisy) { NOISE[i++ % NOISE.length](); await time.wait(gap * (0.6 + random() * 0.9)); } } catch (e) { if (e !== LEFT) throw e; } }
let finished = 0; const rank = n => { finished += n; for (let i = 0; i < n; i++) { hall.hand(finished - i); } sound.play(random.pick(['chair1', 'chair3', 'page']), somewhere(), 1.2); chalk(`${Math.min(55, 38 + finished)}th of 56`, 'that’s you'); };
const watched = near => { hall.guard('desk', () => sound.play('throat2', [0.9, 1.5, -1.4], 0.9)); sound.play('walk', [0.9, 0, -3], 1.5); if (hall.yaw) hall.yaw.goal = hall.portrait() ? -0.08 : -0.05; };
let score = 100;

const PRESSURE = {
  clock: { wall: 'Beat the clock.', ticking: true, before() { hall.state.clockRate = 5; }, each() {} },
  eyes: { wall: ['She’s watching you.'], narrow: ['She’s', 'watching you.'], before: watched, each(i) { hall.state.stare = clamp(i * 0.24, 0, 1); if (i === 3) sound.play('throat1', [0.9, 1.5, -1.4], 1); } },
  rivals: { wall: ['They’re all faster.'], narrow: ['They’re all', 'faster.'], before() { finished = 0; rank(1); }, each(i) { if (i) rank(random.int(1, 3)); } },
  stakes: { wall: ['One slip and it’s gone.'], narrow: ['One slip and', 'it’s gone.'], before() { score = 100; chalk('100', 'goes on the notice board'); }, each() {}, after(t) { if (!t.right) { score = Math.max(0, score - 20); sound.play('chalk', [0, 2, -10], 2.5); sheet.shake(0.5); chalk(String(score), 'everyone will see this'); } } },
  racket: { wall: 'Good luck.', before() { racket(1.5); }, each(i) { if (i === 2 || i === 5) phone(); }, end() { noisy = false; } },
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
  const p = PRESSURE[name];
  const calm = calmOnes().length < 4 ? 4 : 2, of = calm + 6;
  say(p.wall, p.narrow); hall.state.exam = true; hall.bell(false); await time.wait(0.9); sheet.up();
  if (name === 'racket' && !sound.on) setSound(await sheet.pick('Noise works best out loud.', [{ id: true, main: true, html: 'Turn sound on' }, { id: false, html: 'Keep it silent' }]));
  for (let i = 0; i < calm; i++) await ask(null, { n: i, of });
  const clock = new Clock(calmOnes()); p.before(); await time.wait(0.5);
  for (let i = 0; i < 6; i++) { p.each(i); const t = await ask(name, { n: i + calm, of, limit: p.ticking ? q => clock.limit(q) : null }); if (p.ticking) clock.answer(t.right); p.after?.(t); }
  p.end?.(); settle(); tense[name] = await sheet.scale('How tense was that?', 10, 'asleep', 'shaking'); keep();
}

// Everything at once, one thing after another.
const WORST = [
  () => { hall.sun.goal = 0.42; hall.tube.goal = 0.5; hall.state.flicker = 1; hall.state.clockRate = 6; },
  () => { watched(); rank(2); },
  () => { rank(3); hall.state.stare = 0.35; sound.play('cough2', somewhere(), 1.4); },
  () => { sound.clunk(); buzz(120); Object.assign(hall.state, { fan: 0, flicker: 0 }); hall.sun.goal = 0.022; hall.tube.k = 400; hall.tube.goal = 0; hall.glow.goal = 1; sound.bed('fan', 0, 2.5); $('dark').style.opacity = 1; stage.classList.add('night'); say('Power cut.'); },
  () => { hall.state.stare = 1; sound.heart(); },
  () => { sound.buzz(); hall.tube.k = 30; hall.tube.goal = 0.8; hall.glow.goal = 0; hall.state.flicker = 1; hall.state.stretch = 1; $('dark').style.opacity = 0; stage.classList.remove('night'); say(['Everyone else is done.'], ['Everyone else', 'is done.']); rank(6); },
  () => { phone(); NOISE[4](); },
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
  sheet.hint.textContent = 'Hold  Space'; sheet.put(box, skip); b.focus({ preventScroll: true }); let held = false, size = 0, speed = 0, out = false, round = 0, finish; const done = new Promise(ok => { finish = ok; });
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
  if (five.length < 2) $('finding').textContent = 'Which part did it?';
  else { const loud = [...five].sort((a, b) => b[1].tense - a[1].tense)[0]; $('finding').textContent = loud[0] === five[0][0] ? `Your likeliest thief: ${LABEL[loud[0]].toLowerCase()}.` : `${LABEL[loud[0]]} felt worst. ${LABEL[five[0][0]]} ${five[0][1].lo > loud[1].mid ? 'likely' : 'may have'} cost more.`; }
  offer(); keep();
}
const IDS = ['clock', 'eyes', 'rivals', 'stakes', 'racket'];
const card = id => `${icon(id)}<span>${LABEL[id]}</span>`;
// Under the map: before any exam, one button. After it, the five pressures.
function offer() {
  const some = Object.keys(tense).length > 0; $('keep').hidden = !some;
  const button = (cls, html, go) => { const b = el('button', cls, html); b.type = 'button'; b.dataset.touch = ''; b.onclick = go; return b; };
  $('again').replaceChildren(...(some ? IDS.map(id => button(tense[id] === undefined ? 'pick' : 'pick done', card(id), () => visit(id))) : [button('pick main', 'Draw your own', () => { scrollTo({ top: 0, behavior: 'smooth' }); bellButton.focus({ preventScroll: true }); })]));
}
$('clear').onclick = () => { trials.length = 0; for (const k in tense) delete tense[k]; papers.level = 2; try { localStorage.removeItem(SHELF); } catch { /* nothing kept */ } map.clear(); $('finding').textContent = 'Here’s a made-up student.'; offer(); $('finding').scrollIntoView({ behavior: 'smooth', block: 'center' }); };

async function choose() {
  for (;;) {
    say('Which one gets you?', ['Which one', 'gets you?']); play(true); tuck(innerHeight < 480);
    const id = await sheet.pick(null, [...IDS.map(id => ({ id, done: tense[id] !== undefined, html: card(id) })), { id: 'map', main: true, html: Object.keys(tense).length ? 'See your map' : 'Leave' }], 'five');
    if (id === 'map') return; tuck(true); sheet.down(); await sit(id); updateMap(id); sheet.down(); await time.wait(0.5); sheet.up();
  }
}

async function first() {
  hall.enter(); play(true); await time.wait(1.5); say('First, in peace.', ['First,', 'in peace.']); hall.bell(false); hall.state.exam = true; await time.wait(1.1); sheet.up();
  let right = 0; for (let i = 0; i < 6; i++) { right += (await ask(null, { n: i, of: 6 })).right; if (!i) say(' '); } papers.place(right, 6);
  const calmTense = await sheet.scale('How tense was that?', 10, 'asleep', 'shaking');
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
async function visit(id, choosing = false) {
  if (playing) return;
  onBell = null; nudge(false);
  try {
    if (!id && !choosing && !Object.keys(tense).length) await first();
    else { play(true); hall.enter(); await time.wait(0.4); if (id) { await sit(id); updateMap(id); } else { hall.bell(false); hall.state.exam = true; sheet.up(); await choose(); } }
  } catch (e) { if (e !== LEFT) console.error(e); }
  sheet.down(); settle(); hall.state.exam = false; play(false); hall.bell(true); hall.leave(); stage.classList.remove('nobell'); say('Ring the bell.', ['Ring', 'the bell.']); wait();
  if (Object.keys(tense).length) $('map').scrollIntoView({ behavior: 'smooth' });
}
const wait = () => bellRung().then(() => visit());
offer(); if (Object.keys(tense).length) updateMap(); say('Ring the bell.', ['Ring', 'the bell.']); wait();
// Links from the other pages: straight to the five pressures, or to one of them.
if (location.hash.includes('pick')) visit(null, true); else { const one = IDS.find(id => location.hash.startsWith(`#${id}`)); if (one) visit(one); }

// ---------- the 3D hall takes over when it is ready ----------
const canvas = $('hall');
(async () => {
  try {
    await Promise.all([document.fonts.load('700 100px Khand'), document.fonts.load('500 50px Khand')]);
    const real = await createHall(canvas, bellButton, { onStrike: rang, onProgress: k => { const bar = $('opening')?.lastElementChild; if (bar) bar.style.transform = `scaleX(${k.toFixed(3)})`; } });
    hall = real; real.state.exam = playing && stage.classList.contains('nobell');
    real.bell(!stage.classList.contains('nobell')); if (playing) real.enter(); real.say(...words); if (drawn) real.board(drawn);
    real.onTick = () => playing && sound.tick(real.state.clockRate > 1 ? 0.22 : 0.05);
    real.advance(0.1); stage.classList.remove('plain'); $('opening').remove(); let seen = true; const go = () => (seen && !document.hidden && !time.paused ? real.start() : real.stop());
    new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }).observe(stage); document.addEventListener('visibilitychange', go); go();
    if (location.hash.includes('lab')) Object.assign(window, { hall: real, time, sheet, trials, tense, updateMap, setSound, el, say, board, WORST, go: visit });
  } catch (e) { console.warn('The 3D hall could not start, so the painted wall stays.', e); $('opening').remove(); $('trouble').hidden = false; }
})();
$('trouble').lastElementChild.onclick = () => location.reload();
