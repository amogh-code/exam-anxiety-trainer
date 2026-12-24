// The pink answer sheet. It springs up over the desk, asks one thing at a time and hands back what you marked.
import { Spring, calmMotion } from './spring.js?v=251890a6';
import { scribble } from './scribble.js?v=251890a6';

const LETTERS = 'ABCDEFGH';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
export class Sheet {
  constructor(root, time, sound) {
    this.root = root; this.time = time; this.sound = sound; this.body = root.querySelector('.body'); this.bar = root.querySelector('.time'); this.left = this.bar.firstElementChild; this.hint = root.querySelector('.keys'); this.around = root.parentElement.querySelector('#shouts');
    this.y = new Spring(1.15, 90, 13); this.tilt = new Spring(0, 60, 6); this.x = new Spring(0, 160, 9); this.slide = new Spring(0, 120, 15);
    this.keys = null; this.deadline = null;
    time.watchers.add(dt => this.step(dt));
    // Laptop: letters or numbers choose, arrows move, Enter marks.
    addEventListener('keydown', e => {
      if (!this.keys || time.paused || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), step = { ARROWRIGHT: 1, ARROWDOWN: 1, ARROWLEFT: -1, ARROWUP: -1 }[k];
      if (step) { const n = this.keys.length, at = this.keys.indexOf(document.activeElement); e.preventDefault(); this.keys[at < 0 ? (step > 0 ? 0 : n - 1) : (at + step + n) % n].focus(); return; }
      const i = this.letters && k.length === 1 && LETTERS.includes(k) ? LETTERS.indexOf(k) : /^\d$/.test(k) ? +k - this.first : -1, b = this.keys[i];
      if (b) { e.preventDefault(); b.click(); }
    });
  }
  step(dt) {
    const y = this.y.step(dt), t = this.tilt.step(dt), x = this.x.step(dt), s = this.slide.step(dt);
    this.root.style.transform = `translate(calc(-50% + ${x.toFixed(2)}px), ${(y * 100).toFixed(2)}%) rotate(${t.toFixed(3)}deg)`;
    this.body.style.transform = Math.abs(s) > 0.002 ? `translateX(${(s * 100).toFixed(2)}%) rotate(${(s * 5).toFixed(2)}deg)` : '';
    if (this.deadline) { const k = Math.max(0, 1 - (this.time.now - this.deadline.from) / this.deadline.span); this.left.style.transform = `scaleX(${k})`; this.bar.classList.toggle('low', k < 0.34); }
  }
  up() { this.root.classList.remove('down'); this.y.goal = 0; this.tilt.v += (Math.random() - 0.5) * 40; this.sound.play('page', null, 0.5); }
  down() { this.y.goal = 1.15; this.root.classList.add('down'); this.keys = null; this.deadline = null; this.bar.hidden = true; }
  shake(power = 1) { if (calmMotion.matches) return; this.x.v += (Math.random() < 0.5 ? -1 : 1) * 620 * power; this.tilt.v += (Math.random() - 0.5) * 90 * power; this.y.v -= 1.1 * power; }
  // A noise you can see, for when the sound is off.
  shout(word) {
    const s = el('span', '', word), left = this.side = !this.side; s.style.cssText = `${left ? 'left' : 'right'}:${2 + Math.random() * 9}%;top:${18 + Math.random() * 30}%;rotate:${(left ? -1 : 1) * (4 + Math.random() * 10)}deg`; this.around.append(s); setTimeout(() => s.remove(), 1500);
  }
  // Slides the old page out and the new one in.
  put(...nodes) {
    this.keys = null; this.body.replaceChildren(...nodes.filter(Boolean)); if (!calmMotion.matches) this.slide.x = 0.35; this.slide.goal = 0; this.slide.v = 0;
  }
  // Rows of bubbles to press. Resolves with the index pressed. dry(i) says "the pen didn't write".
  bubbles(wrap, labels, { first = 1, dry } = {}) {
    return new Promise(done => {
      const all = labels.map((l, i) => {
        const b = el('button', 'choice', `<span class="bubble"><b>${l.mark ?? i + first}</b></span>${l.html ? `<span class="says">${l.html}</span>` : ''}`); b.type = 'button'; b.dataset.touch = ''; if (l.name) b.setAttribute('aria-label', l.name);
        b.onclick = () => {
          if (this.time.paused || wrap.dataset.done) return;
          if (dry && dry(i)) { b.classList.remove('dry'); void b.offsetWidth; b.classList.add('dry'); return; }
          wrap.dataset.done = '1'; b.classList.add('marked'); b.firstElementChild.insertAdjacentHTML('beforeend', scribble()); this.sound.play('pencil', null, 0.55, 1.2); setTimeout(() => done(i), 0);
        };
        return b;
      });
      wrap.replaceChildren(...all); this.keys = all; this.first = first; this.letters = !!labels[0].html;
    });
  }
  // One exam question. limit is in seconds, or null for no clock.
  async ask(q, { n, of, limit = null, dry = 0 }) {
    this.asked = q; this.hint.textContent = 'A  B  C  D  answer    Esc  pauses';
    const count = el('div', 'count', Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'past' : i === n ? 'now' : ''}"></i>`).join('')); count.setAttribute('aria-label', `Question ${n + 1} of ${of}`); count.setAttribute('role', 'img');
    const ask = el('div', `ask${q.art ? ' art' : ''}${(q.text || '').length > 26 ? ' long' : ''}`, `${q.art || ''}${q.text ? `<p>${q.text}</p>` : ''}`), wrap = el('div', `options${q.drawn ? ' drawn' : ''}`);
    this.put(count, ask, wrap);
    const from = this.time.now + 0.12; let tries = dry;
    this.bar.hidden = !limit; this.deadline = limit ? { from, span: limit } : null;
    const press = this.bubbles(wrap, q.options.map((o, i) => ({ mark: LETTERS[i], html: o, name: q.drawn ? `Option ${LETTERS[i]}` : `${LETTERS[i]}: ${o}` })), { dry: () => tries-- > 0 && (this.sound.play('pencil', null, 0.3, 1.8), this.shake(0.25), true) });
    const over = limit ? this.time.wait(limit + 0.12).then(() => null) : new Promise(() => {});
    const pick = await Promise.race([press, over, this.time.wait(1e6)]), sec = this.time.now - from;
    wrap.dataset.done = '1'; this.keys = null; this.deadline = null;
    if (pick === null) { wrap.classList.add('late'); this.sound.buzz(); this.shake(0.7); await this.time.wait(0.75); return { right: false, sec: limit, out: true, pick }; }
    await this.time.wait(0.3);
    return { right: pick === q.answer, sec, out: false, pick };
  }
  // A 0 to max row. Low and high are the words at the ends.
  async scale(title, max, low, high) {
    this.bar.hidden = true; this.deadline = null; this.hint.textContent = '←  →  and Enter, or type the number';
    const wrap = el('div', 'scale'); wrap.style.setProperty('--n', max + 1); wrap.style.setProperty('--half', Math.ceil((max + 1) / 2));
    this.put(el('p', 'title', title), wrap, low ? el('div', 'ends', `<span>${low}</span><span>${high}</span>`) : null);
    const v = await Promise.race([this.bubbles(wrap, Array.from({ length: max + 1 }, (_, i) => ({ mark: i, name: `${i} of ${max}` })), { first: 0 }), this.time.wait(1e6)]);
    await this.time.wait(0.35); return v;
  }
  // Big buttons. Each: { id, html, note }
  async pick(title, items, cls = '') {
    this.bar.hidden = true; this.deadline = null; this.hint.textContent = items.length > 1 ? '←  →  and Enter' : 'Enter';
    const wrap = el('div', `picks ${cls}`), choice = new Promise(done => { for (const it of items) { const b = el('button', it.main ? 'pick main' : 'pick', it.html); b.type = 'button'; b.dataset.touch = ''; if (it.done) b.classList.add('done'); b.onclick = () => done(it.id); wrap.append(b); } });
    this.put(title ? (typeof title === 'string' ? el('p', 'title', title) : title) : null, wrap); this.keys = [...wrap.children]; this.first = 1; this.letters = false; if (items.length === 1 && matchMedia('(pointer:fine)').matches) wrap.firstElementChild.focus({ preventScroll: true });
    return Promise.race([choice, this.time.wait(1e6)]);
  }
  // Two rows of bubbles: what you feared and what happened.
  strips(rows, of) {
    const box = el('div', 'strips');
    rows.forEach((r, k) => { const row = el('div', `strip ${k ? 'got' : 'said'}`, `<span>${r.label}</span><div>${Array.from({ length: of }, (_, i) => `<i class="${i < r.n ? 'on' : ''}" style="--i:${i}">${i < r.n && k ? scribble() : ''}</i>`).join('')}</div><b>${r.n}</b>`); box.append(row); });
    return box;
  }
}
export { el };
