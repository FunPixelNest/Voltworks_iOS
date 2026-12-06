// node makedaily.js <from> <to>  -> daily challenge pool entries into daily_<from>.json
// Pool of 100: tiers by weekday. Mon 0-11, Tue 12-23, Wed 24-37, Thu 38-51, Fri 52-67, Sat/Sun 68-99 (extreme).
const fs = require('fs');
const G = require('./gen.js');
const { findShortcut } = require('./shortcut.js'); const { smartDecoys } = require('./smartdecoys.js');
let rs = 1; const rnd = () => { rs = (rs * 1103515245 + 12345) % 2147483648; return rs / 2147483648; };
const from = +process.argv[2], to = +process.argv[3];
const FILE = 'daily_' + from + '.json'; const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
const TIERS = [[0, 11, 42, 'Monday'], [12, 23, 56, 'Tuesday'], [24, 37, 68, 'Wednesday'], [38, 51, 80, 'Thursday'], [52, 67, 90, 'Friday'], [68, 99, 100, 'Weekend']];
// Pool entries 100-299 (added in 1.0.5): 200 more, built around Spy Bot and Sound Bot puzzles; about 40 of the hardest use the full 10x19 board.
const TIERS2 = [[100, 127, 60, 'Monday'], [128, 155, 68, 'Tuesday'], [156, 186, 76, 'Wednesday'], [187, 217, 84, 'Thursday'], [218, 251, 92, 'Friday'], [252, 299, 100, 'Weekend']];
const tierOf = i => (i >= 100 ? TIERS2 : TIERS).findIndex(t => i >= t[0] && i <= t[1]);
const step = +(process.argv[4] || 1);
const A2 = ['Clockwork', 'Phantom', 'Turbo', 'Magnetic', 'Velvet', 'Atomic', 'Frozen', 'Burning', 'Lunar', 'Cobalt', 'Emerald', 'Shadow', 'Radiant', 'Savage', 'Gilded', 'Rusty', 'Electric', 'Secret', 'Scarlet', 'Wild'];
const N2 = ['Workshop', 'Assembly', 'Robot Bay', 'Hangar', 'Conveyor', 'Depot', 'Foundry', 'Garage', 'Lab', 'Factory', 'Reactor', 'Dockyard', 'Junction', 'Terminal', 'Gearbox', 'Dynamo', 'Armature', 'Turbine', 'Piston', 'Chassis'];
const nameOf = i => i < 100 ? null : A2[(i - 100) % 20] + ' ' + N2[((i - 100) + 7 * Math.floor((i - 100) / 20)) % 20];
const A = ['Midnight', 'Copper', 'Static', 'Iron', 'Neon', 'Solar', 'Hollow', 'Twin', 'Silent', 'Crimson', 'Polar', 'Rapid', 'Deep', 'Golden', 'Broken', 'Hidden', 'Rogue', 'Prime', 'Echo', 'Storm'];
const N = ['Relay', 'Circuit', 'Spark', 'Coil', 'Grid', 'Maze', 'Switch', 'Furnace', 'Beacon', 'Pulse', 'Engine', 'Vault', 'Signal', 'Tower', 'Arc', 'Forge', 'Loop', 'Bridge', 'Core', 'Chain'];
function spec2(i) {
  const t = tierOf(i), n = TIERS2[t][2], f = (n - 26) / 74, extreme = n >= 100;
  // the full board for the hardest: every 4th Thursday/Friday level and every 2nd weekend level
  const full = t >= 3 && (t === 5 ? i % 2 === 0 : i % 4 === 0);
  const want = i % 3 === 0 ? 'spy' : i % 3 === 1 ? 'sound' : 'twist';
  const links = ['air', 'light', 'laser', 'wifi', 'water', 'steam', 'beam', 'music', 'laser', 'air', 'light', 'steamfan', 'steamfan', 'carry', 'carryrecv', 'carrywifi', 'carryfood', 'rotmirror', 'rotcarry', 'tele', 'carrycharge', 'botcharge'];
  const stages = Math.min(7, 2 + Math.floor(f * 5.2 + (i % 2 === 0 ? 0.6 : 0)) + (extreme ? 1 : 0)) + (full ? (t === 5 ? 2 : 1) : 0);
  return {
    w: n >= 61 ? 10 : 9, h: full ? 19 : n >= 61 ? 14 : 13, full, want, stages, variety: true,
    must: ['carry', 'carryrecv', 'carrywifi', 'carryfood', 'steamfan', 'rotmirror', 'rotcarry', 'tele'], carrybot: 0.35, must2: full, links, mirrors: 2, obstacles: 0.85 + f * 0.12, bots: 0.7 + f * 0.15,
    spy: want === 'spy' ? 0.75 : 0.25, sound: want === 'sound' ? 0.6 : 0.15,
    minBots: n < 65 ? 1 : n < 85 ? 2 : 3, minSteamFan: want === 'twist' || (full && t === 5) ? 1 : 0,
    fixRecv: 1, fixEmit: Math.max(0, 0.3 - f * 0.45),
    decoys: n < 65 ? 2 : 3,
    minInv: Math.min(12, 3 + Math.floor(f * 8) + (extreme ? 1 : 0)) + (full ? 2 : 0),
  };
}
function spec(i) {
  if (i >= 100) return spec2(i);
  const [a, b, n] = TIERS[tierOf(i)]; const f = (n - 26) / 74, extreme = n >= 100, big = n >= 61;
  const links = ['air', 'light', 'laser', 'wifi', 'water', 'steam', 'beam', 'music', 'laser', 'steamfan', 'steamfan', 'air', 'light', 'steamfan', 'steamfan', 'steamfan', 'carry', 'carryrecv', 'carrywifi', 'carryfood', 'rotmirror', 'rotcarry', 'tele', 'carrycharge', 'botcharge'];
  return {
    w: big ? 10 : 9, h: big ? 14 : 13,
    stages: Math.min(7, 2 + Math.floor(f * 5.2 + (i % 3 === 0 ? 0.6 : 0)) + (extreme ? 1 : 0)),
    variety: true, must: ['carry', 'carryrecv', 'carrywifi', 'carryfood', 'steamfan', 'rotmirror', 'rotcarry', 'tele'], carrybot: 0.35, must2: n >= 75, links, mirrors: 2, obstacles: 0.75 + f * 0.2, bots: 0.6 + f * 0.2,
    minBots: n < 40 ? 1 : n < 75 ? 2 : 3, minSteamFan: n < 35 ? 0 : 1,
    fixRecv: 1, fixEmit: Math.max(0, 0.3 - f * 0.45),
    decoys: n < 50 ? 1 : n < 75 ? 2 : 3,
    minInv: Math.min(12, 3 + Math.floor(f * 8) + (extreme ? 1 : 0)),
  };
}
for (let i = from; i <= to; i += step) {
  if (out[i]) continue;
  const sp = spec(i); let best = null, tries = 0, sc0 = 0;
  const ROT = process.env.WANT === 'rot', CHG = process.env.WANT === 'charge'; if (ROT) { sp.must = ['rotmirror', 'rotcarry']; sp.want = ''; sp.minSteamFan = 0; } if (CHG) { sp.must = ['carrycharge', 'botcharge']; sp.want = ''; sp.minSteamFan = 0; } const CAN = process.env.WANT === 'cannon'; if (CAN) { sp.cannon = 0.7; sp.obstacles = 1; sp.want = ''; sp.minSteamFan = 0; }
  G.setSeed(777777 + i * 104729 + (+(process.env.SEEDOFF || 0)));
  const t0 = Date.now(); let tBest = 0;
  const TL = sp.full ? 480000 : 300000;
  while (tries < 2500 && (!best || (tries < 14 && Date.now() - tBest < 70000)) && Date.now() - t0 < TL) {
    tries++;
    const b = G.build(sp); if (!b) continue;
    const L = G.toLevel(b, sp, nameOf(i) || A[i % 20] + ' ' + N[(i * 7 + 3) % 20]);
    if (L.sol.length < sp.minInv) continue;
    if (ROT && !b.links.some(l => l.type.startsWith('rot'))) continue;
    if (CHG && !b.links.some(l => l.type === 'carrycharge' || l.type === 'botcharge')) continue;
    if (CAN && !(L.fixed || []).some(f => f[0] === 'cannon')) continue;
    const late = tries > (+process.env.LATETRIES || 1200), nb = L.sol.filter(s => /bot$/.test(s[0])).length, nsf = b.links.filter(l => l.type === 'steamfan' || l.type.startsWith('carry')).length;
    if (nb < Math.max(late ? 1 : 0, sp.minBots - (late ? 1 : 0)) || nsf < (late ? 0 : sp.minSteamFan)) continue;
    const nspy = L.sol.filter(s => s[0] === 'spybot').length, nsnd = L.sol.filter(s => s[0] === 'soundbot').length;
    if (sp.want && tries <= (+process.env.WANTTRIES || 1800) && ((sp.want === 'spy' && !nspy) || (sp.want === 'sound' && !nsnd))) continue;
    rs = 99 + i * 31 + tries; if (!smartDecoys(L, sp.decoys, rnd)) continue;
    if (G.check(L, 900)) continue;
    let sc = null; for (let k = 0; k < (+process.env.SCPASS || 3) && !sc; k++) sc = findShortcut(L, 800);
    if (sc) { sc0++; continue; }
    if (require('./circuitcheck.js').search(L, { budget: +(process.env.CCB || 15000) }).win) { sc0++; continue; }   // a few-part bypass (e.g. one laser + mirror skipping the chain)
    { const T = JSON.parse(JSON.stringify(L)); require('./trimwire.js').trimWires(T, 1); const st = require('./beamcheck.js').blockBypasses(T, { limitMs: 60000 }).status; if (st === 'stuck' || st === 'timeout' || st === 'broke') { sc0++; continue; } }   // a laser bypass no-build squares can't stop (beamcheck.js)
    const score = (nspy + nsnd) * 7 + nb * 6 + nsf * 5 + L.sol.length * 3 + b.links.length * 2 + b.links.reduce((a, l) => a + (l.mirrors || 0), 0);
    if (!best || score > best.score) { best = { L, score, links: b.links.map(l => l.type), tier: tierOf(i), full: !!sp.full }; tBest = Date.now(); }
  }
  if (!best) { console.log(i, 'FAILED'); continue; }
  out[i] = best; fs.writeFileSync(FILE, JSON.stringify(out));
  console.log(i, (best.full ? 'FULL ' : '') + TIERS[best.tier][3].padEnd(9), best.L.name.padEnd(16), 'links', best.links.join('>'), 'parts', best.L.sol.length, 'bots', best.L.sol.filter(s => /bot$/.test(s[0])).length, 'shortcuts rejected', sc0, ((Date.now() - t0) / 1000 | 0) + 's');
}
