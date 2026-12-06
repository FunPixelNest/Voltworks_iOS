// node scfix.js "c Megawatt" "e Apex Labyrinth" ... : on the level as shipped (trimmed wire + no-build), blocks squares
// used by any fewer-part win (circuitcheck) or shortcut (shortcut.js, many samples), never a solution square.
// Writes the full no-build list to nb_$NBOUT.json under the shipped level's key.
const fs = require('fs'), E = require('./engine.js'), U = require('./uniqall.js');
const { search } = require('./circuitcheck.js'); const { findShortcut } = require('./shortcut.js');
const OFF = { mirror: 1, chime: 1, spring: 1, food: 1, soundbot: 1, kettle: 1, cannon: 1, block: 1 };
const FILE = 'nb_' + process.env.NBOUT + '.json'; const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
const SETS = { c: require('./campaign.js').CAMPAIGN_NEW, e: require('./extreme.js').EXTREME_LEVELS, d: require('./dailies.js').DAILY_POOL };
const SAMPLES = +(process.env.SAMPLES || 4000), CLEAN = +(process.env.CLEAN || 3);
for (const tag of process.argv.slice(2)) {
  const k = tag[0], name = tag.slice(2); const src = name[0] === "#" ? SETS[k][+name.slice(1)] : SETS[k].find(l => l.name === name);
  if (!src) { console.log(tag, 'NOT FOUND'); continue; }
  const L = JSON.parse(JSON.stringify(src)); delete L.idx; const key = U.keyOf(L); L.nb = (L.nb || []).slice();
  if (!L.inv) { L.inv = {}; for (const s of L.sol) L.inv[s[0]] = (L.inv[s[0]] || 0) + 1; }
  const sol = new Set(L.sol.map(s => s[1] + ',' + s[2])); const added = []; let stuck = false, clean = 0, guard = 0;
  const block = lay => { const c = lay.filter(p => !sol.has(p[1] + ',' + p[2]) && !L.nb.some(([x, y]) => x === p[1] && y === p[2]));
    if (!c.length) return false; const p = c.find(q => OFF[q[0]]) || c[c.length - 1]; L.nb.push([p[1], p[2]]); added.push(p[0] + '@' + p[1] + ',' + p[2]); return true; };
  while (clean < CLEAN && guard++ < 30) {
    const r = search(L, { budget: 40000 }); if (r.win) { clean = 0; if (!block(r.win.map(p => [p.t, p.x, p.y]))) { stuck = true; break; } continue; }
    const s = findShortcut(L, SAMPLES); if (s) { clean = 0; if (!block(s.layout)) { stuck = true; break; } continue; }
    clean++;
  }
  const ok = !stuck && clean >= CLEAN && E.verifySolution(L, L.sol);
  if (ok && added.length) { out[key] = { nb: L.nb, blocked: added }; fs.writeFileSync(FILE, JSON.stringify(out)); }
  console.log(tag, ok ? 'OK +' + added.length + ' ' + added.join(' ') : 'REBUILD', 'red', L.nb.length);
}
