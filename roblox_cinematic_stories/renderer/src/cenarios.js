// Cenários modulares: cada um devolve o grupo 3D, a luz, as MARCAS (lugares com nome onde os atores
// ficam), os ASSENTOS, os obstáculos (para os atores desviarem), os colisores e limites da câmera.
// Nada fica vazio: todo fundo tem casas, árvores, quadros, janelas ou prateleiras.
// Coordenadas: x para a direita, z para a câmera padrão, y para cima; ângulos das marcas em graus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { criar } from './props.js';
import { caixa, mat, rng, clarear, angDif } from './nucleo.js';
import * as TX from './texturas.js';

const RAD = Math.PI / 180;

// ------------------------------------------------------------------ construtor
class Construtor {
  constructor() {
    this.g = new THREE.Group(); this.marcas = {}; this.assentos = {}; this.obstaculos = []; this.colisores = [];
    this.objetos = {}; this.limitesCamera = null; this.interior = false; this.centro = { x: 0, z: 0 }; this.raioSombra = 14;
    this.luzesPonto = [];
  }
  // põe um objeto da biblioteca; ry em graus; devolve o resultado de criar()
  por(tipo, x, z, ry = 0, opc = {}, id = null, { y = 0, solido = true, camera = true, folga = 0 } = {}) {
    const r = criar(tipo, opc); const o = r.obj;
    o.position.set(x, y, z); o.rotation.y = ry * RAD; this.g.add(o);
    const a = ry * RAD, c = Math.cos(a), s = Math.sin(a);
    const mundo = (lx, lz) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
    if (r.caixa && solido) {
      const w = r.caixa.w / 2 + folga, d = r.caixa.d / 2 + folga;
      const cs = [mundo(-w, -d), mundo(w, -d), mundo(-w, d), mundo(w, d)];
      const ob = { x0: Math.min(...cs.map((p) => p.x)), x1: Math.max(...cs.map((p) => p.x)), z0: Math.min(...cs.map((p) => p.z)), z1: Math.max(...cs.map((p) => p.z)), nome: id || tipo };
      this.obstaculos.push(ob);
      if (camera) this.colisores.push({ ...ob, y0: y, y1: y + (r.caixa.h || 1) });
      r.obst = ob;
    }
    (r.assentos || []).forEach((as, i) => {
      const p = mundo(as.x, as.z); const nome = (id || tipo) + (i ? `_${i + 1}` : '');
      const reg = { x: p.x, y: y + as.y, z: p.z, yaw: a + as.yaw, obst: r.obst, objeto: id || tipo };
      if (as.deitar) { const q = mundo(as.deitar.x, as.deitar.z); reg.deitar = { x: q.x, y: y + as.deitar.y, z: q.z, yaw: a + as.deitar.yaw }; }
      this.assentos[nome] = reg; if (i === 0 && !this.assentos[(id || tipo) + '_1']) this.assentos[(id || tipo) + '_1'] = reg;
    });
    if (r.pontos) { r.pontosMundo = {}; for (const [k, v] of Object.entries(r.pontos)) { const p = mundo(v[0], v[2]); r.pontosMundo[k] = new THREE.Vector3(p.x, y + v[1], p.z); } }
    r.x = x; r.z = z; r.ry = a; r.y = y;
    if (id) this.objetos[id] = r;
    if (r.gaveta) { r.gaveta.userData.dinamico = true; r.gavetaZ0 = r.gaveta.position.z; }
    return r;
  }
  // objeto em cima de outro (ponto "tampo"): dx/dz no espaço do móvel de baixo
  sobre(base, tipo, dx = 0, dz = 0, ry = 0, opc = {}, id = null) {
    const b = this.objetos[base]; const p = b.pontosMundo?.tampo || new THREE.Vector3(b.x, (b.caixa?.h || 0.8), b.z);
    const c = Math.cos(b.ry), s = Math.sin(b.ry);
    return this.por(tipo, p.x + dx * c + dz * s, p.z - dx * s + dz * c, ry + b.ry / RAD, opc, id, { y: p.y, solido: false });
  }
  marca(nome, x, z, yaw = 0) { this.marcas[nome] = { x, z, yaw: yaw * RAD }; }
  pecaChao(w, d, c, tipo, { x = 0, z = 0, y = 0, h = 0.04, sombra = false } = {}) {
    const m = caixa(w, h, d, c, { tipo, x, y: y - h, z, r: 0, sombra }); m.receiveShadow = true; m.castShadow = sombra; this.g.add(m); return m;
  }
  // sala fechada (4 paredes); devolve funções para pendurar coisas nas paredes
  sala(w, d, { piso = '#c8935f', tipoPiso = 'assoalho', parede = '#f3e3c8', padrao = 'listras', cor2 = '#ffffff', h = 3.5, rodape = '#ffffff', teto = true } = {}) {
    this.interior = true;
    this.pecaChao(w + 0.6, d + 0.6, piso, tipoPiso, { h: 0.1 });
    const mp = mat(parede, 'parede', { padrao, cor2 });
    const e = 0.3;
    const paredes = [[w + 2 * e, e, 0, -d / 2 - e / 2], [w + 2 * e, e, 0, d / 2 + e / 2], [e, d, -w / 2 - e / 2, 0], [e, d, w / 2 + e / 2, 0]];
    for (const [pw, pd, x, z] of paredes) {
      this.g.add(caixa(pw, h, pd, mp, { x, z, r: 0 }));
      this.obstaculos.push({ x0: x - pw / 2, x1: x + pw / 2, z0: z - pd / 2, z1: z + pd / 2, nome: 'parede' });
    }
    // rodapé e roda-teto
    const mr = mat(rodape, 'liso');
    for (const [pw, pd, x, z] of [[w, 0.04, 0, -d / 2 + 0.02], [w, 0.04, 0, d / 2 - 0.02], [0.04, d, -w / 2 + 0.02, 0], [0.04, d, w / 2 - 0.02, 0]]) {
      this.g.add(caixa(pw, 0.14, pd, mr, { x, z, r: 0, sombra: false })); this.g.add(caixa(pw, 0.1, pd, mr, { x, y: h - 0.1, z, r: 0, sombra: false }));
    }
    if (teto) this.g.add(caixa(w + 0.6, 0.1, d + 0.6, '#fbf7f0', { y: h, r: 0, sombra: false }));
    this.limitesCamera = { x0: -w / 2 + 0.3, x1: w / 2 - 0.3, z0: -d / 2 + 0.3, z1: d / 2 - 0.3, y0: 0.35, y1: h - 0.25 };
    this.raioSombra = Math.max(w, d) * 0.62; this.dimSala = { w, d, h };
    const R = this;
    return {
      // lado: fundo (z-), frente (z+), esq (x-), dir (x+); u: posição ao longo da parede; y: altura do centro
      parede(lado, tipo, u, y, opc = {}, id = null) {
        const off = 0.02; let x, z, ry;
        if (lado === 'fundo') { x = u; z = -d / 2 + off; ry = 0; } else if (lado === 'frente') { x = u; z = d / 2 - off; ry = 180; }
        else if (lado === 'esq') { x = -w / 2 + off; z = u; ry = 90; } else { x = w / 2 - off; z = u; ry = -90; }
        return R.por(tipo, x, z, ry, opc, id, { y, solido: false });
      },
    };
  }
}

