// Biblioteca de objetos 3D originais (estilo blocado, peças grandes e legíveis no celular).
// Cada objeto: (opções) => { obj, caixa?: {w,d,h} (colisão no chão), assentos?: [{x,y,z,yaw}], pontos?: {nome: [x,y,z]} }
// Base em y = 0, frente para +z. Medidas em metros, levemente "gordas" como num jogo de blocos.
import * as THREE from 'three';
import { caixa, cilindro, esfera, cone, grupo, mat, gBox, gCil, gEsf, gCone, gToro, placa, clarear, rng } from './nucleo.js';
import * as TX from './texturas.js';

const P = {};
const def = (nome, f) => { P[nome] = f; };
export const PROPS = P;
export function criar(nome, opc = {}) {
  const f = P[nome]; if (!f) throw new Error(`objeto desconhecido: ${nome}`);
  const r = f(opc); r.obj.name = opc.id || nome; r.nome = nome; return r;
}
const txt = (w, h, texto, { fundo = '#ffffff', corTexto = '#222', fonte = 'Fredoka', peso = 700, borda = null, px = 256, tam = 0.62 } = {}) =>
  placa(w, h, (g, W, H) => {
    g.fillStyle = fundo; g.fillRect(0, 0, W, H);
    if (borda) { g.strokeStyle = borda; g.lineWidth = H * 0.08; g.strokeRect(0, 0, W, H); }
    g.fillStyle = corTexto; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = H * tam; g.font = `${peso} ${s}px ${fonte}, sans-serif`;
    while (g.measureText(texto).width > W * 0.9 && s > 8) { s *= 0.92; g.font = `${peso} ${s}px ${fonte}, sans-serif`; }
    g.fillText(texto, W / 2, H / 2 + s * 0.04);
  }, { px });

// ------------------------------------------------------------------ casas e cidade
def('casa', ({ parede = '#f4e2c0', telhado = '#3f6fb5', porta = '#8a4b2a', janela = '#ffe9a8', w = 6, d = 6, andares = 1, semente = 1, chamine = true } = {}) => {
  const g = new THREE.Group(); const h = 3.2 * andares; const r = rng(semente);
  g.add(caixa(w, h, d, parede, { tipo: 'parede', r: 0.05 }));
  // vigas de madeira (enxaimel) nas quinas
  const mv = mat('#6b4428', 'madeira');
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) g.add(caixa(0.28, h, 0.28, mv, { x, z, r: 0.03 }));
  g.add(caixa(w + 0.2, 0.25, d + 0.2, mv, { y: h - 0.1, r: 0.03 }));
  // telhado em duas águas (prisma) com telhas
  const tg = new THREE.Group(); const larg = w / 2 + 0.6, alt = 2.2;
  const inc = Math.atan2(alt, larg); const comp = Math.hypot(larg, alt);
  for (const s of [-1, 1]) { const t = caixa(comp, 0.22, d + 1.0, telhado, { tipo: 'telha', centro: true, r: 0.04 }); t.rotation.z = s * inc; t.position.set(-s * larg / 2, h + alt / 2, 0); tg.add(t); }
  const oit = new THREE.Shape(); oit.moveTo(-w / 2, 0); oit.lineTo(w / 2, 0); oit.lineTo(0, alt - 0.1); oit.closePath();
  const og = new THREE.ExtrudeGeometry(oit, { depth: d - 0.02, bevelEnabled: false }); og.translate(0, 0, -(d - 0.02) / 2);
  const o = new THREE.Mesh(og, mat(parede, 'parede')); o.position.y = h; o.castShadow = o.receiveShadow = true; tg.add(o);
  g.add(tg);
  if (chamine) g.add(caixa(0.7, 1.8, 0.7, '#8a5a3c', { tipo: 'tijolo', x: w * 0.25, y: h + 1.0, z: -d * 0.15 }));
  // porta com degraus e luminária
  g.add(caixa(1.2, 2.2, 0.15, porta, { tipo: 'madeira', z: d / 2 + 0.02, r: 0.04 }));
  g.add(esfera(0.07, '#e8c25a', { tipo: 'metal', x: 0.4, y: 1.1, z: d / 2 + 0.12 }));
  g.add(caixa(1.8, 0.18, 0.7, '#9a9a9a', { tipo: 'calcada', z: d / 2 + 0.35 }));
  g.add(caixa(0.18, 0.3, 0.18, '#ffe9a8', { tipo: 'luz', x: 0.95, y: 2.3, z: d / 2 + 0.12, extra: { intensidade: 1.8 } }));
  // janelas com moldura, vidro aceso e floreira
  const jan = (x, y, z, ry) => {
    const j = new THREE.Group();
    j.add(caixa(1.2, 1.3, 0.12, '#ffffff', { r: 0.03 }));
    j.add(caixa(1.0, 1.1, 0.14, janela, { tipo: 'luz', y: 0.1, extra: { intensidade: 0.55 } }));
    j.add(caixa(0.06, 1.1, 0.16, '#ffffff', { y: 0.1 })); j.add(caixa(1.0, 0.06, 0.16, '#ffffff', { y: 0.62 }));
    j.add(caixa(1.3, 0.22, 0.35, '#7a4a2a', { tipo: 'madeira', y: -0.05, z: 0.12 }));
    for (let i = 0; i < 5; i++) j.add(esfera(0.1, ['#ff5c8a', '#ffd23f', '#ff8a3d', '#c17dff'][i % 4], { x: -0.48 + i * 0.24, y: 0.22, z: 0.18, s: 10 }));
    j.position.set(x, y, z); j.rotation.y = ry; g.add(j);
  };
  for (let a = 0; a < andares; a++) {
    const y = 0.9 + a * 3.2;
    jan(-w * 0.3, y, d / 2 + 0.03, 0); if (a > 0 || w > 5) jan(w * 0.3, y, d / 2 + 0.03, 0);
    jan(w / 2 + 0.03, y, 0, Math.PI / 2); jan(-w / 2 - 0.03, y, 0, -Math.PI / 2);
  }
  void r;
  return { obj: g, caixa: { w: w + 0.4, d: d + 0.6, h: h + alt } };
});

def('loja', ({ parede = '#f7d9b5', toldo = '#e53935', nome = 'LOJA', corPlaca = '#ffffff', w = 7, d = 6 } = {}) => {
  const g = new THREE.Group(); const h = 4.2;
  g.add(caixa(w, h, d, parede, { tipo: 'parede', r: 0.05 }));
  g.add(caixa(w + 0.3, 0.4, d + 0.3, clarear(parede, -0.25), { y: h, r: 0.05 }));
  g.add(caixa(w * 0.7, 2.0, 0.12, '#bfe6ff', { tipo: 'vidro', y: 0.6, z: d / 2 + 0.02, extra: { opacity: 0.6 } }));
  g.add(caixa(w * 0.72, 0.12, 0.2, '#ffffff', { y: 2.6, z: d / 2 + 0.05 }));
  g.add(caixa(1.3, 2.4, 0.14, '#5d4037', { tipo: 'madeira', x: w * 0.38, z: d / 2 + 0.03 }));
  // toldo listrado
  const tex = TX.canvasTex(256, 64, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : toldo; c.fillRect(i * W / 8, 0, W / 8, H); } });
  const tl = new THREE.Mesh(gBox(w * 0.95, 0.12, 1.4, 0.03), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  tl.position.set(0, 3.05, d / 2 + 0.7); tl.rotation.x = 0.35; tl.castShadow = true; g.add(tl);
  const pl = txt(w * 0.8, 0.9, nome, { fundo: corPlaca, corTexto: toldo, borda: clarear(toldo, -0.2).getStyle(), px: 128 }); pl.position.set(0, 3.7, d / 2 + 0.08); g.add(pl);
  return { obj: g, caixa: { w: w + 0.4, d: d + 1.6, h } };
});

def('predio', ({ cor = '#c9d6e8', andares = 5, w = 8, d = 8, semente = 2 } = {}) => {
  const g = new THREE.Group(); const h = andares * 3.2; const r = rng(semente);
  g.add(caixa(w, h, d, cor, { tipo: 'parede', r: 0.06 }));
  for (let a = 0; a < andares; a++) for (let i = 0; i < 3; i++) {
    const aceso = r() > 0.5;
    g.add(caixa(1.4, 1.5, 0.1, aceso ? '#ffe6a0' : '#8fb7d9', { tipo: aceso ? 'luz' : 'vidro', x: (i - 1) * 2.4, y: a * 3.2 + 1.0, z: d / 2 + 0.02, extra: aceso ? { intensidade: 0.5 } : { opacity: 0.85 } }));
  }
  g.add(caixa(w + 0.3, 0.4, d + 0.3, clarear(cor, -0.2), { y: h }));
  return { obj: g, caixa: { w, d, h } };
});

