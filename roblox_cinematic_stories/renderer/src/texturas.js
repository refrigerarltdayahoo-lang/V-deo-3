// Texturas procedurais (canvas 2D): dão o acabamento "de jogo" sem arquivo externo nem licença.
// Cada textura é gerada uma vez (cache) com semente fixa: igual em todos os workers.
import * as THREE from 'three';

const cache = new Map();
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function canvasTex(w, h, desenhar, { repetir = false, srgb = true, rep = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  desenhar(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (rep) t.repeat.set(rep, rep);
  return t;
}
function memo(nome, fazer) { if (!cache.has(nome)) cache.set(nome, fazer()); return cache.get(nome); }

// variação de brilho em tons de cinza claro: multiplica a cor do material (map * color)
function ruidoBase(g, w, h, r, forca = 18, base = 236, pontos = 0.6) {
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, w, h);
  const n = Math.round(w * h * pontos / 40);
  for (let i = 0; i < n; i++) {
    const v = base + (r() - 0.5) * forca * 2;
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
  }
}

export const plastico = () => memo('plastico', () => canvasTex(128, 128, (g, w, h) => ruidoBase(g, w, h, rnd(1), 7, 246, 0.5), { repetir: true }));

export const tecido = () => memo('tecido', () => canvasTex(128, 128, (g, w, h) => {
  const r = rnd(2); ruidoBase(g, w, h, r, 10, 238, 0.4);
  g.globalAlpha = 0.08; g.fillStyle = '#000';
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
  for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h);
}, { repetir: true }));

export const trico = () => memo('trico', () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h);
  const r = rnd(3);
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    const v = 200 + r() * 40;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.ellipse(x + 2.5, y + 4, 2.2, 4, 0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(x + 5.5, y + 4, 2.2, 4, -0.5, 0, Math.PI * 2); g.fill();
  }
}, { repetir: true, rep: 3 }));

export const jeans = () => memo('jeans', () => canvasTex(128, 128, (g, w, h) => {
  const r = rnd(4); ruidoBase(g, w, h, r, 14, 230, 0.8);
  g.globalAlpha = 0.12; g.strokeStyle = '#000';
  for (let i = -h; i < w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
}, { repetir: true }));

export const madeira = (tabuas = 6) => memo('madeira' + tabuas, () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(5); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  const th = h / tabuas;
  for (let i = 0; i < tabuas; i++) {
    const v = 200 + r() * 45; g.fillStyle = `rgb(${v},${v - 4},${v - 8})`; g.fillRect(0, i * th, w, th);
    g.globalAlpha = 0.18; g.strokeStyle = '#3a2a1a';
    for (let k = 0; k < 7; k++) { const y = i * th + r() * th; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + k) * 2); g.stroke(); }
    g.globalAlpha = 0.5; g.fillStyle = '#2a1c10'; g.fillRect(0, i * th, w, 2); g.globalAlpha = 1;
  }
}, { repetir: true }));

export const assoalho = () => memo('assoalho', () => canvasTex(512, 512, (g, w, h) => {
  const r = rnd(6); const linhas = 8, th = h / linhas;
  for (let i = 0; i < linhas; i++) {
    let x = -r() * 200;
    while (x < w) {
      const comp = 160 + r() * 200; const v = 190 + r() * 55;
      g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.78})`; g.fillRect(x, i * th, comp, th);
      g.globalAlpha = 0.16; g.strokeStyle = '#4a2c12';
      for (let k = 0; k < 5; k++) { const y = i * th + 4 + r() * (th - 8); g.beginPath(); g.moveTo(x, y); for (let xx = x; xx <= x + comp; xx += 20) g.lineTo(xx, y + Math.sin(xx * 0.04 + k * 2) * 1.5); g.stroke(); }
      g.globalAlpha = 0.55; g.fillStyle = '#3b230f'; g.fillRect(x, i * th, 2, th); g.globalAlpha = 1;
      x += comp;
    }
    g.globalAlpha = 0.6; g.fillStyle = '#3b230f'; g.fillRect(0, i * th, w, 2); g.globalAlpha = 1;
  }
}, { repetir: true }));

export const grama = (escala = 1) => memo('grama', () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(7); g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4200; i++) {
    const v = 150 + r() * 105; g.fillStyle = `rgba(${v},${v},${v},0.55)`;
    const x = r() * w, y = r() * h; g.fillRect(x, y, 1.5, 3 + r() * 3);
  }
  for (let i = 0; i < 40; i++) { const v = 120 + r() * 40; g.fillStyle = `rgba(${v},${v},${v},0.15)`; g.beginPath(); g.arc(r() * w, r() * h, 8 + r() * 20, 0, 7); g.fill(); }
}, { repetir: true }));

export const folhas = () => memo('folhas', () => canvasTex(128, 128, (g, w, h) => {
  const r = rnd(8); g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { const v = 150 + r() * 105; g.fillStyle = `rgba(${v},${v},${v},0.6)`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); g.fill(); }
}, { repetir: true }));

export const asfalto = () => memo('asfalto', () => canvasTex(256, 256, (g, w, h) => ruidoBase(g, w, h, rnd(9), 30, 215, 1.4), { repetir: true }));
export const areia = () => memo('areia', () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(10); ruidoBase(g, w, h, r, 20, 236, 1.2);
  g.globalAlpha = 0.08; g.strokeStyle = '#000';
  for (let k = 0; k < 9; k++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.06 + k) * 5); g.stroke(); }
}, { repetir: true }));

export const calcada = () => memo('calcada', () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(11); ruidoBase(g, w, h, r, 12, 228, 0.8);
  g.strokeStyle = 'rgba(60,60,60,0.45)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); }
}, { repetir: true }));

export const tijolo = () => memo('tijolo', () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(12); g.fillStyle = '#b8b0a8'; g.fillRect(0, 0, w, h);
  const bh = 32, bw = 64;
  for (let y = 0; y < h; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < w; x += bw) {
    const v = 205 + r() * 50; g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.95})`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
  }
}, { repetir: true }));

