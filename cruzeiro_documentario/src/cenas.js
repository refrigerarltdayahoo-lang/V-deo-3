// Cenas do documentário. Cada cena recebe (ctx, plano, tempo local, duração do plano, tempo global).
'use strict';
const CENAS = {};
const TIT = (s) => s; // títulos já vêm em maiúsculas do roteiro

function corCap(cap) {
  return { c01: COR.acc, c02: '#E6E8EC', c03: COR.zona, c04: COR.ambar, c05: COR.acc, c06: COR.zona, c07: COR.acc, c08: COR.ambar, c09: COR.acc, c10: '#E6E8EC', c11: COR.acc }[cap] || COR.acc;
}

function tituloGrande(ctx, t, sub, x, y, lt, cor, al) {
  const a = eOut(prog(lt, 0.15, 0.6));
  ctx.save(); ctx.globalAlpha = a;
  const dy = (1 - a) * 30;
  texto(ctx, t, x, y + dy, { tam: 112, peso: 900, cor: '#FFFFFF', esp: 1, al: al || 'left', sombra: 18, maxL: 1700 });
  if (sub) texto(ctx, sub, x, y + 58 + dy, { tam: 34, peso: 600, fam: 'Inter', cor: '#E4E6EA', al: al || 'left', sombra: 10 });
  const w = Math.min(larguraTexto(ctx, t, { tam: 112, peso: 900, esp: 1 }), 1700);
  ctx.fillStyle = cor || COR.acc;
  const bx = al === 'center' ? x - w / 2 : x;
  ctx.fillRect(bx, y - 118 + dy, 120 * eOut(prog(lt, 0.3, 0.5)), 8);
  ctx.restore();
}

// ------------------------------------------------------------------------------------ foto
CENAS.foto = (ctx, p, lt, D) => {
  const u = lt / D;
  if (p.grade === 'fade') {
    foto(ctx, p.img, 'glory', u, p.kb);
    ctx.save(); ctx.globalAlpha = eIO(prog(lt, 0.6, D * 0.8)); foto(ctx, p.img, 'fade', u, p.kb); ctx.restore();
  } else foto(ctx, p.img, p.grade, u, p.kb);
  degradeBaixo(ctx, 0.8, 0.5);
  if (p.texto) tituloGrande(ctx, p.texto.t, p.texto.sub, 80, H - 170, lt, p.grade === 'blue' ? COR.cru : COR.acc);
  if (p.escudo) { ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.4, 0.8)); selo(ctx, p.escudo, W - 260, H / 2 - 40, 150); ctx.restore(); }
  if (p.carimbo) {
    const tc = p.marcos && p.marcos.length ? p.marcos[0].t - p.t0 : (p.carimbo.s || 0.8);
    ctx.save(); ctx.globalAlpha = 1 - clamp((lt - D + 0.05) / 0.2);   // some logo na troca de plano, sem ficar por cima da próxima foto
    carimbo(ctx, p.carimbo.t, p.carimbo.x || W * 0.62, p.carimbo.y || H * 0.42, lt - tc, p.carimbo.cor || COR.zona, p.carimbo.tam || 150);
    ctx.restore();
  }
  const a = janela(lt, 0.5, 0.5, D, 0.3);
  if (!p.texto) legendaFoto(ctx, p.legenda, a);
  else if (p.legenda) legendaFoto(ctx, p.legenda, a * 0.0);
  creditoFoto(ctx, p.img, a);
};

// ------------------------------------------------------------------------------------ relógio
CENAS.relogio = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'night', lt / D, [0.5, 0.5, 1.15, 0.5, 0.5, 1.03]);
  ctx.fillStyle = 'rgba(5,6,9,0.45)'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2 - 40, R = 260;
  const a = eOut(prog(lt, 0, 0.6));
  ctx.save(); ctx.globalAlpha = a;
  ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  const frac = p.corre ? clamp(lt / D) : 1 - 0.25 * eIO(prog(lt, 0.3, D));
  ctx.strokeStyle = COR.acc; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
  for (let i = 0; i < 90; i += 15) {
    const ang = -Math.PI / 2 + (i / 90) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (R - 40), cy + Math.sin(ang) * (R - 40)); ctx.lineTo(cx + Math.cos(ang) * (R - 24), cy + Math.sin(ang) * (R - 24)); ctx.stroke();
  }
  if (p.corre) {
    const min = Math.floor(90 * clamp(lt / D));
    texto(ctx, `${min}'`, cx, cy + 20, { tam: 170, peso: 900, al: 'center', base: 'middle' });
  } else {
    texto(ctx, '90', cx, cy - 5, { tam: 220, peso: 900, al: 'center', base: 'middle' });
    texto(ctx, 'MINUTOS', cx, cy + 165, { tam: 44, peso: 800, al: 'center', esp: 8, cor: COR.suave });
  }
  ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.5, 0.6));
  texto(ctx, p.corre ? p.t : p.sub, cx, H - 150, { tam: 64, peso: 900, al: 'center', esp: 3, sombra: 14 });
  if (p.corre) texto(ctx, p.sub, cx, H - 95, { tam: 30, peso: 600, fam: 'Inter', al: 'center', cor: COR.suave });
  ctx.restore();
};