def('arvore', ({ copa = '#4caf50', tronco = '#7a4b2c', h = 4.2, r = 1.7, semente = 3 } = {}) => {
  const g = new THREE.Group(); const R = rng(semente);
  g.add(cilindro(0.22, 0.3, h * 0.6, tronco, { tipo: 'madeira', s: 10 }));
  const m = mat(copa, 'folhas');
  g.add(esfera(r, m, { y: h * 0.62 + r * 0.6, s: 22 }));
  for (let i = 0; i < 3; i++) { const a = R() * 6.28; g.add(esfera(r * (0.55 + R() * 0.15), m, { x: Math.cos(a) * r * 0.65, y: h * 0.62 + r * (0.3 + R() * 0.5), z: Math.sin(a) * r * 0.65, s: 16 })); }
  return { obj: g, caixa: { w: 0.7, d: 0.7, h: h + r } };
});
def('pinheiro', ({ cor = '#2e7d32', h = 5 } = {}) => {
  const g = new THREE.Group(); g.add(cilindro(0.18, 0.24, 1.2, '#6d4c2f', { tipo: 'madeira', s: 8 }));
  for (let i = 0; i < 3; i++) g.add(cone(1.5 - i * 0.35, 1.8, mat(cor, 'folhas'), { y: 1.0 + i * 1.1, s: 10 }));
  return { obj: g, caixa: { w: 0.6, d: 0.6, h } };
});
def('palmeira', () => {
  const g = new THREE.Group(); const tm = mat('#a0784e', 'madeira');
  for (let i = 0; i < 8; i++) { const s = cilindro(0.2 - i * 0.01, 0.22 - i * 0.01, 0.6, tm, { y: i * 0.58, s: 8 }); s.position.x = Math.sin(i * 0.25) * 0.3 * i * 0.2; g.add(s); }
  const topo = new THREE.Vector3(Math.sin(1.75) * 0.42, 4.7, 0);
  for (let i = 0; i < 7; i++) { const f = caixa(2.4, 0.08, 0.6, '#3fa34d', { tipo: 'folhas', centro: true, r: 0.03 }); const a = i / 7 * Math.PI * 2;
    f.position.set(topo.x + Math.cos(a) * 1.0, topo.y - 0.25, Math.sin(a) * 1.0); f.rotation.set(0, -a, -0.45); g.add(f); }
  for (let i = 0; i < 3; i++) g.add(esfera(0.16, '#6d4c2f', { x: topo.x + Math.cos(i * 2) * 0.2, y: topo.y - 0.25, z: Math.sin(i * 2) * 0.2, s: 10 }));
  return { obj: g, caixa: { w: 0.6, d: 0.6, h: 5 } };
});
def('arbusto', ({ cor = '#43a047', esc = 1, flores = false } = {}) => {
  const g = new THREE.Group(); const m = mat(cor, 'folhas');
  g.add(esfera(0.55 * esc, m, { y: 0.4 * esc, s: 14, esc: [1.3, 0.85, 1] })); g.add(esfera(0.42 * esc, m, { x: 0.5 * esc, y: 0.32 * esc, s: 12 }));
  if (flores) for (let i = 0; i < 7; i++) g.add(esfera(0.07, ['#ff5c8a', '#fff176', '#ffffff'][i % 3], { x: (i - 3) * 0.17 * esc, y: 0.75 * esc + Math.sin(i) * 0.08, z: 0.4 * esc, s: 8 }));
  return { obj: g, caixa: { w: 1.4 * esc, d: 1.0 * esc, h: 0.9 * esc } };
});
def('flores', ({ w = 2.4 } = {}) => {
  const g = new THREE.Group(); g.add(caixa(w, 0.3, 0.7, '#7a4a2a', { tipo: 'madeira' })); g.add(caixa(w - 0.1, 0.06, 0.6, '#4e342e', { y: 0.28, tipo: 'fosco' }));
  for (let i = 0; i < w * 5; i++) { const x = -w / 2 + 0.12 + i * 0.2; g.add(cilindro(0.015, 0.015, 0.25, '#2e7d32', { x, y: 0.3, z: Math.sin(i) * 0.15, s: 5, sombra: false }));
    g.add(esfera(0.08, ['#ff4f81', '#ffd54f', '#ba68c8', '#ffffff', '#ff8a65'][i % 5], { x, y: 0.6, z: Math.sin(i) * 0.15, s: 8 })); }
  return { obj: g, caixa: { w, d: 0.7, h: 0.6 } };
});
def('poste', ({ cor = '#222831' } = {}) => {
  const g = new THREE.Group(); g.add(cilindro(0.08, 0.12, 4.0, cor, { tipo: 'metal', s: 10 }));
  g.add(caixa(0.9, 0.08, 0.1, cor, { tipo: 'metal', x: 0.4, y: 3.9 }));
  g.add(cilindro(0.18, 0.22, 0.3, cor, { tipo: 'metal', x: 0.8, y: 3.62, s: 10 }));
  g.add(esfera(0.16, '#fff3c4', { tipo: 'luz', x: 0.8, y: 3.6, s: 12 }));
  return { obj: g, caixa: { w: 0.3, d: 0.3, h: 4 } };
});
def('cerca', ({ w = 4, cor = '#ffffff' } = {}) => {
  const g = new THREE.Group(); const n = Math.round(w / 0.32);
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; g.add(caixa(0.14, 0.95, 0.08, cor, { x, r: 0.02 })); g.add(cone(0.1, 0.14, cor, { x, y: 0.95, s: 4 })); }
  for (const y of [0.3, 0.7]) g.add(caixa(w, 0.1, 0.06, cor, { y, z: -0.06, r: 0.02 }));
  return { obj: g, caixa: { w, d: 0.2, h: 1 } };
});
def('caixa_correio', ({ cor = '#1e66d0' } = {}) => {
  const g = new THREE.Group(); g.add(cilindro(0.05, 0.05, 1.0, '#5d4037', { tipo: 'madeira', s: 8 }));
  g.add(caixa(0.36, 0.34, 0.62, cor, { y: 1.0, r: 0.12 })); g.add(caixa(0.04, 0.22, 0.06, '#e53935', { x: 0.2, y: 1.2, z: 0.15 }));
  return { obj: g, caixa: { w: 0.4, d: 0.6, h: 1.3 } };
});
def('hidrante', () => { const g = new THREE.Group(); g.add(cilindro(0.16, 0.18, 0.7, '#e53935', { s: 12 })); g.add(esfera(0.17, '#e53935', { y: 0.72, s: 12 })); g.add(cilindro(0.06, 0.06, 0.45, '#c62828', { y: 0.45, rz: Math.PI / 2, centro: true, s: 8 })); return { obj: g, caixa: { w: 0.4, d: 0.4, h: 0.9 } }; });
def('lixeira', ({ cor = '#2e7d32' } = {}) => { const g = new THREE.Group(); g.add(cilindro(0.28, 0.24, 0.85, cor, { s: 14 })); g.add(cilindro(0.31, 0.31, 0.08, clarear(cor, -0.2), { y: 0.85, s: 14 })); return { obj: g, caixa: { w: 0.6, d: 0.6, h: 0.95 } }; });
def('banco_praca', ({ cor = '#a0613a' } = {}) => {
  const g = new THREE.Group(); const mm = mat(cor, 'madeira'), mf = mat('#2b2b2b', 'metal');
  for (let i = 0; i < 3; i++) g.add(caixa(1.8, 0.07, 0.14, mm, { y: 0.45, z: -0.18 + i * 0.17, r: 0.02 }));
  for (let i = 0; i < 2; i++) { const e = caixa(1.8, 0.14, 0.06, mm, { y: 0.62 + i * 0.2, z: -0.3, r: 0.02 }); e.rotation.x = -0.12; g.add(e); }
  for (const x of [-0.8, 0.8]) { g.add(caixa(0.08, 0.45, 0.5, mf, { x })); g.add(caixa(0.08, 0.5, 0.08, mf, { x, y: 0.45, z: -0.3 })); }
  return { obj: g, caixa: { w: 1.9, d: 0.6, h: 0.9 }, assentos: [{ x: -0.45, y: 0.5, z: 0.0, yaw: 0 }, { x: 0.45, y: 0.5, z: 0.0, yaw: 0 }] };
});
def('fonte', () => {
  const g = new THREE.Group(); const pm = mat('#d7d2c8', 'calcada');
  g.add(cilindro(2.0, 2.1, 0.55, pm, { s: 28 })); g.add(cilindro(1.8, 1.8, 0.06, '#4fc3f7', { tipo: 'agua', y: 0.46, s: 28 }));
  g.add(cilindro(0.25, 0.35, 1.2, pm, { y: 0.5, s: 14 })); g.add(cilindro(0.8, 0.5, 0.25, pm, { y: 1.6, s: 20 }));
  g.add(cilindro(0.7, 0.7, 0.04, '#4fc3f7', { tipo: 'agua', y: 1.82, s: 20 }));
  g.add(esfera(0.2, '#bfe9ff', { tipo: 'vidro', y: 2.05, s: 12 }));
  return { obj: g, caixa: { w: 4.2, d: 4.2, h: 2.2 } };
});
def('carrinho_sorvete', () => {
  const g = new THREE.Group();
  const tex = TX.canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#ff6fa8'; for (let i = 0; i < 6; i++) c.fillRect(i * 46, 0, 22, H); });
  const corpo = new THREE.Mesh(gBox(1.8, 0.9, 0.9, 0.08), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })); corpo.position.y = 0.75; corpo.castShadow = true; g.add(corpo);
  for (const x of [-0.6, 0.6]) { const r = new THREE.Mesh(gCil(0.25, 0.25, 0.1, 18), mat('#333', 'liso')); r.rotation.x = Math.PI / 2; r.position.set(x, 0.25, 0.48); g.add(r); }
  g.add(cilindro(0.03, 0.03, 1.6, '#eeeeee', { tipo: 'metal', y: 1.2, s: 6 }));
  const gs = new THREE.Mesh(gCone(1.2, 0.5, 10), mat('#ff6fa8', 'tecido', { lados: true })); gs.position.y = 2.85; gs.castShadow = true; g.add(gs);
  for (let i = 0; i < 4; i++) { g.add(cone(0.08, 0.22, '#e0b070', { x: -0.5 + i * 0.33, y: 1.2, s: 8 })); g.children[g.children.length - 1].rotation.x = Math.PI;
    g.add(esfera(0.11, ['#ff8fb8', '#8fd3ff', '#fff59d', '#a5d6a7'][i], { x: -0.5 + i * 0.33, y: 1.47, s: 10 })); }
  const pl = txt(1.4, 0.35, 'SORVETE', { fundo: '#ffd54f', corTexto: '#e53935' }); pl.position.set(0, 1.0, 0.47); g.add(pl);
  return { obj: g, caixa: { w: 1.9, d: 1.0, h: 2.9 } };
});
def('carro', ({ cor = '#e53935' } = {}) => {
  const g = new THREE.Group(); g.add(caixa(1.9, 0.75, 4.0, cor, { y: 0.3, r: 0.2 })); g.add(caixa(1.7, 0.7, 2.1, cor, { y: 1.0, z: -0.2, r: 0.2 }));
  for (const z of [0.85, -1.3]) g.add(caixa(1.72, 0.5, 0.06, '#a7d8ff', { tipo: 'vidro', y: 1.12, z: z * (z > 0 ? 1 : 0.9) + (z > 0 ? 0 : 0.1), extra: { opacity: 0.8 } }));
  for (const x of [-0.95, 0.95]) for (const z of [-1.3, 1.3]) { const r = new THREE.Mesh(gCil(0.36, 0.36, 0.3, 18), mat('#222', 'liso')); r.rotation.z = Math.PI / 2; r.position.set(x, 0.36, z); r.castShadow = true; g.add(r); }
  for (const x of [-0.6, 0.6]) g.add(caixa(0.35, 0.18, 0.06, '#fff8d0', { tipo: 'luz', x, y: 0.7, z: 2.02 }));
  return { obj: g, caixa: { w: 2.0, d: 4.1, h: 1.5 } };
});
// ------------------------------------------------------------------ escola por fora, carro esportivo, ônibus, mastro
// prédio de escola de 2 andares: bloco de entrada colorido com placa, marquise, portas de vidro, escadinha, janelas em fileira
def('escola_predio', ({ nome = 'ESCOLA ESTRELA', parede = '#f3dcb0', faixa = '#2f6fd1', destaque = '#e8613f', w = 22, d = 8 } = {}) => {
  const g = new THREE.Group(); const h = 7.0;
  g.add(caixa(w, h, d, parede, { tipo: 'parede', r: 0.05, extra: { padrao: 'liso' } }));
  g.add(caixa(w + 0.3, 0.35, d + 0.3, clarear(parede, -0.18), { y: h, r: 0.04 }));             // platibanda
  g.add(caixa(w + 0.06, 0.32, d + 0.06, faixa, { y: 3.35 }));                                   // faixa entre andares
  g.add(caixa(w + 0.06, 0.5, d + 0.06, clarear(faixa, -0.12), { y: 0 }));                      // rodapé
  for (const x of [-6, 5.5]) g.add(caixa(1.4, 0.8, 1.0, '#cfd8dc', { tipo: 'metal', x, y: h + 0.35, z: -1 }));  // ar-condicionado no telhado
  // bloco da entrada (mais alto e colorido) com placa e relógio
  const we = 6.4, he = 8.4, de = d + 1.0;
  g.add(caixa(we, he, de, destaque, { tipo: 'parede', r: 0.06, z: 0.5, extra: { padrao: 'liso' } }));
  g.add(caixa(we + 0.3, 0.3, de + 0.3, clarear(destaque, -0.2), { y: he, z: 0.5 }));
  const pl = txt(we * 0.92, 1.05, nome, { fundo: '#ffffff', corTexto: faixa, borda: clarear(faixa, -0.15).getStyle(), fonte: 'Lilita One', peso: 400, px: 160 });
  pl.position.set(0, 6.35, d / 2 + 1.02); g.add(pl);
  const rel = new THREE.Group(); const disco = new THREE.Mesh(gCil(0.62, 0.62, 0.1, 28), mat('#ffffff', 'liso')); disco.rotation.x = Math.PI / 2; rel.add(disco);
  const aro = new THREE.Mesh(gToro(0.62, 0.07, 28), mat('#263238', 'metal')); rel.add(aro);
  for (const [l, a] of [[0.4, 0.5], [0.52, 2.2]]) { const pt = caixa(0.06, l, 0.03, '#263238', { centro: true }); pt.geometry = pt.geometry.clone(); pt.geometry.translate(0, l / 2, 0); pt.position.z = 0.07; pt.rotation.z = -a; rel.add(pt); }
  rel.position.set(0, 7.75, d / 2 + 1.06); g.add(rel);
  // portas de vidro duplas, marquise com duas colunas, escadinha
  const zf = d / 2 + 1.0;
  g.add(caixa(3.0, 2.7, 0.1, '#37474f', { z: zf + 0.02, r: 0.02 }));
  for (const x of [-0.72, 0.72]) {
    g.add(caixa(1.3, 2.45, 0.12, '#9fd3f2', { tipo: 'vidro', x, y: 0.05, z: zf + 0.06, extra: { opacity: 0.75 } }));
    g.add(caixa(0.06, 0.5, 0.08, '#cfd8dc', { tipo: 'metal', x: x * 0.18, y: 1.0, z: zf + 0.16 }));
  }
  g.add(caixa(4.6, 0.25, 2.0, '#eceff1', { y: 3.0, z: zf + 1.0, r: 0.04 }));
  for (const x of [-2.0, 2.0]) g.add(cilindro(0.14, 0.14, 3.0, '#eceff1', { x, z: zf + 1.75, s: 14 }));
  for (let k = 0; k < 2; k++) g.add(caixa(4.8 - k * 0.5, 0.12, 1.2 - k * 0.45, '#b0bec5', { tipo: 'calcada', y: k * 0.12, z: zf + 0.6 - k * 0.2, r: 0.01 }));
  // janelas: duas fileiras dos dois lados da entrada (moldura branca, vidro azul, alguns com cortina)
  const R = rng(5);
  const jan = (x, y, z, ry) => {
    const j = new THREE.Group();
    j.add(caixa(1.7, 1.6, 0.12, '#ffffff', { r: 0.02 }));
    const aceso = R() > 0.55;
    j.add(caixa(1.5, 1.4, 0.14, aceso ? '#fff1c4' : '#8cc6ea', { tipo: aceso ? 'luz' : 'vidro', y: 0.1, extra: aceso ? { intensidade: 0.35 } : { opacity: 0.9 } }));
    j.add(caixa(0.06, 1.4, 0.16, '#ffffff', { y: 0.1 }));
    if (R() > 0.6) j.add(caixa(0.55, 1.3, 0.15, ['#ffd54f', '#ef9a9a', '#a5d6a7'][Math.floor(R() * 3)], { tipo: 'tecido', x: -0.42, y: 0.15 }));
    j.add(caixa(1.85, 0.12, 0.3, '#eceff1', { y: 0.0, z: 0.1 }));
    j.position.set(x, y, z); j.rotation.y = ry; g.add(j);
  };
  for (const y of [1.0, 4.35]) {
    for (const x of [4.6, 7.0, 9.4]) { jan(x, y, d / 2 + 0.03, 0); jan(-x, y, d / 2 + 0.03, 0); }
    for (const z of [-2, 1.5]) { jan(w / 2 + 0.03, y, z, Math.PI / 2); jan(-w / 2 - 0.03, y, z, -Math.PI / 2); }
  }
  // desenhos coloridos ao lado da porta (lápis gigantes de enfeite)
  for (const [x, c] of [[-2.75, '#ffca28'], [2.75, '#66bb6a']]) {
    g.add(caixa(0.36, 2.4, 0.18, c, { x, y: 0.4, z: zf + 0.08, r: 0.05 }));
    const ponta = cone(0.2, 0.45, '#f5d6a4', { s: 4, x, y: 2.8, z: zf + 0.08 }); g.add(ponta);
  }
  return { obj: g, caixa: { w: w + 0.4, d: (d / 2 + 3.0) * 2, h: he } };
});

