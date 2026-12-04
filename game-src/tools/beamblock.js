// beamblock.js: for a level whose laser bypass can't be stopped with no-build squares (beamcheck.js says STUCK,
// because the bypass only uses solution squares), puts a fixed Block on a free square in the bypass beam's path.
// The square is off the wire, not a solution square, and the intended solution must still win with the block there.
// Returns the edited level (fixed list grows by one block per round) or null if no square works.
const E = require('./engine.js'); const B = require('./beamcheck.js');
const K = (x, y) => x + ',' + y;
function beamCells(L, layout) {   // empty squares each laser beam of a layout passes over (static board)
  const s = new E.Sim(L, layout.map(p => ({ t: p[0], x: p[1], y: p[2], d: p[3] }))), out = [];
  for (const o of s.objs) {
    if (o.t !== 'laser') continue; let x = o.x, y = o.y, d = o.d;
    for (let k = 0; k < 80; k++) { x += E.DX[d]; y += E.DY[d]; if (!s.inb(x, y)) break; const h = s.at(x, y);
      if (h && h.t === 'mirror') { d = h.d === 0 ? 3 - d : d ^ 1; continue; } if (h) break; out.push([x, y]); }
  }
  return out;
}
function fixStuck(L0, layout, opts = {}) {
  let L = JSON.parse(JSON.stringify(L0)); const added = [];
  for (let round = 0; round < 4; round++) {
    const solSq = new Set(L.sol.map(s => K(s[1], s[2]))), s0 = new E.Sim(L, []);
    const cells = beamCells(L, layout).filter(([x, y]) => !solSq.has(K(x, y)) && !s0.wire[y * L.w + x] && !s0.at(x, y));
    let done = false;
    for (const [x, y] of cells) {
      const T = JSON.parse(JSON.stringify(L)); T.fixed.push(['block', x, y, 0]);
      if (!E.verifySolution(T, T.sol) || E.layoutWins(T, [])) continue;
      if (T.sol.some((_, i) => E.verifySolution(T, T.sol.filter((__, j) => j !== i)))) continue;   // every part still needed
      const r = B.blockBypasses(T, opts);
      L = T; added.push([x, y]);
      if (r.status === 'ok' || r.status === 'clean') return { L, nb: r.nb, added, blocked: r.blocked };
      if (r.status !== 'stuck' || !r.layout) return null;
      layout = r.layout; done = true; break;
    }
    if (!done) return null;
  }
  return null;
}
module.exports = { fixStuck, beamCells };
