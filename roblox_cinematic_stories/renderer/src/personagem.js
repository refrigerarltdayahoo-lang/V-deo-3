// Personagem blocado (estética clássica de jogo de blocos), modelo original.
// Rig: raiz(chão) > pelve > tronco > pescoço > cabeça; ombro > cotovelo > mão; quadril > joelho > tornozelo.
// A aparência vem só da config: o mesmo id gera sempre o mesmo boneco (consistência entre planos).
import * as THREE from 'three';
import { mat, gBox, gCil, gEsf, gCone, gToro, cor, clarear, clamp } from './nucleo.js';
import * as TX from './texturas.js';
import { texturaRosto, EXPRESSOES } from './rostos.js';

const IDADES = {
  //            perna  tronco(l,a,p)       braço  cabeça
  bebe:        { perna: 0.30, tronco: [0.46, 0.40, 0.30], braco: 0.34, cabeca: 0.38, pe: 0.05 },
  crianca:     { perna: 0.50, tronco: [0.56, 0.50, 0.30], braco: 0.50, cabeca: 0.40, pe: 0.06 },
  adolescente: { perna: 0.64, tronco: [0.64, 0.62, 0.32], braco: 0.62, cabeca: 0.42, pe: 0.07 },
  adulto:      { perna: 0.74, tronco: [0.72, 0.72, 0.36], braco: 0.72, cabeca: 0.44, pe: 0.08 },
  idoso:       { perna: 0.70, tronco: [0.72, 0.70, 0.38], braco: 0.70, cabeca: 0.44, pe: 0.08 },
};
const CORPOS = { padrao: [1, 1], robusto: [1.16, 1.28], magro: [0.9, 0.92], forte: [1.12, 1.1] };

function rb(w, h, d, m, x = 0, y = 0, z = 0, r) {
  const me = new THREE.Mesh(gBox(w, h, d, r ?? Math.min(w, h, d) * 0.18), m);
  me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; return me;
}
function sp(r, m, x, y, z, esc) { const me = new THREE.Mesh(gEsf(r, 16), m); me.position.set(x, y, z); if (esc) me.scale.set(...esc); me.castShadow = true; return me; }
function decalque(w, h, tex, z, y = 0) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(0, y, z); p.renderOrder = 2; return p;
}