// ------------------------------------------------------------------------------------ número em destaque
CENAS.stat = (ctx, p, lt, D) => {
  foto(ctx, p.bg, p.grade || 'blue', lt / D, [0.5, 0.5, 1.06, 0.5, 0.5, 1.16]);
  ctx.fillStyle = 'rgba(6,7,10,0.55)'; ctx.fillRect(0, 0, W, H);
  degradeEsq(ctx, 0.9, 0.75);
  const v = parseFloat(p.valor.replace(',', '.'));
  const u = eOut(prog(lt, 0.2, 1.4));
  const s = (v * u).toFixed(1).replace('.', ',') + '%';
  ctx.save();
  ctx.globalAlpha = eOut(prog(lt, 0.1, 0.4));
  texto(ctx, s, 120, 610, { tam: 330, peso: 900, cor: '#FFFFFF', esp: -4 });
  texto(ctx, p.rotulo, 130, 712, { tam: 62, peso: 800, esp: 4, cor: '#FFFFFF' });
  ctx.fillStyle = COR.acc; ctx.fillRect(130, 300, 220 * eOut(prog(lt, 0.4, 0.6)), 10);
  const bw = 1100;
  ret(ctx, 130, 752, bw, 16, 8, 'rgba(255,255,255,0.15)');
  ret(ctx, 130, 752, bw * (v / 100) * u, 16, 8, COR.acc);
  ctx.restore();
  if (p.fonte) fonteRodape(ctx, 'Fonte: ' + p.fonte, eOut(prog(lt, 0.9, 0.5)), H - 70);
  creditoFoto(ctx, p.bg, eOut(prog(lt, 0.9, 0.5)) * 0.7);
};

