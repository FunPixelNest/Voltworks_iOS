// node uniqall.js <part> <parts>: works out the no-build squares (unique.js) for every level and stores them in
// nb_<part>.json, keyed by the level's layout. Builders read every nb_*.json (nbFor) and attach .nb to each level.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const keyOf = L => crypto.createHash('md5').update(JSON.stringify([L.w, L.h, L.map, L.sol, L.fixed || []])).digest('hex').slice(0, 16);
function nbFor() { const all = {}; for (const f of fs.readdirSync(__dirname).filter(f => /^nb_\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)))) Object.assign(all, JSON.parse(fs.readFileSync(__dirname + '/' + f))); return L => { const r = all[keyOf(L)]; return r ? r.nb : null; }; }
function handLevels() {   // levels 1-25 before padding
  const src = fs.readFileSync(__dirname + '/levels.js', 'utf8').replace(/\nLEVELS\.forEach\(padLevel\);[^\n]*/, '').replace(/if \(typeof module[^\n]*/, '');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src + '\nthis.LEVELS = LEVELS;', ctx); return ctx.LEVELS.slice(0, 25);
}
function allLevels() {
  const { trimWires } = require('./trimwire.js'); const T = L => { trimWires(L, 1); return L; };
  const rd = re => { const a = {}; for (const f of fs.readdirSync(__dirname).filter(f => re.test(f))) Object.assign(a, JSON.parse(fs.readFileSync(__dirname + '/' + f))); return a; };
  const out = handLevels().map(L => L);
  for (const o of Object.values(rd(/^camp_\d+\.json$/))) out.push(T(o.L || o));
  for (const o of Object.values(rd(/^ext_\d+\.json$/))) out.push(T(o.L || o));
  for (const o of Object.values(rd(/^daily_\d+\.json$/))) out.push(T(o.L || o));
  return out;
}
module.exports = { keyOf, nbFor, handLevels, allLevels };
if (require.main === module) {
  const { blockAlternatives } = require('./unique.js');
  const part = +process.argv[2] || 0, parts = +process.argv[3] || 1, file = __dirname + '/nb_' + (process.env.NBPART || part) + '.json';
  const had = nbFor();
  const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  const levels = allLevels().filter((L, i) => i % parts === part);
  let n = 0, sq = 0, fail = 0; const t0 = Date.now();
  for (const L of levels) {
    const k = keyOf(L); if (done[k] || had(L)) continue;   // levels that already have no-build squares keep them
    const r = blockAlternatives(L);
    done[k] = r ? { nb: r.nb, turns: r.turns } : { nb: [], failed: true };
    if (!r) fail++; else sq += r.nb.length; n++;
    if (n % 10 === 0) { fs.writeFileSync(file, JSON.stringify(done)); console.log(n, 'levels', sq, 'squares', fail, 'failed', ((Date.now() - t0) / 1000 | 0) + 's'); }
  }
  fs.writeFileSync(file, JSON.stringify(done)); console.log('done', n, 'levels', sq, 'squares', fail, 'failed');
}
