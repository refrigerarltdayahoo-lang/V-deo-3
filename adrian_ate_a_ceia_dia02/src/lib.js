// Utilitários: tempo, easing, aleatório com semente e construtores de SVG em texto.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const prog = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  elastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
};
// pop: 0 -> 1 com leve estouro, a partir de t0
const pop = (t, t0, d = 0.28) => (t < t0 ? 0 : E.back(prog(t, t0, t0 + d)));
// soco: pico rápido que decai (para punch-in de câmera)
const soco = (t, t0, d = 0.35) => (t < t0 ? 0 : Math.exp(-((t - t0) / d) * 3) * Math.min(1, (t - t0) / 0.04));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ruído suave determinístico (para tremidas e respiração)
function ruido(t, seed = 1) {
  return Math.sin(t * 7.13 + seed * 1.7) * 0.5 + Math.sin(t * 13.7 + seed * 3.1) * 0.3 + Math.sin(t * 23.3 + seed * 5.3) * 0.2;
}

const OL = '#1c1a24';          // contorno
const W = 10;                  // espessura padrão do contorno
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f2 = (n) => Math.round(n * 100) / 100;

const G = (inner, x = 0, y = 0, s = 1, r = 0, extra = '') =>
  `<g transform="translate(${f2(x)} ${f2(y)})${r ? ` rotate(${f2(r)})` : ''}${s !== 1 ? ` scale(${f2(s)})` : ''}" ${extra}>${inner}</g>`;
const Gs = (inner, x, y, sx, sy) => `<g transform="translate(${f2(x)} ${f2(y)}) scale(${f2(sx)} ${f2(sy)})">${inner}</g>`;
const op = (inner, o) => (o >= 0.999 ? inner : o <= 0.001 ? '' : `<g opacity="${f2(o)}">${inner}</g>`);

