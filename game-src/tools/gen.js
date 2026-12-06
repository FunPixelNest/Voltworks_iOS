// node gen.js  -> builds levels 26..100 as chained energy puzzles, verifies each with the real engine,
// and writes gen_levels.json  ({levels:[...], hints:[...]})
const E = require('./engine.js');
const { DX, DY, layoutWins, verifySolution, defaultDir, TYPES } = E;
const OFFWIRE = { mirror: 1, chime: 1, spring: 1, food: 1, soundbot: 1, kettle: 1, cannon: 1, block: 1 };

let SEED = 12345;
const rnd = () => { SEED = (SEED * 16807) % 2147483647; return SEED / 2147483647; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const LET = ['a', 'b', 'c', 'd'];

function build(spec) {
  const W = spec.w, H = spec.h;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const owner = Array.from({ length: H }, () => Array(W).fill(-1));   // circuit index of a wire cell
  const obj = new Map();                                               // "x,y" -> {t,d,role,fixed}
  const reserved = new Set();                                           // cells that must stay empty (flow paths)
  const noObj = new Set();                                              // cells where no later part may go (ball column)
  const circuits = [];
  const K = (x, y) => x + ',' + y;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const free = (x, y) => inb(x, y) && g[y][x] === '.' && !obj.has(K(x, y)) && !reserved.has(K(x, y));
  const sameLetterNear = (x, y, L, ci) => { for (let k = 0; k < 4; k++) { const nx = x + DX[k], ny = y + DY[k]; if (inb(nx, ny) && g[ny][nx] === L && owner[ny][nx] !== ci) return true; } return false; };
  const touchesPT = (x, y) => { for (let k = 0; k < 4; k++) { const nx = x + DX[k], ny = y + DY[k]; if (inb(nx, ny) && (g[ny][nx] === 'P' || g[ny][nx] === 'T')) return true; } return false; };
  const wireOK = (x, y, L, ci) => free(x, y) && !sameLetterNear(x, y, L, ci) && !touchesPT(x, y);
  function letterFor(x, y, avoid) {
    const opts = LET.filter(L => !avoid.includes(L) && !sameLetterNear(x, y, L, -2));
    return opts.length ? pick(opts) : null;
  }
  function lay(ci, x, y) { g[y][x] = circuits[ci].L; owner[y][x] = ci; circuits[ci].cells.push([x, y]); }
  function grow(ci, x, y, n) {
    let d = ri(0, 3), cx = x, cy = y;
    for (let s = 0; s < n; s++) {
      const dirs = rnd() < 0.7 ? [d, (d + 1) % 4, (d + 3) % 4] : shuffle([(d + 1) % 4, (d + 3) % 4, d]);
      let moved = false;
      for (const nd of dirs) { const nx = cx + DX[nd], ny = cy + DY[nd]; if (wireOK(nx, ny, circuits[ci].L, ci)) { lay(ci, nx, ny); cx = nx; cy = ny; d = nd; moved = true; break; } }
      if (!moved) break;
    }
  }
  // route a wire from (x,y) back to circuit ci (BFS) so a remover part there gets power
  function connect(ci, x, y, maxLen) {
    const L = circuits[ci].L; const prev = new Map(); const q = [[x, y]]; prev.set(K(x, y), null);
    while (q.length) {
      const [cx, cy] = q.shift();
      for (let k = 0; k < 4; k++) {
        const nx = cx + DX[k], ny = cy + DY[k]; if (!inb(nx, ny)) continue;
        if (owner[ny][nx] === ci) {   // reached the circuit
          const path = []; let c = K(cx, cy); while (c) { path.push(c.split(',').map(Number)); c = prev.get(c); }
          if (path.length > maxLen) return false;
          for (const [px, py] of path) lay(ci, px, py);
          return true;
        }
        const kk = K(nx, ny); if (prev.has(kk) || !wireOK(nx, ny, L, ci)) continue;
        prev.set(kk, K(cx, cy)); q.push([nx, ny]);
      }
    }
    return false;
  }
  function place(t, x, y, d, role, fixed) { obj.set(K(x, y), { t, x, y, d: d == null ? defaultDir(t) : d, role, fixed: !!fixed }); }
  // shield a receiver: on every side except the one its energy should arrive from, put a block on the first open
  // square (skipping its own wire), so no earlier machine can reach it from another direction
  function shield(rx, ry, inSide, ci) {
    for (let q = 0; q < 4; q++) {
      if (q === inSide) continue;
      for (let s = 1; s <= 3; s++) {
        const x = rx + DX[q] * s, y = ry + DY[q] * s; if (!inb(x, y)) break;
        if (g[y][x] === '#' || obj.has(K(x, y))) break;
        if (owner[y][x] >= 0 && owner[y][x] !== ci) break;
        if (owner[y][x] === ci) continue;
        if (g[y][x] === '.' && !reserved.has(K(x, y)) && !noObj.has(K(x, y)) && !touchesPT(x, y)) { g[y][x] = '#'; break; }
        break;
      }
    }
  }
  // looking back past the emitter: if an earlier wire lines up with the flow, it could skip a stage. Block it, or give up.
  function guardBehind(ex, ey, d, A) {
    const bd = (d + 2) % 4; let firstFree = null;
    for (let s = 1; ; s++) {
      const x = ex + DX[bd] * s, y = ey + DY[bd] * s; if (!inb(x, y)) return true;
      if (g[y][x] === '#' || obj.has(K(x, y))) return true;
      if (owner[y][x] >= 0 && owner[y][x] < A) { if (firstFree) { g[firstFree[1]][firstFree[0]] = '#'; return true; } return false; }
      if (!firstFree && g[y][x] === '.' && !reserved.has(K(x, y)) && !touchesPT(x, y)) firstFree = [x, y];
    }
  }

  // ---- power and the first circuit
  const side = ri(0, 1);
  const px = side ? W - 1 : 0, py = ri(1, H - 2);
  g[py][px] = 'P';
  circuits.push({ L: pick(LET), cells: [] });
  const sx = px + (side ? -1 : 1);
  lay(0, sx, py); grow(0, sx, py, ri(3, 6));
  const links = [];
  // spec.must: link types to try first at one or two random stages (so the level is built around a moving-part trick)
  const usedType = {};
  const mustAt = new Set(); if (spec.must) { mustAt.add(ri(0, spec.stages - 1)); if (spec.must2) mustAt.add(ri(0, spec.stages - 1)); }
  // ---- chain of links
  for (let st = 0; st < spec.stages; st++) {
    const A = st, Ac = circuits[A].cells.filter(([x, y]) => !obj.has(K(x, y)) && !noObj.has(K(x, y)));
    if (!Ac.length) return null;
    let made = false;
    for (let tries = 0; tries < 80 && !made; tries++) {
      const type = mustAt.has(st) && tries < 50 ? pick(spec.must) : pick(spec.links);
      // spec.variety: no jump type more than twice in a level (three times on 8+ jumps), and wireless at most once (twice on 7+ jumps),
      // so a level is not just a row of wireless senders
      if (spec.variety && (usedType[type] || 0) >= (type === 'wifi' ? (spec.stages >= 7 ? 2 : 1) : (spec.stages >= 8 ? 3 : 2))) continue;
      const [ex, ey] = pick(Ac);
      const res = tryLink(type, A, ex, ey);
      if (res) { links.push(res); made = true; usedType[type] = (usedType[type] || 0) + 1; }
    }
    if (!made) return null;
  }
  function newCircuit(rx, ry, avoidL) {
    const L = letterFor(rx, ry, avoidL); if (!L) return -1;
    if (!free(rx, ry) || touchesPT(rx, ry)) return -1;
    circuits.push({ L, cells: [] }); const ci = circuits.length - 1;
    if (sameLetterNear(rx, ry, L, ci)) { circuits.pop(); return -1; }
    lay(ci, rx, ry); grow(ci, rx, ry, ri(2, 5));
    return ci;
  }
  function pathFree(cells) { return cells.every(([x, y]) => free(x, y) && owner[y][x] === -1); }
  function tryLink(type, A, ex, ey) {
    const LA = circuits[A].L;
    const snapshot = () => JSON.stringify([g, owner, [...obj], [...reserved], circuits.length, circuits.map(c => c.cells.length)]);
    void snapshot;
    if (type === 'air' || type === 'light' || type === 'beam') {
      const d = ri(0, 3), k = ri(2, 5), cells = [];
      for (let s = 1; s < k; s++) cells.push([ex + DX[d] * s, ey + DY[d] * s]);
      const rx = ex + DX[d] * k, ry = ey + DY[d] * k;
      if (!inb(rx, ry) || !pathFree(cells) || !free(rx, ry)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const ci = newCircuit(rx, ry, [LA]); if (ci < 0) { cells.forEach(([x, y]) => reserved.delete(K(x, y))); return null; }
      const em = type === 'air' ? (rnd() < 0.25 ? 'chargefan' : 'fan') : type === 'beam' ? 'chargelight' : 'bulb';
      if (!guardBehind(ex, ey, d, A)) return null;
      place(em, ex, ey, em === 'bulb' ? null : d, 'emit');
      place(type === 'air' ? 'generator' : 'solar', rx, ry, null, 'recv');
      shield(rx, ry, (d + 2) % 4, ci);
      maybeObstacle(cells, A, d);
      return { type: em, ci };
    }
    if (type === 'laser') {
      const nm = spec.mirrors ? ri(1, Math.min(2, spec.mirrors)) : 0;
      let d = nm === 1 ? pick([1, 3]) : pick([0, 2]);
      if (nm === 2) d = pick([0, 2]);
      let x = ex, y = ey; const cells = [], mirrors = [];
      const legs = nm === 0 ? [d] : nm === 1 ? [d, pick([0, 2])] : [d, pick([1, 3]), d];
      for (let li = 0; li < legs.length; li++) {
        const dd = legs[li], n = li === legs.length - 1 ? ri(2, 4) : ri(1, 4);
        for (let s = 0; s < n; s++) { x += DX[dd]; y += DY[dd]; if (s < n - 1 || li === legs.length - 1) cells.push([x, y]); }
        if (li < legs.length - 1) { mirrors.push([x, y, dd, legs[li + 1]]); }
      }
      const [rx, ry] = cells.pop();
      if (!inb(rx, ry) || !pathFree(cells) || !free(rx, ry)) return null;
      for (const [mx, my] of mirrors) if (!free(mx, my) || owner[my][mx] !== -1) return null;
      cells.forEach(([cx, cy]) => reserved.add(K(cx, cy))); mirrors.forEach(([mx, my]) => reserved.add(K(mx, my)));
      const ci = newCircuit(rx, ry, [LA]);
      if (ci < 0) { cells.forEach(([cx, cy]) => reserved.delete(K(cx, cy))); mirrors.forEach(([mx, my]) => reserved.delete(K(mx, my))); return null; }
      mirrors.forEach(([mx, my]) => reserved.delete(K(mx, my)));
      place('laser', ex, ey, d, 'emit');
      for (const [mx, my, din, dout] of mirrors) { const md = (3 - din) === dout ? 0 : 1; place('mirror', mx, my, md, 'mirror'); }
      place('feeder', rx, ry, null, 'recv');
      const lastLeg = legs[legs.length - 1];
      shield(rx, ry, (lastLeg + 2) % 4, ci);
      if (!guardBehind(ex, ey, d, A)) { /* keep: the check below rejects a real shortcut */ }
      maybeObstacle(cells, A, null);
      return { type: 'laser', ci, mirrors: mirrors.length };
    }
    if (type === 'water') {
      const d = pick([0, 2]), sx = ex + DX[d], k = ri(2, 5), ry = ey + k;
      const cells = [[sx, ey]]; for (let s = 1; s < k; s++) cells.push([sx, ey + s]);
      if (!inb(sx, ry) || !pathFree(cells) || !free(sx, ry)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const ci = newCircuit(sx, ry, [LA]); if (ci < 0) { cells.forEach(([x, y]) => reserved.delete(K(x, y))); return null; }
      place('kettle', ex, ey, d, 'emit'); place('generator', sx, ry, null, 'recv'); shield(sx, ry, 3, ci);
      return { type: 'kettle', ci };
    }
    if (type === 'steam') {
      const kx = ex, ky = ey - 1, k = ri(2, 4), ry = ky - k;
      const cells = []; for (let s = 1; s < k; s++) cells.push([kx, ky - s]);
      if (!inb(kx, ry) || !free(kx, ky) || owner[ky][kx] !== -1 || !pathFree(cells) || !free(kx, ry)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y))); reserved.add(K(kx, ky));
      const ci = newCircuit(kx, ry, [LA]); if (ci < 0) { cells.forEach(([x, y]) => reserved.delete(K(x, y))); reserved.delete(K(kx, ky)); return null; }
      reserved.delete(K(kx, ky));
      place('heater', ex, ey, null, 'emit'); place('kettle', kx, ky, ri(0, 1) ? 0 : 2, 'kettle'); place('steamdet', kx, ry, null, 'recv'); shield(kx, ry, 1, ci);
      return { type: 'steam', ci };
    }
    if (type === 'carryrecv') {
      // a fixed laser fires sideways along a row; the laser feeder it hits sits on no wire, so the light is wasted.
      // A Carrier Bot under the feeder drives it toward the laser, onto the next circuit's wire square, and stops against a block.
      const sd = pick([0, 2]), k = ri(2, 3), m = ri(2, 4), by = ey, bx = ex - DX[sd] * k, cx = bx - DX[sd] * m, stopX = bx + DX[sd];
      if (!inb(cx, by) || !inb(cx, by + 1) || !inb(stopX, by + 1)) return null;
      const beam = []; for (let t = 1; t < k; t++) beam.push([ex - DX[sd] * t, by]);
      const slideTop = [], slideBot = [];
      for (let t = 0; t <= m; t++) { slideTop.push([cx + DX[sd] * t, by]); slideBot.push([cx + DX[sd] * t, by + 1]); }
      const cells = [...beam, ...slideTop, ...slideBot, [stopX, by + 1]];
      const uniq = [...new Map(cells.map(c => [K(c[0], c[1]), c])).values()];
      if (!pathFree(uniq) || !wireOK(cx, by + 1, LA, A)) return null;
      uniq.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => uniq.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(cx, by + 1));
      if (!connect(A, cx, by + 1, 6)) { unres(); return null; }
      reserved.delete(K(bx, by));
      const ci = newCircuit(bx, by, [LA]); if (ci < 0) { unres(); return null; }
      const kind = pick(['feeder', 'generator', 'solar']);
      if (kind === 'feeder') place('laser', ex, ey, (sd + 2) % 4, 'emit', true);
      else place(kind === 'generator' ? (rnd() < 0.3 ? 'chargefan' : 'fan') : 'chargelight', ex, ey, (sd + 2) % 4, 'emit');
      place(kind, cx, by, null, 'recv', true);
      place('carrierbot', cx, by + 1, sd, 'tool');
      place('block', stopX, by + 1, null, 'junk', true);
      [...beam, ...slideTop, ...slideBot].forEach(([x, y]) => { if (!(x === cx && (y === by || y === by + 1)) && !(x === bx && y === by)) noObj.add(K(x, y)); });
      noObj.add(K(bx, by));
      return { type: 'carryrecv', ci };
    }
    if (type === 'rotmirror') {
      // a fixed laser fires up or down into a fixed mirror that is turned the wrong way. A Rotating Tool on the far side of the mirror flips it.
      const din = pick([1, 3]), j = ri(2, 4), mx = ex, my = ey + DY[din] * j, rotY = my + DY[din], dout = pick([0, 2]);
      const good = din === 3 ? (dout === 0 ? 0 : 1) : (dout === 2 ? 0 : 1), k = ri(2, 4), fxp = mx + DX[dout] * k;
      if (!inb(mx, rotY) || !inb(mx, rotY + DY[din]) || !inb(fxp, my) || !inb(mx - DX[dout], my)) return null;
      const beam = []; for (let t = 1; t < j; t++) beam.push([mx, ey + DY[din] * t]);
      const out = []; for (let t = 1; t < k; t++) out.push([mx + DX[dout] * t, my]);
      const cells = [...beam, ...out, [mx, my], [mx, rotY], [mx, rotY + DY[din]], [mx - DX[dout], my]];
      if (!pathFree(cells) || !free(fxp, my) || !wireOK(mx, rotY, LA, A)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => cells.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(mx, rotY));
      if (!connect(A, mx, rotY, 6)) { unres(); return null; }
      const ci = newCircuit(fxp, my, [LA]); if (ci < 0) { unres(); return null; }
      place('laser', ex, ey, din, 'emit', true);
      place('mirror', mx, my, good ^ 1, 'mirror', true);
      place('rotator', mx, rotY, null, 'tool');
      place('feeder', fxp, my, null, 'recv'); shield(fxp, my, (dout + 2) % 4, ci);
      [...beam, ...out, [mx, rotY + DY[din]], [mx - DX[dout], my]].forEach(([x, y]) => noObj.add(K(x, y)));
      return { type: 'rotmirror', ci };
    }
    if (type === 'rothamster') {
      // a hamster wheel on the next circuit faces away from its food. A Rotating Tool above or below it turns it round.
      const s = pick([-1, 1]), rx = ex + ri(-2, 2), ry = ey + ri(-2, 2), hx = rx, hy = ry - s, good = pick([0, 2]);
      const fx = hx + DX[good], far = [hx, hy - s];
      if (!inb(hx, hy) || !inb(fx, hy) || !inb(far[0], far[1]) || (rx === ex && ry === ey)) return null;
      const cells = [[rx, ry], [hx, hy], [fx, hy], far, [hx - DX[good], hy]];
      if (!inb(hx - DX[good], hy) || !pathFree(cells) || !wireOK(rx, ry, LA, A)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => cells.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(rx, ry));
      if (!connect(A, rx, ry, 6)) { unres(); return null; }
      reserved.delete(K(hx, hy));
      const ci = newCircuit(hx, hy, [LA]); if (ci < 0) { unres(); return null; }
      place('hamster', hx, hy, (good + 2) % 4, 'recv', true);
      place('food', fx, hy, null, 'junk', true);
      place('rotator', rx, ry, null, 'tool');
      noObj.add(K(far[0], far[1])); noObj.add(K(hx - DX[good], hy));
      return { type: 'rothamster', ci };
    }
    if (type === 'rotcarry') {
      // a fan rides a Carrier Bot facing backwards. It is dropped onto a wire square under a Rotating Tool,
      // which turns it round as it arrives, and its wind then spins a generator on the next circuit.
      const cd = pick([0, 2]), m = ri(2, 3), k = ri(2, 3), bx = ex + ri(-1, 1), by = ey + ri(-1, 1), cx = bx - DX[cd] * m, gx = bx + DX[cd] * k, stopX = bx + DX[cd];
      if (!inb(cx, by + 1) || !inb(gx, by) || !inb(bx, by - 2) || !inb(stopX, by + 1)) return null;
      const top = [], bot = []; for (let t = 0; t <= m; t++) { top.push([cx + DX[cd] * t, by]); bot.push([cx + DX[cd] * t, by + 1]); }
      const air = []; for (let t = 1; t < k; t++) air.push([bx + DX[cd] * t, by]);
      const cells = [...top, ...bot, ...air, [stopX, by + 1], [bx, by - 1], [bx, by - 2], [gx, by]];
      const uniq = [...new Map(cells.map(c => [K(c[0], c[1]), c])).values()];
      if (uniq.some(([x, y]) => x === ex && y === ey) || !pathFree(uniq)) return null;
      if (!wireOK(bx, by - 1, LA, A) || !wireOK(cx, by + 1, LA, A) || !wireOK(bx, by, LA, A)) return null;
      uniq.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => uniq.forEach(([x, y]) => reserved.delete(K(x, y)));
      for (const [x, y] of [[bx, by - 1], [bx, by], [cx, by + 1]]) { reserved.delete(K(x, y)); if (!connect(A, x, y, 6)) { unres(); return null; } }
      reserved.delete(K(gx, by));
      const ci = newCircuit(gx, by, [LA]); if (ci < 0) { unres(); return null; }
      place(rnd() < 0.3 ? 'chargefan' : 'fan', cx, by, (cd + 2) % 4, 'emit', true);
      place('carrierbot', cx, by + 1, cd, 'tool');
      place('block', stopX, by + 1, null, 'junk', true);
      place('rotator', bx, by - 1, null, 'tool');
      place('generator', gx, by, null, 'recv'); shield(gx, by, (cd + 2) % 4, ci);
      [...top.slice(1), ...bot.slice(1), ...air, [bx, by - 2]].forEach(([x, y]) => noObj.add(K(x, y)));
      return { type: 'rotcarry', ci };
    }
    if (type === 'tele') {
      // something sits in the wrong place: food far from the hamster wheel, or a wireless receiver next to the sender.
      // A Teleporter Sender under it and a Teleporter Receiver under the right square move it there.
      const what = pick(['food', 'wifi']);
      const sx = ex + ri(-2, 2), sy = ey + ri(-2, 2);
      if ((sx === ex && sy === ey) || !inb(sx, sy - 1) || !free(sx, sy - 1) || owner[sy - 1][sx] !== -1) return null;
      if (what === 'wifi' && Math.max(Math.abs(sx - ex), Math.abs(sy - 1 - ey)) > 3) return null;
      for (let tries = 0; tries < 30; tries++) {
        const tx = ri(1, W - 2), ty = ri(1, H - 3), d = pick([0, 2]), hx = tx - DX[d];
        if (Math.abs(tx - sx) + Math.abs(ty - (sy - 1)) < 4) continue;
        if (what === 'wifi' && Math.max(Math.abs(tx - ex), Math.abs(ty - ey)) <= 3) continue;
        const need = what === 'food' ? [[tx, ty], [tx, ty + 1], [hx, ty], [sx, sy], [sx, sy - 1]] : [[tx, ty], [tx, ty + 1], [sx, sy], [sx, sy - 1]];
        if (!need.every(([x, y]) => inb(x, y) && free(x, y) && owner[y][x] === -1)) continue;
        if (new Set(need.map(([x, y]) => K(x, y))).size !== need.length) continue;
        if (!wireOK(sx, sy, LA, A) || !wireOK(tx, ty + 1, LA, A)) continue;
        need.forEach(([x, y]) => reserved.add(K(x, y)));
        const unres = () => need.forEach(([x, y]) => reserved.delete(K(x, y)));
        reserved.delete(K(sx, sy)); if (!connect(A, sx, sy, 6)) { unres(); continue; }
        reserved.delete(K(tx, ty + 1)); if (!connect(A, tx, ty + 1, 7)) { unres(); continue; }
        const at = what === 'food' ? [hx, ty] : [tx, ty];
        reserved.delete(K(at[0], at[1]));
        const ci = newCircuit(at[0], at[1], [LA]); if (ci < 0) { unres(); continue; }
        need.forEach(([x, y]) => reserved.delete(K(x, y)));
        if (what === 'food') { place('hamster', hx, ty, d, 'recv', true); place('food', sx, sy - 1, null, 'junk', true); noObj.add(K(tx, ty)); }
        else { place('wsender', ex, ey, null, 'emit'); place('wreceiver', sx, sy - 1, null, 'recv', true); noObj.add(K(tx, ty)); }
        place('tpsend', sx, sy, null, 'tool'); place('tprecv', tx, ty + 1, null, 'tool');
        return { type: 'tele', ci };
      }
      return null;
    }
    if (type === 'carrycharge') {
      // A Charger Fan, Charger Flashlight or Battery Pack sits on a Carrier Bot, both on this circuit's wire, so it charges up.
      // The bot then drives it off the wire. A fan or flashlight (facing up) keeps working on its charge, and only at the end of the
      // ride is nothing above it: there it reaches a generator or solar panel. A battery is dropped on the next circuit's wire and powers it.
      const kind = pick(['chargefan', 'chargelight', 'battery']);
      const cd = pick([0, 2]), sx = ex + ri(-2, 2), sy = ey + ri(-2, 2), m = ri(2, 4), dx = sx + DX[cd] * m, stopX = dx + DX[cd], k = ri(2, 3);
      if (!inb(sx, sy) || !inb(stopX, sy) || sy - 2 < 0 || (sx === ex && sy === ey)) return null;
      if (kind !== 'battery' && sy - 1 - k < 0) return null;
      const top = [], bot = [], roof = [], col = [];
      for (let t = 0; t <= m; t++) { top.push([sx + DX[cd] * t, sy - 1]); bot.push([sx + DX[cd] * t, sy]); }
      if (kind !== 'battery') { for (let t = 0; t < m; t++) roof.push([sx + DX[cd] * t, sy - 2]); for (let j = 2; j < k + 1; j++) col.push([dx, sy - j]); }
      const rx = dx, ry = sy - 1 - k;
      const cells = [...top, ...bot, [stopX, sy], ...roof, ...col];
      if (cells.some(([x, y]) => x === ex && y === ey) || !pathFree(cells)) return null;
      if (kind !== 'battery' && (!free(rx, ry) || owner[ry][rx] !== -1)) return null;
      if (!wireOK(sx, sy, LA, A) || !wireOK(sx, sy - 1, LA, A)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => cells.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(sx, sy)); reserved.delete(K(sx, sy - 1));
      if (!connect(A, sx, sy, 6)) { unres(); return null; }
      if (!wireOK(sx, sy - 1, LA, A)) { unres(); return null; }
      lay(A, sx, sy - 1);
      let ci;
      if (kind === 'battery') { reserved.delete(K(dx, sy - 1)); ci = newCircuit(dx, sy - 1, [LA]); }
      else ci = newCircuit(rx, ry, [LA]);
      if (ci < 0) { unres(); return null; }
      roof.forEach(([x, y]) => { reserved.delete(K(x, y)); g[y][x] = '#'; });
      place(kind, sx, sy - 1, kind === 'battery' ? null : 3, 'tool');
      place('carrierbot', sx, sy, cd, 'tool');
      place('block', stopX, sy, null, 'junk', true);
      if (kind !== 'battery') { place(kind === 'chargefan' ? 'generator' : 'solar', rx, ry, null, 'recv'); shield(rx, ry, 1, ci); }
      [...top, ...bot].forEach(([x, y]) => { if (x !== sx) noObj.add(K(x, y)); });
      return { type: 'carrycharge', kind, ci };
    }
    if (type === 'botcharge') {
      // Like carrycharge, but a Push Bot, Puller Bot or Heli Bot moves the charged part. The bot and the part both start on this
      // circuit's wire; the bot waits until the part is fully charged, then moves it off the wire. A fan or flashlight keeps
      // working and only at the end of the move does nothing block it; a battery is dropped on the next circuit's wire.
      const kind = pick(['chargefan', 'chargelight', 'battery']), mover = pick(['pushbot', 'pullbot', 'helibot']);
      const ix = ex + ri(-2, 2), iy = ey + ri(-2, 2), m = ri(2, 3), k = ri(2, 3);
      if (!inb(ix, iy) || (ix === ex && iy === ey)) return null;
      let path = [], bot = [], stop, b0, bd, emit;
      if (mover === 'pushbot') {
        bd = pick([0, 2]); b0 = [ix - DX[bd], iy];
        for (let t = 0; t <= m; t++) path.push([ix + DX[bd] * t, iy]);
        for (let t = 0; t < m; t++) bot.push([ix + DX[bd] * t, iy]);
        stop = [ix + DX[bd] * (m + 1), iy]; emit = pick([1, 3]);
      } else if (mover === 'pullbot') {
        bd = pick([0, 2]); b0 = [ix - DX[bd], iy];   // faces the part, pulls it back the other way
        path.push([ix, iy]); for (let t = 0; t < m; t++) path.push([b0[0] - DX[bd] * t, iy]);
        for (let t = 1; t <= m; t++) bot.push([b0[0] - DX[bd] * t, iy]);
        stop = [b0[0] - DX[bd] * (m + 1), iy]; emit = pick([1, 3]);
      } else {
        bd = 1; b0 = [ix, iy - 1];                     // flies down onto the part below and lifts it up
        for (let t = 0; t <= m; t++) path.push([ix, iy - t]);
        for (let t = 1; t <= m; t++) bot.push([ix, iy - 1 - t]);
        stop = [ix, iy - m - 2]; emit = pick([0, 2]);
      }
      const dest = path[path.length - 1], walls = [], col = [];
      if (kind !== 'battery') { path.slice(0, -1).forEach(([x, y]) => walls.push([x + DX[emit], y + DY[emit]])); for (let j = 1; j < k; j++) col.push([dest[0] + DX[emit] * j, dest[1] + DY[emit] * j]); }
      const rx = dest[0] + DX[emit] * k, ry = dest[1] + DY[emit] * k;
      const all = [...path.slice(1), ...bot, stop, ...walls, ...col].filter(([x, y]) => !(x === b0[0] && y === b0[1]) && !(x === ix && y === iy));
      const uniq = [...new Map(all.map(c => [K(c[0], c[1]), c])).values()];
      if (!inb(b0[0], b0[1]) || !inb(stop[0], stop[1]) || uniq.some(([x, y]) => x === ex && y === ey) || !pathFree(uniq)) return null;
      if (kind !== 'battery' && (!inb(rx, ry) || !free(rx, ry) || owner[ry][rx] !== -1)) return null;
      if (!wireOK(ix, iy, LA, A) || !wireOK(b0[0], b0[1], LA, A)) return null;
      uniq.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => uniq.forEach(([x, y]) => reserved.delete(K(x, y)));
      if (!connect(A, b0[0], b0[1], 6)) { unres(); return null; }
      if (owner[iy][ix] !== A) { if (!wireOK(ix, iy, LA, A)) { unres(); return null; } lay(A, ix, iy); }
      let ci;
      if (kind === 'battery') { reserved.delete(K(dest[0], dest[1])); ci = newCircuit(dest[0], dest[1], [LA]); }
      else ci = newCircuit(rx, ry, [LA]);
      if (ci < 0) { unres(); return null; }
      walls.forEach(([x, y]) => { reserved.delete(K(x, y)); g[y][x] = '#'; });
      reserved.delete(K(stop[0], stop[1])); g[stop[1]][stop[0]] = '#';
      place(kind, ix, iy, kind === 'battery' ? null : emit, 'tool');
      place(mover, b0[0], b0[1], bd, 'tool');
      if (kind !== 'battery') { place(kind === 'chargefan' ? 'generator' : 'solar', rx, ry, null, 'recv'); shield(rx, ry, (emit + 2) % 4, ci); }
      [...path.slice(1), ...bot].forEach(([x, y]) => { if (!(x === ix && y === iy) && !(x === b0[0] && y === b0[1])) noObj.add(K(x, y)); });
      return { type: 'botcharge', kind, mover, ci };
    }
    if (type === 'carryfood') {
      const cd = pick([0, 2]), sx = ex + ri(-2, 2), sy = ey + ri(-2, 2), m = ri(2, 4), fx = sx + DX[cd] * m, hx = fx + DX[cd];
      if (!inb(sx, sy - 1) || !inb(hx, sy) || sy - 1 < 0 || (sx === ex && sy === ey)) return null;
      const top = [], bot = [];
      for (let t = 0; t <= m; t++) { top.push([sx + DX[cd] * t, sy - 1]); bot.push([sx + DX[cd] * t, sy]); }
      const cells = [...top, ...bot, [hx, sy]];
      if (cells.some(([x, y]) => x === ex && y === ey) || !pathFree(cells) || !free(hx, sy - 1) || owner[sy - 1][hx] !== -1) return null;
      if (!wireOK(sx, sy, LA, A)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => cells.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(sx, sy));
      if (!connect(A, sx, sy, 6)) { unres(); return null; }
      const ci = newCircuit(hx, sy - 1, [LA]); if (ci < 0) { unres(); return null; }
      place('hamster', hx, sy - 1, (cd + 2) % 4, 'recv', true);
      place('food', sx, sy - 1, null, 'junk', true);
      place('carrierbot', sx, sy, cd, 'tool');
      place('block', hx, sy, null, 'junk', true);
      [...top, ...bot].forEach(([x, y]) => { if (!(x === sx)) noObj.add(K(x, y)); });
      return { type: 'carryfood', ci };
    }
    if (type === 'carrywifi') {
      // a wireless receiver sits off the wires, inside a sender's range. Once it has picked up the signal it keeps it wherever it goes,
      // so a Carrier Bot drives it far away, onto another circuit's wire, where it powers that circuit.
      const sd = pick([0, 2]), rx = ex + ri(-1, 1), ry = ey - ri(1, 2), m = ri(4, 6), dx = rx + DX[sd] * m, stopX = dx + DX[sd];
      if (!inb(rx, ry) || !inb(dx, ry) || !inb(stopX, ry + 1) || ry + 1 >= H) return null;
      if (rx === ex && ry + 1 === ey) return null;
      const slideTop = [], slideBot = [];
      for (let t = 0; t <= m; t++) { slideTop.push([rx + DX[sd] * t, ry]); slideBot.push([rx + DX[sd] * t, ry + 1]); }
      const cells = [...slideTop, ...slideBot, [stopX, ry + 1]];
      if (cells.some(([x, y]) => x === ex && y === ey)) return null;
      if (!pathFree(cells) || !wireOK(rx, ry + 1, LA, A)) return null;
      cells.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => cells.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(rx, ry + 1));
      if (!connect(A, rx, ry + 1, 6)) { unres(); return null; }
      reserved.delete(K(dx, ry));
      const ci = newCircuit(dx, ry, [LA]); if (ci < 0) { unres(); return null; }
      place('wsender', ex, ey, null, 'emit');
      place('wreceiver', rx, ry, null, 'recv', true);
      place('carrierbot', rx, ry + 1, sd, 'tool');
      place('block', stopX, ry + 1, null, 'junk', true);
      [...slideTop, ...slideBot].forEach(([x, y]) => { if (!(x === rx && (y === ry || y === ry + 1)) && !(x === dx && y === ry)) noObj.add(K(x, y)); });
      noObj.add(K(dx, ry));
      return { type: 'carrywifi', ci };
    }
    if (type === 'carry') {
      // a laser fires down past a mirror's landing square; the mirror starts off to the side, sitting on nothing.
      // A Carrier Bot placed under it drives sideways, carries the mirror into the beam and stops against a block; the mirror turns the beam onto a feeder.
      const j = ri(2, 4), bx = ex, by = ey + j, sd = pick([0, 2]), m = ri(2, 3), cx = bx - DX[sd] * m, k = ri(2, 4);
      const fxp = bx + DX[sd] * k, stopX = bx + DX[sd];
      if (!inb(bx, by + 1) || !inb(cx, by) || !inb(fxp, by) || !inb(stopX, by + 1)) return null;
      const beam = []; for (let y = ey + 1; y <= by; y++) beam.push([bx, y]);
      const out = []; for (let t = 1; t < k; t++) out.push([bx + DX[sd] * t, by]);
      const slideTop = [], slideBot = [];
      for (let t = 0; t <= m; t++) { slideTop.push([cx + DX[sd] * t, by]); slideBot.push([cx + DX[sd] * t, by + 1]); }
      const cells = [...beam, ...out, ...slideTop, ...slideBot, [stopX, by + 1]];
      const uniq = [...new Map(cells.map(c => [K(c[0], c[1]), c])).values()];
      if (!pathFree(uniq) || !free(fxp, by) || !wireOK(cx, by + 1, LA, A)) return null;
      uniq.forEach(([x, y]) => reserved.add(K(x, y)));
      const unres = () => uniq.forEach(([x, y]) => reserved.delete(K(x, y)));
      reserved.delete(K(cx, by + 1));
      if (!connect(A, cx, by + 1, 6)) { unres(); return null; }
      const ci = newCircuit(fxp, by, [LA]); if (ci < 0) { unres(); return null; }
      place('laser', ex, ey, 1, 'emit', true);   // the laser is fixed, pointing down: only the carried mirror can turn its beam
      place('mirror', cx, by, sd === 2 ? 0 : 1, 'mirror', true);
      place('carrierbot', cx, by + 1, sd, 'tool');
      place('block', stopX, by + 1, null, 'junk', true);
      place('feeder', fxp, by, null, 'recv'); shield(fxp, by, (sd + 2) % 4, ci);
      [...beam, ...out, ...slideTop, ...slideBot].forEach(([x, y]) => { if (!(x === cx && (y === by || y === by + 1))) noObj.add(K(x, y)); });
      return { type: 'carry', ci };
    }
    if (type === 'steamfan') {
      // steam rises from a kettle on a heater; a fan beside the steam column blows it one square sideways, onto a steam sensor that is NOT straight above the kettle
      const kx = ex, ky = ey - 1;
      if (!inb(kx, ky) || !free(kx, ky) || owner[ky][kx] !== -1) return null;
      const br = ky - ri(1, 2), s = pick([0, 2]), nx = kx + DX[s], ry = br - ri(2, 3), m = ri(1, 3), fx = kx - DX[s] * m;
      if (!inb(fx, br) || !inb(nx, ry) || !inb(nx, br)) return null;
      const cells = []; for (let y = ky - 1; y >= br; y--) cells.push([kx, y]);
      for (let y = br; y > ry; y--) cells.push([nx, y]);
      const airCells = []; for (let t = 1; t < m; t++) airCells.push([fx + DX[s] * t, br]);
      if (!pathFree(cells) || !pathFree(airCells) || !free(nx, ry) || !free(fx, br) || owner[br][fx] !== -1 || !wireOK(fx, br, LA, A)) return null;
      const all = [...cells, ...airCells, [kx, ky]], unres = () => all.forEach(([x, y]) => reserved.delete(K(x, y)));
      all.forEach(([x, y]) => reserved.add(K(x, y)));
      if (!connect(A, fx, br, 6)) { unres(); return null; }
      const ci = newCircuit(nx, ry, [LA]); if (ci < 0) { unres(); return null; }
      reserved.delete(K(kx, ky));
      place('heater', ex, ey, null, 'emit'); place('kettle', kx, ky, ri(0, 1) ? 0 : 2, 'kettle');
      place(rnd() < 0.3 ? 'chargefan' : 'fan', fx, br, s, 'emit'); place('steamdet', nx, ry, null, 'recv'); shield(nx, ry, 1, ci);
      [...cells, ...airCells].forEach(([x, y]) => noObj.add(K(x, y)));
      return { type: 'steamfan', ci };
    }
    if (type === 'wifi') {
      const cand = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) >= 2) cand.push([ex + dx, ey + dy]);
      shuffle(cand);
      for (const [rx, ry] of cand) {
        if (!free(rx, ry)) continue;
        let near = false;   // an earlier wire within range would let a sender skip this stage
        for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3 && !near; dx++) { const x = rx + dx, y = ry + dy; if (inb(x, y) && owner[y][x] >= 0 && owner[y][x] < A) near = true; }
        if (near) continue;
        const ci = newCircuit(rx, ry, [LA]); if (ci < 0) continue;
        place('wsender', ex, ey, null, 'emit'); place('wreceiver', rx, ry, null, 'recv');
        return { type: 'wifi', ci };
      }
      return null;
    }
    if (type === 'music') {
      const d = ri(0, 3), k = ri(2, 4), cells = [];
      for (let s = 1; s < k; s++) cells.push([ex + DX[d] * s, ey + DY[d] * s]);
      const cx = ex + DX[d] * k, cy = ey + DY[d] * k;
      if (!inb(cx, cy) || !pathFree(cells) || !free(cx, cy) || owner[cy][cx] !== -1) return null;
      const around = shuffle([[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([a, b]) => [cx + a, cy + b]))
        .filter(([x, y]) => free(x, y) && !cells.some(c => c[0] === x && c[1] === y) && !(x === ex && y === ey));
      cells.forEach(([x, y]) => reserved.add(K(x, y))); reserved.add(K(cx, cy));
      for (const [hx, hy] of around) {
        const ci = newCircuit(hx, hy, [LA]); if (ci < 0) continue;
        reserved.delete(K(cx, cy));
        place('fan', ex, ey, d, 'emit'); place('chime', cx, cy, null, 'chime'); place('hamster', hx, hy, ri(0, 1) ? 0 : 2, 'recv'); shield(cx, cy, (d + 2) % 4, -2);
        return { type: 'music', ci };
      }
      cells.forEach(([x, y]) => reserved.delete(K(x, y))); reserved.delete(K(cx, cy));
      return null;
    }
    return null;
  }
  // an old machine dumped in the flow path: a drill (or a dropped ball) has to clear it first
  function maybeObstacle(cells, A, d) {
    if (!spec.obstacles || rnd() > spec.obstacles || cells.length < 2) return;
    const opts = shuffle(cells.slice(1));
    for (const [bx, by] of opts) {
      // the flow direction at this square (from the path itself)
      const ix = cells.findIndex(c => c[0] === bx && c[1] === by), nb = cells[ix - 1] || cells[ix + 1];
      const fd = nb ? [0, 1, 2, 3].find(k => Math.abs(nb[0] - bx) === Math.abs(DX[k]) && Math.abs(nb[1] - by) === Math.abs(DY[k]) && (DX[k] || DY[k])) : (d == null ? 0 : d);
      const bots = spec.bots || 0, r0 = rnd();
      let tool = r0 < bots ? pick(['pushbot', 'pullbot', 'helibot']) : rnd() < 0.6 ? 'drill' : 'balldrop';
      if (spec.cannon && rnd() < spec.cannon && (fd === 1 || fd === 3)) tool = 'cannon';
      if (r0 < bots && spec.sound && rnd() < spec.sound) tool = 'soundbot';
      const spy = !!(spec.spy && r0 < bots && rnd() < spec.spy);
      // Spy Bot variant: the tray gets a Spy Bot instead of the real robot. A fixed copy of that robot stands off the wires
      // (so it never gets power) in one of the 8 squares around the spot, for the Spy Bot to scan and turn into.
      const placeBot = (t, cx, cy, face, avoid) => {
        if (spy) {
          const cand = shuffle([[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([a, b]) => [cx + a, cy + b]))
            .filter(([x, y]) => free(x, y) && owner[y][x] === -1 && !noObj.has(K(x, y)) && !avoid.some(c => c[0] === x && c[1] === y));
          if (cand.length) {
            const [mx, my] = cand[0];
            const mt = t === 'pushbot' && face === 1 && rnd() < 0.5 ? 'soundbot' : t;   // a sleeping Sound Bot works as the model for "push down"
            place(mt, mx, my, mt === 'helibot' || mt === 'soundbot' ? 1 : face, 'model', true);
            place('spybot', cx, cy, null, 'tool');
            return;
          }
        }
        if (spec.carrybot && (t === 'pushbot' || t === 'pullbot') && rnd() < spec.carrybot) {
          const cd = face, m = ri(2, 3), sx = cx - DX[cd] * m, stopX = cx + DX[cd];
          const top = [], bot = [];
          for (let q = 0; q <= m; q++) { if (q < m) top.push([sx + DX[cd] * q, cy]); bot.push([sx + DX[cd] * q, cy + 1]); }
          const cells = [...top, ...bot, [stopX, cy + 1]];
          const ok = inb(sx, cy) && inb(stopX, cy + 1) && cy + 1 < H && cells.every(([x, y]) => inb(x, y) && free(x, y) && owner[y][x] === -1 && !noObj.has(K(x, y))) && wireOK(sx, cy + 1, circuits[A].L, A);   // the carrier's route is the empty space behind the robot, so 'avoid' does not apply
          if (ok) {
            cells.forEach(([x, y]) => reserved.add(K(x, y))); reserved.delete(K(sx, cy + 1));
            if (connect(A, sx, cy + 1, 6)) {
              cells.forEach(([x, y]) => reserved.delete(K(x, y)));
              place(t, sx, cy, face, 'model', true); place('carrierbot', sx, cy + 1, cd, 'tool'); place('block', stopX, cy + 1, null, 'junk', true);
              top.slice(1).forEach(([x, y]) => noObj.add(K(x, y))); bot.slice(1).forEach(([x, y]) => noObj.add(K(x, y)));
              return;
            }
            cells.forEach(([x, y]) => reserved.delete(K(x, y)));
          }
        }
        place(t, cx, cy, face, 'tool');
      };
      if (tool === 'soundbot') {
        // junk on a sideways path. A Sound Bot right above it drives down and pushes it out of the way, but it only wakes up
        // when the chime beside it plays, and the chime only plays when a fan blows on it.
        if (fd === 1 || fd === 3) continue;
        const sx = bx, sy = by - 1, clear = [[bx, by + 1], [bx, by + 2]];
        if (!inb(sx, sy) || !free(sx, sy) || owner[sy][sx] !== -1) continue;
        if (!clear.every(([x, y]) => free(x, y) && owner[y][x] === -1)) continue;
        let done = false;
        for (const [a, b] of shuffle([[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]])) {
          const chx = sx + a, chy = sy + b;
          if (!free(chx, chy) || owner[chy][chx] !== -1) continue;
          for (const fdir of shuffle([0, 1, 2, 3])) {
            const k = ri(2, 4), fx = chx - DX[fdir] * k, fy = chy - DY[fdir] * k, air = [];
            for (let q = 1; q < k; q++) air.push([chx - DX[fdir] * q, chy - DY[fdir] * q]);
            const col = ([x, y]) => (x === sx && y === sy) || (x === bx && y >= by && y <= by + 2);
            if (!inb(fx, fy) || !pathFree(air) || air.some(col) || col([fx, fy])) continue;
            if (!free(fx, fy) || owner[fy][fx] !== -1 || !wireOK(fx, fy, circuits[A].L, A)) continue;
            const hold = [...air, [chx, chy], [sx, sy], ...clear].filter(([x, y]) => !reserved.has(K(x, y)));
            hold.forEach(([x, y]) => reserved.add(K(x, y)));
            if (!connect(A, fx, fy, 6)) { hold.forEach(([x, y]) => reserved.delete(K(x, y))); continue; }
            [[chx, chy], [sx, sy], ...clear].forEach(([x, y]) => reserved.delete(K(x, y)));
            [...air, ...clear].forEach(([x, y]) => noObj.add(K(x, y)));
            place(pick(['battery', 'food', 'generator']), bx, by, null, 'junk', true);
            place('soundbot', sx, sy, 1, 'tool'); place('chime', chx, chy, null, 'chime'); place('fan', fx, fy, fdir, 'tool');
            done = true; break;
          }
          if (done) break;
        }
        if (done) return;
        continue;
      }
      if (tool === 'pushbot' || tool === 'pullbot') {
        // a bot beside the path moves the junk sideways out of it (push: from next to it; pull: from two squares away)
        // Push and Puller Bots only drive sideways (left/right): they clear junk from up/down paths; Heli Bots and ball droppers handle the rest
        for (const p of shuffle([(fd + 1) % 4, (fd + 3) % 4]).filter(q => q === 0 || q === 2)) {
          const far = tool === 'pushbot' ? [bx - DX[p], by - DY[p]] : [bx + DX[p] * 2, by + DY[p] * 2];
          const face = tool === 'pushbot' ? p : (p + 2) % 4;
          const clear = tool === 'pushbot' ? [[bx + DX[p], by + DY[p]], [bx + DX[p] * 2, by + DY[p] * 2]] : [[bx + DX[p], by + DY[p]]];
          const [cx, cy] = far;
          if (!free(cx, cy) || owner[cy][cx] !== -1 || !wireOK(cx, cy, circuits[A].L, A)) continue;
          if (!clear.every(([x, y]) => free(x, y) && owner[y][x] === -1)) continue;
          if (!connect(A, cx, cy, 5)) continue;
          clear.forEach(([x, y]) => noObj.add(K(x, y)));
          place(pick(['battery', 'food', 'generator']), bx, by, null, 'junk', true);
          placeBot(tool, cx, cy, face, [...clear, [bx, by], [cx + DX[(p + 2) % 4] * (tool === 'pullbot' ? -1 : 1), cy + DY[(p + 2) % 4] * (tool === 'pullbot' ? -1 : 1)]]);
          return;
        }
        continue;
      }
      if (tool === 'helibot') {
        // a heli bot above a sideways path flies down, grabs the junk and lifts it out of the way
        if (fd === 1 || fd === 3) continue;
        for (let up = 2; up <= 3; up++) {
          const cx = bx, cy = by - up; if (!inb(cx, cy)) break;
          let ok = free(cx, cy) && owner[cy][cx] === -1 && wireOK(cx, cy, circuits[A].L, A);
          for (let y = cy + 1; y < by && ok; y++) if (!free(cx, y) || owner[y][cx] !== -1) ok = false;
          if (!ok || !connect(A, cx, cy, 5)) continue;
          for (let y = cy + 1; y < by; y++) noObj.add(K(cx, y));
          place(pick(['battery', 'food']), bx, by, null, 'junk', true);
          placeBot('helibot', cx, cy, 1, [[bx, by], [cx, cy - 1]]);
          return;
        }
        continue;
      }
      if (tool === 'cannon') {
        // junk on an up/down path. A cannon in the junk's row would clear it, but it has no power where it starts.
        // A Carrier Bot, Puller Bot or Heli Bot moves it onto a powered wire square facing the junk; it fires and the ball
        // smashes the junk. A wall right behind the junk stops the ball.
        let done = false;
        for (const f of shuffle([0, 2])) {
          for (const mover of shuffle(['carrierbot', 'pullbot', 'helibot'])) {
            const j = ri(2, 3), m = ri(2, 3), dx0 = bx - DX[f] * j, wall = [bx + DX[f], by], dest = [dx0, by];
            const lane = []; for (let q = 1; q < j; q++) lane.push([dx0 + DX[f] * q, by]);
            let start, bot0, moverCells = [], stop, cells = [], bd;
            if (mover === 'carrierbot') {
              start = [dx0 - DX[f] * m, by]; bot0 = [start[0], by + 1]; bd = f; stop = [dx0 + DX[f], by + 1];
              for (let q = 1; q <= m; q++) { cells.push([start[0] + DX[f] * q, by]); moverCells.push([start[0] + DX[f] * q, by + 1]); }
            } else if (mover === 'pullbot') {
              // the cannon starts nearer the junk; the bot behind it faces the junk and pulls the cannon back
              start = [dx0 + DX[f] * m, by]; bot0 = [start[0] - DX[f], by]; bd = f; stop = [bot0[0] - DX[f] * (m + 1), by];
              for (let q = 1; q <= m; q++) moverCells.push([bot0[0] - DX[f] * q, by]);
              for (let q = 1; q < m; q++) cells.push([start[0] - DX[f] * q, by]);
              if (Math.abs(start[0] - bx) < 2) continue;
            } else {
              start = [dx0, by + m]; bot0 = [dx0, by + m - 1]; bd = 1; stop = [dx0, by - 2];
              for (let q = 1; q <= m; q++) moverCells.push([dx0, by + m - 1 - q]);
              for (let q = 1; q < m; q++) cells.push([dx0, by + m - q]);
            }
            const need = [start, ...cells, ...moverCells, stop, wall, ...lane].filter(([x, y]) => !(x === dest[0] && y === dest[1]) && !(x === bot0[0] && y === bot0[1]));
            const uniqC = [...new Map(need.map(c => [K(c[0], c[1]), c])).values()];
            if (!inb(bot0[0], bot0[1]) || !inb(stop[0], stop[1]) || !inb(wall[0], wall[1]) || !inb(dest[0], dest[1])) continue;
            if (!uniqC.every(([x, y]) => inb(x, y) && free(x, y) && owner[y][x] === -1 && !noObj.has(K(x, y)) && !touchesPT(x, y))) continue;
            if (!free(dest[0], dest[1]) && !(mover === 'pullbot')) continue;
            if (!wireOK(bot0[0], bot0[1], circuits[A].L, A) || !wireOK(dest[0], dest[1], circuits[A].L, A)) continue;
            // no heater beside the cannon's route (a hot heater would fire it early)
            if ([start, ...cells].some(([x, y]) => [0, 2].some(q => { const o = obj.get(K(x + DX[q], y)); return o && o.t === 'heater'; }))) continue;
            uniqC.forEach(([x, y]) => reserved.add(K(x, y)));
            const unres = () => uniqC.forEach(([x, y]) => reserved.delete(K(x, y)));
            if (!connect(A, bot0[0], bot0[1], 6)) { unres(); continue; }
            if (!(owner[dest[1]][dest[0]] === A) && !connect(A, dest[0], dest[1], 6)) { unres(); continue; }
            unres();
            g[wall[1]][wall[0]] = '#'; g[stop[1]][stop[0]] = '#';
            [...cells, ...moverCells, ...lane].forEach(([x, y]) => { if (!(x === start[0] && y === start[1]) && !(x === bot0[0] && y === bot0[1])) noObj.add(K(x, y)); });
            place(pick(['battery', 'food', 'generator']), bx, by, null, 'junk', true);
            place('cannon', start[0], start[1], f, 'junk', true);   // fixed: put straight on the wire it would need no robot
            place(mover, bot0[0], bot0[1], bd, 'tool');
            done = true; break;
          }
          if (done) break;
        }
        if (done) return;
        continue;
      }
      if (tool === 'drill') {
        for (const k of shuffle([0, 1, 2, 3])) {
          const cx = bx - DX[k], cy = by - DY[k];
          if (!free(cx, cy) || owner[cy][cx] !== -1) continue;
          if (!wireOK(cx, cy, circuits[A].L, A)) continue;
          if (!connect(A, cx, cy, 5)) continue;
          place(pick(['battery', 'food', 'generator']), bx, by, null, 'junk', true);
          place('drill', cx, cy, k, 'tool');
          return;
        }
      } else {
        // ball dropper somewhere above the junk; everything under the junk in that column must stay clear
        for (let up = 2; up <= 4; up++) {
          const cx = bx, cy = by - up; if (!inb(cx, cy)) break;
          let ok = free(cx, cy) && owner[cy][cx] === -1 && wireOK(cx, cy, circuits[A].L, A);
          for (let y = cy + 1; y < by && ok; y++) if (obj.has(K(cx, y)) || reserved.has(K(cx, y)) && false) ok = false;
          for (let y = by + 1; y < H && ok; y++) if (obj.has(K(cx, y)) || owner[y][cx] >= 0) ok = false;
          if (!ok || !connect(A, cx, cy, 5)) continue;
          for (let y = by + 1; y < H; y++) noObj.add(K(cx, y));
          for (let y = cy + 1; y < by; y++) noObj.add(K(cx, y));
          place(pick(['battery', 'food']), bx, by, null, 'junk', true);
          place('balldrop', cx, cy, null, 'tool');
          return;
        }
      }
    }
  }
  // ---- target at the end of the last circuit
  const last = circuits[circuits.length - 1];
  let placedT = false;
  for (const [x, y] of shuffle(last.cells.slice().reverse()).slice(0, 12)) {
    for (const k of shuffle([0, 1, 2, 3])) {
      const tx = x + DX[k], ty = y + DY[k];
      if (!free(tx, ty)) continue;
      let bad = false; for (let q = 0; q < 4; q++) { const nx = tx + DX[q], ny = ty + DY[q]; if (inb(nx, ny) && owner[ny][nx] >= 0 && owner[ny][nx] !== circuits.length - 1) bad = true; if (inb(nx, ny) && g[ny][nx] === 'P') bad = true; }
      if (bad) continue;
      g[ty][tx] = 'T'; placedT = true; break;
    }
    if (placedT) break;
  }
  if (!placedT) return null;
  // power must only touch circuit 0
  for (let q = 0; q < 4; q++) { const nx = px + DX[q], ny = py + DY[q]; if (inb(nx, ny) && owner[ny][nx] > 0) return null; }
  // parts on noObj cells would be smashed
  for (const o of obj.values()) if (noObj.has(K(o.x, o.y)) && o.role !== 'junk') return null;
  return { W, H, g, obj, links, circuits };
}

