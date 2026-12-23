import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/engine.js';
import { NAMES, question, Papers } from '../src/questions.js';

const each = (n, f) => {
  for (const name of NAMES) for (const level of [1, 2, 3]) for (let i = 0; i < n; i++) f(question(rng(i * 31 + level), name, level), name, level);
};

test('every question has four different options and one marked answer', () => {
  each(400, (q, name, level) => {
    assert.equal(q.options.length, 4, name);
    assert.equal(new Set(q.options).size, 4, `${name} ${level}: ${q.text}`);
    assert.ok(q.answer >= 0 && q.answer < 4, name);
  });
});

test('number answers are right when worked out again from the printed text', () => {
  each(400, q => {
    const v = Number(q.options[q.answer]), nums = (q.text.match(/\d+/g) || []).map(Number);
    if (q.name === 'sum') assert.equal(v, q.text.includes('+') ? nums[0] + nums[1] : nums[0] - nums[1], q.text);
    if (q.name === 'times') assert.equal(v, nums[0] * nums[1], q.text);
    if (q.name === 'part') assert.ok(Math.abs(v - nums[0] * nums[1] / 100) < 1e-9, q.text);
    if (q.name === 'gap') assert.equal(nums[0] * v, nums[1], q.text);
    if (q.name === 'next') {
      const s = nums, d = s.slice(1).map((x, i) => x - s[i]);
      if (d[0] === d[1] && d[1] === d[2]) assert.equal(v, s[3] + d[0]);
      else if (d[1] - d[0] === 1 && d[2] - d[1] === 1) assert.equal(v, s[3] + d[2] + 1);
      else { const a = d[1] / d[0], b = s[1] - s[0] * a; assert.equal(v, s[3] * a + b, q.text); }
    }
  });
});

test('cube counts match the cubes drawn', () => {
  each(200, q => { if (q.name === 'cubes') assert.equal((q.art.match(/fill="#fff"/g) || []).length, Number(q.options[q.answer])); });
});

test('the mirrored clock shows the mirror image of the answer', () => {
  each(200, q => {
    if (q.name !== 'mirror') return;
    const [h, m] = q.options[q.answer].split(':').map(Number);
    const hands = [...q.art.matchAll(/M50 50L([\d.]+) ([\d.]+)/g)].map(x => (Math.atan2(x[2] - 50, x[1] - 50) * 180 / Math.PI + 450) % 360);
    const near = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < 2;
    assert.ok(near(-hands[1], m * 6), 'minute hand');
    assert.ok(near(-hands[0], (h % 12) * 30 + m / 2), 'hour hand');
  });
});

test('only one of the turned shapes is a true turn', () => {
  const cells = s => [...s.matchAll(/ x="([\d.]+)" y="([\d.]+)"/g)].map(m => [Math.round(m[1] - 0.04), Math.round(m[2] - 0.04)]);
  const norm = c => { const x = Math.min(...c.map(p => p[0])), y = Math.min(...c.map(p => p[1])); return c.map(p => `${p[0] - x},${p[1] - y}`).sort().join(' '); };
  const turns = c => { const out = []; for (let i = 0; i < 4; i++) { c = c.map(([x, y]) => [-y, x]); out.push(norm(c)); } return out; };
  each(200, q => {
    if (q.name !== 'turn') return;
    const all = turns(cells(q.art));
    q.options.forEach((o, i) => assert.equal(all.includes(norm(cells(o))), i === q.answer));
  });
});

test('ten questions in a row use ten different kinds', () => {
  const p = new Papers(rng(3));
  assert.equal(new Set(Array.from({ length: 10 }, () => p.next().name)).size, NAMES.length);
});
