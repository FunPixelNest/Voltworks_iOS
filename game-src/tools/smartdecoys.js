// Decoys that look useful: only parts that belong with this level's machines.
// - types already in the solution (an extra mirror, a second fan…)
// - partners of solution parts and of fixed receivers (generator→fan, solar→bulb, feeder→laser/mirror, steam detector→kettle/heater, wifi receiver→wifi sender)
// - a drill only if the solution drills or the board has blocks; a ball drop only if the solution drops a ball
const PART = { fan: ['chargefan', 'fan'], chargefan: ['fan'], laser: ['mirror', 'laser'], mirror: ['mirror', 'laser'], bulb: ['chargelight', 'bulb'], chargelight: ['bulb'],
  kettle: ['heater', 'kettle'], heater: ['kettle', 'heater'], wsender: ['wsender', 'wreceiver'], wreceiver: ['wsender'], drill: ['drill', 'pushbot'], balldrop: ['balldrop', 'helibot'],
  pushbot: ['pullbot', 'pushbot', 'helibot'], pullbot: ['pushbot', 'pullbot'], helibot: ['pullbot', 'helibot', 'pushbot'],
  spybot: ['spybot'], rotator: ['rotator', 'mirror'], tpsend: ['tprecv', 'tpsend'], tprecv: ['tpsend', 'tprecv'], soundbot: ['fan', 'chargefan', 'soundbot'], carrierbot: ['carrierbot', 'mirror'] };
const FIXED = { generator: ['fan', 'chargefan'], solar: ['bulb', 'mirror'], feeder: ['laser', 'mirror'], steamdet: ['kettle', 'heater'], wreceiver: ['wsender'], hamster: ['balldrop'], chime: ['balldrop'] };
function smartDecoys(L, n, rnd) {
  const sol = L.sol.map(s => s[0]), fixed = (L.fixed || []).map(f => f[0]);
  const hasBlocks = fixed.includes('block') || /#/.test(L.map.join(''));
  const pool = [];
  sol.forEach(t => { (PART[t] || []).forEach(p => pool.push(p, p)); pool.push(t); });   // weight partners of what's used
  fixed.forEach(t => (FIXED[t] || []).forEach(p => pool.push(p)));
  // Spy Bot levels: never hand out the real robot the Spy Bot has to copy (that would skip the trick). Sound Bot levels: no spare Push Bot.
  const REAL = ['pushbot', 'pullbot', 'helibot'];
  const noSpy = t => !sol.includes('spybot') || !REAL.includes(t) || sol.includes(t) && !fixed.includes(t);
  const noSnd = t => !sol.includes('soundbot') || t !== 'pushbot' || sol.includes('pushbot');
  const ok = pool.filter(t => (t !== 'drill' || sol.includes('drill') || hasBlocks) && (t !== 'balldrop' || sol.includes('balldrop')) && noSpy(t) && noSnd(t));
  if (!ok.length) return false;
  for (let i = 0; i < n; i++) { const t = ok[Math.floor(rnd() * ok.length)]; L.inv[t] = (L.inv[t] || 0) + 1; }
  return true;
}
module.exports = { smartDecoys };
