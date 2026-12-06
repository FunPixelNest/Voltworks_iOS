// node builddaily.js -> dailies.js (DAILY_POOL: 400 bundled daily challenges (300 daily + the 100 extreme levels), grouped by weekday difficulty)
const fs = require('fs'); const { trimWires } = require('./trimwire.js'); const nbOf = require('./uniqall.js').nbFor();
const { TYPES } = require('./engine.js');
const all = {};
for (const f of fs.readdirSync('.').filter(f => /^daily_\d+\.json$/.test(f))) Object.assign(all, JSON.parse(fs.readFileSync(f)));
const DIRW = ['right', 'down', 'left', 'up'];
const FLOW = { fan: 'wind', chargefan: 'wind', bulb: 'light', chargelight: 'a light beam', laser: 'a laser', kettle: 'falling water', steam: 'steam', steamfan: 'steam blown sideways by a fan', carry: 'a laser and a mirror a Carrier Bot drives into place', carryrecv: 'a laser and a laser feeder a Carrier Bot drives onto the next wire', carrywifi: 'a wireless signal carried away by a Carrier Bot (a receiver keeps its signal after it moves)', carryfood: 'food a Carrier Bot brings to a hamster wheel', rotmirror: 'a laser and a mirror a Rotating Tool turns the right way', rotcarry: 'a fan a Carrier Bot brings under a Rotating Tool', tele: 'a part a teleporter moves to the right square', carrycharge: 'a part that charges up on a Carrier Bot and keeps working after it is driven off the wire', botcharge: 'a part that charges up and keeps working after a robot moves it off the wire', wifi: 'wireless', music: 'music', air: 'wind', light: 'light', water: 'falling water', beam: 'a light beam' };
const exactTray = sol => { const inv = {}; for (const s of sol) inv[s[0]] = (inv[s[0]] || 0) + 1; return inv; };
const pool = [], meta = [];
// extreme levels (main levels 101-200) join the pool as entries 300-399: fewest parts go to Wednesday, most to the weekend
const ext = {}; for (const f of fs.readdirSync('.').filter(f => /^ext_\d+\.json$/.test(f))) Object.assign(ext, JSON.parse(fs.readFileSync(f)));
const EXT_TIERS = [[2, 20], [3, 25], [4, 25], [5, 30]], extKeys = Object.keys(ext).map(Number).sort((a, b) => (ext[a].L.sol.length - ext[b].L.sol.length) || (a - b));
{ let n = 0; for (const [t, c] of EXT_TIERS) for (let j = 0; j < c && n < extKeys.length; j++, n++) ext[extKeys[n]].tier = t; }
const EXT0 = 100000;   // keys for extreme entries, after every daily key
Object.keys(ext).map(Number).sort((a, b) => a - b).forEach(k => { all[EXT0 + k] = { L: JSON.parse(JSON.stringify(ext[k].L)), links: ext[k].links, tier: ext[k].tier, extreme: true }; });
for (const k of Object.keys(all).map(Number).sort((a, b) => a - b)) {
  const { L, links, tier } = all[k];
  { const LL = all[k].L || all[k]; trimWires(LL, 1); const nb = nbOf(LL); if (nb && nb.length) LL.nb = nb; }
  const solTypes = L.sol.map(s => s[0]);
  let nudge = 'The power has to make ' + links.length + ' jumps to reach the target: ' + links.map(l => FLOW[l] || l).join(', then ') + '.';
  if (solTypes.includes('drill') || solTypes.includes('balldrop')) nudge += ' Something is blocking one of the paths: clear it first.';
  if (solTypes.includes('carrierbot')) nudge += ' A Carrier Bot carries whatever sits on top of it: look for a part, robot or snack that is in the wrong place.';
  if (solTypes.includes('rotator')) nudge += ' A Rotating Tool flips what is right above and below it, also anything that arrives there later.';
  if (solTypes.includes('tpsend')) nudge += ' A Teleporter Sender moves the part sitting on it to the square above the Teleporter Receiver.';
  if (solTypes.includes('spybot')) nudge += ' A Spy Bot turns into the robot standing next to it: find the switched-off robot on the board.';
  if (solTypes.includes('soundbot')) nudge += ' A Sound Bot only wakes up when a chime next to it plays, and a chime only plays when a fan blows on it.';
  if (links.includes('carrycharge') || links.includes('botcharge')) nudge += ' A Charger Fan, Charger Flashlight or Battery Pack charges up while it has power, and keeps working after a robot moves it off the wire. Robots wait until it is fully charged.';
  if ((L.fixed || []).some(f => f[0] === 'cannon')) nudge += ' A cannon fires once it has power: a robot has to bring it onto a powered wire, facing the junk it should smash.';
  const steps = L.sol.map(([t, x, y, d]) => {
    const r = TYPES[t].rot; let s = 'Put the ' + TYPES[t].name + ' at column ' + (x + 1) + ', row ' + (y + 1);
    if (r === '4' || r === 'lr') s += ', facing ' + DIRW[d];
    if (r === 'mirror') s += ', slanted ' + (d === 0 ? '/' : '\\');
    return s + '.';
  });
  steps.push('Tap the Power Box.');
  // first hint: only the number of jumps (the full chain is the second hint); the tray holds only the parts the solution uses
  const teaser = 'The power has to make ' + links.length + ' jumps to reach the target. Every part in the tray is used.';
  pool.push(Object.assign({}, L, { hint: teaser, nudge, trick: '', steps, tier, daily: true }));
  meta.push({ k, tier, full: !!all[k].full, extreme: !!all[k].extreme, parts: L.sol.length });
}
const tiers = [0, 1, 2, 3, 4, 5].map(t => pool.map((l, i) => l.tier === t ? i : -1).filter(i => i >= 0));
// pool entries 100+ are also main-game levels 201-400: normal boards first (easiest tier first, fewest parts first), then the full-size boards
const mainIdx = meta.map((m, i) => Object.assign({ i }, m)).filter(m => m.k >= 100 && !m.extreme)
  .sort((a, b) => (a.full - b.full) || (a.tier - b.tier) || (a.parts - b.parts) || (a.k - b.k)).map(m => m.i);
