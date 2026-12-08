// Biblioteca de animações. Tudo é função pura do tempo: avaliar(t) devolve a pose do ator naquele
// instante sem depender dos quadros anteriores (workers em paralelo dão o mesmo resultado).
//
// Locomoção sem deslizar: o caminho é dividido em passos; cada pé fica PLANTADO num ponto fixo do
// chão enquanto apoia e só se move no balanço (arco). As pernas chegam lá por IK de dois ossos.
// Camadas: locomoção/postura (pernas, quadril) > gestos (braços, tronco) > olhar (cabeça, olhos) > rosto.
import * as THREE from 'three';
import { clamp, lerp, smooth, smoother, janela, fase, hash, ruido, angDif, easeOut, easeInOut, backOut } from './nucleo.js';
import { EMOCAO_PARA_EXPRESSAO, visemaFala, visemaEnergia, aberturaEm } from './rostos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lado = (yaw) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });     // esquerda do personagem
const frente = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
const yawDe = (dx, dz) => Math.atan2(dx, dz);

// gestos: expressão que cada um puxa (se nenhuma expressão explícita cobrir o trecho)
const EXPR_GESTO = { rir: 'rindo', chorar: 'chorando', surpreso: 'surpreso', assustado: 'assustado', comemorar: 'alegre', triste: 'triste',
  pensar: 'pensativo', careta: 'careta', bocejar: 'cansado', dormir: 'dormindo', bravo: 'bravo', piscar: 'piscando', preocupado: 'preocupado',
  cair_sentado: 'surpreso', dancar: 'alegre', bater_palmas: 'alegre', facepalm: 'cansado', abracar: 'feliz' };

// ------------------------------------------------------------------ caminho (polilinha suavizada, por comprimento)
class Caminho {
  constructor(pts) {
    let p = pts.map((q) => ({ x: q.x, z: q.z }));
    for (let it = 0; it < 2 && p.length > 2; it++) {         // Chaikin: cantos arredondados
      const n = [p[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1];
        if (i > 0) n.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
        if (i < p.length - 2) n.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
      }
      n.push(p[p.length - 1]); p = n;
    }
    this.p = p; this.c = [0];
    for (let i = 1; i < p.length; i++) this.c.push(this.c[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
    this.D = this.c[this.c.length - 1];
  }
  em(s) {
    s = clamp(s, 0, this.D); let i = 1;
    while (i < this.c.length - 1 && this.c[i] < s) i++;
    const a = this.p[i - 1], b = this.p[i], seg = Math.max(1e-6, this.c[i] - this.c[i - 1]), u = (s - this.c[i - 1]) / seg;
    return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), yaw: yawDe(b.x - a.x, b.z - a.z) };
  }
  yaw(s) { const a = this.em(Math.max(0, s - 0.15)), b = this.em(Math.min(this.D, s + 0.15)); return Math.hypot(b.x - a.x, b.z - a.z) > 1e-4 ? yawDe(b.x - a.x, b.z - a.z) : this.em(s).yaw; }
}

// perfil de velocidade trapezoidal (acelera e freia), s(t) em metros
function distancia(D, T, t) {
  const ta = Math.min(0.4, T / 3); const vmax = D / Math.max(1e-6, T - ta);
  if (t <= 0) return 0; if (t >= T) return D;
  if (t < ta) return 0.5 * vmax / ta * t * t;
  if (t < T - ta) return vmax * (t - ta / 2);
  const r = T - t; return D - 0.5 * vmax / ta * r * r;
}

// ------------------------------------------------------------------ desvio simples de obstáculos (caixas no plano XZ)
function cruza(a, b, cx, folga) {
  // segmento a-b contra retângulo inflado (teste por amostragem densa: robusto e suficiente aqui)
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05);
  for (let i = 1; i < n; i++) {
    const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n);
    if (x > cx.x0 - folga && x < cx.x1 + folga && z > cx.z0 - folga && z < cx.z1 + folga) return true;
  }
  return false;
}
export function rota(a, b, obstaculos, folga = 0.28) {
  // quem começa/termina encostado num móvel (cadeira, mesa) não pode ficar "preso" na folga dele
  const dentro = (p, o, f) => p.x > o.x0 - f && p.x < o.x1 + f && p.z > o.z0 - f && p.z < o.z1 + f;
  const fo = new Map(obstaculos.map((o) => [o, dentro(a, o, folga) || dentro(b, o, folga) ? 0.02 : folga]));
  const bloqueia = (p, q) => obstaculos.some((o) => cruza(p, q, o, fo.get(o)));
  if (!bloqueia(a, b)) return [a, b];
  // tenta contornar pelos cantos inflados de cada obstáculo no caminho (1 ou 2 desvios)
  const cantos = [];
  for (const o of obstaculos) { const f = fo.get(o); for (const x of [o.x0 - f - 0.1, o.x1 + f + 0.1]) for (const z of [o.z0 - f - 0.1, o.z1 + f + 0.1]) cantos.push({ x, z }); }
  let melhor = null, mc = Infinity;
  for (const c of cantos) { if (!bloqueia(a, c) && !bloqueia(c, b)) { const d = Math.hypot(c.x - a.x, c.z - a.z) + Math.hypot(b.x - c.x, b.z - c.z); if (d < mc) { mc = d; melhor = [a, c, b]; } } }
  if (melhor) return melhor;
  for (const c1 of cantos) for (const c2 of cantos) {
    if (c1 === c2 || bloqueia(a, c1) || bloqueia(c1, c2) || bloqueia(c2, b)) continue;
    const d = Math.hypot(c1.x - a.x, c1.z - a.z) + Math.hypot(c2.x - c1.x, c2.z - c1.z) + Math.hypot(b.x - c2.x, b.z - c2.z);
    if (d < mc) { mc = d; melhor = [a, c1, c2, b]; }
  }
  return melhor || [a, b];
}