// carro esportivo original (cunha baixa, aerofólio, rodas grandes). Sem marca nem logotipo.
def('carro_esportivo', ({ cor = '#ffc400', detalhe = '#151515', luz = '#bff4ff' } = {}) => {
  const g = new THREE.Group();
  const perfil = new THREE.Shape();                       // lateral no plano (z, y); extrudado na largura (x)
  [[-2.25, 0.22], [-2.3, 0.62], [-2.1, 0.86], [-1.1, 0.92], [-0.35, 1.14], [0.35, 1.14], [1.15, 0.78], [2.1, 0.55], [2.3, 0.38], [2.25, 0.22]]
    .forEach(([z, y], i) => (i ? perfil.lineTo(z, y) : perfil.moveTo(z, y)));
  perfil.closePath();
  const corpo = new THREE.ExtrudeGeometry(perfil, { depth: 1.96, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 4 });
  corpo.translate(0, 0, -0.98); corpo.rotateY(-Math.PI / 2);   // (z do perfil → z do mundo; extrusão → x)
  const mc = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.22, metalness: 0.45 });
  const mb = new THREE.Mesh(corpo, mc); mb.castShadow = mb.receiveShadow = true; g.add(mb);
  // vidros escuros (cabine em cunha)
  const cab = new THREE.Shape();
  [[-1.0, 0.93], [-0.33, 1.13], [0.33, 1.13], [1.05, 0.8], [0.6, 0.8]].forEach(([z, y], i) => (i ? cab.lineTo(z, y) : cab.moveTo(z, y)));
  cab.closePath();
  const vg = new THREE.ExtrudeGeometry(cab, { depth: 1.7, bevelEnabled: false }); vg.translate(0, 0.012, -0.85); vg.rotateY(-Math.PI / 2);
  const vidro = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ color: '#1b2633', roughness: 0.05, metalness: 0.6 })); g.add(vidro);
  // entradas de ar laterais, saia, difusor
  for (const x of [-1.03, 1.03]) { g.add(caixa(0.06, 0.28, 0.9, detalhe, { x, y: 0.42, z: -0.7, r: 0.02 })); g.add(caixa(0.05, 0.1, 3.6, detalhe, { x: x * 0.99, y: 0.2, z: 0.1 })); }
  g.add(caixa(1.9, 0.2, 0.2, detalhe, { y: 0.18, z: -2.25 }));
  // aerofólio
  g.add(caixa(2.0, 0.07, 0.42, detalhe, { y: 1.12, z: -2.0, r: 0.02 }));
  for (const x of [-0.7, 0.7]) g.add(caixa(0.07, 0.25, 0.14, detalhe, { x, y: 0.88, z: -1.95 }));
  // faróis finos e lanternas
  for (const x of [-0.65, 0.65]) g.add(caixa(0.55, 0.07, 0.1, luz, { tipo: 'luz', x, y: 0.5, z: 2.24, extra: { intensidade: 2.5 } }));
  g.add(caixa(1.7, 0.08, 0.06, '#ff1744', { tipo: 'luz', y: 0.72, z: -2.33, extra: { intensidade: 2.2 } }));
  // rodas grandes com aro cromado
  for (const x of [-1.0, 1.0]) for (const z of [-1.45, 1.4]) {
    const r = new THREE.Group();
    const pneu = new THREE.Mesh(gCil(0.4, 0.4, 0.34, 22), mat('#161616', 'fosco')); pneu.rotation.z = Math.PI / 2; r.add(pneu);
    const aro = new THREE.Mesh(gCil(0.27, 0.27, 0.36, 10), mat('#cfd8dc', 'cromado')); aro.rotation.z = Math.PI / 2; r.add(aro);
    const cubo = new THREE.Mesh(gCil(0.09, 0.09, 0.38, 8), mat(cor, 'liso')); cubo.rotation.z = Math.PI / 2; r.add(cubo);
    r.position.set(x, 0.4, z); r.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.add(r);
  }
  return { obj: g, caixa: { w: 2.15, d: 4.7, h: 1.2 } };
});

