// Rostos dinâmicos: decalque 2D na frente da cabeça (como os rostos de Roblox), desenhado em canvas.
// Um rosto = olhos + sobrancelhas + boca + extras. Expressões prontas combinam as partes.
// Olhar (pupila), piscada e boca de fala mudam por quadro; texturas ficam em cache (LRU).
import * as THREE from 'three';

export const EXPRESSOES = {
  neutro:       { olhos: 'normal', sobr: 'normal', boca: 'sorriso_leve' },
  feliz:        { olhos: 'normal', sobr: 'normal', boca: 'sorriso' },
  alegre:       { olhos: 'feliz', sobr: 'erguida', boca: 'sorrisao', extras: ['rubor'] },
  rindo:        { olhos: 'feliz', sobr: 'erguida', boca: 'riso', extras: ['rubor', 'lagrima_riso'] },
  triste:       { olhos: 'triste', sobr: 'preocupada', boca: 'triste' },
  chorando:     { olhos: 'fechado_triste', sobr: 'preocupada', boca: 'choro', extras: ['lagrimas'] },
  surpreso:     { olhos: 'grande', sobr: 'erguida', boca: 'O' },
  assustado:    { olhos: 'grande', sobr: 'preocupada', boca: 'medo', extras: ['suor'] },
  bravo:        { olhos: 'bravo', sobr: 'brava', boca: 'dentes' },
  preocupado:   { olhos: 'normal', sobr: 'preocupada', boca: 'ondulada', extras: ['suor'] },
  pensativo:    { olhos: 'normal', sobr: 'uma', boca: 'canto', olhar: [0.6, 0.6] },
  confiante:    { olhos: 'meio', sobr: 'normal', boca: 'canto' },
  cansado:      { olhos: 'meio', sobr: 'preocupada', boca: 'reta', extras: ['olheiras'] },
  determinado:  { olhos: 'normal', sobr: 'brava', boca: 'determinada' },
  envergonhado: { olhos: 'normal', sobr: 'preocupada', boca: 'sorriso_leve', extras: ['rubor'], olhar: [0, -0.7] },
  apaixonado:   { olhos: 'coracao', sobr: 'erguida', boca: 'sorrisao', extras: ['rubor'] },
  careta:       { olhos: 'careta', sobr: 'uma', boca: 'lingua' },
  piscando:     { olhos: 'piscada', sobr: 'normal', boca: 'sorriso' },
  dormindo:     { olhos: 'fechado', sobr: 'normal', boca: 'reta' },
  chocado:      { olhos: 'grande', sobr: 'erguida', boca: 'aberta', extras: ['suor'] },
  orgulhoso:    { olhos: 'feliz', sobr: 'normal', boca: 'sorriso', extras: ['rubor'] },
  esperto:      { olhos: 'meio', sobr: 'uma', boca: 'canto' },
};
// emoção da história -> expressão padrão (o validador confere se combinam)
export const EMOCAO_PARA_EXPRESSAO = {
  neutro: 'neutro', alegria: 'alegre', felicidade: 'feliz', humor: 'feliz', comico: 'feliz', tristeza: 'triste',
  choro: 'chorando', surpresa: 'surpreso', medo: 'assustado', suspense: 'preocupado', raiva: 'bravo',
  preocupacao: 'preocupado', misterio: 'pensativo', determinacao: 'determinado', cansaco: 'cansado',
  carinho: 'feliz', amor: 'apaixonado', vitoria: 'alegre', reviravolta: 'chocado', alivio: 'feliz', ternura: 'feliz',
};

const VISEMAS = ['fala_a', 'fala_e', 'fala_o', 'fala_m', 'fala_a', 'fala_e'];
const cache = new Map();
const LIMITE = 160;

function linha(g, lw, cor = '#1b1410') { g.lineWidth = lw; g.strokeStyle = cor; g.lineCap = 'round'; g.lineJoin = 'round'; }