// ------------------------------------------------------------------------------------ frase de impacto
CENAS.frase = (ctx, p, lt, D) => {
  foto(ctx, p.bg, p.cor === 'red' ? 'red' : p.cor === 'neutral' ? 'neutral' : 'blue', lt / D, [0.5, 0.5, 1.08, 0.5, 0.5, 1.18]);
  ctx.fillStyle = 'rgba(6,7,10,0.6)'; ctx.fillRect(0, 0, W, H);
  const n = p.linhas.length, tam = p.fino ? 120 : 170;
  p.linhas.forEach((l, i) => {
    const a = eOut(prog(lt, 0.1 + i * 0.25, 0.5));
    const y = H / 2 - (n - 1) * tam * 0.48 + i * tam * 0.96 + tam * 0.33;
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - tam * 0.9, W, tam * 1.05); ctx.clip();
    texto(ctx, l, W / 2, y + (1 - a) * tam, { tam, peso: p.fino ? 800 : 900, al: 'center', esp: 2, cor: i === n - 1 && !p.fino ? '#FFFFFF' : '#F1F1F1' });
    ctx.restore();
  });
  const w = 260 * eOut(prog(lt, 0.5, 0.5));
  ctx.fillStyle = p.cor === 'red' ? COR.zona : COR.acc;
  ctx.fillRect(W / 2 - w / 2, H / 2 + n * tam * 0.5 + 10, w, 10);
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.5, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ confronto
CENAS.confronto = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'night', lt / D, [0.5, 0.55, 1.03, 0.5, 0.5, 1.14]);
  ctx.fillStyle = 'rgba(6,7,10,0.35)'; ctx.fillRect(0, 0, W, H);
  degradeBaixo(ctx, 0.85, 0.6);
  const a = eOut(prog(lt, 0.15, 0.6));
  const cy = 470, off = 330 + (1 - a) * 200;
  ctx.save(); ctx.globalAlpha = a;
  selo(ctx, p.casa, W / 2 - off, cy, 135);
  selo(ctx, p.fora, W / 2 + off, cy, 135);
  texto(ctx, '×', W / 2, cy + 40, { tam: 150, peso: 700, al: 'center', cor: '#FFFFFF' });
  texto(ctx, TIMES[p.casa].nome.toUpperCase(), W / 2 - off, cy + 220, { tam: 56, peso: 900, al: 'center', esp: 2 });
  texto(ctx, TIMES[p.fora].nome.toUpperCase(), W / 2 + off, cy + 220, { tam: 56, peso: 900, al: 'center', esp: 2 });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.6, 0.5));
  const w = larguraTexto(ctx, p.info, { tam: 34, peso: 700, esp: 4 }) + 80;
  ret(ctx, W / 2 - w / 2, 790, w, 64, 6, 'rgba(10,12,16,0.82)');
  texto(ctx, p.info, W / 2, 834, { tam: 34, peso: 700, al: 'center', esp: 4 });
  if (p.nota) { const w2 = larguraTexto(ctx, p.nota, { tam: 32, peso: 800, esp: 3 }) + 60; ret(ctx, W / 2 - w2 / 2, 875, w2, 56, 6, COR.ambar); texto(ctx, p.nota, W / 2, 914, { tam: 32, peso: 800, al: 'center', esp: 3, cor: '#111' }); }
  ctx.restore();
  legendaFoto(ctx, p.legenda, janela(lt, 0.8, 0.5, D, 0.3) * 0);
  creditoFoto(ctx, p.bg, janela(lt, 0.8, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ quatro estádios
CENAS.quatro = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const g = 8, cw = (W - g) / 2, ch = (H - g) / 2;
  p.jogos.forEach((j, i) => {
    const x = (i % 2) * (cw + g), y = Math.floor(i / 2) * (ch + g);
    const a = eOut(prog(lt, i * 0.18, 0.5));
    ctx.save(); ctx.globalAlpha = a;
    foto(ctx, j[2], 'night', lt / D, [0.5, 0.5, 1.05, 0.5, 0.5, 1.15], [x, y, cw, ch]);
    const gr = ctx.createLinearGradient(0, y + ch * 0.45, 0, y + ch); gr.addColorStop(0, 'rgba(6,7,10,0)'); gr.addColorStop(1, 'rgba(6,7,10,0.9)');
    ctx.fillStyle = gr; ctx.fillRect(x, y + ch * 0.45, cw, ch * 0.55);
    selo(ctx, j[0], x + 80, y + ch - 85, 40); selo(ctx, j[1], x + 180, y + ch - 85, 40);
    texto(ctx, `${TIMES[j[0]].nome.toUpperCase()} × ${TIMES[j[1]].nome.toUpperCase()}`, x + 240, y + ch - 92, { tam: 44, peso: 900, esp: 1 });
    texto(ctx, j[3], x + 242, y + ch - 52, { tam: 26, peso: 700, cor: COR.suave, esp: 4 });
    ctx.restore();
  });
  const a = eOut(prog(lt, 0.8, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  ret(ctx, W / 2 - 190, H / 2 - 42, 380, 84, 8, COR.ambar);
  texto(ctx, '21h30 · AO MESMO TEMPO', W / 2, H / 2 + 14, { tam: 38, peso: 900, al: 'center', cor: '#111', esp: 1 });
  ctx.restore();
};

// ------------------------------------------------------------------------------------ tela dividida
CENAS.duas = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const u = lt / D, s = eOut(prog(lt, 0, 0.7));
  const meio = W / 2;
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(meio + 80, 0); ctx.lineTo(meio - 80, H); ctx.lineTo(0, H); ctx.closePath(); ctx.clip();
  foto(ctx, p.a[0], 'red', u, [0.5, 0.5, 1.05, 0.45, 0.5, 1.14], [-(1 - s) * 200, 0, W * 0.6, H]);
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(meio + 80, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(meio - 80, H); ctx.closePath(); ctx.clip();
  foto(ctx, p.a ? p.b[0] : '', p.b[1] === 'GRE' ? 'blue' : 'night', u, [0.5, 0.5, 1.05, 0.55, 0.5, 1.14], [W * 0.4 + (1 - s) * 200, 0, W * 0.6, H]);
  ctx.restore();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(meio + 80, 0); ctx.lineTo(meio - 80, H); ctx.stroke();
  degradeBaixo(ctx, 0.75, 0.45);
  const a = eOut(prog(lt, 0.3, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  selo(ctx, p.a[1], 330, 420, 120); selo(ctx, p.b[1], W - 330, 420, 120);
  texto(ctx, p.a[2], 330, 610, { tam: 40, peso: 800, al: 'center', esp: 4, sombra: 10 });
  texto(ctx, p.b[2], W - 330, 610, { tam: 40, peso: 800, al: 'center', esp: 4, sombra: 10 });
  if (p.desce) {
    ctx.fillStyle = COR.acc;
    [330, W - 330].forEach((x) => { const dy = 20 * Math.sin(lt * 3); ctx.beginPath(); ctx.moveTo(x - 34, 660 + dy); ctx.lineTo(x + 34, 660 + dy); ctx.lineTo(x, 710 + dy); ctx.fill(); });
  }
  ctx.restore();
  const b = eBack(prog(lt, 0.7, 0.5));
  ctx.save(); ctx.translate(W / 2, H - 200); ctx.scale(b, b);
  const w = larguraTexto(ctx, p.destaque, { tam: 76, peso: 900, esp: 3 }) + 90;
  ret(ctx, -w / 2, -64, w, 108, 8, '#FFFFFF');
  texto(ctx, p.destaque, 0, 16, { tam: 76, peso: 900, al: 'center', esp: 3, cor: '#111' });
  ctx.restore();
  const c1 = (window.TL.creditos || {})[p.a[0]], c2 = (window.TL.creditos || {})[p.b[0]];
  if (c1 && c2) {
    const s1 = `Fotos: ${c1.autor.slice(0, 40)} (${c1.licenca}); ${c2.autor.slice(0, 40)} (${c2.licenca}) · Wikimedia Commons`;
    ctx.save(); ctx.globalAlpha = 0.8 * janela(lt, 0.6, 0.5, D, 0.3);
    texto(ctx, s1, W - 40, H - 28, { tam: 17, peso: 500, fam: 'Inter', cor: '#D9DDE3', al: 'right', sombra: 6 });
    ctx.restore();
  }
};

// ------------------------------------------------------------------------------------ pergunta / título
CENAS.pergunta = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'night', lt / D, [0.5, 0.5, 1.0, 0.5, 0.5, 1.18]);
  ctx.fillStyle = 'rgba(5,6,9,0.45)'; ctx.fillRect(0, 0, W, H);
  const tTit = p.titulo ? D - 4.3 : 1e9;
  const aQ = Math.min(eOut(prog(lt, 0.1, 0.5)), 1 - eIn(prog(lt, tTit - 0.5, 0.5)));
  if (aQ > 0) {
    ctx.save(); ctx.globalAlpha = aQ;
    const pal = p.t.split(' ');
    const ls = []; let at = '';
    for (const w of pal) { const tt = at ? at + ' ' + w : w; if (larguraTexto(ctx, tt, { tam: 120, peso: 900, esp: 1 }) > 1500 && at) { ls.push(at); at = w; } else at = tt; }
    ls.push(at);
    let k = 0;
    ls.forEach((l, i) => {
      const y = H / 2 - (ls.length - 1) * 62 + i * 124 + 40;
      const ws = l.split(' ');
      let x = W / 2 - larguraTexto(ctx, l, { tam: 120, peso: 900, esp: 1 }) / 2;
      ws.forEach((w) => {
        const a = eOut(prog(lt, 0.15 + k * 0.09, 0.35)); k++;
        ctx.save(); ctx.globalAlpha = aQ * a;
        texto(ctx, w, x, y + (1 - a) * 20, { tam: 120, peso: 900, esp: 1, sombra: 16 });
        ctx.restore();
        x += larguraTexto(ctx, w + ' ', { tam: 120, peso: 900, esp: 1 });
      });
    });
    if (p.escudo) selo(ctx, p.escudo, W / 2, 210, 90);
    ctx.restore();
  }
  if (p.titulo && lt > tTit) {
    const l2 = lt - tTit;
    ctx.fillStyle = `rgba(5,6,9,${0.55 * eOut(prog(l2, 0, 0.6))})`; ctx.fillRect(0, 0, W, H);
    const a = eOut(prog(l2, 0.1, 0.6));
    ctx.save(); ctx.globalAlpha = a;
    texto(ctx, p.titulo[0], W / 2, H / 2 + 10 + (1 - a) * 30, { tam: 220, peso: 900, al: 'center', esp: 4, sombra: 20 });
    texto(ctx, p.titulo[1], W / 2, H / 2 + 110 + (1 - a) * 30, { tam: 70, peso: 800, al: 'center', esp: 22, cor: '#F2F2F2' });
    ctx.fillStyle = COR.acc; const w = 420 * eOut(prog(l2, 0.4, 0.6)); ctx.fillRect(W / 2 - w / 2, H / 2 - 210, w, 12);
    if (p.titulo[2]) texto(ctx, p.titulo[2], W / 2, H / 2 + 200, { tam: 30, peso: 700, al: 'center', esp: 6, cor: COR.suave });
    ctx.restore();
  }
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.5, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ cartela de capítulo
CENAS.capitulo = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const cor = corCap(p.cap);
  ctx.save(); ctx.globalAlpha = 0.08; ctx.strokeStyle = cor; ctx.lineWidth = 2;
  for (let i = -20; i < 40; i++) { const x = i * 80 + (lt * 40) % 80; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 600, H); ctx.stroke(); }
  ctx.restore();
  const a = eOut(prog(lt, 0.05, 0.5)), b = 1;
  ctx.save(); ctx.globalAlpha = a * b;
  const n = String(p.n).padStart(2, '0');
  ctx.lineWidth = 4; ctx.strokeStyle = cor;
  fonte(ctx, 900, 420); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.strokeText(n, 150 + (1 - a) * -60, 700);
  texto(ctx, 'CAPÍTULO ' + p.n, 160, 300, { tam: 40, peso: 800, esp: 10, cor });
  const ls = [];
  const ws = p.titulo.toUpperCase().split(' '); let at = '';
  for (const w of ws) { const tt = at ? at + ' ' + w : w; if (larguraTexto(ctx, tt, { tam: 128, peso: 900 }) > 1100 && at) { ls.push(at); at = w; } else at = tt; }
  ls.push(at);
  ls.forEach((l, i) => texto(ctx, l, 700 + (1 - a) * 80, 520 + i * 125 - (ls.length - 1) * 62, { tam: 128, peso: 900, esp: 1 }));
  const yBarra = Math.min(330, 520 - (ls.length - 1) * 62 - 150);  // a barra fica acima da 1ª linha do título
  ctx.fillStyle = cor; ctx.fillRect(700, yBarra, 300 * eOut(prog(lt, 0.3, 0.6)), 10);
  ctx.restore();
  // barras de progresso dos capítulos
  ctx.save(); ctx.globalAlpha = a * b * 0.9;
  for (let i = 0; i < (window.TL.ncap || 11); i++) { ret(ctx, 160 + i * 64, 880, 52, 8, 4, i < p.n ? cor : 'rgba(255,255,255,0.15)'); }
  ctx.restore();
};

// ------------------------------------------------------------------------------------ linha do tempo histórica
const MARCOS_HIST = [
  { ano: '2016', t: 'PRIMEIRO REBAIXAMENTO', s: 'da história do clube', cor: COR.zona, seta: -1 },
  { ano: '2017', t: 'VOLTA À SÉRIE A', s: 'acesso na Série B', cor: COR.verde, seta: 1 },
  { ano: '2025', t: 'ESCAPA NA ÚLTIMA RODADA', s: '3 × 1 no Bragantino', cor: COR.ambar, seta: 0 },
  { ano: '2026', t: 'DE NOVO NA BEIRA DO ABISMO', s: '41 pontos · 17º lugar', cor: COR.acc, seta: -1 },
];
CENAS.linha_tempo = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'neutral', lt / D, [0.5, 0.5, 1.05, 0.5, 0.5, 1.12]);
  ctx.fillStyle = 'rgba(6,7,10,0.62)'; ctx.fillRect(0, 0, W, H);
  const n = p.foco === 0 ? 1 : p.foco === 1 ? 2 : 4;
  const x0 = 330, x1 = W - 330, y = 520;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0 - 80, y); ctx.lineTo(x1 + 80, y); ctx.stroke();
  MARCOS_HIST.forEach((m, i) => {
    const x = x0 + i * (x1 - x0) / 3;
    const antigo = (p.foco === 1 && i === 0) || (p.foco === 2 && i < 2);
    const intro = antigo ? 1 : eOut(prog(lt, 0.2 + (i - (p.foco === 2 ? 2 : p.foco)) * 0.9, 0.6));
    if (i >= n) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.save(); ctx.globalAlpha = intro * (antigo ? 0.55 : 1);
    ctx.fillStyle = m.cor; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
    texto(ctx, m.ano, x, y - 70, { tam: 96, peso: 900, al: 'center' });
    texto(ctx, m.t, x, y + 90, { tam: 40, peso: 800, al: 'center', esp: 1, maxL: 380 });
    texto(ctx, m.s, x, y + 135, { tam: 28, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
    if (m.seta) { ctx.fillStyle = m.cor; const sy = y - 190; ctx.beginPath(); if (m.seta < 0) { ctx.moveTo(x - 26, sy - 20); ctx.lineTo(x + 26, sy - 20); ctx.lineTo(x, sy + 16); } else { ctx.moveTo(x - 26, sy + 16); ctx.lineTo(x + 26, sy + 16); ctx.lineTo(x, sy - 20); } ctx.fill(); }
    ctx.restore();
  });
  if (p.legenda) legendaFoto(ctx, p.legenda, janela(lt, 0.8, 0.5, D, 0.3));
  creditoFoto(ctx, p.bg, janela(lt, 0.8, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ números grandes
CENAS.numeros = (ctx, p, lt, D) => {
  foto(ctx, p.bg, p.cor === 'red' ? 'red' : 'blue', lt / D, [0.5, 0.5, 1.04, 0.5, 0.5, 1.14]);
  ctx.fillStyle = 'rgba(6,7,10,0.66)'; ctx.fillRect(0, 0, W, H);
  const cor = p.cor === 'red' ? COR.zona : COR.acc;
  const n = p.itens.length, larg = Math.min(420, (W - 240) / n);
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0, 0.4));
  texto(ctx, p.titulo, W / 2, 300, { tam: 44, peso: 800, al: 'center', esp: 8, cor: COR.suave });
  ctx.restore();
  p.itens.forEach((it, i) => {
    const x = W / 2 + (i - (n - 1) / 2) * larg;
    const a = eOut(prog(lt, 0.25 + i * 0.3, 0.5));
    ctx.save(); ctx.globalAlpha = a;
    let v = it[0];
    const num = parseInt(v.replace('−', '-'), 10);
    if (!isNaN(num) && /^[−-]?\d+$/.test(v) && Math.abs(num) < 1000) {
      const k = Math.round(num * eOut(prog(lt, 0.25 + i * 0.3, 0.9)));
      v = (k < 0 ? '−' : '') + Math.abs(k);
    }
    texto(ctx, v, x, 600 + (1 - a) * 30, { tam: 210, peso: 900, al: 'center' });
    ctx.fillStyle = cor; ctx.fillRect(x - 50, 640, 100, 8);
    texto(ctx, it[1], x, 710, { tam: 40, peso: 800, al: 'center', esp: 4, maxL: larg - 30 });
    ctx.restore();
  });
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.5, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ resultado + manchete
CENAS.resultado = (ctx, p, lt, D) => {
  foto(ctx, p.bg, p.cor === 'neutral' ? 'neutral' : p.cor === 'red' ? 'red' : 'blue', lt / D, [0.5, 0.5, 1.05, 0.5, 0.5, 1.14]);
  ctx.fillStyle = 'rgba(6,7,10,0.62)'; ctx.fillRect(0, 0, W, H);
  const temM = !!p.manchete;
  const cy = temM ? 360 : 470;
  const a = eOut(prog(lt, 0.1, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  ret(ctx, W / 2 - 760, cy - 130, 1520, 260, 14, 'rgba(14,16,21,0.9)');
  ctx.fillStyle = COR.linha; ctx.fillRect(W / 2 - 760, cy + 130, 1520, 2);
  selo(ctx, p.casa, W / 2 - 640, cy, 80); selo(ctx, p.fora, W / 2 + 640, cy, 80);
  texto(ctx, TIMES[p.casa].nome.toUpperCase(), W / 2 - 545, cy + 20, { tam: 60, peso: 900, maxL: 300 });
  texto(ctx, TIMES[p.fora].nome.toUpperCase(), W / 2 + 545, cy + 20, { tam: 60, peso: 900, al: 'right', maxL: 300 });
  const tg = p.marcos && p.marcos.length ? p.marcos[0].t - p.t0 : 0.4;  // placar só aparece quando a fala chega nele
  const ga = Math.round(p.gc * eOut(prog(lt, tg, 0.8))), gb = Math.round(p.gf * eOut(prog(lt, tg, 1.0)));
  texto(ctx, lt < tg ? '–  ×  –' : `${ga} × ${gb}`, W / 2, cy + 52, { tam: 160, peso: 900, al: 'center' });
  texto(ctx, p.info, W / 2, cy + 180, { tam: 30, peso: 700, al: 'center', esp: 4, cor: COR.suave });
  ctx.restore();
  if (p.selo) {
    const b = eBack(prog(lt, Math.max(1.2, tg + 0.9), 0.5));
    ctx.save(); ctx.translate(W / 2, cy + 290); ctx.scale(b, b);
    const w = larguraTexto(ctx, p.selo, { tam: 46, peso: 900, esp: 4 }) + 70;
    ret(ctx, -w / 2, -42, w, 74, 8, p.seloCor || COR.acc);
    texto(ctx, p.selo, 0, 13, { tam: 46, peso: 900, al: 'center', esp: 4, cor: p.seloCor === COR.ambar ? '#111' : '#FFF' });
    ctx.restore();
  }
  if (temM) {
    const b = eOut(prog(lt, 1.1, 0.6));
    ctx.save(); ctx.globalAlpha = b; ctx.translate(0, (1 - b) * 40);
    const x = W / 2 - 700, y = 640, w = 1400;
    const ls = linhas(ctx, '“' + p.manchete.t + '”', w - 120, { tam: 42, peso: 700, fam: 'Inter' });
    const h = 80 + ls.length * 56 + 50;
    ctx.save(); ctx.rotate(-0.008);
    ret(ctx, x, y, w, h, 4, '#EEE9DF');
    ctx.fillStyle = '#C9C2B4'; ctx.fillRect(x + 40, y + 34, 140, 6);
    ls.forEach((l, i) => texto(ctx, l, x + 60, y + 100 + i * 56, { tam: 42, peso: 700, fam: 'Inter', cor: '#16181C' }));
    texto(ctx, p.manchete.fonte, x + 60, y + h - 30, { tam: 22, peso: 600, fam: 'Inter', cor: '#5A5F69' });
    ctx.restore(); ctx.restore();
  }
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.5, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ cronômetro
CENAS.cronometro = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'neutral', lt / D, [0.5, 0.5, 1.1, 0.5, 0.5, 1.2]);
  ctx.fillStyle = 'rgba(6,7,10,0.7)'; ctx.fillRect(0, 0, W, H);
  const s = Math.min(p.valor, Math.floor(p.valor * eOut(prog(lt, 0.2, 1.2))));
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0, 0.3));
  texto(ctx, `0:${String(s).padStart(2, '0')}`, W / 2, 620, { tam: 360, peso: 900, al: 'center', cor: '#FFFFFF' });
  texto(ctx, p.rotulo, W / 2, 740, { tam: 44, peso: 800, al: 'center', esp: 5, cor: COR.suave, maxL: 1600 });
  ctx.fillStyle = COR.zona; ctx.fillRect(W / 2 - 120, 290, 240 * eOut(prog(lt, 1.2, 0.4)), 10);
  ctx.restore();
};

// ------------------------------------------------------------------------------------ subida do Cruzeiro
CENAS.subida = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'blue', lt / D, [0.5, 0.5, 1.04, 0.5, 0.5, 1.12]);
  ctx.fillStyle = 'rgba(6,7,10,0.68)'; ctx.fillRect(0, 0, W, H);
  texto(ctx, p.rotulo, W / 2, 200, { tam: 46, peso: 800, al: 'center', esp: 8, cor: COR.suave });
  const ax = 430, ay = 760, bx = 1490, by = 400;
  const k = p.ritmo || 1;   // ritmo < 1: a subida inteira cabe num plano curto (recapitulação)
  const u = eIO(prog(lt, 0.8 * k, 1.6 * k));
  ctx.strokeStyle = COR.cru; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath();
  for (let k = 0; k <= 40 * u; k++) { const s = k / 40; const x = lerp(ax, bx, s), y = lerp(ay, by, s * s * (3 - 2 * s)); if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke();
  const bloco = (x, y, d, a, forte) => {
    ctx.save(); ctx.globalAlpha = a;
    ret(ctx, x - 230, y - 120, 460, 240, 12, forte ? 'rgba(30,86,181,0.9)' : 'rgba(20,23,29,0.92)');
    texto(ctx, d[0], x, y + 42, { tam: 120, peso: 900, al: 'center' });
    texto(ctx, d[1], x, y + 95, { tam: 38, peso: 800, al: 'center', esp: 3 });
    texto(ctx, d[2], x, y - 80, { tam: 28, peso: 700, al: 'center', esp: 5, cor: forte ? '#DDE6F7' : COR.suave });
    ctx.restore();
  };
  bloco(ax, ay, p.de, eOut(prog(lt, 0.1 * k, 0.5 * k)), false);
  bloco(bx, by, p.para, eOut(prog(lt, 2.0 * k, 0.6 * k)), true);
};

// ------------------------------------------------------------------------------------ sequência de vitórias
CENAS.sequencia = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'blue', lt / D, [0.5, 0.5, 1.04, 0.5, 0.5, 1.14]);
  ctx.fillStyle = 'rgba(6,7,10,0.62)'; ctx.fillRect(0, 0, W, H);
  const s = 170, g = 26, x0 = W / 2 - (p.n * s + (p.n - 1) * g) / 2;
  for (let i = 0; i < p.n; i++) {
    const a = eBack(prog(lt, 0.2 + i * 0.22, 0.4));
    ctx.save(); ctx.translate(x0 + i * (s + g) + s / 2, 470); ctx.scale(a, a);
    ret(ctx, -s / 2, -s / 2, s, s, 16, COR.cru);
    texto(ctx, 'V', 0, 40, { tam: 120, peso: 900, al: 'center' });
    ctx.restore();
  }
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.8, 0.5));
  texto(ctx, `${p.n} ${p.rotulo}`, W / 2, 720, { tam: 96, peso: 900, al: 'center', esp: 2 });
  texto(ctx, p.sub, W / 2, 780, { tam: 34, peso: 500, fam: 'Inter', al: 'center', cor: '#D6DDEA' });
  ctx.restore();
};

