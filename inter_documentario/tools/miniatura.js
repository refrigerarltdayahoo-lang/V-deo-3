// Gera entrega/THUMBNAIL_INTER.png (1280x720) a partir de src/thumb.html
const { chromium } = require('playwright'); const path = require('path');
const { servir } = require('./servidor');
(async () => {
  const raiz = path.resolve(__dirname, '..'); const srv = await servir(raiz);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/src/thumb.html`);
  await p.waitForFunction(() => window.PRONTO === true);
  await p.screenshot({ path: path.join(raiz, 'build', 'thumb_1080.png') });
  await b.close(); srv.close();
})();