// ------------------------------------------------------------------ estampa/detalhes da roupa (frente do tronco)
function texturaRoupa(roupa, pele) {
  return TX.canvasTex(256, 256, (g, w, h) => {
    const det = roupa.detalhe || '#ffffff', tipo = roupa.tipo || 'camiseta';
    const esc = clarear(roupa.camisa, -0.18).getStyle();
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (roupa.estampa === 'listras') { g.fillStyle = det; for (let y = 30; y < h; y += 56) g.fillRect(0, y, w, 24); }
    if (tipo === 'camiseta' || tipo === 'moletom' || tipo === 'trico') { g.strokeStyle = esc; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, -20, 62, 0.2, Math.PI - 0.2); g.stroke(); }
    if (tipo === 'regata') { g.fillStyle = pele; g.beginPath(); g.moveTo(50, 0); g.quadraticCurveTo(w / 2, 120, w - 50, 0); g.fill(); g.fillRect(0, 0, 40, 110); g.fillRect(w - 40, 0, 40, 110); }
    if (tipo === 'camisa' || tipo === 'polo' || tipo === 'uniforme') {
      g.fillStyle = tipo === 'uniforme' ? clarear(roupa.camisa, 0.1).getStyle() : det;
      g.beginPath(); g.moveTo(w / 2 - 70, 0); g.lineTo(w / 2, 58); g.lineTo(w / 2 + 70, 0); g.lineTo(w / 2 + 30, 0); g.lineTo(w / 2, 30); g.lineTo(w / 2 - 30, 0); g.fill();
      g.fillStyle = esc; for (let y = 80; y < (tipo === 'polo' ? 130 : 240); y += 44) { g.beginPath(); g.arc(w / 2, y, 7, 0, 7); g.fill(); }
      if (tipo !== 'polo') { g.strokeStyle = esc; g.lineWidth = 5; g.strokeRect(w - 96, 92, 52, 46); }
      if (tipo === 'uniforme') { g.fillStyle = det; g.fillRect(w - 86, 100, 32, 10); g.fillRect(w - 75, 89, 10, 32); }
    }
    if (tipo === 'terno' || tipo === 'jaqueta' || tipo === 'trico') {
      const dentro = tipo === 'terno' ? '#ffffff' : (roupa.dentro || '#f2f2f2');
      if (tipo !== 'trico') { g.fillStyle = dentro; g.beginPath(); g.moveTo(w / 2 - 54, 0); g.lineTo(w / 2, 150); g.lineTo(w / 2 + 54, 0); g.fill(); }
      if (tipo === 'terno') { g.fillStyle = roupa.gravata || '#c62828'; g.beginPath(); g.moveTo(w / 2 - 12, 8); g.lineTo(w / 2 + 12, 8); g.lineTo(w / 2 + 18, 120); g.lineTo(w / 2, 142); g.lineTo(w / 2 - 18, 120); g.fill(); }
      g.strokeStyle = esc; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2 - 54, 0); g.lineTo(w / 2, 150); g.lineTo(w / 2 + 54, 0); g.stroke();
      g.fillStyle = tipo === 'trico' ? '#f4ead2' : esc; for (let y = tipo === 'trico' ? 60 : 170; y < 250; y += tipo === 'trico' ? 48 : 40) { g.beginPath(); g.arc(w / 2, y, tipo === 'trico' ? 9 : 6, 0, 7); g.fill(); }
      if (tipo === 'jaqueta') { g.strokeStyle = '#d8d8d8'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 150); g.lineTo(w / 2, h); g.stroke(); }
    }
    if (tipo === 'moletom') { g.strokeStyle = esc; g.lineWidth = 6; g.strokeRect(60, 150, w - 120, 80); g.beginPath(); g.moveTo(108, 20); g.lineTo(104, 90); g.moveTo(148, 20); g.lineTo(152, 90); g.stroke(); }
    if (tipo === 'vestido') { g.fillStyle = esc; g.fillRect(0, h - 40, w, 16); }
    const e = roupa.estampa || '';
    g.fillStyle = det; g.strokeStyle = clarear(det, -0.35).getStyle(); g.lineWidth = 6;
    if (e === 'estrela') { TX.estrela(g, w / 2, 132, 56, 24, 5); g.stroke(); }
    if (e === 'coracao') { g.beginPath(); g.moveTo(w / 2, 180); g.bezierCurveTo(w / 2 - 80, 120, w / 2 - 40, 60, w / 2, 100); g.bezierCurveTo(w / 2 + 40, 60, w / 2 + 80, 120, w / 2, 180); g.fill(); g.stroke(); }
    if (e === 'raio') { g.beginPath(); g.moveTo(w / 2 + 10, 60); g.lineTo(w / 2 - 40, 140); g.lineTo(w / 2, 140); g.lineTo(w / 2 - 14, 200); g.lineTo(w / 2 + 44, 116); g.lineTo(w / 2 + 6, 116); g.closePath(); g.fill(); g.stroke(); }
    if (e === 'sorriso') { g.beginPath(); g.arc(w / 2, 132, 52, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#222'; g.beginPath(); g.arc(w / 2 - 18, 120, 7, 0, 7); g.arc(w / 2 + 18, 120, 7, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#222'; g.beginPath(); g.arc(w / 2, 136, 26, 0.3, Math.PI - 0.3); g.stroke(); }
    if (e.startsWith('numero:') || e.startsWith('texto:')) {
      const txt = e.split(':')[1]; g.font = `700 ${txt.length > 2 ? 64 : 110}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeText(txt, w / 2, 140); g.fillText(txt, w / 2, 140);
    }
  });
}

// ------------------------------------------------------------------ cabelos
function cabelo(estilo, corC, s) {
  const g = new THREE.Group(); if (!estilo || estilo === 'careca') return g;
  const m = mat(corC, 'liso');
  const base = () => {
    g.add(rb(s * 1.08, s * 0.3, s * 1.08, m, 0, s * 0.9, -s * 0.01, s * 0.1));
    g.add(rb(s * 1.08, s * 0.66, s * 0.2, m, 0, s * 0.64, -s * 0.46, s * 0.08));
    g.add(rb(s * 0.07, s * 0.4, s * 0.62, m, s * 0.5, s * 0.76, -s * 0.18, s * 0.03));
    g.add(rb(s * 0.07, s * 0.4, s * 0.62, m, -s * 0.5, s * 0.76, -s * 0.18, s * 0.03));
  };
  switch (estilo) {
    case 'curto': base(); g.add(rb(s * 0.98, s * 0.14, s * 0.16, m, 0, s * 0.86, s * 0.46, s * 0.05)); break;
    case 'topete': { base(); const t = rb(s * 0.8, s * 0.26, s * 0.5, m, 0, s * 1.07, s * 0.24, s * 0.1); t.rotation.x = -0.32; g.add(t);
      g.add(rb(s * 0.98, s * 0.14, s * 0.16, m, 0, s * 0.88, s * 0.46, s * 0.05)); break; }
    case 'espetado': base(); for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(gCone(s * 0.17, s * 0.36, 4), m); const a = (i / 7) * Math.PI * 2;
      c.position.set(Math.cos(a) * s * 0.28, s * 1.12, Math.sin(a) * s * 0.28 + s * 0.04); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); c.castShadow = true; g.add(c); } break;
    case 'longo': base(); g.add(rb(s * 1.1, s * 1.1, s * 0.24, m, 0, s * 0.38, -s * 0.45, s * 0.08));
      g.add(rb(s * 0.14, s * 0.9, s * 0.5, m, s * 0.51, s * 0.42, -s * 0.18, s * 0.05)); g.add(rb(s * 0.14, s * 0.9, s * 0.5, m, -s * 0.51, s * 0.42, -s * 0.18, s * 0.05));
      g.add(rb(s * 1.0, s * 0.16, s * 0.16, m, 0, s * 0.86, s * 0.46, s * 0.05)); break;
    case 'bob': base(); g.add(rb(s * 1.12, s * 0.62, s * 0.3, m, 0, s * 0.5, -s * 0.42, s * 0.08));
      g.add(rb(s * 0.15, s * 0.62, s * 0.7, m, s * 0.52, s * 0.52, -s * 0.06, s * 0.06)); g.add(rb(s * 0.15, s * 0.62, s * 0.7, m, -s * 0.52, s * 0.52, -s * 0.06, s * 0.06));
      g.add(rb(s * 1.0, s * 0.18, s * 0.16, m, 0, s * 0.84, s * 0.46, s * 0.05)); break;
    case 'rabo': { base(); g.add(sp(s * 0.12, m, 0, s * 0.82, -s * 0.6)); const r = rb(s * 0.26, s * 0.7, s * 0.26, m, 0, s * 0.5, -s * 0.72, s * 0.1); r.rotation.x = 0.35; g.add(r);
      g.add(rb(s * 0.98, s * 0.14, s * 0.16, m, 0, s * 0.86, s * 0.46, s * 0.05)); break; }
    case 'coque': base(); g.add(sp(s * 0.26, m, 0, s * 1.12, -s * 0.16)); g.add(rb(s * 0.98, s * 0.14, s * 0.16, m, 0, s * 0.86, s * 0.46, s * 0.05)); break;
    case 'chiquinhas': base(); g.add(sp(s * 0.2, m, s * 0.62, s * 0.78, -s * 0.12)); g.add(sp(s * 0.2, m, -s * 0.62, s * 0.78, -s * 0.12));
      g.add(rb(s * 0.98, s * 0.16, s * 0.16, m, 0, s * 0.86, s * 0.46, s * 0.05)); break;
    case 'cacheado': for (let i = 0; i < 26; i++) { const a = (i * 2.39996) % (Math.PI * 2), k = i / 26; const r = s * 0.56, el = 0.15 + k * 1.25;
      if (Math.sin(a) > 0.55 && el < 0.9) continue;
      g.add(sp(s * 0.22, m, Math.cos(a) * Math.cos(el) * r, s * 0.72 + Math.sin(el) * r * 0.75, Math.sin(a) * Math.cos(el) * r - s * 0.04)); } break;
    case 'calvo': // coroa de cabelo rente atrás e nos lados (acima da orelha), sem volume
      g.add(rb(s * 1.04, s * 0.26, s * 0.2, m, 0, s * 0.56, -s * 0.44, s * 0.06));
      for (const sx of [-1, 1]) g.add(rb(s * 0.05, s * 0.18, s * 0.3, m, sx * s * 0.5, s * 0.64, -s * 0.3, s * 0.025));
      g.add(rb(s * 1.06, s * 0.36, s * 0.16, m, 0, s * 0.6, -s * 0.47, s * 0.05)); break;
    case 'franja': base(); g.add(rb(s * 1.04, s * 0.24, s * 0.14, m, 0, s * 0.8, s * 0.48, s * 0.05)); break;
    case 'moicano': for (let i = 0; i < 5; i++) g.add(rb(s * 0.18, s * 0.28, s * 0.2, m, 0, s * 1.06, s * (0.36 - i * 0.2), s * 0.04)); break;
    default: base();
  }
  return g;
}

// ------------------------------------------------------------------ acessórios
function acessorio(nome, corA, s, dim, mats) {
  const g = new THREE.Group(); g.userData.onde = 'cabeca';
  const m = mat(corA || '#222222', 'liso');
  const zf = s / 2 + 0.006;
  switch (nome) {
    case 'oculos': { const fm = mat(corA || '#2a2a2a', 'liso');
      for (const x of [-0.19, 0.19]) { const t = new THREE.Mesh(gToro(s * 0.12, s * 0.022, 20), fm); t.position.set(x * s, s * 0.54, zf + s * 0.02); g.add(t);
        const v = new THREE.Mesh(new THREE.CircleGeometry(s * 0.12, 20), mat('#cfefff', 'vidro', { opacity: 0.25 })); v.position.set(x * s, s * 0.54, zf + s * 0.018); g.add(v); }
      g.add(rb(s * 0.14, s * 0.03, s * 0.03, fm, 0, s * 0.56, zf + s * 0.02, 0.004));
      for (const x of [-0.5, 0.5]) g.add(rb(s * 0.03, s * 0.03, s * 0.5, fm, x * s * 1.02, s * 0.56, s * 0.25, 0.004)); break; }
    case 'bone': { const dome = sp(s * 0.56, m, 0, s * 0.86, 0, [1, 0.5, 1]); g.add(dome); g.add(rb(s * 0.9, s * 0.05, s * 0.5, m, 0, s * 0.9, s * 0.62, 0.01));
      g.add(sp(s * 0.06, mat(clarear(corA || '#222', 0.2), 'liso'), 0, s * 1.15, 0)); break; }
    case 'chapeu_festa': { const tex = TX.canvasTex(128, 128, (c, w, h) => { c.fillStyle = corA || '#4fc3f7'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 14); });
      const k = new THREE.Mesh(gCone(s * 0.26, s * 0.62, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })); k.position.set(0, s * 1.3, 0); k.rotation.z = 0.12; k.castShadow = true; g.add(k);
      g.add(sp(s * 0.08, mat('#ffd54f', 'liso'), -s * 0.04, s * 1.62, 0)); break; }
    case 'chapeu': { g.add(new THREE.Mesh(gCil(s * 0.78, s * 0.78, s * 0.05, 24), m)); g.children[0].position.set(0, s * 0.98, 0);
      const c = new THREE.Mesh(gCil(s * 0.45, s * 0.52, s * 0.42, 20), m); c.position.set(0, s * 1.2, 0); g.add(c);
      const f = new THREE.Mesh(gCil(s * 0.53, s * 0.53, s * 0.08, 20), mat('#222', 'liso')); f.position.set(0, s * 1.04, 0); g.add(f); g.children.forEach((x) => (x.castShadow = true)); break; }
    case 'coroa': { const gm = mat('#ffcc33', 'metal'); const b = new THREE.Mesh(gCil(s * 0.4, s * 0.4, s * 0.16, 8, true), gm); b.position.y = s * 1.1; g.add(b);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const c = new THREE.Mesh(gCone(s * 0.07, s * 0.18, 4), gm); c.position.set(Math.cos(a) * s * 0.38, s * 1.26, Math.sin(a) * s * 0.38); g.add(c); } break; }
    case 'laco': { const lm = mat(corA || '#ff4081', 'liso'); const a = new THREE.Mesh(gCone(s * 0.14, s * 0.24, 4), lm); a.rotation.z = Math.PI / 2; a.position.set(s * 0.16, s * 1.08, s * 0.1);
      const b = a.clone(); b.rotation.z = -Math.PI / 2; b.position.x = -s * 0.16; g.add(a, b, sp(s * 0.07, lm, 0, s * 1.08, s * 0.1)); break; }
    case 'fone': { const t = new THREE.Mesh(gToro(s * 0.6, s * 0.05, 24), m); t.position.set(0, s * 0.6, 0); t.scale.set(1, 1, 0.3); t.rotation.y = Math.PI / 2; g.add(t);
      for (const x of [-1, 1]) g.add(rb(s * 0.12, s * 0.3, s * 0.3, m, x * s * 0.58, s * 0.5, 0)); break; }
    case 'bigode': { const bm = mat(corA || '#3a2416', 'fosco');
      for (const x of [-1, 1]) { const b = rb(s * 0.26, s * 0.1, s * 0.08, bm, x * s * 0.12, s * 0.37, zf + s * 0.03, s * 0.04); b.rotation.z = x * -0.25; g.add(b); } break; }
    case 'barba': { const bm = mat(corA || '#3a2416', 'fosco'); g.add(rb(s * 0.92, s * 0.32, s * 0.14, bm, 0, s * 0.15, zf - s * 0.02, s * 0.06));
      g.add(rb(s * 0.12, s * 0.4, s * 0.9, bm, s * 0.49, s * 0.3, 0, 0.02)); g.add(rb(s * 0.12, s * 0.4, s * 0.9, bm, -s * 0.49, s * 0.3, 0, 0.02)); break; }
    case 'nariz_palhaco': g.add(sp(s * 0.1, mat('#e53935', 'liso'), 0, s * 0.44, zf + s * 0.06)); break;
    case 'touca': g.add(sp(s * 0.56, mat(corA || '#ffffff', 'tecido'), 0, s * 0.88, 0, [1, 0.55, 1])); break;
    case 'gravata': { g.userData.onde = 'tronco'; const gm = mat(corA || '#c62828', 'liso');
      g.add(rb(dim.tw * 0.1, dim.th * 0.1, 0.04, gm, 0, dim.th * 0.92, dim.td / 2 + 0.02)); const c = rb(dim.tw * 0.14, dim.th * 0.6, 0.03, gm, 0, dim.th * 0.56, dim.td / 2 + 0.02); g.add(c); break; }
    case 'mochila': { g.userData.onde = 'tronco'; const mm = mat(corA || '#1e88e5', 'tecido');
      g.add(rb(dim.tw * 0.78, dim.th * 0.82, dim.td * 0.6, mm, 0, dim.th * 0.48, -dim.td / 2 - dim.td * 0.28));
      g.add(rb(dim.tw * 0.6, dim.th * 0.3, dim.td * 0.2, mat(clarear(corA || '#1e88e5', -0.15), 'tecido'), 0, dim.th * 0.3, -dim.td / 2 - dim.td * 0.62));
      for (const x of [-0.26, 0.26]) g.add(rb(dim.tw * 0.1, dim.th * 0.9, dim.td * 1.08, mat('#333', 'tecido'), x * dim.tw, dim.th * 0.5, 0, 0.01)); break; }
    case 'avental': { g.userData.onde = 'tronco'; g.add(rb(dim.tw * 0.8, dim.th * 0.9, 0.03, mat(corA || '#ffffff', 'tecido'), 0, dim.th * 0.42, dim.td / 2 + 0.02, 0.01)); break; }
    case 'cachecol': { g.userData.onde = 'tronco'; const t = new THREE.Mesh(gToro(dim.tw * 0.36, 0.06, 20), mat(corA || '#e53935', 'trico')); t.rotation.x = Math.PI / 2; t.scale.set(1, 0.6, 1); t.position.y = dim.th; g.add(t);
      g.add(rb(0.12, dim.th * 0.5, 0.05, mat(corA || '#e53935', 'trico'), dim.tw * 0.2, dim.th * 0.72, dim.td / 2 + 0.04)); break; }
    case 'estetoscopio': { g.userData.onde = 'tronco'; const sm = mat('#37474f', 'liso'); const t = new THREE.Mesh(gToro(dim.tw * 0.3, 0.014, 16, 12), sm); t.position.set(0, dim.th * 0.8, dim.td / 2 + 0.03); t.scale.set(1, 1.3, 1); g.add(t);
      g.add(new THREE.Mesh(gCil(0.04, 0.04, 0.02, 12), mat('#b0bec5', 'metal'))); g.children[1].position.set(dim.tw * 0.12, dim.th * 0.42, dim.td / 2 + 0.04); g.children[1].rotation.x = Math.PI / 2; break; }
    case 'bengala': { g.userData.onde = 'maoD'; const bm = mat(corA || '#6d4c2f', 'madeira'); const v = new THREE.Mesh(gCil(0.022, 0.022, 0.86, 10), bm); v.position.y = -0.4; g.add(v);
      const c = new THREE.Mesh(gToro(0.06, 0.022, 12, 10), bm); c.position.set(0.06, 0.04, 0); c.rotation.x = 0; c.scale.set(1, 1, 1); g.add(c); g.children.forEach((x) => (x.castShadow = true)); break; }
    case 'cracha': { g.userData.onde = 'tronco'; g.add(rb(0.1, 0.13, 0.02, mat('#ffffff', 'liso'), dim.tw * 0.22, dim.th * 0.66, dim.td / 2 + 0.02, 0.01)); break; }
    default: break;
  }
  void mats;
  return g;
}

export class Personagem {
  constructor(cfg) {
    this.cfg = cfg; this.id = cfg.id;
    const id = IDADES[cfg.idade] || IDADES.adulto;
    const [cw, cd] = CORPOS[cfg.corpo] || CORPOS.padrao;
    const s = id.cabeca * (cfg.escala_cabeca || 1);
    const tw = id.tronco[0] * cw, th = id.tronco[1], td = id.tronco[2] * cd;
    const lw = tw / 2 * 0.98, ld = Math.min(td, lw);           // perna: metade do tronco
    const aw = Math.max(0.16, tw * 0.47), ad = aw;           // braço
    const L = id.perna, pe = id.pe;
    const coxa = (L - pe) * 0.53, canela = (L - pe) * 0.47;
    const A = id.braco, mao = A * 0.17, brS = A * 0.46, brI = A * 0.37;
    this.dim = { s, tw, th, td, lw, ld, aw, ad, coxa, canela, pe, perna: L, brS, brI, mao, quadril: L, altura: L + th + s };
    const d = this.dim;
    const pele = cfg.pele || '#f2c48d', roupa = { camisa: '#2f80ed', calca: '#3b4a6b', sapato: '#2a2a2a', tipo: 'camiseta', mangas: 'curtas', ...(cfg.roupa || {}) };
    const mPele = mat(pele, 'plastico');
    const tipoTecido = roupa.tipo === 'trico' ? 'trico' : (roupa.tipo === 'terno' ? 'liso' : 'tecido');
    const mCamisa = mat(roupa.camisa, tipoTecido);
    const mCalca = mat(roupa.calca, roupa.tipo_calca === 'jeans' || !roupa.tipo_calca ? 'jeans' : 'tecido');
    const mSapato = mat(roupa.sapato, 'liso');
    const hslS = {}; cor(roupa.sapato).getHSL(hslS);
    const mSola = mat(roupa.sola || (hslS.l < 0.6 ? '#f2f2f2' : '#3a3a3a'), 'liso');
    this.mats = { pele: mPele, camisa: mCamisa, calca: mCalca };

    this.raiz = new THREE.Group(); this.raiz.name = cfg.id;
    this.pelve = new THREE.Group(); this.pelve.position.y = L; this.raiz.add(this.pelve);
    this.tronco = new THREE.Group(); this.pelve.add(this.tronco);
    const corpo = rb(tw, th, td, roupa.tipo === 'regata' ? mCamisa : mCamisa, 0, th / 2, 0, Math.min(0.06, td * 0.16));
    this.tronco.add(corpo);
    const tex = texturaRoupa(roupa, pele);
    this.tronco.add(decalque(tw * 0.98, th * 0.98, tex, td / 2 + 0.004, th / 2));
    const escCamisa = mat(clarear(roupa.camisa, -0.12).getStyle(), tipoTecido);
    if (roupa.tipo === 'moletom' && roupa.capuz !== false) {          // capuz caído nas costas
      this.tronco.add(rb(tw * 0.74, th * 0.24, td * 0.46, escCamisa, 0, th * 0.9, -td * 0.42, td * 0.12));
    }
    if (['camisa', 'polo', 'uniforme', 'jaqueta', 'terno'].includes(roupa.tipo)) {   // gola
      const gl = roupa.tipo === 'jaqueta' || roupa.tipo === 'terno' ? escCamisa : mat(roupa.tipo === 'uniforme' ? roupa.camisa : (roupa.detalhe || roupa.camisa), tipoTecido);
      this.tronco.add(rb(tw * 0.62, th * 0.07, td * 0.3, gl, 0, th * 0.985, -td * 0.33, 0.012));
      for (const sx of [-1, 1]) { const lp = rb(tw * 0.2, th * 0.07, td * 0.62, gl, sx * tw * 0.24, th * 0.985, td * 0.04, 0.012); lp.rotation.y = sx * 0.25; this.tronco.add(lp); }
    }
    const temCinto = roupa.cinto ?? (['camiseta', 'polo', 'camisa', 'regata', 'uniforme'].includes(roupa.tipo) && roupa.tipo_calca !== 'saia');
    if (temCinto) {
      const mc = mat(roupa.cinto && roupa.cinto !== true ? roupa.cinto : '#2b1d16', 'liso');
      this.tronco.add(rb(tw * 1.015, th * 0.075, td * 1.03, mc, 0, th * 0.04, 0, 0.01));
      this.tronco.add(rb(tw * 0.13, th * 0.06, 0.02, mat('#d8b24a', 'metal'), 0, th * 0.04, td * 0.52, 0.006));
    }
    if (roupa.tipo === 'vestido' || roupa.tipo_calca === 'saia') {
      const saia = new THREE.Mesh(gCil(tw * 0.5, tw * 0.66, coxa * 0.8, 4), roupa.tipo === 'vestido' ? mCamisa : mCalca);
      saia.rotation.y = Math.PI / 4; saia.scale.set(1, 1, td / tw * 1.25); saia.position.y = -coxa * 0.4 + 0.02; saia.castShadow = true; this.pelve.add(saia);
      this.saia = saia;
    }
    // cabeça
    this.pescoco = new THREE.Group(); this.pescoco.position.y = th + 0.005; this.tronco.add(this.pescoco);
    this.cabeca = new THREE.Group(); this.pescoco.add(this.cabeca);
    this.cabeca.add(rb(s, s, s, mPele, 0, s / 2, 0, s * 0.2));
    this.rostoMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const rosto = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.94, s * 0.94), this.rostoMat);
    rosto.position.set(0, s / 2, s / 2 + 0.003); rosto.renderOrder = 3; this.cabeca.add(rosto);
    const corCabelo = cfg.cabelo?.cor || '#3b2416';
    this.cabeca.add(cabelo(cfg.cabelo?.estilo ?? 'curto', corCabelo, s));
    this.corSobr = cfg.sobrancelha || (cfg.idade === 'idoso' ? clarear(corCabelo, -0.1).getStyle() : '#24160e');
    // braços (ombro > cotovelo > mão)
    const mangaLonga = roupa.mangas === 'longas' || ['terno', 'moletom', 'trico', 'jaqueta'].includes(roupa.tipo);
    const semManga = roupa.tipo === 'regata' || roupa.mangas === 'sem';
    this.ombro = {}; this.cotovelo = {}; this.mao = {};
    for (const [lado, sx] of [['E', 1], ['D', -1]]) {
      const o = new THREE.Group(); o.position.set(sx * (tw / 2 + aw / 2 + 0.004), th - aw * 0.42, 0); this.tronco.add(o);
      o.add(rb(aw, brS + aw * 0.12, ad, semManga ? mPele : mCamisa, 0, -brS / 2 + aw * 0.06, 0));
      const c = new THREE.Group(); c.position.y = -brS; o.add(c);
      c.add(rb(aw * 0.96, brI, ad * 0.96, mangaLonga ? mCamisa : mPele, 0, -brI / 2 + 0.01, 0));
      const m = new THREE.Group(); m.position.y = -brI - mao / 2 + 0.01; c.add(m);
      m.add(rb(aw * 0.84, mao, ad * 0.8, mPele, 0, 0, 0, mao * 0.3));
      this.ombro[lado] = o; this.cotovelo[lado] = c; this.mao[lado] = m;
    }
    // pernas (quadril > joelho > tornozelo)
    const bermuda = roupa.tipo_calca === 'bermuda' || roupa.tipo_calca === 'saia' || roupa.tipo === 'vestido';
    this.quadril = {}; this.joelho = {}; this.tornozelo = {};
    for (const [lado, sx] of [['E', 1], ['D', -1]]) {
      const q = new THREE.Group(); q.position.set(sx * lw / 2, 0, 0); this.pelve.add(q);
      q.add(rb(lw, coxa + 0.05, ld, mCalca, 0, -coxa / 2 + 0.025, 0, ld * 0.14));
      const j = new THREE.Group(); j.position.y = -coxa; q.add(j);
      j.add(rb(lw * 0.97, canela, ld * 0.97, bermuda ? mPele : mCalca, 0, -canela / 2 + 0.01, 0, ld * 0.14));
      const t = new THREE.Group(); t.position.y = -canela; j.add(t);
      t.add(rb(lw * 1.0, pe, ld * 1.18, mSapato, 0, -pe / 2, ld * 0.1, pe * 0.4));
      // tênis com sola de outra cor e bico (detalhe que dá cara de avatar de jogo)
      t.add(rb(lw * 1.05, pe * 0.34, ld * 1.24, mSola, 0, -pe * 0.83, ld * 0.11, pe * 0.12));
      t.add(rb(lw * 0.9, pe * 0.42, ld * 0.22, mSola, 0, -pe * 0.62, ld * 0.66, pe * 0.1));
      this.quadril[lado] = q; this.joelho[lado] = j; this.tornozelo[lado] = t;
    }
    // acessórios
    this.acess = [];
    for (const a of cfg.acessorios || []) {
      const [nome, c] = String(a).split(':');
      const g = acessorio(nome, c, s, d);
      const onde = g.userData.onde;
      (onde === 'tronco' ? this.tronco : onde === 'maoD' ? this.mao.D : this.cabeca).add(g);
      this.acess.push(nome);
    }
    this.raiz.traverse((o) => { if (o.isMesh) { o.userData.personagem = cfg.id; } });
    this.rosto = { expressao: 'neutro', gx: 0, gy: 0 };
    this.definirRosto({ expressao: cfg.expressao || 'neutro' });
    this.objetoNaMao = { E: null, D: null };
  }

  // ---------------------------------------------------------------- rosto
  definirRosto({ expressao = 'neutro', gx = 0, gy = 0, piscar = 0, visema = null, extras = [] }) {
    const e = EXPRESSOES[expressao] || EXPRESSOES.neutro;
    const ex = [...(e.extras || []), ...(this.cfg.rosto?.extras || []), ...extras];
    if (this.cfg.rosto?.cilios ?? ['longo', 'bob', 'rabo', 'coque', 'chiquinhas'].includes(this.cfg.cabelo?.estilo)) ex.push('cilios');
    if (this.cfg.idade === 'idoso' && !ex.includes('rugas')) ex.push('rugas');
    let olhos = e.olhos;
    if (piscar > 0.5 && !['feliz', 'fechado', 'fechado_triste', 'coracao'].includes(olhos)) olhos = 'fechado';
    const [ogx, ogy] = e.olhar || [0, 0];
    const est = { olhos, sobr: e.sobr, boca: visema || e.boca, extras: ex, gx: clamp(gx + ogx, -1, 1), gy: clamp(gy + ogy, -1, 1), pele: this.cfg.pele || '#f2c48d', corSobr: this.corSobr };
    const t = texturaRosto(est);
    if (this.rostoMat.map !== t) { this.rostoMat.map = t; this.rostoMat.needsUpdate = true; }
    this.rosto = { expressao, gx, gy, visema };
  }

  // ---------------------------------------------------------------- pose
  // pose: { pos, yaw, pelveY, pelve{x,y,z}, tronco{x,y,z}, cabeca{x,y,z}, bracoE{x,z,y}, cotoveloE, bracoD, cotoveloD,
  //         pernaE{x,z}, joelhoE, pernaD, joelhoD, ikPe{E,D}: Vector3 mundo do tornozelo, ikMao{E,D}: Vector3 }
  aplicar(p) {
    this.raiz.position.copy(p.pos); this.raiz.rotation.y = p.yaw;
    this.pelve.position.set(0, p.pelveY ?? this.dim.quadril, p.pelveZ || 0);
    const r = (o, v, ordem = 'XYZ') => { o.rotation.order = ordem; o.rotation.set(v?.x || 0, v?.y || 0, v?.z || 0); };
    r(this.pelve, p.pelve); r(this.tronco, p.tronco, 'YXZ'); r(this.cabeca, p.cabeca, 'YXZ');
    for (const L of ['E', 'D']) {
      const sx = L === 'E' ? 1 : -1;
      const b = p['braco' + L] || {};
      this.ombro[L].rotation.order = 'ZXY';
      this.ombro[L].rotation.set(-(b.x || 0), sx * (b.y || 0), sx * (b.z || 0));
      this.cotovelo[L].rotation.set(-(p['cotovelo' + L] || 0), 0, 0);
      this.mao[L].rotation.set(0, 0, 0);
      const pr = p['perna' + L] || {};
      this.quadril[L].rotation.order = 'ZXY';
      this.quadril[L].rotation.set(-(pr.x || 0), 0, sx * (pr.z || 0));
      this.joelho[L].rotation.set(p['joelho' + L] || 0, 0, 0);
      this.tornozelo[L].rotation.set(0, 0, 0);
    }
    this.raiz.updateMatrixWorld(true);
    for (const L of ['E', 'D']) {
      if (p.ikPe?.[L]) this.ikPerna(L, p.ikPe[L]);
      else this.pePlano(L, p.pePitch?.[L] || 0);
      if (p.ikMao?.[L]) {
        // mistura FK→IK pelo peso (o gesto entra e sai sem estalo); polo padrão = cotovelo da pose FK
        const w = p.pesoIK ?? 1; if (w < 0.02) continue;
        const fk = this.posMao(L); const alvo = w < 0.999 ? fk.clone().lerp(p.ikMao[L], w) : p.ikMao[L];
        let polo = p.poloMao?.[L];
        if (!polo) {
          const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.raiz.rotation.y);
          const fora = new THREE.Vector3(L === 'E' ? 0.6 : -0.6, -0.6, -0.5).applyQuaternion(yawQ).multiplyScalar(0.2);
          polo = new THREE.Vector3().setFromMatrixPosition(this.cotovelo[L].matrixWorld).add(fora);
        }
        this.ikBraco(L, alvo, polo);
      }
    }
  }

  // IK de dois ossos genérico: gira o pai para o osso 1 apontar ao cotovelo e o filho para o alvo
  _ik(raizG, meioG, L1, L2, alvoMundo, poloMundo) {
    const S = new THREE.Vector3().setFromMatrixPosition(raizG.matrixWorld);
    const T = alvoMundo.clone();
    let v = T.clone().sub(S); let dist = v.length();
    const maxd = (L1 + L2) * 0.9995; const mind = Math.abs(L1 - L2) + 1e-3;
    const alcance = dist;
    if (dist > maxd) { v.setLength(maxd); dist = maxd; }
    if (dist < mind) { v.setLength(mind); dist = mind; }
    const dir = v.clone().normalize();
    const pol = poloMundo.clone().sub(S); pol.sub(dir.clone().multiplyScalar(pol.dot(dir))).normalize();
    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const a = Math.acos(cosA);
    const E = S.clone().add(dir.clone().multiplyScalar(Math.cos(a) * L1)).add(pol.multiplyScalar(Math.sin(a) * L1));
    // osso 1: -Y local deve apontar para E
    const paiQ = new THREE.Quaternion(); raizG.parent.getWorldQuaternion(paiQ);
    const d1 = E.clone().sub(S).normalize().applyQuaternion(paiQ.clone().invert());
    raizG.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d1);
    raizG.updateMatrixWorld(true);
    const q1 = new THREE.Quaternion(); raizG.getWorldQuaternion(q1);
    const fim = S.clone().add(v);
    const d2 = fim.clone().sub(E).normalize().applyQuaternion(q1.clone().invert());
    meioG.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d2);
    meioG.updateMatrixWorld(true);
    return alcance - maxd;       // >0: alvo fora do alcance (validação)
  }

  ikPerna(L, tornozeloMundo) {
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.raiz.rotation.y);
    const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(yawQ);
    const S = new THREE.Vector3().setFromMatrixPosition(this.quadril[L].matrixWorld);
    const polo = S.clone().add(frente.multiplyScalar(2)).add(new THREE.Vector3(0, -0.4, 0));
    this.faltaPe = this.faltaPe || {};
    this.faltaPe[L] = this._ik(this.quadril[L], this.joelho[L], this.dim.coxa, this.dim.canela, tornozeloMundo, polo);
    this.pePlano(L, 0);
  }
  pePlano(L, pitch) {           // sapato sempre alinhado ao chão (só o giro do corpo)
    const t = this.tornozelo[L];
    const pq = new THREE.Quaternion(); t.parent.getWorldQuaternion(pq);
    const alvo = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, this.raiz.rotation.y, 0, 'YXZ'));
    t.quaternion.copy(pq.invert().multiply(alvo));
    t.updateMatrixWorld(true);
  }
  ikBraco(L, maoMundo, poloMundo) {
    const S = new THREE.Vector3().setFromMatrixPosition(this.ombro[L].matrixWorld);
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.raiz.rotation.y);
    const lado = new THREE.Vector3(L === 'E' ? 1 : -1, 0, 0).applyQuaternion(yawQ);
    const polo = poloMundo || S.clone().add(lado.multiplyScalar(0.8)).add(new THREE.Vector3(0, -0.9, 0)).add(new THREE.Vector3(0, 0, -0.5).applyQuaternion(yawQ));
    this._ik(this.ombro[L], this.cotovelo[L], this.dim.brS, this.dim.brI + this.dim.mao / 2, maoMundo, polo);
  }

  // pontos úteis no mundo (indicador, rosto para legenda, mãos)
  topoCabeca() { const v = new THREE.Vector3(0, this.dim.s * 1.02, 0); return this.cabeca.localToWorld(v); }
  centroRosto() { const v = new THREE.Vector3(0, this.dim.s * 0.5, this.dim.s * 0.5); return this.cabeca.localToWorld(v); }
  posMao(L) { return new THREE.Vector3().setFromMatrixPosition(this.mao[L].matrixWorld); }
  posPe(L) { const v = new THREE.Vector3(0, -this.dim.pe, 0); return this.tornozelo[L].localToWorld(v); }
  cantosCabeca() {               // 8 cantos da cabeça (para medir o rosto na tela)
    const s = this.dim.s, out = [];
    for (const x of [-0.5, 0.5]) for (const y of [0, 1]) for (const z of [-0.5, 0.5]) out.push(this.cabeca.localToWorld(new THREE.Vector3(x * s, y * s, z * s)));
    return out;
  }
}

export { IDADES };
