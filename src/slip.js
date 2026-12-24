// The answer slip on every page: shades your bubble, and on a phone sinks when the credit tucks itself away.
import { scribble } from './scribble.js?v=251890a6';

const here = document.querySelector('.slip [aria-current] i'); if (here) here.insertAdjacentHTML('beforeend', scribble());
const root = document.documentElement, big = document.querySelector('[data-first]'), slip = document.querySelector('.slip'); let settled = false;
function place() {
  const room = root.scrollHeight - innerHeight; root.classList.toggle('sunk', room > 160 && scrollY > 60 && scrollY < room - 60);
  // Where the page already shows one big Start, the slip keeps its own back until that has gone.
  // On a phone the slip itself is the big one: it starts tall and settles into one row, without a jump.
  if (!big) return; const small = innerWidth <= 820, was = root.classList.contains('waits'), waits = small ? scrollY < 70 : big.getBoundingClientRect().bottom > 40; if (waits === was) return;
  const tall = slip.offsetHeight; root.classList.toggle('waits', waits); if (small && settled && !matchMedia('(prefers-reduced-motion:reduce)').matches) slip.animate([{ translate: `0 ${slip.offsetHeight - tall}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.3,1.2,.5,1)' });
}
place(); addEventListener('scroll', place, { passive: true }); addEventListener('resize', place); addEventListener('load', () => { place(); settled = true; });

// Someone who has been here before goes to their own map from any page.
export const visited = () => { try { return Object.keys(JSON.parse(localStorage.getItem('exam-hall'))?.tense || {}).length > 0; } catch { return false; } };