// ------------------------------------------------------------------ ator
export class Ator {
  // variantes: { nome: Personagem } (mesmo ator, aparências diferentes p/ transformações)
  constructor(id, variantes, dados, mundo) {
    this.id = id; this.variantes = variantes; this.mundo = mundo;
    this.nomeVar = dados.variante || Object.keys(variantes)[0];
    this.p = variantes[this.nomeVar];
    this.d = this.p.dim;
    this.velAndar = { bebe: 0.5, crianca: 0.95, adolescente: 1.1, adulto: 1.15, idoso: 0.7 }[this.p.cfg.idade] || 1.1;
    this.passo = this.d.perna * 0.72; this.passoCorrida = this.d.perna * 1.25;
    this.idoso = this.p.cfg.idade === 'idoso' || this.p.cfg.postura === 'curvado';
    this.semente = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const ini = dados.inicio || {};
    const pos0 = mundo.resolverPos(ini.pos ?? ini.marca ?? [0, 0]);
    this.pos0 = { x: pos0.x, z: pos0.z, yaw: ini.yaw !== undefined ? ini.yaw * Math.PI / 180 : (pos0.yaw ?? 0) };
    this.base = dados;
    this.acoes = [];
    // começa já sentado/deitado: fica no ponto de apoio do assento, virado como ele
    this.inicioPostura = null;
    if (ini.assento || ini.deitado) {
      const as = mundo.assento(ini.assento || ini.deitado, ini.deitado ? 'deitar' : 'sentar');
      const fr = frente(as.yaw);
      if (ini.deitado) {
        // começa deitado: ao levantar, sai pela lateral livre da cama que fica mais para dentro do cômodo,
        // virado para fora (antes ficava em pé dentro da cama)
        const px = as.x + fr.x * this.d.coxa, pz = as.z + fr.z * this.d.coxa; const para = { x: px, z: pz, yaw: as.yaw };
        const l = lado(as.yaw); const ob = as.obst;
        const fora = (q) => !ob || q.x < ob.x0 - 0.3 || q.x > ob.x1 + 0.3 || q.z < ob.z0 - 0.3 || q.z > ob.z1 + 0.3;
        const c0 = mundo.B?.centro || { x: 0, z: 0 };
        const lados = [1, -1].map((sg) => { let k = 0.3; while (k < 3 && !fora({ x: as.x + l.x * k * sg, z: as.z + l.z * k * sg })) k += 0.05; const q = { x: as.x + l.x * k * sg, z: as.z + l.z * k * sg }; return { q, livre: !mundo.dentroDeObstaculo(q.x, q.z, 0.2), d: Math.hypot(q.x - c0.x, q.z - c0.z) }; });
        lados.sort((a, b) => (b.livre - a.livre) || (a.d - b.d));
        const ap = lados[0].q; const de = { x: ap.x, z: ap.z, yaw: Math.atan2(ap.x - as.x, ap.z - as.z) };
        this.pos0 = { ...de }; this.inicioPostura = { tipo: 'deitado', t0: -100, t1: 1e9, assento: as, deitar: { de, para }, dur: 0.8 };
      }
      else { this.pos0 = { x: as.x + fr.x * this.d.coxa * 0.95, z: as.z + fr.z * this.d.coxa * 0.95, yaw: as.yaw }; this.inicioPostura = { tipo: 'sentado', t0: -100, t1: 1e9, assento: as, dur: 0.55 }; }
    }
  }

