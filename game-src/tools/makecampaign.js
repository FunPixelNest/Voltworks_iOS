// node makecampaign.js <from> <to>   (level index 25-99 = levels 26-100) -> camp_<from>.json
// Ramps from hard to extreme. Same checks as dailies/extremes: solvable, every part needed, no fewer-part shortcut.
const fs = require('fs'); const G = require('./gen.js'); const { findShortcut } = require('./shortcut.js'); const { smartDecoys } = require('./smartdecoys.js');
const { LEVELS } = require('./levels.js');
const from = +process.argv[2], to = +process.argv[3];
const FILE = 'camp_' + from + '.json'; const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
function spec(i) {   // i = 25..99
  const links = ['air', 'light', 'laser', 'wifi', 'water', 'steam', 'beam', 'music', 'laser', 'air', 'light', 'laser', 'carry', 'carryrecv', 'steamfan', 'steamfan', 'carrywifi', 'carryfood', 'rotmirror', 'rotcarry', 'tele', 'carrycharge', 'botcharge'];
  if (i < 40) return { must: ['carry', 'carryrecv', 'carrywifi', 'carryfood', 'steamfan', 'rotmirror', 'rotcarry', 'tele'], carrybot: 0.35, must2: i >= 60, w: 9, h: 13, stages: 5, links, mirrors: 1, obstacles: 0.85, bots: 0.6, minBots: 1, fixRecv: 1, fixEmit: 0, decoys: 2, minInv: i < 32 ? 8 : 9 };
  if (i < 60) return { must: ['carry', 'carryrecv', 'carrywifi', 'carryfood', 'steamfan', 'rotmirror', 'rotcarry', 'tele'], carrybot: 0.35, must2: i >= 60, w: 9, h: 14, stages: 6, links, mirrors: 2, obstacles: 0.9, bots: 0.65, minBots: 2, fixRecv: 1, fixEmit: 0, decoys: 3, minInv: i < 50 ? 10 : 11 };
  return { must: ['carry', 'carryrecv', 'carrywifi', 'carryfood', 'steamfan', 'rotmirror', 'rotcarry', 'tele'], carrybot: 0.35, must2: i >= 60, w: 10, h: 14, stages: 7, links, mirrors: 2, obstacles: 0.95, bots: 0.7, minBots: 2, fixRecv: 1, fixEmit: 0, decoys: i < 80 ? 3 : 4, minInv: i < 80 ? 12 : 13 };
}
let rs = 1; const rnd = () => { rs = (rs * 1103515245 + 12345) % 2147483648; return rs / 2147483648; };
for (let i = from; i <= to; i++) {
  if (out[i]) continue;
  const sp = spec(i); let best = null, tries = 0, sc0 = 0; const t0 = Date.now(); let tBest = 0;
  const WANT = process.env.WANT || '';   // 'spy' or 'sound': rebuild this level around that robot
  if (WANT === 'rot') { sp.must = ['rotmirror', 'rotcarry']; sp.variety = true; }
  else if (WANT === 'charge') { sp.must = ['carrycharge', 'botcharge']; sp.variety = true; }
  else if (WANT === 'cannon') { sp.cannon = 0.7; sp.obstacles = 1; sp.variety = true; }
  else if (WANT) { sp.variety = true; sp.spy = WANT === 'spy' ? 0.75 : 0.2; sp.sound = WANT === 'sound' ? 0.6 : 0.15; }
  G.setSeed(7310001 + i * 104723 + (+(process.env.SEEDOFF || 0)));
  const LIMIT = +(process.env.LIMIT || 240000);
  while (tries < 3000 && (!best || (tries < 12 && Date.now() - tBest < 45000)) && Date.now() - t0 < LIMIT) {
    tries++;
    const b = G.build(sp); if (!b) continue;
    const L = G.toLevel(b, sp, LEVELS[i].name);
    const ncar = b.links.filter(l => l.type.startsWith('carry')).length;
    if (L.sol.length < sp.minInv - ncar) continue;
    const nsp = L.sol.filter(s => s[0] === 'spybot' || s[0] === 'soundbot').length;
    if (WANT === 'rot') { if (!b.links.some(l => l.type.startsWith('rot'))) continue; }
    else if (WANT === 'charge') { if (!b.links.some(l => l.type === 'carrycharge' || l.type === 'botcharge')) continue; }
    else if (WANT === 'cannon') { if (!(L.fixed || []).some(f => f[0] === 'cannon')) continue; }
    else if (WANT) { if (tries < 1800 && !L.sol.some(s => s[0] === (WANT === 'spy' ? 'spybot' : 'soundbot'))) continue; }
    else if (ncar < (i % 2 === 0 && tries < 1500 ? 1 : 0)) continue;
    const nb = L.sol.filter(s => /bot$/.test(s[0])).length; if (nb < Math.max(tries > 1500 ? 1 : 0, (sp.minBots || 0) - (tries > 1500 ? 1 : 0))) continue;
    rs = 99 + i * 31 + tries; if (!smartDecoys(L, sp.decoys, rnd)) continue;
    if (G.check(L, 900)) continue;
    let sc = null; for (let k = 0; k < (+process.env.SCPASS || 5) && !sc; k++) sc = findShortcut(L, 800);
    if (sc) { sc0++; continue; }
    if (require('./circuitcheck.js').search(L, { budget: +(process.env.CCB || 15000) }).win) { sc0++; continue; }   // a few-part bypass (e.g. one laser + mirror skipping the chain)
    { const T = JSON.parse(JSON.stringify(L)); require('./trimwire.js').trimWires(T, 1); const st = require('./beamcheck.js').blockBypasses(T, { limitMs: 60000 }).status; if (st === 'stuck' || st === 'timeout' || st === 'broke') { sc0++; continue; } }   // a laser bypass no-build squares can't stop (beamcheck.js)
    const tw = b.links.filter(l => l.type.startsWith('carry') || l.type === 'steamfan').length;
    if (!WANT && tw < (tries > 1500 ? 0 : 1)) continue;
    const score = nsp * 7 + ncar * 6 + tw * 8 + nb * 6 + L.sol.length * 3 + b.links.length * 2 + b.links.reduce((a, l) => a + (l.mirrors || 0), 0);
    if (!best || score > best.score) { best = { L, score, links: b.links.map(l => l.type) }; tBest = Date.now(); }
  }
  if (!best) { console.log(i, 'FAILED', tries, 'tries'); continue; }
  out[i] = best; fs.writeFileSync(FILE, JSON.stringify(out));
  const tray = Object.entries(best.L.inv).map(([k, v]) => k + (v > 1 ? 'x' + v : '')).join(',');
  console.log(i + 1, best.L.name.padEnd(18), 'jumps', best.links.length, 'parts', best.L.sol.length, 'tray', tray, ((Date.now() - t0) / 1000 | 0) + 's');
}