// cílios: três traços no canto de fora do olho (aberto: na borda de cima; fechado/feliz: na ponta da linha)
function cilios(g, x, y, tipo, lado, S) {
  const k = S / 512; linha(g, 7 * k);
  if (['coracao'].includes(tipo)) return;
  const fechado = ['fechado', 'fechado_triste', 'feliz', 'piscando_fechado'].includes(tipo);
  const grande = tipo === 'grande'; const rx = (grande ? 48 : 38) * k, ry = (grande ? 54 : 48) * k;
  for (let i = 0; i < 3; i++) {
    const a = fechado ? null : -Math.PI / 2 + lado * (0.55 + i * 0.32);
    const bx = fechado ? x + lado * 34 * k : x + Math.cos(a) * rx, by = fechado ? y + (tipo === 'feliz' ? 8 : 4) * k : y + Math.sin(a) * ry;
    const ang = fechado ? -Math.PI / 2 + lado * (0.5 + i * 0.35) : a;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(ang) * 16 * k + lado * 6 * k, by + Math.sin(ang) * 16 * k); g.stroke();
  }
}

function olho(g, x, y, tipo, gx, gy, lado, pele, S) {
  const k = S / 512;
  const contorno = 9 * k;
  if (tipo === 'fechado' || tipo === 'piscando_fechado') {
    linha(g, 11 * k); g.beginPath(); g.moveTo(x - 34 * k, y + 2 * k); g.quadraticCurveTo(x, y + 16 * k, x + 34 * k, y + 2 * k); g.stroke(); return;
  }
  if (tipo === 'fechado_triste') {
    linha(g, 11 * k); g.beginPath(); g.moveTo(x - 34 * k, y + 6 * k); g.quadraticCurveTo(x, y - 8 * k, x + 34 * k, y + 6 * k); g.stroke(); return;
  }
  if (tipo === 'feliz') {
    linha(g, 13 * k); g.beginPath(); g.moveTo(x - 34 * k, y + 10 * k); g.quadraticCurveTo(x, y - 30 * k, x + 34 * k, y + 10 * k); g.stroke(); return;
  }
  if (tipo === 'coracao') {
    g.fillStyle = '#e8304a'; g.beginPath();
    g.moveTo(x, y + 30 * k); g.bezierCurveTo(x - 60 * k, y - 10 * k, x - 20 * k, y - 50 * k, x, y - 18 * k);
    g.bezierCurveTo(x + 20 * k, y - 50 * k, x + 60 * k, y - 10 * k, x, y + 30 * k); g.fill();
    linha(g, 6 * k); g.stroke(); return;
  }
  const grande = tipo === 'grande';
  const rx = (grande ? 48 : 38) * k, ry = (grande ? 54 : 48) * k;
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  // pupila
  const pr = (grande ? 13 : 21) * k;
  const px = x + gx * (rx - pr - 6 * k) * 0.9, py = y - gy * (ry - pr - 6 * k) * 0.8;
  g.fillStyle = '#16100c'; g.beginPath(); g.ellipse(px, py, pr, pr * 1.12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px - pr * 0.35, py - pr * 0.4, pr * 0.32, 0, Math.PI * 2); g.fill();
  // pálpebras (cor da pele cobrindo parte do olho)
  g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = pele;
  if (tipo === 'meio') g.fillRect(x - rx - 2, y - ry - 2, rx * 2 + 4, ry * 1.05);
  if (tipo === 'triste') { g.beginPath(); g.moveTo(x - rx - 2, y - ry * (lado < 0 ? 0.2 : 1.3)); g.lineTo(x + rx + 2, y - ry * (lado < 0 ? 1.3 : 0.2)); g.lineTo(x + rx + 2, y - ry - 4); g.lineTo(x - rx - 2, y - ry - 4); g.fill(); }
  if (tipo === 'bravo') { g.beginPath(); g.moveTo(x - rx - 2, y - ry * (lado < 0 ? 1.2 : 0.15)); g.lineTo(x + rx + 2, y - ry * (lado < 0 ? 0.15 : 1.2)); g.lineTo(x + rx + 2, y - ry - 4); g.lineTo(x - rx - 2, y - ry - 4); g.fill(); }
  g.restore();
  linha(g, contorno); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  if (tipo === 'meio') { linha(g, 12 * k); g.beginPath(); g.moveTo(x - rx, y - ry * 0.05); g.lineTo(x + rx, y - ry * 0.05); g.stroke(); }
  if (tipo === 'triste' || tipo === 'bravo') {
    const alto = tipo === 'triste' ? (lado < 0 ? [0.2, 1.3] : [1.3, 0.2]) : (lado < 0 ? [1.2, 0.15] : [0.15, 1.2]);
    linha(g, 11 * k); g.beginPath(); g.moveTo(x - rx, y - ry * alto[0] + ry * 0.05); g.lineTo(x + rx, y - ry * alto[1] + ry * 0.05); g.stroke();
  }
}