  // chamado depois que todos os atores existem (alvos podem ser outros atores)
  preparar(acoes, elencoSeq) {
    this.acoes = acoes.filter((a) => a.quem === this.id).sort((a, b) => a.t0 - b.t0);
    this.elencoSeq = elencoSeq;
    const mov = []; let cur = { ...this.pos0 }; let tAtual = -1e9;
    const parado = (t0, t1, p) => mov.push({ tipo: 'parado', t0, t1, x: p.x, z: p.z, yaw: p.yaw });
    this.posturas = this.inicioPostura ? [{ ...this.inicioPostura }] : []; this.gestos = []; this.olhares = []; this.expressoes = []; this.falas = []; this.seguras = []; this.trocas = [];
    if (this.inicioPostura) tAtual = 1e9;   // parado até levantar
    this.pulos = [];
    for (const a of this.acoes) {
      const T0 = a.t0;
      if (a.tipo === 'andar' || a.tipo === 'correr' || a.tipo === 'ir') {
        const correndo = a.tipo === 'correr';
        let alvo = this.mundo.resolverPos(a.para, this, a.t0, a.distancia);
        const destinoYaw = a.olhar_final !== undefined ? a.olhar_final : alvo.yaw;
        if (T0 > tAtual) parado(tAtual, T0, cur);
        const pts = rota({ x: cur.x, z: cur.z }, { x: alvo.x, z: alvo.z }, this.mundo.obstaculos);
        const cam = new Caminho(pts);
        let t = T0;
        if (cam.D < 0.05) { tAtual = T0; continue; }
        const yawIda = cam.yaw(0.05);
        if (Math.abs(angDif(cur.yaw, yawIda)) > 0.35) { const dur = 0.3 + Math.abs(angDif(cur.yaw, yawIda)) * 0.12; mov.push({ tipo: 'girar', t0: t, t1: t + dur, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: yawIda }); t += dur; }
        const v = (a.vel || (correndo ? this.velAndar * 2.3 : this.velAndar));
        let T = a.t1 ? Math.max(cam.D / (v * 1.6), a.t1 - t) : cam.D / v + 0.4;
        const Snom = correndo ? this.passoCorrida : this.passo;
        const n = Math.max(2, Math.ceil(cam.D / Snom));
        mov.push({ tipo: correndo ? 'correr' : 'andar', t0: t, t1: t + T, cam, n, S: cam.D / n, yaw0: yawIda });
        t += T;
        const yawFim = cam.yaw(cam.D);
        cur = { x: alvo.x, z: alvo.z, yaw: yawFim };
        tAtual = t;
        if (destinoYaw !== undefined && destinoYaw !== null && Math.abs(angDif(yawFim, destinoYaw)) > 0.2) {
          const dur = 0.3 + Math.abs(angDif(yawFim, destinoYaw)) * 0.12;
          mov.push({ tipo: 'girar', t0: t, t1: t + dur, x: cur.x, z: cur.z, yaw0: yawFim, yaw1: destinoYaw });
          cur.yaw = destinoYaw; tAtual = t + dur;
        }
        a._fim = tAtual;
      } else if (a.tipo === 'virar') {
        const alvoYaw = this.mundo.resolverYaw(a.para, cur, a.t0);
        if (T0 > tAtual) parado(tAtual, T0, cur);
        const t0 = Math.max(T0, tAtual);
        if (Math.abs(angDif(cur.yaw, alvoYaw)) > 0.05) {
          const dur = a.t1 ? Math.max(0.25, a.t1 - t0) : 0.3 + Math.abs(angDif(cur.yaw, alvoYaw)) * 0.12;
          mov.push({ tipo: 'girar', t0, t1: t0 + dur, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: alvoYaw });
          cur.yaw = alvoYaw; tAtual = t0 + dur;
        }
      } else if (a.tipo === 'sentar' || a.tipo === 'deitar' || a.tipo === 'cair_sentado') {
        const assento = a.tipo === 'cair_sentado' || !a.em ? null : this.mundo.assento(a.em, a.tipo);
        let deitar = null;
        if (assento && a.tipo === 'deitar') {
          // deitar: chega pela lateral da cama e, na transição, o corpo vai para a posição deitada
          const l = lado(assento.yaw); let k = 0.3; const ob = assento.obst;
          const fora = (q) => !ob || q.x < ob.x0 - 0.3 || q.x > ob.x1 + 0.3 || q.z < ob.z0 - 0.3 || q.z > ob.z1 + 0.3;
          let lad = 1; const tenta = (sg) => { let kk = 0.3; while (kk < 3 && !fora({ x: assento.x + l.x * kk * sg, z: assento.z + l.z * kk * sg })) kk += 0.05; return kk; };
          const kE = tenta(1), kD = tenta(-1); lad = kE <= kD ? 1 : -1; k = Math.min(kE, kD);
          const ap = { x: assento.x + l.x * k * lad, z: assento.z + l.z * k * lad };
          const fr0 = frente(assento.yaw);
          deitar = { de: { x: ap.x, z: ap.z, yaw: Math.atan2(assento.x - ap.x, assento.z - ap.z) }, para: { x: assento.x + fr0.x * this.d.coxa, z: assento.z + fr0.z * this.d.coxa, yaw: assento.yaw } };
          if (Math.hypot(ap.x - cur.x, ap.z - cur.z) > 0.08) {
            if (T0 > tAtual) parado(tAtual, T0, cur);
            const pts = rota({ x: cur.x, z: cur.z }, ap, this.mundo.obstaculos.filter((o) => o !== ob));
            const cam = new Caminho(pts); let t = Math.max(T0, tAtual); const yawIda = cam.yaw(0.05);
            if (Math.abs(angDif(cur.yaw, yawIda)) > 0.35) { mov.push({ tipo: 'girar', t0: t, t1: t + 0.35, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: yawIda }); t += 0.35; }
            const T = cam.D / this.velAndar + 0.4; const n = Math.max(2, Math.ceil(cam.D / this.passo));
            mov.push({ tipo: 'andar', t0: t, t1: t + T, cam, n, S: cam.D / n, yaw0: yawIda }); t += T;
            cur = { x: ap.x, z: ap.z, yaw: cam.yaw(cam.D) }; tAtual = t;
          }
          if (Math.abs(angDif(cur.yaw, deitar.de.yaw)) > 0.05) { const t0 = Math.max(T0, tAtual); mov.push({ tipo: 'girar', t0, t1: t0 + 0.4, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: deitar.de.yaw }); cur.yaw = deitar.de.yaw; tAtual = t0 + 0.4; }
        } else if (assento) {
          // chega ao ponto de aproximação de costas para o assento (o caminho é inserido sozinho)
          const fr = frente(assento.yaw);
          const ax = assento.x + fr.x * this.d.coxa * 0.95, az = assento.z + fr.z * this.d.coxa * 0.95;
          if (Math.hypot(ax - cur.x, az - cur.z) > 0.08) {
            if (T0 > tAtual) parado(tAtual, T0, cur);
            const pts = rota({ x: cur.x, z: cur.z }, { x: ax, z: az }, this.mundo.obstaculos.filter((o) => o !== assento.obst));
            const cam = new Caminho(pts); let t = Math.max(T0, tAtual);
            const yawIda = cam.yaw(0.05);
            if (Math.abs(angDif(cur.yaw, yawIda)) > 0.35) { const dur = 0.35; mov.push({ tipo: 'girar', t0: t, t1: t + dur, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: yawIda }); t += dur; }
            const T = cam.D / this.velAndar + 0.4; const n = Math.max(2, Math.ceil(cam.D / this.passo));
            mov.push({ tipo: 'andar', t0: t, t1: t + T, cam, n, S: cam.D / n, yaw0: yawIda }); t += T;
            cur = { x: ax, z: az, yaw: cam.yaw(cam.D) }; tAtual = t;
          }
          if (Math.abs(angDif(cur.yaw, assento.yaw)) > 0.05) {
            const t0 = Math.max(T0, tAtual); const dur = 0.45;
            mov.push({ tipo: 'girar', t0, t1: t0 + dur, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: assento.yaw }); cur.yaw = assento.yaw; tAtual = t0 + dur;
          }
        }
        const ts = Math.max(T0, tAtual);
        this.posturas.push({ tipo: a.tipo === 'deitar' ? 'deitado' : a.tipo === 'cair_sentado' ? 'chao' : 'sentado', t0: ts, t1: a.t1 || 1e9, assento, deitar, dur: a.tipo === 'cair_sentado' ? 0.28 : a.tipo === 'deitar' ? 0.8 : 0.55 });
        if (T0 > tAtual) parado(tAtual, T0, cur);
        tAtual = Math.max(tAtual, a.t1 || 1e9);
        if (a.t1) { parado(ts, a.t1 + 0.6, cur); tAtual = a.t1 + 0.6; }
        else parado(ts, 1e9, cur);
      } else if (a.tipo === 'levantar') {
        const ult = this.posturas[this.posturas.length - 1]; if (ult && ult.t1 > a.t0) ult.t1 = a.t0;
        if (ult === this.posturas[0] && this.inicioPostura && !mov.length) { parado(-1e9, a.t0 + 0.6, cur); }
        // trecho "parado" aberto termina aqui
        const pm = mov[mov.length - 1]; if (pm && pm.tipo === 'parado' && pm.t1 > a.t0 + 0.6) pm.t1 = a.t0 + 0.6;
        tAtual = a.t0 + 0.6;
      } else if (a.tipo === 'olhar') {
        this.olhares.push(a);
        // alvo muito de lado/atrás: o corpo acompanha (a cabeça faz o resto), se estiver em pé
        const sentado = this.posturas.some((p) => a.t0 >= p.t0 && a.t0 < p.t1);
        if (a.corpo !== false && !sentado && a.alvo !== 'camera') {
          let alvoYaw = null; try { alvoYaw = this.mundo.resolverYaw(a.alvo, cur, a.t0); } catch (e) { alvoYaw = null; }
          const dif = alvoYaw === null ? 0 : angDif(cur.yaw, alvoYaw);
          if (Math.abs(dif) > 1.15) {
            const novo = alvoYaw - Math.sign(dif) * 0.3; const t0 = Math.max(a.t0, tAtual); const dur = 0.3 + Math.abs(dif) * 0.12;
            if (t0 > tAtual) parado(tAtual, t0, cur);
            mov.push({ tipo: 'girar', t0, t1: t0 + dur, x: cur.x, z: cur.z, yaw0: cur.yaw, yaw1: novo }); cur.yaw = novo; tAtual = t0 + dur;
          }
        }
      }
      else if (a.tipo === 'expressao') this.expressoes.push(a);
      else if (a.tipo === 'falar') this.falas.push(a);
      else if (a.tipo === 'segurar' || a.tipo === 'pegar') this.seguras.push(a);
      else if (a.tipo === 'transformar') this.trocas.push(a);
      else if (a.tipo === 'pular') this.pulos.push(a);
      else this.gestos.push(a);
    }
    if (tAtual < 1e8) parado(tAtual, 1e9, cur);
    this.mov = mov.filter((m) => m.t1 > m.t0);
    this.trocas.sort((a, b) => a.t0 - b.t0);
  }

