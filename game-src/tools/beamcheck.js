// beamcheck.js <part> <parts>: finds laser bypasses and blocks them.
//
// A laser bypass is a second answer where a Laser Device (with the level's mirrors) reaches a Feeder or Solar panel
// on its own route, so the drill, robots or other parts in between are never needed. Typical cases: the Laser sits on
// the square meant for the Drill or a robot, or the Mirror moves to a different square in the beam. The older checks
// miss these because they move one part (unique.js), slide two parts by the same offset (pairnb.js) or try random
// moves (shortcut.js).
//
// The search is exhaustive for lasers: every laser on every square it can be built on, in every direction, with the
// level's mirrors on any free square along the beam, for every beam that ends on a Feeder (entered from the side) or a
// Solar panel. Each set of beams is tried with the other solution parts kept, all left out, the robots left out, and
// each one left out in turn. A win that differs from the solution is a bypass.
//
// Each bypass gets one of its non-solution squares marked no-build (a mirror square first), then the level is checked
// again (up to 30 rounds). If every square of a bypass is a solution square it can't be blocked this way and the level
// is reported as STUCK (it needs a redesign). Results go to nb_<NBOUT>.json (default 50) with the full no-build list.
//
// Before the search, connectorNb() marks every wire square that no part or fixed object uses as no-build: those
// squares only carry power, so parts can go only on the solution's wire squares. Builders apply the same rule.
const fs = require('fs'); const E = require('./engine.js'); const U = require('./uniqall.js');
const OUT = __dirname + '/nb_' + (process.env.NBOUT || 50) + '.json';
const BOTS = { pushbot: 1, pullbot: 1, carrierbot: 1, helibot: 1, spybot: 1, soundbot: 1 };
const K = (x, y) => x + ',' + y;

// wire squares that no solution part or fixed object sits on: they stay as wire (they carry the power) but can't be built on
function connectorNb(L) {
  const used = new Set(L.sol.map(s => K(s[1], s[2])).concat((L.fixed || []).map(f => K(f[1], f[2])))), out = [];
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (/[a-z]/.test(L.map[y][x]) && !used.has(K(x, y))) out.push([x, y]);
  return out;
}
const mergeNb = (...lists) => { const seen = new Set(), out = []; for (const l of lists) for (const p of (l || [])) { const k = K(p[0], p[1]); if (!seen.has(k)) { seen.add(k); out.push([p[0], p[1]]); } } return out; };

// every beam one laser can make: laser square + direction, mirrors placed along the way, the object it ends on
function beams(L, s0, mirrors) {
  const out = [], W = L.w, H = L.h;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const buildable = (x, y) => inb(x, y) && !s0.at(x, y) && !s0.nobuild[y * W + x];
  const isWire = (x, y) => !!s0.wire[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!buildable(x, y) || !isWire(x, y)) continue;   // a laser needs a powered wire square
    for (let d = 0; d < 4; d++) {
      // depth-first along the beam; at each free off-wire square either go straight or put a mirror (either slant)
      const walk = (cx, cy, dir, placed, left, steps) => {
        if (steps > 60) return;
        const nx = cx + E.DX[dir], ny = cy + E.DY[dir];
        if (!inb(nx, ny)) return;
        const pm = placed.find(m => m[0] === nx && m[1] === ny);
        if (pm) return walk(nx, ny, pm[2] === 0 ? 3 - dir : dir ^ 1, placed, left, steps + 1);
        if (nx === x && ny === y) return;   // beam came back to the laser
        const h = s0.at(nx, ny);
        if (h) {
          if (h.t === 'mirror') return walk(nx, ny, h.d === 0 ? 3 - dir : dir ^ 1, placed, left, steps + 1);
          if ((h.t === 'feeder' && (dir === 0 || dir === 2)) || h.t === 'solar') out.push({ laser: [x, y, d], mirrors: placed.slice(), hit: K(h.x, h.y) });
          return;
        }
        walk(nx, ny, dir, placed, left, steps + 1);
        if (left > 0 && buildable(nx, ny) && !isWire(nx, ny)) for (const s of [0, 1]) walk(nx, ny, s === 0 ? 3 - dir : dir ^ 1, placed.concat([[nx, ny, s]]), left - 1, steps + 1);
      };
      walk(x, y, d, [], mirrors, 0);
    }
  }
  return out;
}

