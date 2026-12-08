// Núcleo do renderer: matemática, aleatório determinístico, materiais e formas básicas.
// Tudo aqui é função pura do tempo/semente: qualquer quadro pode ser renderizado sozinho
// (os workers renderizam trechos diferentes em paralelo e precisam dar o mesmo resultado).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as TX from './texturas.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoother = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const backOut = (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const elastic = (t) => { t = clamp(t); return t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1; };
// janela 0→1→0 com bordas suaves (entra em a..a+e, sai em b-e..b)
export const janela = (t, a, b, e = 0.25) => smooth((t - a) / e) * smooth((b - t) / e);
export const fase = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));

export function hash(n) { // 0..1 determinístico
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
export function rng(semente) { // mulberry32
  let a = (Math.floor(semente * 9973) ^ 0x9e3779b9) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ruído 1D suave (para câmera na mão, respiração, balanço)
export function ruido(x, semente = 0) {
  const i = Math.floor(x), f = x - i;
  const a = hash(i + semente * 101.3), b = hash(i + 1 + semente * 101.3);
  return lerp(a, b, smooth(f)) * 2 - 1;
}
export function ruidoFractal(x, semente = 0) {
  return ruido(x, semente) * 0.6 + ruido(x * 2.1, semente + 7) * 0.3 + ruido(x * 4.3, semente + 13) * 0.1;
}
export function angDif(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
export const cor = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));
export function clarear(c, k) { const x = cor(c).clone(); const hsl = {}; x.getHSL(hsl); return x.setHSL(hsl.h, hsl.s, clamp(hsl.l + k)); }

// ------------------------------------------------------------------ materiais (com cache)
const cacheMat = new Map();
// tipos: plastico (padrão Roblox: liso, brilho suave), tecido, tricô, madeira, metal, vidro, luz, grama, papel...
export function mat(c, tipo = 'plastico', extra = {}) {
  const chave = JSON.stringify([typeof c === 'number' ? c : cor(c).getHex(), tipo, extra]);
  if (cacheMat.has(chave)) return cacheMat.get(chave);
  const base = cor(c);
  let m;
  const opt = { color: base };
  switch (tipo) {
    case 'tecido': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.92, map: TX.tecido(), }); break;
    case 'trico': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.95, map: TX.trico(), bumpMap: TX.trico(), bumpScale: 0.6 }); break;
    case 'jeans': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.9, map: TX.jeans() }); break;
    case 'madeira': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.62, map: TX.madeira(extra.tabuas || 6) }); break;
    case 'assoalho': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.45, metalness: 0.0, map: TX.assoalho() }); break;
    case 'metal': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.32, metalness: 0.75 }); break;
    case 'cromado': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.15, metalness: 1.0 }); break;
    case 'vidro': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.05, metalness: 0.1, transparent: true, opacity: extra.opacity ?? 0.35 }); break;
    case 'luz': m = new THREE.MeshStandardMaterial({ ...opt, emissive: base, emissiveIntensity: extra.intensidade ?? 2.2, roughness: 0.4 }); break;
    case 'tela': m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: base, emissiveIntensity: extra.intensidade ?? 1.2, roughness: 0.25 }); break;
    case 'grama': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.95, map: TX.grama(extra.escala || 1) }); break;
    case 'asfalto': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.9, map: TX.asfalto() }); break;
    case 'calcada': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.85, map: TX.calcada() }); break;
    case 'areia': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 1.0, map: TX.areia() }); break;
    case 'tijolo': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.85, map: TX.tijolo() }); break;
    case 'telha': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.6, map: TX.telha() }); break;
    case 'parede': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.88, map: TX.parede(extra.padrao || 'liso', extra.cor2) }); break;
    case 'azulejo': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.3, map: TX.azulejo() }); break;
    case 'folhas': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.85, map: TX.folhas() }); break;
    case 'agua': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.88 }); break;
    case 'fosco': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.95 }); break;
    case 'liso': m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.38 }); break;
    case 'basico': m = new THREE.MeshBasicMaterial({ ...opt, fog: extra.fog ?? true }); break;
    default: m = new THREE.MeshStandardMaterial({ ...opt, roughness: 0.48, metalness: 0.0, map: TX.plastico() });
  }
  // tamanho (m) de uma repetição da textura: a fusão dos cenários refaz as UVs em escala de mundo
  const TILES = { grama: 2.2, asfalto: 3, calcada: 1.6, areia: 3, tijolo: 1.4, telha: 1.6, azulejo: 1.4, assoalho: 2.6, folhas: 1.4, parede: 2.4 };
  if (TILES[tipo]) m.userData.tile = TILES[tipo];
  if (extra.transparente) { m.transparent = true; m.opacity = extra.transparente; }
  if (extra.lados) m.side = THREE.DoubleSide;
  cacheMat.set(chave, m);
  return m;
}

