// Gera entrega/MINIATURA_SIMPLES.png (1280x720) a partir de src/miniatura.html (desenhada em 1920x1080): a primeira
// miniatura do projeto, mantida como alternativa. A miniatura do YouTube agora sai de tools/miniaturas.js (versão escolhida).
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const { execFileSync } = require('child_process');
const { servir } = require('./servidor');
(async () => {
  const raiz = path.resolve(__dirname, '..'); const srv = await servir(raiz);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.error('ERRO NA PÁGINA:', e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/src/miniatura.html`);
  await p.waitForFunction(() => window.PRONTO === true, null, { timeout: 60000 });
  fs.mkdirSync(path.join(raiz, 'build'), { recursive: true }); fs.mkdirSync(path.join(raiz, 'entrega'), { recursive: true });
  const grande = path.join(raiz, 'build', 'miniatura_1080.png');
  await p.screenshot({ path: grande });
  await b.close(); srv.close();
  const final = path.join(raiz, 'entrega', 'MINIATURA_SIMPLES.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', grande, '-vf', 'scale=1280:720:flags=lanczos', final]);
  console.log('gravado', final);
})();