def('onibus_escolar', ({ cor = '#ffc107', texto = 'ESCOLAR' } = {}) => {
  const g = new THREE.Group(); const L = 8.5;
  g.add(caixa(2.4, 2.3, L, cor, { y: 0.45, r: 0.18 }));
  g.add(caixa(2.3, 0.95, 1.4, cor, { y: 0.45, z: L / 2 + 0.6, r: 0.15 }));                      // capô
  g.add(caixa(2.42, 0.12, L, '#212121', { y: 1.25 })); g.add(caixa(2.42, 0.12, L, '#212121', { y: 1.0 }));
  for (const lado of [-1, 1]) for (let i = 0; i < 6; i++) g.add(caixa(0.06, 0.75, 1.0, '#a9d6f5', { tipo: 'vidro', x: lado * 1.21, y: 1.55, z: -L / 2 + 0.9 + i * 1.22, extra: { opacity: 0.9 } }));
  g.add(caixa(2.0, 0.9, 0.06, '#a9d6f5', { tipo: 'vidro', y: 1.6, z: L / 2 + 0.02, extra: { opacity: 0.9 } }));
  for (const lado of [-1, 1]) { const pl = txt(3.4, 0.5, texto, { fundo: cor, corTexto: '#212121', fonte: 'Lilita One', peso: 400, px: 96 }); pl.position.set(lado * 1.22, 2.45, 0); pl.rotation.y = lado * Math.PI / 2; g.add(pl); }
  for (const x of [-1.15, 1.15]) for (const z of [-L / 2 + 1.4, L / 2 - 0.4]) { const r = new THREE.Mesh(gCil(0.48, 0.48, 0.32, 18), mat('#1b1b1b', 'fosco')); r.rotation.z = Math.PI / 2; r.position.set(x, 0.48, z); r.castShadow = true; g.add(r); }
  for (const x of [-0.75, 0.75]) g.add(caixa(0.3, 0.2, 0.06, '#fff8d0', { tipo: 'luz', x, y: 0.9, z: L / 2 + 1.31 }));
  g.add(caixa(0.5, 0.5, 0.06, '#e53935', { x: -1.3, y: 1.7, z: L / 2 - 1.2, ry: Math.PI / 2 }));  // placa PARE dobrável
  return { obj: g, caixa: { w: 2.5, d: L + 1.4, h: 2.9 } };
});

def('mastro', ({ cor = '#1e88e5', h = 6 } = {}) => {
  const g = new THREE.Group();
  g.add(cilindro(0.35, 0.45, 0.3, '#b0bec5', { s: 12 }));
  g.add(cilindro(0.05, 0.06, h, '#eceff1', { tipo: 'metal', s: 8 }));
  g.add(esfera(0.1, '#ffd54f', { tipo: 'metal', y: h + 0.05, s: 10 }));
  const band = placa(1.6, 1.0, (c, W, H) => { c.fillStyle = cor; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; c.fillRect(0, H * 0.4, W, H * 0.2); c.fillStyle = '#ffd54f'; TX.estrela(c, W * 0.5, H * 0.5, H * 0.3, H * 0.13, 5); }, { px: 128, lados: true });
  band.position.set(0.83, h - 0.6, 0); g.add(band);
  return { obj: g, caixa: { w: 0.6, d: 0.6, h } };
});

def('morro', ({ cor = '#4caf50', r = 14 } = {}) => ({ obj: esfera(r, mat(cor, 'grama', { escala: 3 }), { s: 32, esc: [1, 0.55, 1] }), caixa: { w: r * 2, d: r * 2, h: r * 0.55 } }));

