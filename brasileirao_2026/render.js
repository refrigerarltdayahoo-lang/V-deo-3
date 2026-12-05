// Render segmentado do documentário longo: um MP4 por capítulo, com cache e retomada.
//   node render.js --quadros "12.5,30,61" [--out build/teste]   quadros soltos em JPG (conferência)
//   node render.js [--workers 3] [--crf 18] [--so c05,c06]       segmentos em build/segmentos/<cap>.mp4
// Cada segmento guarda a impressão digital (planos do capítulo + código do motor + dados); se nada mudou,
// o segmento existente é reaproveitado. Um segmento interrompido nunca vira .mp4 (fica .tmp.mp4 e é refeito).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), crypto = require('crypto'), { spawn } = require('child_process');
const { servir } = require('./tools/servidor');
const a = {}; process.argv.slice(2).forEach((v, i, arr) => { if (v.startsWith('--')) a[v.slice(2)] = arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true; });
const RAIZ = __dirname;
const SEG = path.join(RAIZ, 'build', 'segmentos');

function carregarTL() {
  const s = fs.readFileSync(path.join(RAIZ, 'src', 'timeline.js'), 'utf8');
  const window = {}; eval(s); return window.TL;
}
function impressao(TL, cap) {
  const h = crypto.createHash('sha1');
  ['lib.js', 'lib2.js', 'cenas_a.js', 'cenas_b.js', 'cenas_c.js', 'main.js', 'dados.js', 'brasil.js'].forEach((f) => h.update(fs.readFileSync(path.join(RAIZ, 'src', f))));
  // planos que aparecem no capítulo (inclui o anterior por causa da transição cruzada)
  const ps = TL.planos.filter((p) => p.t1 >= cap.t0 - 0.5 && p.t0 <= cap.t1);
  h.update(JSON.stringify([cap, ps, TL.fps, TL.duracao > cap.t1 ? 0 : TL.duracao]));
  // fotos usadas (tamanho do arquivo basta para notar troca)
  const fotos = new Set(); ps.forEach((p) => { if (p.img) fotos.add(p.img); (p.fotos || []).forEach((f) => fotos.add(f)); });
  [...fotos].sort().forEach((f) => { try { h.update(f + fs.statSync(path.join(RAIZ, 'assets', 'fotos', f)).size); } catch (e) { h.update(f + 'faltando'); } });
  return h.digest('hex');
}

(async () => {
  const TL = carregarTL();
  if (a.impressoes) { console.log(JSON.stringify(Object.fromEntries(TL.capitulos.map((c) => [c.id, impressao(TL, c)])))); return; }
  const srv = await servir(RAIZ);
  const url = `http://127.0.0.1:${srv.address().port}/src/index.html`;
  const browser = await chromium.launch({ args: ['--disable-gpu-vsync', '--force-color-profile=srgb'] });
  const abrir = async () => {
    const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => console.error('ERRO NA PÁGINA:', e.message));
    pg.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
    await pg.goto(url); await pg.evaluate(() => window.READY);
    const falt = await pg.evaluate(() => window.FALTANDO);
    if (falt && falt.length) console.error('IMAGENS FALTANDO:', falt.join(', '));
    return pg;
  };
  if (a.quadros) {
    const out = path.resolve(a.out || 'build/teste'); fs.mkdirSync(out, { recursive: true });
    const pg = await abrir();
    for (const t of String(a.quadros).split(',').map(Number)) {
      await pg.evaluate((t) => window.renderFrame(t), t);
      const f = path.join(out, `t${t.toFixed(2).padStart(7, '0')}.jpg`);
      await pg.screenshot({ path: f, type: 'jpeg', quality: 90 });
      console.log(f);
    }
    await browser.close(); srv.close(); return;
  }
  fs.mkdirSync(SEG, { recursive: true });
  const FPS = TL.fps, CRF = String(a.crf || 18);
  const so = a.so ? String(a.so).split(',') : null;
  const fila = [];
  TL.capitulos.forEach((cap, i) => {
    if (so && !so.includes(cap.id)) return;
    const f0 = Math.round(cap.t0 * FPS);
    const f1 = i === TL.capitulos.length - 1 ? Math.round(TL.duracao * FPS) : Math.round(TL.capitulos[i + 1].t0 * FPS);
    const imp = impressao(TL, cap);
    const mp4 = path.join(SEG, `${cap.id}.mp4`), meta = path.join(SEG, `${cap.id}.json`);
    let ok = false;
    try { const m = JSON.parse(fs.readFileSync(meta, 'utf8')); ok = m.impressao === imp && m.f0 === f0 && m.f1 === f1 && fs.existsSync(mp4) && !a.refazer; } catch (e) { /* sem cache */ }
    if (ok) { console.log(`${cap.id}: em cache (${f1 - f0} quadros)`); return; }
    fila.push({ cap, f0, f1, imp, mp4, meta });
  });
  fila.sort((x, y) => (y.f1 - y.f0) - (x.f1 - x.f0)); // maiores primeiro (equilibra os processos)
  const tot = fila.reduce((s, q) => s + q.f1 - q.f0, 0);
  console.log(`${fila.length} segmentos para renderizar · ${tot} quadros · ${(tot / FPS / 60).toFixed(1)} min de vídeo`);
  const t0 = Date.now(); let feitos = 0, ultimo = 0;
  const WORKERS = +(a.workers || 3);
  await Promise.all(Array.from({ length: Math.min(WORKERS, fila.length) }, async () => {
    const pg = await abrir();
    while (fila.length) {
      const q = fila.shift();
      const tmp = q.mp4.replace(/\.mp4$/, '.tmp.mp4');
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
        '-vf', 'hqdn3d=1:1:5:5', '-c:v', 'libx264', '-preset', 'medium', '-tune', 'film', '-crf', CRF, '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), '-g', String(FPS * 2), '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
      const fim = new Promise((ok, erro) => ff.on('close', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg saiu com ${c} em ${q.cap.id}`)))));
      for (let f = q.f0; f < q.f1; f++) {
        await pg.evaluate((t) => window.renderFrame(t), f / FPS);
        const buf = await pg.screenshot({ type: 'jpeg', quality: 95 });
        if (!ff.stdin.write(buf)) await new Promise((ok) => ff.stdin.once('drain', ok));
        feitos++;
        if (Date.now() - ultimo > 60000) { ultimo = Date.now(); const s = (Date.now() - t0) / 1000; console.log(`${feitos}/${tot} quadros · ${(feitos / s).toFixed(1)} q/s · faltam ~${((tot - feitos) / (feitos / s) / 60).toFixed(0)} min`); }
      }
      ff.stdin.end();
      await fim;
      fs.renameSync(tmp, q.mp4);
      fs.writeFileSync(q.meta, JSON.stringify({ impressao: q.imp, f0: q.f0, f1: q.f1, quadros: q.f1 - q.f0, cap: q.cap.id }));
      console.log(`${q.cap.id}: pronto (${q.f1 - q.f0} quadros)`);
    }
    await pg.close();
  }));
  await browser.close(); srv.close();
  console.log(`pronto em ${((Date.now() - t0) / 60000).toFixed(1)} min`);
})().catch((e) => { console.error(e); process.exit(1); });
