// node buildcampaign.js -> campaign.js (replaces levels 26-100 with the harder generated ones)
const fs = require('fs'); const { trimWires } = require('./trimwire.js'); const nbOf = require('./uniqall.js').nbFor();
const { TYPES } = require('./engine.js');
const all = {};
for (const f of fs.readdirSync('.').filter(f => /^camp_\d+\.json$/.test(f))) Object.assign(all, JSON.parse(fs.readFileSync(f)));
const DIRW = ['right', 'down', 'left', 'up'];
const FLOW = { fan: 'wind', chargefan: 'wind', bulb: 'light', chargelight: 'a light beam', laser: 'a laser', kettle: 'falling water', steam: 'steam', steamfan: 'steam blown sideways by a fan', carry: 'a laser and a mirror a Carrier Bot drives into place', carryrecv: 'a laser and a laser feeder a Carrier Bot drives onto the next wire', carrywifi: 'a wireless signal carried away by a Carrier Bot (a receiver keeps its signal after it moves)', carryfood: 'food a Carrier Bot brings to a hamster wheel', rotmirror: 'a laser and a mirror a Rotating Tool turns the right way', rotcarry: 'a fan a Carrier Bot brings under a Rotating Tool', tele: 'a part a teleporter moves to the right square', carrycharge: 'a part that charges up on a Carrier Bot and keeps working after it is driven off the wire', botcharge: 'a part that charges up and keeps working after a robot moves it off the wire', wifi: 'wireless', music: 'music', air: 'wind', light: 'light', water: 'falling water', beam: 'a light beam' };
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
  list.push(Object.assign({}, L, { idx: k, hint: teaser, nudge, trick: '', steps, campaign2: true }));
}
// no spare parts: the tray holds exactly the parts the solution uses
list.forEach(L => { const inv = {}; for (const s of L.sol) inv[s[0]] = (inv[s[0]] || 0) + 1; L.inv = inv; });
fs.writeFileSync('campaign.js', '// ===== levels 26-100, rebuilt harder (makecampaign.js + buildcampaign.js; each checked: solvable, every part needed, no fewer-part shortcut, decoys that fit the level) =====\nconst CAMPAIGN_NEW = ' + JSON.stringify(list) + ';\nif (typeof LEVELS !== \'undefined\' && typeof padLevel !== \'undefined\') CAMPAIGN_NEW.forEach(L => { const k = L.idx; delete L.idx; padLevel(L); LEVELS[k] = L; });\nif (typeof module !== \'undefined\') module.exports = { CAMPAIGN_NEW };\n');
console.log('campaign levels', list.length, 'missing:', [...Array(75).keys()].map(i => i + 25).filter(i => !all[i]).map(i => i + 1).join(',') || 'none');
