// Utilitários de desenho, tempo e identidade visual do documentário (canvas 1920x1080).
'use strict';
const W = 1920, H = 1080;

const COR = {
  fundo: '#0B0D11', painel: '#14171D', painel2: '#1B1F27', linha: '#2A303B', texto: '#F3F4F6', suave: '#A4ACB9',
  apagado: '#5E6675', ambar: '#F5B700', zona: '#C8102E', verde: '#2FBF71',
  inter: '#D3121B', interEsc: '#7E0A10', cru: '#1E56B5', cruEsc: '#0A2557', gre: '#0C86C8',
  acc: '#2F74E8', accClaro: '#7FB0FF', vitoria: '#2F74E8', empate: '#59606C', derrota: '#B8333B',
};

const TIMES = {
  CRU: { nome: 'Cruzeiro', s: 'CRU', c1: '#1E56B5', c2: '#FFFFFF', escudo: 'escudo_cruzeiro.png' },
  FLA: { nome: 'Flamengo', s: 'FLA', c1: '#C8102E', c2: '#151515', escudo: 'escudo_flamengo.png' },
  CAM: { nome: 'Atlético-MG', s: 'CAM', c1: '#151515', c2: '#FFFFFF', escudo: 'escudo_atletico.png' },
  BOT: { nome: 'Botafogo', s: 'BOT', c1: '#151515', c2: '#FFFFFF', escudo: 'escudo_botafogo.png' },
  INT: { nome: 'Internacional', s: 'INT', c1: '#D3121B', c2: '#FFFFFF', escudo: 'escudo_inter.png' },
  GRE: { nome: 'Grêmio', s: 'GRE', c1: '#0C86C8', c2: '#151515', escudo: 'escudo_gremio.png' },
  MIR: { nome: 'Mirassol', s: 'MIR', c1: '#F4C300', c2: '#0B6B36', escudo: 'escudo_mirassol.png' },
  VIT: { nome: 'Vitória', s: 'VIT', c1: '#C8161D', c2: '#151515', escudo: 'escudo_vitoria.png' },
  CHA: { nome: 'Chapecoense', s: 'CHA', c1: '#0E8A3C', c2: '#FFFFFF', escudo: 'escudo_chapecoense.png' },
  FLU: { nome: 'Fluminense', s: 'FLU', c1: '#7A1E2C', c2: '#0B6B3A', escudo: 'escudo_fluminense.png' },
  PAL: { nome: 'Palmeiras', s: 'PAL', c1: '#006437', c2: '#FFFFFF', escudo: 'escudo_palmeiras.png' },
  ZEN: { nome: 'Zenit', s: 'ZEN', c1: '#0090D0', c2: '#FFFFFF', escudo: 'escudo_zenit.png' },
  RAY: { nome: 'Al-Rayyan', s: 'RAY', c1: '#C8102E', c2: '#151515' },
  VAS: { nome: 'Vasco', s: 'VAS', c1: '#151515', c2: '#FFFFFF' },
  REM: { nome: 'Remo', s: 'REM', c1: '#0A1F4F', c2: '#FFFFFF' },
  COR: { nome: 'Corinthians', s: 'COR', c1: '#151515', c2: '#FFFFFF' },
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const eOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const eIn = (u) => Math.pow(clamp(u), 3);
const eIO = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const eBack = (u) => { u = clamp(u); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const prog = (t, a, d) => clamp((t - a) / d);
// entra em [a, a+d], sai em [b-d2, b]
const janela = (t, a, d, b, d2) => Math.min(eOut(prog(t, a, d)), 1 - eIn(prog(t, b - (d2 || d), d2 || d)));

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

function fonte(ctx, peso, tam, fam, ital) {
  fam = fam || 'Barlow Condensed';
  ctx.font = `${ital ? 'italic ' : ''}${peso} ${tam}px "${fam}"`;
}

function texto(ctx, s, x, y, o = {}) {
  fonte(ctx, o.peso || 800, o.tam || 40, o.fam, o.ital);
  ctx.textAlign = o.al || 'left';
  ctx.textBaseline = o.base || 'alphabetic';
  ctx.letterSpacing = (o.esp || 0) + 'px';
  if (o.sombra) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = o.sombra; ctx.shadowOffsetY = 2; }
  ctx.fillStyle = o.cor || COR.texto;
  if (o.maxL) {
    let w = ctx.measureText(s).width;
    if (w > o.maxL) {
      const t2 = Math.floor((o.tam || 40) * o.maxL / w);
      fonte(ctx, o.peso || 800, t2, o.fam, o.ital);
    }
  }
  ctx.fillText(s, x, y);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.letterSpacing = '0px';
}

function larguraTexto(ctx, s, o = {}) {
  fonte(ctx, o.peso || 800, o.tam || 40, o.fam, o.ital);
  ctx.letterSpacing = (o.esp || 0) + 'px';
  const w = ctx.measureText(s).width;
  ctx.letterSpacing = '0px';
  return w;
}

// quebra um texto em linhas que cabem em 'larg'
function linhas(ctx, s, larg, o = {}) {
  fonte(ctx, o.peso || 500, o.tam || 30, o.fam || 'Inter');
  const ps = s.split(' '); const out = []; let at = '';
  for (const p of ps) {
    const tt = at ? at + ' ' + p : p;
    if (ctx.measureText(tt).width > larg && at) { out.push(at); at = p; } else at = tt;
  }
  if (at) out.push(at);
  return out;
}

function ret(ctx, x, y, w, h, r, cor) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (cor) { ctx.fillStyle = cor; ctx.fill(); }
}