// ------------------------------------------------------------------ casa por dentro
def('sofa', ({ cor = '#5c7cfa', w = 2.2 } = {}) => {
  const g = new THREE.Group(); const m = mat(cor, 'tecido');
  g.add(caixa(w, 0.42, 0.95, m, { r: 0.1 })); g.add(caixa(w, 0.85, 0.28, m, { y: 0.0, z: -0.36, r: 0.1 }));
  for (const x of [-w / 2 + 0.14, w / 2 - 0.14]) g.add(caixa(0.28, 0.62, 0.95, m, { x, r: 0.1 }));
  const n = Math.max(1, Math.round((w - 0.4) / 0.9));
  for (let i = 0; i < n; i++) g.add(caixa((w - 0.56) / n - 0.04, 0.14, 0.62, clarear(cor, 0.06), { x: -((w - 0.56) / 2) + (i + 0.5) * (w - 0.56) / n, y: 0.42, z: 0.08, r: 0.06, tipo: 'tecido' }));
  g.add(caixa(0.4, 0.38, 0.14, '#ffd54f', { tipo: 'tecido', x: -w / 2 + 0.5, y: 0.55, z: -0.14, r: 0.07 }));
  const ass = []; for (let i = 0; i < n; i++) ass.push({ x: -((w - 0.56) / 2) + (i + 0.5) * (w - 0.56) / n, y: 0.52, z: 0.12, yaw: 0 });
  return { obj: g, caixa: { w, d: 0.95, h: 0.85 }, assentos: ass };
});
def('mesa', ({ cor = '#b07a4a', w = 1.8, d = 1.0, h = 0.78, toalha = null } = {}) => {
  const g = new THREE.Group(); const m = mat(cor, 'madeira');
  g.add(caixa(w, 0.08, d, m, { y: h - 0.08, r: 0.02 }));
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) g.add(caixa(0.09, h - 0.08, 0.09, m, { x, z, r: 0.02 }));
  if (toalha) g.add(caixa(w + 0.12, 0.03, d + 0.12, toalha, { tipo: 'tecido', y: h - 0.005, r: 0.01 }));
  return { obj: g, caixa: { w, d, h }, pontos: { tampo: [0, h, 0] } };
});
def('cadeira', ({ cor = '#8d5a35' } = {}) => {
  const g = new THREE.Group(); const m = mat(cor, 'madeira');
  g.add(caixa(0.5, 0.06, 0.5, m, { y: 0.44, r: 0.02 }));
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) g.add(caixa(0.06, 0.44, 0.06, m, { x, z }));
  g.add(caixa(0.06, 0.5, 0.06, m, { x: -0.2, y: 0.5, z: -0.22 })); g.add(caixa(0.06, 0.5, 0.06, m, { x: 0.2, y: 0.5, z: -0.22 }));
  g.add(caixa(0.46, 0.18, 0.05, m, { y: 0.8, z: -0.22, r: 0.02 }));
  return { obj: g, caixa: { w: 0.5, d: 0.5, h: 1.0 }, assentos: [{ x: 0, y: 0.5, z: 0.02, yaw: 0 }] };
});
def('mesa_centro', ({ cor = '#8d6e63' } = {}) => { const g = new THREE.Group(); g.add(caixa(1.1, 0.07, 0.6, cor, { tipo: 'madeira', y: 0.36 })); for (const x of [-0.48, 0.48]) for (const z of [-0.24, 0.24]) g.add(caixa(0.07, 0.36, 0.07, cor, { tipo: 'madeira', x, z }));
  g.add(cilindro(0.08, 0.06, 0.12, '#ffffff', { y: 0.43, x: 0.25, s: 12 })); g.add(caixa(0.3, 0.05, 0.22, '#e57373', { y: 0.43, x: -0.2, ry: 0.3 }));
  return { obj: g, caixa: { w: 1.1, d: 0.6, h: 0.45 } }; });
