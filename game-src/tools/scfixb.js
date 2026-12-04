// node scfixb.js 77 ... : extremeaudit's trimmed view of ext level k; blocks fewer-part wins (never solution squares); writes nb_$NBOUT.json
const fs = require('fs'), E = require('./engine.js'), U = require('./uniqall.js'); const { search } = require('./circuitcheck.js');
const FILE = 'nb_' + process.env.NBOUT + '.json'; const out = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)) : {};
let a = {}; for (const f of fs.readdirSync('.').filter(f => /^ext_\d+\.json$/.test(f))) Object.assign(a, JSON.parse(fs.readFileSync(f)));
for (const k of process.argv.slice(2)) {
  const B = JSON.parse(JSON.stringify(a[k].L)); require('./trimwire.js').trimWires(B, 1); const key = U.keyOf(B);
  B.nb = (U.nbFor()(B) || []).slice(); B.inv = {}; for (const s of B.sol) B.inv[s[0]] = (B.inv[s[0]] || 0) + 1;
  const sol = new Set(B.sol.map(s => s[1] + ',' + s[2])); const added = []; let r, n = 0;
  while (n++ < 12) { r = search(B, { budget: 40000 }); if (!r.win) break; const c = r.win.filter(p => !sol.has(p.x + ',' + p.y)); if (!c.length) break; const p = c[c.length - 1]; B.nb.push([p.x, p.y]); added.push(p.t + '@' + p.x + ',' + p.y); }
  const ok = !r.win && E.verifySolution(B, B.sol); if (ok) { out[key] = { nb: B.nb, blocked: added }; fs.writeFileSync(FILE, JSON.stringify(out)); }
  console.log(k, B.name, ok ? 'OK +' + added.length + ' ' + added.join(' ') : 'STUCK');
}
