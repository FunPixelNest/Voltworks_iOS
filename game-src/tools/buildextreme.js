// node buildextreme.js -> extreme.js (levels 101-200, appended to LEVELS; every one checked: solvable, every part needed, no shortcut)
const fs = require('fs'); const { trimWires } = require('./trimwire.js'); const nbOf = require('./uniqall.js').nbFor();
const { TYPES } = require('./engine.js');
const all = {};
for (const f of fs.readdirSync('.').filter(f => /^ext_\d+\.json$/.test(f))) Object.assign(all, JSON.parse(fs.readFileSync(f)));
// decoys that fit the level (redecoy.js) replace the old random ones
for (const f of fs.readdirSync('.').filter(f => /^redecoy_\d+\.json$/.test(f))) Object.assign(all, JSON.parse(fs.readFileSync(f)));
const DIRW = ['right', 'down', 'left', 'up'];
const FLOW = { fan: 'wind', chargefan: 'wind', bulb: 'light', chargelight: 'a light beam', laser: 'a laser', kettle: 'falling water', steam: 'steam', steamfan: 'steam blown sideways by a fan', carry: 'a laser and a mirror a Carrier Bot drives into place', carryrecv: 'a laser and a laser feeder a Carrier Bot drives onto the next wire', carrywifi: 'a wireless signal carried away by a Carrier Bot (a receiver keeps its signal after it moves)', carryfood: 'food a Carrier Bot brings to a hamster wheel', rotmirror: 'a laser and a mirror a Rotating Tool turns the right way', rotcarry: 'a fan a Carrier Bot brings under a Rotating Tool', tele: 'a part a teleporter moves to the right square', carrycharge: 'a part that charges up on a Carrier Bot and keeps working after it is driven off the wire', botcharge: 'a part that charges up and keeps working after a robot moves it off the wire', wifi: 'wireless', music: 'music', air: 'wind', light: 'light', water: 'falling water', beam: 'a light beam' };
const A = ['Molten', 'Shadow', 'Quantum', 'Fractured', 'Thunder', 'Obsidian', 'Feral', 'Ion', 'Plasma', 'Venom', 'Arctic', 'Savage', 'Titan', 'Phantom', 'Volt', 'Cobalt', 'Inferno', 'Apex', 'Ghost', 'Omega'];
const N = ['Reactor', 'Overdrive', 'Labyrinth', 'Turbine', 'Dynamo', 'Gauntlet', 'Matrix', 'Cascade', 'Citadel', 'Vortex', 'Crucible', 'Nexus', 'Rift', 'Engine', 'Sentinel', 'Furnace', 'Spiral', 'Fortress', 'Breaker', 'Throne'];
const nameOf = k => A[k % 20] + ' ' + N[(k * 7 + 3 + Math.floor(k / 20) * 11) % 20];
const list = [];
for (const k of Object.keys(all).map(Number).sort((a, b) => a - b)) {
  const { L, links } = all[k];
  { const LL = all[k].L || all[k]; trimWires(LL, 1); const nb = nbOf(LL); if (nb && nb.length) LL.nb = nb; }
  const solTypes = L.sol.map(s => s[0]);
  let nudge = 'The power has to make ' + links.length + ' jumps to reach the target: ' + links.map(l => FLOW[l] || l).join(', then ') + '.';
  if (solTypes.includes('drill') || solTypes.includes('balldrop')) nudge += ' Something is blocking one of the paths: clear it first.';
  if (solTypes.includes('carrierbot')) nudge += ' A Carrier Bot carries whatever sits on top of it: look for a part, robot or snack that is in the wrong place.';
  if (solTypes.includes('rotator')) nudge += ' A Rotating Tool flips what is right above and below it, also anything that arrives there later.';
  if (solTypes.includes('tpsend')) nudge += ' A Teleporter Sender moves the part sitting on it to the square above the Teleporter Receiver.';
  if (solTypes.includes('spybot')) nudge += ' A Spy Bot turns into the robot standing next to it: find the switched-off robot on the board.';
  if (solTypes.includes('soundbot')) nudge += ' A Sound Bot only wakes up when a chime next to it plays, and a chime only plays when a fan blows on it.';
  if (solTypes.some(t => /bot$/.test(t))) nudge += ' A robot can move things for you: work out which path it should clear and where it has to start.';
  if (links.includes('carrycharge') || links.includes('botcharge')) nudge += ' A Charger Fan, Charger Flashlight or Battery Pack charges up while it has power, and keeps working after a robot moves it off the wire. Robots wait until it is fully charged.';
  if ((L.fixed || []).some(f => f[0] === 'cannon')) nudge += ' A cannon fires once it has power: a robot has to bring it onto a powered wire, facing the junk it should smash.';
  nudge += ' Every part in the tray is used.';
  const steps = L.sol.map(([t, x, y, d]) => {
    const r = TYPES[t].rot; let s = 'Put the ' + TYPES[t].name + ' at column ' + (x + 1) + ', row ' + (y + 1);
    if (r === '4' || r === 'lr') s += ', facing ' + DIRW[d];
    if (r === 'mirror') s += ', slanted ' + (d === 0 ? '/' : '\\');
    return s + '.';
  });
  steps.push('Tap the Power Box.');
  const teaser = 'The power has to make ' + links.length + ' jumps to reach the target. Every part in the tray is used.';
  list.push(Object.assign({}, L, { name: nameOf(k), hint: teaser, nudge, trick: '', steps, extreme: true }));
}
// no spare parts: the tray holds exactly the parts the solution uses
list.forEach(L => { const inv = {}; for (const s of L.sol) inv[s[0]] = (inv[s[0]] || 0) + 1; L.inv = inv; });
fs.writeFileSync('extreme.js', '// ===== extreme levels 101-' + (100 + list.length) + ' (built by makeextreme.js + buildextreme.js; each checked: solvable, every part needed, no fewer-part shortcut) =====\nconst EXTREME_LEVELS = ' + JSON.stringify(list) + ';\nif (typeof LEVELS !== \'undefined\' && typeof padLevel !== \'undefined\') EXTREME_LEVELS.forEach(L => { padLevel(L); LEVELS.push(L); });\nif (typeof module !== \'undefined\') module.exports = { EXTREME_LEVELS };\n');
const names = list.map(l => l.name); if (new Set(names).size !== names.length) throw new Error('duplicate level names');
console.log('extreme levels', list.length, 'missing:', [...Array(100).keys()].filter(i => !all[i]).join(',') || 'none');