function findBypass(L, limitMs = 60000) {
  const t0 = Date.now(), sol = L.sol.map(s => [s[0], s[1], s[2], s[3] == null ? E.defaultDir(s[0]) : s[3]]);
  const nLaser = sol.filter(s => s[0] === 'laser').length, nMirror = sol.filter(s => s[0] === 'mirror').length;
  if (!nLaser) return null;
  const s0 = new E.Sim(L, []);
  const all = beams(L, s0, nMirror);
  const solKey = new Set(sol.map(s => s.join(',')));
  const sameAsSol = lay => lay.length === sol.length && lay.every(p => solKey.has([p.t, p.x, p.y, p.d].join(',')));
  const tryCombo = combo => {
    const used = new Set(); let mirrorsUsed = 0; const parts = [];
    for (const b of combo) {
      const lk = K(b.laser[0], b.laser[1]); if (used.has(lk)) return null; used.add(lk); parts.push({ t: 'laser', x: b.laser[0], y: b.laser[1], d: b.laser[2] });
      for (const m of b.mirrors) { const mk = K(m[0], m[1]); if (used.has(mk)) return null; used.add(mk); parts.push({ t: 'mirror', x: m[0], y: m[1], d: m[2] }); mirrorsUsed++; }
    }
    if (mirrorsUsed > nMirror) return null;
    const rest = sol.filter(s => s[0] !== 'laser' && s[0] !== 'mirror' && !used.has(K(s[1], s[2]))).map(s => ({ t: s[0], x: s[1], y: s[2], d: s[3] }));
    const variants = [rest, [], rest.filter(p => !BOTS[p.t])].concat(rest.map((_, i) => rest.filter((__, j) => j !== i)));
    const seen = new Set();
    for (const v of variants) {
      const lay = parts.concat(v), sig = lay.map(p => [p.t, p.x, p.y, p.d].join(',')).sort().join(';');
      if (seen.has(sig) || sameAsSol(lay)) continue; seen.add(sig);
      if (E.layoutWins(L, lay.map(p => Object.assign({}, p)))) return lay;
    }
    return null;
  };
  // one beam, then pairs of beams to different targets (most levels have one or two lasers)
  for (const b of all) { const r = tryCombo([b]); if (r) return r; if (Date.now() - t0 > limitMs) return 'timeout'; }
  if (nLaser >= 2) for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    if (all[i].hit === all[j].hit) continue;
    const r = tryCombo([all[i], all[j]]); if (r) return r; if (Date.now() - t0 > limitMs) return 'timeout';
  }
  return null;
}

// block bypasses round by round; returns { nb, blocked: [...], status: 'ok' | 'clean' | 'stuck' | 'timeout' | 'broke' }
function blockBypasses(L0, opts = {}) {
  const L = JSON.parse(JSON.stringify(L0)); L.nb = mergeNb(L.nb, opts.connectors === false ? [] : connectorNb(L));
  if (!E.verifySolution(L, L.sol)) return { nb: L.nb, blocked: [], status: 'broke' };
  const solSq = new Set(L.sol.map(s => K(s[1], s[2]))), blocked = [];
  for (let round = 0; round < (opts.rounds || 30); round++) {
    const r = findBypass(L, opts.limitMs);
    if (!r) return { nb: L.nb, blocked, status: blocked.length ? 'ok' : 'clean' };
    if (r === 'timeout') return { nb: L.nb, blocked, status: 'timeout' };
    const free = r.filter(p => !solSq.has(K(p.x, p.y)));
    const pick = free.find(p => p.t === 'mirror') || free.find(p => p.t === 'laser') || free[0];
    if (!pick) return { nb: L.nb, blocked, status: 'stuck', layout: r.map(p => [p.t, p.x, p.y, p.d]) };
    L.nb.push([pick.x, pick.y]);
    if (!E.verifySolution(L, L.sol)) { L.nb.pop(); return { nb: L.nb, blocked, status: 'stuck', layout: r.map(p => [p.t, p.x, p.y, p.d]) }; }
    blocked.push(pick.t + '@' + pick.x + ',' + pick.y);
  }
  return { nb: L.nb, blocked, status: 'stuck' };
}

module.exports = { connectorNb, mergeNb, findBypass, blockBypasses };

if (require.main === module) {
  const part = +process.argv[2] || 0, parts = +process.argv[3] || 1;
  const had = U.nbFor(), out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : {};
  const levels = U.allLevels(); let n = 0; const tally = {}; const t0 = Date.now();
  levels.forEach((L, i) => {
    if (i % parts !== part) return;
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(L.name)) return;
    const key = U.keyOf(L); if (out[key] && !process.env.REDO) return;
    const L1 = JSON.parse(JSON.stringify(L)); L1.nb = had(L) || L.nb || [];
    const r = blockBypasses(L1, { limitMs: +process.env.LIMIT || 90000, connectors: process.env.CONNECTORS === '1' });   // spare wire stays open (1.0.10): blocking it all gave the answer away
    out[key] = { nb: r.nb, beam: r.blocked, status: r.status }; if (r.layout) out[key].layout = r.layout;
    tally[r.status] = (tally[r.status] || 0) + 1; n++;
    if (r.status !== 'clean') console.log(String(i).padStart(3), L.name.padEnd(20), r.status, r.blocked.join(' '), r.layout ? JSON.stringify(r.layout) : '');
    if (n % 10 === 0) { fs.writeFileSync(OUT, JSON.stringify(out)); console.log('..', n, 'levels', JSON.stringify(tally), ((Date.now() - t0) / 1000 | 0) + 's'); }
  });
  fs.writeFileSync(OUT, JSON.stringify(out)); console.log('part', part, 'done', n, JSON.stringify(tally));
}