// ------------------------------------------------------------------ fusão de geometria estática (menos chamadas de desenho)
function tileDe(m) { return m.userData?.tile || 0; }
function uvMundo(geo, tile) {
  const p = geo.attributes.position, n = geo.attributes.normal; const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
export function fundir(grupo) {
  grupo.updateMatrixWorld(true);
  const lotes = new Map(); const remover = [];
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p && p !== grupo; p = p.parent) if (p.userData.dinamico) return;
    const k = o.material.uuid + (o.castShadow ? 's' : 'n');
    if (!lotes.has(k)) lotes.set(k, { mat: o.material, sombra: o.castShadow, geos: [] });
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const nome of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups(); g.applyMatrix4(o.matrixWorld);
    const tl = tileDe(o.material);
    if (tl) uvMundo(g, tl);
    lotes.get(k).geos.push(g); remover.push(o);
  });
  for (const o of remover) o.parent.remove(o);
  // grupos vazios ficam (inofensivos); os fundidos entram na raiz do grupo
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
  for (const l of lotes.values()) {
    const g = mergeGeometries(l.geos, false); if (!g) continue;
    g.applyMatrix4(inv);
    const m = new THREE.Mesh(g, l.mat); m.castShadow = l.sombra; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    grupo.add(m);
  }
  return lotes.size;
}

// ------------------------------------------------------------------ cenários
const C = {};
const def = (nome, f) => { C[nome] = f; };

function arredores(B, { semente = 3, raio = 34, n = 22, cores = ['#4caf50', '#66bb6a', '#43a047', '#7cb342'] } = {}) {
  const R = rng(semente);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.2, d = raio + R() * 10;
    B.por(R() > 0.35 ? 'arvore' : 'pinheiro', Math.cos(a) * d, Math.sin(a) * d, R() * 360, { copa: cores[i % cores.length], semente: i + semente, h: 3.6 + R() * 2, r: 1.5 + R() * 0.8 }, null, { solido: false });
  }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.4; B.por('morro', Math.cos(a) * (raio + 40), Math.sin(a) * (raio + 40), 0, { cor: ['#5cae4f', '#4e9e45', '#67b85a'][i % 3], r: 18 + (i % 3) * 6 }, null, { solido: false }); }
}