def('tapete', ({ cor = '#e57373', w = 3, d = 2, borda = '#ffd54f' } = {}) => { const g = new THREE.Group(); g.add(caixa(w, 0.02, d, borda, { tipo: 'tecido', sombra: false, r: 0.005 })); g.add(caixa(w - 0.3, 0.025, d - 0.3, cor, { tipo: 'tecido', sombra: false, r: 0.005 })); return { obj: g }; });
def('tv', () => {
  const g = new THREE.Group(); g.add(caixa(1.8, 0.5, 0.45, '#6d4c41', { tipo: 'madeira', r: 0.03 }));
  g.add(caixa(1.4, 0.82, 0.08, '#1a1a1a', { y: 0.62, r: 0.03 })); g.add(caixa(1.3, 0.72, 0.09, '#59a8ff', { tipo: 'tela', y: 0.67, extra: { intensidade: 0.8 } }));
  g.add(caixa(0.3, 0.12, 0.2, '#1a1a1a', { y: 0.5 }));
  return { obj: g, caixa: { w: 1.8, d: 0.45, h: 1.45 } };
});
def('estante', ({ cor = '#8d6e63' } = {}) => {
  const g = new THREE.Group(); const m = mat(cor, 'madeira'); const R = rng(7);
  g.add(caixa(1.4, 2.0, 0.08, m, { z: -0.17 })); for (const x of [-0.66, 0.66]) g.add(caixa(0.08, 2.0, 0.4, m, { x }));
  for (let i = 0; i < 5; i++) g.add(caixa(1.3, 0.05, 0.38, m, { y: i * 0.48 }));
  for (let p = 0; p < 4; p++) { let x = -0.6; while (x < 0.5) { const w = 0.07 + R() * 0.07, h = 0.28 + R() * 0.12; g.add(caixa(w, h, 0.26, ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#fb8c00'][Math.floor(R() * 6)], { x: x + w / 2, y: 0.05 + p * 0.48, r: 0.01 })); x += w + 0.01; } }
  return { obj: g, caixa: { w: 1.4, d: 0.42, h: 2.0 } };
});
def('planta', ({ h = 1.2 } = {}) => {
  const g = new THREE.Group(); g.add(cilindro(0.24, 0.18, 0.4, '#d4734a', { s: 14 }));
  const m = mat('#3e9b4f', 'folhas'); for (let i = 0; i < 7; i++) { const f = caixa(0.14, h * 0.7, 0.04, m, { centro: true, r: 0.02 }); const a = i / 7 * 6.28; f.position.set(Math.cos(a) * 0.1, 0.4 + h * 0.3, Math.sin(a) * 0.1); f.rotation.set(Math.sin(a) * 0.4, a, Math.cos(a) * 0.4); g.add(f); }
  return { obj: g, caixa: { w: 0.5, d: 0.5, h } };
});
def('quadro', ({ w = 0.9, h = 0.7, moldura = '#6d4c41', tema = 'paisagem', semente = 1 } = {}) => {
  const g = new THREE.Group(); g.add(caixa(w, h, 0.05, moldura, { tipo: 'madeira', centro: true, r: 0.01 }));
  const p = placa(w - 0.12, h - 0.12, (c, W, H) => {
    if (tema === 'paisagem') { c.fillStyle = '#9fd8ff'; c.fillRect(0, 0, W, H); c.fillStyle = '#6cc04a'; c.fillRect(0, H * 0.62, W, H); c.fillStyle = '#e53935'; c.fillRect(W * 0.55, H * 0.4, W * 0.22, H * 0.24); c.fillStyle = '#7a3a1a'; c.beginPath(); c.moveTo(W * 0.52, H * 0.42); c.lineTo(W * 0.66, H * 0.26); c.lineTo(W * 0.8, H * 0.42); c.fill(); c.fillStyle = '#ffe14d'; c.beginPath(); c.arc(W * 0.2, H * 0.22, H * 0.1, 0, 7); c.fill(); }
    else if (tema === 'familia') { c.fillStyle = '#fff3e0'; c.fillRect(0, 0, W, H); for (let i = 0; i < 3; i++) { c.fillStyle = ['#f1c27d', '#e0a878', '#f1c27d'][i]; c.fillRect(W * (0.18 + i * 0.25), H * (0.3 + (i === 1 ? -0.08 : 0.05)), W * 0.16, W * 0.16); c.fillStyle = ['#ff8a1f', '#3d7be0', '#e94b8a'][i]; c.fillRect(W * (0.15 + i * 0.25), H * 0.62, W * 0.22, H * 0.38); } }
    else { const R = rng(semente); c.fillStyle = '#fafafa'; c.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) { c.fillStyle = ['#ef5350', '#42a5f5', '#ffca28', '#66bb6a'][i % 4]; c.beginPath(); c.arc(R() * W, R() * H, 10 + R() * 30, 0, 7); c.fill(); } }
  }, { px: 128 });
  p.position.z = 0.03; g.add(p);
  return { obj: g };
});
def('janela', ({ w = 1.6, h = 1.6, cortina = '#ffcc80', ceu = '#9fd8ff', noite = false } = {}) => {
  const g = new THREE.Group();
  g.add(caixa(w + 0.2, h + 0.2, 0.12, '#ffffff', { centro: true, r: 0.03 }));
  const v = placa(w, h, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, noite ? '#0d1b3d' : ceu); gr.addColorStop(1, noite ? '#28407a' : '#e6f6ff'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    if (noite) { c.fillStyle = '#fffbe0'; for (let i = 0; i < 12; i++) c.fillRect((i * 37) % W, (i * 53) % (H * 0.6), 2, 2); c.beginPath(); c.arc(W * 0.7, H * 0.25, H * 0.08, 0, 7); c.fill(); }
    else { c.fillStyle = '#ffffff'; c.globalAlpha = 0.85; for (const [x, y] of [[0.3, 0.3], [0.7, 0.2]]) { c.beginPath(); c.ellipse(W * x, H * y, W * 0.16, H * 0.05, 0, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillStyle = '#6cc04a'; c.fillRect(0, H * 0.8, W, H); } },
  { px: 128, emissivo: noite ? 0.6 : 1.1 });
  v.position.z = 0.065; g.add(v);
  g.add(caixa(0.06, h, 0.08, '#ffffff', { centro: true, z: 0.08 })); g.add(caixa(w, 0.06, 0.08, '#ffffff', { centro: true, z: 0.08 }));
  g.add(caixa(w + 0.4, 0.08, 0.25, '#ffffff', { centro: true, y: -h / 2 - 0.12, z: 0.1 }));
  for (const s of [-1, 1]) g.add(caixa(0.35, h + 0.4, 0.06, cortina, { tipo: 'tecido', centro: true, x: s * (w / 2 + 0.12), z: 0.16, r: 0.02 }));
  g.add(cilindro(0.025, 0.025, w + 1.0, '#8d6e63', { centro: true, rz: Math.PI / 2, y: h / 2 + 0.22, z: 0.16, s: 8 }));
  return { obj: g };
});
def('porta', ({ cor = '#a1663a' } = {}) => {
  const g = new THREE.Group(); g.add(caixa(1.15, 2.2, 0.08, cor, { tipo: 'madeira', r: 0.02 })); g.add(caixa(1.35, 2.35, 0.05, '#ffffff', { z: -0.03 }));
  for (const y of [0.5, 1.4]) g.add(caixa(0.8, 0.6, 0.1, clarear(cor, -0.08), { tipo: 'madeira', y }));
  g.add(esfera(0.06, '#ffca28', { tipo: 'metal', x: 0.42, y: 1.05, z: 0.08 }));
  return { obj: g };
});
def('luminaria', ({ cor = '#ffe0a0' } = {}) => { const g = new THREE.Group(); g.add(cilindro(0.22, 0.25, 0.05, '#333', { s: 14 })); g.add(cilindro(0.025, 0.025, 1.5, '#333', { tipo: 'metal', s: 6 }));
  g.add(cilindro(0.2, 0.32, 0.38, cor, { tipo: 'luz', y: 1.45, s: 16, extra: { intensidade: 1.4 } })); return { obj: g, caixa: { w: 0.5, d: 0.5, h: 1.8 } }; });
def('geladeira', ({ cor = '#e8eef3' } = {}) => { const g = new THREE.Group(); g.add(caixa(0.85, 1.9, 0.75, cor, { r: 0.06 })); g.add(caixa(0.86, 0.03, 0.77, '#b0bec5', { y: 1.2 }));
  for (const y of [0.55, 1.5]) g.add(caixa(0.05, 0.35, 0.06, '#90a4ae', { tipo: 'metal', x: 0.32, y, z: 0.4 }));
  for (let i = 0; i < 3; i++) g.add(caixa(0.12, 0.12, 0.02, ['#ef5350', '#ffd54f', '#66bb6a'][i], { x: -0.2 + i * 0.15, y: 1.55 - i * 0.12, z: 0.38 }));
  return { obj: g, caixa: { w: 0.85, d: 0.75, h: 1.9 } }; });
def('balcao', ({ w = 2.4, cor = '#f5f5f5', tampo = '#8d6e63' } = {}) => { const g = new THREE.Group(); g.add(caixa(w, 0.88, 0.65, cor, { r: 0.02 })); g.add(caixa(w + 0.05, 0.06, 0.7, tampo, { tipo: 'madeira', y: 0.88 }));
  for (let i = 0; i < Math.floor(w / 0.6); i++) g.add(caixa(0.18, 0.03, 0.02, '#90a4ae', { tipo: 'metal', x: -w / 2 + 0.3 + i * 0.6, y: 0.72, z: 0.33 }));
  g.add(cilindro(0.12, 0.1, 0.22, '#e57373', { x: -w / 2 + 0.4, y: 0.94, s: 12 })); g.add(caixa(0.35, 0.3, 0.25, '#424242', { x: w / 2 - 0.4, y: 0.94, r: 0.03 }));
  return { obj: g, caixa: { w, d: 0.7, h: 0.95 } }; });
def('cama', ({ cor = '#4fc3f7', colcha = '#ffffff', w = 1.2, l = 2.1 } = {}) => {
  const g = new THREE.Group(); g.add(caixa(w + 0.1, 0.35, l, '#8d6e63', { tipo: 'madeira', r: 0.03 })); g.add(caixa(w, 0.2, l - 0.05, '#fafafa', { tipo: 'tecido', y: 0.35, r: 0.06 }));
  g.add(caixa(w + 0.02, 0.12, l * 0.62, cor, { tipo: 'tecido', y: 0.5, z: l * 0.17, r: 0.05 })); g.add(caixa(w * 0.7, 0.14, 0.4, colcha, { tipo: 'tecido', y: 0.55, z: -l / 2 + 0.3, r: 0.07 }));
  g.add(caixa(w + 0.1, 0.9, 0.1, '#8d6e63', { tipo: 'madeira', z: -l / 2, r: 0.03 }));
  return { obj: g, caixa: { w: w + 0.1, d: l, h: 0.9 }, assentos: [{ x: w / 2 - 0.18, y: 0.56, z: 0.35, yaw: Math.PI / 2, deitar: { x: 0, y: 0.56, z: 0.15, yaw: Math.PI } }] };
});
def('criado_mudo', ({ cor = '#a1887f' } = {}) => {
  const g = new THREE.Group(); g.add(caixa(0.55, 0.6, 0.45, cor, { tipo: 'madeira', r: 0.03 }));
  const gav = new THREE.Group(); gav.name = 'gaveta'; gav.add(caixa(0.47, 0.2, 0.42, clarear(cor, 0.06), { tipo: 'madeira', y: -0.1, r: 0.02 })); gav.add(esfera(0.03, '#ffca28', { tipo: 'metal', z: 0.22 }));
  gav.position.set(0, 0.42, 0.02); g.add(gav);
  g.add(cilindro(0.09, 0.11, 0.06, '#5d4037', { y: 0.6, x: -0.12, s: 10 })); g.add(cilindro(0.015, 0.015, 0.22, '#5d4037', { y: 0.66, x: -0.12, s: 6 })); g.add(cilindro(0.1, 0.14, 0.15, '#fff2c4', { tipo: 'luz', x: -0.12, y: 0.86, s: 12, extra: { intensidade: 1.0 } }));
  return { obj: g, caixa: { w: 0.55, d: 0.45, h: 0.6 }, pontos: { gaveta: [0, 0.4, 0.3] }, gaveta: gav };
});
def('escrivaninha', ({ cor = '#ffffff' } = {}) => { const g = new THREE.Group(); g.add(caixa(1.3, 0.06, 0.65, cor, { y: 0.74, r: 0.02 })); g.add(caixa(0.45, 0.74, 0.62, cor, { x: 0.42, r: 0.02 })); g.add(caixa(0.05, 0.74, 0.6, cor, { x: -0.62 }));
  g.add(caixa(0.3, 0.04, 0.22, '#ef5350', { y: 0.78, x: -0.3, ry: 0.2 })); g.add(cilindro(0.05, 0.05, 0.12, '#42a5f5', { y: 0.78, x: -0.05, z: -0.15, s: 10 }));
  return { obj: g, caixa: { w: 1.3, d: 0.65, h: 0.8 }, pontos: { tampo: [0, 0.77, 0] } }; });
def('guarda_roupa', ({ cor = '#bcaaa4' } = {}) => { const g = new THREE.Group(); g.add(caixa(1.6, 2.2, 0.6, cor, { tipo: 'madeira', r: 0.03 })); g.add(caixa(0.02, 2.0, 0.62, clarear(cor, -0.3), { y: 0.1 }));
  for (const x of [-0.1, 0.1]) g.add(caixa(0.04, 0.3, 0.05, '#ffca28', { tipo: 'metal', x, y: 1.1, z: 0.32 })); return { obj: g, caixa: { w: 1.6, d: 0.6, h: 2.2 } }; });
def('brinquedos', ({ semente = 4 } = {}) => { const g = new THREE.Group(); const R = rng(semente);
  for (let i = 0; i < 6; i++) g.add(caixa(0.18, 0.18, 0.18, ['#e53935', '#1e88e5', '#fdd835', '#43a047'][i % 4], { x: (R() - 0.5) * 0.8, y: i > 3 ? 0.18 : 0, z: (R() - 0.5) * 0.5, ry: R() * 3, r: 0.03 }));
  g.add(esfera(0.18, '#ff7043', { x: 0.5, y: 0.18, z: 0.2, s: 14 })); return { obj: g }; });
def('poster', ({ w = 0.7, h = 1.0, cor = '#7e57c2', icone = 'estrela' } = {}) => ({ obj: placa(w, h, (c, W, H) => { c.fillStyle = cor; c.fillRect(0, 0, W, H); c.fillStyle = '#ffeb3b'; if (icone === 'estrela') TX.estrela(c, W / 2, H * 0.45, W * 0.3, W * 0.13, 5); else { c.beginPath(); c.arc(W / 2, H * 0.45, W * 0.3, 0, 7); c.fill(); } c.fillStyle = '#ffffff'; c.fillRect(W * 0.15, H * 0.82, W * 0.7, H * 0.06); }, { px: 128 }) }));
def('relogio_parede', () => { const g = new THREE.Group(); const r = new THREE.Mesh(gCil(0.28, 0.28, 0.06, 24), mat('#ffffff', 'liso')); r.rotation.x = Math.PI / 2; g.add(r);
  const t = new THREE.Mesh(gToro(0.28, 0.035, 24), mat('#37474f', 'liso')); g.add(t);
  const pp = caixa(0.03, 0.2, 0.02, '#222', { centro: true, y: 0.08, z: 0.04 }); g.add(pp); const pg = caixa(0.03, 0.14, 0.02, '#222', { centro: true, x: 0.05, y: 0.02, z: 0.05 }); pg.rotation.z = -1.2; g.add(pg); return { obj: g }; });

// ------------------------------------------------------------------ objetos de mão e de mesa
def('laptop', ({ aceso = true } = {}) => { const g = new THREE.Group(); g.add(caixa(0.42, 0.025, 0.3, '#90a4ae', { tipo: 'metal', r: 0.01 }));
  const t = new THREE.Group(); t.add(caixa(0.42, 0.28, 0.02, '#78909c', { tipo: 'metal', r: 0.01 })); t.add(caixa(0.38, 0.24, 0.022, aceso ? '#9ad0ff' : '#111', { tipo: aceso ? 'tela' : 'liso', y: 0.02, z: 0.003, extra: { intensidade: 1.3 } }));
  t.position.set(0, 0.02, -0.15); t.rotation.x = -0.3; g.add(t); return { obj: g }; });
def('pilha_contas', ({ n = 9 } = {}) => { const g = new THREE.Group(); const R = rng(n);
  for (let i = 0; i < n; i++) { const e = new THREE.Group(); e.add(caixa(0.34, 0.012, 0.22, '#ffffff', { r: 0.002 }));
    const s = placa(0.32, 0.2, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#e53935'; c.font = `700 ${H * 0.3}px Fredoka`; c.fillText('CONTA', W * 0.08, H * 0.34); c.fillStyle = '#9e9e9e'; for (let k = 0; k < 3; k++) c.fillRect(W * 0.08, H * (0.5 + k * 0.14), W * (0.8 - k * 0.15), H * 0.05); }, { px: 128 });
    s.rotation.x = -Math.PI / 2; s.position.y = 0.0065; e.add(s); e.position.set((R() - 0.5) * 0.05, i * 0.013, (R() - 0.5) * 0.05); e.rotation.y = (R() - 0.5) * 0.5; g.add(e); }
  return { obj: g }; });
def('envelope', () => { const g = new THREE.Group(); g.add(caixa(0.3, 0.01, 0.2, '#fff8e1', { r: 0.002 })); const s = placa(0.28, 0.18, (c, W, H) => { c.fillStyle = '#fff8e1'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c9b48a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(W / 2, H * 0.55); c.lineTo(W, 0); c.stroke(); c.fillStyle = '#e53935'; c.font = `700 ${H * 0.22}px Fredoka`; c.fillText('CONTA', W * 0.3, H * 0.88); }, { px: 96 });
  s.rotation.x = -Math.PI / 2; s.position.y = 0.006; g.add(s); return { obj: g }; });
def('papel', () => ({ obj: caixa(0.22, 0.3, 0.01, '#ffffff', { centro: true, r: 0.002 }) }));
def('xicara', ({ cor = '#ffffff' } = {}) => { const g = new THREE.Group(); g.add(cilindro(0.05, 0.04, 0.09, cor, { s: 12 })); const a = new THREE.Mesh(gToro(0.03, 0.01, 10), mat(cor)); a.position.set(0.055, 0.05, 0); g.add(a); g.add(cilindro(0.045, 0.045, 0.005, '#4e342e', { y: 0.085, s: 12 })); return { obj: g }; });
def('celular', () => { const g = new THREE.Group(); g.add(caixa(0.08, 0.15, 0.012, '#212121', { centro: true, r: 0.01 })); g.add(caixa(0.07, 0.13, 0.013, '#64b5f6', { tipo: 'tela', centro: true, z: 0.001, extra: { intensidade: 1.2 } })); return { obj: g }; });
def('livro', ({ cor = '#1e88e5' } = {}) => { const g = new THREE.Group(); g.add(caixa(0.22, 0.04, 0.3, cor, { r: 0.008 })); g.add(caixa(0.2, 0.032, 0.29, '#fffde7', { y: 0.004, x: 0.012 })); return { obj: g }; });
def('sorvete', ({ bolas = 1 } = {}) => { const g = new THREE.Group(); const c = cone(0.06, 0.18, '#e0b070', { s: 10 }); c.rotation.x = Math.PI; c.position.y = 0.09; g.add(c);
  for (let i = 0; i < bolas; i++) g.add(esfera(0.07, ['#ff8fb8', '#8fd3ff', '#fff59d'][i % 3], { y: 0.03 + i * 0.1 + 0.05, s: 12 })); return { obj: g }; });
def('bigode_falso', () => { const g = new THREE.Group(); const m = mat('#3a2416', 'fosco'); for (const x of [-1, 1]) { const b = caixa(0.11, 0.045, 0.035, m, { centro: true, x: x * 0.055, r: 0.018 }); b.rotation.z = x * -0.3; g.add(b); } return { obj: g }; });
def('bola', ({ cor = '#ff7043' } = {}) => ({ obj: esfera(0.14, cor, { y: 0.14, s: 16 }) }));
def('presente', ({ cor = '#e53935', fita = '#ffd54f', t = 0.4 } = {}) => { const g = new THREE.Group(); g.add(caixa(t, t * 0.8, t, cor, { r: 0.02 })); g.add(caixa(t + 0.01, t * 0.8 + 0.01, 0.06, fita)); g.add(caixa(0.06, t * 0.8 + 0.01, t + 0.01, fita));
  g.add(esfera(0.06, fita, { y: t * 0.82, s: 10, esc: [1.6, 0.8, 0.8] })); return { obj: g, caixa: { w: t, d: t, h: t * 0.8 } }; });

// ------------------------------------------------------------------ festa
def('bolo', ({ texto = '', velas = 3, cor = '#ffffff', cobertura = '#ff8fb8' } = {}) => {
  const g = new THREE.Group(); g.add(cilindro(0.34, 0.34, 0.22, cor, { s: 24 })); g.add(cilindro(0.25, 0.25, 0.18, cor, { y: 0.22, s: 24 }));
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; g.add(esfera(0.05, cobertura, { x: Math.cos(a) * 0.34, y: 0.22, z: Math.sin(a) * 0.34, s: 8 })); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.add(esfera(0.035, '#e53935', { x: Math.cos(a) * 0.18, y: 0.42, z: Math.sin(a) * 0.18, s: 8 })); }
  if (texto) { const tx = placa(0.5, 0.26, (c, W, H) => { c.font = `700 ${H * 0.9}px Fredoka`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = H * 0.12; c.strokeStyle = '#e65100'; c.strokeText(texto, W / 2, H / 2); c.fillStyle = '#ffd23f'; c.fillText(texto, W / 2, H / 2); }, { px: 128, emissivo: 0.4 });
    tx.position.set(0, 0.6, 0); g.add(tx); }
  else for (let i = 0; i < velas; i++) { const x = (i - (velas - 1) / 2) * 0.1; g.add(cilindro(0.015, 0.015, 0.14, '#4fc3f7', { x, y: 0.4, s: 6 })); g.add(esfera(0.025, '#ffcc33', { tipo: 'luz', x, y: 0.57, s: 8, extra: { intensidade: 3 } })); }
  return { obj: g };
});
def('baloes', ({ n = 5, semente = 5 } = {}) => { const g = new THREE.Group(); const R = rng(semente);
  for (let i = 0; i < n; i++) { const x = (R() - 0.5) * 0.6, z = (R() - 0.5) * 0.4, y = 1.6 + R() * 0.5; const cor = ['#ff5c8a', '#4fc3f7', '#ffd54f', '#81c784', '#ba68c8', '#ff8a65'][i % 6];
    g.add(esfera(0.2, mat(cor, 'liso'), { x, y, z, s: 16, esc: [1, 1.15, 1] }));
    const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, y - 0.2, 4), mat('#ffffff')); fio.position.set(x / 2, (y - 0.2) / 2, z / 2); fio.rotation.z = Math.atan2(x / 2, y); g.add(fio); }
  return { obj: g };
});
def('bandeirinhas', ({ w = 6, cores = ['#ff5c8a', '#4fc3f7', '#ffd54f', '#81c784', '#ba68c8', '#ff8a65'], queda = 0.35 } = {}) => {
  const g = new THREE.Group(); const n = Math.round(w / 0.35);
  for (let i = 0; i < n; i++) { const u = i / (n - 1); const x = -w / 2 + u * w, y = -Math.sin(Math.PI * u) * queda;
    const tri = new THREE.Shape(); tri.moveTo(-0.13, 0); tri.lineTo(0.13, 0); tri.lineTo(0, -0.3); tri.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat(cores[i % cores.length], 'tecido', { lados: true })); m.position.set(x, y, 0); g.add(m); }
  const corda = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-w / 2, 0, 0), new THREE.Vector3(0, -queda, 0), new THREE.Vector3(w / 2, 0, 0)]), 20, 0.01, 4), mat('#ffffff')); g.add(corda);
  return { obj: g };
});
def('faixa', ({ texto = 'FELIZ ANIVERSÁRIO!', w = 4, cor = '#ff4f8b', fundo = '#fff5fa' } = {}) => ({ obj: txt(w, w * 0.16, texto, { fundo, corTexto: cor, borda: cor, fonte: 'Lilita One', peso: 400, px: 160 }) }));

