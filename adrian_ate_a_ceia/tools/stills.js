// Renderiza quadros avulsos: node tools/stills.js <pasta_saida> t1 t2 ...
const { chromium } = require('playwright');
const path = require('path');
const { serve } = require('./serve');
(async () => {
  const [, , outDir, ...ts] = process.argv;
  const root = path.resolve(__dirname, '..');
  const srv = await serve(root);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.error('PAGEERROR', e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/src/index.html`);
  await p.evaluate(() => window.READY);
  for (const t of ts) {
    await p.evaluate((tt) => window.renderFrame(tt), parseFloat(t));
    await p.screenshot({ path: path.join(outDir, `t${parseFloat(t).toFixed(2).padStart(6, '0')}.png`) });
  }
  console.log('duration', await p.evaluate(() => window.DURATION));
  await b.close(); srv.close();
})();