// rua de bairro: casas dos dois lados, calçadas, postes, árvores, carros estacionados
def('rua', ({ semente = 11, comercio = false, vazia = false } = {}) => {
  const B = new Construtor(); const R = rng(semente);
  B.pecaChao(220, 220, '#6cc04a', 'grama', { y: -0.02, h: 0.05 });
  B.pecaChao(90, 7, '#55565c', 'asfalto', { y: -0.01, h: 0.05 });
  for (let x = -44; x < 44; x += 4) B.g.add(caixa(2, 0.01, 0.18, '#f5f5f0', { x, y: -0.006, r: 0, sombra: false }));
  for (const zc of [-5, 5]) { B.pecaChao(90, 3, '#cfc8bd', 'calcada', { z: zc, h: 0.05 }); B.g.add(caixa(90, 0.06, 0.2, '#b9b2a6', { z: zc + (zc < 0 ? 1.5 : -1.5), y: -0.04, r: 0, sombra: false })); }
  const paredes = ['#f4e2c0', '#cfe3f5', '#f6d0d0', '#e3f0c8', '#f9e7a8', '#e6d6f5'], tel = ['#3f6fb5', '#b5523f', '#5a8f3f', '#7a4fb0', '#c0392b', '#2f7f8f'];
  let k = 0;
  for (const lado of [-1, 1]) for (let i = -2; i <= 2; i++) {
    const x = i * 9 + (lado > 0 ? 4.5 : 0), z = lado * 11.2;
    const ry = lado < 0 ? 0 : 180; const id = lado < 0 && i === 0 ? 'casa' : null;
    const lojas = { '-1,-2': ['PADARIA', '#fb8c00'], '-1,1': ['LANCHES', '#43a047'], '1,-1': ['SORVETES', '#ec407a'], '1,1': ['MODAS', '#7e57c2'] };
    if (lado < 0 && i === 2) B.por('loja', x, z + 0.4, ry, { nome: 'MERCADINHO', toldo: '#e53935' }, 'loja');
    else if (comercio && lojas[`${lado},${i}`]) B.por('loja', x, z - lado * 0.4, ry, { nome: lojas[`${lado},${i}`][0], toldo: lojas[`${lado},${i}`][1], parede: paredes[(k + 2) % 6] });
    else B.por('casa', x, z, ry, { parede: paredes[k % 6], telhado: tel[(k * 2 + 1) % 6], semente: k, andares: (k % 4 === 3) ? 2 : 1 }, id);
    // jardim da frente: cerca, arbustos, caixa de correio
    const zf = z - lado * 4.6;
    B.por('cerca', x - 2.3, zf + lado * 0.1, ry, { w: 3.4 }, null, { camera: false }); B.por('cerca', x + 2.3, zf + lado * 0.1, ry, { w: 3.4 }, null, { camera: false });
    B.por('arbusto', x - 2.6, z - lado * 3.6, 0, { flores: k % 2 === 0, cor: '#43a047' }); B.por('arbusto', x + 2.6, z - lado * 3.6, 0, { esc: 0.9 });
    B.por('caixa_correio', x + 1.4, zf - lado * 0.25, ry, { cor: ['#1e66d0', '#e53935', '#2e7d32'][k % 3] });
    B.por(R() > 0.5 ? 'arvore' : 'pinheiro', x + 4.4, z - lado * 2.8, R() * 360, { semente: k + 40, copa: ['#4caf50', '#66bb6a'][k % 2] });
    k++;
  }
  for (let x = -40; x <= 40; x += 10) { B.por('poste', x, -6.2, 0, {}, null, { camera: true }); B.por('poste', x + 5, 6.2, 180, {}); }
  B.por('hidrante', 3.2, -6.0); B.por('lixeira', -6.5, -6.1); B.por('banco_praca', -3.2, -6.2, 0, {}, 'banco');
  if (!vazia) { B.por('carro', 12, 2.0, 90, { cor: '#e53935' }); B.por('carro', -15, -2.0, -90, { cor: '#1e88e5' }); }
  else { // cidade abandonada: sem carros, papéis e folhas pelo chão
    for (let i = 0; i < 26; i++) B.por('papel', -18 + R() * 36, -5.5 + R() * 11, R() * 360, {}, null, { y: 0.02, solido: false, camera: false }).obj.rotation.x = -Math.PI / 2;
  }
  B.por('arvore', -9.5, -6.3, 0, { semente: 7 }, null, {});
  if (comercio) for (let i = 0; i < 7; i++) B.por('predio', -33 + i * 11, -26 - (i % 2) * 4, 0, { cor: ['#c9d6e8', '#e8d6c9', '#d6e8c9', '#e0c9e8'][i % 4], andares: 4 + (i * 3) % 4, semente: i }, null, { solido: false });
  arredores(B, { raio: 40, semente });
  B.marca('calcada', 0, -4.6, 90); B.marca('calcada_esq', -5, -4.6, 90); B.marca('calcada_dir', 5, -4.6, -90);
  B.marca('calcada_frente', 0, 4.6, 90); B.marca('meio_rua', 0, 0, 0); B.marca('porta_casa', 0, -6.9, 180); B.marca('frente_casa', 0, -6.3, 0);
  B.marca('jardim', -1.6, -7.6, 0); B.marca('loja', 18, -5.6, 180);
  B.centro = { x: 0, z: -4 }; B.raioSombra = 16; B.luzPadrao = 'dia';
  return B;
});

// frente da escola: prédio de 2 andares, pátio com mastro e bancos, grade com portão, rua com ônibus escolar,
// estacionamento ao lado (vaga livre para um carro aparecer)
def('escola_fora', ({ semente = 21, nome = 'ESCOLA ESTRELA' } = {}) => {
  const B = new Construtor(); const R = rng(semente);
  B.pecaChao(220, 220, '#6cc04a', 'grama', { y: -0.02, h: 0.05 });
  B.pecaChao(26, 9.2, '#d8cdb8', 'calcada', { z: -1.6, h: 0.05 });                               // pátio
  B.pecaChao(90, 2.2, '#cfc8bd', 'calcada', { z: 4.1, h: 0.06 });                                  // calçada
  B.pecaChao(90, 7, '#55565c', 'asfalto', { z: 8.7, y: -0.01, h: 0.05 });                         // rua
  for (let x = -44; x < 44; x += 4) B.g.add(caixa(2, 0.01, 0.18, '#f5f5f0', { x, z: 8.7, y: -0.006, r: 0, sombra: false }));
  for (let i = 0; i < 6; i++) B.g.add(caixa(0.5, 0.012, 2.4, '#f5f5f0', { x: -3.2 + i * 1.0 + 0.25, z: 8.7, y: -0.004, r: 0, sombra: false })); // faixa de pedestre
  B.g.add(caixa(90, 0.06, 0.2, '#b9b2a6', { z: 5.2, y: -0.04, r: 0, sombra: false }));
  // estacionamento: asfalto, vagas com faixas brancas
  B.pecaChao(13, 10, '#5a5b61', 'asfalto', { x: 18.5, z: -3.2, y: 0.0, h: 0.05 });
  for (const x of [12.6, 15.6, 18.6, 21.6, 24.6]) B.g.add(caixa(0.14, 0.012, 5.2, '#f5f5f0', { x, z: -4.9, y: 0.003, r: 0, sombra: false }));
  B.g.add(caixa(12.2, 0.012, 0.14, '#f5f5f0', { x: 18.6, z: -7.5, y: 0.003, r: 0, sombra: false }));
  B.por('carro', 17.1, -4.9, 180, { cor: '#1e88e5' }); B.por('carro', 20.1, -4.9, 180, { cor: '#eceff1' }); B.por('carro', 23.1, -4.9, 0, { cor: '#e53935' });
  // prédio
  B.por('escola_predio', 0, -12.2, 0, { nome }, 'escola');
  // grade com portão aberto no meio, mastro, bancos, árvores, canteiros, lixeiras
  for (const x of [-8, 8]) B.por('cerca', x, 3.0, 0, { w: 10, cor: '#37474f' }, null, { camera: false });
  for (const x of [-2.4, 2.4]) B.g.add(caixa(0.3, 1.6, 0.3, '#eceff1', { x, z: 3.0, r: 0.03 }));
  B.por('mastro', -8.6, -4.0, 0, { cor: '#1e88e5' }, 'mastro');
  B.por('banco_praca', -10.4, 0.6, 90, { cor: '#1e88e5' }, 'banco'); B.por('banco_praca', -10.4, -2.4, 90, { cor: '#1e88e5' }, 'banco2');
  for (const [x, z] of [[-12.6, -4.4], [12.8, 2.2], [-12.6, 2.4]]) B.por('arvore', x, z, R() * 360, { semente: Math.round(x * 3 + z), copa: ['#4caf50', '#66bb6a'][Math.abs(Math.round(x)) % 2], h: 4 + R() });
  for (const x of [-5.4, 5.4]) B.por('flores', x, -5.0, 0, { w: 3.6 });
  B.por('lixeira', 3.4, 2.3, 0, { cor: '#1e88e5' }); B.por('lixeira', -3.4, 2.3, 0, { cor: '#43a047' });
  B.por('poste', -12, 4.6, 0); B.por('poste', 0, 4.8, 0); B.por('poste', 12, 4.6, 0);
  B.por('onibus_escolar', -9.5, 7.2, 90, {}, 'onibus');
  // outro lado da rua: casas e prédios
  const paredes = ['#f4e2c0', '#cfe3f5', '#f6d0d0', '#e3f0c8', '#f9e7a8'];
  for (let i = -3; i <= 3; i++) B.por(i % 2 ? 'casa' : 'predio', i * 10 + 2, 18.5, 180, { parede: paredes[(i + 3) % 5], cor: paredes[(i + 4) % 5], telhado: ['#3f6fb5', '#b5523f', '#5a8f3f'][(i + 3) % 3], semente: i + 3, andares: 1 + ((i + 3) % 2), }, null, { solido: false });
  arredores(B, { raio: 36, semente, n: 20 });
  B.marca('entrada', 0, -3.6, 0); B.marca('porta_escola', 0, -4.6, 180); B.marca('patio', 0, -1.0, 0); B.marca('patio_esq', -3.6, -1.6, 60);
  B.marca('patio_dir', 3.6, -1.6, -60); B.marca('portao', 0, 3.0, 180); B.marca('calcada', 0, 4.2, 90); B.marca('rua', 0, 7.5, 180);
  B.marca('estacionamento', 12.2, 0.6, 152); B.marca('vaga', 14.1, -4.9, 0); B.marca('mastro', -7.6, -2.8, 0); B.marca('centro', 0, 0.5, 0);
  B.centro = { x: 4, z: -2 }; B.raioSombra = 20; B.luzPadrao = 'dia';
  return B;
});

