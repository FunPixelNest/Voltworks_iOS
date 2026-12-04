// every bundled daily: solution wins (before and after the extra rows), empty board loses, every part needed, no fewer-part shortcut, no laser bypass (beamcheck.js)
const E = require('./engine.js'); const { findShortcut } = require('./shortcut.js'); const { padLevel } = require('./levels.js'); const { DAILY_POOL } = require('./dailies.js');
let bad = 0;
const FROM = +(process.argv[2] || 0), TO = +(process.argv[3] || 1e9);
DAILY_POOL.forEach((L0, i) => {
  if (i < FROM || i > TO) return;
  const L = padLevel(JSON.parse(JSON.stringify(L0))), p = [];
  if (!E.verifySolution(L0, L0.sol)) p.push('solution fails'); if (!E.verifySolution(L, L.sol)) p.push('solution fails padded');
  if (E.layoutWins(L, [])) p.push('wins empty');
  L.sol.forEach((s, k) => { const r = L.sol.filter((_, j) => j !== k); if (r.length ? E.verifySolution(L, r) : E.layoutWins(L, [])) p.push(s[0] + ' not needed'); });
  const sc = findShortcut(L0, 500); if (sc) p.push('shortcut');
  { const cc = require('./circuitcheck.js').search(L0, { budget: +(process.env.CCB || 40000) }); if (cc.win) p.push('wins with ' + cc.win.length + ' parts'); }
  { const bp = require('./beamcheck.js').findBypass(L0, +(process.env.BEAMMS || 180000)); if (bp === 'timeout') p.push('laser bypass check timed out'); else if (bp) p.push('laser bypass ' + JSON.stringify(bp.map(q => [q.t, q.x, q.y, q.d]))); }
  if (p.length) { bad++; console.log(i, L.name, p.join('; ')); }
});
console.log('daily pool', FROM + '-' + Math.min(TO, DAILY_POOL.length - 1), 'of', DAILY_POOL.length, bad ? bad + ' with problems' : 'all OK');