// ------------------------------------------------------------------ hospital e escola
def('cama_hospital', () => {
  const g = new THREE.Group(); const mf = mat('#cfd8dc', 'metal');
  g.add(caixa(1.0, 0.14, 2.0, mf, { y: 0.48, r: 0.03 })); g.add(caixa(0.95, 0.16, 1.95, '#ffffff', { tipo: 'tecido', y: 0.62, r: 0.05 }));
  g.add(caixa(0.98, 0.1, 1.2, '#81d4fa', { tipo: 'tecido', y: 0.74, z: 0.35, r: 0.04 })); g.add(caixa(0.6, 0.14, 0.4, '#ffffff', { tipo: 'tecido', y: 0.78, z: -0.7, r: 0.06 }));
  for (const z of [-1.0, 1.0]) g.add(caixa(1.05, z < 0 ? 1.0 : 0.7, 0.06, '#90a4ae', { tipo: 'metal', z, r: 0.02 }));
  for (const x of [-0.42, 0.42]) for (const z of [-0.9, 0.9]) { g.add(caixa(0.05, 0.42, 0.05, mf, { x, z })); g.add(esfera(0.05, '#424242', { x, y: 0.05, z, s: 8 })); }
  return { obj: g, caixa: { w: 1.05, d: 2.1, h: 1.0 }, assentos: [{ x: 0.32, y: 0.7, z: 0.3, yaw: Math.PI / 2, deitar: { x: 0, y: 0.7, z: 0.1, yaw: Math.PI } }] };
});
def('monitor_cardiaco', () => { const g = new THREE.Group(); g.add(cilindro(0.03, 0.03, 1.3, '#90a4ae', { tipo: 'metal', s: 6 })); g.add(cilindro(0.25, 0.25, 0.04, '#607d8b', { s: 12 }));
  g.add(caixa(0.5, 0.38, 0.12, '#37474f', { y: 1.3, r: 0.03 })); const tela = placa(0.42, 0.3, (c, W, H) => { c.fillStyle = '#04140a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3cff7a'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x < W; x += 2) { const k = (x % 60); c.lineTo(x, H / 2 - (k > 25 && k < 32 ? (k - 25) * 6 : k >= 32 && k < 38 ? (38 - k) * 6 - 20 : 0)); } c.stroke(); }, { px: 128, emissivo: 1.2 });
  tela.position.set(0, 1.49, 0.065); g.add(tela); return { obj: g, caixa: { w: 0.5, d: 0.5, h: 1.6 } }; });
