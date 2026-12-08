// Diretor de câmera virtual: executa os PLANOS do storyboard. Cada plano diz o tipo de enquadramento
// (close, médio, geral, aéreo, sobre o ombro, detalhe...), quem está no quadro, o movimento (push, pull,
// órbita, travelling, seguir, grua, zoom rápido, revelar) e a transição de entrada (corte, chicote, flash, fade).
//
// A posição é escolhida UMA vez por plano (resultado guardado), testando ângulos candidatos:
// a câmera não pode ficar dentro de paredes, móveis ou personagens, nem ter algo entre ela e o rosto
// de quem fala; dentro de salas ela fica nos limites do cômodo (encurta a distância e abre a lente).
import * as THREE from 'three';
import { clamp, lerp, smooth, smoother, easeOut, easeIn, easeInOut, fase, ruidoFractal, angDif } from './nucleo.js';

const RAD = Math.PI / 180;
// H: altura enquadrada (m) p/ adulto; fov vertical; elev: graus; rosto: altura do rosto na tela (0 = topo); dof: abertura
export const TIPOS = {
  close_extremo: { H: 0.8, fov: 26, elev: 2, rosto: 0.42, dof: 0.0075, escala: 'cabeca' },
  close: { H: 1.32, fov: 30, elev: 4, rosto: 0.38, dof: 0.006, escala: 'cabeca' },
  medio: { H: 2.05, fov: 34, elev: 6, rosto: 0.33, dof: 0.0032, escala: 'corpo' },
  corpo: { H: 2.7, fov: 36, elev: 9, rosto: 0.3, dof: 0.0, escala: 'corpo' },
  dois: { H: 2.3, fov: 36, elev: 7, rosto: 0.34, dof: 0.0018, escala: 'corpo' },
  grupo: { H: 3.2, fov: 38, elev: 12, rosto: 0.36, dof: 0, escala: 'corpo' },
  geral: { H: 6.5, fov: 42, elev: 15, rosto: 0.44, dof: 0, escala: 'fixa' },
  aereo: { H: 8.5, fov: 44, elev: 58, rosto: 0.5, dof: 0, escala: 'fixa' },
  contra_plongee: { H: 1.9, fov: 40, elev: -16, rosto: 0.3, dof: 0.002, escala: 'corpo' },
  plongee: { H: 2.2, fov: 34, elev: 36, rosto: 0.4, dof: 0.002, escala: 'corpo' },
  detalhe: { H: 0.5, fov: 30, elev: 32, rosto: 0.45, dof: 0.008, escala: 'fixa' },
  sobre_ombro: { H: 1.45, fov: 34, elev: 4, rosto: 0.36, dof: 0.005, escala: 'cabeca' },
  pov: { H: 1.4, fov: 38, elev: 0, rosto: 0.4, dof: 0.003, escala: 'cabeca' },
};

const segCruzaCaixa = (a, b, c) => {     // segmento 3D x caixa (slab)
  let t0 = 0, t1 = 1; const d = [b.x - a.x, b.y - a.y, b.z - a.z], o = [a.x, a.y, a.z];
  const mn = [c.x0, c.y0, c.z0], mx = [c.x1, c.y1, c.z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < mn[i] || o[i] > mx[i]) return false; continue; }
    let ta = (mn[i] - o[i]) / d[i], tb = (mx[i] - o[i]) / d[i]; if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return false;
  }
  return true;
};
const dentroCaixa = (p, c, m = 0) => p.x > c.x0 - m && p.x < c.x1 + m && p.y > c.y0 - m && p.y < c.y1 + m && p.z > c.z0 - m && p.z < c.z1 + m;

export class Diretor {
  // planos: lista do storyboard; contexto(seqId) → { mundo, atores, objetoPos(id,t) }
  constructor(planos, contexto, aspecto) {
    this.planos = planos; this.ctx = contexto; this.aspecto = aspecto; this.cache = new Map();
  }
  indice(t) { let i = 0; for (let k = 0; k < this.planos.length; k++) if (t >= this.planos[k].t0) i = k; return i; }

