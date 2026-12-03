// Renderiza o documentário quadro a quadro no Chromium do Playwright.
// Uso: node render.js [--workers 4] [--out build/quadros] [--de s] [--ate s] [--quadros "12.5,30,61"] [--escala 0.5]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { servir } = require('./tools/servidor');
const a = {}; process.argv.slice(2).forEach((v, i, arr) => { if (v.startsWith('--')) a[v.slice(2)] = arr[i + 1]; });
const OUT = path.resolve(a.out || 'build/quadros');
const WORKERS = +(a.workers || 4);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await servir(path.resolve(__dirname));
  const url = `http://127.0.0.1:${srv.address().port}/src/index.html`;
  const browser = await chromium.launch({ args: ['--disable-gpu-vsync', '--force-color-profile=srgb'] });
  const escala = +(a.escala || 1);
  const abrir = async () => {
    const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: escala });
    pg.on('pageerror', (e) => console.error('ERRO NA PÁGINA:', e.message));
    pg.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
    await pg.goto(url); await pg.evaluate(() => window.READY);
    const falt = await pg.evaluate(() => window.FALTANDO);
    if (falt && falt.length) console.error('IMAGENS FALTANDO:', falt.join(', '));
    return pg;
  };
  const p0 = await abrir();
  const DUR = await p0.evaluate(() => window.DURATION);
  const FPS = 30;
  if (a.quadros) {
    for (const t of a.quadros.split(',').map(Number)) {
      await p0.evaluate((t) => window.renderFrame(t), t);
      const f = path.join(OUT, `t${t.toFixed(2).padStart(7, '0')}.jpg`);
      await p0.screenshot({ path: f, type: 'jpeg', quality: 90 });
      console.log(f);
    }
    await browser.close(); srv.close(); return;
  }
  await p0.close();
  const f0 = Math.round((+a.de || 0) * FPS), f1 = Math.min(Math.round(DUR * FPS), a.ate ? Math.round(+a.ate * FPS) : Infinity);
  const tot = f1 - f0, bloco = Math.ceil(tot / WORKERS);
  console.log(`duração ${DUR}s · quadros ${f0}..${f1 - 1} (${tot}) · ${WORKERS} processos`);
  const t0 = Date.now(); let feitos = 0;
  await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
    const pg = await abrir();
    for (let f = f0 + w * bloco; f < Math.min(f1, f0 + (w + 1) * bloco); f++) {
      const arq = path.join(OUT, `f${String(f).padStart(5, '0')}.jpg`);
      if (fs.existsSync(arq) && !a.refazer) { feitos++; continue; }
      await pg.evaluate((t) => window.renderFrame(t), f / FPS);
      await pg.screenshot({ path: arq, type: 'jpeg', quality: 93 });
      if (++feitos % 300 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${feitos}/${tot} quadros · ${s.toFixed(0)}s · faltam ~${(s / feitos * (tot - feitos)).toFixed(0)}s`); }
    }
    await pg.close();
  }));
  await browser.close(); srv.close();
  console.log(`pronto em ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})();
