// node unique.js: for every level, finds other squares (or facings) where a single solution part also wins with the rest
// left in place. Those squares become no-build squares (the wire stays), so each part has one right square.
// Exported: blockAlternatives(L) -> { nb: [[x,y]...], turns: n }  (turns = parts that also win facing another way)
const E = require('./engine.js');
const OFFWIRE = { mirror: 1, chime: 1, spring: 1, food: 1, soundbot: 1, kettle: 1, cannon: 1, block: 1 };
function blockAlternatives(L, maxRounds) {
  const nb = (L.nb || []).map(c => c.slice()); let turns = 0;
  const dirOf = q => q[3] == null ? E.defaultDir(q[0]) : q[3];
  const base = L.sol.map(q => ({ t: q[0], x: q[1], y: q[2], d: dirOf(q) }));
  for (let round = 0; round < (maxRounds || 3); round++) {
    const Lq = Object.assign({}, L, { nb });
    const s0 = new E.Sim(Lq, []);
    const solSq = new Set(L.sol.map(q => q[1] + ',' + q[2]));
    const added = new Set(); let found = 0;
    for (let i = 0; i < base.length; i++) {
      const p = base[i];
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
        const k = x + ',' + y, idx = s0.idx(x, y);
        if (s0.at(x, y) || s0.nobuild[idx] || added.has(k)) continue;
        if (solSq.has(k) && !(x === p.x && y === p.y)) continue;
        if (!OFFWIRE[p.t] && !s0.wire[idx]) continue;
        for (const d of E.partDirs(p.t)) {
          if (x === p.x && y === p.y && d === p.d) continue;
          const lay = base.map((q, j) => j === i ? { t: q.t, x, y, d } : Object.assign({}, q));
          if (E.layoutWins(Lq, lay)) {
            if (x === p.x && y === p.y) { turns++; continue; }
            added.add(k); found++; break;
          }
        }
      }
    }
    added.forEach(k => nb.push(k.split(',').map(Number)));
    if (!found) break;
  }
  // the solution must still win with the new no-build squares
  if (!E.layoutWins(Object.assign({}, L, { nb }), base)) return null;
  return { nb, turns };
}
module.exports = { blockAlternatives };
if (require.main === module) {
  const { CAMPAIGN_NEW } = require('./campaign.js');
  const t0 = Date.now(); let n = 0, cells = 0;
  for (const L of CAMPAIGN_NEW.slice(0, +(process.argv[2] || 5))) { const r = blockAlternatives(L); n++; cells += r ? r.nb.length : 0; console.log(L.name, r ? r.nb.length + ' blocked, turns ' + r.turns : 'FAILED'); }
  console.log(n, 'levels', cells, 'squares', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
