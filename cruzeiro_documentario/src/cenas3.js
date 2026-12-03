// Cenas do documentário do Cruzeiro: grade de resultados, ranking, transferência, faixas, contrato,
// medidores, placar da virada, eliminação, motivos, citação, ficha, clube, título, chamada e encerramento.
'use strict';

// tempo local (s) do marco i, preso a uma fala pelo roteiro; se não houver, o padrão
function marcoT(p, i, padrao) {
  return p.marcos && p.marcos[i] ? p.marcos[i].t - p.t0 : padrao;
}

function carimbo(ctx, s, x, y, lt, cor, tam) {
  if (lt < 0) return;
  const u = prog(lt, 0, 0.28);
  const esc = 1 + 1.2 * (1 - eOut(u));
  ctx.save(); ctx.globalAlpha *= Math.min(1, u * 2) * 0.96;
  ctx.translate(x, y); ctx.rotate(-0.11); ctx.scale(esc, esc);
  const w = larguraTexto(ctx, s, { tam, peso: 900, esp: 6 }) + tam * 0.6, h = tam * 1.12;
  ctx.fillStyle = 'rgba(8,9,12,0.55)'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, tam * 0.08); ctx.fill();
  ctx.lineWidth = tam * 0.07; ctx.strokeStyle = cor; ctx.stroke();
  ctx.lineWidth = tam * 0.025; ctx.beginPath(); ctx.roundRect(-w / 2 + tam * 0.1, -h / 2 + tam * 0.1, w - tam * 0.2, h - tam * 0.2, tam * 0.05); ctx.stroke();
  texto(ctx, s, 0, tam * 0.36, { tam, peso: 900, al: 'center', esp: 6, cor });
  ctx.restore();
}

function fotoCirculo(ctx, nome, x, y, r, grade, u, kb, borda) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  foto(ctx, nome, grade || 'natural', u, kb || [0.5, 0.4, 1.0, 0.5, 0.4, 1.06], [x - r, y - r, 2 * r, 2 * r]);
  ctx.restore();
  ctx.save(); ctx.lineWidth = 8; ctx.strokeStyle = borda || COR.acc; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}

function fundoFoto(ctx, p, lt, D, grade, escuro) {
  if (p.bg) foto(ctx, p.bg, grade, lt / D, p.kb || [0.5, 0.5, 1.04, 0.5, 0.5, 1.13]);
  else { ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H); }
  ctx.fillStyle = `rgba(6,7,10,${escuro})`; ctx.fillRect(0, 0, W, H);
}

