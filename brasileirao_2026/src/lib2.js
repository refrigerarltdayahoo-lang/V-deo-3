// Módulo de documentário esportivo longo: extensões do motor (identidade por clube, escudos, fundos
// animados com profundidade, campo em perspectiva, partículas, painéis, retratos, rodapé de fontes).
'use strict';
const DADOS = window.DADOS;
const nf = (n) => Number(n).toLocaleString('pt-BR');
const corDe = (sig) => (TIMES[sig] ? TIMES[sig].c1 : (DADOS.estrangeiros[sig] || [0, '#888'])[1]);
const nomeDe = (sig) => (TIMES[sig] ? TIMES[sig].nome : (DADOS.estrangeiros[sig] || [sig])[0]);
// cor de destaque legível sobre fundo escuro (clubes de preto e branco usam a cor de destaque)
function corViva(sig) {
  const t = TIMES[sig];
  if (!t) return corDe(sig);
  const h = t.c1.replace('#', ''); const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // cor principal escura demais para texto e barras sobre o fundo escuro (preto, grená, verde-escuro): usa o destaque
  return l < 45 || Math.max(r, g, b) < 150 ? t.acc : t.c1;
}
function rgba(hex, a) {
  const h = hex.replace('#', ''); const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// escudo pelo banco de escudos: proporção original, nunca esticado nem recolorido; um halo claro atrás
// deixa visíveis escudos com contorno preto sobre o fundo escuro. Sem escudo (clube estrangeiro): só o nome.
function escudo(ctx, sig, x, y, h, o = {}) {
  const t = TIMES[sig];
  const im = t && IMG[t.escudo];
  if (!im) { placaNome(ctx, sig, x, y, h, o); return; }
  const s = h / im.height;
  let w = im.width * s, hh = h;
  if (w > h * 1.25) { const k = h * 1.25 / w; w *= k; hh *= k; }
  ctx.save();
  if (o.a !== undefined) ctx.globalAlpha *= o.a;
  if (!o.semHalo) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, h * 0.75);
    g.addColorStop(0, 'rgba(255,255,255,0.20)'); g.addColorStop(0.55, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - h, y - h, 2 * h, 2 * h);
  }
  if (o.sombra !== false) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = h * 0.12; ctx.shadowOffsetY = h * 0.04; }
  ctx.drawImage(im, x - w / 2, y - hh / 2, w, hh);
  ctx.restore();
}
function medidaPlaca(ctx, sig, h, o = {}) {
  const nome = nomeDe(sig).toUpperCase();
  const razao = o.razao || 1.45; // largura máxima do nome em relação à altura
  let tam = Math.max(16, h * 0.3);
  const lt0 = larguraTexto(ctx, nome, { tam, peso: 900, esp: 1 });
  if (lt0 > h * razao) tam *= h * razao / lt0;
  return { nome, tam, w: Math.max(h * 1.1, larguraTexto(ctx, nome, { tam, peso: 900, esp: 1 }) + h * 0.4) };
}
// largura que escudo() ocupa (escudo na proporção original ou placa do nome), para alinhar o que vem ao lado
function larguraEscudo(ctx, sig, h, o = {}) {
  const t = TIMES[sig], im = t && IMG[t.escudo];
  if (!im) return medidaPlaca(ctx, sig, h, o).w;
  return Math.min(im.width * h / im.height, h * 1.25);
}
function placaNome(ctx, sig, x, y, h, o = {}) {
  // clube sem escudo no banco (estrangeiro): placa com o nome e a cor, sem inventar escudo
  const { nome, tam, w } = medidaPlaca(ctx, sig, h, o);
  const hh = h * 0.62;
  ctx.save();
  if (o.a !== undefined) ctx.globalAlpha *= o.a;
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = h * 0.1; ctx.shadowOffsetY = h * 0.03;
  ret(ctx, x - w / 2, y - hh / 2, w, hh, Math.max(6, h * 0.06), 'rgba(22,26,34,0.95)');
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = corDe(sig); ctx.fillRect(x - w / 2, y + hh / 2 - Math.max(4, h * 0.05), w, Math.max(4, h * 0.05));
  texto(ctx, nome, x, y + tam * 0.34, { tam, peso: 900, al: 'center', esp: 1 });
  ctx.restore();
}
const temEscudo = (sig) => !!(TIMES[sig] && IMG[TIMES[sig].escudo]);

