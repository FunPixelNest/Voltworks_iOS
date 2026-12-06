// node retrykept.js <worker> <workers>: retries the levels redoall kept old. First the same trick with new seeds,
// then any trick (MODE=auto). Logs to retrykept_<w>.json.
const fs = require('fs'), cp = require('child_process');
const W = +process.argv[2] || 0, WS = +process.argv[3] || 1, LOG = 'retrykept_' + W + '.json';
const done = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG)) : {};
const all = Object.assign({}, JSON.parse(fs.readFileSync('redoall_done_0.json')), JSON.parse(fs.readFileSync('redoall_done_1.json')));
const P = { c: 'camp', e: 'ext', d: 'daily' };
Object.keys(all).filter(k => all[k] === 'kept').forEach((id, n) => {
  if (n % WS !== W || done[id]) return;
  const k = id[0], i = +id.slice(1), f = P[k] + '_' + i + '.json';
  const o = JSON.parse(fs.readFileSync(f))[i], L = o.L || o, links = o.links ? o.links.map(l => typeof l === 'string' ? l : l.type) : [];
  const mode = links.some(t => t === 'carrycharge' || t === 'botcharge') ? 'charge' : (L.fixed || []).some(q => q[0] === 'cannon') ? 'cannon' : links.some(t => t.startsWith('rot')) ? 'rot' : 'auto';
  let res = 'kept';
  for (const [m, sb] of [[mode, 90000], ['auto', 95000], ['plain', 99000]]) {
    if (m === 'plain' && mode === 'auto') continue;
    const out = cp.execFileSync('node', ['redo.js', k, String(i)], { env: Object.assign({}, process.env, { MODE: m, SEEDBASE: String(sb + n * 100) }), encoding: 'utf8' });
    if (!/KEPT OLD/.test(out)) { res = 'new ' + m; break; }
  }
  done[id] = res; fs.writeFileSync(LOG, JSON.stringify(done)); console.log(id, mode, res);
});
console.log('retry worker', W, 'finished');