// keep main levels 201-400 where players already know them: a rebuilt level can change its part count, which would
// shift every level after it. tools/main_order.json is the shipped order (pool indices); new entries go at the end.
{ const f = __dirname + '/main_order.json', f2 = 'main_order.json', src = fs.existsSync(f) ? f : fs.existsSync(f2) ? f2 : null;
  if (src) { const keep = JSON.parse(fs.readFileSync(src)).filter(i => mainIdx.includes(i)); const rest = mainIdx.filter(i => !keep.includes(i)); mainIdx.splice(0, mainIdx.length, ...keep, ...rest); } }
const MAIN = '\nconst DAILY_MAIN_IDX = ' + JSON.stringify(mainIdx) + ';\n' +
  "if (typeof LEVELS !== 'undefined' && typeof padLevel !== 'undefined') DAILY_MAIN_IDX.forEach(k => { const L = JSON.parse(JSON.stringify(DAILY_POOL[k])); delete L.daily; delete L.tier; padLevel(L); LEVELS.push(L); });";
// no spare parts: the tray holds exactly the parts the solution uses
pool.forEach(L => { const inv = {}; for (const s of L.sol) inv[s[0]] = (inv[s[0]] || 0) + 1; L.inv = inv; });
fs.writeFileSync('dailies.js', '// ===== bundled daily challenges (built by makedaily.js + builddaily.js, every one checked: solvable, every part needed, no shortcut) =====\nconst DAILY_POOL = ' + JSON.stringify(pool) + ';\nconst DAILY_TIER_IDX = ' + JSON.stringify(tiers) + ';' + MAIN + '\nif (typeof module !== \'undefined\') module.exports = { DAILY_POOL, DAILY_TIER_IDX, DAILY_MAIN_IDX };\n');
console.log('daily pool', pool.length, 'per tier', tiers.map(t => t.length).join(' '), '| main levels added', mainIdx.length, '| full boards', meta.filter(m => m.full).length);
