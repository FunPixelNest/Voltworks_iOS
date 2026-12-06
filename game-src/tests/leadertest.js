// Leaderboard: the second visit (and every visit after the background prefetch) draws rows at once, even when the server is slow.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    try { localStorage.setItem('voltworks.acctAsked', '1'); localStorage.setItem('voltworks.tutDone', '1'); } catch (e) { }
    const real = window.fetch;
    window.fetch = (url, o) => {
      if (/runQuery/.test(String(url))) {   // a slow server: 3 seconds
        const rows = [1, 2, 3].map(k => ({ document: { name: 'x/leaderboard/u' + k, fields: { name: { stringValue: 'Player ' + k }, score: { integerValue: String(1000 * (4 - k)) } } } }));
        return new Promise(r => setTimeout(() => r(new Response(JSON.stringify(rows), { status: 200 })), 3000));
      }
      return real(url, o);
    };
  });
  await p.goto('file://' + __dirname + '/../voltworks_test.html'); await p.waitForTimeout(400);
  const rowsAfter = async ms => { await p.waitForTimeout(ms); return p.evaluate(() => document.querySelectorAll('#leaderList .lbRow').length); };
  // wait for the start-up prefetch (2.5 s + 3 s server)
  await p.waitForTimeout(6500);
  await p.evaluate(() => document.querySelector('#title') && window.__VW && (window.__VW.screen = 'title'));
  await p.evaluate(() => { const btn = [...document.querySelectorAll('button')].find(b => /leader/i.test(b.id || '') || /Leaderboard/i.test(b.textContent)); btn && btn.click(); });
  const n = await rowsAfter(150);
  console.log('rows shown 0.15 s after opening:', n, n >= 3 ? 'OK' : 'PROBLEM');
  console.log(errs.length ? errs.join(' | ') : 'no errors');
  await b.close();
})();
