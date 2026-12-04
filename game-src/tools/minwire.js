// minwire.js: makes each wire circuit as short as the solution allows.
// 1) Reroute: for every circuit (wire letter) take the squares that matter (solution parts, fixed objects, squares
//    next to the Power Box or Target) and join them with the shortest wire tree (existing wire preferred, new wire
//    only on empty squares). 2) Prune: drop any square whose removal keeps the circuit connected, the solution
//    winning and every solution part still needed. If the reroute breaks the level, only the prune runs.
const E = require('./engine.js');
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const isW = c => /[a-z]/.test(c);
function connected(g, W, H, ch) {
  const cells = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === ch) cells.push([x, y]);
  if (!cells.length) return true; const seen = new Set([cells[0][0] + ',' + cells[0][1]]), st = [cells[0]];
  while (st.length) { const [x, y] = st.pop(); for (let k = 0; k < 4; k++) { const nx = x + DX[k], ny = y + DY[k], key = nx + ',' + ny; if (nx >= 0 && ny >= 0 && nx < W && ny < H && g[ny][nx] === ch && !seen.has(key)) { seen.add(key); st.push([nx, ny]); } } }
  return seen.size === cells.length;
}
const good = T => E.verifySolution(T, T.sol) && T.sol.every((_, i) => !E.verifySolution(T, T.sol.filter((__, j) => j !== i)));
function prune(L, g, used) {
  const W = L.w, H = L.h; let cut = 0, changed = true;
  while (changed) { changed = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = g[y][x]; if (!isW(ch) || used.has(x + ',' + y)) continue;
      g[y][x] = '.'; if (!connected(g, W, H, ch)) { g[y][x] = ch; continue; }
      if (good(Object.assign({}, L, { map: g.map(r => r.join('')) }))) { cut++; changed = true; } else g[y][x] = ch;
    } }
  return cut;
}
function reroute(L, used, only) {
  const W = L.w, H = L.h, g0 = L.map.map(r => r.split('')), g = g0.map(r => r.map(c => c === only ? '.' : c));
  const occ = new Set((L.fixed || []).map(f => f[1] + ',' + f[2]));
  for (const ch of [only]) {
    const term = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g0[y][x] === ch) {
      const near = [0, 1, 2, 3].some(k => { const nx = x + DX[k], ny = y + DY[k]; return nx >= 0 && ny >= 0 && nx < W && ny < H && (g0[ny][nx] === 'P' || g0[ny][nx] === 'T'); });
      if (used.has(x + ',' + y) || near) term.push([x, y]);
    }
    if (!term.length) continue;
    const inTree = new Set([term[0] + '']); g[term[0][1]][term[0][0]] = ch;
    let left = term.slice(1).filter(t => !inTree.has(t + ''));
    while (left.length) {
      // Dijkstra from the tree; existing wire of this letter costs a bit less, other empty squares can take new wire
      const dist = new Map(), prev = new Map(), q = [];
      for (const k of inTree) { dist.set(k, 0); q.push([0, k]); }
      let hit = null;
      while (q.length) {
        let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i;
        const [d, k] = q.splice(bi, 1)[0]; if (d > dist.get(k)) continue;
        const [x, y] = k.split(',').map(Number);
        if (left.some(t => t[0] === x && t[1] === y)) { hit = k; break; }
        for (let j = 0; j < 4; j++) { const nx = x + DX[j], ny = y + DY[j]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const nk = nx + ',' + ny, c0 = g0[ny][nx], cur = g[ny][nx];
          const ok = c0 === ch || (c0 === '.' && cur === '.' && !occ.has(nk));
          if (!ok || (cur !== '.' && cur !== ch)) continue;
          const nd = d + (c0 === ch ? 0.9 : 1);
          if (!dist.has(nk) || nd < dist.get(nk)) { dist.set(nk, nd); prev.set(nk, k); q.push([nd, nk]); } }
      }
      if (!hit) return null;
      for (let k = hit; k && !inTree.has(k); k = prev.get(k)) { inTree.add(k); const [x, y] = k.split(',').map(Number); g[y][x] = ch; }
      left = left.filter(t => !inTree.has(t + ''));
    }
  }
  return g;
}
function minWires(L) {
  const used = new Set(); for (const s of L.sol) used.add(s[1] + ',' + s[2]); for (const f of L.fixed || []) used.add(f[1] + ',' + f[2]);
  const before = L.map.join('').split('').filter(isW).length;
  // reroute one circuit at a time, keeping a new route only if the level still works (robots need their paths)
  let how = 'prune';
  for (const ch of [...new Set(L.map.join('').split('').filter(isW))]) {
    const g2 = reroute(L, used, ch); if (!g2) continue;
    const m2 = g2.map(r => r.join('')), n2 = m2.join('').split('').filter(c => c === ch).length, n1 = L.map.join('').split('').filter(c => c === ch).length;
    if (n2 < n1 && good(Object.assign({}, L, { map: m2 }))) { L.map = m2; how = 'reroute'; }
  }
  const g = L.map.map(r => r.split(''));
  prune(L, g, used);
  L.map = g.map(r => r.join(''));
  return { before, after: L.map.join('').split('').filter(isW).length, how };
}
module.exports = { minWires };
if (require.main === module) {
  const { trimWires } = require('./trimwire.js'); const { CAMPAIGN_NEW } = require('./campaign.js'); const { DAILY_POOL } = require('./dailies.js');
  let B = 0, A = 0, rr = 0; const lv = CAMPAIGN_NEW.concat(DAILY_POOL); const N = +process.argv[2] || lv.length;
  for (const L0 of lv.slice(0, N)) { const L = JSON.parse(JSON.stringify(L0)); trimWires(L); const r = minWires(L); B += r.before; A += r.after; if (r.how === 'reroute') rr++; if (process.env.V) console.log(L.name, r.before, r.after, r.how); }
  console.log('levels', N, 'rerouted', rr, 'wire', B, '->', A);
}