function sobrancelha(g, x, y, tipo, lado, corSobr, S) {
  const k = S / 512; if (tipo === 'nenhuma') return;
  linha(g, 13 * k, corSobr);
  const base = y - 80 * k; let interno = 0, externo = 0;     // negativo = para cima
  if (tipo === 'erguida') { interno = -18 * k; externo = -16 * k; }
  if (tipo === 'preocupada') { interno = -18 * k; externo = 10 * k; }
  if (tipo === 'brava') { interno = 14 * k; externo = -12 * k; }
  if (tipo === 'uma') { if (lado > 0) { interno = -22 * k; externo = -20 * k; } else { interno = 4 * k; externo = 4 * k; } }
  const xi = x - lado * 32 * k, xo = x + lado * 32 * k;     // lado -1 = olho esquerdo da tela: ponta interna à direita
  g.beginPath(); g.moveTo(xo, base + externo); g.quadraticCurveTo(x, base - 10 * k + (interno + externo) / 2, xi, base + interno); g.stroke();
}

function boca(g, x, y, tipo, S, lado = 1) {
  const k = S / 512; const escuro = '#3a1410', lingua = '#e0525a', dente = '#ffffff';
  const fill = (path) => { g.fillStyle = escuro; path(); g.fill(); linha(g, 8 * k); path(); g.stroke(); };
  switch (tipo) {
    case 'sorriso_leve': linha(g, 10 * k); g.beginPath(); g.moveTo(x - 46 * k, y - 6 * k); g.quadraticCurveTo(x, y + 26 * k, x + 46 * k, y - 6 * k); g.stroke(); break;
    case 'sorriso': linha(g, 11 * k); g.beginPath(); g.moveTo(x - 62 * k, y - 14 * k); g.quadraticCurveTo(x, y + 44 * k, x + 62 * k, y - 14 * k); g.stroke(); break;
    case 'determinada': linha(g, 11 * k); g.beginPath(); g.moveTo(x - 42 * k, y); g.quadraticCurveTo(x, y + 10 * k, x + 42 * k, y - 4 * k); g.stroke(); break;
    case 'reta': linha(g, 10 * k); g.beginPath(); g.moveTo(x - 36 * k, y + 4 * k); g.lineTo(x + 36 * k, y + 4 * k); g.stroke(); break;
    case 'canto': linha(g, 10 * k); g.beginPath(); g.moveTo(x - 40 * k * lado, y + 8 * k); g.quadraticCurveTo(x + 10 * k * lado, y + 14 * k, x + 46 * k * lado, y - 12 * k); g.stroke(); break;
    case 'triste': linha(g, 11 * k); g.beginPath(); g.moveTo(x - 44 * k, y + 22 * k); g.quadraticCurveTo(x, y - 16 * k, x + 44 * k, y + 22 * k); g.stroke(); break;
    case 'ondulada': linha(g, 9 * k); g.beginPath(); g.moveTo(x - 50 * k, y + 8 * k);
      for (let i = 1; i <= 4; i++) g.quadraticCurveTo(x - 50 * k + (i - 0.5) * 25 * k, y + (i % 2 ? -8 : 20) * k, x - 50 * k + i * 25 * k, y + 8 * k); g.stroke(); break;
    case 'sorrisao': fill(() => { g.beginPath(); g.moveTo(x - 66 * k, y - 18 * k); g.quadraticCurveTo(x, y - 6 * k, x + 66 * k, y - 18 * k); g.quadraticCurveTo(x + 50 * k, y + 64 * k, x, y + 64 * k); g.quadraticCurveTo(x - 50 * k, y + 64 * k, x - 66 * k, y - 18 * k); g.closePath(); });
      g.save(); g.clip(); g.fillStyle = dente; g.fillRect(x - 70 * k, y - 26 * k, 140 * k, 26 * k); g.fillStyle = lingua; g.beginPath(); g.ellipse(x, y + 62 * k, 40 * k, 24 * k, 0, 0, 7); g.fill(); g.restore();
      linha(g, 8 * k); g.beginPath(); g.moveTo(x - 66 * k, y - 18 * k); g.quadraticCurveTo(x, y - 6 * k, x + 66 * k, y - 18 * k); g.quadraticCurveTo(x + 50 * k, y + 64 * k, x, y + 64 * k); g.quadraticCurveTo(x - 50 * k, y + 64 * k, x - 66 * k, y - 18 * k); g.stroke(); break;
    case 'riso': fill(() => { g.beginPath(); g.moveTo(x - 70 * k, y - 26 * k); g.quadraticCurveTo(x, y - 14 * k, x + 70 * k, y - 26 * k); g.quadraticCurveTo(x + 56 * k, y + 80 * k, x, y + 80 * k); g.quadraticCurveTo(x - 56 * k, y + 80 * k, x - 70 * k, y - 26 * k); g.closePath(); });
      g.save(); g.beginPath(); g.moveTo(x - 70 * k, y - 26 * k); g.quadraticCurveTo(x, y - 14 * k, x + 70 * k, y - 26 * k); g.quadraticCurveTo(x + 56 * k, y + 80 * k, x, y + 80 * k); g.quadraticCurveTo(x - 56 * k, y + 80 * k, x - 70 * k, y - 26 * k); g.clip();
      g.fillStyle = dente; g.fillRect(x - 80 * k, y - 34 * k, 160 * k, 30 * k); g.fillStyle = lingua; g.beginPath(); g.ellipse(x, y + 80 * k, 46 * k, 30 * k, 0, 0, 7); g.fill(); g.restore(); break;
    case 'O': fill(() => { g.beginPath(); g.ellipse(x, y + 12 * k, 26 * k, 34 * k, 0, 0, 7); }); break;
    case 'aberta': fill(() => { g.beginPath(); g.ellipse(x, y + 14 * k, 44 * k, 40 * k, 0, 0, 7); });
      g.save(); g.beginPath(); g.ellipse(x, y + 14 * k, 44 * k, 40 * k, 0, 0, 7); g.clip(); g.fillStyle = lingua; g.beginPath(); g.ellipse(x, y + 52 * k, 30 * k, 18 * k, 0, 0, 7); g.fill(); g.restore(); break;
    case 'medo': fill(() => { g.beginPath(); g.moveTo(x - 54 * k, y + 20 * k);
      for (let i = 1; i <= 4; i++) g.quadraticCurveTo(x - 54 * k + (i - 0.5) * 27 * k, y + (i % 2 ? -8 : 6) * k, x - 54 * k + i * 27 * k, y + 2 * k);
      g.quadraticCurveTo(x + 40 * k, y + 52 * k, x, y + 50 * k); g.quadraticCurveTo(x - 40 * k, y + 52 * k, x - 54 * k, y + 20 * k); g.closePath(); }); break;
    case 'choro': fill(() => { g.beginPath(); g.moveTo(x - 50 * k, y + 34 * k); g.quadraticCurveTo(x, y - 30 * k, x + 50 * k, y + 34 * k); g.quadraticCurveTo(x, y + 18 * k, x - 50 * k, y + 34 * k); g.closePath(); }); break;
    case 'dentes': g.fillStyle = dente; g.beginPath(); g.roundRect(x - 50 * k, y - 4 * k, 100 * k, 34 * k, 10 * k); g.fill(); linha(g, 8 * k); g.stroke();
      g.beginPath(); g.moveTo(x - 48 * k, y + 13 * k); g.lineTo(x + 48 * k, y + 13 * k); for (let i = -2; i <= 2; i++) { g.moveTo(x + i * 20 * k, y - 4 * k); g.lineTo(x + i * 20 * k, y + 30 * k); } g.lineWidth = 4 * k; g.stroke(); break;
    case 'lingua': linha(g, 10 * k); g.beginPath(); g.moveTo(x - 50 * k, y); g.quadraticCurveTo(x, y + 26 * k, x + 50 * k, y); g.stroke();
      g.fillStyle = lingua; g.beginPath(); g.moveTo(x - 4 * k, y + 12 * k); g.quadraticCurveTo(x + 6 * k, y + 64 * k, x + 28 * k, y + 52 * k); g.quadraticCurveTo(x + 38 * k, y + 30 * k, x + 34 * k, y + 8 * k); g.fill(); linha(g, 7 * k); g.stroke(); break;
    case 'fala_a': fill(() => { g.beginPath(); g.ellipse(x, y + 10 * k, 38 * k, 30 * k, 0, 0, 7); }); g.save(); g.beginPath(); g.ellipse(x, y + 10 * k, 38 * k, 30 * k, 0, 0, 7); g.clip(); g.fillStyle = lingua; g.beginPath(); g.ellipse(x, y + 38 * k, 26 * k, 14 * k, 0, 0, 7); g.fill(); g.restore(); break;
    case 'fala_e': fill(() => { g.beginPath(); g.ellipse(x, y + 6 * k, 46 * k, 18 * k, 0, 0, 7); }); g.save(); g.beginPath(); g.ellipse(x, y + 6 * k, 46 * k, 18 * k, 0, 0, 7); g.clip(); g.fillStyle = dente; g.fillRect(x - 50 * k, y - 16 * k, 100 * k, 12 * k); g.restore(); break;
    case 'fala_o': fill(() => { g.beginPath(); g.ellipse(x, y + 10 * k, 22 * k, 26 * k, 0, 0, 7); }); break;
    case 'fala_a2': fill(() => { g.beginPath(); g.moveTo(x - 50 * k, y - 8 * k); g.quadraticCurveTo(x, y - 18 * k, x + 50 * k, y - 8 * k); g.quadraticCurveTo(x + 46 * k, y + 66 * k, x, y + 70 * k); g.quadraticCurveTo(x - 46 * k, y + 66 * k, x - 50 * k, y - 8 * k); g.closePath(); });
      g.save(); g.clip(); g.fillStyle = dente; g.fillRect(x - 52 * k, y - 20 * k, 104 * k, 18 * k); g.fillStyle = lingua; g.beginPath(); g.ellipse(x, y + 62 * k, 34 * k, 20 * k, 0, 0, 7); g.fill(); g.restore(); break;
    case 'fala_u': fill(() => { g.beginPath(); g.ellipse(x, y + 8 * k, 15 * k, 17 * k, 0, 0, 7); }); break;
    case 'fala_i': fill(() => { g.beginPath(); g.ellipse(x, y + 4 * k, 40 * k, 11 * k, 0, 0, 7); }); g.save(); g.beginPath(); g.ellipse(x, y + 4 * k, 40 * k, 11 * k, 0, 0, 7); g.clip(); g.fillStyle = dente; g.fillRect(x - 44 * k, y - 10 * k, 88 * k, 9 * k); g.restore(); break;
    case 'fala_m': linha(g, 11 * k); g.beginPath(); g.moveTo(x - 32 * k, y + 6 * k); g.quadraticCurveTo(x, y + 12 * k, x + 32 * k, y + 6 * k); g.stroke(); break;
    default: linha(g, 10 * k); g.beginPath(); g.moveTo(x - 40 * k, y); g.quadraticCurveTo(x, y + 20 * k, x + 40 * k, y); g.stroke();
  }
}

