// node redoall.js <worker> <workers>: rebuilds every generated level from scratch (campaign 25-99, extreme 0-99,
// daily 0-299), keeping each level's trick (charged part, cannon, rotator, spy/sound bot). Resumable: finished
// levels are listed in redoall_done_<worker>.json. Each level must also pass circuitcheck (now inside the makers).
const fs = require('fs'), cp = require('child_process');
const W = +process.argv[2] || 0, WS = +process.argv[3] || 1, DONE = 'redoall_done_' + W + '.json';
const done = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE)) : {};
const ids = []; for (let i = 25; i <= 99; i++) ids.push(['c', i]); for (let i = 0; i < 100; i++) ids.push(['e', i]); for (let i = 0; i < 300; i++) ids.push(['d', i]);
const P = { c: 'camp', e: 'ext', d: 'daily' };
ids.forEach(([k, i], n) => {
  if (n % WS !== W || done[k + i]) return;
  const f = P[k] + '_' + i + '.json'; let old = null; try { const o = JSON.parse(fs.readFileSync(f))[i]; old = o; } catch (e) {}
  const L = old ? (old.L || old) : null, links = old && old.links ? old.links.map(l => typeof l === 'string' ? l : l.type) : [];
  const mode = links.some(t => t === 'carrycharge' || t === 'botcharge') ? 'charge' : L && (L.fixed || []).some(f => f[0] === 'cannon') ? 'cannon' : links.some(t => t.startsWith('rot')) ? 'rot' : 'auto';
  const t0 = Date.now();
  let out = ''; try { out = cp.execFileSync('node', ['redo.js', k, String(i)], { env: Object.assign({}, process.env, { MODE: mode, SEEDBASE: String(40000 + (n % 7) * 3000) }), encoding: 'utf8' }); } catch (e) { out = 'error ' + String(e.message).slice(0, 80); }
  const kept = /KEPT OLD/.test(out);
  done[k + i] = kept ? 'kept' : 'new'; fs.writeFileSync(DONE, JSON.stringify(done));
  console.log(k, i, mode, kept ? 'KEPT OLD' : 'new', ((Date.now() - t0) / 1000 | 0) + 's');
});
console.log('worker', W, 'finished');
