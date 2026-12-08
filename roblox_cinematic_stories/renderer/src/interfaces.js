// Interfaces de "sistema" desenhadas por cima do 3D (camada 2D, função pura do tempo):
//   notificacao   faixa de celular que desce do topo (banco, mensagem, alerta)
//   painel        painel holográfico de jogo (habilidade desbloqueada, missão...), texto revelado junto com a voz
//   alerta        painel vermelho com falha de imagem (glitch), vinheta pulsando e tremida
//   celular_foto  celular com uma FOTO de outra cena que cresce até virar a tela inteira (a câmera "entra" na foto)
// e a tela final (fundo preto + texto, ex. "CONTINUA...").
import { clamp, lerp, easeOut, easeInOut, backOut, fase, hash } from './nucleo.js';

function retArred(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// quebra o texto em linhas que cabem na largura (mantém as palavras com o índice para revelar uma a uma)
function quebrar(g, palavras, larg) {
  const linhas = [[]]; let w = 0; const esp = g.measureText(' ').width;
  for (const p of palavras) {
    const pw = g.measureText(p.txt).width;
    if (linhas[linhas.length - 1].length && w + esp + pw > larg) { linhas.push([]); w = 0; }
    const l = linhas[linhas.length - 1]; w += (l.length ? esp : 0) + pw; l.push({ ...p, w: pw });
  }
  return linhas.map((l) => ({ itens: l, w: l.reduce((s, p) => s + p.w, 0) + esp * Math.max(0, l.length - 1) }));
}

// palavras do texto com o instante em que cada uma aparece (sincronizadas com a voz, se houver)
function palavrasDe(it) {
  const txt = String(it.texto || '').split(/\s+/).filter(Boolean);
  const ts = it.palavras || [];
  return txt.map((w, i) => ({ txt: w, t: ts[i] ? ts[i].t0 - 0.03 : it.t0 + 0.25 + i * 0.12 }));
}

function entradaSaida(it, t, ent = 0.32, sai = 0.25) {
  const a = fase(t, it.t0, it.t0 + ent); const b = fase(t, it.t1 - sai, it.t1);
  return { a, b, vis: t >= it.t0 && t <= it.t1 };
}

// ------------------------------------------------------------------ ícones simples
function icone(g, tipo, x, y, r, cor) {
  g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
  if (tipo === 'dinheiro') {
    g.fillStyle = cor || '#21b573'; retArred(g, -r, -r, 2 * r, 2 * r, r * 0.45); g.fill();
    g.fillStyle = '#fff'; g.font = `800 ${r * 1.35}px "Montserrat"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, r * 0.06);
  } else if (tipo === 'estrela') {
    g.fillStyle = cor || '#ffd60a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const k = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); g.fill();
    g.lineWidth = r * 0.12; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.stroke();
  } else if (tipo === 'cadeado') {
    g.strokeStyle = cor || '#7ff9ff'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(r * 0.35, -r * 0.2, r * 0.5, Math.PI, Math.PI * 1.95); g.stroke();
    g.fillStyle = cor || '#7ff9ff'; retArred(g, -r * 0.75, -r * 0.15, r * 1.5, r * 1.1, r * 0.2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(0, r * 0.35, r * 0.17, 0, 7); g.fill();
  } else if (tipo === 'alerta') {
    g.fillStyle = cor || '#ff3b30'; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 1.1, r * 0.85); g.lineTo(-r * 1.1, r * 0.85); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.font = `900 ${r * 1.25}px "Montserrat"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, r * 0.25);
  } else if (tipo === 'mensagem') {
    g.fillStyle = cor || '#2f9bff'; retArred(g, -r, -r, 2 * r, 2 * r, r * 0.45); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -r * 0.1, r * 0.6, r * 0.45, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-r * 0.3, r * 0.2); g.lineTo(-r * 0.5, r * 0.6); g.lineTo(0, r * 0.3); g.fill();
  }
  g.restore();
}

