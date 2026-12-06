// Foto de uma página do projeto: node tools/foto.js src/galeria.html saida.png [t]
const { chromium } = require('playwright');
const path = require('path');
const { serve } = require('./serve');
(async () => {
  const [, , pagina, saida, t] = process.argv;
  const root = path.resolve(__dirname, '..');
  const srv = await serve(root);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.error('PAGEERROR', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/${pagina}`);
  await p.evaluate(() => window.READY);
  if (t) await p.evaluate((tt) => window.renderFrame(tt), parseFloat(t));
  await p.screenshot({ path: saida });
  await b.close(); srv.close();
})();
