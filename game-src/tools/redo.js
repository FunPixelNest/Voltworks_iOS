// node redo.js <c|e|d> <idx> [idx...]  -> rebuilds those levels (campaign / extreme / daily pool) around a Spy Bot or Sound Bot.
// The old level is kept as a fallback: if no new level is found after a few seeds, the old one goes back in.
const fs = require('fs'), cp = require('child_process');
const kind = process.argv[2], ids = process.argv.slice(3).map(Number);
const K = { c: ['camp', 'makecampaign.js'], e: ['ext', 'makeextreme.js'], d: ['daily', 'makedaily.js'] }[kind];
const re = new RegExp('^' + K[0] + '_\\d+\\.json$');
ids.forEach((i, n) => {
  let old = null;
  for (const f of fs.readdirSync('.').filter(f => re.test(f))) { const o = JSON.parse(fs.readFileSync(f)); if (o[i]) { old = o[i]; delete o[i]; fs.writeFileSync(f, JSON.stringify(o)); } }
  // MODE=auto keeps the old level's trick: a Spy Bot level stays a Spy Bot level, a Sound Bot level stays a Sound Bot level
  const oldSol = old ? (old.L || old).sol || [] : [];
  const auto = oldSol.some(s => s[0] === 'spybot') ? 'spy' : oldSol.some(s => s[0] === 'soundbot') ? 'sound' : '';
  const file = K[0] + '_' + i + '.json', want = process.env.MODE === 'rot' ? 'rot' : process.env.MODE === 'charge' ? 'charge' : process.env.MODE === 'cannon' ? 'cannon' : kind === 'd' ? '' : process.env.MODE === 'auto' ? auto : n % 2 === 0 ? 'spy' : 'sound';
  let got = false;
  const base = +(process.env.SEEDBASE || 71000);
  for (const off of [base, base + 1000, base + 2000]) {
    try { const out = cp.execFileSync('node', [K[1], i, i], { env: Object.assign({}, process.env, { WANT: want, SEEDOFF: off, LIMIT: 200000 }), encoding: 'utf8' }); process.stdout.write(want + ' ' + out); } catch (e) { console.log(i, 'error', String(e.message).slice(0, 80)); }
    try { got = !!JSON.parse(fs.readFileSync(file))[i]; } catch (e) { got = false; }
    if (got) break;
  }
  if (!got && old) { const o = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}; o[i] = old; fs.writeFileSync(file, JSON.stringify(o)); console.log(i, 'KEPT OLD'); }
});
