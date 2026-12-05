// Gera as três miniaturas do YouTube: entrega/MINIATURA_V1.png, _V2.png, _V3.png (1280x720), a partir de
// src/miniaturas.html (desenhada em 2560x1440 e reduzida com lanczos). Também grava, em build/miniatura/,
// as reduções 320x180 e 168x94 (tamanhos em que a miniatura aparece no celular e na lista lateral).
// A versão de maior impacto (avaliação em entrega/MINIATURAS.md) também vira entrega/MINIATURA_YOUTUBE.png.
// Uso: node tools/miniaturas.js   (depois de python3 tools/miniaturas_preparar.py)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const { execFileSync } = require('child_process');
const { servir } = require('./servidor');
const ESCOLHIDA = 3; // V3: dois rostos grandes nas bordas, troféu no centro, título em cima (ver MINIATURAS.md)
(async () => {
  const raiz = path.resolve(__dirname, '..'); const srv = await servir(raiz);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2560, height: 1440 } });
  p.on('pageerror', (e) => console.error('ERRO NA PÁGINA:', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
  fs.mkdirSync(path.join(raiz, 'entrega'), { recursive: true }); fs.mkdirSync(path.join(raiz, 'build', 'miniatura'), { recursive: true });
  for (const v of [1, 2, 3]) {
    await p.goto(`http://127.0.0.1:${srv.address().port}/src/miniaturas.html?v=${v}`);
    await p.waitForFunction(() => window.PRONTO === true, null, { timeout: 60000 });
    const grande = path.join(raiz, 'build', 'miniatura', `v${v}_2560.png`);
    await p.screenshot({ path: grande });
    const final = path.join(raiz, 'entrega', `MINIATURA_V${v}.png`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', grande, '-vf', 'scale=1280:720:flags=lanczos', final]);
    for (const [w, h] of [[320, 180], [168, 94]]) {
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', grande, '-vf', `scale=${w}:${h}:flags=lanczos`, path.join(raiz, 'build', 'miniatura', `v${v}_${w}.png`)]);
    }
    console.log('gravado', final);
  }
  fs.copyFileSync(path.join(raiz, 'entrega', `MINIATURA_V${ESCOLHIDA}.png`), path.join(raiz, 'entrega', 'MINIATURA_YOUTUBE.png'));
  console.log(`MINIATURA_YOUTUBE.png = V${ESCOLHIDA}`);
  await b.close(); srv.close();
})();
