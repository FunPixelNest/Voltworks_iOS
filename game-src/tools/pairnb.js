// pairnb.js <part> <parts>: finds second answers that move TWO solution parts at once (e.g. a laser and its mirror
// shifted one square), which the one-part check in unique.js can't see. Pairs of parts within 3 squares of each other
// are moved together by every offset up to 3 squares, in every direction. Each second answer found gets one of its
// new squares marked no-build (never a solution square), and the level is checked again (up to 8 rounds).
// The full no-build list is stored in nb_<NBOUT>.json (default 33), which replaces older entries.
const fs = require('fs'); const E = require('./engine.js'); const U = require('./uniqall.js');
const { CAMPAIGN_NEW } = require('./campaign.js'); const { DAILY_POOL } = require('./dailies.js');
const OUT = __dirname + '/nb_' + (process.env.NBOUT || 33) + '.json';
const part = +process.argv[2] || 0, parts = +process.argv[3] || 1, R = 3;
const levels = CAMPAIGN_NEW.map(L => ['c ' + L.idx, L]).concat(DAILY_POOL.map((L, i) => ['d ' + i, L]));
function findPair(L) {
  const s0 = new E.Sim(L, []), sol = L.sol, solSq = new Set(sol.map(q => q[1] + ',' + q[2]));
  const isWire = (x, y) => !!s0.wire[y * L.w + x];
  const free = (x, y, skip) => x >= 0 && y >= 0 && x < L.w && y < L.h && !s0.at(x, y) && !s0.nobuild[y * L.w + x] && !sol.some((q, k) => !skip.includes(k) && q[1] === x && q[2] === y);
  const fits = (t, x, y) => { const off = { mirror: 1, chime: 1, spring: 1, food: 1, soundbot: 1, kettle: 1, cannon: 1, block: 1 }[t]; return off ? !isWire(x, y) || t === 'block' : true; };
  for (let i = 0; i < sol.length; i++) for (let j = i + 1; j < sol.length; j++) {
    const a = sol[i], b = sol[j]; if (Math.abs(a[1] - b[1]) > R || Math.abs(a[2] - b[2]) > R) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (!dx && !dy) continue;
      const ax = a[1] + dx, ay = a[2] + dy, bx = b[1] + dx, by = b[2] + dy;
      if (!free(ax, ay, [i, j]) || !free(bx, by, [i, j]) || !fits(a[0], ax, ay) || !fits(b[0], bx, by)) continue;
      for (const da of E.partDirs(a[0])) for (const db of E.partDirs(b[0])) {
        const s = sol.map(q => q.slice()); s[i] = [a[0], ax, ay, da]; s[j] = [b[0], bx, by, db];
        if (E.verifySolution(L, s)) return [[a[0], ax, ay], [b[0], bx, by]].filter(p => !solSq.has(p[1] + ',' + p[2]));
      }
    }
  }
  return null;
}
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : {}; let fixed = 0, stuck = [];
levels.forEach(([tag, L0], n) => {
  if (n % parts !== part) return;
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(tag)) return;
  const L = JSON.parse(JSON.stringify(L0)); delete L.idx; const key = U.keyOf(L); L.nb = (L.nb || []).slice();
  let r, rounds = 0, added = [];
  while (rounds++ < 8 && (r = findPair(L))) {
    if (!r.length) { stuck.push(tag); break; }
    const p = r.find(q => q[0] === 'mirror') || r[0]; L.nb.push([p[1], p[2]]); added.push(p[0] + '@' + p[1] + ',' + p[2]);
    if (!E.verifySolution(L, L.sol)) { L.nb.pop(); added.pop(); stuck.push(tag); r = 'broke'; break; }
  }
  if (added.length && r !== 'broke') { out[key] = { nb: L.nb, pair: added }; fs.writeFileSync(OUT, JSON.stringify(out)); fixed++; }
  if (added.length || r) console.log(tag, L0.name, added.length ? 'blocked ' + added.join(' ') : '', r && r !== 'broke' && r.length ? 'STILL' : '', r === 'broke' || (r && !r.length) ? 'STUCK' : '');
});
console.log('part', part, 'levels with pair answers fixed', fixed, 'stuck', stuck.length, stuck.join(' '));
