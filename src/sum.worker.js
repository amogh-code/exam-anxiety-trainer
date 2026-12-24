// The sum, off the main thread so dragging stays smooth. Same engine as the exam.
import { measure } from './engine.js?v=251890a6';
onmessage = e => { const from = performance.now(), m = measure(e.data.trials, { draws: 3000 }).costs.clock; postMessage({ id: e.data.id, mid: m.mid, lo: m.lo, hi: m.hi, ms: performance.now() - from }); };