def('soro', () => { const g = new THREE.Group(); g.add(cilindro(0.02, 0.02, 1.9, '#b0bec5', { tipo: 'metal', s: 6 })); g.add(cilindro(0.25, 0.25, 0.04, '#78909c', { s: 10 })); g.add(caixa(0.18, 0.28, 0.06, '#e1f5fe', { tipo: 'vidro', y: 1.6, x: 0.1, extra: { opacity: 0.7 } })); return { obj: g, caixa: { w: 0.5, d: 0.5, h: 1.9 } }; });
def('cortina_hospital', ({ w = 2.4 } = {}) => { const g = new THREE.Group(); for (let i = 0; i < w / 0.3; i++) g.add(caixa(0.32, 2.2, 0.06, i % 2 ? '#b2dfdb' : '#a7d7d1', { tipo: 'tecido', x: -w / 2 + i * 0.3, z: (i % 2) * 0.06 })); g.add(cilindro(0.02, 0.02, w + 0.3, '#cfd8dc', { tipo: 'metal', centro: true, rz: Math.PI / 2, y: 2.3, s: 6 })); return { obj: g, caixa: { w, d: 0.2, h: 2.3 } }; });
def('carteira', ({ cor = '#90caf9' } = {}) => { const g = new THREE.Group(); const mf = mat('#78909c', 'metal');
  g.add(caixa(0.7, 0.05, 0.5, '#d7b58a', { tipo: 'madeira', y: 0.7, z: 0.12, r: 0.01 })); for (const x of [-0.3, 0.3]) g.add(caixa(0.04, 0.7, 0.04, mf, { x, z: 0.3 }));
  g.add(caixa(0.45, 0.05, 0.42, cor, { y: 0.44, z: -0.35 })); for (const x of [-0.18, 0.18]) for (const z of [-0.52, -0.18]) g.add(caixa(0.04, 0.44, 0.04, mf, { x, z })); g.add(caixa(0.45, 0.35, 0.04, cor, { y: 0.55, z: -0.57 }));
  return { obj: g, caixa: { w: 0.7, d: 1.0, h: 0.75 }, assentos: [{ x: 0, y: 0.48, z: -0.33, yaw: 0 }] }; });
def('quadro_negro', ({ w = 3.6, texto = '2 + 2 = 4' } = {}) => { const g = new THREE.Group(); g.add(caixa(w + 0.2, 1.5, 0.08, '#8d6e63', { tipo: 'madeira', centro: true }));
  const p = placa(w, 1.3, (c, W, H) => { c.fillStyle = '#2e5d43'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = `600 ${H * 0.2}px Fredoka`; c.fillText(texto, W * 0.08, H * 0.35); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3; c.beginPath(); c.arc(W * 0.75, H * 0.55, H * 0.2, 0, 7); c.stroke(); c.fillRect(W * 0.08, H * 0.6, W * 0.35, 3); }, { px: 160 });
  p.position.z = 0.045; g.add(p); g.add(caixa(w, 0.06, 0.15, '#8d6e63', { tipo: 'madeira', centro: true, y: -0.75, z: 0.06 })); return { obj: g }; });
def('globo', () => { const g = new THREE.Group(); g.add(cilindro(0.12, 0.14, 0.05, '#5d4037', { s: 10 })); g.add(cilindro(0.015, 0.015, 0.2, '#5d4037', { y: 0.05, s: 6 }));
  const t = TX.canvasTex(128, 64, (c, W, H) => { c.fillStyle = '#4fc3f7'; c.fillRect(0, 0, W, H); c.fillStyle = '#66bb6a'; for (const [x, y, r] of [[30, 25, 14], [70, 35, 18], [100, 20, 10], [50, 50, 9]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0.4, 0, 7); c.fill(); } });
  const s = new THREE.Mesh(gEsf(0.18, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 })); s.position.y = 0.42; s.castShadow = true; g.add(s); return { obj: g }; });

// ------------------------------------------------------------------ praia
def('guarda_sol', ({ cor = '#ff5252' } = {}) => { const g = new THREE.Group(); g.add(cilindro(0.03, 0.03, 2.3, '#eeeeee', { tipo: 'metal', s: 6 }));
  const tex = TX.canvasTex(256, 64, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : cor; c.fillRect(i * W / 8, 0, W / 8, H); } });
  const k = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.55, 16, 1, true), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.7 })); k.position.y = 2.35; k.castShadow = true; g.add(k); return { obj: g, caixa: { w: 0.3, d: 0.3, h: 2.6 } }; });
def('toalha', ({ cor = '#29b6f6' } = {}) => { const tex = TX.canvasTex(64, 128, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : cor; c.fillRect(0, i * H / 8, W, H / 8); } });
  const m = new THREE.Mesh(gBox(0.9, 0.02, 1.8, 0.005), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); m.position.y = 0.01; m.receiveShadow = true; return { obj: m }; });
def('castelo_areia', () => { const g = new THREE.Group(); const m = mat('#e8c98a', 'areia'); g.add(caixa(0.8, 0.3, 0.8, m, { r: 0.04 }));
  for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) { g.add(cilindro(0.12, 0.14, 0.5, m, { x, z, s: 10 })); g.add(cone(0.15, 0.15, m, { x, y: 0.5, z, s: 10 })); }
  g.add(caixa(0.02, 0.25, 0.15, '#e53935', { y: 0.65, x: 0.3, z: 0.3 })); return { obj: g, caixa: { w: 0.9, d: 0.9, h: 0.8 } }; });
def('pier', ({ l = 8 } = {}) => { const g = new THREE.Group(); const m = mat('#8d6e63', 'madeira', { tabuas: 8 });
  g.add(caixa(2.2, 0.15, l, m, { y: 0.35, r: 0.02 })); for (let i = 0; i <= l / 2; i++) for (const x of [-1.0, 1.0]) g.add(cilindro(0.1, 0.1, 1.2, '#6d4c41', { tipo: 'madeira', x, y: -0.7, z: -l / 2 + i * 2, s: 8 }));
  return { obj: g }; });

// catálogo para o Python conferir nomes (node: import('./props.js') não roda sem DOM; ver catalogo.js)
export const NOMES = Object.keys(P);