// ------------------------------------------------------------------------------------ campanha em casa
CENAS.campanha = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'blue', lt / D, [0.5, 0.5, 1.04, 0.5, 0.5, 1.14]);
  ctx.fillStyle = 'rgba(6,7,10,0.66)'; ctx.fillRect(0, 0, W, H);
  texto(ctx, p.rotulo, W / 2, 230, { tam: 46, peso: 800, al: 'center', esp: 6, cor: COR.suave });
  const tot = p.v + p.e + p.d, s = 120, g = 14, cols = 9;
  const x0 = W / 2 - (cols * s + (cols - 1) * g) / 2;
  for (let i = 0; i < tot; i++) {
    const tipo = i < p.v ? 'V' : i < p.v + p.e ? 'E' : 'D';
    const cor = tipo === 'V' ? COR.cru : tipo === 'E' ? '#59606C' : '#9E2A2A';
    const a = eOut(prog(lt, 0.2 + i * 0.07, 0.3));
    const x = x0 + (i % cols) * (s + g), y = 310 + Math.floor(i / cols) * (s + g);
    ctx.save(); ctx.globalAlpha = a; ret(ctx, x, y, s, s, 10, cor); texto(ctx, tipo, x + s / 2, y + s / 2 + 22, { tam: 64, peso: 900, al: 'center' }); ctx.restore();
  }
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.6, 0.5));
  [[`${p.v} VITÓRIAS`, COR.cru], [`${p.e} EMPATES`, '#8A919D'], [`${p.d} DERROTAS`, '#C24646']].forEach((it, i) => texto(ctx, it[0], W / 2 + (i - 1) * 420, 720, { tam: 64, peso: 900, al: 'center', cor: i === 0 ? '#FFFFFF' : '#D5D9E0' }));
  ctx.restore();
};