// ------------------------------------------------------------------ notificação (faixa de celular)
function notificacao(g, it, t, W, H) {
  const { a, b, vis } = entradaSaida(it, t, 0.38, 0.3); if (!vis) return null;
  const w = W * 0.94, h = H * 0.128, x = (W - w) / 2;
  const y0 = H * (it.y ?? 0.045);
  const y = lerp(-h - 20, y0, backOut(a, 1.4)) - (h + y0 + 20) * easeOut(b) * (b > 0 ? 1 : 0);
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = W * 0.03; g.shadowOffsetY = W * 0.008;
  retArred(g, x, y, w, h, W * 0.04); g.fillStyle = it.escuro ? 'rgba(28,28,34,0.95)' : 'rgba(250,250,252,0.96)'; g.fill();
  g.shadowColor = 'transparent';
  const r = h * 0.26; icone(g, it.icone || 'dinheiro', x + h * 0.42, y + h * 0.5, r, it.cor);
  const tx = x + h * 0.82; const cor1 = it.escuro ? '#ffffff' : '#111111', cor2 = it.escuro ? '#b8b8c0' : '#6b6b75';
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `800 ${h * 0.17}px "Montserrat"`; g.fillStyle = cor2; g.fillText(String(it.app || 'BANCO').toUpperCase(), tx, y + h * 0.3);
  g.textAlign = 'right'; g.fillText(it.quando || 'agora', x + w - h * 0.25, y + h * 0.3); g.textAlign = 'left';
  g.font = `900 ${h * 0.23}px "Montserrat"`; g.fillStyle = cor1; g.fillText(it.titulo || '', tx, y + h * 0.58);
  g.font = `800 ${h * 0.2}px "Montserrat"`; g.fillStyle = it.corTexto || (it.escuro ? '#e8e8ee' : '#1f7a3f');
  let txt = it.texto || ''; while (g.measureText(txt).width > w - (tx - x) - h * 0.2 && txt.length > 4) txt = txt.slice(0, -2);
  g.fillText(txt, tx, y + h * 0.84);
  g.restore();
  return { x0: x, x1: x + w, y0: y, y1: y + h };
}

// ------------------------------------------------------------------ painel holográfico (habilidade / sistema)
const ESTILOS = {
  misterio: { fundo: ['rgba(18,8,52,0.9)', 'rgba(52,16,110,0.9)'], borda: ['#7ff9ff', '#d06bff'], brilho: '#8ef6ff', titulo: '#ffe066', texto: '#ffffff', icone: 'estrela' },
  sucesso: { fundo: ['rgba(10,40,20,0.9)', 'rgba(16,90,48,0.9)'], borda: ['#a6ff7a', '#ffe066'], brilho: '#b8ff8a', titulo: '#ffe066', texto: '#ffffff', icone: 'estrela' },
  alerta: { fundo: ['rgba(48,0,4,0.92)', 'rgba(110,6,12,0.92)'], borda: ['#ff3b30', '#ff8a80'], brilho: '#ff3b30', titulo: '#ffffff', texto: '#ffe5e5', icone: 'alerta' },
};