function brilhoAzul(ctx, x, y, r, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(47,116,232,${0.55 * a})`); g.addColorStop(0.5, `rgba(30,86,181,${0.22 * a})`); g.addColorStop(1, 'rgba(30,86,181,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

const fmtNum = (v, dec) => v.toFixed(dec || 0).replace('.', ',');

function chip(ctx, s, x, y, o = {}) {
  const tam = o.tam || 30;
  const w = larguraTexto(ctx, s, { tam, peso: 900, esp: 3 }) + tam * 1.3;
  const x0 = o.al === 'center' ? x - w / 2 : o.al === 'right' ? x - w : x;
  ret(ctx, x0, y - tam * 0.95, w, tam * 1.35, 6, o.fundo || COR.acc);
  texto(ctx, s, x0 + w / 2, y + tam * 0.1, { tam, peso: 900, al: 'center', esp: 3, cor: o.cor || '#FFFFFF' });
  return w;
}

// ------------------------------------------------------------------------------------ grade de resultados
// seq: "EEDDED" (V/E/D por jogo); ja: quantos já aparecem prontos; base: pontos que vêm de antes
CENAS.grade = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, p.grade || 'night', 0.72);
  const seq = p.seq.split(''), n = seq.length, ja = p.ja || 0;
  const cols = p.cols || Math.min(n, 11);
  const s = p.tam || Math.min(132, (W - 300 - (cols - 1) * 16) / cols), g = Math.max(12, s * 0.12);
  const nl = Math.ceil(n / cols);
  const x0 = W / 2 - (cols * s + (cols - 1) * g) / 2;
  const y0 = 500 - (nl * s + (nl - 1) * (g + 26)) / 2;
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0, 0.4));
  texto(ctx, p.titulo, W / 2, y0 - (p.sub ? 110 : 70), { tam: 52, peso: 900, al: 'center', esp: 6, maxL: 1700 });
  if (p.sub) texto(ctx, p.sub, W / 2, y0 - 58, { tam: 28, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
  ctx.restore();
  const t0 = marcoT(p, 0, 0.5);
  const passo = p.passo || Math.min(0.3, (D * 0.5) / Math.max(1, n - ja));
  let pts = 0, v = 0, e = 0, d = 0, ultimo = -1;
  for (let i = 0; i < n; i++) {
    const ti = i < ja ? -9 : t0 + (i - ja) * passo;
    const x = x0 + (i % cols) * (s + g), y = y0 + Math.floor(i / cols) * (s + g + 26);
    ret(ctx, x, y, s, s, s * 0.1, 'rgba(255,255,255,0.06)');
    if (p.rod) texto(ctx, (p.rod + i) + 'ª', x + s / 2, y + s + 30, { tam: 22, peso: 700, al: 'center', cor: COR.apagado });
    if (lt < ti) continue;
    const r = seq[i];
    if (r === 'V') { pts += 3; v++; } else if (r === 'E') { pts += 1; e++; } else d++;
    ultimo = i;
    const a = i < ja ? 1 : eBack(prog(lt, ti, 0.35));
    const cor = r === 'V' ? COR.vitoria : r === 'E' ? COR.empate : COR.derrota;
    ctx.save(); ctx.translate(x + s / 2, y + s / 2); ctx.scale(a, a);
    ret(ctx, -s / 2, -s / 2, s, s, s * 0.1, cor);
    texto(ctx, r, 0, s * 0.2, { tam: s * 0.56, peso: 900, al: 'center' });
    ctx.restore();
  }
  const yb = y0 + nl * (s + g + 26) + 70;
  const tot = (p.base || 0) + pts;
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, t0, 0.4));
  texto(ctx, String(tot), W / 2 - 20, yb + 70, { tam: 150, peso: 900, al: 'right', cor: '#FFFFFF' });
  texto(ctx, 'PONTOS', W / 2 + 10, yb + 20, { tam: 46, peso: 900, esp: 6 });
  const res = `${v} V · ${e} E · ${d} D`;
  texto(ctx, p.base ? `${res} NESSE TRECHO` : res, W / 2 + 12, yb + 68, { tam: 34, peso: 700, esp: 3, cor: COR.suave });
  ctx.restore();
  if (p.nota && ultimo === n - 1) {
    const b = eBack(prog(lt, t0 + (n - ja) * passo + 0.3, 0.45));
    ctx.save(); ctx.translate(W / 2, yb + 165); ctx.scale(b, b);
    chip(ctx, p.nota, 0, 0, { tam: 36, al: 'center', fundo: p.notaCor || COR.acc, cor: p.notaCor === COR.ambar ? '#111' : '#FFF' });
    ctx.restore();
  }
  creditoFoto(ctx, p.bg, 0.5 * janela(lt, 0.5, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ ranking em barras
// itens: {r: rótulo, s: linha menor, v: valor, c: sigla do clube, foco, tag, tagCor, m: marco em que aparece}
CENAS.ranking = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, p.grade || 'night', p.bg ? 0.8 : 0);
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0, 0.4));
  texto(ctx, p.titulo, 150, 190, { tam: 54, peso: 900, esp: 5, maxL: 1600 });
  ctx.fillStyle = COR.acc; ctx.fillRect(150, 216, 150 * eOut(prog(lt, 0.2, 0.5)), 8);
  if (p.sub) texto(ctx, p.sub, 150, 268, { tam: 28, peso: 500, fam: 'Inter', cor: COR.suave });
  ctx.restore();
  const n = p.itens.length;
  const top = p.sub ? 330 : 300, base = p.projecao || p.fonte ? 940 : 990;
  const rh = Math.min(150, (base - top) / n);
  const max = p.max || Math.max(...p.itens.map((i) => i.v));
  const bx = 820, temTag = p.itens.some((x) => x.tag), bw = temTag ? 600 : 760;
  const tagEmbaixo = temTag && rh >= 120;   // com linhas altas a etiqueta vai sob a barra; senão, ao lado do número
  p.itens.forEach((it, i) => {
    const ti = it.m != null ? marcoT(p, it.m, 0.3) : (p.passo != null ? 0.3 + i * p.passo : 0.25 + i * Math.min(0.35, D * 0.4 / n));
    if (lt < ti) return;
    const a = eOut(prog(lt, ti, 0.45)), cy = top + i * rh + rh / 2;
    const temFoco = p.itens.some((x) => x.foco);
    ctx.save(); ctx.globalAlpha = a * (temFoco && !it.foco && lt > (p.apaga || 1e9) ? 0.45 : 1); ctx.translate((1 - a) * -40, 0);
    if (it.foco) { ret(ctx, 130, cy - rh / 2 + 6, 1660, rh - 12, 10, 'rgba(47,116,232,0.13)'); ctx.strokeStyle = COR.acc; ctx.lineWidth = 3; ctx.stroke(); }
    if (p.pos) texto(ctx, (it.pos || (i + 1)) + 'º', 200, cy + 18, { tam: 50, peso: 900, al: 'right', cor: it.foco ? COR.accClaro : COR.suave });
    if (it.c) selo(ctx, it.c, p.pos ? 268 : 210, cy, Math.min(46, rh * 0.36));
    const xt = p.pos ? 330 : 275;
    texto(ctx, it.r, xt, cy + (it.s ? 4 : 16), { tam: Math.min(46, rh * 0.36), peso: 900, esp: 1, maxL: bx - xt - 30 });
    if (it.s) texto(ctx, it.s, xt, cy + 38, { tam: 24, peso: 500, fam: 'Inter', cor: COR.suave, maxL: bx - xt - 30 });
    const u = eOut(prog(lt, ti + 0.1, 0.9));
    const corBarra = it.foco ? COR.acc : it.cor || '#6B7382';
    ret(ctx, bx, cy - 17, bw, 34, 6, 'rgba(255,255,255,0.07)');
    ret(ctx, bx, cy - 17, Math.max(8, bw * (it.v / max) * u), 34, 6, corBarra);
    const vs = (it.pre || '') + fmtNum(it.v * u, p.dec) + (p.unid || '');
    texto(ctx, vs, bx + bw + 24, cy + 22, { tam: Math.min(64, rh * 0.48), peso: 900, cor: it.foco ? '#FFFFFF' : '#DDE1E7' });
    if (it.tag && u > 0.95 && (it.mt == null || lt >= marcoT(p, it.mt, 0))) {
      const o = { tam: 22, fundo: it.tagCor || COR.zona, cor: it.tagCor === COR.ambar ? '#111' : '#FFF' };
      if (tagEmbaixo) chip(ctx, it.tag, bx, cy + 52, o);
      else chip(ctx, it.tag, bx + bw + 40 + larguraTexto(ctx, vs, { tam: Math.min(64, rh * 0.48), peso: 900 }), cy + 12, o);
    }
    ctx.restore();
  });
  if (p.projecao) seloSimulacao(ctx, 150, H - 120, eOut(prog(lt, 0.6, 0.4)), 'PROJEÇÃO · CONTA FEITA POR NÓS');
  if (p.fonte) fonteRodape(ctx, 'Fonte: ' + p.fonte, eOut(prog(lt, 1.0, 0.5)), H - 48);
};

// ------------------------------------------------------------------------------------ transferência
CENAS.transferencia = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'night', 0.66);
  const cy = 420, dx = 560;
  const a = eOut(prog(lt, 0.1, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  selo(ctx, p.de, W / 2 - dx, cy, 140); selo(ctx, p.para, W / 2 + dx, cy, 140);
  texto(ctx, TIMES[p.de].nome.toUpperCase(), W / 2 - dx, cy + 205, { tam: 46, peso: 900, al: 'center', esp: 3 });
  texto(ctx, TIMES[p.para].nome.toUpperCase(), W / 2 + dx, cy + 205, { tam: 46, peso: 900, al: 'center', esp: 3 });
  // seta tracejada que corre da origem ao destino
  const x0 = W / 2 - dx + 180, x1 = W / 2 + dx - 180, u = eIO(prog(lt, 0.5, 0.9));
  ctx.strokeStyle = COR.accClaro; ctx.lineWidth = 8; ctx.setLineDash([26, 18]); ctx.lineDashOffset = -lt * 80;
  ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(lerp(x0, x1, u), cy); ctx.stroke(); ctx.setLineDash([]);
  if (u > 0.98) { ctx.fillStyle = COR.accClaro; ctx.beginPath(); ctx.moveTo(x1 + 30, cy); ctx.lineTo(x1 - 20, cy - 34); ctx.lineTo(x1 - 20, cy + 34); ctx.fill(); }
  ctx.restore();
  if (p.img) {
    const b = eBack(prog(lt, 0.35, 0.55));
    ctx.save(); ctx.translate(W / 2, cy); ctx.scale(b, b); ctx.translate(-W / 2, -cy);
    fotoCirculo(ctx, p.img, W / 2, cy, 170, 'natural', lt / D, p.kbImg);
    ctx.restore();
  }
  const c = eOut(prog(lt, 1.2, 0.5));
  ctx.save(); ctx.globalAlpha = c;
  if (p.rotulo) texto(ctx, p.rotulo, W / 2, cy + 250, { tam: 60, peso: 900, al: 'center', esp: 4 });
  texto(ctx, p.valor, W / 2, 870 + (1 - c) * 20, { tam: 120, peso: 900, al: 'center', esp: 1, sombra: 16 });
  if (p.sub) texto(ctx, p.sub, W / 2, 930, { tam: 30, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
  ctx.restore();
  if (p.img) creditoFoto(ctx, p.img, 0.8 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ faixas de protesto (recriação)
const FAIXA_CACHE = {};
function faixaPano(s) {
  if (FAIXA_CACHE[s]) return FAIXA_CACHE[s];
  const c = document.createElement('canvas'); c.width = 760; c.height = 250;
  const x = c.getContext('2d'); const r = rng(s.length * 97 + 13);
  x.fillStyle = '#E9E5DA'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(90,80,60,${r() * 0.06})`; x.fillRect(r() * c.width, r() * c.height, 2 + r() * 6, 1); }
  x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, 0, c.width, 10); x.fillRect(0, c.height - 10, c.width, 10);
  fonte(x, 900, 180, 'Barlow Condensed', true); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#16171A'; x.save(); x.translate(c.width / 2, 192); x.rotate(-0.03); x.fillText(s, 0, 0); x.restore();
  for (let i = 0; i < 9; i++) { const px = 120 + r() * 520; x.fillRect(px, 175 + r() * 10, 5, 18 + r() * 38); }
  FAIXA_CACHE[s] = c; return c;
}
function desenharFaixa(ctx, s, cx, cy, ang, lt, fase, a) {
  const c = faixaPano(s), w = c.width, h = c.height;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30;
  for (let x = 0; x < w; x += 6) {
    const dy = 9 * Math.sin(x * 0.011 + lt * 2.1 + fase), luz = 0.1 * Math.cos(x * 0.011 + lt * 2.1 + fase);
    ctx.drawImage(c, x, 0, 6, h, x - w / 2, -h / 2 + dy, 6.6, h);
    ctx.fillStyle = luz > 0 ? `rgba(255,255,255,${luz})` : `rgba(0,0,0,${-luz * 1.6})`; ctx.fillRect(x - w / 2, -h / 2 + dy, 6.6, h);
  }
  ctx.restore();
}
CENAS.faixas = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'neutral', 0.55);
  const pal = p.palavras;
  const pos = [[W * 0.3, 430, -0.05], [W * 0.7, 640, 0.04]];
  pal.forEach((s, i) => {
    const ti = marcoT(p, i, 0.3 + i * 0.9);
    if (lt < ti) return;
    const a = eOut(prog(lt, ti, 0.35));
    desenharFaixa(ctx, s, pos[i][0], pos[i][1] + (1 - a) * 60, pos[i][2], lt, i * 2.3, a);
  });
  ctx.save(); ctx.globalAlpha = 0.85 * eOut(prog(lt, 0.4, 0.5));
  texto(ctx, p.legenda || 'RECRIAÇÃO GRÁFICA', 60, H - 40, { tam: 22, peso: 500, fam: 'Inter', cor: '#D9DDE3', sombra: 6 });
  ctx.restore();
  creditoFoto(ctx, p.bg, 0.7 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ contrato (ano riscado)
CENAS.contrato = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'blue', 0.6);
  const a = eOut(prog(lt, 0.05, 0.6));
  const x = W / 2 - 520, y = 170 + (1 - a) * 80, w = 1040, h = 640;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, y + h / 2); ctx.rotate(-0.018); ctx.translate(-W / 2, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 40; ret(ctx, x, y, w, h, 6, '#EEE9DF'); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  texto(ctx, 'CONTRATO DE TRABALHO', x + 70, y + 100, { tam: 50, peso: 900, cor: '#17191D', esp: 4 });
  texto(ctx, p.quem || 'TÉCNICO: ARTUR JORGE', x + 70, y + 160, { tam: 34, peso: 800, cor: '#3A3E46', esp: 3 });
  ctx.fillStyle = '#CFC8BA'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 70, y + 205 + i * 34, [880, 820, 860, 540][i], 10);
  texto(ctx, 'VÁLIDO ATÉ O FIM DE', x + 70, y + 410, { tam: 36, peso: 800, cor: '#3A3E46', esp: 4 });
  texto(ctx, p.de, x + 70, y + 560, { tam: 150, peso: 900, cor: '#17191D' });
  const tm = marcoT(p, 0, D * 0.45);
  const u = eOut(prog(lt, tm, 0.35)), lw = larguraTexto(ctx, p.de, { tam: 150, peso: 900 });
  ctx.strokeStyle = COR.zona; ctx.lineWidth = 16; ctx.lineCap = 'round';
  if (u > 0) { ctx.beginPath(); ctx.moveTo(x + 55, y + 515); ctx.lineTo(x + 55 + (lw + 30) * u, y + 495); ctx.stroke(); }
  ctx.restore();
  if (lt > tm + 0.35) carimbo(ctx, p.para, W / 2 + 270, y + 500, lt - tm - 0.35, COR.acc, 170);
  if (p.nota) {
    const b = eOut(prog(lt, tm + 1.0, 0.5));
    ctx.save(); ctx.globalAlpha = b;
    chip(ctx, p.nota, W / 2, 945, { tam: 40, al: 'center', fundo: COR.ambar, cor: '#111' });
    ctx.restore();
  }
};

