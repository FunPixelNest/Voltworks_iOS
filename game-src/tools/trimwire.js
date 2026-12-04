// Shortens unused wire stubs so levels don't show long dead-end wires.
// A wire cell is "used" if a solution part or a fixed object sits on it, or it touches the Power Box or Target.
// Unused dead ends are cut back until each spare stub is at most `keep` squares long (a spare square keeps decoys believable).
// Removing wire only removes places to put parts, so the solution still works and no new shortcut can appear; we verify anyway.
const E = require('./engine.js');
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
function trimWires(L, keep = 1) {
  const g = L.map.map(r => r.split('')), W = L.w, H = L.h;
  const used = new Set();
  const K = (x, y) => x + ',' + y;
  for (const s of L.sol) used.add(K(s[1], s[2]));
  for (const f of L.fixed) used.add(K(f[1], f[2]));
  const isWire = (x, y) => x >= 0 && y >= 0 && x < W && y < H && /[a-z]/.test(g[y][x]);
  const near = (x, y, ch) => [0, 1, 2, 3].some(k => { const nx = x + DX[k], ny = y + DY[k]; return nx >= 0 && ny >= 0 && nx < W && ny < H && g[ny][nx] === ch; });
  const nbrs = (x, y) => [0, 1, 2, 3].map(k => [x + DX[k], y + DY[k]]).filter(([nx, ny]) => isWire(nx, ny) && g[ny][nx] === g[y][x]);
  const removable = (x, y) => isWire(x, y) && !used.has(K(x, y)) && !near(x, y, 'P') && !near(x, y, 'T');
  // length of the unused run starting at a leaf
  let changed = true, cut = 0;
  while (changed) {
    changed = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!removable(x, y)) continue;
      const nb = nbrs(x, y); if (nb.length !== 1) continue;
      // walk inward over unused degree-2 cells: if the run is longer than `keep`, drop this leaf
      let len = 1, px = x, py = y, [cx, cy] = nb[0];
      while (removable(cx, cy) && nbrs(cx, cy).length === 2) { const nx = nbrs(cx, cy).find(([a, b]) => a !== px || b !== py); px = cx; py = cy; [cx, cy] = nx; len++; }
      if (len > keep) { g[y][x] = '.'; cut++; changed = true; }
    }
  }
  const T = Object.assign({}, L, { map: g.map(r => r.join('')) });
  if (cut && E.verifySolution(T, T.sol)) L.map = T.map; else cut = 0;
  // then make every circuit as short as the solution allows (no loops or spare squares; tools/minwire.js)
  if (process.env.FULLWIRE !== '1') { const r = require('./minwire.js').minWires(L); cut += r.before - r.after; }
  return cut;
}
module.exports = { trimWires };
