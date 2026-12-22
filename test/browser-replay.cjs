// Replays a whole recorded game through the real interface.
// node test/browser-replay.cjs <mission> <tier> <seed> <drop> [screenshot dir]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [, , id, tier, seed, drop, out] = process.argv, root = path.resolve(__dirname, '..');
  const { newGame } = await import(root + '/src/core/game.js'), { playTurn } = await import(root + '/src/core/bot.js');
  const { G } = newGame({ mission: id, tier: +tier, drop: +drop, seed: +seed }), log = []; while (G.status === 'active' && G.turn < 45) playTurn(G, log);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.stack.slice(0, 400)));
  await p.goto(`file://${root}/play/index.html?dev`); await p.waitForFunction(() => window.__mp, null, { timeout: 20000 });
  await p.evaluate(({ id, tier, seed, drop }) => { __mp.stage.setQuality('low'); const c = __mp.stage.comp, r = c.render.bind(c); let k = 0; c.render = (d) => { if (k++ % 15 === 0) r(d); }; __mp.launch({ mission: id, tier, seed, drop }); Object.defineProperty(__mp.b, 'pace', { get: () => 60 }); }, { id, tier: +tier, seed: +seed, drop: +drop });
  await p.evaluate(() => __mp.b.ready); const t0 = Date.now(); let bad = null, n = 0;
  for (const a of log) { const ok = await p.evaluate((a) => __mp.b.do(a), a); n++; if (!ok) { bad = a; break; } if (Date.now() - t0 > 50000) { bad = 'time'; break; } }
  await p.waitForTimeout(1500); const r = await p.evaluate(() => ({ title: document.querySelector('.deb h1')?.textContent, figs: document.querySelectorAll('.ut').length }));
  if (out) await p.screenshot({ path: `${out}/end-${id}.png` });
  console.log(id, `tier ${tier}`, 'engine:', G.status, 'ui:', r.title, `actions ${n}/${log.length}`, `${((Date.now() - t0) / 1000).toFixed(0)}s`, bad ? JSON.stringify(bad) : '', [...new Set(errs)].slice(0, 5).join('\n  ')); await b.close();
})();
