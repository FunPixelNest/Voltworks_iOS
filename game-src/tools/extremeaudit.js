// audit extreme levels: solution wins (raw and padded), empty board loses, every solution part needed, no fewer-part shortcut, unique layouts
const E = require('./engine.js'); const { findShortcut } = require('./shortcut.js'); const { padLevel } = require('./levels.js');
const fs = require('fs'); const all = {};
for (const f of fs.readdirSync('.').filter(f => /^ext_\d+\.json$/.test(f))) Object.assign(all, JSON.parse(fs.readFileSync(f)));
const { DAILY_POOL } = require('./dailies.js'); const extMaps = new Set(Object.values(all).map(o => o.L.map.join(''))); const seen = new Set(DAILY_POOL.map(l => l.map.join('')).filter(m => !extMaps.has(m)));   // the pool's last 100 are these extreme levels
let bad = 0, n = 0; const FROM = +(process.argv[2] || 0), TO = +(process.argv[3] || 99);
for (const k of Object.keys(all).map(Number).sort((a, b) => a - b)) {
  const key0 = all[k].L.map.join(''); if (k < FROM || k > TO) { seen.add(key0); continue; }
  const L0 = all[k].L, L = padLevel(JSON.parse(JSON.stringify(L0))), p = []; n++;
  if (!E.verifySolution(L0, L0.sol)) p.push('solution fails'); if (!E.verifySolution(L, L.sol)) p.push('solution fails padded');
  if (E.layoutWins(L, [])) p.push('wins empty');
  L.sol.forEach((s, j) => { const r = L.sol.filter((_, q) => q !== j); if (r.length ? E.verifySolution(L, r) : E.layoutWins(L, [])) p.push(s[0] + ' not needed'); });
  if (findShortcut(L0, 500)) p.push('shortcut');
  { const B = JSON.parse(JSON.stringify(L0)); require('./trimwire.js').trimWires(B, 1); B.nb = require('./uniqall.js').nbFor()(B) || []; B.inv = {}; for (const s of B.sol) B.inv[s[0]] = (B.inv[s[0]] || 0) + 1; const cc = require('./circuitcheck.js').search(B, { budget: +(process.env.CCB || 40000) }); if (cc.win) p.push('wins with ' + cc.win.length + ' parts'); }
  const key = L0.map.join(''); if (seen.has(key)) p.push('duplicate layout'); seen.add(key);
  if (p.length) { bad++; console.log(k, L0.name, p.join('; ')); }
}
console.log('extreme levels ' + FROM + '-' + TO + ' audited', n, bad ? bad + ' with problems' : 'all OK');