// ------------------------------------------------------------------------------------ medidores de aproveitamento
CENAS.medidores = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'night', 0.78);
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0, 0.4));
  texto(ctx, p.titulo, W / 2, 190, { tam: 54, peso: 900, al: 'center', esp: 6 });
  ctx.restore();
  const n = p.itens.length;
  p.itens.forEach((it, i) => {
    const ti = marcoT(p, i, 0.3 + i * 1.2);
    if (lt < ti) return;
    const cx = W / 2 + (i - (n - 1) / 2) * 720, cy = 610, R = 250;
    const a = eOut(prog(lt, ti, 0.4)), u = eOut(prog(lt, ti + 0.15, 1.2));
    ctx.save(); ctx.globalAlpha = a;
    ctx.lineCap = 'round'; ctx.lineWidth = 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = it.cor === 'red' ? COR.derrota : COR.acc;
    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * (it.v / 100) * u); ctx.stroke();
    texto(ctx, Math.round(it.v * u) + '%', cx, cy - 20, { tam: 170, peso: 900, al: 'center' });
    texto(ctx, it.r, cx, cy + 80, { tam: 46, peso: 900, al: 'center', esp: 4, cor: it.cor === 'red' ? '#F0A3A8' : COR.accClaro });
    if (it.s) texto(ctx, it.s, cx, cy + 128, { tam: 28, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
    ctx.restore();
  });
  if (p.nota) fonteRodape(ctx, p.nota, eOut(prog(lt, 1.5, 0.5)), H - 60);
};