// ----------------------------------------------------------------------------- imagens
const IMG = {};
const CACHE = {};

const GRADES = {
  glory: { f: 'sepia(0.25) saturate(1.15) contrast(1.12) brightness(0.92)', tint: ['rgba(211,18,27,0.20)', 'soft-light'], dark: 0.25 },
  red: { f: 'grayscale(0.35) contrast(1.15) brightness(0.78)', tint: ['rgba(211,18,27,0.38)', 'soft-light'], dark: 0.3 },
  blue: { f: 'grayscale(0.4) contrast(1.12) brightness(0.78)', tint: ['rgba(30,86,181,0.45)', 'soft-light'], dark: 0.3 },
  neutral: { f: 'grayscale(0.8) contrast(1.1) brightness(0.72)', tint: null, dark: 0.35 },
  night: { f: 'grayscale(0.35) contrast(1.2) brightness(0.55)', tint: ['rgba(20,40,80,0.35)', 'soft-light'], dark: 0.35 },
  sepia: { f: 'sepia(0.85) contrast(1.05) brightness(0.82)', tint: null, dark: 0.25 },
  fade: { f: 'grayscale(1) contrast(1.1) brightness(0.55)', tint: null, dark: 0.35 },
  natural: { f: 'contrast(1.05) saturate(1.05) brightness(0.9)', tint: null, dark: 0.2 },
};

function graduada(nome, grade) {
  const k = nome + '|' + grade;
  if (CACHE[k]) return CACHE[k];
  const im = IMG[nome];
  if (!im) return null;
  const g = GRADES[grade] || GRADES.natural;
  const escala = Math.min(1, 2400 / im.width);
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * escala); c.height = Math.round(im.height * escala);
  const x = c.getContext('2d');
  x.filter = g.f; x.drawImage(im, 0, 0, c.width, c.height); x.filter = 'none';
  if (g.tint) { x.globalCompositeOperation = g.tint[1]; x.fillStyle = g.tint[0]; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; }
  CACHE[k] = c;
  return c;
}

// desenha a foto cobrindo a área, com movimento lento (kb = [cx0, cy0, zoom0, cx1, cy1, zoom1])
function foto(ctx, nome, grade, u, kb, area) {
  const c = graduada(nome, grade);
  const [ax, ay, aw, ah] = area || [0, 0, W, H];
  if (!c) { ctx.fillStyle = COR.painel; ctx.fillRect(ax, ay, aw, ah); return; }
  kb = kb || [0.5, 0.5, 1.04, 0.5, 0.5, 1.12];
  const e = eIO(u);
  const cx = lerp(kb[0], kb[3], e), cy = lerp(kb[1], kb[4], e), z = lerp(kb[2], kb[5], e);
  const base = Math.max(aw / c.width, ah / c.height) * z;
  const dw = c.width * base, dh = c.height * base;
  let dx = ax + aw / 2 - cx * dw, dy = ay + ah / 2 - cy * dh;
  dx = Math.min(ax, Math.max(ax + aw - dw, dx)); dy = Math.min(ay, Math.max(ay + ah - dh, dy));
  ctx.save(); ctx.beginPath(); ctx.rect(ax, ay, aw, ah); ctx.clip();
  ctx.drawImage(c, dx, dy, dw, dh);
  const d = (GRADES[grade] || GRADES.natural).dark;
  if (d) { ctx.fillStyle = `rgba(5,6,9,${d})`; ctx.fillRect(ax, ay, aw, ah); }
  ctx.restore();
}

