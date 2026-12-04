// Plays a whole Skillz cash match in the browser with a fake SkillzBridge plugin:
// node tests/skillztest.js [outdir]
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || path.join(__dirname, '..', 'shots');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__VWnoIntro = true; window.__skz = [];
    const L = {};
    window.Capacitor = { Plugins: { SkillzBridge: {
      addListener: (ev, fn) => { L[ev] = fn; return Promise.resolve({ remove() {} }); },
      getMatchInfo: () => Promise.resolve({ enabled: true, inMatch: true, matchId: '777', isCash: true, entryCash: 1 }),
      randomInt: () => Promise.resolve({ value: 123456789 }),
      launch: () => (window.__skz.push(['launch']), Promise.resolve()),
      updateScore: o => (window.__skz.push(['update', o.score]), Promise.resolve()),
      submitScore: o => (window.__skz.push(['submit', o.score]), Promise.resolve()),
      returnToSkillz: () => (window.__skz.push(['return']), Promise.resolve()),
      displayResults: o => (window.__skz.push(['display', o.score]), Promise.resolve()),
      abortMatch: () => (window.__skz.push(['abort']), Promise.resolve()),
    } } };
  });
  await p.goto('file://' + path.join(__dirname, '..', 'voltworks_test.html')); await p.waitForTimeout(1500);
  const info = await p.evaluate(() => ({ screen: window.__VW.screen, z: !!window.__VW.skillz, names: window.__VW.skillz && window.__VW.skillz.list.map(l => l.name + ' t' + l.tier), hud: document.querySelector('.lvK').textContent, num: document.querySelector('#lvlNum').textContent, banner: document.body.classList.contains('ads') }));
  console.log('match', JSON.stringify(info));
  await p.screenshot({ path: path.join(out, 'skz_play.png') });
  // hint is blocked
  await p.evaluate(() => document.querySelector('#hintBtn').click()); await p.waitForTimeout(200);
  console.log('hint toast:', await p.textContent('#toast'));
  // one failed power-on on puzzle 1
  await p.evaluate(() => window.__VWpower()); await p.waitForTimeout(400); await p.evaluate(() => window.__VWpower()); await p.waitForTimeout(200);
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => { const G = window.__VW; G.placed = []; G.custom.sol.forEach((s, i) => G.placed.push({ uid: 900 + i, t: s[0], x: s[1], y: s[2], d: s[3] == null ? defaultDir(s[0]) : s[3], born: 0 })); window.__VWrebuild(); });
    await p.waitForTimeout(200); await p.evaluate(() => window.__VWpower());
    const want = k + 1;
    for (let t = 0; t < 40; t++) { const st = await p.evaluate(() => window.__VW.skillz ? window.__VW.skillz.solved : 99); if (st >= want) break; await p.waitForTimeout(500); }
    console.log('after puzzle', k + 1, await p.evaluate(() => window.__VW.skillz ? { k: window.__VW.skillz.k, solved: window.__VW.skillz.solved, fails: window.__VW.skillz.fails } : 'ended'));
    await p.waitForTimeout(1000);
  }
  await p.waitForTimeout(2000);
  console.log('calls', JSON.stringify(await p.evaluate(() => window.__skz)));
  console.log('screen after', await p.evaluate(() => window.__VW.screen), 'cash button shown', await p.evaluate(() => !document.querySelector('#skillzBtn').hidden));
  // same seed gives the same puzzles every time
  console.log('deterministic', await p.evaluate(() => JSON.stringify(SKILLZ.pickPuzzles(123456789, DAILY_POOL).map(l => l.poolIndex)) === JSON.stringify(SKILLZ.pickPuzzles(123456789, DAILY_POOL).map(l => l.poolIndex))));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
