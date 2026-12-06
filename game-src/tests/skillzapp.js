// Tests the Skillz app (CF_SKILLZ_ONLY=1 build) in the browser with a fake SkillzBridge plugin:
//   CF_SKILLZ_ONLY=1 python3 game-src/build.py && node game-src/tests/skillzapp.js [outdir]
// 1) first launch: the tutorial starts by itself, levels 1-3, then Skillz opens
// 2) Skillz opens the game for a match: 3 puzzles (Hard, Very hard, Expert), no ads or hints, score submitted
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || path.join(__dirname, '..', 'shots');
const fake = inMatch => () => {
  window.__skz = [];
  const L = {};
  window.Capacitor = { getPlatform: () => 'android', isNativePlatform: () => false, Plugins: { SkillzBridge: {
    addListener: (ev, fn) => { L[ev] = fn; return Promise.resolve({ remove() {} }); },
    getMatchInfo: () => Promise.resolve(window.__inMatch ? { enabled: true, inMatch: true, matchId: '777', isCash: true, entryCash: 1 } : { enabled: true, inMatch: false }),
    randomInt: () => Promise.resolve({ value: 123456789 }),
    launch: () => (window.__skz.push(['launch']), Promise.resolve()),
    updateScore: o => (window.__skz.push(['update', o.score]), Promise.resolve()),
    submitScore: o => (window.__skz.push(['submit', o.score]), Promise.resolve()),
    returnToSkillz: () => (window.__skz.push(['return']), Promise.resolve()),
    displayResults: o => (window.__skz.push(['display', o.score]), Promise.resolve()),
    abortMatch: () => (window.__skz.push(['abort']), Promise.resolve()),
  } } };
};
const solve = async p => {
  await p.evaluate(() => { const G = window.__VW, l = G.custom || LEVELS[G.li]; G.placed = []; l.sol.forEach((s, i) => G.placed.push({ uid: 900 + i, t: s[0], x: s[1], y: s[2], d: s[3] == null ? defaultDir(s[0]) : s[3], born: 0 })); window.__VWrebuild(); });
  await p.waitForTimeout(200); await p.evaluate(() => window.__VWpower());
};
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  let p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(fake());
  const url = 'file://' + path.join(__dirname, '..', 'voltworks_test.html');

  // ---- 1) first launch: tutorial, then Skillz ----
  await p.goto(url); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(out, 'skapp_1_home_first.png') });
  await p.waitForTimeout(1600);
  console.log('first launch', JSON.stringify(await p.evaluate(() => ({ screen: window.__VW.screen, level: window.__VW.li, coach: !document.querySelector('#coach').hidden, tabbar: getComputedStyle(document.querySelector('#tabbar')).display, hintBtn: getComputedStyle(document.querySelector('#hintBtn')).display, ads: document.body.classList.contains('ads') }))));
  await p.screenshot({ path: path.join(out, 'skapp_2_tutorial_coach.png') });
  // read the coach steps, check the hint step was swapped
  const steps = []; for (let i = 0; i < 12; i++) { const vis = await p.evaluate(() => !document.querySelector('#coach').hidden); if (!vis) break; steps.push(await p.textContent('#coachTitle')); await p.evaluate(() => document.querySelector('#coachNext').click()); await p.waitForTimeout(150); }
  console.log('coach steps', JSON.stringify(steps));
  await p.evaluate(() => document.querySelectorAll('.partPop, #partPop').forEach(e => e.hidden = true));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(out, 'skapp_3_tutorial_hand.png') });
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => document.querySelectorAll('#partPop').forEach(e => e.hidden = true));
    await solve(p);
    for (let t = 0; t < 30; t++) { if (await p.evaluate(() => !document.querySelector('#win').hidden)) break; await p.waitForTimeout(400); }
    const w = await p.evaluate(() => ({ li: window.__VW.li, win: !document.querySelector('#win').hidden, levelsBtn: getComputedStyle(document.querySelector('#winLevels')).display }));
    console.log('tutorial level', k + 1, JSON.stringify(w));
    if (k === 2) await p.screenshot({ path: path.join(out, 'skapp_4_tutorial_win.png') });
    await p.evaluate(() => document.querySelector('#winNext').click()); await p.waitForTimeout(700);
  }
  await p.waitForTimeout(1200);
  console.log('after tutorial', JSON.stringify(await p.evaluate(() => ({ screen: window.__VW.screen, calls: window.__skz, done: localStorage.getItem('cf.skTut'), sub: document.querySelector('#playSub').textContent }))));
  await p.screenshot({ path: path.join(out, 'skapp_5_home.png') });
  // Play now opens Skillz, How to play restarts the tutorial
  await p.evaluate(() => { window.__skz.length = 0; document.querySelector('#playBtn').click(); }); await p.waitForTimeout(300);
  console.log('play opens skillz', JSON.stringify(await p.evaluate(() => ({ calls: window.__skz, screen: window.__VW.screen }))));
  await p.evaluate(() => document.querySelector('#skHow').click()); await p.waitForTimeout(600);
  console.log('how to play', JSON.stringify(await p.evaluate(() => ({ screen: window.__VW.screen, li: window.__VW.li, coach: !document.querySelector('#coach').hidden }))));

  // ---- 1b) next launch: straight into Skillz ----
  await p.goto(url); await p.waitForTimeout(1500);
  console.log('relaunch opens skillz', JSON.stringify(await p.evaluate(() => ({ calls: window.__skz, screen: window.__VW.screen }))));

  // ---- 2) Skillz opens the game for a match ----
  await p.close();
  p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(fake()); await p.addInitScript(() => { window.__inMatch = true; });
  await p.goto(url); await p.waitForTimeout(1800);
  const info = await p.evaluate(() => ({ screen: window.__VW.screen, z: !!window.__VW.skillz, names: window.__VW.skillz && window.__VW.skillz.list.map(l => l.name + ' tier' + l.tier), hud: document.querySelector('.lvK').textContent, ads: document.body.classList.contains('ads'), coach: !document.querySelector('#coach').hidden }));
  console.log('match', JSON.stringify(info));
  await p.evaluate(() => document.querySelectorAll('#partPop').forEach(e => e.hidden = true));
  await p.screenshot({ path: path.join(out, 'skapp_6_match.png') });
  await p.evaluate(() => window.__VWpower()); await p.waitForTimeout(400); await p.evaluate(() => window.__VWpower()); await p.waitForTimeout(200);
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => document.querySelectorAll('#partPop').forEach(e => e.hidden = true));
    await solve(p);
    for (let t = 0; t < 40; t++) { const st = await p.evaluate(() => window.__VW.skillz ? window.__VW.skillz.solved : 99); if (st >= k + 1) break; await p.waitForTimeout(500); }
    console.log('after puzzle', k + 1, JSON.stringify(await p.evaluate(() => window.__VW.skillz ? { k: window.__VW.skillz.k, solved: window.__VW.skillz.solved, fails: window.__VW.skillz.fails } : 'ended')));
    await p.waitForTimeout(1000);
  }
  await p.waitForTimeout(2200);
  console.log('calls', JSON.stringify(await p.evaluate(() => window.__skz.filter(c => c[0] !== 'update'))));
  console.log('screen after', await p.evaluate(() => window.__VW.screen));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