// ----------------------------------------------------------------------------- fundos com profundidade
// três camadas que se movem em velocidades diferentes (paralaxe): brilho de refletores, linhas de campo
// em perspectiva e poeira de luz. Cor do clube quando há.
function fundo(ctx, t, sig, o = {}) {
  const c1 = sig ? corViva(sig) : (o.cor || COR.acc);
  ctx.fillStyle = '#07090D'; ctx.fillRect(0, 0, W, H);
  const gx = W * (0.25 + 0.08 * Math.sin(t * 0.13)), gy = H * (0.2 + 0.05 * Math.cos(t * 0.11));
  let g = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * 0.75);
  g.addColorStop(0, rgba(c1, 0.34)); g.addColorStop(0.5, rgba(c1, 0.08)); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const hx = W * (0.85 - 0.06 * Math.sin(t * 0.09)), hy = H * 0.95;
  g = ctx.createRadialGradient(hx, hy, 0, hx, hy, W * 0.6);
  g.addColorStop(0, 'rgba(120,150,200,0.13)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!o.semCampo) campo3d(ctx, t, { alpha: o.campo || 0.16, cor: '#FFFFFF' });
  particulas(ctx, t, { n: o.n || 46, cor: o.corP || '#FFFFFF', seed: o.seed || 3, alpha: 0.5 });
}

// campo de futebol em perspectiva (câmera baixa que desliza devagar)
function campo3d(ctx, t, o = {}) {
  const hor = H * (o.hor || 0.56), foco = W * 0.62;
  const cx = W / 2 + Math.sin(t * 0.08) * 120;
  const camZ = (t * (o.vel || 0.9)) % 10;
  const P = (x, z) => { const k = foco / (z + 2.2); return [cx + x * k, hor + 360 * k * 0.42 / 1.0]; };
  ctx.save(); ctx.globalAlpha = o.alpha || 0.15; ctx.strokeStyle = o.cor || '#FFF'; ctx.lineWidth = 1.6;
  // linhas longitudinais
  for (let x = -6; x <= 6; x += 1.5) {
    ctx.beginPath();
    for (let z = 0.2; z <= 30; z += 1.5) { const [px, py] = P(x, z); if (z === 0.2) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
  }
  // faixas transversais que passam pela câmera
  for (let i = 0; i < 14; i++) {
    const z = i * 2.2 - camZ * 0.22 * 10 % 2.2 + 0.4;
    if (z < 0.25) continue;
    const [x0, y0] = P(-6, z), [x1] = P(6, z);
    ctx.globalAlpha = (o.alpha || 0.15) * clamp(1 - z / 30);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
  }
  // círculo central em perspectiva
  const [ccx, ccy] = P(0, 6 - (camZ * 0.22 * 10 % 2.2));
  ctx.globalAlpha = (o.alpha || 0.15) * 0.8;
  ctx.beginPath(); ctx.ellipse(ccx, ccy, 230, 34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // névoa no horizonte
  const g = ctx.createLinearGradient(0, hor - 140, 0, hor + 60);
  g.addColorStop(0, 'rgba(7,9,13,0)'); g.addColorStop(0.6, 'rgba(7,9,13,0.55)'); g.addColorStop(1, 'rgba(7,9,13,0)');
  ctx.fillStyle = g; ctx.fillRect(0, hor - 140, W, 200);
}

// poeira de luz (bokeh) com paralaxe
const _PART = {};
function particulas(ctx, t, o = {}) {
  const n = o.n || 40, seed = o.seed || 1;
  if (!_PART[seed + '_' + n]) {
    const r = rng(seed * 97 + n); _PART[seed + '_' + n] = Array.from({ length: n }, () => [r(), r(), 0.3 + r() * 1.7, r() * 6.28, 0.3 + r()]);
  }
  ctx.save();
  for (const [x, y, z, f, v] of _PART[seed + '_' + n]) {
    const px = ((x * W + t * 14 * z * v) % (W + 80)) - 40;
    const py = ((y * H - t * 9 * z + 2000 * H) % H);
    const a = (o.alpha || 0.5) * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 0.8 * v + f))) * (z / 2);
    ctx.globalAlpha = clamp(a);
    ctx.fillStyle = o.cor || '#FFF';
    ctx.beginPath(); ctx.arc(px, py, 1.2 + z * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// confete com física simples (só em comemoração de título)
function confete(ctx, lt, cores, n = 140, seed = 5) {
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x0 = r() * W, v = 160 + r() * 260, f = r() * 6.28, cor = cores[i % cores.length], s = 6 + r() * 10, d = r() * 1.2;
    const tt = lt - d; if (tt < 0) continue;
    const y = -40 + v * tt + 30 * tt * tt;
    if (y > H + 40) continue;
    const x = x0 + Math.sin(tt * 2 + f) * 50;
    ctx.save(); ctx.translate(x, y); ctx.rotate(tt * 3 + f); ctx.fillStyle = cor; ctx.globalAlpha = 0.85;
    ctx.fillRect(-s / 2, -s / 4, s, s / 2); ctx.restore();
  }
  ctx.restore();
}

// painel de vidro escuro
function painel(ctx, x, y, w, h, o = {}) {
  ctx.save();
  if (o.a !== undefined) ctx.globalAlpha *= o.a;
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
  ret(ctx, x, y, w, h, o.r || 18, o.fundo || 'rgba(16,19,25,0.86)');
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, o.r || 18); ctx.stroke();
  if (o.cor) { ctx.fillStyle = o.cor; ctx.beginPath(); ctx.roundRect(x, y, o.barra || 8, h, [o.r || 18, 0, 0, o.r || 18]); ctx.fill(); }
  ctx.restore();
}