  varianteEm(t) {
    let v = this.base.variante || Object.keys(this.variantes)[0];
    for (const tr of this.trocas) if (t >= tr.t0) v = tr.para;
    return v;
  }

  // ---------------------------------------------------------------- locomoção
  _pesEm(t) {
    const hp = this.d.lw / 2;
    let m = this.mov[0];
    for (const x of this.mov) { if (t >= x.t0) m = x; else break; }
    const pe = (p, yaw, L) => { const l = lado(yaw), k = L === 'E' ? 1 : -1; return { x: p.x + l.x * hp * k, z: p.z + l.z * hp * k }; };
    if (!m || m.tipo === 'parado') {
      const p = m || { ...this.pos0 };
      return { x: p.x, z: p.z, yaw: p.yaw, pes: { E: { ...pe(p, p.yaw, 'E'), y: 0 }, D: { ...pe(p, p.yaw, 'D'), y: 0 } }, vel: 0, fase: 0, estado: 'parado' };
    }
    if (m.tipo === 'girar') {
      const u = fase(t, m.t0, m.t1); const yaw = m.yaw0 + angDif(m.yaw0, m.yaw1) * smoother(u);
      const p = { x: m.x, z: m.z }; const res = { x: m.x, z: m.z, yaw, pes: {}, vel: 0, fase: 0, estado: 'girar' };
      for (const [L, a0, a1] of [['E', 0, 0.5], ['D', 0.5, 1]]) {
        const uu = smooth((u - a0) / (a1 - a0));
        const de = pe(p, m.yaw0, L), para = pe(p, m.yaw1, L);
        res.pes[L] = { x: lerp(de.x, para.x, uu), z: lerp(de.z, para.z, uu), y: Math.sin(Math.PI * uu) * 0.06 };
      }
      return res;
    }
    // andar/correr
    const T = m.t1 - m.t0; const s = distancia(m.cam.D, T, t - m.t0);
    const { n, S, cam } = m;
    const h = (k) => (k <= 0 ? 0 : k <= n ? (k - 0.5) * S : cam.D);
    const pl = (k) => (k <= 0 ? 0 : Math.min(cam.D, k * S));
    const peDo = (k) => (k % 2 === 1 || k === -1 ? 'D' : 'E');
    const plantado = (k) => { const L = peDo(k); const ss = pl(k); const yaw = k <= 0 ? m.yaw0 : cam.yaw(ss); const p = cam.em(ss); return { ...pe(p, yaw, L), y: 0 }; };
    let k = 1; while (k < n + 1 && s >= h(k)) k++;
    const u = clamp((s - h(k - 1)) / Math.max(1e-6, h(k) - h(k - 1)));
    const balanco = peDo(k), apoio = balanco === 'E' ? 'D' : 'E';
    const de = plantado(k - 2), para = plantado(k), fixo = plantado(k - 1);
    const correr = m.tipo === 'correr';
    const uu = smoother(u);
    const alt = (correr ? 0.2 : 0.09) * this.d.perna * Math.sin(Math.PI * u) * (k === n + 1 ? 0.6 : 1);
    const pos = cam.em(s);
    const pes = {}; pes[balanco] = { x: lerp(de.x, para.x, uu), z: lerp(de.z, para.z, uu), y: alt }; pes[apoio] = fixo;
    const vel = s >= cam.D - 1e-4 ? 0 : (distancia(cam.D, T, t - m.t0 + 0.02) - distancia(cam.D, T, t - m.t0 - 0.02)) / 0.04;
    return { x: pos.x, z: pos.z, yaw: cam.yaw(s), pes, vel, fase: (k - 1 + u) * Math.PI, estado: correr ? 'correr' : 'andar', balanco, uPasso: u };
  }

  posicaoEm(t) { const l = this._pesEm(t); return { x: l.x, z: l.z, yaw: l.yaw }; }
  visivelEm(t) { const v = this.base.visivel; return !v || v.some(([a, b]) => t >= a && t < b); }
  // centro do rosto aproximado (sem gestos): usado pela câmera, indicadores e legendas em qualquer instante
  pontoRosto(t) {
    const d = this.variantes[this.varianteEm(t)].dim; const loc = this._pesEm(t); const pst = this._postura(t);
    let x = loc.x, z = loc.z, yaw = loc.yaw; let y = d.perna + d.th + d.s * 0.5 + (this.idoso ? -0.08 : 0);
    if (pst && pst.w > 0) {
      const w = pst.w; const fr = frente(yaw);
      if (pst.tipo === 'sentado') { const hA = pst.assento ? pst.assento.y : 0.45; x -= fr.x * d.coxa * 0.95 * w; z -= fr.z * d.coxa * 0.95 * w; y = lerp(y, hA + d.ld * 0.5 + d.th + d.s * 0.5, w); }
      else if (pst.tipo === 'chao') { y = lerp(y, d.ld * 0.5 + d.th * 0.95 + d.s * 0.5, w); }
      else if (pst.tipo === 'deitado') {
        const de = pst.deitar?.de || { x, z, yaw }, para = pst.deitar?.para || { x, z, yaw }; const u = smoother(w);
        const px = lerp(de.x, para.x, u), pz = lerp(de.z, para.z, u), py = lerp(de.yaw, de.yaw + angDif(de.yaw, para.yaw), u); const f2 = frente(py);
        const hA = pst.assento ? pst.assento.y : 0.5; const hx = px - f2.x * d.coxa * w, hz = pz - f2.z * d.coxa * w;
        x = hx - f2.x * (d.th + d.s * 0.5) * w; z = hz - f2.z * (d.th + d.s * 0.5) * w; y = lerp(y, hA + d.td + 0.02, w); yaw = py;
      }
    }
    for (const pu of this.pulos) { const dur = pu.t1 ? pu.t1 - pu.t0 : 0.6; if (t >= pu.t0 && t <= pu.t0 + dur) { const n = Math.max(1, Math.round(dur / 0.55)); const u = ((t - pu.t0) / dur * n) % 1; y += Math.sin(Math.PI * u) * (pu.altura || 0.32); } }
    // para onde o rosto aponta: corpo + giro de cabeça/tronco do olhar ativo
    let yawRosto = yaw;
    let ol = null; for (const o of this.olhares) if (t >= o.t0 && t <= (o.t1 ?? 1e9)) ol = o;
    if (ol && ol.alvo !== 'camera') { try { const q = this.mundo._alvoXZ(ol.alvo, t); if (q.ator !== this) yawRosto = yaw + clamp(angDif(yaw, Math.atan2(q.x - x, q.z - z)), -1.5, 1.5); } catch (e) { /* alvo sem posição */ } }
    for (const g of this.gestos) {
      if (g.tipo !== 'abracar') continue; const t1 = g.t1 ?? g.t0 + 1.5; const w = janela(t, g.t0, t1, Math.min(0.25, (t1 - g.t0) / 3)); if (w <= 0) continue;
      try { const q = this.mundo._alvoXZ(g.com, t); if (q.ator && q.ator !== this) { yawRosto += this._giroAbraco(g.com) * w; y -= this._agachaAbraco(q.ator.d) * w * 0.92; } } catch (e) { /* sem par */ }
    }
    return { p: new THREE.Vector3(x, y, z), yaw: yawRosto, yawCorpo: yaw };
  }

