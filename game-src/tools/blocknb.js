// node blocknb.js "c 44" "d 205" "h 24" ...  -> for each level, while circuitcheck finds a win with fewer parts,
// marks one square that win uses (never a solution square) as no-build. Stores the full no-build list in nb_9.json
// (read last by nbFor, so it replaces the older entry). Prints levels it could not fix, for a rebuild.
const fs = require('fs'); const { search } = require('./circuitcheck.js'); const U = require('./uniqall.js'); const E = require('./engine.js');
const { CAMPAIGN_NEW } = require('./campaign.js'); const { DAILY_POOL } = require('./dailies.js');
const FILE = __dirname + '/nb_' + (process.env.NBOUT || 9) + '.json'; const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
const hand = U.handLevels(), nbOf = U.nbFor();
const OFFWIRE = { mirror: 1, chime: 1, spring: 1, food: 1, soundbot: 1, kettle: 1, cannon: 1, block: 1 };
const MAXR = +(process.env.ROUNDS || 12), BUDGET = +(process.env.CCB || 40000);
for (const tag of process.argv.slice(2)) {
  const [k, n] = tag.split(' '); let L = k === 'h' ? hand[+n] : k === 'c' ? CAMPAIGN_NEW.find(l => l.idx === +n) : DAILY_POOL[+n];
  L = JSON.parse(JSON.stringify(L)); delete L.idx;
  const key = U.keyOf(L), had = nbOf(L);
  if (!had && k !== 'h') { console.log(tag, L.name, 'NO KEY MATCH'); continue; }
  L.nb = (L.nb || had || []).slice();
  const solSq = new Set(L.sol.map(s => s[1] + ',' + s[2])); let r, rounds = 0, added = [];
  while (rounds++ < MAXR) {
    r = search(L, { budget: BUDGET }); if (!r.win) break;
    // block an off-wire part's square first (mirror, kettle...), then the last part placed
    const c = r.win.filter(p => !solSq.has(p.x + ',' + p.y)); if (!c.length) { r.stuck = true; break; }
    const pick = c.find(p => OFFWIRE[p.t]) || c[c.length - 1];
    L.nb.push([pick.x, pick.y]); added.push(pick.t + '@' + pick.x + ',' + pick.y);
  }
  const ok = r && !r.win && E.verifySolution(L, L.sol);
  if (ok) { out[key] = { nb: L.nb, blocked: added }; fs.writeFileSync(FILE, JSON.stringify(out)); }
  console.log(tag, L.name, ok ? 'FIXED +' + added.length + ' ' + added.join(' ') : 'REBUILD (' + (r && r.win ? 'still ' + r.win.length + '/' + L.sol.length : 'solution fails') + ')');
}
