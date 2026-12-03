// Servidor estático mínimo para o renderizador (fontes e imagens precisam de http://).
const http = require('http'), fs = require('fs'), path = require('path');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
exports.servir = (raiz) => new Promise((ok) => {
  const s = http.createServer((req, res) => {
    const p = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(raiz)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p).toLowerCase()] || 'application/octet-stream' }); res.end(d); });
  });
  s.listen(0, '127.0.0.1', () => ok(s));
});