export const telha = () => memo('telha', () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(13); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
  const th = 32, tw = 42;
  for (let y = 0; y < h; y += th) for (let x = -(y / th % 2) * tw / 2; x < w; x += tw) {
    const v = 190 + r() * 60; g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + tw - 2, y + 2); g.lineTo(x + tw - 2, y + th - 8); g.quadraticCurveTo(x + tw / 2, y + th + 2, x + 2, y + th - 8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 2, y + th - 6, tw - 4, 3);
  }
}, { repetir: true }));

export const azulejo = () => memo('azulejo', () => canvasTex(256, 256, (g, w, h) => {
  const r = rnd(14); g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 235 + r() * 20; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
}, { repetir: true }));

// papel de parede: liso, listras, bolinhas, estrelas, xadrez
export function parede(padrao = 'liso', cor2 = '#ffffff') {
  return memo('parede' + padrao + cor2, () => canvasTex(256, 256, (g, w, h) => {
    const r = rnd(15); ruidoBase(g, w, h, r, 6, 244, 0.5);
    g.fillStyle = cor2; g.globalAlpha = 0.55;
    if (padrao === 'listras') for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 28, h);
    if (padrao === 'bolinhas') for (let y = 16; y < h; y += 64) for (let x = 16 + (y % 128 ? 32 : 0); x < w; x += 64) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    if (padrao === 'estrelas') for (let y = 32; y < h; y += 128) for (let x = 32 + (y % 256 > 100 ? 64 : 0); x < w; x += 128) estrela(g, x, y, 22, 10, 8);
    if (padrao === 'xadrez') for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 64; x < w; x += 128) g.fillRect(x, y, 64, 64);
    g.globalAlpha = 1;
  }, { repetir: true }));
}
export function estrela(g, x, y, R, rr, pontas = 5) {
  g.beginPath();
  for (let i = 0; i < pontas * 2; i++) { const a = i * Math.PI / pontas - Math.PI / 2; const k = i % 2 ? rr : R; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.closePath(); g.fill();
}

// céu com degradê e nuvens pintadas (esfera interna)
export function ceu(topo, horizonte, nuvens = 1, semente = 16) {
  return memo(`ceu${topo}${horizonte}${nuvens}${semente}`, () => canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h * 0.5);
    gr.addColorStop(0, topo); gr.addColorStop(1, horizonte);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rnd(semente);
    for (let i = 0; i < 26 * nuvens; i++) {
      const cx = r() * w, cy = h * (0.12 + r() * 0.3), s = 10 + r() * 26;
      g.globalAlpha = 0.5 + r() * 0.35;
      for (let k = 0; k < 7; k++) {
        const rg = g.createRadialGradient(cx + k * s * 0.7, cy - Math.sin(k) * s * 0.4, 0, cx + k * s * 0.7, cy - Math.sin(k) * s * 0.4, s * (1 + r()));
        rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.ellipse(cx + k * s * 0.7, cy - Math.sin(k) * s * 0.4, s * 2.2, s, 0, 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1;
  }));
}