function painel(g, it, t, W, H, estiloNome, yRel) {
  const { a, b, vis } = entradaSaida(it, t, 0.34, 0.28); if (!vis) return null;
  const E = { ...ESTILOS[estiloNome] || ESTILOS.misterio, ...(it.cores || {}) };
  const s = lerp(0.55, 1, backOut(a, 2.0)) * lerp(1, 0.85, easeOut(b)); const alpha = clamp(a * 3) * (1 - b);
  const w = W * (it.largura ?? 0.86); const cx = W / 2; const cy = H * (yRel ?? it.y ?? 0.6) + Math.sin(t * 2.1) * H * 0.004;
  // altura pelo texto
  const tamT = W * 0.056, tamTit = W * 0.064;
  g.font = `800 ${tamT}px "Montserrat"`;
  const pals = palavrasDe(it); const linhas = quebrar(g, pals, w * 0.84);
  const h = tamTit * 2.2 + linhas.length * tamT * 1.28 + tamT * 1.1;
  const x = -w / 2, y = -h / 2;
  g.save(); g.globalAlpha = alpha; g.translate(cx, cy); g.scale(s, s);
  // brilho em volta
  g.shadowColor = E.brilho; g.shadowBlur = W * (0.035 + 0.01 * Math.sin(t * 6));
  const gf = g.createLinearGradient(0, y, 0, y + h); gf.addColorStop(0, E.fundo[0]); gf.addColorStop(1, E.fundo[1]);
  retArred(g, x, y, w, h, W * 0.035); g.fillStyle = gf; g.fill();
  g.shadowBlur = 0;
  const gb = g.createLinearGradient(x, 0, x + w, 0); gb.addColorStop(0, E.borda[0]); gb.addColorStop(1, E.borda[1]);
  g.lineWidth = W * 0.007; g.strokeStyle = gb; g.stroke();
  // cantoneiras
  g.lineWidth = W * 0.009; g.strokeStyle = E.borda[0]; const c = W * 0.05, m = W * 0.018;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = sx * (w / 2 - m), py = sy * (h / 2 - m); g.beginPath(); g.moveTo(px - sx * c, py); g.lineTo(px, py); g.lineTo(px, py - sy * c); g.stroke(); }
  // linha de varredura e partículas
  g.save(); retArred(g, x, y, w, h, W * 0.035); g.clip();
  const vy = y + ((t * 0.55) % 1) * h; const gv = g.createLinearGradient(0, vy - h * 0.12, 0, vy); gv.addColorStop(0, 'rgba(255,255,255,0)'); gv.addColorStop(1, 'rgba(255,255,255,0.12)');
  g.fillStyle = gv; g.fillRect(x, vy - h * 0.12, w, h * 0.12);
  for (let i = 0; i < 18; i++) { const u = (hash(i) + t * (0.08 + hash(i + 9) * 0.1)) % 1; g.globalAlpha = alpha * 0.5 * Math.sin(Math.PI * u); g.fillStyle = E.borda[i % 2];
    g.fillRect(x + hash(i + 3) * w, y + h - u * h, W * 0.006, W * 0.006); }
  g.restore(); g.globalAlpha = alpha;
  // título
  const ty = y + tamTit * 1.05;
  icone(g, it.icone || E.icone, x + w * 0.11, ty, tamTit * 0.5, E.titulo);
  icone(g, it.icone || E.icone, x + w * 0.89, ty, tamTit * 0.5, E.titulo);
  g.font = `400 ${tamTit}px "Lilita One"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  let tit = String(it.titulo || 'SISTEMA').toUpperCase(); let tt = tamTit; while (g.measureText(tit).width > w * 0.66 && tt > 10) { tt *= 0.94; g.font = `400 ${tt}px "Lilita One"`; }
  g.lineWidth = tt * 0.16; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.strokeText(tit, 0, ty); g.fillStyle = E.titulo; g.fillText(tit, 0, ty);
  g.globalAlpha = alpha * 0.6; g.fillStyle = E.borda[0]; g.fillRect(x + w * 0.08, ty + tamTit * 0.75, w * 0.84, W * 0.003); g.globalAlpha = alpha;
  // texto revelado palavra a palavra com a voz
  g.font = `800 ${tamT}px "Montserrat"`; g.textAlign = 'left';
  let ly = ty + tamTit * 1.1 + tamT * 0.95;
  for (const l of linhas) {
    let lx = -l.w / 2;
    for (const p of l.itens) {
      const u = clamp((t - p.t) / 0.12); if (u > 0) {
        g.globalAlpha = alpha * u; g.fillStyle = it.destaques?.some((d) => p.txt.toLowerCase().startsWith(d)) ? E.titulo : E.texto;
        g.fillText(p.txt, lx, ly + (1 - u) * tamT * 0.25);
      }
      lx += p.w + g.measureText(' ').width;
    }
    ly += tamT * 1.28;
  }
  g.restore();
  return { x0: cx - w / 2 * s, x1: cx + w / 2 * s, y0: cy - h / 2 * s, y1: cy + h / 2 * s, fx: { glitch: estiloNome === 'alerta' ? 1 - fase(t, it.t0, it.t0 + 0.5) : 0 } };
}

// falha de imagem: fatias horizontais deslocadas e separação de cor
function glitch(g, W, H, forca, semente) {
  if (forca <= 0.01) return;
  const cv = g.canvas; const n = Math.round(4 + forca * 10);
  for (let i = 0; i < n; i++) {
    const y = hash(semente + i * 7.1) * H, h = (0.01 + hash(semente + i * 3.3) * 0.05) * H, dx = (hash(semente + i * 1.7) - 0.5) * W * 0.12 * forca;
    g.drawImage(cv, 0, y, W, h, dx, y, W, h);
  }
  g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.35 * forca; g.fillStyle = '#ff0033';
  g.fillRect(0, hash(semente) * H, W, H * 0.02); g.fillStyle = '#00e5ff'; g.fillRect(0, hash(semente + 1) * H, W, H * 0.015); g.restore();
}

function alerta(g, it, t, W, H, yRel) {
  if (t < it.t0 || t > it.t1) return null;
  // vinheta vermelha pulsando na tela toda
  const pul = 0.5 + 0.5 * Math.sin((t - it.t0) * 9);
  const k = clamp(fase(t, it.t0, it.t0 + 0.15)) * (1 - fase(t, it.t1 - 0.25, it.t1));
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75);
  gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(220,0,0,${(0.35 + 0.25 * pul) * k})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = painel(g, { ...it, icone: 'alerta' }, t, W, H, 'alerta', yRel);
  const f = Math.max(1 - fase(t, it.t0, it.t0 + 0.45), 0.6 * Math.max(0, Math.sin((t - it.t0) * 2.3) - 0.85) * 6);
  glitch(g, W, H, clamp(f), Math.floor(t * 24));
  return r;
}

// ------------------------------------------------------------------ celular com foto de outra cena
function celularFoto(g, it, t, W, H, ctx) {
  if (t < it.t0 || t > it.t1 + 0.04) return null;
  const foto = ctx.foto?.(it.seq_foto); const inicio = ctx.origemCelular?.(it, t);
  const D = it.t1 - it.t0; const tz = Math.min(0.45, D * 0.3);
  const a = backOut(fase(t, it.t0, it.t0 + 0.25), 1.6); const z = easeInOut(fase(t, it.t0 + tz, it.t1));
  // tela inicial (pequena, onde está o celular) → tela final = o quadro inteiro
  const h0 = H * (it.altura ?? 0.34), w0 = h0 * W / H;
  const cx0 = inicio ? clamp(inicio.x, w0 * 0.6, W - w0 * 0.6) : W / 2, cy0 = inicio ? clamp(inicio.y, h0 * 0.6, H - h0 * 0.6) : H * 0.5;
  const sw = lerp(w0 * lerp(0.8, 1, a), W, z), sh = lerp(h0 * lerp(0.8, 1, a), H, z);
  const cx = lerp(cx0, W / 2, z), cy = lerp(cy0, H / 2, z);
  // escurece o fundo enquanto a câmera entra no celular
  g.save(); g.fillStyle = `rgba(0,0,0,${0.45 * clamp(a) * (1 - z * 0.2)})`; g.fillRect(0, 0, W, H);
  const borda = sw * 0.07; const raio = sw * 0.11;
  g.globalAlpha = clamp(a * 1.4);
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = W * 0.04;
  retArred(g, cx - sw / 2 - borda, cy - sh / 2 - borda * 1.1, sw + borda * 2, sh + borda * 2.2, raio + borda); g.fillStyle = '#111216'; g.fill();
  g.shadowBlur = 0; g.lineWidth = borda * 0.18; g.strokeStyle = '#3a3c44'; g.stroke();
  g.save(); retArred(g, cx - sw / 2, cy - sh / 2, sw, sh, raio * (1 - z)); g.clip();
  if (foto) g.drawImage(foto, cx - sw / 2, cy - sh / 2, sw, sh); else { g.fillStyle = '#334'; g.fillRect(cx - sw / 2, cy - sh / 2, sw, sh); }
  // interface da galeria (some quando a foto ocupa a tela)
  const ui = 1 - fase(z, 0.55, 0.9);
  if (ui > 0) {
    g.globalAlpha = ui; const bh = sh * 0.075;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(cx - sw / 2, cy - sh / 2, sw, bh * 1.6);
    g.fillStyle = '#fff'; g.font = `800 ${bh * 0.42}px "Montserrat"`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(it.hora || '18:47', cx - sw / 2 + sw * 0.06, cy - sh / 2 + bh * 0.5);
    g.textAlign = 'center'; g.font = `800 ${bh * 0.5}px "Montserrat"`; g.fillText(it.legenda || 'Fotos', cx, cy - sh / 2 + bh * 1.15);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(cx - sw / 2, cy + sh / 2 - bh * 1.2, sw, bh * 1.2);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `800 ${bh * 0.36}px "Montserrat"`; g.fillText(it.data || 'há 3 dias', cx, cy + sh / 2 - bh * 0.6);
  }
  g.restore();
  // notch
  if (z < 0.97) { g.fillStyle = '#111216'; retArred(g, cx - sw * 0.16, cy - sh / 2 - borda * 0.2, sw * 0.32, borda * 0.9, borda * 0.45); g.fill(); }
  g.restore();
  return { x0: cx - sw / 2, x1: cx + sw / 2, y0: cy - sh / 2, y1: cy + sh / 2 };
}

// ------------------------------------------------------------------ lugar na tela
// Painel e alerta ficam "diante" do personagem, não EM CIMA do rosto dele. Em cada plano a altura é a que
// menos cobre os rostos virados para a câmera naquele plano (olhos e boca pesam 4x); só muda no corte, e
// mudar em relação ao plano anterior custa um pouco (não pula à toa), como afastar do meio da tela.
// "y" no roteiro manda (não procura). Notificação fica no topo, como no celular.
const LUGAR = new WeakMap();
const ALTURAS_PAINEL = [0.6, 0.7, 0.5, 0.78, 0.4, 0.84, 0.3];
const area = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
function medirPainel(g, it, W) {
  const w = W * (it.largura ?? 0.86); const tamT = W * 0.056, tamTit = W * 0.064;
  g.save(); g.font = `800 ${tamT}px "Montserrat"`; const linhas = quebrar(g, palavrasDe(it), w * 0.84); g.restore();
  return { w, h: tamTit * 2.2 + linhas.length * tamT * 1.28 + tamT * 1.1 };
}
// caixa com placa: true é o lugar da placa em cima da cabeça (pesa como área comum, sem o miolo)
export function custoSobreRostos(r, rostos) {
  return rostos.reduce((s, f) => { if (f.placa) return s + area(r, f); const hf = f.y1 - f.y0; return s + area(r, f) + 4 * area(r, { ...f, y0: f.y0 + hf * 0.22, y1: f.y1 - hf * 0.1 }); }, 0);
}
// ctx.evitarEm(t) → caixas de rostos; ctx.planoEm(t) → { i, t0, t1 } do plano no instante t.
// Os planos em que a interface aparece viram trechos; um plano com menos de 0,45 s dela (a entrada ou a saída
// pegando a ponta de um corte) fica com a altura do vizinho, para não pular duas vezes em meio segundo.
function trechosDe(it, ctx) {
  const tr = []; let t = it.t0;
  while (t < it.t1 - 1e-3) {
    const P = ctx.planoEm(t); const a = Math.max(it.t0, P.t0), b = Math.min(it.t1, P.t1);
    tr.push({ a, b, planos: [P.i] }); if (P.t1 <= t) break; t = P.t1 + 1e-4;
  }
  for (let k = 0; k < tr.length && tr.length > 1;) {
    if (tr[k].b - tr[k].a >= 0.45) { k++; continue; }
    const j = k === 0 ? 1 : k - 1; const alvo = tr[j];
    alvo.a = Math.min(alvo.a, tr[k].a); alvo.b = Math.max(alvo.b, tr[k].b); alvo.planos.push(...tr[k].planos); tr.splice(k, 1);
  }
  return tr;
}
export function alturaInterface(g, it, t, W, H, ctx = {}) {
  if (it.tipo !== 'painel' && it.tipo !== 'alerta') return null;
  if (it.y !== undefined) return it.y;
  const { evitarEm, planoEm } = ctx; if (!evitarEm || !planoEm) return 0.6;
  if (!LUGAR.has(it)) {
    const { w, h } = medirPainel(g, it, W); const porPlano = new Map(); let anterior = null;
    for (const tr of trechosDe(it, ctx)) {
      const a = Math.max(tr.a + 0.12, it.t0 + 0.12), b = Math.min(tr.b - 0.02, it.t1 - 0.12);
      const ts = []; if (b > a) { const n = Math.max(1, Math.min(10, Math.round((b - a) / 0.3))); for (let k = 0; k <= n; k++) ts.push(lerp(a, b, k / n)); }
      else ts.push((tr.a + tr.b) / 2);
      const rostos = ts.flatMap((tt) => evitarEm(tt) || []);
      let melhor = null;
      for (const y of ALTURAS_PAINEL) {
        const r = { x0: (W - w) / 2, x1: (W + w) / 2, y0: y * H - h / 2, y1: y * H + h / 2 };
        if (r.y0 < H * 0.03 || r.y1 > H * 0.97) continue;
        const c = custoSobreRostos(r, rostos) / ts.length + Math.abs(y - 0.6) * W * H * 0.02 + (anterior === null ? 0 : Math.abs(y - anterior) * W * H * 0.04);
        if (!melhor || c < melhor[0] - 1) melhor = [c, y];
      }
      anterior = melhor ? melhor[1] : 0.6; for (const i of tr.planos) porPlano.set(i, anterior);
    }
    LUGAR.set(it, porPlano);
  }
  return LUGAR.get(it).get(planoEm(clamp(t, it.t0, it.t1)).i) ?? 0.6;
}
// caixas (tamanho cheio, sem a animação de entrada) das interfaces visíveis no instante t: as placas e as
// legendas desviam delas
export function caixasInterfaces(g, lista, t, W, H, ctx = {}) {
  const out = [];
  for (const it of lista || []) {
    if (t < it.t0 || t > it.t1) continue;
    if (it.tipo === 'notificacao') { const y0 = H * (it.y ?? 0.045); out.push({ x0: W * 0.03, x1: W * 0.97, y0, y1: y0 + H * 0.128, ui: it.tipo }); }
    else if (it.tipo === 'painel' || it.tipo === 'alerta') {
      const { w, h } = medirPainel(g, it, W); const y = alturaInterface(g, it, t, W, H, ctx) * H;
      out.push({ x0: (W - w) / 2, x1: (W + w) / 2, y0: y - h / 2, y1: y + h / 2, ui: it.tipo });
    }
  }
  return out;
}

// ------------------------------------------------------------------ tudo
export function desenharInterfaces(g, lista, t, W, H, ctx = {}) {
  const caixas = [];
  for (const it of lista || []) {
    let r = null;
    if (it.tipo === 'notificacao') r = notificacao(g, it, t, W, H);
    else if (it.tipo === 'painel') r = painel(g, it, t, W, H, it.estilo || 'misterio', alturaInterface(g, it, t, W, H, ctx));
    else if (it.tipo === 'alerta') r = alerta(g, it, t, W, H, alturaInterface(g, it, t, W, H, ctx));
    else if (it.tipo === 'celular_foto') r = celularFoto(g, it, t, W, H, ctx);
    if (r) caixas.push(r);
  }
  return caixas;
}
export const TIPOS_INTERFACE = ['notificacao', 'painel', 'alerta', 'celular_foto'];

// ------------------------------------------------------------------ tela final
export function desenharFinal(g, fin, t, W, H) {
  if (!fin || t < fin.t0) return false;
  const tau = t - fin.t0;
  g.save(); g.fillStyle = fin.fundo || '#000'; g.fillRect(0, 0, W, H);
  const txt = String(fin.texto || 'CONTINUA...'); const tam = W * (fin.tam ?? 0.115);
  g.font = `900 ${tam}px "Montserrat"`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const base = txt.replace(/\.+$/, ''); const pontos = txt.length - base.length;
  const larg = g.measureText(base + '.'.repeat(pontos)).width; let x = (W - larg) / 2; const y = H * (fin.y ?? 0.5);
  const atraso = fin.atraso ?? 0.35, porLetra = fin.por_letra ?? 0.05;
  const tremida = (1 - fase(tau, atraso, atraso + 0.4)) * tam * 0.03;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i]; const ti = atraso + i * porLetra + (i >= base.length ? (i - base.length) * 0.22 : 0);
    const u = clamp((tau - ti) / 0.12); const w = g.measureText(ch).width;
    if (u > 0) {
      const dx = (hash(i + Math.floor(t * 30)) - 0.5) * tremida, dy = (hash(i * 3 + Math.floor(t * 30)) - 0.5) * tremida;
      g.globalAlpha = u; g.shadowColor = fin.brilho || 'rgba(255,40,40,0.75)'; g.shadowBlur = tam * 0.35;
      g.fillStyle = fin.cor || '#ffffff'; g.fillText(ch, x + dx, y + dy + (1 - u) * tam * 0.15);
    }
    x += w;
  }
  g.restore();
  return true;
}