// ------------------------------------------------------------------------------------ equação
CENAS.equacao = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const xs = [380, 960, 1540];
  const pecas = [p.partes[0], p.partes[1], [p.resultado, 'INT']];
  pecas.forEach((pc, i) => {
    const a = eBack(prog(lt, 0.2 + i * 0.7, 0.5));
    ctx.save(); ctx.translate(xs[i], 470); ctx.scale(a, a);
    ret(ctx, -250, -210, 500, 420, 18, i === 2 ? 'rgba(47,191,113,0.16)' : COR.painel);
    ctx.lineWidth = 3; ctx.strokeStyle = i === 2 ? COR.verde : COR.linha; ctx.stroke();
    selo(ctx, pc[1], 0, -60, 90);
    texto(ctx, pc[0], 0, 120, { tam: 54, peso: 900, al: 'center', esp: 1, maxL: 450, cor: i === 2 ? COR.verde : '#FFFFFF' });
    ctx.restore();
  });
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.6, 0.3)); texto(ctx, '+', 670, 500, { tam: 120, peso: 900, al: 'center', cor: COR.suave }); ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.3, 0.3)); texto(ctx, '=', 1250, 500, { tam: 120, peso: 900, al: 'center', cor: COR.suave }); ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 2.0, 0.5));
  texto(ctx, 'Não importa o que aconteça na Arena do Grêmio · ' + p.nota, W / 2, 800, { tam: 28, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
  ctx.restore();
};

// ------------------------------------------------------------------------------------ chaves (lista)
CENAS.chaves = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'night', lt / D, [0.5, 0.5, 1.04, 0.5, 0.5, 1.12]);
  ctx.fillStyle = 'rgba(6,7,10,0.7)'; ctx.fillRect(0, 0, W, H);
  texto(ctx, p.titulo, 160, 250, { tam: 54, peso: 900, esp: 6, cor: '#FFFFFF' });
  ctx.fillStyle = COR.acc; ctx.fillRect(160, 280, 160, 8);
  const n = p.itens.length, passo = Math.max(0.6, (D - 1.2) / (n + 0.5));
  p.itens.forEach((it, i) => {
    const a = eOut(prog(lt, 0.4 + i * passo, 0.45));
    const y = 400 + i * 140;
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * -60, 0);
    ret(ctx, 160, y - 70, 1500, 110, 10, 'rgba(20,23,29,0.88)');
    ret(ctx, 160, y - 70, 12, 110, [10, 0, 0, 10], COR.acc);
    texto(ctx, String(i + 1).padStart(2, '0'), 230, y + 6, { tam: 60, peso: 900, cor: COR.acc });
    texto(ctx, it, 340, y + 6, { tam: 60, peso: 800, esp: 2 });
    ctx.restore();
  });
};