// praça com fonte, bancos, sorveteria, canteiros
def('parque', ({ semente = 5 } = {}) => {
  const B = new Construtor(); const R = rng(semente);
  B.pecaChao(220, 220, '#6cc04a', 'grama', { y: -0.02, h: 0.05 });
  B.pecaChao(3, 60, '#d9cbb0', 'calcada', { h: 0.04 }); B.pecaChao(60, 3, '#d9cbb0', 'calcada', { h: 0.04 });
  const circ = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.05, 40), mat('#d9cbb0', 'calcada')); circ.position.y = -0.02; circ.receiveShadow = true; B.g.add(circ);
  B.por('fonte', 0, 0, 0, {}, 'fonte');
  B.por('banco_praca', -4.2, 5.4, 180, { cor: '#a0613a' }, 'banco'); B.por('banco_praca', 4.2, 5.4, 180, {}, 'banco2');
  B.por('banco_praca', -5.8, -3.0, 90, {}, 'banco3');
  B.por('carrinho_sorvete', 6.0, -3.2, -60, {}, 'sorveteria');
  for (const [x, z] of [[-3.2, -6], [3.4, -6.4], [-8, 2.4], [8.4, 1.8], [-9, -6.5], [9.2, -7], [-6.5, 9], [6.8, 9.5]]) B.por('arvore', x, z, R() * 360, { semente: Math.round(x * 7 + z), copa: ['#4caf50', '#66bb6a', '#43a047'][Math.abs(Math.round(x)) % 3], h: 3.8 + R() * 1.4 });
  for (const [x, z, ry] of [[-2.6, 3.0, 0], [2.6, 3.0, 0], [-2.6, -3.2, 0], [2.6, -3.2, 0]]) B.por('flores', x, z, ry, { w: 1.6 });
  for (const [x, z] of [[-4.6, 4.2], [4.6, 4.2], [-4.6, -4.6], [4.6, -4.6]]) B.por('poste', x, z, 45);
  for (let i = 0; i < 6; i++) B.por('arbusto', -12 + i * 4.8, -10.5 + (i % 2) * 0.6, 0, { flores: i % 2 === 0, esc: 1.1 });
  B.por('cerca', 0, -12, 0, { w: 26 }, null, { camera: false }); B.por('lixeira', 1.9, 5.4);
  arredores(B, { raio: 26, semente, n: 26 });
  // casinhas ao longe para a cidade aparecer no fundo
  for (let i = 0; i < 6; i++) B.por('casa', -25 + i * 10, -22, 0, { parede: ['#f4e2c0', '#cfe3f5', '#f6d0d0', '#e3f0c8'][i % 4], telhado: ['#3f6fb5', '#b5523f', '#5a8f3f'][i % 3], semente: i }, null, { solido: false });
  B.marca('fonte', 0, 2.9, 180); B.marca('fonte_frente', 0, 3.4, 0); B.marca('centro', 0, 6.2, 0); B.marca('sorveteria', 4.9, -1.9, 120);
  B.marca('caminho', -1.2, 9, 180); B.marca('arvore', -3.2, -4.4, 0); B.marca('esq', -3, 3, 60); B.marca('dir', 3, 3, -60);
  B.centro = { x: 0, z: 1 }; B.raioSombra = 13; B.luzPadrao = 'dia';
  return B;
});

