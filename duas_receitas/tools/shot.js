// Captura de uma página de teste: node tools/shot.js <arquivo.html relativo ao root> <saida.png> [root]
const { chromium } = require('playwright');
const path = require('path');
const { serve } = require('./serve');
(async () => {
  const [, , page, out, rootArg] = process.argv;
  const root = path.resolve(rootArg || path.join(__dirname, '..'));
  const srv = await serve(root);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.error('PAGEERROR', e.message));
  p.on('console', (m) => console.log('console:', m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/${page}`);
  await p.evaluate(() => window.READY || document.fonts.ready);
  await p.waitForTimeout(300);
  await p.screenshot({ path: out });
  await b.close(); srv.close();
})();
