// GitHub Pages lets a browser keep files for ten minutes, so a returning visitor could get a new page with old styles.
// This gives every local script and style address one version, made from what the files say. Run after every change:
//   python3 tools/pages.py && node tools/stamp.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const code = readdirSync(new URL('src/', root)).filter(f => /\.(js|css)$/.test(f)).sort().map(f => 'src/' + f), pages = readdirSync(root).filter(f => f.endsWith('.html'));
const bare = s => s.replace(/(\.(?:js|css))\?v=[0-9a-f]+/g, '$1'), hash = createHash('sha256'); for (const f of code) hash.update(f + bare(read(f))); hash.update(String(read('vendor/three.js').length)); const v = '?v=' + hash.digest('hex').slice(0, 8);
let n = 0; const put = (f, rule) => { const was = read(f), now = bare(was).replace(rule, (all, q, path) => { n++; return `${q}${path}${v}`; }); if (now !== was) writeFileSync(new URL(f, root), now); };
for (const f of code.filter(f => f.endsWith('.js'))) put(f, /(')((?:\.\/|\.\.\/vendor\/|vendor\/)[\w./-]+\.js)(?=')/g);
for (const f of pages) put(f, /((?:src|href)=")((?:src|vendor)\/[\w./-]+\.(?:js|css))(?=")/g);
console.log(v, n, 'addresses');