// ---- turn a built layout into a level: decide what is fixed and what goes in the tray
function toLevel(b, spec, name) {
  const fixed = [], sol = [], inv = {};
  const parts = [...b.obj.values()];
  for (const o of parts) {
    let fix = o.fixed;
    if (!fix && o.role === 'recv') fix = rnd() < spec.fixRecv;
    if (!fix && o.role === 'emit') fix = rnd() < spec.fixEmit;
    if (!fix && o.role === 'kettle') fix = rnd() < spec.fixEmit;
    if (!fix && o.role === 'chime') fix = rnd() < spec.fixRecv;
    if (fix) fixed.push([o.t, o.x, o.y, o.d]);
    else { sol.push([o.t, o.x, o.y, o.d]); inv[o.t] = (inv[o.t] || 0) + 1; }
  }
  return { name, w: b.W, h: b.H, map: b.g.map(r => r.join('')), fixed, inv, sol };
}
function addDecoys(L, n) {
  const pool = ['fan', 'bulb', 'mirror', 'laser', 'kettle', 'heater', 'drill', 'chargefan', 'balldrop'];
  for (let i = 0; i < n; i++) { const t = pick(pool); L.inv[t] = (L.inv[t] || 0) + 1; }
}
// ---- checks with the real engine
function candidates(L) {
  const s0 = new E.Sim(L, []); const free = [], wires = [];
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = s0.idx(x, y); if (s0.at(x, y) || s0.nobuild[i]) continue; free.push([x, y]); if (s0.wire[i]) wires.push([x, y]); }
  return { free, wires };
}
function randomLayout(L, C) {
  const used = new Set(), out = [];
  for (const t in L.inv) for (let n = 0; n < L.inv[t]; n++) {
    const cs = OFFWIRE[t] ? C.free : C.wires; if (!cs.length) continue;
    for (let tries = 0; tries < 20; tries++) {
      const [x, y] = pick(cs); if (used.has(x + ',' + y)) continue; used.add(x + ',' + y);
      out.push({ t, x, y, d: pick(E.partDirs(t)) }); break;
    }
  }
  return out;
}
function check(L, samples) {
  if (!verifySolution(L, L.sol)) return 'sol fails';
  if (layoutWins(L, [])) return 'wins empty';
  // every tray part in the solution is needed
  for (let i = 0; i < L.sol.length; i++) { const s = L.sol.filter((_, j) => j !== i); if (s.length ? verifySolution(L, s) : layoutWins(L, [])) return 'part ' + L.sol[i][0] + ' not needed'; }
  // random layouts should almost never win (no easy shortcut)
  const C = candidates(L); let wins = 0;
  for (let k = 0; k < samples; k++) if (layoutWins(L, randomLayout(L, C))) wins++;
  if (wins > samples * 0.004) return 'too easy (' + wins + '/' + samples + ')';
  return null;
}

module.exports = { build, toLevel, addDecoys, check, setSeed: s => { SEED = s; }, rnd, ri, pick };