function extras(g, lista, S, pele) {
  const k = S / 512;
  for (const e of lista) {
    if (e === 'rubor') { g.fillStyle = 'rgba(255,110,130,0.45)'; for (const x of [128, 384]) { g.beginPath(); g.ellipse(x * k, 318 * k, 40 * k, 20 * k, 0, 0, 7); g.fill(); } }
    if (e === 'lagrimas') { g.fillStyle = 'rgba(90,180,255,0.9)'; for (const x of [150, 362]) { g.beginPath(); g.moveTo(x * k - 12 * k, 250 * k); g.lineTo(x * k + 12 * k, 250 * k); g.lineTo(x * k + 16 * k, 440 * k); g.quadraticCurveTo(x * k, 470 * k, x * k - 16 * k, 440 * k); g.fill(); } }
    if (e === 'lagrima_riso') { g.fillStyle = 'rgba(90,180,255,0.9)'; for (const x of [96, 416]) { g.beginPath(); g.arc(x * k, 268 * k, 12 * k, 0, 7); g.fill(); } }
    if (e === 'suor') { g.fillStyle = 'rgba(120,200,255,0.95)'; g.beginPath(); g.moveTo(440 * k, 100 * k); g.quadraticCurveTo(470 * k, 150 * k, 452 * k, 165 * k); g.quadraticCurveTo(422 * k, 160 * k, 440 * k, 100 * k); g.fill(); linha(g, 5 * k, '#2a6aa0'); g.stroke(); }
    if (e === 'olheiras') { linha(g, 6 * k, 'rgba(90,60,90,0.45)'); for (const x of [160, 352]) { g.beginPath(); g.moveTo(x * k - 30 * k, 266 * k); g.quadraticCurveTo(x * k, 282 * k, x * k + 30 * k, 266 * k); g.stroke(); } }
    if (e === 'rugas') { linha(g, 5 * k, 'rgba(70,40,20,0.45)');
      for (const dy of [0, 16]) { g.beginPath(); g.moveTo(190 * k, (70 + dy) * k); g.quadraticCurveTo(256 * k, (62 + dy) * k, 322 * k, (70 + dy) * k); g.stroke(); }
      for (const [x, s] of [[86, -1], [426, 1]]) for (const a of [-0.3, 0, 0.3]) { g.beginPath(); g.moveTo(x * k, 210 * k); g.lineTo((x + s * 22) * k, (210 + a * 40) * k); g.stroke(); }
      g.beginPath(); g.moveTo(168 * k, 330 * k); g.quadraticCurveTo(176 * k, 360 * k, 160 * k, 380 * k); g.moveTo(344 * k, 330 * k); g.quadraticCurveTo(336 * k, 360 * k, 352 * k, 380 * k); g.stroke(); }
    if (e === 'sardas') { g.fillStyle = 'rgba(150,80,40,0.55)'; for (const [x, y] of [[120, 300], [140, 316], [104, 318], [392, 300], [372, 316], [408, 318]]) { g.beginPath(); g.arc(x * k, y * k, 5 * k, 0, 7); g.fill(); } }
    if (e === 'bigode') { g.fillStyle = '#3a2416'; g.beginPath(); g.moveTo(256 * k, 316 * k); g.bezierCurveTo(200 * k, 290 * k, 160 * k, 320 * k, 150 * k, 348 * k); g.bezierCurveTo(200 * k, 332 * k, 230 * k, 338 * k, 256 * k, 330 * k); g.bezierCurveTo(282 * k, 338 * k, 312 * k, 332 * k, 362 * k, 348 * k); g.bezierCurveTo(352 * k, 320 * k, 312 * k, 290 * k, 256 * k, 316 * k); g.fill(); }
  }
  void pele;
}