// título de cena (canto superior esquerdo) com tarja na cor do clube
function tituloCena(ctx, s, sub, a, cor) {
  ctx.save(); ctx.globalAlpha = a;
  const x = 110, y = 150;
  ctx.fillStyle = cor || COR.ambar; ctx.fillRect(x, y - 52, 10 * eOut(a) + 2, 64);
  texto(ctx, s.toUpperCase(), x + 30 - 20 * (1 - eOut(a)), y, { tam: 62, peso: 900, esp: 1, sombra: 12 });
  if (sub) texto(ctx, sub, x + 32, y + 46, { tam: 28, peso: 500, fam: 'Inter', cor: '#B9C0CB' });
  ctx.restore();
}

// rodapé com as fontes de um dado
function fontes(ctx, ids, a, extra) {
  const dom = [...new Set((ids || []).map((k) => DADOS.fontes[k] || k))];
  const s = (extra ? extra + ' · ' : '') + (dom.length ? 'Fonte: ' + dom.join(', ') : '');
  if (!s) return;
  fonteRodape(ctx, s, 0.8 * a, H - 40);
}

// retrato: corta a foto priorizando o rosto (terço de cima), com moldura e cor do clube
function retrato(ctx, nome, x, y, w, h, u, o = {}) {
  const c = graduada(nome, o.grade || 'natural');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, o.r || 20); ctx.clip();
  if (!c) { ctx.fillStyle = COR.painel; ctx.fillRect(x, y, w, h); ctx.restore(); return; }
  const z = lerp(1.04, 1.12, eIO(u));
  const s = Math.max(w / c.width, h / c.height) * z;
  const dw = c.width * s, dh = c.height * s;
  const fy = o.fy !== undefined ? o.fy : 0.28;
  let dx = x + w / 2 - dw * (o.fx || 0.5), dy = y + h * 0.42 - dh * fy;
  dx = Math.min(x, Math.max(x + w - dw, dx)); dy = Math.min(y, Math.max(y + h - dh, dy));
  ctx.drawImage(c, dx, dy, dw, dh);
  const g = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
  g.addColorStop(0, 'rgba(6,7,10,0)'); g.addColorStop(1, 'rgba(6,7,10,0.85)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = o.cor || 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, o.r || 20); ctx.stroke(); ctx.restore();
}

// foto com a cor do clube (duotone suave), cacheada
function gradeClube(sig) {
  const k = 'clube_' + sig;
  if (!GRADES[k]) GRADES[k] = { f: 'grayscale(0.55) contrast(1.15) brightness(0.72)', tint: [rgba(corViva(sig), 0.42), 'soft-light'], dark: 0.28 };
  return k;
}

function creditoSeFoto(ctx, img, a) { if (img) creditoFoto(ctx, img, a); }

// número que conta até o valor
function contar(v, u) { return Math.round(v * eOut(u)); }

// barra de progresso fina (indica avanço dentro de uma cena longa)
function barraTempo(ctx, u, cor) {
  ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = cor || COR.ambar; ctx.fillRect(0, H - 6, W * clamp(u), 6); ctx.restore();
}

// rótulo de PROJEÇÃO (sempre visível no capítulo de 2027 quando o conteúdo é análise nossa)
function seloProjecao(ctx, a) { seloSimulacao(ctx, W - 560, 60, a, 'PROJEÇÃO · ANÁLISE NOSSA'); }

// 3D leve: gira um cartão em torno do eixo Y desenhando-o numa camada e aplicando escala horizontal + sombra
function cartao3d(ctx, ang, cx, cy, desenho) {
  const k = Math.cos(ang);
  ctx.save(); ctx.translate(cx, cy); ctx.transform(k, Math.sin(ang) * 0.12, 0, 1, 0, 0);
  desenho(ctx); ctx.restore();
}

// foto de outro ano (pelo registro do Commons): a data aparece sobre a própria foto, no canto inferior esquerdo
function etiquetaAno(c, img, x, y, o = {}) {
  const ano = (DADOS.anos_fotos || {})[img], ctx = (DADOS.contexto_fotos || {})[img];
  if (!ano || (ano === '2026' && !ctx)) return;
  const tam = o.tam || 20, rot = `foto de ${ano}${ctx ? ', ' + ctx : ''}`, lw = larguraTexto(c, rot, { tam, peso: 600, fam: 'Inter' }) + tam;
  c.save(); if (o.a !== undefined) c.globalAlpha *= o.a;
  ret(c, x, y - tam * 1.5, lw, tam * 1.5, 6, 'rgba(7,9,13,0.78)');
  texto(c, rot, x + tam / 2, y - tam * 0.42, { tam, peso: 600, fam: 'Inter', cor: '#D5DAE2' });
  c.restore();
}