// sala de estar + jantar + canto da cozinha (festa: com balões, bandeirinhas e bolo)
def('casa', ({ festa = false, parede = '#f3e3c8', cor2 = '#ffffff', padrao = 'listras', sofa = '#5c7cfa', noite = false } = {}) => {
  const B = new Construtor(); const W = 11, D = 9;
  const S = B.sala(W, D, { parede, cor2, padrao });
  B.por('tapete', -2.6, -1.9, 0, { cor: '#e57373', w: 3.6, d: 2.6 }, null, { solido: false });
  B.por('sofa', -2.6, -3.6, 0, { cor: sofa, w: 2.6 }, 'sofa');
  B.por('mesa_centro', -2.6, -1.9, 0, {}, 'mesa_centro');
  B.por('luminaria', -4.5, -3.8, 0, {}, 'luminaria'); B.por('planta', -5.0, -1.6, 0, { h: 1.3 });
  B.por('estante', -5.25, 0.6, 90, {}, 'estante');
  B.por('tv', -2.6, 4.15, 180, {}, 'tv');
  S.parede('fundo', 'janela', -2.6, 1.95, { noite, cortina: '#ffcc80', w: 1.7, h: 1.3 }, 'janela');
  S.parede('fundo', 'quadro', 0.6, 1.8, { tema: 'familia', w: 0.8, h: 0.65 }); S.parede('fundo', 'quadro', -0.4, 2.05, { tema: 'paisagem', w: 0.6, h: 0.5 });
  S.parede('fundo', 'relogio_parede', -4.4, 2.4);
  S.parede('esq', 'quadro', -2.2, 1.9, { tema: 'abstrato', w: 0.9, h: 0.7, semente: 4 });
  S.parede('dir', 'janela', 0.6, 1.8, { noite, cortina: '#a5d6a7', w: 1.5, h: 1.3 });
  S.parede('esq', 'porta', 2.6, 0, { cor: '#a1663a' }, 'porta');
  // jantar
  B.por('mesa', 2.6, -1.0, 0, { w: 1.9, d: 1.1, toalha: festa ? '#fff3e0' : null }, 'mesa');
  B.por('cadeira', 2.6, -2.15, 0, {}, 'cadeira'); B.por('cadeira', 2.6, 0.15, 180, {}, 'cadeira2');
  B.por('cadeira', 3.95, -1.0, -90, {}, 'cadeira3');
  // cozinha
  B.por('balcao', 2.2, -4.12, 0, { w: 2.6 }, 'balcao'); B.por('geladeira', 4.65, -4.05, 0, {}, 'geladeira');
  S.parede('fundo', 'quadro', 2.2, 2.2, { tema: 'abstrato', w: 0.7, h: 0.5, semente: 9, moldura: '#ffffff' });
  B.por('planta', 5.0, 3.8, 0, { h: 1.1 });
  if (festa) {
    S.parede('fundo', 'faixa', 0.2, 2.65, { texto: 'FELIZ ANIVERSÁRIO!', w: 3.6 });
    for (const [x, z] of [[-5.0, -4.1], [4.9, 2.5], [-0.9, -4.1]]) B.por('baloes', x, z, 0, { semente: Math.round(x * 3) });
    const b1 = B.por('bandeirinhas', 0, -4.35, 0, { w: 10 }, null, { y: 3.05, solido: false }); void b1;
    const b2 = B.por('bandeirinhas', -5.35, 0, 90, { w: 8 }, null, { y: 3.0, solido: false }); void b2;
    B.sobre('mesa', 'bolo', 0, 0, 0, { velas: 5 }, 'bolo');
    B.por('presente', 3.9, 0.9, 20, { cor: '#42a5f5' }); B.por('presente', 4.4, 1.3, -10, { cor: '#ab47bc', fita: '#ffffff', t: 0.32 });
  } else {
    B.sobre('mesa', 'xicara', 0.6, 0.25, 0, {}); B.sobre('balcao', 'xicara', -0.4, 0, 0, { cor: '#ef5350' });
  }
  B.marca('porta', -4.7, 2.6, 90); B.marca('centro', 0, 0.8, 0); B.marca('sala', -2.6, -0.6, 0); B.marca('frente_sofa', -2.6, -2.85, 180);
  B.marca('mesa', 2.6, 0.3, 180); B.marca('cozinha', 2.2, -3.3, 180); B.marca('janela', -2.6, -3.0, 180); B.marca('jantar', 1.0, 0.6, 0);
  B.marca('tv', -2.6, 3.3, 0); B.marca('lado_mesa', 0.95, -1.35, 97);
  B.centro = { x: 0, z: -0.5 }; B.luzPadrao = noite ? 'interior_noite' : 'interior';
  B.luzesPonto = [[-4.5, 2.1, -3.8, 0xffd9a0, 0.75], [2.6, 2.9, -1.0, 0xfff0d6]];
  return B;
});
def('festa', (o = {}) => C.casa({ ...o, festa: true, parede: '#fde8f0', cor2: '#ffffff', padrao: 'bolinhas' }));

// quarto de criança (com criado-mudo de gaveta, escrivaninha, guarda-roupa, brinquedos)
def('quarto', ({ parede = '#d6ecff', cor2 = '#ffffff', padrao = 'estrelas', colcha = '#4fc3f7', noite = false } = {}) => {
  const B = new Construtor(); const W = 9, D = 8;
  const S = B.sala(W, D, { parede, cor2, padrao, piso: '#d9a066' });
  B.por('tapete', 0.3, 0.2, 0, { cor: '#ffb74d', w: 2.8, d: 2.0, borda: '#4fc3f7' }, null, { solido: false });
  B.por('cama', -2.4, -2.88, 0, { cor: colcha }, 'cama');
  B.por('criado_mudo', -0.95, -3.7, 0, {}, 'criado_mudo');
  B.por('escrivaninha', 2.5, -3.6, 0, {}, 'escrivaninha'); B.por('cadeira', 2.5, -2.85, 180, { cor: '#ef5350' }, 'cadeira');
  B.sobre('escrivaninha', 'livro', -0.35, 0.05, 15, { cor: '#ff7043' }); B.sobre('escrivaninha', 'laptop', 0.15, 0, 0, { aceso: false });
  B.por('guarda_roupa', 4.15, -0.6, -90, {}, 'guarda_roupa');
  B.por('brinquedos', 1.6, 1.6, 0, {}, null, { solido: false }); B.por('bola', -1.2, 1.9, 0, { cor: '#66bb6a' }, null, { solido: false });
  S.parede('fundo', 'janela', 0.9, 1.9, { noite, cortina: '#ffe082', w: 1.4, h: 1.2 });
  S.parede('fundo', 'poster', -3.4, 2.1, { cor: '#7e57c2', icone: 'estrela' }); S.parede('fundo', 'poster', 3.6, 2.0, { cor: '#26a69a', icone: 'bola', w: 0.6, h: 0.8 });
  S.parede('esq', 'quadro', -0.6, 1.9, { tema: 'paisagem', w: 0.8, h: 0.6 });
  S.parede('esq', 'porta', 2.2, 0, { cor: '#fafafa' }, 'porta');
  B.por('estante', -4.25, 0.9, 90, { cor: '#ffffff' });
  B.marca('criado_mudo', -0.95, -2.95, 180); B.marca('cama', -1.0, -2.2, -90); B.marca('centro', 0.3, 0.4, 0); B.marca('porta', -3.7, 2.2, 90);
  B.marca('janela', 0.9, -3.1, 180); B.marca('escrivaninha', 2.5, -2.3, 180); B.marca('brinquedos', 1.0, 1.0, 0);
  B.centro = { x: 0, z: -1 }; B.luzPadrao = noite ? 'interior_noite' : 'interior';
  B.luzesPonto = [[-0.95, 2.3, -3.3, 0xffe1a8, 0.5], [0.6, 3.1, 0.2, 0xfff0d6, 0.45]];
  return B;
});

