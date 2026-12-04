// circuitcheck.js: finds the fewest parts that win a level by searching over "which circuits are live".
// A state is the set of wire circuits that power reaches. From a state it tries one part (and pairs where the
// first part changes something but powers nothing new yet), keeps the cheapest layout for each new circuit set
// (Dijkstra on part count), and stops when the target lights up. Every result is a real engine run.
// node circuitcheck.js [part parts]  -> prints levels that win with fewer parts than their solution
const E = require('./engine.js');
const OFFWIRE = { mirror: 1, chime: 1, spring: 1, food: 1, soundbot: 1, kettle: 1, cannon: 1, block: 1 };
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const PASSIVE = { mirror: 1, kettle: 1, chime: 1, food: 1, spring: 1, solar: 1, generator: 1, feeder: 1, wreceiver: 1, steamdet: 1, hamster: 1, battery: 1, block: 1 };

function cellsOf(pts, add) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4) + 1;
    for (let k = 0; k <= n; k++) add(Math.floor(ax + (bx - ax) * k / n), Math.floor(ay + (by - ay) * k / n));
  }
}
// run the level like the game: power on until settled, then off. Returns win, live circuit letters, cells the
// flows touched, and where non-placed objects ended up.
function run(L, placed) {
  const s = new E.Sim(L, placed), N = L.w * L.h;
  const liveW = new Set(), flow = new Uint8Array(N);
  const add = (x, y) => { if (x >= 0 && y >= 0 && x < L.w && y < L.h) flow[y * L.w + x] = 1; };
  const look = () => {
    for (let i = 0; i < N; i++) if (s.live[i]) liveW.add(s.wire[i]);
    for (const k in s.flows) for (const r of s.flows[k]) {
      if (r.pts) cellsOf(r.pts, add); else if (r.x != null) add(r.x, r.y);
      if (r.cells) r.cells.forEach(([x, y]) => add(x, y));
    }
    for (const o of s.objs) if ((o.t === 'wsender' || o.t === 'chime') && (o.powered || o.ringing)) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) add(o.x + dx, o.y + dy);
  };
  s.setPower(true); let still = 0, sig = '';
  for (let i = 0; i < 160 && !s.won; i++) { s.tick(); look(); const g = s.signature(); if (!s.activity && !s.proj.length && g === sig) { if (++still >= 6) break; } else still = 0; sig = g; }
  if (!s.won && L._off !== false) { s.setPower(false); for (let i = 0; i < 120 && !s.won && !s.needsReset; i++) { s.tick(); look(); } }
  const objs = s.objs.filter(o => !placed.some(p => p.x === o.x && p.y === o.y && p.t === o.t)).map(o => o.t + o.x + ',' + o.y).sort().join(';');
  return { won: s.won, live: [...liveW].sort().join(','), flow, objs };
}