  _postura(t) {
    let p = null;
    for (const x of this.posturas) if (t >= x.t0 && t < x.t1 + x.dur + 0.05) p = x;
    if (!p) return null;
    const entra = smoother(fase(t, p.t0, p.t0 + p.dur)), sai = p.t1 < 1e8 ? smoother(fase(t, p.t1, p.t1 + p.dur)) : 0;
    return { ...p, w: entra * (1 - sai), tl: t - p.t0 };
  }

  // ---------------------------------------------------------------- pose completa
  avaliar(t, ctx) {
    const nomeVar = this.varianteEm(t);
    if (nomeVar !== this.nomeVar) { this.nomeVar = nomeVar; this.p = this.variantes[nomeVar]; this.d = this.p.dim; }
    for (const [n, v] of Object.entries(this.variantes)) v.raiz.visible = n === nomeVar && !ctx.oculto?.(this.id, t);
    const d = this.d, P = this.p, sem = this.semente;
    const loc = this._pesEm(t);
    const pose = { pos: V(loc.x, 0, loc.z), yaw: loc.yaw, pelve: { x: 0, y: 0, z: 0 }, tronco: { x: 0, y: 0, z: 0 }, cabeca: { x: 0, y: 0, z: 0 },
      bracoE: { x: 0.04, y: 0, z: 0.07 }, bracoD: { x: 0.04, y: 0, z: 0.07 }, cotoveloE: 0.12, cotoveloD: 0.12, ikPe: {}, ikMao: {}, pelveZ: 0 };
    let pelveY = d.quadril;
    // respiração e peso (parado), curvatura de idoso
    const resp = Math.sin(t * 1.7 + sem) * 0.5 + 0.5;
    pose.tronco.x += 0.015 * resp + (this.idoso ? 0.2 : 0); pose.cabeca.x += this.idoso ? -0.12 : 0;
    pose.tronco.z += ruido(t * 0.35, sem) * 0.025; pose.cabeca.y += ruido(t * 0.4, sem + 3) * 0.08; pose.cabeca.x += ruido(t * 0.5, sem + 5) * 0.04;
    pose.bracoE.z += 0.03 * resp; pose.bracoD.z += 0.03 * resp;
    // locomoção: braços balançam opostos às pernas, tronco inclina na corrida
    if (loc.estado === 'andar' || loc.estado === 'correr') {
      const corr = loc.estado === 'correr'; const k = clamp(loc.vel / (corr ? 2.5 : 1.1), 0, 1.2);
      const sw = Math.sin(loc.fase) * (corr ? 0.95 : 0.5) * k;
      pose.bracoE.x += sw; pose.bracoD.x -= sw;
      if (corr) { pose.cotoveloE = 1.5; pose.cotoveloD = 1.5; pose.tronco.x += 0.22 * k; pose.bracoE.z += 0.1; pose.bracoD.z += 0.1; }
      pose.tronco.y += Math.sin(loc.fase) * 0.06 * k; pose.pelve.y -= Math.sin(loc.fase) * 0.08 * k;
      pelveY -= Math.abs(Math.cos(loc.fase)) * (corr ? 0.04 : 0.02);
    }
    // pés no chão (IK)
    const tornozelo = (pp) => V(pp.x, (pp.y || 0) + d.pe, pp.z);
    pose.ikPe.E = tornozelo(loc.pes.E); pose.ikPe.D = tornozelo(loc.pes.D);
    // pulos (pés saem do chão juntos)
    for (const pu of this.pulos) {
      const dur = pu.t1 ? pu.t1 - pu.t0 : 0.6; const n = Math.max(1, Math.round(dur / 0.55));
      if (t >= pu.t0 && t <= pu.t0 + dur) {
        const u = ((t - pu.t0) / dur * n) % 1; const hgt = Math.sin(Math.PI * u) * (pu.altura || 0.32);
        pose.pos.y += hgt; pose.ikPe.E.y += hgt; pose.ikPe.D.y += hgt;
        pelveY -= Math.max(0, 0.08 - hgt) * 0.6; pose.bracoE.z += 1.2 * Math.sin(Math.PI * u); pose.bracoD.z += 1.2 * Math.sin(Math.PI * u);
      }
    }
    // postura (sentado / deitado / caído)
    const pst = this._postura(t);
    if (pst && pst.w > 0) {
      const w = pst.w;
      if (pst.tipo === 'sentado') {
        const as = pst.assento; const hAss = as ? as.y : 0.45;
        const yS = hAss + d.ld * 0.5 + 0.01;
        pelveY = lerp(pelveY, yS, w); pose.pelveZ = lerp(0, -d.coxa * 0.95, w);
        pose.tronco.x = lerp(pose.tronco.x, -0.04 + (this.idoso ? 0.15 : 0), w);
        pose.bracoE.x += 0.35 * w; pose.bracoD.x += 0.35 * w; pose.cotoveloE += 0.5 * w; pose.cotoveloD += 0.5 * w;
        if (w > 0.2 && w < 0.95) pose.tronco.x += Math.sin(Math.PI * w) * 0.35;      // inclina para sentar
        // pés que não alcançam o chão (criança em assento alto) ficam pendurados, sem esticar a perna
        const l = lado(loc.yaw), fr = frente(loc.yaw);
        for (const L of ['E', 'D']) {
          const k = L === 'E' ? 1 : -1; const hip = V(loc.x + l.x * d.lw / 2 * k + fr.x * pose.pelveZ, pelveY, loc.z + l.z * d.lw / 2 * k + fr.z * pose.pelveZ);
          const pp = pose.ikPe[L]; const v = pp.clone().sub(hip); const Lmax = (d.coxa + d.canela) * 0.97;
          if (v.length() > Lmax) { v.setLength(Lmax); pose.ikPe[L] = hip.clone().add(v); pose.liberaPes = true; }
        }
      } else if (pst.tipo === 'chao') {
        const yS = d.ld * 0.5 + 0.005;
        pelveY = lerp(pelveY, yS, easeOut(w)); pose.pelveZ = lerp(0, -d.coxa * 0.4, w);
        pose.tronco.x += -0.2 * w; pose.bracoE.z += 0.5 * w; pose.bracoD.z += 0.5 * w; pose.bracoE.x -= 0.4 * w; pose.bracoD.x -= 0.4 * w;
        // pernas escorregam para a frente (permitido: é uma queda)
        const fr = frente(loc.yaw); const ex = d.coxa + d.canela * 0.8;
        for (const L of ['E', 'D']) { pose.ikPe[L].x += fr.x * ex * w; pose.ikPe[L].z += fr.z * ex * w; pose.ikPe[L].y = lerp(pose.ikPe[L].y, d.ld * 0.45, w); }
        pose.liberaPes = true;
      } else if (pst.tipo === 'deitado') {
        const as = pst.assento; const hAss = as ? as.y : 0.5;
        if (pst.deitar) {     // do lado da cama para a posição deitada
          const { de, para } = pst.deitar; const u = smoother(w);
          pose.pos.x = lerp(de.x, para.x, u); pose.pos.z = lerp(de.z, para.z, u); pose.yaw = de.yaw + angDif(de.yaw, para.yaw) * u;
        }
        pelveY = lerp(pelveY, hAss + d.td / 2 + 0.01, w); pose.pelve.x = lerp(0, -Math.PI / 2, w); pose.pelveZ = lerp(0, -d.coxa, w);
        pose.ikPe = {}; pose.pernaE = { x: 0, z: 0.03 }; pose.pernaD = { x: 0, z: 0.03 }; pose.joelhoE = 0.05; pose.joelhoD = 0.05;
        pose.cabeca.x -= 0.3 * w; pose.liberaPes = true;
      }
    }
    pose.pelveY = pelveY;
    // alcance das pernas: abaixa o quadril se os pés estiverem longe (sem perna esticada demais)
    if (!pst || pst.tipo === 'sentado' && pst.w < 0.01) {
      const hpw = d.lw / 2; let maxY = pelveY;
      for (const L of ['E', 'D']) {
        const k = L === 'E' ? 1 : -1; const l = lado(loc.yaw);
        const hx = loc.x + l.x * hpw * k, hz = loc.z + l.z * hpw * k; const pp = pose.ikPe[L];
        const dh = Math.hypot(pp.x - hx, pp.z - hz); const L2 = (d.coxa + d.canela) * 0.985;
        if (dh < L2) maxY = Math.min(maxY, Math.sqrt(L2 * L2 - dh * dh) + pp.y - pose.pos.y);
      }
      pose.pelveY = Math.min(pelveY, maxY);
    }
    this._gestos(t, pose, loc, ctx);
    this._falaCorpo(t, pose);
    this._olhar(t, pose, ctx);
    return pose;
  }