  // ponto (rosto) e escala de um sujeito: ator ou objeto
  _sujeito(c, id, t) {
    const a = c.atores[id];
    if (a) { const r = a.pontoRosto(t); return { p: r.p, yaw: r.yaw, cabeca: a.d.s / 0.44, corpo: a.d.altura / 1.9, ator: a }; }
    const o = c.objetoPos(id, t); if (o) return { p: o, yaw: c.objetoYaw?.(id) ?? 0, cabeca: 1, corpo: 1, objeto: true };
    const m = c.mundo.marcas[id]; if (m) return { p: new THREE.Vector3(m.x, 1.0, m.z), yaw: m.yaw, cabeca: 1, corpo: 1 };
    return null;
  }

  // decide ângulo e parâmetros do plano (uma vez)
  _decidir(i) {
    if (this.cache.has(i)) return this.cache.get(i);
    const P = this.planos[i]; const c = this.ctx(P.seq); const T = TIPOS[P.tipo] || TIPOS.medio;
    let ids = (P.sujeitos && P.sujeitos.length ? P.sujeitos : Object.keys(c.atores).slice(0, 1));
    // enquadramentos de UMA pessoa ficam só com o primeiro sujeito (dois sujeitos longe num close = quadro vazio)
    if (!['dois', 'grupo', 'geral', 'aereo', 'sobre_ombro', 'pov'].includes(P.tipo)) ids = ids.slice(0, 1);
    const amostras = [0.05, 0.35, 0.65, 0.95].map((u) => P.t0 + (P.t1 - P.t0) * u);
    const S = amostras.map((t) => ids.map((id) => this._sujeito(c, id, t)).filter(Boolean));
    const s0 = S[1][0] || { p: new THREE.Vector3(c.mundo.B.centro.x, 1, c.mundo.B.centro.z), yaw: 0, cabeca: 1, corpo: 1 };
    // o sujeito anda durante o plano? então a câmera acompanha
    let desloc = 0; for (const id of ids) { const a = this._sujeito(c, id, P.t0), b = this._sujeito(c, id, P.t1 - 0.01); if (a && b) desloc = Math.max(desloc, a.p.distanceTo(b.p)); }
    const segue = P.mov === 'seguir' || P.mov === 'travelling' || desloc > 0.45;
    // azimute base
    const vista = (c.mundo.B.vista ?? 0) * RAD; let base;
    const media = (k) => { const v = new THREE.Vector3(); let n = 0; for (const s of S[k]) { v.add(s.p); n++; } return n ? v.multiplyScalar(1 / n) : s0.p.clone(); };
    if (['geral', 'aereo'].includes(P.tipo)) base = vista;
    else if (ids.length >= 2 && S[1].length >= 2 && P.tipo !== 'sobre_ombro' && P.tipo !== 'pov') {
      const a = S[1][0].p, b = S[1][1].p; const lin = Math.atan2(b.x - a.x, b.z - a.z);
      const op = [lin + Math.PI / 2, lin - Math.PI / 2];
      // lado que mostra melhor os dois rostos; empate → lado "da frente" do cenário
      const nota = (phi) => S[1].reduce((s, x) => s + Math.cos(angDif(x.yaw, phi)), 0) + 0.3 * Math.cos(angDif(vista, phi));
      base = nota(op[0]) >= nota(op[1]) ? op[0] : op[1];
    } else base = s0.yaw;
    const lado = P.lado === 'esq' ? -1 : P.lado === 'dir' ? 1 : (i % 2 ? 1 : -1);
    const desejado = base + (P.angulo !== undefined ? P.angulo * RAD : (['geral', 'aereo'].includes(P.tipo) ? 18 : ids.length >= 2 ? 0 : 24) * lado * RAD);
    // candidatos
    const cand = [0, 15, -15, 30, -30, 50, -50, 75, -75, 110, -110, 180].map((d) => desejado + d * RAD);
    let melhor = null; const notas = [];
    for (const phi of cand) {
      let nota = Math.abs(angDif(desejado, phi)) * 0.8; const det = { phi: +phi.toFixed(2), penal: 0, rosto: 0 };
      for (let k = 0; k < amostras.length; k++) {
        const tk = amostras[k]; const ss = S[k]; if (!ss.length) continue;
        const r = this._montar(P, T, c, ss, media(k), phi, (tk - P.t0) / Math.max(0.01, P.t1 - P.t0), tk, segue, i);
        nota += r.penal; det.penal += r.penal;
        // rostos visíveis (close/médio): quem está no quadro precisa estar de frente para a câmera
        // abraço: o mais alto agacha e os dois viram o rosto para o mesmo lado (animacoes._giroAbraco),
        // então os dois rostos contam como em qualquer plano de dois
        const rostos = ss;
        if (!['geral', 'aereo', 'detalhe'].includes(P.tipo)) for (const s of rostos) if (s.ator) {
          const dirCam = Math.atan2(r.pos.x - s.p.x, r.pos.z - s.p.z); const off = Math.abs(angDif(s.yaw, dirCam));
          if (P.tipo !== 'sobre_ombro' || s !== ss[0]) { const q = off > 80 * RAD ? 3 + off : off * 0.4; nota += q; det.rosto += q; }
        }
      }
      det.nota = +nota.toFixed(2); det.penal = +det.penal.toFixed(2); det.rosto = +det.rosto.toFixed(2); notas.push(det);
      if (!melhor || nota < melhor.nota) melhor = { phi, nota };
    }
    const dec = { phi: melhor.phi, T, ids, segue, notas, mediaFixa: (() => { const v = new THREE.Vector3(); let n = 0; for (const k of [0, 1, 2, 3]) { v.add(media(k)); n++; } return v.multiplyScalar(1 / n); })(), nota: melhor.nota };
    this.cache.set(i, dec);
    return dec;
  }

