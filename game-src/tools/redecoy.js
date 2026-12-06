// node redecoy.js <from> <to>: give extreme levels (index 0-99 in ext_*.json) decoys that fit the level, re-check, write redecoy_<from>.json
const fs = require('fs'); const G = require('./gen.js'); const { findShortcut } = require('./shortcut.js'); const { smartDecoys } = require('./smartdecoys.js');
const all = {}; for (const f of fs.readdirSync('.').filter(f => /^ext_\d+\.json$/.test(f))) Object.assign(all, JSON.parse(fs.readFileSync(f)));
const from = +process.argv[2], to = +process.argv[3], FILE = 'redecoy_' + from + '.json';
const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
let rs = 1; const rnd = () => { rs = (rs * 1103515245 + 12345) % 2147483648; return rs / 2147483648; };
for (let k = from; k <= to; k++) {
  if (out[k] || !all[k]) continue;
  const base = all[k].L; let done = null;
  for (let t = 0; t < 12 && !done; t++) {
    const L = JSON.parse(JSON.stringify(base)); L.inv = {}; L.sol.forEach(s => { L.inv[s[0]] = (L.inv[s[0]] || 0) + 1; });
    rs = 5000 + k * 97 + t; smartDecoys(L, 3, rnd);
    if (G.check(L, 900)) continue;
    let sc = null; for (let p = 0; p < 4 && !sc; p++) sc = findShortcut(L, 800);
    if (!sc) done = L;
  }
  if (!done) { console.log(k + 101, 'kept old decoys'); continue; }
  out[k] = { L: done, links: all[k].links }; fs.writeFileSync(FILE, JSON.stringify(out));
  console.log(k + 101, Object.entries(done.inv).map(([a, b]) => a + (b > 1 ? 'x' + b : '')).join(','));
}