function search(L, opts) {
  opts = opts || {};
  const maxParts = opts.maxParts != null ? opts.maxParts : L.sol.length - 1, budget = opts.budget || 4e4;
  if (L._off == null) { const ts = Object.keys(L.inv).concat((L.fixed || []).map(f => f[0])); Object.defineProperty(L, '_off', { value: ts.some(t => /charge|battery/.test(t)), writable: true }); }
  const s0 = new E.Sim(L, []), N = L.w * L.h, free = [];
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x; if (!s0.at(x, y) && !s0.nobuild[i]) free.push([x, y]); }
  const isWire = (x, y) => !!s0.wire[y * L.w + x];
  let sims = 0; const R = (lay) => { sims++; return run(L, lay); };
  const start = { lay: [], r: R([]) };
  if (start.r.won) return { win: [], sims };
  const best = new Map([[start.r.live + '|' + start.r.objs, 0]]);
  const queue = [start];
  const left = lay => { const inv = Object.assign({}, L.inv); for (const p of lay) inv[p.t]--; return Object.keys(inv).filter(t => inv[t] > 0); };
  const occ = lay => new Set(lay.map(p => p.x + ',' + p.y));
  // squares worth trying for a part: on a live wire (powered parts), or in/next to a flow, an object or a placed part
  const near = (st) => {
    const m = new Uint8Array(N); const mark = (x, y) => { if (x >= 0 && y >= 0 && x < L.w && y < L.h) m[y * L.w + x] = 1; };
    for (let i = 0; i < N; i++) if (st.r.flow[i]) { const x = i % L.w, y = (i / L.w) | 0; mark(x, y); for (let k = 0; k < 4; k++) mark(x + DX[k], y + DY[k]); }
    for (const o of s0.objs) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(o.x + dx, o.y + dy);
    for (const p of st.lay) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) mark(p.x + dx, p.y + dy);
    return m;
  };
  const liveSet = st => new Set(st.r.live.split(',').filter(Boolean).map(Number));
  let found = null; const seenFlow = new Set();
  const nLive = st => st.r.live ? st.r.live.split(',').length : 0, base = nLive(start);
  start.idle = 0; start.pri = 0;
  const fh = f => { let h = 0; for (let i = 0; i < f.length; i++) if (f[i]) h = (h * 31 + i + 7) | 0; return h; };
  while (queue.length && !found && sims < budget) {
    let bi = 0; for (let i = 1; i < queue.length; i++) if (queue[i].pri < queue[bi].pri) bi = i;
    const st = queue.splice(bi, 1)[0]; if (st.lay.length >= maxParts) continue;
    const types = left(st.lay), o = occ(st.lay), m = near(st), live = liveSet(st);
    for (const t of types) { for (const [x, y] of free) {
      if (o.has(x + ',' + y)) continue; const i = y * L.w + x;
      if (OFFWIRE[t]) { if (isWire(x, y) || !m[i]) continue; }
      else { if (!isWire(x, y)) continue; if (!live.has(s0.wire[i]) && !m[i]) continue; }
      for (const d of E.partDirs(t)) {
        const lay = st.lay.concat([{ t, x, y, d }]), r = R(lay);
        if (r.won) { found = lay; break; }
        const key = r.live + '|' + r.objs, progress = key !== st.r.live + '|' + st.r.objs;
        if (progress) { if (!best.has(key) || best.get(key) > lay.length) { best.set(key, lay.length); const ns = { lay, r, idle: 0 }; ns.pri = lay.length - 1.5 * (nLive(ns) - base); queue.push(ns); } }
        else if (st.idle === 0 && lay.length < maxParts) {   // a part that only changed a flow: try a passive part in that flow right away
          const fl = []; for (let i = 0; i < N; i++) if (r.flow[i] && !st.r.flow[i]) fl.push(i);
          const m2 = new Uint8Array(N); fl.forEach(i => { const x = i % L.w, y = (i / L.w) | 0; m2[i] = 1; for (let k = 0; k < 4; k++) { const nx = x + DX[k], ny = y + DY[k]; if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h) m2[ny * L.w + nx] = 1; } });
          const o2 = occ(lay);
          for (const t2 of left(lay)) { if (!PASSIVE[t2]) continue; for (const [x2, y2] of free) { if (!m2[y2 * L.w + x2] || o2.has(x2 + ',' + y2) || !!OFFWIRE[t2] === isWire(x2, y2)) continue;
            for (const d2 of E.partDirs(t2)) { const lay2 = lay.concat([{ t: t2, x: x2, y: y2, d: d2 }]), r2 = R(lay2); if (r2.won) { found = lay2; break; }
              const key2 = r2.live + '|' + r2.objs; if (key2 !== key && (!best.has(key2) || best.get(key2) > lay2.length)) { best.set(key2, lay2.length); const ns = { lay: lay2, r: r2, idle: 0 }; ns.pri = lay2.length - 1.5 * (nLive(ns) - base); queue.push(ns); } }
            if (found) break; } if (found) break; }
          if (found) break;
          const k2 = key + '|' + fh(r.flow); if (fh(r.flow) !== fh(st.r.flow) && !seenFlow.has(k2)) { seenFlow.add(k2); const ns = { lay, r, idle: 1 }; ns.pri = lay.length + 0.5 - 1.5 * (nLive(ns) - base); queue.push(ns); }
        }
        else if (st.idle < 2) { const k2 = key + '|' + fh(r.flow); if (fh(r.flow) !== fh(st.r.flow) && !seenFlow.has(k2)) { seenFlow.add(k2); const ns = { lay, r, idle: st.idle + 1 }; ns.pri = lay.length + 0.5 - 1.5 * (nLive(ns) - base); queue.push(ns); } }
        if (sims >= budget) break;
      }
      if (found || sims >= budget) break; }
      if (found || sims >= budget) break; }
  }
  return { win: found, sims, exhausted: !found && sims < budget };
}
module.exports = { search, run };

if (require.main === module) {
  const part = +process.argv[2] || 0, parts = +process.argv[3] || 1, FROM = +(process.env.FROM || 0);
  const { LEVELS } = require('./levels.js'); const { CAMPAIGN_NEW } = require('./campaign.js'); const { DAILY_POOL } = require('./dailies.js');
  const levels = LEVELS.slice(0, 25).map((L, i) => Object.assign({ tag: 'h ' + i }, L)).concat(CAMPAIGN_NEW.map(L => Object.assign({ tag: 'c ' + L.idx }, L)), DAILY_POOL.map((L, i) => Object.assign({ tag: 'd ' + i }, L)));
  let bad = 0, t0 = Date.now(), n = 0;
  levels.forEach((L, i) => {
    if (i % parts !== part || i < FROM) return; n++;
    const t1 = Date.now(); const r = search(L, { budget: +(process.env.BUDGET || 40000) });
    const msg = r.win ? 'SHORTCUT ' + r.win.length + '/' + L.sol.length + ' ' + JSON.stringify(r.win.map(p => [p.t, p.x, p.y, p.d])) : (r.exhausted ? 'ok' : 'ok (budget)');
    if (r.win) bad++;
    console.log(L.tag, L.name, msg, r.sims, ((Date.now() - t1) / 1000).toFixed(1) + 's');
  });
  console.log('done part', part, 'checked', n, 'shortcuts', bad, ((Date.now() - t0) / 1000 | 0) + 's');
}
