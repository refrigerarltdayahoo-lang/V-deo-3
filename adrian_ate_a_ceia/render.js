// Renderização quadro a quadro com o Chromium do Playwright.
// Uso: node render.js [--fps 30] [--workers 3] [--out frames] [--from t] [--to t]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { serve } = require('./tools/serve');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith('--') ? acc.concat([[v.slice(2), arr[i + 1]]]) : acc), []));
const FPS = +(args.fps || 30);
const WORKERS = +(args.workers || 3);
const OUT = path.resolve(args.out || 'build/frames');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(path.resolve(__dirname));
  const url = `http://127.0.0.1:${srv.address().port}/src/index.html`;
  const browser = await chromium.launch();
  const probe = await browser.newPage();
  await probe.goto(url);
  const DUR = await probe.evaluate(() => window.DURATION);
  await probe.close();
  const total = Math.round(DUR * FPS);
  const f0 = args.from ? Math.round(+args.from * FPS) : 0;
  const f1 = args.to ? Math.round(+args.to * FPS) : total;
  console.log(`duração ${DUR}s, quadros ${f0}..${f1 - 1} de ${total}, ${WORKERS} processos`);
  const t0 = Date.now();
  let done = 0;
  async function worker(w) {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => console.error('PAGEERROR', e.message));
    await page.goto(url);
    await page.evaluate(() => window.READY);
    for (let f = f0 + w; f < f1; f += WORKERS) {
      const file = path.join(OUT, `f${String(f).padStart(5, '0')}.png`);
      await page.evaluate((t) => window.renderFrame(t), f / FPS);
      await page.screenshot({ path: file, type: 'png' });
      done++;
      if (done % 150 === 0) {
        const el = (Date.now() - t0) / 1000;
        console.log(`${done}/${f1 - f0} quadros, ${el.toFixed(0)}s, ~${((el / done) * (f1 - f0 - done)).toFixed(0)}s restantes`);
      }
    }
    await page.close();
  }
  await Promise.all(Array.from({ length: WORKERS }, (_, w) => worker(w)));
  await browser.close();
  srv.close();
  console.log(`pronto em ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})();
