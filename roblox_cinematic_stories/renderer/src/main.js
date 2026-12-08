// Linha do tempo do vídeo: lê o storyboard, monta cenários, elenco, objetos e efeitos; para cada quadro
// posiciona tudo (função pura do tempo), aplica a câmera do plano, o pós, a camada 2D e devolve a imagem
// com os EVENTOS de som (passos, contadores, PUF...) e o relatório de VALIDAÇÃO (pé deslizando,
// atravessamento, teletransporte, câmera dentro de parede, legenda sobre rosto, troca de aparência sem efeito).
import * as THREE from 'three';
import { Personagem, IDADES } from './personagem.js';
import { Ator } from './animacoes.js';
import { criarCenario, iluminar, fundir, Mundo, NOMES_CENARIOS, descrever } from './cenarios.js';
import { criar as criarProp, NOMES as NOMES_PROPS } from './props.js';
import { Diretor, TIPOS as TIPOS_PLANO } from './camera.js';
import { Pos } from './pos.js';
import { Legendas, Indicadores, desenharOnomatopeia, desenharIcone, ICONES, TEMAS } from './overlays.js';
import { Efeitos3D } from './efeitos.js';
import { desenharInterfaces, desenharFinal, caixasInterfaces, alturaInterface, TIPOS_INTERFACE } from './interfaces.js';
import { EXPRESSOES } from './rostos.js';
import { clamp, fase, smooth } from './nucleo.js';

const PISO = { rua: 'calcada', parque: 'grama', casa: 'madeira', festa: 'madeira', quarto: 'madeira', hospital: 'azulejo', escola: 'madeira', praia: 'areia', escritorio: 'azulejo' };
const RAD = Math.PI / 180;

function mesclar(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? mesclar(a[k], v) : v;
  return o;
}