// ------------------------------------------------------------------------------------ barras de probabilidade
CENAS.barras = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  texto(ctx, p.titulo, 160, 230, { tam: 54, peso: 900, esp: 6 });
  ctx.fillStyle = COR.ambar; ctx.fillRect(160, 258, 140, 8);
  p.itens.forEach((it, i) => {
    const y = 380 + i * 190, a = eOut(prog(lt, 0.2 + i * 0.35, 0.5));
    const foco = i === p.foco;
    ctx.save(); ctx.globalAlpha = a * (foco || lt < 2.2 ? 1 : 0.5);
    if (it[2] === 'DUO') { selo(ctx, 'INT', 210, y + 30, 46); selo(ctx, 'GRE', 290, y + 30, 46); } else selo(ctx, it[2], 230, y + 30, 50);
    texto(ctx, it[0], 360, y + 12, { tam: 46, peso: 800, esp: 3 });
    const bw = 1150 * (it[1] / 100) * eOut(prog(lt, 0.3 + i * 0.35, 1.0));
    ret(ctx, 360, y + 36, 1150, 34, 6, 'rgba(255,255,255,0.08)');
    ret(ctx, 360, y + 36, bw, 34, 6, it[2] === 'GRE' ? COR.gre : it[2] === 'DUO' ? COR.ambar : COR.acc);
    const v = (it[1] * eOut(prog(lt, 0.3 + i * 0.35, 1.0))).toFixed(1).replace('.', ',') + '%';
    texto(ctx, v, 1560, y + 70, { tam: 96, peso: 900, al: 'left' });
    ctx.restore();
  });
  fonteRodape(ctx, 'Fonte: ' + p.fonte, eOut(prog(lt, 1.0, 0.5)), H - 60);
};

