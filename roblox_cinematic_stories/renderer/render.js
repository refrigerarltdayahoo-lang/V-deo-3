#!/usr/bin/env node
// Executor do renderer: serve a pasta, abre N Chromium headless (WebGL por SwiftShader na CPU)
// e captura os quadros. Cada worker renderiza um trecho e grava um MP4 (sem áudio) com o ffmpeg;
// no fim os trechos são juntados sem recodificar. Também junta os registros (eventos e validação).
//
//   node render.js --storyboard build/storyboard.json --saida build/video.mp4 [--workers 3] [--de 0 --ate 10]
//   node render.js --storyboard build/storyboard.json --quadros 1.5,10,22.3 --pasta build/quadros
//   node render.js --pagina teste.html --quadros 0 --pasta /tmp/x          (páginas de teste)
'use strict';
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

function args() {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; }
  return o;
}
const A = args();
const RAIZ = __dirname;
const TIPOS = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };

function servidor(extra) {
  return new Promise((ok) => {
    const s = http.createServer((q, r) => {
      let url = decodeURIComponent(q.url.split('?')[0]);
      let arq = url.startsWith('/__sb/') ? path.join(extra, url.slice(6)) : path.join(RAIZ, url);
      if (!arq.startsWith(RAIZ) && !(extra && arq.startsWith(extra))) { r.writeHead(403); r.end(); return; }
      fs.readFile(arq, (e, d) => {
        if (e) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d);
      });
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}

async function abrir(navegador, porta, pagina, sb, w, h) {
  const p = await navegador.newPage({ viewport: { width: Math.min(w, 1080), height: Math.min(h, 1920) } });
  const erros = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('[rcs]')) console.error('  [página]', m.text()); });
  p.on('pageerror', (e) => { erros.push(e.message); console.error('  [erro na página]', e.message); });
  const q = sb ? `?sb=/__sb/${encodeURIComponent(path.basename(sb))}` : '';
  await p.goto(`http://127.0.0.1:${porta}/${pagina}${q}`);
  await p.waitForFunction('window.pronto === true || window.erroFatal', null, { timeout: 180000 });
  const fatal = await p.evaluate('window.erroFatal || null');
  if (fatal) throw new Error('falha ao preparar a cena: ' + fatal);
  return { p, erros };
}

const lancar = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] });

async function quadros(lista, pasta, pagina, sb) {
  fs.mkdirSync(pasta, { recursive: true });
  const srv = await servidor(sb ? path.dirname(path.resolve(sb)) : null);
  const nav = await lancar();
  const meta = sb ? JSON.parse(fs.readFileSync(sb, 'utf8')).meta : { largura: 1080, altura: 1920 };
  const { p } = await abrir(nav, srv.address().port, pagina, sb, meta.largura, meta.altura);
  const saidas = [];
  for (const t of lista) {
    const r = await p.evaluate((t) => window.quadroEm(t, 'image/png'), t);
    const arq = path.join(pasta, `quadro_${String(t.toFixed(2)).replace('.', '_')}.png`);
    fs.writeFileSync(arq, Buffer.from(r.dados.split(',')[1], 'base64'));
    if (r.relatorio) fs.writeFileSync(arq.replace('.png', '.json'), JSON.stringify(r.relatorio, null, 1));
    saidas.push(arq); console.log(arq, `(${r.ms.toFixed(0)} ms)`);
  }
  await nav.close(); srv.close();
  return saidas;
}

async function video() {
  const sb = path.resolve(A.storyboard);
  const S = JSON.parse(fs.readFileSync(sb, 'utf8'));
  const fps = S.meta.fps, total = Math.round(S.meta.duracao * fps);
  const de = A.de ? Math.round(parseFloat(A.de) * fps) : 0;
  const ate = A.ate ? Math.min(total, Math.round(parseFloat(A.ate) * fps)) : total;
  const nW = Math.max(1, parseInt(A.workers || '3', 10));
  const saida = path.resolve(A.saida);
  const tmp = saida + '.partes'; fs.mkdirSync(tmp, { recursive: true });
  const srv = await servidor(path.dirname(sb));
  const porta = srv.address().port;
  // trechos intercalados em blocos para equilibrar a carga (cenas pesadas não caem num worker só)
  const bloco = Math.max(15, Math.ceil((ate - de) / (nW * 4)));
  const trechos = [];
  for (let a = de; a < ate; a += bloco) trechos.push([a, Math.min(ate, a + bloco)]);
  let feitos = 0; const t0 = Date.now();
  const eventos = [], validacao = [];
  const fila = trechos.map((x, i) => ({ i, a: x[0], b: x[1] }));
  async function worker(wid) {
    const nav = await lancar();
    const { p } = await abrir(nav, porta, 'index.html', sb, S.meta.largura, S.meta.altura);
    while (fila.length) {
      const tr = fila.shift();
      const arq = path.join(tmp, `parte_${String(tr.i).padStart(4, '0')}.mp4`);
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', A.preset || 'medium', '-crf', A.crf || '17', '-tune', 'animation', '-pix_fmt', 'yuv420p',
        '-profile:v', 'high', '-r', String(fps), arq], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let f = tr.a; f < tr.b; f++) {
        const r = await p.evaluate((f) => window.quadro(f), f);
        const buf = Buffer.from(r.dados.split(',')[1], 'base64');
        if (!ff.stdin.write(buf)) await new Promise((ok) => ff.stdin.once('drain', ok));
        if (r.eventos) eventos.push(...r.eventos);
        if (r.validacao) validacao.push(...r.validacao);
        feitos++;
        if (feitos % 15 === 0) {
          const el = (Date.now() - t0) / 1000, falta = el / feitos * ((ate - de) - feitos);
          process.stderr.write(`\r  renderizando ${feitos}/${ate - de} quadros (${(feitos / el).toFixed(2)} q/s, faltam ~${Math.ceil(falta / 60)} min)   `);
        }
      }
      ff.stdin.end(); await new Promise((ok) => ff.on('close', ok));
    }
    await nav.close();
  }
  await Promise.all(Array.from({ length: nW }, (_, i) => worker(i)));
  process.stderr.write('\n');
  srv.close();
  const lista = path.join(tmp, 'lista.txt');
  fs.writeFileSync(lista, trechos.map((_, i) => `file 'parte_${String(i).padStart(4, '0')}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', saida]);
  eventos.sort((a, b) => a.t - b.t);
  fs.writeFileSync(saida.replace(/\.mp4$/, '') + '_eventos.json', JSON.stringify(eventos, null, 0));
  fs.writeFileSync(saida.replace(/\.mp4$/, '') + '_validacao.json', JSON.stringify(validacao, null, 0));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(saida);
}

async function catalogo(arq) {
  const srv = await servidor(null); const nav = await lancar();
  const { p } = await abrir(nav, srv.address().port, 'index.html', null, 1080, 1920);
  const c = await p.evaluate(() => window.catalogo());
  fs.writeFileSync(arq, JSON.stringify(c, null, 1)); await nav.close(); srv.close(); console.log(arq);
}

(async () => {
  try {
    if (A.catalogo) await catalogo(path.resolve(A.catalogo));
    else if (A.quadros) await quadros(String(A.quadros).split(',').map(Number), path.resolve(A.pasta || 'quadros'), A.pagina || 'index.html', A.storyboard ? path.resolve(A.storyboard) : null);
    else await video();
  } catch (e) { console.error('erro:', e.message); process.exit(1); }
})();
