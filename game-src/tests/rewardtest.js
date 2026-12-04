// Rewards: (1) many rewards unlocking at once show ONE summary popup, not a queue; (2) cloud sync restores rewards, daily results, play days and stats.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async (store) => { const p = await b.newPage({ viewport: { width: 412, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { try { localStorage.setItem('voltworks.acctAsked', '1'); localStorage.setItem('voltworks.tutDone', '1'); if (s) localStorage.setItem('voltworks.v1', s); } catch (e) { }
      // watch the reward popup from the very start: the game also checks rewards as it starts up
      window.__pops = []; document.addEventListener('DOMContentLoaded', () => { const el = document.querySelector('#awardPop'); new MutationObserver(() => { const t = el.textContent; if (t && el.classList.contains('show') && window.__pops[window.__pops.length - 1] !== t) window.__pops.push(t); }).observe(el, { attributes: true, childList: true, subtree: true }); }); }, store);
    await p.goto('file://' + __dirname + '/../voltworks_test.html'); await p.waitForTimeout(500);
    return p; };
  const many = { done: {}, st: {}, pts: {} }; for (let i = 0; i < 60; i++) { many.done[i] = 5; many.st[i] = 3; many.pts[i] = 2000; }

  // 1) restored progress with no rewards recorded: the first level load of the day must give one summary popup
  let p = await mk(JSON.stringify(many));
  await p.evaluate(() => window.__VWload(0)); await p.waitForTimeout(7000);
  let pops = await p.evaluate(() => window.__pops);
  const ok1 = pops.length === 1 && /\d+ REWARDS UNLOCKED/.test(pops[0]);
  console.log('burst ->', JSON.stringify(pops), ok1 ? 'OK' : 'PROBLEM');
  await p.close();

  // 2) one or two rewards still pop one by one with their names
  p = await mk(JSON.stringify({ done: { 0: 5 }, st: { 0: 1 }, pts: { 0: 100 } }));
  await p.evaluate(() => window.__VWload(1)); await p.waitForTimeout(3500);
  pops = await p.evaluate(() => window.__pops);
  const ok2 = pops.length >= 1 && pops.length <= 2 && pops.every(t => /REWARD UNLOCKED/.test(t) && !/REWARDS/.test(t));
  console.log('single ->', JSON.stringify(pops), ok2 ? 'OK' : 'PROBLEM');
  await p.close();

  // 3) sync merges rewards, dailies, days and stats from the account, and the restored rewards do not pop again
  p = await mk(null);
  const r = await p.evaluate(async (cloud) => {
    Cloud.user = () => ({ uid: 'u1', name: 'Tester', email: 't@example.com' }); Cloud.enabled = () => true; Cloud.getPerks = async () => ({});
    Cloud.myLevels = async () => []; Cloud.saveMyLevel = async () => { }; Cloud.loadProgressCloud = async () => cloud; Cloud.saveProgressCloud = async pr => { window.__saved = JSON.parse(JSON.stringify(pr)); };
    await window.__VWsync(true); const g = window.__VWprogress();
    return { awards: g.awards, daily: g.daily, best: g.dstreakBest, days: g.days, stats: g.stats, done: Object.keys(g.done).length, saved: !!(window.__saved && window.__saved.awards && window.__saved.awards.fifty) };
  }, Object.assign({}, many, { awards: { first: 111, ten: 222, fifty: 333, hat: 444, starlord: 555, pts10: 666, pts100: 777, gold: 888, brains: 999 }, daily: { '2026-11-10': { 0: { pts: 500, secs: 30, hints: 0, name: 'X' } } }, dstreakBest: 4, days: ['2026-11-09', '2026-11-10'], stats: { saved: 2 } }));
  const ok3 = r.done === 60 && r.awards && r.awards.fifty === 333 && r.awards.gold === 888 && r.daily['2026-11-10'][0].pts === 500 && r.best === 4 && r.days.includes('2026-11-09') && r.stats.saved === 2 && r.saved;
  console.log('sync merge ->', JSON.stringify({ awards: Object.keys(r.awards || {}).length, daily: Object.keys(r.daily || {}), best: r.best, days: r.days.length, stats: r.stats }), ok3 ? 'OK' : 'PROBLEM');
  await p.evaluate(() => window.__VWload(0)); await p.waitForTimeout(6000);
  pops = await p.evaluate(() => window.__pops);
  const ok4 = pops.length <= 1 && !pops.some(t => /Power Grid|Wired Up|First Spark|Gold Trophy/.test(t));
  console.log('after restore ->', JSON.stringify(pops), ok4 ? 'OK' : 'PROBLEM');
  await b.close();
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : (ok1 && ok2 && ok3 && ok4 ? 'no errors | ALL OK' : 'no errors | PROBLEMS'));
})();
