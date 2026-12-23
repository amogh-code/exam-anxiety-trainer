import test from 'node:test';
import assert from 'node:assert/strict';
import { rng, measure, logistic, Clock } from '../src/engine.js';

// A pretend student with a known skill and a known cost.
function student(random, { skill = 1, cost = 0, drag = 1, calm = 60, hard = 60 }) {
  return Array.from({ length: calm + hard }, () => {
    const pressure = random() < hard / (calm + hard) ? 'eyes' : null, difficulty = random.normal() * 0.8;
    const know = 0.25 + 0.75 * logistic(skill - difficulty - (pressure ? cost : 0));
    return { pressure, difficulty, usual: 0, right: random() < know, sec: 8 * (pressure ? drag : 1) * Math.exp(random.normal() * 0.4) };
  });
}

test('finds a big cost and says so', () => {
  const m = measure(student(rng(2), { cost: 2, calm: 80, hard: 80 })).costs.eyes;
  assert.ok(m.mid > 15, `${m.mid}`);
  assert.equal(m.verdict, 'costs');
});
test('does not invent a cost', () => {
  const m = measure(student(rng(5), { cost: 0, calm: 150, hard: 150 })).costs.eyes;
  assert.ok(Math.abs(m.mid) < 9, `${m.mid}`);
  assert.notEqual(m.verdict, 'costs');
});
test('admits it is unsure after very few answers', () => {
  const m = measure(student(rng(9), { cost: 0.5, calm: 4, hard: 4 })).costs.eyes;
  assert.ok(m.hi - m.lo > 12);
});
test('finds slowing down', () => {
  const mids = [1, 2, 3, 4, 5].map(i => measure(student(rng(i), { drag: 1.5 }), { draws: 50 }).costs.eyes.drag.mid);
  const mean = mids.reduce((a, b) => a + b) / 5;
  assert.ok(mean > 1.35 && mean < 1.65, `${mids}`);
});
test('same answers, same result', () => {
  const t = student(rng(1), {});
  assert.deepEqual(measure(t), measure(t));
});
test('the clock tightens after three right and loosens after three wrong', () => {
  const c = new Clock([{ sec: 10, usual: 0 }]), q = { usual: 0 }, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9);
  near(c.limit(q), 9);
  c.answer(1); c.answer(1); c.answer(1); near(c.limit(q), 8.1);
  c.answer(0); c.answer(0); c.answer(0); near(c.limit(q), 8.91);
});