// estado -> {olhos, sobr, boca, extras, gx, gy, piscar, viseme}
export function chaveRosto(est) {
  return [est.olhos, est.sobr, est.boca, (est.extras || []).join('+'), Math.round(est.gx * 4), Math.round(est.gy * 4), est.pele, est.corSobr, est.ladoBoca || 1].join('|');
}

export function texturaRosto(est) {
  const chave = chaveRosto(est);
  if (cache.has(chave)) { const t = cache.get(chave); cache.delete(chave); cache.set(chave, t); return t; }
  const S = 512; const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d'); const k = S / 512;
  const gx = Math.round(est.gx * 4) / 4, gy = Math.round(est.gy * 4) / 4;
  g.setTransform(1.24, 0, 0, 1.24, 256 * k * (1 - 1.24), 286 * k * (1 - 1.24));   // traços grandes, como na referência
  let tipoE = est.olhos, tipoD = est.olhos;
  if (est.olhos === 'piscada') { tipoE = 'normal'; tipoD = 'feliz'; }
  if (est.olhos === 'careta') { tipoE = 'grande'; tipoD = 'fechado'; }
  extras(g, (est.extras || []).filter((e) => ['rubor', 'olheiras', 'rugas', 'sardas'].includes(e)), S, est.pele);
  sobrancelha(g, 160 * k, 236 * k, est.sobr, -1, est.corSobr, S);
  sobrancelha(g, 352 * k, 236 * k, est.sobr, 1, est.corSobr, S);
  olho(g, 160 * k, 236 * k, tipoE, gx, gy, -1, est.pele, S);
  olho(g, 352 * k, 236 * k, tipoD, gx, gy, 1, est.pele, S);
  if ((est.extras || []).includes('cilios')) { cilios(g, 160 * k, 236 * k, tipoE, -1, S); cilios(g, 352 * k, 236 * k, tipoD, 1, S); }
  extras(g, (est.extras || []).filter((e) => e === 'bigode'), S, est.pele);
  boca(g, 256 * k, 350 * k, est.boca, S, est.ladoBoca || 1);
  extras(g, (est.extras || []).filter((e) => ['lagrimas', 'lagrima_riso', 'suor'].includes(e)), S, est.pele);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  cache.set(chave, t);
  if (cache.size > LIMITE) { const [velha, tv] = cache.entries().next().value; tv.dispose(); cache.delete(velha); }
  return t;
}