function degradeBaixo(ctx, forca = 0.85, alt = 0.55) {
  const g = ctx.createLinearGradient(0, H * (1 - alt), 0, H);
  g.addColorStop(0, 'rgba(6,7,10,0)'); g.addColorStop(1, `rgba(6,7,10,${forca})`);
  ctx.fillStyle = g; ctx.fillRect(0, H * (1 - alt), W, H * alt);
}
function degradeEsq(ctx, forca = 0.85, larg = 0.6) {
  const g = ctx.createLinearGradient(0, 0, W * larg, 0);
  g.addColorStop(0, `rgba(6,7,10,${forca})`); g.addColorStop(1, 'rgba(6,7,10,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W * larg, H);
}

// escudo/selo do time: escudo real quando há (domínio público no Commons), senão sigla nas cores do clube
function selo(ctx, cod, x, y, r, o = {}) {
  const t = TIMES[cod];
  if (!t) return;
  if (t.escudo && IMG[t.escudo] && !o.sigla) {
    const im = IMG[t.escudo];
    const s = (2 * r) / Math.max(im.width, im.height);
    ctx.drawImage(im, x - im.width * s / 2, y - im.height * s / 2, im.width * s, im.height * s);
    return;
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = t.c1; ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.12); ctx.strokeStyle = t.c2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, Math.PI * 2); ctx.lineWidth = Math.max(1, r * 0.04); ctx.strokeStyle = t.c2 + '88'; ctx.stroke();
  texto(ctx, t.s, x, y + r * 0.02, { tam: r * 0.72, peso: 900, cor: t.c2, al: 'center', base: 'middle', esp: 1 });
  ctx.restore();
}

// textura de grão (pré-gerada) e vinheta
let GRAO = [];
function prepararGrao() {
  const r = rng(7);
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const x = c.getContext('2d'); const d = x.createImageData(512, 512);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - 0.5) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); GRAO.push(c);
  }
}
function acabamento(ctx, f) {
  const g = GRAO[f % 4];
  ctx.save(); ctx.globalAlpha = 0.055; ctx.globalCompositeOperation = 'overlay';
  const ox = (f * 137) % 512, oy = (f * 251) % 512;
  for (let x = -ox; x < W; x += 512) for (let y = -oy; y < H; y += 512) ctx.drawImage(g, x, y);
  ctx.restore();
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.05);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// selo de SIMULAÇÃO (sempre visível em cenário hipotético)
function seloSimulacao(ctx, x, y, a, txt) {
  ctx.save(); ctx.globalAlpha = a;
  txt = txt || 'SIMULAÇÃO · CENÁRIO HIPOTÉTICO';
  const w = larguraTexto(ctx, txt, { tam: 26, peso: 800, esp: 2 }) + 64;
  ret(ctx, x, y, w, 46, 6, COR.ambar);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, 34, 46, [6, 0, 0, 6]); ctx.clip();
  ctx.fillStyle = '#111'; for (let i = -2; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + i * 12, y + 46); ctx.lineTo(x + i * 12 + 8, y + 46); ctx.lineTo(x + i * 12 + 30, y); ctx.lineTo(x + i * 12 + 22, y); ctx.fill(); }
  ctx.restore();
  texto(ctx, txt, x + 46, y + 33, { tam: 26, peso: 800, cor: '#111', esp: 2 });
  ctx.restore();
}

function creditoFoto(ctx, nome, a) {
  const c = (window.TL.creditos || {})[nome];
  if (!c) return;
  let autor = (c.autor || '').replace(/\s+/g, ' ').trim();
  if (autor.length > 48) autor = autor.slice(0, 46) + '…';
  const s = `Foto: ${autor || 'autor desconhecido'} · ${c.licenca} · Wikimedia Commons`;
  ctx.save(); ctx.globalAlpha = 0.85 * a;
  texto(ctx, s, W - 40, H - 28, { tam: 17, peso: 500, fam: 'Inter', cor: '#D9DDE3', al: 'right', sombra: 6 });
  ctx.restore();
}

function legendaFoto(ctx, s, a) {
  if (!s) return;
  ctx.save(); ctx.globalAlpha = a;
  const ls = linhas(ctx, s, 900, { tam: 22, peso: 500 });
  let y = H - 64 - (ls.length - 1) * 30;
  ctx.fillStyle = COR.acc; ctx.fillRect(60, y - 22, 4, ls.length * 30 + 4);
  ls.forEach((l, i) => texto(ctx, l, 78, y + i * 30, { tam: 22, peso: 500, fam: 'Inter', cor: '#E8EAEE', sombra: 8 }));
  ctx.restore();
}

function fonteRodape(ctx, s, a, y) {
  ctx.save(); ctx.globalAlpha = a;
  const ls = linhas(ctx, s, 1500, { tam: 20, peso: 500 });
  ls.forEach((l, i) => texto(ctx, l, 80, (y || H - 50) + i * 27 - (ls.length - 1) * 27, { tam: 20, peso: 500, fam: 'Inter', cor: '#C5CBD5', sombra: 6 }));
  ctx.restore();
}
