// Efeitos 3D (função do tempo): PUF de fumaça nas transformações, confete, dinheiro voando, lágrimas.
// Cada efeito é criado uma vez e só reposicionado por quadro (determinístico por semente).
import * as THREE from 'three';
import { clamp, lerp, easeOut, fase, rng, smooth } from './nucleo.js';

const geoEsf = new THREE.SphereGeometry(1, 14, 10);
const geoPapel = new THREE.BoxGeometry(1, 1, 1);

class Puf {
  constructor(ef, sem) {
    this.ef = ef; this.dur = ef.dur ?? 0.75; this.g = new THREE.Group(); const R = rng(sem);
    this.bolas = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.MeshStandardMaterial({ color: i % 3 ? 0xf4f4f4 : 0xdcdcdc, roughness: 1, transparent: true, depthWrite: false, emissive: 0xffffff, emissiveIntensity: 0.25 });
      const b = new THREE.Mesh(geoEsf, m); b.renderOrder = 5;
      const a = R() * Math.PI * 2, e = (R() - 0.3) * 1.2;
      this.bolas.push({ b, dir: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.8 + 0.25, Math.sin(a) * Math.cos(e)), r: 0.16 + R() * 0.15, h: R(), atraso: R() * 0.08, vel: 0.5 + R() * 0.6 });
      this.g.add(b);
    }
  }
  atualizar(t, centro, alt) {
    const tau = t - this.ef.t; const ativo = tau >= 0 && tau <= this.dur + 0.1; this.g.visible = ativo; if (!ativo) return;
    this.g.position.copy(centro);
    for (const x of this.bolas) {
      const u = fase(tau, x.atraso, this.dur); const k = easeOut(u);
      x.b.position.copy(x.dir).multiplyScalar(k * x.vel * (0.6 + alt * 0.4)); x.b.position.y += (x.h - 0.25) * alt * 0.9 + u * 0.2;
      x.b.scale.setScalar(Math.max(0.001, x.r * (0.35 + 0.95 * k) * (alt / 1.8 + 0.4)));
      x.b.material.opacity = clamp(1.15 - Math.pow(u, 1.6)) * clamp(u * 12);
    }
  }
}

class Chuva {   // confete / dinheiro caindo
  constructor(ef, sem) {
    this.ef = ef; this.dur = ef.dur ?? 2.6; const R = rng(sem); const dinheiro = ef.tipo === 'dinheiro';
    const n = ef.quantidade ?? (dinheiro ? 46 : 150);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, map: dinheiro ? notaTex() : null });
    this.m = new THREE.InstancedMesh(geoPapel, mat, n); this.m.frustumCulled = false; this.m.castShadow = false;
    const cores = ['#ff4f8b', '#2f9bff', '#ffd60a', '#21b573', '#ff8a1f', '#a45cff', '#ffffff'];
    this.p = [];
    for (let i = 0; i < n; i++) {
      this.p.push({ x: (R() - 0.5) * (ef.raio ?? 2.6) * 2, z: (R() - 0.5) * (ef.raio ?? 2.6) * 2, y0: 2.4 + R() * 2.2, v: dinheiro ? 0.55 + R() * 0.3 : 0.9 + R() * 0.7,
        w: R() * 6.28, f: 1.5 + R() * 3, ax: R() * 6.28, az: R() * 6.28, atraso: R() * 0.6 });
      this.m.setColorAt(i, new THREE.Color(dinheiro ? '#ffffff' : cores[i % cores.length]));
    }
    this.dinheiro = dinheiro; this.g = this.m;
  }
  atualizar(t, centro) {
    const tau = t - this.ef.t; const ativo = tau >= 0 && tau <= this.dur; this.g.visible = ativo; if (!ativo) return;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = this.dinheiro ? new THREE.Vector3(0.2, 0.003, 0.1) : new THREE.Vector3(0.055, 0.004, 0.035);
    const some = 1 - fase(tau, this.dur - 0.5, this.dur);
    this.p.forEach((p, i) => {
      const tt = Math.max(0, tau - p.atraso);
      const y = Math.max(0.02, p.y0 - p.v * tt); const bal = Math.sin(tt * p.f + p.w) * 0.25;
      e.set(p.ax + tt * p.f, p.w, p.az + tt * p.f * 0.7); q.setFromEuler(e);
      M.compose(new THREE.Vector3(centro.x + p.x + bal, tau < p.atraso ? -10 : y, centro.z + p.z + Math.cos(tt * p.f) * 0.15), q, s.clone().multiplyScalar(some));
      this.m.setMatrixAt(i, M);
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
}
let _nota = null;
function notaTex() {
  if (_nota) return _nota;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#5fbf6a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#2e7d32'; g.lineWidth = 6; g.strokeRect(4, 4, 120, 56);
  g.fillStyle = '#2e7d32'; g.font = '700 40px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 64, 34);
  _nota = new THREE.CanvasTexture(c); _nota.colorSpace = THREE.SRGBColorSpace; return _nota;
}

class Lagrimas {
  constructor(ef, sem) {
    this.ef = ef; this.dur = ef.dur ?? 2.0; this.g = new THREE.Group(); const R = rng(sem);
    const m = new THREE.MeshStandardMaterial({ color: 0x6fd0ff, roughness: 0.1, emissive: 0x2a90d0, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
    this.gotas = [];
    for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(geoEsf, m); b.scale.set(0.022, 0.03, 0.022); this.g.add(b); this.gotas.push({ b, lado: i % 2 ? 1 : -1, fase: (i >> 1) / 8 + R() * 0.05, vx: 0.25 + R() * 0.25 }); }
  }
  atualizar(t, _c, _a, cabeca, s) {
    const tau = t - this.ef.t; const ativo = tau >= 0 && tau <= this.dur && cabeca; this.g.visible = !!ativo; if (!ativo) return;
    for (const x of this.gotas) {
      const u = ((tau * 1.4 + x.fase) % 1); const local = new THREE.Vector3(x.lado * s * (0.22 + u * x.vx), s * (0.55 - u * u * 1.6), s * 0.53 + u * 0.05);
      x.b.position.copy(cabeca.localToWorld(local)); x.b.visible = u < 0.85;
    }
  }
}

export class Efeitos3D {
  constructor(lista, grupo) {
    this.itens = [];
    (lista || []).forEach((ef, i) => {
      let it = null;
      if (ef.tipo === 'puf') it = new Puf(ef, i + 11); else if (ef.tipo === 'confete' || ef.tipo === 'dinheiro') it = new Chuva(ef, i + 23); else if (ef.tipo === 'lagrimas') it = new Lagrimas(ef, i + 31);
      if (it) { grupo.add(it.g); this.itens.push(it); }
    });
  }
  // onde(ef) → { centro: Vector3, altura, cabeca (Object3D), s }
  atualizar(t, onde) { for (const it of this.itens) { const o = onde(it.ef) || {}; it.atualizar(t, o.centro || new THREE.Vector3(), o.altura || 1.6, o.cabeca, o.s || 0.44); } }
  // PUF cobrindo alguém em t (para validar trocas de aparência)
  pufPerto(quem, t) { return this.itens.some((it) => it instanceof Puf && it.ef.quem === quem && t >= it.ef.t - 0.05 && t <= it.ef.t + 0.6); }
}
void lerp; void smooth;