// ------------------------------------------------------------------ geometrias (com cache)
const cacheGeo = new Map();
function geo(chave, fazer) { if (!cacheGeo.has(chave)) cacheGeo.set(chave, fazer()); return cacheGeo.get(chave); }
export const gBox = (w, h, d, r = 0) => geo(`b${w},${h},${d},${r}`, () => (r > 0
  ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3))
  : new THREE.BoxGeometry(w, h, d)));
export const gCil = (rt, rb, h, s = 20) => geo(`c${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
export const gEsf = (r, s = 20) => geo(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(8, Math.round(s * 0.7))));
export const gCone = (r, h, s = 20) => geo(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
export const gToro = (r, t, s = 24) => geo(`t${r},${t},${s}`, () => new THREE.TorusGeometry(r, t, 10, s));
export const gPlano = (w, h) => geo(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h));

function malha(g, m, sombra = true) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = sombra; x.receiveShadow = true;
  return x;
}
// caixa arredondada com a BASE em y (como peças de Roblox apoiadas no chão)
export function caixa(w, h, d, c, { r = 0.04, tipo, x = 0, y = 0, z = 0, ry = 0, sombra = true, centro = false, extra } = {}) {
  const m = malha(gBox(w, h, d, r), c instanceof THREE.Material ? c : mat(c, tipo, extra), sombra);
  m.position.set(x, centro ? y : y + h / 2, z); m.rotation.y = ry;
  return m;
}
export function cilindro(rt, rb, h, c, { tipo, x = 0, y = 0, z = 0, s = 20, sombra = true, centro = false, rx = 0, rz = 0 } = {}) {
  const m = malha(gCil(rt, rb, h, s), c instanceof THREE.Material ? c : mat(c, tipo), sombra);
  m.position.set(x, centro ? y : y + h / 2, z); m.rotation.x = rx; m.rotation.z = rz;
  return m;
}
export function esfera(r, c, { tipo, x = 0, y = 0, z = 0, s = 20, sombra = true, esc } = {}) {
  const m = malha(gEsf(r, s), c instanceof THREE.Material ? c : mat(c, tipo), sombra);
  m.position.set(x, y, z); if (esc) m.scale.set(...esc);
  return m;
}
export function cone(r, h, c, { tipo, x = 0, y = 0, z = 0, s = 20, sombra = true } = {}) {
  const m = malha(gCone(r, h, s), c instanceof THREE.Material ? c : mat(c, tipo), sombra);
  m.position.set(x, y + h / 2, z);
  return m;
}
export function grupo(...filhos) { const g = new THREE.Group(); filhos.flat().forEach((f) => f && g.add(f)); return g; }
export function em(obj, x = 0, y = 0, z = 0, ry = 0, esc = 1) { obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(esc); return obj; }

// placa/plano com textura de canvas (letreiros, quadros, cartazes)
export function placa(w, h, desenhar, { px = 256, lados = false, emissivo = 0, sombra = false } = {}) {
  const t = TX.canvasTex(Math.round(px * Math.max(1, w / h)), Math.round(px * Math.max(1, h / w)), desenhar);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, side: lados ? THREE.DoubleSide : THREE.FrontSide,
    emissive: emissivo ? new THREE.Color(0xffffff) : new THREE.Color(0), emissiveMap: emissivo ? t : null, emissiveIntensity: emissivo, transparent: true });
  const p = new THREE.Mesh(gPlano(w, h), m); p.castShadow = sombra; p.receiveShadow = true;
  return p;
}

// bounding box de colisão no mundo (para câmera e validações)
export function aabb(obj) { obj.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(obj); }