def('hospital', () => {
  const B = new Construtor(); const W = 10, D = 8;
  const S = B.sala(W, D, { parede: '#e3f4ef', cor2: '#cfe9e2', padrao: 'liso', piso: '#dfe6e8', tipoPiso: 'azulejo', rodape: '#9ec9bd' });
  B.por('cama_hospital', -1.6, -2.7, 0, {}, 'cama');
  B.por('monitor_cardiaco', -0.4, -3.5, -20, {}, 'monitor'); B.por('soro', -2.8, -3.3, 0, {}, 'soro');
  B.por('cortina_hospital', 1.5, -2.0, 90, { w: 2.4 }, 'cortina');
  B.por('cadeira', -0.1, -1.6, -90, { cor: '#90a4ae' }, 'cadeira');
  B.por('planta', 4.4, -3.4, 0, {}); B.por('mesa', 3.4, 1.8, 0, { w: 1.2, d: 0.7, cor: '#eceff1' }, 'mesa');
  B.sobre('mesa', 'livro', 0, 0, 10, { cor: '#42a5f5' });
  S.parede('fundo', 'janela', 3.0, 1.9, { cortina: '#b2dfdb', w: 1.6, h: 1.3 });
  S.parede('fundo', 'quadro', -1.6, 2.2, { tema: 'paisagem', w: 0.9, h: 0.6 }); S.parede('esq', 'relogio_parede', -1.0, 2.3);
  S.parede('dir', 'porta', 1.6, 0, { cor: '#b0bec5' }, 'porta');
  B.marca('cama', -0.35, -2.4, -90); B.marca('porta', 4.2, 1.6, -90); B.marca('centro', 0.6, 0.6, 0); B.marca('janela', 3.0, -3.2, 180); B.marca('pe_cama', -1.6, -1.1, 180);
  B.centro = { x: 0, z: -1 }; B.luzPadrao = 'hospital';
  return B;
});

def('escola', () => {
  const B = new Construtor(); const W = 12, D = 10;
  const S = B.sala(W, D, { parede: '#fff3d6', cor2: '#ffe6a8', padrao: 'liso', piso: '#c9a27a' });
  S.parede('fundo', 'quadro_negro', 0, 1.75, { w: 4.2, texto: '2 + 2 = 4' }, 'quadro');
  B.por('escrivaninha', 3.4, -3.6, 0, { cor: '#c8a27a' }, 'mesa_professor'); B.sobre('mesa_professor', 'globo', 0.4, 0, 0, {}); B.sobre('mesa_professor', 'livro', -0.3, 0, -10, { cor: '#e53935' });
  let n = 0;
  for (const z of [-0.6, 1.8]) for (const x of [-3.2, 0, 3.2]) { n++; B.por('carteira', x, z, 180, { cor: ['#90caf9', '#ffab91', '#a5d6a7'][n % 3] }, 'carteira' + n); }
  S.parede('esq', 'janela', -1.0, 1.8, { w: 1.6, h: 1.3, cortina: '#ffe082' }); S.parede('esq', 'janela', 2.4, 1.8, { w: 1.6, h: 1.3, cortina: '#ffe082' });
  S.parede('dir', 'poster', -2.0, 1.9, { cor: '#ef5350', icone: 'bola' }); S.parede('dir', 'poster', 0.0, 1.9, { cor: '#42a5f5' }); S.parede('dir', 'porta', 3.0, 0, {}, 'porta');
  S.parede('fundo', 'relogio_parede', -3.6, 2.5); B.por('estante', -5.75, -3.0, 90, {}); B.por('planta', 5.4, -4.3, 0, {});
  B.marca('quadro', -1.2, -3.8, 0); B.marca('professor', 1.5, -3.6, 0); B.marca('porta', 5.2, 3.0, -90); B.marca('centro', 0, 4, 180); B.marca('corredor', -1.6, 3.6, 180);
  B.centro = { x: 0, z: -0.5 }; B.luzPadrao = 'interior';
  return B;
});