// ------------------------------------------------------------------------------------ placar gol a gol
// marcos: {em, min, autor, lado: 'casa'|'fora', placar: [a, b]}
CENAS.virada = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'night', 0.62);
  const ms = p.marcos || [];
  let k = -1;
  ms.forEach((m, i) => { if (m.t - p.t0 <= lt) k = i; });
  const placar = k >= 0 ? ms[k].placar : [0, 0];
  const pulso = k >= 0 ? 1 + 0.25 * (1 - eOut(prog(lt, ms[k].t - p.t0, 0.5))) : 1;
  const a = eOut(prog(lt, 0.05, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  ret(ctx, W / 2 - 700, 90, 1400, 220, 16, 'rgba(12,14,19,0.92)');
  selo(ctx, p.casa, W / 2 - 590, 200, 78); selo(ctx, p.fora, W / 2 + 590, 200, 78);
  texto(ctx, TIMES[p.casa].nome.toUpperCase(), W / 2 - 490, 222, { tam: 58, peso: 900, maxL: 290 });
  texto(ctx, TIMES[p.fora].nome.toUpperCase(), W / 2 + 490, 222, { tam: 58, peso: 900, al: 'right', maxL: 290 });
  ctx.save(); ctx.translate(W / 2, 200); ctx.scale(pulso, pulso);
  texto(ctx, `${placar[0]} × ${placar[1]}`, 0, 52, { tam: 150, peso: 900, al: 'center', cor: k >= 0 && ms[k].lado === 'casa' ? '#FFFFFF' : '#F2F2F2' });
  ctx.restore();
  if (p.info) texto(ctx, p.info, W / 2, 360, { tam: 28, peso: 700, al: 'center', esp: 5, cor: COR.suave });
  ctx.restore();
  // lista dos gols
  ms.forEach((m, i) => {
    const tl = m.t - p.t0;
    if (lt < tl || !m.autor) return;
    const b = eOut(prog(lt, tl, 0.4)), y = 440 + i * 102;
    const casa = m.lado === 'casa';
    ctx.save(); ctx.globalAlpha = b * (i === k ? 1 : 0.7); ctx.translate((1 - b) * (casa ? -60 : 60), 0);
    ret(ctx, W / 2 - 620, y, 1240, 84, 10, i === k ? (casa ? 'rgba(47,116,232,0.32)' : 'rgba(211,18,27,0.28)') : 'rgba(18,21,27,0.85)');
    texto(ctx, m.min, W / 2 - 580, y + 60, { tam: 50, peso: 900, cor: casa ? COR.accClaro : '#F0A3A8' });
    selo(ctx, casa ? p.casa : p.fora, W / 2 - 410, y + 42, 30);
    texto(ctx, m.autor, W / 2 - 360, y + 60, { tam: 50, peso: 900, esp: 2 });
    texto(ctx, `${m.placar[0]} × ${m.placar[1]}`, W / 2 + 590, y + 60, { tam: 50, peso: 900, al: 'right', cor: COR.suave });
    ctx.restore();
  });
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ eliminação em mata-mata
CENAS.eliminacao = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'neutral', 0.66);
  const a = eOut(prog(lt, 0.05, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, p.comp, W / 2, 170, { tam: 46, peso: 900, al: 'center', esp: 8, cor: COR.suave });
  selo(ctx, p.casa, W / 2 - 400, 390, 130); selo(ctx, p.fora, W / 2 + 400, 390, 130);
  texto(ctx, '×', W / 2, 425, { tam: 130, peso: 700, al: 'center' });
  texto(ctx, TIMES[p.casa].nome.toUpperCase(), W / 2 - 400, 585, { tam: 50, peso: 900, al: 'center', esp: 2 });
  texto(ctx, TIMES[p.fora].nome.toUpperCase(), W / 2 + 400, 585, { tam: 50, peso: 900, al: 'center', esp: 2 });
  ctx.restore();
  const linha = (rot, s, y, ti, cor) => {
    if (lt < ti) return;
    const b = eOut(prog(lt, ti, 0.4));
    ctx.save(); ctx.globalAlpha = b; ctx.translate((1 - b) * -50, 0);
    ret(ctx, W / 2 - 560, y - 52, 1120, 80, 10, 'rgba(14,16,21,0.9)');
    ret(ctx, W / 2 - 560, y - 52, 170, 80, [10, 0, 0, 10], cor);
    texto(ctx, rot, W / 2 - 475, y + 2, { tam: 38, peso: 900, al: 'center', esp: 4 });
    texto(ctx, s, W / 2 - 360, y + 2, { tam: 40, peso: 800, esp: 2, maxL: 900 });
    ctx.restore();
  };
  linha('IDA', p.ida, 700, marcoT(p, 0, 0.6), '#59606C');
  linha('VOLTA', p.volta, 800, marcoT(p, 1, 1.6), COR.derrota);
  carimbo(ctx, 'ELIMINADO', W / 2, 400, lt - marcoT(p, 2, 2.4), COR.zona, 160);
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ motivo numerado
CENAS.motivo = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, 'blue', 0.6);
  degradeEsq(ctx, 0.92, 0.8);
  const a = eOut(prog(lt, 0.05, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, 'MOTIVO', 150, 300, { tam: 46, peso: 900, esp: 14, cor: COR.accClaro });
  texto(ctx, String(p.n), 130 + (1 - a) * -40, 690, { tam: 430, peso: 900, cor: COR.acc });
  texto(ctx, p.t, 640, 420, { tam: 110, peso: 900, esp: 1, maxL: 1180, sombra: 14 });
  ctx.fillStyle = COR.acc; ctx.fillRect(644, 455, 200 * eOut(prog(lt, 0.3, 0.5)), 9);
  ctx.restore();
  (p.itens || []).forEach((s, i) => {
    const ti = p.mItens ? marcoT(p, i, 0.8 + i * 0.6) : 0.8 + i * 0.6;
    if (lt < ti) return;
    const b = eOut(prog(lt, ti, 0.4)), y = 560 + i * 82;
    ctx.save(); ctx.globalAlpha = b; ctx.translate((1 - b) * 40, 0);
    ctx.fillStyle = COR.acc; ctx.fillRect(644, y - 34, 10, 44);
    texto(ctx, s, 680, y, { tam: 46, peso: 800, esp: 1, maxL: 1150, sombra: 8 });
    ctx.restore();
  });
  if (p.escudo) { ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.4, 0.5)); selo(ctx, p.escudo, W - 230, 230, 110); ctx.restore(); }
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ citação
CENAS.citacao = (ctx, p, lt, D) => {
  if (p.retrato) {   // retrato do autor à direita, texto à esquerda
    ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
    foto(ctx, p.bg, p.grade || 'night', lt / D, p.kb, [W * 0.5, 0, W * 0.5, H]);
    const g = ctx.createLinearGradient(W * 0.5, 0, W * 0.72, 0);
    g.addColorStop(0, 'rgba(11,13,17,1)'); g.addColorStop(1, 'rgba(11,13,17,0)');
    ctx.fillStyle = g; ctx.fillRect(W * 0.5, 0, W * 0.22, H);
    brilhoAzul(ctx, W * 0.3, H * 0.45, 700, 0.5);
  } else {
    fundoFoto(ctx, p, lt, D, p.grade || 'night', 0.35);
    degradeEsq(ctx, 0.95, 0.85);
  }
  texto(ctx, '“', 120, 440, { tam: 400, peso: 900, cor: COR.acc });
  const ls = linhas(ctx, p.t, 1080, { tam: 76, peso: 800, fam: 'Barlow Condensed' });
  let k = 0;
  const y0 = 470 - (ls.length - 1) * 44;
  ls.forEach((l, i) => {
    let x = 180;
    l.split(' ').forEach((w) => {
      const b = eOut(prog(lt, 0.3 + k * 0.06, 0.3)); k++;
      ctx.save(); ctx.globalAlpha = b;
      texto(ctx, w, x, y0 + i * 88 + (1 - b) * 14, { tam: 76, peso: 800, sombra: 10 });
      ctx.restore();
      x += larguraTexto(ctx, w + ' ', { tam: 76, peso: 800 });
    });
  });
  const c = eOut(prog(lt, 0.6 + k * 0.06, 0.5)), yb = y0 + ls.length * 88 + 40;
  ctx.save(); ctx.globalAlpha = c;
  ctx.fillStyle = COR.acc; ctx.fillRect(184, yb - 30, 60, 6);
  texto(ctx, p.autor, 264, yb - 14, { tam: 40, peso: 900, esp: 4 });
  if (p.fonte) texto(ctx, p.fonte, 184, yb + 34, { tam: 24, peso: 500, fam: 'Inter', cor: COR.suave });
  ctx.restore();
  creditoFoto(ctx, p.bg, 0.7 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ ficha do treinador
CENAS.ficha = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const pw = W * 0.5;
  if (p.img) foto(ctx, p.img, p.grade || 'natural', lt / D, p.kb || [0.5, 0.35, 1.0, 0.5, 0.35, 1.08], [0, 0, pw, H]);
  else {   // sem foto livre da pessoa: o escudo grande no lugar
    brilhoAzul(ctx, pw * 0.42, H * 0.5, 620, 0.5);
    const b = eOut(prog(lt, 0.05, 0.6));
    ctx.save(); ctx.globalAlpha = 0.9 * b; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40;
    selo(ctx, p.escudo || 'CRU', pw * 0.42, H * 0.5, 250 * (0.9 + 0.1 * b)); ctx.restore();
  }
  const g = ctx.createLinearGradient(pw - 380, 0, pw, 0);
  g.addColorStop(0, 'rgba(11,13,17,0)'); g.addColorStop(1, 'rgba(11,13,17,1)');
  ctx.fillStyle = g; ctx.fillRect(pw - 380, 0, 380, H);
  brilhoAzul(ctx, W * 0.78, H * 0.45, 700, 0.6);
  const x = pw + 40, a = eOut(prog(lt, 0.15, 0.5));
  ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - a) * 50, 0);
  if (p.escudo) selo(ctx, p.escudo, x + 60, 220, 60);
  texto(ctx, p.cargo || 'TREINADOR', x + (p.escudo ? 140 : 0), 238, { tam: 34, peso: 800, esp: 8, cor: COR.accClaro });
  texto(ctx, p.nome, x, 390, { tam: 150, peso: 900, maxL: W - x - 80 });
  if (p.sub) texto(ctx, p.sub, x + 4, 450, { tam: 34, peso: 500, fam: 'Inter', cor: '#D6DBE4', maxL: W - x - 90 });
  ctx.restore();
  (p.itens || []).forEach((it, i) => {
    const ti = p.mItens ? marcoT(p, i, 0.6 + i * 0.35) : 0.6 + i * 0.35;
    if (lt < ti) return;
    const b = eBack(prog(lt, ti, 0.4)), cols = p.itens.length > 4 ? 3 : p.itens.length;
    const cw = (W - x - 90) / cols, cx = x + (i % cols) * cw + cw / 2, cy = 600 + Math.floor(i / cols) * 210;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(b, b);
    ret(ctx, -cw / 2 + 10, -85, cw - 20, 180, 12, it[2] ? 'rgba(47,116,232,0.9)' : 'rgba(22,25,32,0.92)');
    texto(ctx, it[0], 0, 32, { tam: 104, peso: 900, al: 'center' });
    texto(ctx, it[1], 0, 76, { tam: 28, peso: 800, al: 'center', esp: 4, cor: it[2] ? '#E2ECFF' : COR.suave, maxL: cw - 40 });
    ctx.restore();
  });
  creditoFoto(ctx, p.img, 0.8 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ clube em destaque
CENAS.clube = (ctx, p, lt, D) => {
  fundoFoto(ctx, p, lt, D, p.grade || 'night', 0.62);
  const pul = 0.75 + 0.25 * Math.sin(lt * 2.2);
  if (p.brilho !== false) brilhoAzul(ctx, W / 2, 420, 520, (p.c === 'CRU' ? 1 : 0.35) * pul * eOut(prog(lt, 0.2, 0.8)));
  const b = eBack(prog(lt, 0.1, 0.6));
  ctx.save(); ctx.translate(W / 2, 420); ctx.scale(b, b); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40;
  selo(ctx, p.c, 0, 0, 230); ctx.restore();
  const a = eOut(prog(lt, 0.6, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, p.t, W / 2, 800 + (1 - a) * 20, { tam: 100, peso: 900, al: 'center', esp: 3, sombra: 16, maxL: 1700 });
  if (p.sub) texto(ctx, p.sub, W / 2, 860, { tam: 34, peso: 600, fam: 'Inter', al: 'center', cor: '#D9DEE6' });
  ctx.restore();
  (p.tags || []).forEach((s, i, arr) => {
    const ti = 1.0 + i * 0.3;
    const c = eBack(prog(lt, ti, 0.4));
    const x = W / 2 + (i - (arr.length - 1) / 2) * 420;
    ctx.save(); ctx.translate(x, 950); ctx.scale(c, c);
    chip(ctx, s, 0, 0, { tam: 30, al: 'center', fundo: p.tagCor || COR.acc, cor: p.tagCor === COR.ambar ? '#111' : '#FFF' });
    ctx.restore();
  });
  if (p.carimbo) carimbo(ctx, p.carimbo.t, p.carimbo.x || W / 2 + 250, p.carimbo.y || 560, lt - marcoT(p, 0, 1.0), p.carimbo.cor || COR.zona, p.carimbo.tam || 120);
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ título do vídeo
CENAS.titulo = (ctx, p, lt, D) => {
  foto(ctx, p.bg, 'night', lt / D, [0.5, 0.5, 1.0, 0.5, 0.55, 1.16]);
  ctx.fillStyle = 'rgba(5,6,10,0.5)'; ctx.fillRect(0, 0, W, H);
  brilhoAzul(ctx, W / 2, 640, 900, 0.8 * eOut(prog(lt, 0.4, 1.0)));
  const b = eOut(prog(lt, 0.05, 0.6));
  ctx.save(); ctx.globalAlpha = b; selo(ctx, 'CRU', W / 2, 190, 95); ctx.restore();
  const tam = [118, 118, 176];
  let y = 430, k = 0;
  p.linhas.forEach((l, i) => {
    const ws = l.split(' ');
    const o = { tam: tam[i], peso: 900, esp: 2 };
    let x = W / 2 - larguraTexto(ctx, l, o) / 2;
    ws.forEach((w) => {
      const a = eOut(prog(lt, 0.3 + k * 0.1, 0.35)); k++;
      ctx.save(); ctx.globalAlpha = a;
      if (i === 2) { ctx.shadowColor = 'rgba(47,116,232,0.9)'; ctx.shadowBlur = 40; }
      texto(ctx, w, x, y + (1 - a) * 24, { ...o, cor: i === 2 ? '#FFFFFF' : '#ECEFF4' });
      ctx.restore();
      x += larguraTexto(ctx, w + ' ', o);
    });
    y += i === 1 ? 190 : 125;
  });
  ctx.fillStyle = COR.acc; const w = 460 * eOut(prog(lt, 1.2, 0.6)); ctx.fillRect(W / 2 - w / 2, 800, w, 10);
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.5, 0.5));
  texto(ctx, p.sub, W / 2, 880, { tam: 32, peso: 700, al: 'center', esp: 7, cor: COR.suave });
  ctx.restore();
  creditoFoto(ctx, p.bg, 0.6 * janela(lt, 0.6, 0.5, D, 0.3));
};

// ------------------------------------------------------------------------------------ prévia: capítulos que ainda faltam
CENAS.continua = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const a = eOut(prog(lt, 0.1, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, 'CONTINUA…', W / 2, 470, { tam: 150, peso: 900, al: 'center', esp: 6 });
  texto(ctx, p.t, W / 2, 560, { tam: 36, peso: 700, al: 'center', esp: 6, cor: COR.suave });
  ctx.restore();
};

// ------------------------------------------------------------------------------------ chamada para comentar
CENAS.cta = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  brilhoAzul(ctx, W / 2, 420, 900, 0.5);
  const a = eOut(prog(lt, 0, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, 'O CRUZEIRO VAI BRIGAR PELO TÍTULO EM 2027?', W / 2, 230, { tam: 86, peso: 900, al: 'center', esp: 2, maxL: 1760 });
  [['SIM, VAI BRIGAR', COR.acc], ['FOI SÓ UMA ARRANCADA', '#3A404C']].forEach(([s, cor], i) => {
    const b = eBack(prog(lt, 0.5 + i * 0.3, 0.45));
    ctx.save(); ctx.translate(W / 2 + (i - 0.5) * 760, 430); ctx.scale(b, b);
    ret(ctx, -340, -100, 680, 200, 18, cor);
    texto(ctx, i === 0 ? 'A' : 'B', -260, 30, { tam: 110, peso: 900, al: 'center', cor: 'rgba(255,255,255,0.35)' });
    texto(ctx, s, 40, 22, { tam: 60, peso: 900, al: 'center', esp: 2, maxL: 470 });
    ctx.restore();
  });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.4, 0.5));
  texto(ctx, 'E QUAL TIME VOCÊ QUER NO PRÓXIMO VÍDEO?', W / 2, 680, { tam: 56, peso: 900, al: 'center', esp: 3 });
  ['FLA', 'PAL', 'CAM', 'BOT', 'GRE', 'FLU'].forEach((c, i) => { const x = W / 2 + (i - 2.5) * 200; selo(ctx, c, x, 800, 62); });
  texto(ctx, 'DEIXE NOS COMENTÁRIOS', W / 2, 960, { tam: 42, peso: 900, al: 'center', esp: 8, cor: COR.ambar });
  ctx.restore();
};

