// Jogos, placares, copas, técnicos, jogadores, mercado e o capítulo de 2027 (vagas, rebaixados, projeções).
'use strict';
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dataExt = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} de ${MES[m - 1]} de ${y}`; };

// ícones vetoriais (independem da fonte ter o glifo)
function icone(c, tipo, x, y, r, cor) {
  c.save(); c.translate(x, y); c.strokeStyle = cor; c.fillStyle = cor; c.lineWidth = r * 0.22; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  if (tipo === 'ok') { c.moveTo(-r * 0.6, 0); c.lineTo(-r * 0.15, r * 0.45); c.lineTo(r * 0.65, -r * 0.5); c.stroke(); }
  else if (tipo === 'nao') { c.moveTo(-r * 0.5, -r * 0.5); c.lineTo(r * 0.5, r * 0.5); c.moveTo(r * 0.5, -r * 0.5); c.lineTo(-r * 0.5, r * 0.5); c.stroke(); }
  else if (tipo === 'seta') { c.moveTo(-r * 0.6, 0); c.lineTo(r * 0.55, 0); c.moveTo(r * 0.15, -r * 0.42); c.lineTo(r * 0.6, 0); c.lineTo(r * 0.15, r * 0.42); c.stroke(); }
  else if (tipo === 'estrela') { for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.42 : r; const an = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(rr * Math.cos(an), rr * Math.sin(an)); } c.closePath(); c.fill(); }
  c.restore();
}
// valor de estatística: número/texto ou ícone
function valorStat(c, v, x, y, tam, cor) {
  if (v === '★') { icone(c, 'estrela', x + tam * 0.36, y - tam * 0.34, tam * 0.36, cor); return tam * 0.8; }
  if (v === '→') { icone(c, 'seta', x + tam * 0.36, y - tam * 0.34, tam * 0.4, cor); return tam * 0.8; }
  texto(c, v, x, y, { tam, peso: 900, cor });
  return larguraTexto(c, v, { tam, peso: 900 });
}

// ---------------------------------------------------------------- jogo do Brasileirão (escudos em 3D, placar)
CENAS.jogo = (c, p, lt, D) => {
  const foco = p.clube;
  fundo(c, lt, foco, { campo: 0.18, seed: 211, n: 60 });
  const a = eOut(prog(lt, 0, 0.5));
  c.save(); c.globalAlpha = a;
  texto(c, `${p.rodada}ª RODADA · BRASILEIRÃO`, W / 2, 190, { tam: 40, peso: 800, al: 'center', cor: COR.ambar, esp: 6 });
  texto(c, `${dataExt(p.data)} · ${p.local.split(' - ')[0]}`, W / 2, 240, { tam: 30, peso: 500, al: 'center', fam: 'Inter', cor: '#C9CED8' });
  c.restore();
  [[p.casa, 520, -1], [p.fora, 1400, 1]].forEach(([s, x, lado], i) => {
    const u = eOut(prog(lt, 0.1 + i * 0.15, 0.9));
    const ang = (1 - u) * 1.3 * lado + 0.08 * Math.sin(lt * 0.6 + i) ;
    cartao3d(c, ang, x, 520, (cc) => { escudo(cc, s, 0, 0, 300, { a: u }); });
    c.save(); c.globalAlpha = u;
    texto(c, DADOS.clubes[s].curto.toUpperCase(), x, 760, { tam: 56, peso: 900, al: 'center', sombra: 10, cor: s === foco ? '#FFF' : '#D5DAE2' });
    c.restore();
  });
  const us = eBack(prog(lt, 0.6, 0.6));
  if (us > 0) {
    c.save(); c.translate(W / 2, 540); c.scale(us, us);
    painel(c, -210, -110, 420, 200, { fundo: 'rgba(10,12,16,0.92)' });
    texto(c, `${p.gc}`, -95, 62, { tam: 170, peso: 900, al: 'center', cor: p.gc > p.gf ? '#FFF' : '#B9C0CB' });
    texto(c, '×', 0, 40, { tam: 80, peso: 700, al: 'center', cor: '#6B7382' });
    texto(c, `${p.gf}`, 95, 62, { tam: 170, peso: 900, al: 'center', cor: p.gf > p.gc ? '#FFF' : '#B9C0CB' });
    c.restore();
  }
  if (p.ctx) {
    const u = eOut(prog(lt, 1.4, 0.6));
    c.save(); c.globalAlpha = u;
    painel(c, W / 2 - 520, 840, 1040, 84, { cor: COR.ambar, r: 14 });
    texto(c, p.ctx, W / 2 + 4, 895, { tam: 32, peso: 600, fam: 'Inter', al: 'center', maxL: 960 });
    c.restore();
  }
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- placar de copa (foto do estádio quando há)
CENAS.placar = (c, p, lt, D) => {
  const pl = DADOS.placares[p.args[0]];
  if (p.img && IMG[p.img]) { foto(c, p.img, 'natural', lt / Math.max(D, 5), [0.5, 0.5, 1.04, 0.5, 0.46, 1.14]); c.fillStyle = 'rgba(5,7,10,0.55)'; c.fillRect(0, 0, W, H); }
  else fundo(c, lt, p.clube, { campo: 0.16, seed: 221 });
  particulas(c, lt, { n: 30, seed: 223, alpha: 0.4 });
  const a = eOut(prog(lt, 0, 0.5));
  c.save(); c.globalAlpha = a;
  texto(c, pl.comp.toUpperCase(), W / 2, 220, { tam: 52, peso: 900, al: 'center', esp: 4, sombra: 14 });
  texto(c, `${pl.data} · ${pl.local}`, W / 2, 276, { tam: 30, peso: 500, fam: 'Inter', al: 'center', cor: '#D5DAE2', sombra: 8 });
  c.restore();
  [[pl.a, 500], [pl.b, 1420]].forEach(([s, x], i) => {
    const u = eBack(prog(lt, 0.2 + i * 0.15, 0.7));
    escudo(c, s, x, 520, 250 * clamp(u, 0, 1.1), { a: clamp(u) });
    if (temEscudo(s)) { c.save(); c.globalAlpha = clamp(u); texto(c, nomeDe(s).toUpperCase(), x, 720, { tam: 50, peso: 900, al: 'center', sombra: 12 }); c.restore(); }
  });
  const us = eBack(prog(lt, 0.7, 0.6));
  if (us > 0) {
    c.save(); c.translate(W / 2, 520); c.scale(us, us);
    if (pl.ga === null) {
      painel(c, -200, -80, 400, 160, { fundo: 'rgba(10,12,16,0.9)' });
      texto(c, 'A DISPUTAR', 0, 22, { tam: 64, peso: 900, al: 'center', cor: COR.ambar });
    } else {
      painel(c, -200, -110, 400, 200, { fundo: 'rgba(10,12,16,0.92)' });
      texto(c, String(pl.ga), -90, 62, { tam: 170, peso: 900, al: 'center', cor: pl.ga >= pl.gb ? '#FFF' : '#B9C0CB' });
      texto(c, '×', 0, 40, { tam: 80, peso: 700, al: 'center', cor: '#6B7382' });
      texto(c, String(pl.gb), 90, 62, { tam: 170, peso: 900, al: 'center', cor: pl.gb >= pl.ga ? '#FFF' : '#B9C0CB' });
    }
    c.restore();
  }
  const ul = eOut(prog(lt, 1.3, 0.6));
  c.save(); c.globalAlpha = ul;
  painel(c, W / 2 - 560, 820, 1120, 90, { cor: COR.ambar, r: 14 });
  texto(c, pl.linha, W / 2 + 4, 878, { tam: 34, peso: 600, fam: 'Inter', al: 'center', maxL: 1060 });
  c.restore();
  if (p.img) creditoFoto(c, p.img, a);
  fontes(c, pl.fontes, a);
};

// ---------------------------------------------------------------- campanha nas copas
CENAS.copa = (c, p, lt, D) => {
  const lista = DADOS.copas[p.args[0]];
  const sig = p.clube, cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.1, seed: 231 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, 'Fora do Brasileirão', `${DADOS.clubes[sig].curto} nas outras competições de 2026`, a, cor);
  escudo(c, sig, 1700, 160, 120, { a });
  const n = lista.length, h = Math.min(170, (760 - (n - 1) * 24) / n), ytop = 260 + Math.max(0, (700 - n * (h + 24)) / 2);
  lista.forEach((cp, i) => {
    const u = eOut(prog(lt, 0.4 + i * Math.min(0.9, D / (n + 2)), 0.6)); if (u <= 0) return;
    const y = ytop + i * (h + 24);
    const ok = cp.itens[cp.itens.length - 1].ok;
    c.save(); c.globalAlpha = u; c.translate(60 * (1 - u), 0);
    painel(c, 200, y, 1520, h, { cor: ok ? '#2FBF71' : '#E5484D', barra: 10 });
    texto(c, cp.comp.toUpperCase(), 250, y + h / 2 + 16, { tam: 46, peso: 900, maxL: 430 });
    let x = 720;
    cp.itens.forEach((it) => {
      if (it.adv) {
        const he = Math.min(80, h * 0.6), oe = { semHalo: true, razao: 3 }, we = larguraEscudo(c, it.adv, he, oe);
        escudo(c, it.adv, x + we / 2, y + h / 2, he, oe); x += we + 24;
      }
      if (it.fase) { texto(c, it.fase.toUpperCase(), x, y + h / 2 - 14, { tam: 24, peso: 800, cor: '#9AA3B2', esp: 2 }); }
      texto(c, it.txt, x, y + h / 2 + (it.fase ? 26 : 12), { tam: 34, peso: 600, fam: 'Inter', maxL: 820 / cp.itens.length });
      icone(c, it.ok ? 'ok' : 'nao', x + Math.min(820 / cp.itens.length, larguraTexto(c, it.txt, { tam: 34, peso: 600, fam: 'Inter' })) + 40, y + h / 2 + (it.fase ? 14 : 0), 20, it.ok ? '#2FBF71' : '#E5484D');
      x += 900 / cp.itens.length;
    });
    c.restore();
  });
  fontes(c, ['wiki_en_copas'], a);
};

// ---------------------------------------------------------------- técnicos do ano (linha das 38 rodadas)
CENAS.tecnicos = (c, p, lt, D) => {
  if (p.args[0] === '2027') return tecnicos2027(c, p, lt, D);
  const sig = p.clube, cor = corViva(sig), ts = DADOS.tecnicos[sig];
  fundo(c, lt, sig, { campo: 0.08, seed: 241 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, ts.length > 1 ? `${ts.length} técnicos no Brasileirão` : 'Um técnico o ano todo', `${DADOS.clubes[sig].curto} · rodadas sob o comando de cada um`, a, cor);
  escudo(c, sig, 1700, 160, 120, { a });
  const x0 = 200, x1 = 1720, yb = 900;
  const X = (r) => x0 + (r - 1) / 38 * (x1 - x0);
  const n = ts.length, cw = Math.min(380, (x1 - x0 - (n - 1) * 24) / n);
  ts.forEach((t, i) => {
    const u = eOut(prog(lt, 0.3 + i * Math.min(0.8, D / (n + 3)), 0.6)); if (u <= 0) return;
    const sx = X(t.de), ex = X(t.ate + 1);
    c.save(); c.globalAlpha = u;
    c.fillStyle = i % 2 ? rgba(cor, 0.55) : rgba(cor, 0.95); c.fillRect(sx + 2, yb, (ex - sx - 4) * u, 34);
    texto(c, t.de === t.ate ? `${t.de}ª` : `${t.de}ª–${t.ate}ª`, (sx + ex) / 2, yb + 74, { tam: 24, peso: 700, al: 'center', fam: 'Inter', cor: '#C9CED8' });
    const cx = x0 + i * (cw + 24) + (x1 - x0 - n * cw - (n - 1) * 24) / 2;
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + cw / 2, 820); c.lineTo((sx + ex) / 2, yb); c.stroke();
    painel(c, cx, 260, cw, 560, { cor: i % 2 ? rgba(cor, 0.55) : cor });
    const fotoH = 330;
    if (t.foto) retrato(c, t.foto, cx + 16, 276, cw - 32, fotoH, lt / D, { cor: 'rgba(255,255,255,0.12)', r: 12 });
    if (t.foto) etiquetaAno(c, t.foto, cx + 24, 276 + fotoH - 10);
    else { ret(c, cx + 16, 276, cw - 32, fotoH, 12, 'rgba(255,255,255,0.04)'); escudo(c, sig, cx + cw / 2, 276 + fotoH / 2, 120, { a: 0.35, semHalo: true }); }
    linhas(c, t.nome, cw - 40, { tam: 40, peso: 900, fam: 'Barlow Condensed' }).slice(0, 2).forEach((l, k) => texto(c, l, cx + 24, 660 + k * 42, { tam: 40, peso: 900 }));
    const rec = t.mostrar ? `${t.j} jogos · ${t.v}V ${t.e}E ${t.d}D` : `${t.j} ${t.j === 1 ? 'jogo' : 'jogos'}`;
    texto(c, rec, cx + 24, 780, { tam: 26, peso: 600, fam: 'Inter', cor: '#D5DAE2', maxL: cw - 40 });
    c.restore();
    if (t.foto) creditoFoto(c, t.foto, 0);
  });
  // crédito da(s) foto(s) de técnico: o rodapé lista os autores
  const fts = ts.filter((t) => t.foto).map((t) => t.foto);
  if (fts.length) creditoFoto(c, fts[0], a);
  fontes(c, ['cbf_tabela', 'wiki_en_temporadas'], a);
};
function tecnicos2027(c, p, lt, D) {
  fundo(c, lt, null, { campo: 0.08, seed: 243 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, 'Os bancos para 2027', 'Mudanças já anunciadas ou noticiadas até 4 de dezembro', a, COR.ambar);
  DADOS.tecnicos_2027.forEach(([s, txt, st, fonte], i) => {
    const u = eOut(prog(lt, 0.4 + i * Math.min(1.2, D / 6.5), 0.6)); if (u <= 0) return;
    const y = 250 + i * 150;
    c.save(); c.globalAlpha = u; c.translate(50 * (1 - u), 0);
    painel(c, 260, y, 1400, 126, { cor: corViva(s) });
    escudo(c, s, 360, y + 63, 90, { semHalo: true });
    texto(c, txt, 450, y + 74, { tam: 48, peso: 900, maxL: 900 });
    if (st) texto(c, st, 1620, y + 74, { tam: 28, peso: 600, fam: 'Inter', al: 'right', cor: '#AEB5C1' });
    c.restore();
  });
  fontes(c, DADOS.tecnicos_2027.map((q) => q[3]), a);
}

// ---------------------------------------------------------------- jogador (retrato e números)
CENAS.jogador = (c, p, lt, D) => {
  const j = DADOS.jogadores[p.args[0]];
  const sig = j.clube, cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.1, seed: 251 });
  const a = eOut(prog(lt, 0, 0.6));
  const esq = p.k % 2 === 0;
  const fx = esq ? 160 : 1180, tx = esq ? 860 : 160;
  if (p.img) {
    const ang = (1 - a) * (esq ? -0.9 : 0.9);
    cartao3d(c, ang, fx + 290, 540, (cc) => {
      cc.save(); cc.translate(-290 - fx, -540);
      retrato(cc, p.img, fx, 150, 580, 780, lt / D, { cor: rgba(cor, 0.85) });
      cc.restore();
    });
    escudo(c, sig, fx + 520, 210, 100, { a });
  } else {
    escudo(c, sig, fx + 290, 520, 360, { a });
  }
  c.save(); c.globalAlpha = a; c.translate(30 * (1 - a) * (esq ? 1 : -1), 0);
  texto(c, DADOS.clubes[sig].curto.toUpperCase(), tx, 300, { tam: 36, peso: 800, cor, esp: 6 });
  linhas(c, j.nome.toUpperCase(), 860, { tam: 130, peso: 900, fam: 'Barlow Condensed' }).forEach((l, k) => texto(c, l, tx, 420 + k * 124, { tam: 130, peso: 900, sombra: 18 }));
  c.restore();
  const yb = 420 + (linhas(c, j.nome.toUpperCase(), 860, { tam: 130, peso: 900, fam: 'Barlow Condensed' }).length - 1) * 124;
  j.linhas.forEach(([v, rot], i) => {
    const u = eOut(prog(lt, 0.6 + i * 0.45, 0.6)); if (u <= 0) return;
    const y = yb + 150 + i * 120;
    c.save(); c.globalAlpha = u; c.translate(0, 20 * (1 - u));
    const num = /^\d+$/.test(v);
    const wv = num ? (texto(c, String(contar(Number(v), prog(lt, 0.6 + i * 0.45, 1))), tx, y, { tam: 100, peso: 900, cor }), larguraTexto(c, v, { tam: 100, peso: 900 })) : valorStat(c, v, tx, y, 100, cor);
    texto(c, rot, tx + wv + 24, y - 24, { tam: 40, peso: 600, fam: 'Inter', maxL: 820 - wv });
    c.restore();
  });
  const notas = [j.nota, j.ano_foto && p.img ? `foto de ${j.ano_foto}` : ''].filter(Boolean);
  if (notas.length && !(j.nota && j.nota.includes(j.ano_foto))) { /* nota e ano separados */ }
  const nota = j.nota && j.nota.includes('foto') ? j.nota : notas.join(' · ');
  if (nota) { c.save(); c.globalAlpha = eOut(prog(lt, 1.2, 0.6)); texto(c, nota, tx, 960, { tam: 26, peso: 500, fam: 'Inter', cor: '#9AA3B2' }); c.restore(); }
  if (p.img) creditoFoto(c, p.img, a);
};

// ---------------------------------------------------------------- mercado (de → para)
CENAS.mercado = (c, p, lt, D) => {
  const m = DADOS.mercado[p.args[0]];
  const sig = p.clube, cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.08, seed: 261 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, m.titulo, m.nota || '', a, cor);
  if (p.img) { retrato(c, p.img, 1280, 230, 480, 640, lt / D, { cor: rgba(cor, 0.8) }); etiquetaAno(c, p.img, 1296, 854, { a }); }
  const x0 = 200, wmax = p.img ? 1000 : 1500;
  m.itens.forEach(([nome, de, para], i) => {
    const u = eOut(prog(lt, 0.4 + i * 0.7, 0.6)); if (u <= 0) return;
    const y = 300 + i * 170;
    c.save(); c.globalAlpha = u;
    painel(c, x0, y, wmax, 140, { cor: corViva(para || sig) });
    texto(c, nome.toUpperCase(), x0 + 50, y + 90, { tam: 60, peso: 900, maxL: wmax - 520 });
    const xa = x0 + wmax - 380;
    if (de) escudo(c, de, xa, y + 70, 90, { semHalo: true }); else texto(c, '—', xa, y + 86, { tam: 50, peso: 700, al: 'center', cor: '#6B7382' });
    const ua = eOut(prog(lt, 0.7 + i * 0.7, 0.5));
    icone(c, 'seta', xa + 130, y + 70, 36 * ua + 1, '#FFF');
    escudo(c, para, xa + 260, y + 70, 90 * eBack(prog(lt, 0.9 + i * 0.7, 0.5)), { semHalo: true });
    c.restore();
  });
  if (m.valor) {
    const u = eBack(prog(lt, 1.4, 0.6));
    c.save(); c.globalAlpha = clamp(u); texto(c, m.valor, x0, 640, { tam: 150, peso: 900, cor: COR.ambar, sombra: 16 }); c.restore();
  }
  if (p.img) creditoFoto(c, p.img, a);
  fontes(c, m.fontes, a);
};

// ---------------------------------------------------------------- vagas definidas para 2027
CENAS.vagas = (c, p, lt, D) => {
  const V = DADOS.vagas;
  fundo(c, lt, null, { campo: 0.1, seed: 271 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, 'Já definido para 2027', 'Vagas continentais e rebaixamento · CBF e Conmebol', a, COR.ambar);
  const grupos = [['LIBERTADORES · FASE DE GRUPOS', V.lib_grupos, '#2FBF71'], ['LIBERTADORES · FASE PRELIMINAR', V.lib_previa, '#8FD9A8'], ['SUL-AMERICANA', V.sula, '#3D8BFD']];
  let y = 250;
  grupos.forEach(([rot, sigs, cc], i) => {
    const t0 = 0.4 + i * Math.max(1, D / 4);
    const u = eOut(prog(lt, t0, 0.5)); if (u <= 0) { y += 230; return; }
    c.save(); c.globalAlpha = u;
    c.fillStyle = cc; c.fillRect(200, y, 10, 190);
    texto(c, rot, 240, y + 40, { tam: 34, peso: 900, cor: cc, esp: 2 });
    sigs.forEach((s, k) => {
      const uk = eBack(prog(lt, t0 + 0.2 + k * 0.12, 0.5));
      escudo(c, s, 310 + k * 230, y + 125, 110 * clamp(uk, 0, 1.15), { a: clamp(uk) });
      texto(c, DADOS.clubes[s].curto, 310 + k * 230, y + 205, { tam: 26, peso: 700, al: 'center', cor: '#D5DAE2' });
    });
    c.restore();
    y += 270;
  });
  fontes(c, ['cbf_tabela', 'wiki_en'], a);
};

// ---------------------------------------------------------------- rebaixados
CENAS.rebaixados = (c, p, lt, D) => {
  fundo(c, lt, null, { campo: 0.08, seed: 281, cor: '#7A1F24' });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, 'Série B em 2027', 'Os quatro rebaixados de 2026', a, '#E5484D');
  DADOS.vagas.rebaixados.forEach((s, i) => {
    const cl = DADOS.clubes[s];
    const t0 = 0.3 + i * Math.max(0.6, D / 5.5);
    const u = eOut(prog(lt, t0, 0.8)); if (u <= 0) return;
    const x = 330 + i * 420, y = 520 + 40 * (1 - u);
    c.save(); c.globalAlpha = u;
    painel(c, x - 180, 300, 360, 560, { cor: corViva(s) });
    escudo(c, s, x, y - 60, 220, {});
    texto(c, cl.curto.toUpperCase(), x, 720, { tam: 50, peso: 900, al: 'center' });
    texto(c, `${cl.pos}º · ${cl.of.pts} pontos`, x, 780, { tam: 32, peso: 600, fam: 'Inter', al: 'center', cor: '#D5DAE2' });
    c.restore();
  });
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- projeções (sempre com o selo de PROJEÇÃO)
CENAS.projecao = (c, p, lt, D) => {
  const qual = p.args[0];
  fundo(c, lt, null, { campo: 0.08, seed: 291, cor: '#6E59A5' });
  const a = eOut(prog(lt, 0, 0.5));
  if (qual === 'returno') {
    tituloCena(c, 'Uma pista para 2027: o returno', 'Pontos nas últimas 19 rodadas de 2026 · cálculo nosso com os resultados da CBF', a, '#B89CFF');
    const rk = Object.entries(DADOS.clubes).map(([s, cl]) => [s, cl.returno.pts, cl.returno.pos]).sort((x, y) => x[2] - y[2]).slice(0, 8);
    rk.forEach(([s, pts, pos], i) => {
      const u = eOut(prog(lt, 0.4 + i * 0.22, 0.8)); if (u <= 0) return;
      const y = 250 + i * 88, w = 1100 * pts / 57 * u;
      c.save(); c.globalAlpha = clamp(u * 2) * (i < 4 ? 1 : 0.7);
      texto(c, pos + 'º', 250, y + 54, { tam: 44, peso: 900, al: 'right', cor: '#C9CED8' });
      escudo(c, s, 320, y + 38, 60, { semHalo: true });
      coluna3dH(c, 380, y + 12, w, 54, rgba(corViva(s), 0.9), 14);
      texto(c, `${DADOS.clubes[s].curto} · ${pts}`, 400 + w + 20, y + 54, { tam: 36, peso: 800 });
      c.restore();
    });
  } else if (qual === 'alerta') {
    tituloCena(c, 'Sinais de alerta', 'O que os números de 2026 mostram', a, '#B89CFF');
    const pal = DADOS.clubes.PAL;
    const cam = jogosOrd('CAM'); let k = 0; for (let i = cam.length - 1; i >= 0 && cam[i].r !== 'V'; i--) k++;
    const spa = DADOS.tecnicos.SPA.map((t) => t.nome.split(' ')[0] === 'Hernán' ? 'Crespo' : t.nome.split(' ').slice(0, 1).join(' ') === 'Roger' ? 'Roger Machado' : t.nome.split(' ')[0]);
    const cards = [
      ['PAL', `${pal.turno.pts} → ${pal.returno.pts}`, 'pontos do 1º turno para o returno'],
      ['CAM', String(k), 'jogos sem vencer no fim do Brasileirão'],
      ['SPA', '3', `técnicos em 2026 (${spa.join(', ')}) e Dorival de saída`],
    ];
    cards.forEach(([s, v, txt], i) => {
      const t0 = 0.4 + i * Math.max(0.8, D / 4.5);
      const u = eOut(prog(lt, t0, 0.7)); if (u <= 0) return;
      const x = 200 + i * 520;
      cartao3d(c, (1 - u) * 1.2, x + 240, 560, (cc) => {
        painel(cc, -240, -270, 480, 540, { cor: corViva(s) });
        escudo(cc, s, 0, -160, 130, { semHalo: true });
        texto(cc, v, 0, 40, { tam: 120, peso: 900, al: 'center', cor: '#FFB4B8' });
        linhas(cc, txt, 400, { tam: 32, peso: 600 }).forEach((l, q) => texto(cc, l, 0, 120 + q * 42, { tam: 32, peso: 600, fam: 'Inter', al: 'center' }));
      });
    });
  } else {
    const ws = ['MERCADO', 'LESÕES', 'CALENDÁRIO'];
    c.save(); c.globalAlpha = a;
    texto(c, 'Projeção não é previsão', W / 2, 420, { tam: 120, peso: 900, al: 'center', sombra: 20 });
    c.restore();
    ws.forEach((w, i) => {
      const u = eOut(prog(lt, 0.8 + i * 0.5, 0.6)); if (u <= 0) return;
      c.save(); c.globalAlpha = u;
      painel(c, 360 + i * 420, 540, 360, 140, { cor: '#B89CFF' });
      texto(c, w, 540 + i * 420, 630, { tam: 56, peso: 900, al: 'center' });
      c.restore();
    });
  }
  seloProjecao(c, a);
  fontes(c, ['cbf_tabela'], a);
};