def('praia', ({ semente = 9 } = {}) => {
  const B = new Construtor(); const R = rng(semente);
  B.pecaChao(220, 120, '#f1d9a4', 'areia', { y: -0.02, h: 0.05, z: 54 });
  const mar = new THREE.Mesh(new THREE.PlaneGeometry(400, 220), new THREE.MeshStandardMaterial({ color: '#2fa6d6', roughness: 0.12, metalness: 0.1 }));
  mar.rotation.x = -Math.PI / 2; mar.position.set(0, -0.05, -116); mar.receiveShadow = true; B.g.add(mar);
  const espuma = new THREE.Mesh(new THREE.PlaneGeometry(400, 1.2), mat('#e8fbff', 'liso')); espuma.rotation.x = -Math.PI / 2; espuma.position.set(0, -0.03, -6.2); B.g.add(espuma);
  B.por('guarda_sol', -2.5, -0.8, 0, { cor: '#ff5252' }, 'guarda_sol'); B.por('toalha', -2.0, 0.2, 10, { cor: '#29b6f6' }, 'toalha', { solido: false });
  B.por('guarda_sol', 4.5, 1.5, 0, { cor: '#ffb300' }); B.por('toalha', 4.9, 2.4, -8, { cor: '#ef5350' }, null, { solido: false });
  B.por('castelo_areia', 1.2, -1.8, 20, {}, 'castelo');
  for (const [x, z] of [[-8, 3], [-10, -2], [9, -1], [11, 4], [-14, 8], [15, 9]]) B.por('palmeira', x, z, R() * 360);
  B.por('pier', 12, -12, 0, { l: 14 }, null, { solido: false });
  for (let i = 0; i < 5; i++) B.por('morro', -60 + i * 30, -150, 0, { cor: '#5aa85a', r: 22 + (i % 2) * 8 }, null, { solido: false });
  B.marca('agua', 0, -4.8, 180); B.marca('guarda_sol', -2.4, 0.9, 0); B.marca('castelo', 1.2, -0.7, 180); B.marca('centro', 0, 3, 180); B.marca('areia', -1, 5, 0);
  B.centro = { x: 0, z: 0 }; B.raioSombra = 14; B.luzPadrao = 'dia';
  return B;
});

def('escritorio', ({ nome = 'BANCO' } = {}) => {
  const B = new Construtor(); const W = 12, D = 9;
  const S = B.sala(W, D, { parede: '#e8edf3', cor2: '#d5dee8', padrao: 'listras', piso: '#b0a090' });
  S.parede('fundo', 'faixa', 0, 2.55, { texto: nome, w: 2.6, cor: '#1e5aa8', fundo: '#ffffff' });
  for (const [x, id] of [[-3, 'mesa'], [3, 'mesa2']]) {
    B.por('escrivaninha', x, -2.6, 0, { cor: '#f5f5f5' }, id); B.sobre(id, 'laptop', 0.1, 0.05, 0, {}); B.sobre(id, 'pilha_contas', -0.4, 0, 0, { n: 5 });
    B.por('cadeira', x, -3.35, 0, { cor: '#455a64' }, 'cadeira_' + id); B.por('cadeira', x, -1.65, 180, { cor: '#455a64' }, 'cliente_' + id);
  }
  S.parede('esq', 'janela', -0.5, 1.8, { w: 2.0, h: 1.4, cortina: '#90a4ae' }); S.parede('dir', 'porta', 2.6, 0, { cor: '#78909c' }, 'porta');
  S.parede('fundo', 'quadro', -4.6, 1.9, { tema: 'paisagem' }); S.parede('fundo', 'relogio_parede', 4.6, 2.3);
  B.por('planta', -5.4, -4.0, 0, {}); B.por('planta', 5.4, -4.0, 0, {}); B.por('estante', 5.75, -1.0, -90, { cor: '#90a4ae' });
  B.marca('porta', 5.2, 2.6, -90); B.marca('centro', 0, 1.5, 0); B.marca('balcao', -3, -0.9, 180);
  B.centro = { x: 0, z: -1 }; B.luzPadrao = 'interior';
  return B;
});

export const NOMES_CENARIOS = Object.keys(C);

// ------------------------------------------------------------------ luz (predefinições)
// devolve também a gradação de cor sugerida para o pós
export const LUZES = {
  dia: { ceu: ['#3d8fe0', '#cfe9ff'], nevoa: ['#d6ecff', 45, 190], hemi: [0xdff0ff, 0x6a8a4a, 1.2], sol: [0xfff1dc, 2.7, [0.55, 1.0, 0.45]], grade: { contraste: 1.06, saturacao: 1.14, calor: 0.05, bloom: 0.28, limiarBloom: 0.9, vinheta: 0.26 } },
  tarde: { ceu: ['#4d6fb8', '#ffc08a'], nevoa: ['#ffd2a6', 40, 170], hemi: [0xffe0bf, 0x5a5a3a, 1.0], sol: [0xffb46e, 2.6, [-0.8, 0.55, 0.35]], grade: { contraste: 1.08, saturacao: 1.12, calor: 0.45, bloom: 0.36, limiarBloom: 0.85, vinheta: 0.32 } },
  noite: { ceu: ['#060d24', '#1f3160'], nevoa: ['#17234a', 22, 120], hemi: [0x5a6fb0, 0x1a1a2a, 0.6], sol: [0x9fb8ff, 0.9, [-0.4, 1.0, 0.3]], grade: { contraste: 1.1, saturacao: 1.05, calor: -0.1, bloom: 0.55, limiarBloom: 0.7, vinheta: 0.4 }, postes: true },
  interior: { fundo: '#efe2cf', hemi: [0xfff4e6, 0x9a7a5a, 1.15], sol: [0xfff0d8, 2.1, [-0.5, 1.0, 0.75]], ponto: 5, grade: { contraste: 1.05, saturacao: 1.12, calor: 0.22, bloom: 0.42, limiarBloom: 0.82, vinheta: 0.3 } },
  interior_noite: { fundo: '#1e1a26', hemi: [0x7a6f90, 0x3a2a20, 0.6], sol: [0x9fb2ff, 0.5, [-0.5, 1.0, 0.6]], ponto: 14, grade: { contraste: 1.1, saturacao: 1.08, calor: 0.35, bloom: 0.55, limiarBloom: 0.72, vinheta: 0.42 } },
  hospital: { fundo: '#e6f2f0', hemi: [0xf0fbff, 0x8aa0a0, 1.25], sol: [0xffffff, 1.9, [0.4, 1.0, 0.6]], ponto: 3, grade: { contraste: 1.03, saturacao: 1.0, calor: -0.08, bloom: 0.35, limiarBloom: 0.85, vinheta: 0.28 } },
};