// boca pela ENERGIA da voz (sincronização labial): a abertura vem do envelope do áudio da fala (50 Hz) e o
// formato vem da vogal da palavra naquele instante (a → aberta, e/i → larga, o/u → redonda); pausas fecham.
const VOGAIS = { a: 'a', á: 'a', â: 'a', ã: 'a', à: 'a', e: 'e', é: 'e', ê: 'e', i: 'i', í: 'i', o: 'o', ó: 'o', ô: 'o', õ: 'o', u: 'u', ú: 'u' };
export function aberturaEm(env, t) {
  const x = (t - env.t0) * env.hz; const i = Math.floor(x); const v = env.v;
  if (i < 0 || i >= v.length) return 0;
  const a = v[i], b = v[Math.min(v.length - 1, i + 1)]; return a + (b - a) * (x - i);
}
export function visemaEnergia(t, env, palavras) {
  const o = aberturaEm(env, t);
  let p = null; for (const q of palavras || []) if (t >= q.t0 - 0.03 && t <= q.t1 + 0.03) { p = q; break; }
  if (o < 0.1) return p ? 'fala_m' : null;          // pausa entre palavras: volta a boca da expressão
  let vog = 'a';
  if (p) {
    const vs = [...String(p.texto).toLowerCase()].map((c) => VOGAIS[c]).filter(Boolean);
    if (vs.length) { const u = Math.min(0.999, Math.max(0, (t - p.t0) / Math.max(0.05, p.t1 - p.t0))); vog = vs[Math.floor(u * vs.length)]; }
  }
  if (vog === 'o' || vog === 'u') return o < 0.45 ? 'fala_u' : 'fala_o';
  if (vog === 'e' || vog === 'i') return o < 0.35 ? 'fala_i' : o < 0.75 ? 'fala_e' : 'fala_a';
  return o < 0.3 ? 'fala_e' : o < 0.82 ? 'fala_a' : 'fala_a2';
}

// boca de fala: escolhe um visema por instante dentro de cada palavra (abre nas vogais, fecha nas pausas)
export function visemaFala(t, palavras) {
  for (const p of palavras) {
    if (t >= p.t0 - 0.02 && t <= p.t1) {
      const n = Math.max(1, Math.round((p.t1 - p.t0) / 0.09));
      const i = Math.min(n - 1, Math.floor((t - p.t0) / ((p.t1 - p.t0) / n)));
      const s = (p.texto.length * 7 + i * 3) % VISEMAS.length;
      return i === n - 1 && n > 2 ? 'fala_m' : VISEMAS[s];
    }
  }
  return null;
}
