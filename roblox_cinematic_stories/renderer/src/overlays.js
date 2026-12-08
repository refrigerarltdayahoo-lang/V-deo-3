// Camada 2D desenhada por cima do 3D em cada quadro: legendas dinâmicas, indicadores flutuantes
// (idade, tempo, dinheiro, contadores), onomatopeias e ícones (?, !, corações, suor, brilhos...).
// Tudo é função do tempo; posições na tela vêm da projeção dos personagens pela câmera do quadro.
import { clamp, lerp, smooth, easeOut, backOut, fase, hash } from './nucleo.js';

// ------------------------------------------------------------------ texto com contorno
function textoContorno(g, txt, x, y, { tam, fonte = 'Montserrat', peso = 900, cor = '#fff', contorno = '#111', larguraContorno = 0.14, sombra = 0.05, alinhar = 'center' }) {
  g.font = `${peso} ${tam}px "${fonte}", sans-serif`; g.textAlign = alinhar; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
  if (sombra) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillText(txt, x, y + tam * sombra); g.lineWidth = tam * larguraContorno; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeText(txt, x, y + tam * sombra); }
  if (larguraContorno) { g.lineWidth = tam * larguraContorno; g.strokeStyle = contorno; g.strokeText(txt, x, y); }
  g.fillStyle = cor; g.fillText(txt, x, y);
}
function retArred(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const sobrepoe = (a, b, m = 0) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.y0 < b.y1 + m && a.y1 > b.y0 - m;

// ------------------------------------------------------------------ legendas
export const ESTILO_LEGENDA = { fonte: 'Montserrat', peso: 900, tam: 0.074, cor: '#ffffff', destaque: '#ffd60a', contorno: '#141414', larguraContorno: 0.17,
  alturas: [0.72, 0.64, 0.79, 0.56, 0.86], maxLarg: 0.84, pop: 0.14 };

export class Legendas {
  constructor(grupos, estilo = {}) { this.grupos = grupos || []; this.E = { ...ESTILO_LEGENDA, ...estilo }; this.lugar = new Map(); }
  indice(t) { for (let i = 0; i < this.grupos.length; i++) { const gr = this.grupos[i]; if (t >= gr.t0 && t < gr.t1) return i; } return -1; }
  // escolhe a altura que não cobre rostos/indicadores nos instantes do grupo (decidido uma vez por grupo)
  _altura(i, W, H, evitarEm) {
    if (this.lugar.has(i)) return this.lugar.get(i);
    const gr = this.grupos[i]; const E = this.E; const ts = [gr.t0 + 0.02, (gr.t0 + gr.t1) / 2, gr.t1 - 0.02];
    const caixas = ts.flatMap((t) => evitarEm(t) || []);
    const h = E.tam * W * 1.25; let escolha = E.alturas[0], conflito = true, menor = Infinity;
    for (const a of E.alturas) {
      const r = { x0: W * 0.08, x1: W * 0.92, y0: a * H - h / 2, y1: a * H + h / 2 };
      if (!caixas.some((c) => sobrepoe(r, c, H * 0.01))) { escolha = a; conflito = false; break; }
      // sem lugar livre (close muito fechado): a altura que menos cobre; olhos e boca (miolo do rosto) pesam 4x
      const cobre = (c) => (sobrepoe(r, c) ? Math.max(0, Math.min(r.y1, c.y1) - Math.max(r.y0, c.y0)) : 0);
      const sob = caixas.reduce((s, c) => { const hc = c.y1 - c.y0; return s + cobre(c) + 4 * cobre({ ...c, y0: c.y0 + hc * 0.22, y1: c.y1 - hc * 0.1 }); }, 0);
      if (sob < menor - 1) { menor = sob; escolha = a; }
    }
    const res = { y: escolha, conflito }; this.lugar.set(i, res); return res;
  }
  desenhar(g, t, W, H, evitarEm, relatorio) {
    const i = this.indice(t); if (i < 0) return null;
    const gr = this.grupos[i]; const E = this.E;
    const { y, conflito } = this._altura(i, W, H, evitarEm);
    const palavras = gr.palavras.map((p) => ({ ...p, txt: String(p.texto).toUpperCase() }));
    let tam = E.tam * W; g.font = `${E.peso} ${tam}px "${E.fonte}", sans-serif`;
    const esp = tam * 0.28; const larg = () => palavras.reduce((s, p) => s + g.measureText(p.txt).width, 0) + esp * (palavras.length - 1);
    let L = larg(); if (L > W * E.maxLarg) { tam *= (W * E.maxLarg) / L; g.font = `${E.peso} ${tam}px "${E.fonte}", sans-serif`; L = larg(); }
    // entrada discreta: cresce de 82% com leve passada do ponto, em ~0,14 s
    const u = fase(t, gr.t0, gr.t0 + E.pop); const s = lerp(0.82, 1, backOut(u, 2.2)); const alpha = clamp(u * 2.5);
    g.save(); g.globalAlpha = alpha; g.translate(W / 2, y * H); g.scale(s, s);
    let x = -L / 2;
    for (const p of palavras) {
      const w = g.measureText(p.txt).width;
      textoContorno(g, p.txt, x, 0, { tam, fonte: E.fonte, peso: E.peso, cor: p.destaque ? E.destaque : E.cor, contorno: E.contorno, larguraContorno: E.larguraContorno, sombra: 0.06, alinhar: 'left' });
      x += w + esp;
    }
    g.restore();
    const ret = { x0: W / 2 - L / 2, x1: W / 2 + L / 2, y0: y * H - tam * 0.6, y1: y * H + tam * 0.6 };
    if (conflito && relatorio) relatorio.push({ t, tipo: 'legenda_sobre_rosto', msg: `legenda "${palavras.map((p) => p.txt).join(' ')}" não achou lugar livre` });
    return ret;
  }
}

// ------------------------------------------------------------------ indicadores flutuantes
export const TEMAS = {
  idade: { fundo: 'rgba(196,122,44,0.94)', borda: '#4a2a0c', texto: '#ffffff', contornoTexto: '#3a2208' },
  tempo: { fundo: 'rgba(52,112,214,0.94)', borda: '#14305e', texto: '#ffffff', contornoTexto: '#0f2448', icone: 'relogio' },
  dinheiro: { fundo: 'rgba(46,158,79,0.94)', borda: '#124a22', texto: '#ffffff', contornoTexto: '#0e3a1a', prefixo: '$' },
  contador: { fundo: 'rgba(123,79,214,0.94)', borda: '#33196e', texto: '#ffffff', contornoTexto: '#2a1260' },
  vida: { fundo: 'rgba(214,58,58,0.94)', borda: '#5e1010', texto: '#ffffff', contornoTexto: '#4a0c0c', icone: 'coracao' },
  felicidade: { fundo: 'rgba(240,180,30,0.95)', borda: '#6a4a00', texto: '#ffffff', contornoTexto: '#5a3c00', icone: 'sorriso' },
};

function valorEm(ind, t) {
  const vs = ind.valores; if (!vs || !vs.length) return null;
  let k = -1; for (let i = 0; i < vs.length; i++) if (t >= vs[i][0]) k = i;
  if (k < 0) return { v: vs[0][1], mud: 0, dir: 0, pop: 0, ini: vs[0][1] };
  const [tk, v, durK] = vs[k]; const ant = k > 0 ? vs[k - 1][1] : v;
  if (typeof v !== 'number' || typeof ant !== 'number' || k === 0) { const pop = k > 0 ? 1 - fase(t, tk, tk + 0.3) : 0; return { v, mud: 0, dir: 0, pop }; }
  const dur = durK ?? Math.min(1.4, 0.35 + Math.abs(v - ant) * 0.07);
  const u = fase(t, tk, tk + dur); const atual = Math.round(lerp(ant, v, easeOut(u)));
  return { v: atual, mud: u < 1 ? 1 : 1 - fase(t, tk + dur, tk + dur + 0.35), dir: Math.sign(v - ant), pop: u < 1 ? 1 : 1 - fase(t, tk + dur, tk + dur + 0.25), ant, alvo: v, tk, dur };
}

export class Indicadores {
  constructor(lista) { this.lista = lista || []; }
  // eventos de "tique" (cada número que passa) na janela (t0, t1]
  eventos(t0, t1) {
    const ev = [];
    for (const ind of this.lista) {
      const vs = ind.valores || [];
      for (let k = 1; k < vs.length; k++) {
        const [tk, v, durK] = vs[k]; const ant = vs[k - 1][1];
        if (typeof v !== 'number' || typeof ant !== 'number') { if (tk > t0 && tk <= t1) ev.push({ t: tk, tipo: 'contador', quem: ind.quem, valor: v, dir: 0 }); continue; }
        const dur = durK ?? Math.min(1.4, 0.35 + Math.abs(v - ant) * 0.07); const n = Math.abs(v - ant);
        // cada passo inteiro: tempo em que round(lerp(...easeOut)) muda
        for (let j = 1; j <= n; j++) {
          const alvoFr = (j - 0.5) / n; const u = 1 - Math.cbrt(1 - alvoFr); const te = tk + u * dur;
          if (te > t0 && te <= t1) ev.push({ t: te, tipo: 'contador', quem: ind.quem, valor: ant + Math.sign(v - ant) * j, dir: Math.sign(v - ant), ultimo: j === n });
        }
      }
    }
    return ev;
  }
  // projetar(quem) → { x, y, pxPorMetro, visivel }
  desenhar(g, t, W, H, projetar, caixas, rostos = []) {
    // 1) posição de cada placa; 2) placas que se encostam (dois personagens juntos) se afastam
    const itens = [];
    for (const ind of this.lista) {
      if (ind.visivel && !ind.visivel.some(([a, b]) => t >= a && t < b)) continue;
      const pj = projetar(ind.quem, t); if (!pj || !pj.visivel) continue;
      const val = valorEm(ind, t); if (!val) continue;
      // tamanho de "placa no mundo" (0,62 m de largura), limitado para ficar legível e não gigante
      const larg = clamp(0.62 * pj.pxPorMetro * (ind.escala || 1), W * 0.17, W * 0.46);
      const alt = larg * 0.66;
      itens.push({ ind, pj, val, larg, alt, cx: pj.x, cy: pj.y - alt * 0.62 - larg * 0.06 });
    }
    itens.sort((a, b) => b.larg - a.larg);          // a mais perto da câmera manda
    const postas = [];
    for (const it of itens) {
      const { larg, alt } = it;
      if (postas.length) {
        if (postas.some((o) => Math.abs(o.cx - it.cx) < (o.larg + larg) / 2 + 8 && Math.abs(o.cy - it.cy) < (o.alt + alt) / 2 + 8)) {
          it.larg *= 0.72; it.alt *= 0.72;      // a de trás fica menor e vai para o lado
          for (const o of postas) {
            const dx = it.cx - o.cx; const sep = (o.larg + it.larg) / 2 + W * 0.02;
            if (Math.abs(dx) < sep && Math.abs(o.cy - it.cy) < (o.alt + it.alt) / 2 + 8) it.cx = o.cx + (dx >= 0 ? 1 : -1) * sep;
          }
        }
      }
      it.cx = clamp(it.cx, it.larg / 2 + W * 0.03, W - it.larg / 2 - W * 0.03); it.cy = clamp(it.cy, it.alt / 2 + H * 0.05, H * 0.6);
      // ainda encostando (sem espaço do lado): sobe/desce
      for (const o of postas) if (Math.abs(o.cx - it.cx) < (o.larg + it.larg) / 2 && Math.abs(o.cy - it.cy) < (o.alt + it.alt) / 2) it.cy = o.cy + (it.cy < o.cy ? -1 : 1) * ((o.alt + it.alt) / 2 + 6);
      it.cy = clamp(it.cy, it.alt / 2 + H * 0.04, H * 0.62);
      // em cima de um rosto (de outro personagem no abraço, ou do próprio dono num close em que o topo
      // da cabeça sai do quadro) ou de outra placa: testa ao lado e acima do que atrapalha e fica com a
      // posição que menos cobre, perto da cabeça
      const outros = rostos;
      const ret = (x, y) => ({ x0: x - it.larg / 2, x1: x + it.larg / 2, y0: y - it.alt / 2, y1: y + it.alt / 2 });
      const area = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      const caixaDe = (o) => ({ x0: o.cx - o.larg / 2, x1: o.cx + o.larg / 2, y0: o.cy - o.alt / 2, y1: o.cy + o.alt / 2 });
      const cobre = (x, y) => { const r = ret(x, y); return outros.reduce((s2, f) => s2 + 3 * area(r, f), 0) + postas.reduce((s2, o) => s2 + 2 * area(r, caixaDe(o)), 0); };
      if (cobre(it.cx, it.cy) > 0) {
        const y00 = it.cy; const custo = (x, y) => cobre(x, y) + (Math.abs(x - it.pj.x) + Math.abs(y - y00)) * it.larg * 0.3;
        const cands = [[it.cx, it.cy]]; const gap = W * 0.012;
        for (const b of [...outros, ...postas.map(caixaDe)]) cands.push([b.x0 - it.larg / 2 - gap, it.cy], [b.x1 + it.larg / 2 + gap, it.cy], [it.cx, b.y0 - it.alt / 2 - gap], [b.x0 - it.larg / 2 - gap, b.y0 - it.alt / 2 - gap], [b.x1 + it.larg / 2 + gap, b.y0 - it.alt / 2 - gap]);
        let melhor = null;
        for (const [x0, y0] of cands) {
          const x = clamp(x0, it.larg / 2 + W * 0.03, W - it.larg / 2 - W * 0.03), y = clamp(y0, it.alt / 2 + H * 0.04, H * 0.62);
          const c = custo(x, y); if (!melhor || c < melhor[0]) melhor = [c, x, y];
        }
        it.cx = melhor[1]; it.cy = melhor[2];
      }
      postas.push(it);
    }
    for (const it of postas) {
      const { ind, val, larg, alt, cx, cy } = it;
      const tema = { ...TEMAS[ind.tipo] || TEMAS.idade, ...(ind.estilo || {}) };
      const txt = `${ind.prefixo ?? tema.prefixo ?? ''}${val.v}${ind.sufixo ?? ''}`;
      const pop = 1 + 0.16 * Math.sin(Math.PI * clamp(val.pop));
      const entrada = ind.t_ini !== undefined ? backOut(fase(t, ind.t_ini, ind.t_ini + 0.3)) : 1;
      g.save(); g.translate(cx, cy); g.scale(pop * entrada, pop * entrada);
      // cor pisca na mudança: subir = vermelho (ruim), descer = verde (bom), invertido com ind.bom = 'subir'
      let fundo = tema.fundo;
      if (val.mud > 0 && val.dir) { const bom = (ind.bom === 'subir') === (val.dir > 0); fundo = bom ? `rgba(60,190,90,${0.94})` : `rgba(225,60,50,${0.94})`; }
      g.globalAlpha = 1;
      retArred(g, -larg / 2, -alt / 2, larg, alt, alt * 0.22);
      g.fillStyle = fundo; g.fill();
      if (val.mud > 0 && val.dir) { g.globalAlpha = 1 - val.mud; g.fillStyle = tema.fundo; g.fill(); g.globalAlpha = 1; }
      // brilho de vidro no topo
      const lg = g.createLinearGradient(0, -alt / 2, 0, 0); lg.addColorStop(0, 'rgba(255,255,255,0.28)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; retArred(g, -larg / 2 + 4, -alt / 2 + 4, larg - 8, alt * 0.45, alt * 0.18); g.fill();
      retArred(g, -larg / 2, -alt / 2, larg, alt, alt * 0.22); g.lineWidth = Math.max(2, larg * 0.012); g.strokeStyle = tema.borda; g.stroke();
      const temRot = !!ind.rotulo; const tamN = alt * (temRot ? 0.46 : 0.52);
      g.font = `700 ${tamN}px "Fredoka", sans-serif`; let tn = tamN; while (g.measureText(txt).width > larg * 0.86 && tn > 8) { tn *= 0.92; g.font = `700 ${tn}px "Fredoka", sans-serif`; }
      textoContorno(g, txt, 0, temRot ? -alt * 0.08 : alt * 0.02, { tam: tn, fonte: 'Fredoka', peso: 700, cor: tema.texto, contorno: tema.contornoTexto, larguraContorno: 0.16, sombra: 0.04 });
      if (temRot) textoContorno(g, String(ind.rotulo).toUpperCase(), 0, alt * 0.3, { tam: alt * 0.17, fonte: 'Fredoka', peso: 700, cor: '#fff7e0', contorno: tema.contornoTexto, larguraContorno: 0.18, sombra: 0 });
      g.restore();
      caixas?.push({ x0: cx - larg / 2, x1: cx + larg / 2, y0: cy - alt / 2, y1: cy + alt / 2 });
    }
  }
}

// ------------------------------------------------------------------ onomatopeias e ícones 2D
const CORES_ONO = ['#ff4f8b', '#2f9bff', '#ff9a1f', '#8a4dff', '#21b573'];
export function desenharOnomatopeia(g, ef, t, W, H, ancora, k, evitar = []) {
  const dur = ef.dur ?? 0.9; if (t < ef.t || t > ef.t + dur) return;
  const tau = t - ef.t; const s = backOut(fase(tau, 0, 0.18), 2.4) * (1 + 0.04 * Math.sin(tau * 30) * (1 - fase(tau, 0, 0.5)));
  const a = 1 - fase(tau, dur - 0.2, dur);
  const tam = (ef.tam ?? 0.14) * W; const cor = ef.cor || CORES_ONO[k % CORES_ONO.length];
  let x = W * 0.5, y = H * 0.3;
  if (ef.pos) { x = ef.pos[0] * W; y = ef.pos[1] * H; } else if (ancora) { x = ancora.x + (hash(k) > 0.5 ? 1 : -1) * W * 0.18; y = ancora.y - H * 0.08; }
  x = clamp(x, tam * 1.6, W - tam * 1.6); y = clamp(y, H * 0.1, H * 0.6);
  // não cobre indicadores: desce até ficar livre
  g.font = `400 ${tam}px "Lilita One", sans-serif`; const lw = g.measureText(ef.texto).width / 2 + tam * 0.2;
  for (let n = 0; n < 12 && evitar.some((c) => sobrepoe({ x0: x - lw, x1: x + lw, y0: y - tam * 0.6, y1: y + tam * 0.6 }, c, 8)); n++) y += tam * 0.45;
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(((ef.rot ?? (hash(k + 3) * 16 - 8)) * Math.PI) / 180); g.scale(s, s);
  g.font = `400 ${tam}px "Lilita One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = tam * 0.3; g.strokeStyle = '#1b1b1b'; g.strokeText(ef.texto, 0, 0);
  g.lineWidth = tam * 0.2; g.strokeStyle = cor; g.strokeText(ef.texto, 0, 0);
  g.fillStyle = '#ffffff'; g.fillText(ef.texto, 0, 0);
  g.restore();
}

function coracao(g, x, y, r) { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); g.fill(); }
function estrela4(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const k = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); g.fill(); }

// ícones presos à cabeça: interrogacao, exclamacao, coracoes, suor, brilhos, zzz, raiva, lampada, tontura
export function desenharIcone(g, ef, t, W, H, ancora, k) {
  const dur = ef.dur ?? 1.4; if (t < ef.t || t > ef.t + dur || !ancora) return;
  const tau = t - ef.t; const a = 1 - fase(tau, dur - 0.25, dur); const s = backOut(fase(tau, 0, 0.22), 2.2);
  const R = clamp(ancora.pxPorMetro * 0.16, W * 0.03, W * 0.09) * (ef.escala || 1);
  const x = ancora.x + R * 1.6, y = ancora.y - R * 1.1;
  g.save(); g.globalAlpha = a; g.lineJoin = 'round';
  switch (ef.tipo) {
    case 'interrogacao': case 'exclamacao': {
      const ch = ef.tipo === 'interrogacao' ? '?' : '!'; const cor = ef.tipo === 'interrogacao' ? '#ffd60a' : '#ff3b30';
      g.translate(x, y + Math.sin(tau * 6) * R * 0.08); g.scale(s, s); g.rotate(Math.sin(tau * 4) * 0.12);
      g.font = `400 ${R * 2.4}px "Lilita One"`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = R * 0.5; g.strokeStyle = '#1b1b1b'; g.strokeText(ch, 0, 0); g.fillStyle = cor; g.fillText(ch, 0, 0); break;
    }
    case 'coracoes': for (let i = 0; i < 4; i++) { const u = ((tau * 0.8 + i * 0.27) % 1); g.globalAlpha = a * Math.sin(Math.PI * u); g.fillStyle = '#ff4f8b'; g.strokeStyle = '#7a0f35'; coracao(g, x - R + i * R * 0.7 + Math.sin(u * 6 + i) * R * 0.3, y + R - u * R * 3, R * 0.45 * (0.7 + u * 0.5)); } break;
    case 'suor': { const u = fase(tau, 0, dur * 0.8); g.translate(ancora.x + R * 1.1, ancora.y + R * 0.4 + u * R * 0.9); g.scale(s, s); g.fillStyle = '#7fd3ff'; g.strokeStyle = '#1b4a6e'; g.lineWidth = R * 0.1;
      g.beginPath(); g.moveTo(0, -R * 0.7); g.bezierCurveTo(R * 0.6, 0, R * 0.45, R * 0.55, 0, R * 0.55); g.bezierCurveTo(-R * 0.45, R * 0.55, -R * 0.6, 0, 0, -R * 0.7); g.fill(); g.stroke(); break; }
    case 'brilhos': for (let i = 0; i < 6; i++) { const ph = tau * 5 + i * 1.7; g.globalAlpha = a * (0.5 + 0.5 * Math.sin(ph)); g.fillStyle = i % 2 ? '#fff6a8' : '#ffd60a'; estrela4(g, ancora.x + Math.cos(i * 1.05) * R * 2.4, ancora.y + Math.sin(i * 1.05) * R * 1.6, R * (0.35 + 0.2 * Math.sin(ph))); } break;
    case 'zzz': for (let i = 0; i < 3; i++) { const u = (tau * 0.6 + i / 3) % 1; g.globalAlpha = a * Math.sin(Math.PI * u); textoContorno(g, 'Z', x + u * R * 1.5, y - u * R * 2.5, { tam: R * (0.8 + u), fonte: 'Lilita One', peso: 400, cor: '#ffffff', contorno: '#3a3a8a', larguraContorno: 0.2, sombra: 0 }); } break;
    case 'raiva': { g.translate(x, y); g.scale(s * (1 + 0.1 * Math.sin(tau * 14)), s * (1 + 0.1 * Math.sin(tau * 14))); g.strokeStyle = '#e53935'; g.lineWidth = R * 0.28; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(R * 0.25, R * 0.25); g.quadraticCurveTo(R * 0.7, R * 0.1, R * 0.8, R * 0.6); g.stroke(); } break; }
    case 'lampada': { g.translate(ancora.x, ancora.y - R * 1.8); g.scale(s, s); g.fillStyle = '#ffe14d'; g.strokeStyle = '#5a4300'; g.lineWidth = R * 0.12;
      g.beginPath(); g.arc(0, 0, R * 0.8, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#9e9e9e'; g.fillRect(-R * 0.35, R * 0.7, R * 0.7, R * 0.45);
      g.globalAlpha = a * (0.5 + 0.5 * Math.sin(tau * 10)); g.strokeStyle = '#ffe14d'; g.lineWidth = R * 0.14; for (let i = 0; i < 7; i++) { const an = -Math.PI + i * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(an) * R * 1.1, Math.sin(an) * R * 1.1); g.lineTo(Math.cos(an) * R * 1.5, Math.sin(an) * R * 1.5); g.stroke(); } break; }
    case 'tontura': for (let i = 0; i < 4; i++) { const an = tau * 5 + i * Math.PI / 2; g.fillStyle = '#ffd60a'; estrela4(g, ancora.x + Math.cos(an) * R * 1.6, ancora.y - R * 0.4 + Math.sin(an) * R * 0.5, R * 0.4); } break;
    default: break;
  }
  g.restore();
}
export const ICONES = ['interrogacao', 'exclamacao', 'coracoes', 'suor', 'brilhos', 'zzz', 'raiva', 'lampada', 'tontura'];
void smooth;