export function iluminar(cena, B, nomeLuz) {
  const L = LUZES[nomeLuz] || LUZES[B.luzPadrao] || LUZES.dia;
  if (L.ceu) {
    const ceu = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: TX.ceu(L.ceu[0], L.ceu[1], nomeLuz === 'noite' ? 0.15 : 1), side: THREE.BackSide, fog: false }));
    ceu.name = 'ceu'; cena.add(ceu);
    if (nomeLuz === 'noite') { // estrelas e lua
      const pts = []; const r = rng(77); for (let i = 0; i < 500; i++) { const a = r() * Math.PI * 2, e = 0.12 + r() * 1.2; pts.push(Math.cos(a) * Math.cos(e) * 280, Math.sin(e) * 280, Math.sin(a) * Math.cos(e) * 280); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      cena.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));
      const lua = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); lua.position.set(-90, 110, -200); cena.add(lua);
    }
  } else cena.background = new THREE.Color(L.fundo);
  if (L.nevoa) cena.fog = new THREE.Fog(L.nevoa[0], L.nevoa[1], L.nevoa[2]);
  cena.add(new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
  const [cs, is, dir] = L.sol; const d = new THREE.Vector3(...dir).normalize();
  const sol = new THREE.DirectionalLight(cs, is); const c = B.centro;
  sol.position.set(c.x + d.x * 30, d.y * 30, c.z + d.z * 30); sol.target.position.set(c.x, 0, c.z); cena.add(sol.target);
  sol.castShadow = true; const rs = B.raioSombra; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -rs, right: rs, top: rs, bottom: -rs, near: 1, far: 80 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.025; sol.shadow.radius = 3; cena.add(sol);
  // luzes de abajur/lustre: [x, y, z, cor, força relativa]
  if (L.ponto && B.luzesPonto) for (const [x, y, z, cor, k = 1] of B.luzesPonto) { const p = new THREE.PointLight(cor, L.ponto * k, 9, 2); p.position.set(x, y, z); cena.add(p); }
  if (L.postes && B.marcas) {
    const c0 = B.centro; for (const dx of [-5, 5]) { const p = new THREE.PointLight(0xffd28a, 26, 14, 2); p.position.set(c0.x + dx, 3.6, c0.z - 1); cena.add(p); }
  }
  return { ...L.grade };
}

// ------------------------------------------------------------------ mundo: consultas usadas pelas animações e pela câmera
export class Mundo {
  constructor(B) {
    this.B = B; this.marcas = B.marcas; this.obstaculos = B.obstaculos; this.colisores = B.colisores; this.limites = B.limitesCamera; this.objetos = B.objetos;
    this.atores = {}; this.objetosSeq = {};
  }
  _alvoXZ(alvo, t) {
    if (Array.isArray(alvo)) return { x: alvo[0], z: alvo[1] };
    if (alvo && typeof alvo === 'object') return { x: alvo.x, z: alvo.z };
    if (typeof alvo === 'string') {
      if (this.marcas[alvo]) return this.marcas[alvo];
      if (this.atores[alvo]) { const a = this.atores[alvo]; const p = a.mov ? a.posicaoEm(t ?? 0) : a.pos0; return { x: p.x, z: p.z, ator: a }; }
      const o = this.objetos[alvo] || this.objetosSeq[alvo];
      if (o) return { x: o.x, z: o.z, objeto: o };
      if (this.B.assentos[alvo]) return this.B.assentos[alvo];
    }
    throw new Error(`alvo desconhecido no cenário: ${JSON.stringify(alvo)}`);
  }
  // posição para ir: marca, [x,z], ator (fica ao lado, a "distancia" dele) ou objeto (fica de frente)
  resolverPos(alvo, ator = null, t = 0, distancia = null) {
    const a = this._alvoXZ(alvo, t);
    if (a.ator) {
      const eu = ator ? (ator.mov ? ator.posicaoEm(t) : ator.pos0) : { x: a.x, z: a.z + 1 };
      let dx = eu.x - a.x, dz = eu.z - a.z; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
      const dist = distancia ?? 0.85; const x = a.x + dx * dist, z = a.z + dz * dist;
      return { x, z, yaw: Math.atan2(a.x - x, a.z - z) };
    }
    if (a.objeto) {
      const o = a.objeto; const prof = (o.caixa?.d || 0.6) / 2 + (distancia ?? 0.45);
      const x = o.x + Math.sin(o.ry) * prof, z = o.z + Math.cos(o.ry) * prof;
      return { x, z, yaw: o.ry + Math.PI };
    }
    return { x: a.x, z: a.z, yaw: a.yaw };
  }
  resolverYaw(para, cur, t = 0) {
    if (typeof para === 'number') return para * RAD;
    if (para && para.graus !== undefined) return para.graus * RAD;
    const a = this._alvoXZ(para, t);
    if (Math.hypot(a.x - cur.x, a.z - cur.z) < 0.05) return a.yaw ?? cur.yaw;
    return Math.atan2(a.x - cur.x, a.z - cur.z);
  }
  assento(nome, tipo = 'sentar') {
    const a = this.B.assentos[nome]; if (!a) throw new Error(`assento desconhecido: ${nome} (há: ${Object.keys(this.B.assentos).join(', ')})`);
    return tipo === 'deitar' && a.deitar ? { ...a.deitar, obst: a.obst, objeto: a.objeto, deitar: true } : a;
  }
  dentroDeObstaculo(x, z, margem = 0) {
    for (const o of this.obstaculos) if (x > o.x0 - margem && x < o.x1 + margem && z > o.z0 - margem && z < o.z1 + margem) return o;
    return null;
  }
}

export function criarCenario(nome, opc = {}) {
  const f = C[nome]; if (!f) throw new Error(`cenário desconhecido: ${nome} (há: ${NOMES_CENARIOS.join(', ')})`);
  const B = f(opc);
  B.nome = nome;
  return B;
}

// descrição para o Python conferir o storyboard (marcas, assentos, objetos)
export function descrever(nome) {
  const B = criarCenario(nome);
  return { marcas: Object.fromEntries(Object.entries(B.marcas).map(([k, v]) => [k, [+v.x.toFixed(2), +v.z.toFixed(2), Math.round(v.yaw / RAD)]])),
    assentos: Object.keys(B.assentos), objetos: Object.keys(B.objetos), interior: B.interior, luz: B.luzPadrao,
    limites: B.limitesCamera };
}
void angDif; void clarear;
