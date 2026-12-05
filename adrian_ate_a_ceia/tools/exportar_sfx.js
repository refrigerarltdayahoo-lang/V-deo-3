// Exporta a lista de efeitos sonoros e os tempos-chave declarados nas cenas: node tools/exportar_sfx.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { serve } = require('./serve');
(async () => {
  const root = path.resolve(__dirname, '..');
  const srv = await serve(root);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:${srv.address().port}/src/index.html`);
  const dados = await p.evaluate(() => ({
    dur: TL.dur, sfx: window.SFX,
    chave: { ceia: Wd('L08', 0), apos_ceia: Wd('L09', 0), juntinhos: Wd('L15', 0), esfregao: Wd('L16', 0), zero: Wd('L21', 4), escolha: Wd('L22', 0), vo: Wd('L26', 0), nao: Wd('L27', 0) },
  }));
  fs.mkdirSync(path.join(root, 'build'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build', 'sfx.json'), JSON.stringify(dados, null, 1));
  console.log(`${dados.sfx.length} efeitos, duração ${dados.dur}s`);
  await b.close(); srv.close();
})();