CENAS.fim = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  brilhoAzul(ctx, W / 2, 300, 800, 0.45);
  const a = eOut(prog(lt, 0, 0.6)) * (1 - eIn(prog(lt, D - 1.2, 1.2)));
  ctx.save(); ctx.globalAlpha = a;
  selo(ctx, 'CRU', W / 2, 170, 80);
  texto(ctx, 'NINGUÉM VAI QUERER ENFRENTAR', W / 2, 340, { tam: 86, peso: 900, al: 'center', esp: 3 });
  texto(ctx, 'ESSE CRUZEIRO EM 2027', W / 2, 430, { tam: 86, peso: 900, al: 'center', esp: 3, cor: COR.accClaro });
  const b = eBack(prog(lt, 0.4, 0.5));
  ctx.save(); ctx.translate(W / 2 - 330, 590); ctx.scale(b, b);
  ret(ctx, -270, -60, 540, 120, 60, COR.acc); texto(ctx, 'INSCREVA-SE', 0, 22, { tam: 64, peso: 900, al: 'center', esp: 4 });
  ctx.restore();
  // espaço para o card do vídeo do Internacional
  const c = eOut(prog(lt, 0.8, 0.5));
  ctx.save(); ctx.globalAlpha = c;
  ret(ctx, W / 2 + 60, 500, 560, 180, 14, COR.painel); ctx.strokeStyle = COR.linha; ctx.lineWidth = 2; ctx.stroke();
  selo(ctx, 'INT', W / 2 + 150, 590, 56);
  texto(ctx, 'ASSISTA TAMBÉM', W / 2 + 230, 565, { tam: 26, peso: 800, esp: 5, cor: COR.suave });
  texto(ctx, 'O VÍDEO DO INTERNACIONAL', W / 2 + 230, 615, { tam: 40, peso: 900, maxL: 370 });
  ctx.restore();
  const cred = [
    'Fotos: Wikimedia Commons (CC BY, CC BY-SA e domínio público), autores e licenças na descrição · Faixas: recriação gráfica',
    'Dados: CBF e imprensa esportiva (fontes na descrição), consultados em 03/12/2026',
    'Projeções são contas nossas, não resultados · Narração: voz sintética neural (Microsoft) · Trilha e efeitos originais',
  ];
  cred.forEach((s, i) => texto(ctx, s, W / 2, 860 + i * 36, { tam: 22, peso: 500, fam: 'Inter', al: 'center', cor: COR.apagado }));
  ctx.restore();
};