  _gestos(t, pose, loc, ctx) {
    const d = this.d;
    for (const g of this.gestos) {
      const t1 = g.t1 ?? g.t0 + 1.5; const w = janela(t, g.t0, t1, Math.min(0.25, (t1 - g.t0) / 3)); if (w <= 0) continue;
      const tau = t - g.t0; const L = (x, v) => x + (v - x) * w;
      const B = (lad, x, z, cot, y = 0) => { const b = pose['braco' + lad]; b.x = L(b.x, x); b.z = L(b.z, z); b.y = L(b.y, y); pose['cotovelo' + lad] = L(pose['cotovelo' + lad], cot); };
      switch (g.tipo) {
        case 'acenar': B('D', 0.2, 2.7, 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(tau * 11)), 0); pose.cabeca.z += 0.08 * w; break;
        case 'apontar': { const dir = this._direcaoPara(g.alvo, t, ctx); B('D', 1.45 + (dir?.pitch || 0), 0.05 + (dir?.yawRel || 0) * -0.8, 0.05); pose.tronco.y += (dir?.yawRel || 0) * 0.3 * w; break; }
        case 'comemorar': { B('E', 0.25, 2.75 + 0.2 * Math.sin(tau * 9), 0.3); B('D', 0.25, 2.75 + 0.2 * Math.sin(tau * 9 + 1), 0.3);
          const u = (tau * 1.9) % 1; const hgt = Math.sin(Math.PI * u) * 0.22 * w; pose.pos.y += hgt; if (pose.ikPe.E) { pose.ikPe.E.y += hgt; pose.ikPe.D.y += hgt; } break; }
        case 'rir': { const s = Math.sin(tau * 22) * 0.05; pose.tronco.x = L(pose.tronco.x, -0.18 + s); pose.cabeca.x = L(pose.cabeca.x, -0.25); B('E', 0.55, 0.25, 1.5); B('D', 0.55, 0.25, 1.5); pose.pelveY -= 0.015 * w * Math.abs(Math.sin(tau * 11)); break; }
        case 'chorar': { const s = Math.sin(tau * 16) * 0.03; B('E', 1.25, 0.28, 2.35); B('D', 1.25, 0.28, 2.35); pose.cabeca.x = L(pose.cabeca.x, 0.32 + s); pose.tronco.x = L(pose.tronco.x, 0.18); break; }
        case 'triste': pose.cabeca.x = L(pose.cabeca.x, 0.38); pose.tronco.x = L(pose.tronco.x, 0.2); B('E', 0.12, 0.02, 0.1); B('D', 0.12, 0.02, 0.1); break;
        case 'surpreso': { const k = backOut(fase(tau, 0, 0.35)); pose.tronco.x = L(pose.tronco.x, -0.16 * k); B('E', 0.5 * k, 1.2 * k, 0.9); B('D', 0.5 * k, 1.2 * k, 0.9); pose.cabeca.x = L(pose.cabeca.x, -0.12 * k);
          const pj = Math.sin(Math.PI * fase(tau, 0, 0.3)) * 0.1 * w; pose.pos.y += pj; if (pose.ikPe.E) { pose.ikPe.E.y += pj; pose.ikPe.D.y += pj; } break; }
        case 'assustado': { const s = Math.sin(tau * 30) * 0.03; B('E', 1.1, 0.5 + s, 2.0); B('D', 1.1, 0.5 - s, 2.0); pose.tronco.x = L(pose.tronco.x, -0.1); pose.pelveY -= 0.05 * w; break; }
        case 'pensar': B('D', 1.3, 0.12, 2.45, -0.3); B('E', 0.6, -0.1, 1.6, 0.4); pose.cabeca.z += 0.12 * w; pose.cabeca.x -= 0.1 * w; break;
        case 'conversar': case 'falar_gestos': { const a = Math.sin(tau * 3.1 + 1), b = Math.sin(tau * 2.3); B('D', 0.55 + 0.25 * a, 0.18, 1.0 + 0.25 * b); B('E', 0.3 + 0.2 * b, 0.12, 0.7 + 0.2 * a); pose.cabeca.x += 0.05 * Math.sin(tau * 5) * w; break; }
        case 'digitar': { const s = Math.sin(tau * 25) * 0.04; B('E', 1.15 + s, 0.15, 0.95); B('D', 1.15 - s, 0.15, 0.95); pose.cabeca.x = L(pose.cabeca.x, 0.22); break; }
        case 'ler': B('E', 1.2, 0.0, 1.35, 0.25); B('D', 1.2, 0.0, 1.35, 0.25); pose.cabeca.x = L(pose.cabeca.x, 0.18); break;
        case 'segurar_frente': B('D', 0.9, 0.1, 1.1); break;
        case 'mostrar': {   // mão (com o objeto) ao lado do rosto, virada para quem olha
          B('D', 1.65, 0.15, 0.35); pose.cabeca.x -= 0.06 * w;
          const r = this.pontoRosto(t); const yy = r.yawCorpo ?? r.yaw; const fr = frente(yy), la = lado(yy); const sd = this.d.s;
          pose.ikMao.D = V(r.p.x + fr.x * sd * 0.95 - la.x * sd * 0.55, r.p.y - sd * 0.3, r.p.z + fr.z * sd * 0.95 - la.z * sd * 0.55); pose.pesoIK = w; break;
        }
        case 'bracos_cruzados': B('E', 0.85, -0.35, 2.1, 0.5); B('D', 0.9, -0.3, 2.0, 0.5); break;
        case 'maos_cintura': B('E', -0.1, 0.55, 1.6, -0.6); B('D', -0.1, 0.55, 1.6, -0.6); break;
        case 'cocar_cabeca': B('D', 1.0, 1.5, 2.2 + 0.2 * Math.sin(tau * 14)); pose.cabeca.z -= 0.1 * w; break;
        case 'facepalm': B('D', 1.55, 0.05, 2.4); pose.cabeca.x = L(pose.cabeca.x, 0.25); break;
        case 'encolher': B('E', 0.25, 0.25, 1.5, -0.9); B('D', 0.25, 0.25, 1.5, -0.9); pose.cabeca.z += 0.15 * w; break;
        case 'bocejar': B('E', 0.3, 2.9, 0.3); B('D', 0.3, 2.9, 0.3); pose.tronco.x = L(pose.tronco.x, -0.1); break;
        case 'dancar': { const a = Math.sin(tau * 7); pose.pelve.z += 0.1 * a * w; pose.tronco.z -= 0.14 * a * w; B('E', 0.6 + 0.6 * a, 1.0, 1.2); B('D', 0.6 - 0.6 * a, 1.0, 1.2); pose.pelveY -= 0.03 * Math.abs(a) * w; break; }
        case 'bater_palmas': { const a = 0.5 + 0.5 * Math.sin(tau * 18); B('E', 1.2, 0.25 * a - 0.12, 1.0); B('D', 1.2, 0.25 * a - 0.12, 1.0); break; }
        case 'acenar_sim': pose.cabeca.x += 0.18 * Math.sin(tau * 9) * w; break;
        case 'negar': pose.cabeca.y += 0.3 * Math.sin(tau * 10) * w; break;
        case 'olhar_cima': pose.cabeca.x = L(pose.cabeca.x, -0.55); pose.tronco.x = L(pose.tronco.x, -0.06); this._olharCima = w; break;
        case 'careta': B('E', 0.3, 1.9, 2.5); B('D', 0.3, 1.9, 2.5); pose.cabeca.z += 0.2 * Math.sin(tau * 6) * w; break;
        case 'cansado': pose.tronco.x = L(pose.tronco.x, 0.22); pose.cabeca.x = L(pose.cabeca.x, 0.2); B('E', 0.05, 0.02, 0.05); B('D', 0.05, 0.02, 0.05); break;
        case 'bravo': B('E', -0.1, 0.55, 1.6, -0.6); B('D', -0.1, 0.55, 1.6, -0.6); pose.tronco.x = L(pose.tronco.x, 0.1); break;
        case 'comer': { const a = 0.5 + 0.5 * Math.sin(tau * 4); B('D', 0.9 + 0.5 * a, 0.12, 1.4 + 0.9 * a); break; }
        case 'entregar': B('D', 1.3, 0.05, 0.25); B('E', 1.2, -0.05, 0.3); break;
        case 'abracar': this._abraco(t, g, pose, w, ctx); break;
        case 'tocar': case 'alcancar': { const alvo = ctx.posicaoAlvo(g.alvo || g.objeto, t); if (alvo) { pose.ikMao[g.mao || 'D'] = alvo; pose.pesoIK = w; } break; }
        default: break;
      }
    }
    // objetos nas mãos
    for (const s of this.seguras) {
      const t1 = s.t1 ?? 1e9; if (t < s.t0 || t > t1) continue;
      const lad = s.mao || 'D';
      if (s.tipo === 'pegar') {
        const u = fase(t, s.t0, s.t0 + 0.45); const alvo = ctx.posicaoObjetoOriginal(s.objeto);
        if (u < 1 && alvo) { pose.ikMao[lad] = alvo; pose.pesoIK = Math.sin(Math.PI * u); }
      }
      if (!this.gestos.some((g) => t >= g.t0 && t <= (g.t1 ?? g.t0 + 1.5) && ['ler', 'mostrar', 'entregar', 'comer', 'digitar', 'acenar'].includes(g.tipo))) {
        const b = pose['braco' + lad]; b.x = Math.max(b.x, 0.75); pose['cotovelo' + lad] = Math.max(pose['cotovelo' + lad], 1.05);
      }
    }
  }

  // corpo acompanha a voz: a cabeça marca as sílabas fortes (sobe um pouco no pico de energia) e o tronco
  // respira com a frase; gritos jogam a cabeça para trás
  _falaCorpo(t, pose) {
    for (const f of this.falas) {
      if (!f.env || t < f.t0 - 0.05 || t > f.t1 + 0.1) continue;
      const o = aberturaEm(f.env, t), o2 = aberturaEm(f.env, t - 0.12);
      const pico = Math.max(0, o - o2);
      const w = janela(t, f.t0, f.t1, 0.2);
      pose.cabeca.x += (-0.05 * o - 0.12 * pico) * w;
      pose.cabeca.z += 0.035 * Math.sin((t - f.t0) * 3.3 + this.semente) * w;
      pose.tronco.x += -0.025 * o * w;
    }
  }

  _abraco(t, g, pose, w, ctx) {
    const outro = ctx.ator(g.com); if (!outro) return;
    const po = outro.posicaoEm(t); const eu = this.posicaoEm(t); const od = outro.d;
    const dx = po.x - eu.x, dz = po.z - eu.z, dist = Math.hypot(dx, dz);
    const dir = { x: dx / Math.max(dist, 1e-4), z: dz / Math.max(dist, 1e-4) };
    const lateral = { x: dir.z, z: -dir.x };          // minha esquerda
    // quem é mais alto agacha (quadril desce e vai para trás, pés plantados): as cabeças ficam na mesma
    // altura, cada uma sobre o ombro do outro, e os dois rostos aparecem (um de cada lado do abraço)
    const c = this._agachaAbraco(od);
    pose.pelveY -= c * w; pose.pelveZ = (pose.pelveZ || 0) - c * 0.55 * w;
    pose.tronco.x += (0.06 + c * 0.6) * w;
    // braços pelas costas do outro, na altura dos ombros de quem fica mais baixo (já agachado)
    const ombroOutro = od.perna + od.th * 0.72 - outro._agachaAbraco(this.d), meu = this.d.perna + this.d.th * 0.72 - c;
    const yAlvo = Math.min(ombroOutro, meu) - 0.04;
    const atras = od.td / 2 + 0.05;
    for (const [L, k] of [['E', 1], ['D', -1]]) {
      const lat = (od.tw / 2 - 0.02) * k * 0.9;
      // cada mão do seu lado (E = minha esquerda = +lateral), sem cruzar os braços
      pose.ikMao[L] = V(po.x + dir.x * atras + lateral.x * lat, yAlvo, po.z + dir.z * atras + lateral.z * lat);
      pose.poloMao = pose.poloMao || {};      // cotovelo por fora do corpo do outro
      pose.poloMao[L] = V(eu.x + lateral.x * k * 1.5 + dir.x * 0.3, yAlvo - 0.2, eu.z + lateral.z * k * 1.5 + dir.z * 0.3);
    }
    pose.pesoIK = w;
    pose.cabeca.y += this._giroAbraco(g.com) * w; pose.cabeca.x += 0.06 * w;
  }

  // rosto colado no do outro, os dois virados para o mesmo lado do abraço (um gira para a esquerda,
  // o outro para a direita): de lado, a câmera vê os dois rostos ao mesmo tempo
  _giroAbraco(com) { return String(this.id) < String(com) ? 0.85 : -0.85; }

  // quanto o mais alto agacha para abraçar (0 para quem é mais baixo ou da mesma altura)
  _agachaAbraco(od) {
    const minha = this.d.perna + this.d.th * 0.72, dele = od.perna + od.th * 0.72;
    return clamp(minha - dele - 0.06, 0, Math.min(0.5, (this.d.coxa + this.d.canela) * 0.55));
  }

  _direcaoPara(alvo, t, ctx) {
    const p = ctx.posicaoAlvo(alvo, t); if (!p) return null;
    const eu = this.posicaoEm(t);
    const yaw = yawDe(p.x - eu.x, p.z - eu.z); const yawRel = angDif(eu.yaw, yaw);
    const dist = Math.hypot(p.x - eu.x, p.z - eu.z); const pitch = Math.atan2(p.y - (this.d.perna + this.d.th), Math.max(0.3, dist));
    return { yawRel, pitch };
  }

  _olhar(t, pose, ctx) {
    // alvo do olhar: último 'olhar' ativo (com transição suave), senão para frente
    let atual = null, anterior = null;
    for (const o of this.olhares) { if (t >= o.t0 && t <= (o.t1 ?? 1e9)) { anterior = atual; atual = o; } }
    const dirDe = (o) => (o ? this._direcaoPara(o.alvo, t, ctx) : null);
    const da = dirDe(atual), db = dirDe(anterior);
    const u = atual ? smooth(fase(t, atual.t0, atual.t0 + 0.35)) : 0;
    const yawRel = lerp(db?.yawRel || 0, da?.yawRel || 0, u), pitch = lerp(db?.pitch || 0, da?.pitch || 0, u);
    const cab = clamp(yawRel, -1.05, 1.05); const tor = clamp(yawRel - cab, -0.45, 0.45);
    pose.cabeca.y += cab * (atual ? 1 : 0); pose.tronco.y += tor;
    pose.cabeca.x += -clamp(pitch, -0.6, 0.5) * 0.8;
    this._gaze = { gx: clamp((yawRel - cab) * 1.5, -1, 1), gy: clamp(pitch * 0.8 + (this._olharCima || 0) * 0.9, -1, 1) };
    this._olharCima = 0;
  }

  // ---------------------------------------------------------------- rosto (expressão, olhar, piscada, fala)
  rostoEm(t, emocaoSeq) {
    let expr = this.base.expressao || EMOCAO_PARA_EXPRESSAO[emocaoSeq] || 'neutro';
    let explicita = null;
    for (const e of this.expressoes) if (t >= e.t0 && t <= (e.t1 ?? 1e9)) explicita = e;
    if (explicita) expr = explicita.valor;
    for (const g of this.gestos) {
      const t1 = g.t1 ?? g.t0 + 1.5;
      if (t >= g.t0 && t <= t1 && EXPR_GESTO[g.tipo] && (!explicita || explicita.t0 < g.t0)) expr = EXPR_GESTO[g.tipo];
    }
    for (const p of this.posturas) if (p.tipo === 'chao' && t >= p.t0 && t < p.t0 + 0.9) expr = 'surpreso';
    // piscada determinística a cada 2,5–5 s
    let piscar = 0; const sem = this.semente;
    for (let k = Math.floor(t / 2.5) - 1; k <= Math.floor(t / 2.5) + 1; k++) {
      const tb = k * 2.5 + hash(k + sem) * 2.2; if (t >= tb && t <= tb + 0.13) piscar = 1;
    }
    let visema = null;
    for (const f of this.falas) if (t >= f.t0 - 0.05 && t <= f.t1 + 0.05) visema = f.env ? visemaEnergia(t, f.env, f.palavras) : visemaFala(t, f.palavras || [{ t0: f.t0, t1: f.t1, texto: 'aaaa' }]);
    const g = this._gaze || { gx: 0, gy: 0 };
    return { expressao: expr, gx: g.gx, gy: g.gy, piscar, visema };
  }
}