  // câmera empurrada para perto (parede, móvel): lente que mantém o enquadramento. Plano de uma pessoa:
  // abre só até um limite e daí o quadro fecha (rosto de frente vale mais que o corpo inteiro). Plano de
  // dois ou mais: abre o que precisar (senão alguém sai do quadro), mas lente muito aberta é penalizada.
  _lente(P, T, fov2, d2) {
    if (['dois', 'grupo', 'geral', 'aereo'].includes(P.tipo)) return { fov: Math.min(64, fov2), penal: fov2 > 62 ? 8 : 0 };
    return { fov: Math.min(fov2, Math.max(T.fov * 1.35, 46)), penal: d2 < 0.75 ? 8 : 0 };
  }

  // monta a câmera para um ângulo phi no instante u do plano; devolve posição, alvo, fov e penalidade
  _montar(P, T, c, ss, centro, phi, u, t, segue, i) {
    const mov = P.mov || 'fixo'; const eu = easeInOut(u);
    let esc = 1; const s0 = ss[0];
    if (T.escala === 'cabeca') esc = s0.cabeca; else if (T.escala === 'corpo') esc = Math.max(0.55, s0.corpo);
    let H = T.H * esc * (P.zoom || 1); let fov = T.fov; let elev = (P.elev ?? T.elev) * RAD; let rosto = T.rosto;
    let alvo = centro.clone();
    if (c.mundo.limites && (P.tipo === 'geral' || P.tipo === 'aereo')) H *= 0.62;   // dentro de casa o "geral" é a sala toda
    // quem tem indicador em cima da cabeça desce no quadro (espaço para a placa, como na referência)
    if (ss.some((s) => s.ator && c.temIndicador?.(s.ator.id, t))) { if (T.escala === 'cabeca') { rosto = Math.max(rosto, 0.56); H *= 1.22; } else if (T.escala === 'corpo') rosto = Math.max(rosto, 0.42); }
    if (P.tipo === 'dois' || P.tipo === 'grupo' || P.tipo === 'geral' || P.tipo === 'aereo') {      // cabe todo mundo na largura do quadro vertical
      const dirCam = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi)); const lat = new THREE.Vector3(dirCam.z, 0, -dirCam.x);
      let mn = 1e9, mx = -1e9, ymn = 1e9, ymx = -1e9; for (const s of ss) { const v = s.p.dot(lat); mn = Math.min(mn, v); mx = Math.max(mx, v); ymn = Math.min(ymn, s.p.y); ymx = Math.max(ymx, s.p.y); }
      if (ss.length > 1 || P.tipo === 'dois' || P.tipo === 'grupo') { H = Math.max(H, ((mx - mn) * 1.25 + 0.9) / this.aspecto, (ymx - ymn) * 2.2 + 0.9); alvo.y = lerp(ymn, ymx, 0.6); }
    }
    // movimentos
    let lateral = 0, dyaw = 0, delev = 0;
    if (mov === 'push') H *= lerp(1.12, 0.86, eu); else if (mov === 'pull') H *= lerp(0.86, 1.14, eu);
    else if (mov === 'orbita') dyaw = lerp(-16, 16, eu) * RAD * (i % 2 ? 1 : -1);
    else if (mov === 'travelling') lateral = lerp(-0.6, 0.6, eu) * (i % 2 ? 1 : -1);
    else if (mov === 'grua') delev = lerp(14, -3, eu) * RAD;
    else if (mov === 'zoom_rapido') { const tau = (P.t1 - P.t0) * u; fov *= lerp(1.45, 1.0, easeOut(fase(tau, 0, 0.28))); }
    else if (mov === 'fixo') H *= lerp(1.0, 0.97, eu);         // nunca 100% parado
    const ph = phi + dyaw, el = clamp(elev + delev, -0.5, 1.45);
    let dist = H / (2 * Math.tan(fov * RAD / 2));
    const dir = new THREE.Vector3(Math.sin(ph) * Math.cos(el), Math.sin(el), Math.cos(ph) * Math.cos(el));
    let pos, olhar;
    if (P.tipo === 'sobre_ombro' && ss.length >= 2) {
      const A = ss[0].p, B = ss[1].p; const ab = B.clone().sub(A).setY(0).normalize(); const lat = new THREE.Vector3(ab.z, 0, -ab.x).multiplyScalar(P.lado === 'esq' ? -1 : 1);
      pos = A.clone().addScaledVector(ab, -0.75).addScaledVector(lat, 0.42).add(new THREE.Vector3(0, 0.12, 0));
      olhar = B.clone().addScaledVector(lat, 0.08); dist = pos.distanceTo(B); fov = 2 * Math.atan(H / (2 * dist)) / RAD; rosto = 0.4;
    } else if (P.tipo === 'pov' && ss.length >= 2) {
      const A = ss[0].p, B = ss[1].p; pos = A.clone().add(new THREE.Vector3(0, 0.02, 0)).addScaledVector(B.clone().sub(A).normalize(), 0.25); olhar = B.clone(); dist = pos.distanceTo(B); rosto = 0.45;
    } else {
      pos = alvo.clone().addScaledVector(dir, dist); olhar = alvo.clone();
      if (lateral) { const lat = new THREE.Vector3(Math.cos(ph), 0, -Math.sin(ph)); pos.addScaledVector(lat, lateral * H * 0.25); olhar.addScaledVector(lat, lateral * H * 0.25); }
    }
    // composição: rosto na altura certa da tela (olha um pouco abaixo/acima dele)
    olhar.y -= (0.5 - rosto) * H * Math.cos(el);
    let penal = 0;
    // limites do cômodo: aproxima pela linha de visão e abre a lente para manter o enquadramento
    const L = c.mundo.limites;
    if (L) {
      const fora = (p) => p.x < L.x0 || p.x > L.x1 || p.z < L.z0 || p.z > L.z1 || p.y < L.y0 || p.y > L.y1;
      if (fora(pos)) {
        let lo = 0, hi = 1; const de = olhar.clone(), v = pos.clone().sub(olhar);
        for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (fora(de.clone().addScaledVector(v, m))) hi = m; else lo = m; }
        const novo = de.clone().addScaledVector(v, lo * 0.98); const d2 = novo.distanceTo(olhar), d1 = pos.distanceTo(olhar);
        const Hv = 2 * Math.tan(fov * RAD / 2) * d1; const fov2 = 2 * Math.atan(Hv / (2 * Math.max(0.3, d2))) / RAD;
        penal += (1 - d2 / d1) * 4 + this._lente(P, T, fov2, d2).penal;
        fov = this._lente(P, T, fov2, d2).fov; pos = novo;
      }
    }
    // câmera dentro de móvel alto/casa: aproxima pela linha de visão até o último ponto livre (e abre a lente)
    const presa = (p) => c.mundo.colisores.some((k) => dentroCaixa(p, k, 0.2));
    if (presa(pos)) {
      const de = olhar.clone(), v = pos.clone().sub(olhar); let livre = 0;
      for (let k = 1; k <= 40; k++) { if (presa(de.clone().addScaledVector(v, k / 40))) break; livre = k / 40; }
      if (livre > 0.2) {
        const novo = de.clone().addScaledVector(v, livre * 0.97); const d1 = pos.distanceTo(olhar), d2 = novo.distanceTo(olhar);
        const Hv = 2 * Math.tan(fov * RAD / 2) * d1; const fov2 = 2 * Math.atan(Hv / (2 * Math.max(0.3, d2))) / RAD;
        const ln = this._lente(P, T, fov2, d2); penal += (1 - d2 / d1) * 4 + ln.penal; fov = ln.fov; pos = novo;
      }
    }
    // colisores (casas, móveis altos) e personagens
    for (const k of c.mundo.colisores) {
      if (dentroCaixa(pos, k, 0.25)) penal += 40;
      for (const s of ss) if (segCruzaCaixa(pos, s.p, k)) penal += 25;
    }
    for (const a of Object.values(c.atores)) {
      if (!a.visivelEm(t)) continue; const pa = a.posicaoEm(t);
      const dxz = Math.hypot(pos.x - pa.x, pos.z - pa.z);
      if (dxz < a.d.tw * 0.75 + 0.25 && pos.y < a.d.altura + 0.15) penal += 30;
      // alguém tapando o rosto de um sujeito (inclusive o outro sujeito: abraço visto pelas costas de um deles)
      // a caixa inclui ombros e braços (meia largura = tronco/2 + braço) e vale para qualquer giro do corpo;
      // testa o centro do rosto e o alto da cabeça (onde fica a placa de número)
      const rr = Math.max(a.d.tw / 2 + a.d.aw, a.d.td) + 0.04;
      const cx = { x0: pa.x - rr, x1: pa.x + rr, z0: pa.z - rr, z1: pa.z + rr, y0: 0, y1: a.d.altura + 0.05 };
      for (const s of ss) {
        if (s.ator === a) continue;
        const topo = s.ator ? s.p.clone().add(new THREE.Vector3(0, s.ator.d.s * 0.75, 0)) : null;
        const tampa = segCruzaCaixa(pos, s.p, cx) || (topo && segCruzaCaixa(pos, topo, cx));
        if (tampa) penal += ss.some((q) => q.ator === a) ? 12 : 35;
      }
    }
    return { pos, olhar, fov, penal, dist: pos.distanceTo(olhar), H };
  }

  // câmera no instante t (aplica em cam) + efeitos de pós da câmera/transição
  aplicar(t, cam) {
    const i = this.indice(t); const P = this.planos[i]; const c = this.ctx(P.seq);
    const dec = this._decidir(i); const T = dec.T;
    const u = fase(t, P.t0, P.t1);
    let ss = dec.ids.map((id) => this._sujeito(c, id, t)).filter(Boolean);
    let centro;
    if (dec.segue) { // média curta (sem tremedeira de passo)
      centro = new THREE.Vector3(); let n = 0;
      for (const dt of [-0.3, -0.15, 0, 0.15, 0.3]) for (const id of dec.ids) { const s = this._sujeito(c, id, clamp(t + dt, P.t0, P.t1)); if (s) { centro.add(s.p); n++; } }
      centro.multiplyScalar(1 / Math.max(1, n));
      if (P.tipo === 'sobre_ombro' || P.tipo === 'pov') ss = dec.ids.map((id) => this._sujeito(c, id, t)).filter(Boolean);
    } else {
      centro = dec.mediaFixa.clone();
      if (P.tipo === 'sobre_ombro' || P.tipo === 'pov') ss = dec.ids.map((id) => { const s = this._sujeito(c, id, (P.t0 + P.t1) / 2); return s; }).filter(Boolean);
    }
    if (!ss.length) ss = [{ p: centro, yaw: 0, cabeca: 1, corpo: 1 }];
    const r = this._montar(P, T, c, ss, centro, dec.phi, u, t, dec.segue, i);
    let { pos, olhar, fov } = r;
    // câmera na mão (respira sempre um pouco) + tremor de impacto
    const tau = t - P.t0, tauFim = P.t1 - t; const sem = i * 7.3;
    const amp = 0.012 * r.H + (P.mov === 'tremor' ? 0.05 : 0) + (c.tremor?.(t) || 0);
    pos.x += ruidoFractal(t * 0.55, sem) * amp; pos.y += ruidoFractal(t * 0.5, sem + 3) * amp * 0.7; pos.z += ruidoFractal(t * 0.45, sem + 5) * amp * 0.5;
    olhar.x += ruidoFractal(t * 0.4, sem + 9) * amp * 0.6; olhar.y += ruidoFractal(t * 0.42, sem + 11) * amp * 0.5;
    // revelar: começa olhando acima/ao lado e desce para o sujeito
    if (P.mov === 'revelar') { const k = 1 - smoother(fase(tau, 0, Math.min(1.4, (P.t1 - P.t0) * 0.6))); olhar.y += k * r.H * 0.9; }
    // transições: chicote (giro rápido + borrão), flash, fade
    const fx = { chicote: [0, 0], flash: 0, escuro: 0, rolagem: 0 };
    const prox = this.planos[i + 1];
    let giro = 0;
    if (P.transicao === 'chicote' && tau < 0.16) { const k = 1 - easeOut(tau / 0.16); giro += -k * 0.45; fx.chicote = [k * 0.05, 0]; }
    if (prox && prox.transicao === 'chicote' && tauFim < 0.16) { const k = easeIn(1 - tauFim / 0.16); giro += k * 0.45; fx.chicote = [Math.max(fx.chicote[0], k * 0.05), 0]; }
    if (P.transicao === 'flash' && tau < 0.32) fx.flash = 0.85 * Math.pow(1 - tau / 0.32, 2);
    if (P.transicao === 'fade' && tau < 0.4) fx.escuro = 1 - smooth(tau / 0.4);
    if (prox && prox.transicao === 'fade' && tauFim < 0.32) fx.escuro = Math.max(fx.escuro, smooth(1 - tauFim / 0.32));
    if (i === 0 && tau < 0.25 && !P.transicao) fx.escuro = 1 - smooth(tau / 0.25);
    cam.position.copy(pos); cam.fov = fov; cam.updateProjectionMatrix();
    cam.lookAt(olhar);
    if (giro) cam.rotateY(giro);
    // foco: rosto do 1º sujeito (ou troca de foco "foco": id no meio do plano)
    let alvoFoco = ss[0].p;
    if (P.foco && P.foco !== dec.ids[0]) { const s2 = this._sujeito(c, P.foco, t); if (s2) { const tf = P.t_foco ?? (P.t0 + P.t1) / 2; const k = smooth(fase(t, tf - 0.25, tf + 0.25)); alvoFoco = ss[0].p.clone().lerp(s2.p, k); } }
    const abertura = P.dof === false ? 0 : (T.dof || 0);
    cam.updateMatrixWorld(true);
    const focoDist = alvoFoco.clone().applyMatrix4(cam.matrixWorldInverse).z * -1;
    return { indice: i, plano: P, foco: focoDist, abertura, ...fx, penal: r.penal, decisao: dec };
  }
}
void lerp; void smooth;
