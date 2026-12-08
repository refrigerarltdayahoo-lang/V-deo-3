// Página de teste: fileira de personagens com expressões variadas (conferir o visual).
import * as THREE from 'three';
import { Personagem } from './personagem.js';
import { Pos } from './pos.js';
import * as TX from './texturas.js';
import { mat } from './nucleo.js';
const W = 1080, H = 1920;
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
document.body.appendChild(r.domElement);
const cena = new THREE.Scene();
const ceu = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.MeshBasicMaterial({ map: TX.ceu('#3d8fe0', '#bfe3ff'), side: THREE.BackSide, fog: false }));
cena.add(ceu); cena.fog = new THREE.Fog(0xbfe3ff, 40, 160);
cena.add(new THREE.HemisphereLight(0xdff0ff, 0x6a8a4a, 1.25));
const sol = new THREE.DirectionalLight(0xfff1dc, 2.6); sol.position.set(6, 12, 8); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02; sol.shadow.radius = 4; cena.add(sol);
const chao = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#6cc04a', 'grama')); chao.material.map.repeat.set(40, 40); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);
const P = (cfg, x, z, ry, expr, pose) => { const p = new Personagem(cfg); cena.add(p.raiz); p.aplicar({ pos: new THREE.Vector3(x, 0, z), yaw: ry, ...(pose || {}) }); p.definirRosto({ expressao: expr }); return p; };
const cfgs = [
  [{ id: 'menino', idade: 'crianca', pele: '#f1c27d', cabelo: { estilo: 'topete', cor: '#5a3418' }, roupa: { camisa: '#ff8a1f', calca: '#2e4a7a', tipo: 'camiseta', estampa: 'raio', detalhe: '#ffe14d', tipo_calca: 'bermuda' } }, 'alegre'],
  [{ id: 'pai', idade: 'adulto', pele: '#e0a878', cabelo: { estilo: 'curto', cor: '#1d1410' }, roupa: { camisa: '#3d7be0', tipo: 'camisa', calca: '#3a3a44', tipo_calca: 'tecido' }, acessorios: ['barba:#1d1410'] }, 'preocupado'],
  [{ id: 'avo', idade: 'idoso', pele: '#f2c9a0', cabelo: { estilo: 'coque', cor: '#e8e8e8' }, roupa: { camisa: '#9acd7a', tipo: 'trico', calca: '#7a6a5a', tipo_calca: 'tecido' }, acessorios: ['oculos'] }, 'feliz'],
  [{ id: 'menina', idade: 'crianca', pele: '#8d5a3b', cabelo: { estilo: 'cacheado', cor: '#1a120c' }, roupa: { camisa: '#e94b8a', tipo: 'vestido', calca: '#e94b8a', estampa: 'coracao', detalhe: '#ffffff' }, acessorios: ['laco:#ffd54f'] }, 'surpreso'],
  [{ id: 'gerente', idade: 'adulto', corpo: 'magro', pele: '#f5d0b0', cabelo: { estilo: 'calvo', cor: '#dddddd' }, roupa: { camisa: '#2b2f3a', tipo: 'terno', calca: '#2b2f3a', tipo_calca: 'tecido', gravata: '#b71c1c' }, acessorios: ['bigode:#dddddd', 'bengala'] }, 'cansado'],
];
const ps = cfgs.map(([c, e], i) => P(c, (i - 2) * 1.05, -Math.abs(i - 2) * 0.35, (2 - i) * 0.12, e));
const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 400); cam.position.set(0, 1.35, 7.2); cam.lookAt(0, 1.0, 0);
const pos = new Pos(r, cena, cam, W, H);
const out = document.createElement('canvas'); out.width = W; out.height = H; const ctx = out.getContext('2d');
window.quadroEm = async (t, tipo = 'image/jpeg') => {
  const t0 = performance.now();
  if (t > 0) { cam.position.set(0.5, 1.75, 2.6); cam.lookAt(0.0, 1.45, 0); pos.ajustar({ foco: 2.6, abertura: 0.012 }); } else pos.ajustar({});
  pos.renderizar(); ctx.drawImage(r.domElement, 0, 0);
  const dados = out.toDataURL(tipo, 0.95);
  return { dados, ms: performance.now() - t0 };
};
await document.fonts.ready; window.pronto = true;
