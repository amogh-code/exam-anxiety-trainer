// A scribble that fills a bubble the way a hurried pencil does.
export function scribble(random = Math.random) {
  let d = ''; const n = 9;
  for (let i = 0; i <= n; i++) { const y = 5 + 22 * i / n, w = Math.sqrt(Math.max(0, 132 - (y - 16) ** 2)) + random() * 2; d += `${i ? 'L' : 'M'}${(16 + (i % 2 ? w : -w)).toFixed(1)} ${(y + random() * 1.5).toFixed(1)}`; }
  return `<svg class="lead" viewBox="0 0 32 32" aria-hidden="true"><path pathLength="1" d="${d}"/></svg>`;
}