async function iniciar() {
  const sbUrl = new URLSearchParams(location.search).get('sb');
  const FONTES = ['900 60px Montserrat', '800 60px Montserrat', '700 60px Fredoka', '600 60px Fredoka', '400 60px "Lilita One"'];
  await Promise.all(FONTES.map((f) => document.fonts.load(f)));
  // sem as fontes o canvas cai na fonte reserva sem avisar (legenda, números e interfaces ficam com outra cara)
  const faltam = FONTES.filter((f) => !document.fonts.check(f) || ![...document.fonts].some((ff) => ff.status === 'loaded' && f.includes(ff.family.replace(/"/g, ''))));
  if (faltam.length) throw new Error(`fontes não carregaram: ${faltam.join(', ')} (o servidor precisa mandar fontes/fontes.css como text/css)`);
  window.catalogo = () => ({
    cenarios: Object.fromEntries(NOMES_CENARIOS.map((n) => [n, descrever(n)])), objetos: NOMES_PROPS, expressoes: Object.keys(EXPRESSOES),
    idades: Object.keys(IDADES), planos: Object.keys(TIPOS_PLANO), icones: ICONES, indicadores: Object.keys(TEMAS), interfaces: TIPOS_INTERFACE,
  });
  if (!sbUrl) { window.pronto = true; return; }
  const SB = await (await fetch(sbUrl)).json();
  const W = SB.meta.largura, H = SB.meta.altura, FPS = SB.meta.fps;
  const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.setPixelRatio(1); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = SB.meta.exposicao ?? 1.0;
  document.body.appendChild(r.domElement);
  const cam = new THREE.PerspectiveCamera(35, W / H, 0.08, 600);
  const camTmp = new THREE.PerspectiveCamera(35, W / H, 0.08, 600);
  const saida = document.createElement('canvas'); saida.width = W; saida.height = H; const g2 = saida.getContext('2d');

  // ---------------------------------------------------------------- ambientes (cenário + luz), um por combinação
  const ambientes = new Map();
  function ambiente(seq) {
    const chave = JSON.stringify([seq.cenario, seq.opcoes || {}, seq.hora || null]);
    if (ambientes.has(chave)) return ambientes.get(chave);
    const opc = { ...(seq.opcoes || {}) }; if (seq.hora === 'noite') opc.noite = true;
    const B = criarCenario(seq.cenario, opc);
    const cena = new THREE.Scene(); cena.add(B.g);
    const luz = seq.hora ? ({ dia: B.interior ? 'interior' : 'dia', tarde: B.interior ? 'interior' : 'tarde', noite: B.interior ? 'interior_noite' : 'noite' }[seq.hora] || seq.hora) : B.luzPadrao;
    const grade = iluminar(cena, B, luz);
    fundir(B.g);
    const amb = { B, cena, grade, mundoBase: B, seqs: [], piso: PISO[seq.cenario] || 'calcada' };
    ambientes.set(chave, amb); return amb;
  }

  // ---------------------------------------------------------------- sequências
  const SEQ = {};
  for (const sq of SB.sequencias) {
    const amb = ambiente(sq);
    const raiz = new THREE.Group(); raiz.name = 'seq_' + sq.id; amb.cena.add(raiz); amb.seqs.push(raiz);
    const mundo = new Mundo(amb.B);
    const atores = {}; const pers = {};
    const ordem = Object.keys(sq.atores || {});
    for (const id of ordem) {
      const base = SB.elenco[id]; if (!base) throw new Error(`ator "${id}" da sequência ${sq.id} não está no elenco`);
      const variantes = {};
      const nomes = ['base', ...Object.keys(base.variantes || {})];
      for (const nv of nomes) {
        const cfg = nv === 'base' ? { ...base } : mesclar(base, base.variantes[nv]); delete cfg.variantes; cfg.id = `${id}@${nv}`;
        const p = new Personagem(cfg); raiz.add(p.raiz); variantes[nv] = p;
      }
      const dados = { ...sq.atores[id] }; if (!dados.variante) dados.variante = 'base';
      const a = new Ator(id, variantes, dados, mundo); atores[id] = a; mundo.atores[id] = a; pers[id] = variantes;
    }
    // objetos da sequência
    const objetos = {};
    for (const o of sq.objetos || []) {
      const res = criarProp(o.tipo, { ...(o.opc || {}), id: o.id }); const obj = res.obj;
      let x = 0, z = 0, y = o.y || 0, ry = (o.ry || 0) * RAD; let pai = raiz;
      if (o.dentro) {          // dentro de uma gaveta do cenário: anda junto com ela
        const base = amb.B.objetos[o.dentro]; if (!base?.gaveta) throw new Error(`"${o.dentro}" não tem gaveta`);
        pai = base.gaveta; x = o.dx || 0; z = o.dz || 0.02; y = -0.17;
      } else if (o.sobre) {
        const b = amb.B.objetos[o.sobre] || objetos[o.sobre]; if (!b) throw new Error(`superfície "${o.sobre}" não existe no cenário`);
        const p = b.pontosMundo?.tampo || new THREE.Vector3(b.x, b.caixa?.h || 0.8, b.z); const c = Math.cos(b.ry || 0), s = Math.sin(b.ry || 0);
        const dx = o.dx || 0, dz = o.dz || 0; x = p.x + dx * c + dz * s; z = p.z - dx * s + dz * c; y = p.y + (o.y || 0); ry += b.ry || 0;
      } else if (o.pos || o.marca) { const q = mundo.resolverPos(o.pos || o.marca); x = q.x; z = q.z; }
      obj.position.set(x, y, z); obj.rotation.y = ry; pai.add(obj);
      objetos[o.id] = { def: o, obj, pai, pos0: obj.position.clone(), rot0: obj.rotation.clone(), x, z, ry, y, caixa: res.caixa };
      mundo.objetosSeq[o.id] = objetos[o.id];
    }
    const acoes = sq.acoes || [];
    for (const id of ordem) atores[id].preparar(acoes, sq);
    // gavetas/portas do cenário que esta sequência abre e fecha
    const gavetas = acoes.filter((a) => a.tipo === 'abrir' || a.tipo === 'fechar');
    const ef3 = new Efeitos3D((sq.efeitos || []), raiz);
    const seq = { sq, amb, raiz, mundo, atores, pers, objetos, acoes, gavetas, ef3, ind: new Indicadores(sq.indicadores || []),
      seguras: acoes.filter((a) => a.tipo === 'segurar' || a.tipo === 'pegar'), efeitos: sq.efeitos || [] };
    seq.ctxAtor = {
      oculto: (id, t) => !atores[id].visivelEm(t),
      ator: (id) => atores[id],
      posicaoAlvo: (alvo, t) => alvoMundo(seq, alvo, t),
      posicaoObjetoOriginal: (id) => { const o = objetos[id]; if (!o) return null; return o.pai.localToWorld(o.pos0.clone()).add(new THREE.Vector3(0, 0.05, 0)); },
    };
    SEQ[sq.id] = seq;
  }

  function alvoMundo(seq, alvo, t) {
    if (alvo === 'camera') return cam.position.clone();
    if (Array.isArray(alvo)) return alvo.length === 3 ? new THREE.Vector3(...alvo) : new THREE.Vector3(alvo[0], 1.2, alvo[1]);
    if (seq.atores[alvo]) return seq.atores[alvo].pontoRosto(t).p;
    const o = objetoPos(seq, alvo, t); if (o) return o;
    const m = seq.mundo.marcas[alvo]; if (m) return new THREE.Vector3(m.x, 1.1, m.z);
    const b = seq.amb.B.objetos[alvo]; if (b) return b.pontosMundo?.gaveta || b.pontosMundo?.tampo || new THREE.Vector3(b.x, (b.caixa?.h || 1) * 0.7, b.z);
    return null;
  }
  // quem segura o objeto em t (e com qual mão)
  function portador(seq, id, t) {
    let r = null;
    for (const a of seq.seguras) {
      if (a.objeto !== id) continue; const ini = a.tipo === 'pegar' ? a.t0 + 0.22 : a.t0; const fim = a.t1 ?? 1e9;
      if (t >= ini && t < fim) r = a;
    }
    return r;
  }
  function objetoPos(seq, id, t) {
    const o = seq.objetos[id]; if (!o) { const b = seq.amb.B.objetos[id]; return b ? new THREE.Vector3(b.x, (b.caixa?.h || 0.8) * 0.8, b.z) : null; }
    const h = portador(seq, id, t);
    if (h) { const a = seq.atores[h.quem]; const pr = a.pontoRosto(t); const yaw = pr.yaw; return pr.p.clone().add(new THREE.Vector3(Math.sin(yaw) * 0.3, -a.d.s * 0.9, Math.cos(yaw) * 0.3)); }
    return o.pai.localToWorld(o.pos0.clone());
  }
  function aberturaGaveta(seq, id, t) {
    let v = 0;
    for (const a of seq.gavetas) { if (a.objeto !== id || t < a.t0) continue; const u = smooth(fase(t, a.t0, a.t0 + 0.35)); v = a.tipo === 'abrir' ? Math.max(v, u) : v * (1 - u); }
    return v;
  }
  function tremorEm(seq, t) {
    let a = 0; for (const e of seq.efeitos) if (e.tipo === 'tremor' && t >= e.t && t <= e.t + (e.dur ?? 0.45)) a = Math.max(a, (e.forca ?? 0.06) * (1 - fase(t, e.t, e.t + (e.dur ?? 0.45))));
    return a;
  }

  const diretor = new Diretor(SB.planos, (sid) => {
    const s = SEQ[sid]; if (!s) throw new Error(`plano aponta para sequência inexistente: ${sid}`);
    const temIndicador = (id, t) => (s.sq.indicadores || []).some((ind) => ind.quem === id && (!ind.visivel || ind.visivel.some(([a, b]) => t >= a && t < b)));
    return { mundo: s.mundo, atores: s.atores, temIndicador, objetoPos: (id, t) => objetoPos(s, id, t), objetoYaw: (id) => (s.objetos[id]?.ry ?? s.amb.B.objetos[id]?.ry ?? 0), tremor: (t) => tremorEm(s, t) };
  }, W / H);
  const legendas = new Legendas(SB.legendas || [], SB.estilo_legenda || {});
  const pos = new Pos(r, new THREE.Scene(), cam, W, H);

  // ---------------------------------------------------------------- fotos de outras cenas (celular_foto): o primeiro quadro
  // da sequência fotografada, com a mesma câmera, para o corte de "entrar na foto" emendar sem pulo
  const fotos = new Map();
  for (const s0 of Object.values(SEQ)) for (const it of s0.sq.interfaces || []) {
    if (it.tipo !== 'celular_foto' || !it.seq_foto || fotos.has(it.seq_foto)) continue;
    const alvo = SEQ[it.seq_foto]; if (!alvo) continue;
    const tf = alvo.sq.t0 + 0.001; const ci = diretor.aplicar(tf, camTmp); camTmp.updateMatrixWorld(true);
    for (const rr of alvo.amb.seqs) rr.visible = rr === alvo.raiz;
    posicionar(alvo, tf); for (const a of Object.values(alvo.atores)) a.p.definirRosto(a.rostoEm(tf, ci.plano.emocao));
    const grade = { ...alvo.amb.grade, ...(alvo.sq.grade || {}), ...(ci.plano.grade || {}) };
    pos.usar(alvo.amb.cena, camTmp); pos.ajustar({ ...grade, foco: ci.foco, abertura: ci.abertura }); pos.renderizar();
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(r.domElement, 0, 0);
    fotos.set(it.seq_foto, c);
    // a tela do celular 3D (na mão de quem mostra) também mostra a foto
    const ob = it.objeto && s0.objetos[it.objeto];
    if (ob) {
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const tela = ob.obj.children[1];
      if (tela) tela.material = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.3 });
    }
  }
  pos.usar(new THREE.Scene(), cam);
  const ctxUI = (seq) => ({
    foto: (id) => fotos.get(id),
    ...ctxLugar,
    origemCelular: (it) => {
      const ob = it.objeto && seq.objetos[it.objeto]; if (!ob) return null;
      const v = new THREE.Vector3(); ob.obj.getWorldPosition(v); const c = projetar(cam, v); if (c.z > 1) return null;
      return { x: c.x, y: c.y, h: pxPorMetro(cam, v) * 0.15 };
    },
  });

  // ---------------------------------------------------------------- projeções
  const projetar = (c, v) => { const p = v.clone().project(c); return { x: (p.x * 0.5 + 0.5) * W, y: (0.5 - p.y * 0.5) * H, z: p.z }; };
  const pxPorMetro = (c, v) => { const dir = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0); const a = projetar(c, v), b = projetar(c, v.clone().add(dir)); return Math.hypot(b.x - a.x, b.y - a.y); };
  function rostosEm(t) {
    const i = diretor.indice(t); const P = SB.planos[i]; const s = SEQ[P.seq]; diretor.aplicar(t, camTmp); camTmp.updateMatrixWorld(true);
    const out = [];
    for (const a of Object.values(s.atores)) {
      if (!a.visivelEm(t)) continue; const pr0 = a.pontoRosto(t); const pr = pr0.p; const c = projetar(camTmp, pr); if (c.z > 1 || c.z < -1) continue;
      // de costas para a câmera: é nuca, a legenda pode passar por cima
      const paraCam = Math.atan2(camTmp.position.x - pr.x, camTmp.position.z - pr.z); let dif = Math.abs(((pr0.yaw - paraCam) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
      if (dif > 1.9) continue;
      const k = pxPorMetro(camTmp, pr) * a.d.s * 0.62; out.push({ x0: c.x - k, x1: c.x + k, y0: c.y - k * 1.05, y1: c.y + k * 1.1 });
    }
    return out;
  }
  // caixas das interfaces (painel, alerta, notificação) no instante t: placas e legendas desviam delas
  // rosto + o lugar da placa logo acima da cabeça (a interface não esconde o número)
  const rostosEPlacasEm = (tt) => rostosEm(tt).flatMap((f) => { const s = f.x1 - f.x0, cx = (f.x0 + f.x1) / 2; return [f, { x0: cx - 0.7 * s, x1: cx + 0.7 * s, y0: f.y0 - 0.95 * s, y1: f.y0, placa: true }]; });
  const ctxLugar = { evitarEm: rostosEPlacasEm, planoEm: (tt) => { const i = diretor.indice(tt); const P = SB.planos[i]; return { i, t0: P.t0, t1: P.t1 }; } };
  function interfacesEm(t) {
    const s = SEQ[SB.planos[diretor.indice(t)].seq];
    return caixasInterfaces(g2, s.sq.interfaces, t, W, H, ctxLugar);
  }

  // ---------------------------------------------------------------- quadro
  const estadoAnterior = new Map();
  function posicionar(seq, t) {
    // gavetas antes dos atores (a mão que alcança dentro da gaveta precisa da posição deste quadro)
    for (const [id, b] of Object.entries(seq.amb.B.objetos)) if (b.gaveta) { b.gaveta.position.z = b.gavetaZ0 + 0.3 * aberturaGaveta(seq, id, t); b.gaveta.updateMatrixWorld(true); }
    for (const a of Object.values(seq.atores)) {
      const pose = a.avaliar(t, seq.ctxAtor); a.p.aplicar(pose); a._pose = pose;
    }
    // objetos nas mãos / no lugar
    for (const [id, o] of Object.entries(seq.objetos)) {
      const def = o.def; let vis = !def.visivel || def.visivel.some(([a, b]) => t >= a && t < b);
      const h = portador(seq, id, t);
      if (h) {
        const a = seq.atores[h.quem]; const mao = a.p.mao[h.mao || 'D'];
        if (o.obj.parent !== mao) mao.add(o.obj);
        o.obj.position.set(0, -a.d.mao * 0.45, a.d.ad * 0.35); o.obj.rotation.set(-Math.PI / 2 + (def.rx_mao || 0), 0, 0);
        if (def.escala_mao) o.obj.scale.setScalar(def.escala_mao);
      } else {
        if (o.obj.parent !== o.pai) o.pai.add(o.obj);
        o.obj.position.copy(o.pos0); o.obj.rotation.copy(o.rot0); o.obj.scale.setScalar(1);
        // largado depois de segurar
        for (const s of seq.seguras) if (s.objeto === id && s.t1 !== undefined && t >= s.t1) { if (s.guardar) vis = false; else if (s.largar) { const q = alvoMundo(seq, s.largar, t); if (q) o.obj.position.copy(o.pai.worldToLocal(new THREE.Vector3(q.x, s.largar_y ?? 0.0, q.z))); } }
      }
      o.obj.visible = vis;
    }
    seq.ef3.atualizar(t, (ef) => {
      const a = ef.quem ? seq.atores[ef.quem] : null;
      if (a) { const pr = a.pontoRosto(t); const c = pr.p.clone(); c.y = Math.max(0.3, c.y - a.d.altura * 0.45); return { centro: ef.tipo === 'confete' || ef.tipo === 'dinheiro' ? new THREE.Vector3(pr.p.x, 0, pr.p.z) : c, altura: a.d.altura, cabeca: a.p.cabeca, s: a.d.s }; }
      if (ef.pos) { const q = alvoMundo(seq, ef.pos, t); return { centro: new THREE.Vector3(q.x, 0, q.z), altura: ef.altura || 1.6 }; }
      return { centro: new THREE.Vector3(seq.amb.B.centro.x, 0, seq.amb.B.centro.z), altura: 1.6 };
    });
  }

  function eventosEValidacao(seq, P, t, dt, camInfo, primeiroDoPlano) {
    const ev = [], val = []; const t0 = t - dt;
    const em = (te) => te > t0 && te <= t;
    for (const a of Object.values(seq.atores)) {
      if (!a.visivelEm(t)) continue;
      const l1 = a._pesEm(t), l0 = a._pesEm(t0);
      const liberado = a._pose?.liberaPes;
      for (const L of ['E', 'D']) {
        const p0 = l0.pes[L], p1 = l1.pes[L];
        if (p0.y > 0.003 && p1.y <= 0.003) ev.push({ t, tipo: 'passo', quem: a.id, pe: L, superficie: seq.amb.piso, forca: l1.estado === 'correr' ? 1 : l1.estado === 'girar' ? 0.35 : 0.7 });
        if (!liberado && p0.y <= 0.003 && p1.y <= 0.003) { const d = Math.hypot(p1.x - p0.x, p1.z - p0.z); if (d > 0.012) val.push({ t, tipo: 'pe_deslizando', quem: a.id, valor: +d.toFixed(3) }); }
        const falta = a.p.faltaPe?.[L] || 0; if (!liberado && falta > 0.04) val.push({ t, tipo: 'perna_esticada', quem: a.id, valor: +falta.toFixed(3) });
      }
      for (const p of a.posturas) { if (em(p.t0)) ev.push({ t: p.t0, tipo: p.tipo === 'chao' ? 'queda' : p.tipo === 'deitado' ? 'deitar' : 'sentar', quem: a.id }); if (p.t1 < 1e8 && em(p.t1)) ev.push({ t: p.t1, tipo: 'levantar', quem: a.id }); }
      for (const pu of a.pulos) { const dur = pu.t1 ? pu.t1 - pu.t0 : 0.6; const n = Math.max(1, Math.round(dur / 0.55)); for (let k = 0; k < n; k++) { if (em(pu.t0 + dur * k / n)) ev.push({ t: pu.t0 + dur * k / n, tipo: 'pulo', quem: a.id }); if (em(pu.t0 + dur * (k + 1) / n)) ev.push({ t: pu.t0 + dur * (k + 1) / n, tipo: 'aterrissar', quem: a.id }); } }
      for (const gst of a.gestos) if (em(gst.t0)) ev.push({ t: gst.t0, tipo: 'gesto', gesto: gst.tipo, quem: a.id, dur: (gst.t1 ?? gst.t0 + 1.5) - gst.t0 });
      for (const s of a.seguras) if (em(s.t0)) ev.push({ t: s.t0, tipo: s.tipo, quem: a.id, objeto: s.objeto });
      for (const tr of a.trocas) {
        if (em(tr.t0)) ev.push({ t: tr.t0, tipo: 'transformar', quem: a.id });
      }
      for (const f of a.falas) if (em(f.t0)) ev.push({ t: f.t0, tipo: 'fala', quem: a.id });
      // teletransporte e troca de aparência
      const pr0 = a.posicaoEm(t0), pr1 = a.posicaoEm(t);
      if (!primeiroDoPlano || P.seq === estadoAnterior.get('seq')) { const d = Math.hypot(pr1.x - pr0.x, pr1.z - pr0.z); if (d > 0.3) val.push({ t, tipo: 'teletransporte', quem: a.id, valor: +d.toFixed(2) }); }
      if (a.varianteEm(t0) !== a.varianteEm(t) && !seq.ef3.pufPerto(a.id, t) && !primeiroDoPlano) val.push({ t, tipo: 'aparencia_mudou_sem_efeito', quem: a.id });
      // atravessando móveis/paredes (em pé ou andando)
      const pst = a._postura(t);
      if (!pst || pst.w < 0.05) { const ob = seq.mundo.dentroDeObstaculo(pr1.x, pr1.z, -0.06); if (ob) val.push({ t, tipo: 'atravessando_objeto', quem: a.id, objeto: ob.nome }); }
    }
    // personagem x personagem
    const lista = Object.values(seq.atores).filter((a) => a.visivelEm(t));
    for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
      const A = lista[i], B = lista[j]; const pa = A._pose?.pos || A.posicaoEm(t), pb = B._pose?.pos || B.posicaoEm(t);
      const abr = [A, B].some((x) => x.gestos.some((gg) => gg.tipo === 'abracar' && t >= gg.t0 - 0.6 && t <= (gg.t1 ?? gg.t0 + 1.5) + 0.6));
      const lim = (Math.min(A.d.tw, A.d.td * 2) + Math.min(B.d.tw, B.d.td * 2)) * 0.42;
      const d = Math.hypot(pa.x - pb.x, pa.z - pb.z);
      if (!abr && d < lim) val.push({ t, tipo: 'personagens_se_atravessando', quem: `${A.id}+${B.id}`, valor: +d.toFixed(2) });
    }
    // câmera
    const cp = cam.position;
    for (const k of seq.mundo.colisores) if (cp.x > k.x0 && cp.x < k.x1 && cp.z > k.z0 && cp.z < k.z1 && cp.y > k.y0 && cp.y < k.y1) val.push({ t, tipo: 'camera_dentro_de_objeto', objeto: k.nome });
    const Lm = seq.mundo.limites; if (Lm && (cp.x < Lm.x0 - 0.05 || cp.x > Lm.x1 + 0.05 || cp.z < Lm.z0 - 0.05 || cp.z > Lm.z1 + 0.05)) val.push({ t, tipo: 'camera_fora_do_comodo' });
    for (const a of lista) { const pa = a.posicaoEm(t); if (Math.hypot(cp.x - pa.x, cp.z - pa.z) < a.d.tw * 0.55 && cp.y < a.d.altura) val.push({ t, tipo: 'camera_dentro_de_personagem', quem: a.id }); }
    if (primeiroDoPlano && (P.t1 - P.t0) > 3.2 && (!P.mov || P.mov === 'fixo')) val.push({ t, tipo: 'camera_parada_longa', valor: +(P.t1 - P.t0).toFixed(2) });
    // ninguém no quadro num plano que deveria mostrar alguém
    if (!['geral', 'aereo', 'detalhe'].includes(P.tipo)) {
      const vis = lista.filter((a) => { const c = projetar(cam, a.pontoRosto(t).p); return c.z < 1 && c.x > -W * 0.05 && c.x < W * 1.05 && c.y > -H * 0.05 && c.y < H * 1.05; });
      const transicao = (camInfo.chicote?.[0] || 0) > 0.001 || (camInfo.escuro || 0) > 0.5;   // giro de chicote / fade: esperado
      if (!vis.length && !transicao && !seq.sq.sem_personagem) val.push({ t, tipo: 'quadro_sem_personagem' });   // cena vazia de propósito: sem_personagem
    }
    // efeitos, gavetas, transições, contadores
    for (const e of seq.efeitos) if (em(e.t)) ev.push({ t: e.t, tipo: e.tipo === 'onomatopeia' ? 'onomatopeia' : ICONES.includes(e.tipo) ? 'icone' : e.tipo, icone: ICONES.includes(e.tipo) ? e.tipo : undefined, texto: e.texto, som: e.som, volume: e.volume, quem: e.quem });
    for (const gv of seq.gavetas) if (em(gv.t0)) ev.push({ t: gv.t0, tipo: gv.tipo === 'abrir' ? 'gaveta_abrir' : 'gaveta_fechar', objeto: gv.objeto });
    if (primeiroDoPlano && em(P.t0)) ev.push({ t: P.t0, tipo: 'corte', transicao: P.transicao || 'corte', plano: camInfo.indice });
    for (const it of seq.sq.interfaces || []) if (em(it.t0)) ev.push({ t: it.t0, tipo: 'interface', estilo: it.tipo, icone: it.icone });
    const fin = SB.meta.final; if (fin && em(fin.t0)) ev.push({ t: fin.t0, tipo: 'final' });
    ev.push(...seq.ind.eventos(t0, t));
    if (camInfo.penal > 20) val.push({ t, tipo: 'camera_sem_angulo_livre', valor: +camInfo.penal.toFixed(1), plano: camInfo.indice });
    if (fin && t >= fin.t0 + 0.04) return { ev, val: [] };      // tela preta do final: nada do 3D aparece
    return { ev, val };
  }

  function desenhar(t, dt, registrar) {
    const camInfo = diretor.aplicar(t, cam);
    const P = camInfo.plano; const seq = SEQ[P.seq]; const amb = seq.amb;
    for (const rr of amb.seqs) rr.visible = rr === seq.raiz;
    posicionar(seq, t);
    for (const a of Object.values(seq.atores)) a.p.definirRosto(a.rostoEm(t, P.emocao));
    cam.updateMatrixWorld(true);
    const grade = { ...amb.grade, ...(seq.sq.grade || {}), ...(P.grade || {}) };
    pos.usar(amb.cena, cam);
    pos.ajustar({ ...grade, foco: camInfo.foco, abertura: camInfo.abertura, chicote: camInfo.chicote, flash: Math.max(camInfo.flash, grade.flash || 0), escuro: Math.max(camInfo.escuro, grade.escuro || 0) });
    pos.renderizar();
    g2.drawImage(r.domElement, 0, 0);
    // camada 2D
    const caixas = [];
    const proj = (quem, tt) => {
      const a = seq.atores[quem]; if (!a || !a.visivelEm(tt)) return null;
      const topo = a.p.topoCabeca().add(new THREE.Vector3(0, 0.12, 0)); const c = projetar(cam, topo);
      const rosto = projetar(cam, a.p.centroRosto());
      const visivel = c.z < 1 && rosto.x > -W * 0.1 && rosto.x < W * 1.1 && rosto.y > -H * 0.2 && rosto.y < H * 1.05;
      return { x: c.x, y: c.y, pxPorMetro: pxPorMetro(cam, topo), visivel, rx: rosto.x };
    };
    // rostos virados para a câmera neste quadro (as placas não ficam em cima de rosto de outro)
    const rostosQ = [];
    for (const [quem, a] of Object.entries(seq.atores)) {
      if (!a.visivelEm(t)) continue; const cr = a.p.centroRosto(); const c = projetar(cam, cr); if (c.z > 1 || c.z < -1) continue;
      const yr = a.pontoRosto(t).yaw; const paraCam = Math.atan2(cam.position.x - cr.x, cam.position.z - cr.z);
      if (Math.abs(((yr - paraCam) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) > 1.9) continue;
      const k = pxPorMetro(cam, cr) * a.d.s * 0.55; rostosQ.push({ quem, x0: c.x - k, x1: c.x + k, y0: c.y - k, y1: c.y + k });
    }
    seq.ind.desenhar(g2, t, W, H, proj, caixas, rostosQ.concat(caixasInterfaces(g2, seq.sq.interfaces, t, W, H, ctxLugar)));
    seq.efeitos.forEach((e, k) => {
      if (e.tipo === 'onomatopeia') desenharOnomatopeia(g2, e, t, W, H, e.quem ? proj(e.quem, t) : null, k, caixas);
      else if (ICONES.includes(e.tipo)) desenharIcone(g2, e, t, W, H, e.quem ? proj(e.quem, t) : null, k);
    });
    const caixasUI = desenharInterfaces(g2, seq.sq.interfaces || [], t, W, H, ctxUI(seq));
    const val = [];
    legendas.desenhar(g2, t, W, H, (tt) => rostosEm(tt).concat(interfacesEm(tt)), registrar ? val : null);
    desenharFinal(g2, SB.meta.final, t, W, H);
    void caixasUI;
    let ev = [];
    if (registrar) {
      const primeiro = Math.abs(t - P.t0) < dt * 0.999 || estadoAnterior.get('plano') !== camInfo.indice;
      const r2 = eventosEValidacao(seq, P, t, dt, camInfo, primeiro); ev = r2.ev; val.push(...r2.val);
      estadoAnterior.set('plano', camInfo.indice); estadoAnterior.set('seq', P.seq);
    }
    return { ev, val, camInfo };
  }

  // depuração: onde a legenda do instante t foi parar e quais rostos ela evita
  window.depurarLegenda = (t) => {
    const i = legendas.indice(t); if (i < 0) return null; const gr = legendas.grupos[i];
    const ts = [gr.t0 + 0.02, (gr.t0 + gr.t1) / 2, gr.t1 - 0.02];
    return { grupo: gr.palavras.map((p) => p.texto).join(' '), ts, rostos: ts.map((x) => rostosEm(x)), lugar: legendas._altura(i, W, H, (x) => rostosEm(x)) };
  };

  // depuração: rostos que as interfaces evitam e a altura escolhida para cada painel/alerta
  window.depurarInterfaces = () => {
    const out = [];
    for (const s0 of Object.values(SEQ)) for (const it of s0.sq.interfaces || []) {
      if (it.tipo !== 'painel' && it.tipo !== 'alerta') continue;
      const ts = []; for (let tt = it.t0 + 0.05; tt < it.t1; tt += 0.25) ts.push(tt);
      out.push({ tipo: it.tipo, t0: it.t0, t1: it.t1, alturas: ts.map((tt) => [+tt.toFixed(2), ctxLugar.planoEm(tt).i, alturaInterface(g2, it, tt, W, H, ctxLugar)]) });
    }
    return out;
  };

  // depuração: onde está a câmera e para onde aponta cada rosto num instante
  window.depurarCena = (t) => {
    const camInfo = diretor.aplicar(t, camTmp); const P = camInfo.plano; const s = SEQ[P.seq];
    const atores = {}; for (const [n, a] of Object.entries(s.atores)) { const r = a.pontoRosto(t); atores[n] = { p: [r.p.x, r.p.y, r.p.z].map((v) => +v.toFixed(2)), yawRosto: +r.yaw.toFixed(2), yawCorpo: +r.yawCorpo.toFixed(2) }; }
    { posicionar(s, t); for (const [n, a] of Object.entries(s.atores)) { a.p.g?.updateMatrixWorld?.(true); const c = a.p.cabeca; c.updateMatrixWorld(true); const o = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld); const f = c.localToWorld(new THREE.Vector3(0, 0, 1)).sub(o);
      const r3 = (v) => [v.x, v.y, v.z].map((x) => +x.toFixed(2)); atores[n].cabecaMundo = r3(o); atores[n].yawCabecaReal = +Math.atan2(f.x, f.z).toFixed(2); atores[n].maoE = r3(a.p.posMao('E')); atores[n].maoD = r3(a.p.posMao('D')); } }
    return { plano: { t0: P.t0, tipo: P.tipo, mov: P.mov, sujeitos: P.sujeitos }, notas: diretor._decidir(diretor.indice(t)).notas, cam: [camTmp.position.x, camTmp.position.y, camTmp.position.z].map((v) => +v.toFixed(2)), atores };
  };

  window.quadro = (f) => {
    const t = f / FPS; const { ev, val } = desenhar(t, 1 / FPS, true);
    return { dados: saida.toDataURL('image/jpeg', 0.93), eventos: ev, validacao: val };
  };
  window.quadroEm = (t, tipo = 'image/png') => {
    const t0 = performance.now(); const { ev, val, camInfo } = desenhar(t, 1 / FPS, true);
    const P = camInfo.plano;
    return { dados: saida.toDataURL(tipo, 0.95), ms: performance.now() - t0, relatorio: { t, plano: camInfo.indice, tipo: P.tipo, seq: P.seq, eventos: ev, validacao: val, angulo: +(camInfo.decisao.phi / RAD).toFixed(1), nota: +camInfo.decisao.nota.toFixed(2) } };
  };
  window.info = () => ({ ambientes: ambientes.size, sequencias: Object.keys(SEQ).length, chamadas: r.info.render.calls, triangulos: r.info.render.triangles });
  window.pronto = true;
}

iniciar().catch((e) => { console.error('[rcs] erro fatal:', e.stack || e.message); window.erroFatal = String(e.stack || e.message); });
void clamp;
