// =====================================================================
// SKILLZ (real-money / cash tournaments)
// The JS side of the Skillz integration. It is the same on Android and iOS, the way SkillzCrossPlatform
// is in Unity: the game only talks to window.SKILLZ, and SKILLZ talks to the native "SkillzBridge"
// Capacitor plugin (Android: android/app/src/skillz/java/.../SkillzBridgePlugin.java,
// iOS: ios/App/App/SkillzBridgePlugin.swift).
// In builds without Skillz (the Google Play build, the browser preview) the plugin is missing and
// SKILLZ.available() is false, so the game behaves exactly as before.
// =====================================================================
const SKILLZ_CONFIG = {
  puzzles: 3,            // puzzles per match
  timeLimit: 300,        // seconds for the whole match (5 minutes: these are the game's hardest puzzles)
  perSolve: 1000,        // points for each solved puzzle
  perSecondLeft: 10,     // time bonus: points per second left, only when every puzzle is solved
  perFail: 50,           // minus points for each power-on that didn't solve the puzzle
  // one puzzle from each of these daily-pool tiers, easiest first: 3 = Hard (70 puzzles), 4 = Very hard (75),
  // 5 = Expert (the "Extreme" dailies, 110 puzzles)
  tiers: [3, 4, 5],
  tierNames: { 3: 'Hard', 4: 'Very hard', 5: 'Expert' },
};
const SKILLZ = (function () {
  const plugin = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SkillzBridge) || null;
  let onMatch = null, current = null, enabled = false;
  // mulberry32: a tiny seeded PRNG. Skillz gives every player in a match the same seed, so everyone gets the same 3 puzzles.
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // the same seed always gives the same puzzles, in the same order, on every device and platform
  function pickPuzzles(seed, pool) {
    const r = rng(seed), out = [];
    for (const tier of SKILLZ_CONFIG.tiers.slice(0, SKILLZ_CONFIG.puzzles)) {
      const c = pool.map((l, i) => [l, i]).filter(([l]) => l.tier === tier);
      const [l, i] = c[Math.floor(r() * c.length)];
      out.push(Object.assign(JSON.parse(JSON.stringify(l)), { poolIndex: i }));
    }
    return out;
  }
  function score(solved, fails, secondsLeft) {
    const C = SKILLZ_CONFIG;
    const bonus = solved >= C.puzzles ? Math.max(0, Math.floor(secondsLeft)) * C.perSecondLeft : 0;
    return Math.max(0, solved * C.perSolve + bonus - fails * C.perFail);
  }
  async function begin(info) {
    if (!info || !info.inMatch) return;
    if (current && current.matchId === info.matchId) return;   // the same match can be reported twice on iOS
    current = info;
    // ONE call to the Skillz random generator per match (Skillz asks for a single random sequence);
    // everything else comes from the seeded PRNG above
    let seed = info.seed;
    if (seed == null) { const r = await plugin().randomInt({ min: 0, max: 2147483646 }); seed = r.value; }
    current.seed = seed;
    if (onMatch) onMatch(current);
  }
  return {
    available: () => enabled,
    config: SKILLZ_CONFIG, pickPuzzles, score,
    match: () => current,
    // the game calls this once at start-up: startMatch(info) starts a match, onEnabled(info) says Skillz is there
    // (info.inMatch is true when Skillz opened the game for a match).
    // The plugin reports enabled=false when Skillz isn't set up (iOS without Skillz.framework or a Game ID).
    init(startMatch, onEnabled) {
      onMatch = startMatch;
      const p = plugin(); if (!p) return;
      // iOS: Skillz calls tournamentWillBegin while the game is already open, so it arrives as an event
      p.addListener('matchWillBegin', info => begin(Object.assign({ inMatch: true }, info)));
      // Android: Skillz opens the game activity for the match, so the match is waiting when the game loads
      p.getMatchInfo().then(info => { if (info && info.enabled === false) return; enabled = true; if (onEnabled) onEnabled(info || {}); return begin(info); }).catch(() => {});
    },
    launch() { const p = plugin(); return p ? p.launch() : Promise.resolve(); },
    updateScore(s) { const p = plugin(); if (p && current) p.updateScore({ score: s }).catch(() => {}); },
    // submit the final score, then go back to Skillz. If submitting fails, fall back to
    // displayTournamentResultsWithScore, which also reports the score and opens the results screen.
    async finish(s) {
      const p = plugin(); if (!p || !current) return;
      try { await p.submitScore({ score: s }); await p.returnToSkillz(); }
      catch (e) { await p.displayResults({ score: s }).catch(() => {}); }
      current = null;
    },
    async abort() { const p = plugin(); if (!p || !current) return; await p.abortMatch().catch(() => {}); current = null; },
  };
})();