function P(d, fill = 'none', sw = W, stroke = OL, extra = '') {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
}
function C(x, y, r, fill, sw = W, stroke = OL, extra = '') {
  return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${fill}" stroke="${sw ? stroke : 'none'}" stroke-width="${sw}" ${extra}/>`;
}
function EL(x, y, rx, ry, fill, sw = W, stroke = OL, extra = '') {
  return `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="${fill}" stroke="${sw ? stroke : 'none'}" stroke-width="${sw}" ${extra}/>`;
}
function R(x, y, w, h, rx, fill, sw = W, stroke = OL, extra = '') {
  return `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" rx="${f2(rx)}" fill="${fill}" stroke="${sw ? stroke : 'none'}" stroke-width="${sw}" ${extra}/>`;
}
// membro grosso com contorno (duas passadas de traço)
function membro(pts, w, cor, sw = W) {
  const d = 'M' + pts.map((p) => `${f2(p[0])},${f2(p[1])}`).join(' L');
  return `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + sw * 2}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
// texto com contorno por fora (paint-order)
function T(x, y, s, o = {}) {
  const size = o.size || 60, fam = o.fam || 'Inter', wt = o.wt || 800, fill = o.fill || '#fff';
  const st = o.stroke === undefined ? OL : o.stroke, sw = o.sw === undefined ? size * 0.16 : o.sw;
  const anc = o.anchor || 'middle', ls = o.ls || 0, style = o.italic ? 'font-style:italic;' : '';
  return `<text x="${f2(x)}" y="${f2(y)}" font-family="${fam}" font-weight="${wt}" font-size="${size}" fill="${fill}" text-anchor="${anc}"` +
    ` letter-spacing="${ls}" style="${style}paint-order:stroke;" ${st ? `stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"` : ''} ${o.extra || ''}>${esc(s)}</text>`;
}
function estrela(x, y, r, fill, sw = 6, pontas = 5, rot = 0) {
  let d = '';
  for (let i = 0; i < pontas * 2; i++) {
    const a = (Math.PI * i) / pontas - Math.PI / 2 + rot, rr = i % 2 ? r * 0.45 : r;
    d += (i ? 'L' : 'M') + f2(x + Math.cos(a) * rr) + ',' + f2(y + Math.sin(a) * rr);
  }
  return P(d + 'Z', fill, sw);
}
function coracao(x, y, s, fill = '#ff4d6d', sw = 6) {
  return G(P('M0,30 C-40,0 -55,-30 -30,-45 C-15,-55 0,-45 0,-30 C0,-45 15,-55 30,-45 C55,-30 40,0 0,30 Z', fill, sw / s), x, y, s);
}
function brilho(x, y, r, fill = '#fff') {
  return P(`M${x},${y - r} Q${x + r * 0.18},${y - r * 0.18} ${x + r},${y} Q${x + r * 0.18},${y + r * 0.18} ${x},${y + r} Q${x - r * 0.18},${y + r * 0.18} ${x - r},${y} Q${x - r * 0.18},${y - r * 0.18} ${x},${y - r}Z`, fill, 0);
}
// raios de fundo (sunburst) para batidas cômicas
function raios(cx, cy, n, c1, c2, rot = 0, R0 = 2600) {
  let s = `<rect x="-400" y="-400" width="1880" height="2720" fill="${c1}"/>`;
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i * 2 * Math.PI) / n, a1 = a0 + Math.PI / n;
    s += `<path d="M${cx},${cy} L${f2(cx + Math.cos(a0) * R0)},${f2(cy + Math.sin(a0) * R0)} L${f2(cx + Math.cos(a1) * R0)},${f2(cy + Math.sin(a1) * R0)}Z" fill="${c2}"/>`;
  }
  return s;
}
// linhas de velocidade (mangá) ao redor do centro
function linhasVel(cx, cy, n, seed, cor = '#fff', o = 0.6, t = 0) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, r0 = 380 + r() * 260 + Math.sin(t * 20 + i) * 30, len = 500 + r() * 900, w = 6 + r() * 16;
    const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0, x1 = cx + Math.cos(a) * (r0 + len), y1 = cy + Math.sin(a) * (r0 + len);
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
    s += `<path d="M${f2(x0)},${f2(y0)} L${f2(x1 + nx)},${f2(y1 + ny)} L${f2(x1 - nx)},${f2(y1 - ny)}Z" fill="${cor}" opacity="${o}"/>`;
  }
  return s;
}
// etiqueta "do mundo" (rótulo com seta), estilo do reel de referência
function etiqueta(x, y, texto, o = {}) {
  const size = o.size || 46, padX = 26, w = texto.length * size * 0.62 + padX * 2, h = size * 1.55;
  const bg = o.bg || '#fff8e7', fg = o.fg || OL, r = o.rot || 0;
  let s = R(-w / 2, -h / 2, w, h, 18, bg, 8) + T(0, size * 0.36, texto, { size, fill: fg, stroke: null, wt: 800 });
  if (o.seta) {
    const [dx, dy] = o.seta; // seta a partir da borda, para (dx,dy) relativo
    const sx = Math.sign(dx) * Math.min(Math.abs(dx), w / 2) * 0.6, sy = dy > 0 ? h / 2 : -h / 2;
    s = P(`M${f2(sx)},${f2(sy)} Q${f2(dx * 0.5)},${f2(dy * 0.6)} ${f2(dx)},${f2(dy)}`, 'none', 9) +
      P(`M${f2(dx)},${f2(dy)} l${f2(-Math.sign(dx || 1) * 26)},${f2(-Math.sign(dy) * 6)} M${f2(dx)},${f2(dy)} l${f2(-Math.sign(dx || 1) * 6)},${f2(-Math.sign(dy) * 28)}`, 'none', 9) + s;
  }
  return G(s, x, y, o.s || 1, r);
}
// carimbo (texto inclinado com moldura)
function carimbo(x, y, texto, cor = '#d6334a', size = 70, rot = -10, s = 1) {
  const w = texto.length * size * 0.64 + 60, h = size * 1.5;
  return G(R(-w / 2, -h / 2, w, h, 14, 'rgba(255,255,255,0.0)', 9, cor) + R(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 8, 'none', 4, cor) +
    T(0, size * 0.36, texto, { size, fill: cor, stroke: null, wt: 800, ls: 2 }), x, y, s, rot);
}