// ------------------------------------------------------------------------------------ saldos
CENAS.saldos = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  texto(ctx, 'SALDO DE GOLS ANTES DA ÚLTIMA RODADA', 160, 220, { tam: 50, peso: 900, esp: 5 });
  const zx = 1320, esc = 50;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(zx, 300); ctx.lineTo(zx, 300 + 5 * 130); ctx.stroke();
  texto(ctx, '0', zx, 290, { tam: 34, peso: 800, al: 'center', cor: COR.suave });
  p.itens.forEach((it, i) => {
    const y = 340 + i * 130, a = eOut(prog(lt, 0.15 + i * 0.15, 0.5)), foco = it[0] === p.foco;
    ctx.save(); ctx.globalAlpha = a * (foco ? 1 : 0.75);
    selo(ctx, it[0], 230, y + 20, 44);
    texto(ctx, TIMES[it[0]].nome.toUpperCase(), 300, y + 36, { tam: 48, peso: 800 });
    const w = Math.abs(it[1]) * esc * eOut(prog(lt, 0.3 + i * 0.15, 0.8));
    if (it[1] < 0) ret(ctx, zx - w, y - 6, w, 52, 6, '#B33B3B');
    texto(ctx, it[1] === 0 ? '0' : '−' + Math.abs(it[1]), it[1] < 0 ? zx - w - 20 : zx + 30, y + 38, { tam: 54, peso: 900, al: it[1] < 0 ? 'right' : 'left', cor: foco ? COR.verde : '#FFFFFF' });
    if (foco) { ctx.strokeStyle = COR.verde; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(170, y - 34, 1540, 108, 10); ctx.stroke(); }
    ctx.restore();
  });
};
