// Hints: a part on another square that still wins is left alone; a part on a square that does not work is the one the hint shows.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('voltworks.acctAsked', '1'); localStorage.setItem('voltworks.tutDone', '1'); localStorage.setItem('voltworks.v1', JSON.stringify({ done: Object.fromEntries([...Array(400).keys()].map(i => [i, 1])) })); } catch (e) { } });
  await p.goto('file://' + __dirname + '/../voltworks_test.html'); await p.waitForTimeout(500);
  let tested = 0, bad = 0;
  for (const li of [5, 12, 25, 30, 60, 110, 150, 230, 300, 380]) {
    await p.evaluate(i => window.__VWload(i), li); await p.waitForTimeout(150);
    const r = await p.evaluate(() => {
      const G = window.__VW, lv = LEVELS[G.li], dirOf = q => q[3] == null ? defaultDir(q[0]) : q[3];
      const base = lv.sol.map(q => ({ t: q[0], x: q[1], y: q[2], d: dirOf(q) }));
      const s0 = new Sim(lv, []);
      // find one part with another square that also wins (ignoring no-build marks)
      for (let i = 0; i < base.length; i++) for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
        if (s0.at(x, y) || base.some(q => q.x === x && q.y === y) || !s0.wire[s0.idx(x, y)]) continue;
        for (const d of partDirs(base[i].t)) {
          const lay = base.map((q, j) => j === i ? { t: q.t, x, y, d } : Object.assign({}, q));
          if (!layoutWins(lv, lay)) continue;
          // all parts placed, one on the other working square: the hint must say "all in place"
          G.placed = lay.map(q => Object.assign({}, q)); const h1 = window.__VWhint();
          // now leave a different part out: the hint must show that part, not the one on the other square
          const k = (i + 1) % base.length; G.placed = lay.filter((q, j) => j !== k).map(q => Object.assign({}, q)); const h2 = window.__VWhint();
          G.placed = [];
          return { alt: true, part: base[i].t, h1: h1.s, h2: h2.s && h2.s[0], want2: base[k].t, keep: h2.keep };
        }
      }
      return { alt: false };
    });
    if (!r.alt) { console.log('level', li + 1, 'no other working square'); continue; }
    tested++;
    const ok = r.h1 === null && r.h2 === r.want2;
    if (!ok) bad++;
    console.log('level', li + 1, r.part, 'on another square ->', ok ? 'OK' : 'PROBLEM ' + JSON.stringify(r));
  }
  console.log(tested, 'levels with another working square', bad ? bad + ' PROBLEMS' : 'all OK', errs.length ? errs.join(' | ') : 'no errors');
  await b.close();
})();
