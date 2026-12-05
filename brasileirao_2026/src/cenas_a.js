// Cenas de abertura, fotos, textos e cartões (módulo de documentário esportivo longo).
'use strict';
const CENAS = {};
const ORD = (n) => n + 'º';

// ---------------------------------------------------------------- cartela de capítulo
CENAS.cartela = (c, p, lt, D) => {
  const sig = p.clube;
  fundo(c, lt + 3, sig, { campo: 0.12, n: 60, seed: 11 });
  const a = eOut(prog(lt, 0.05, 0.7));
  if (sig) {
    const cl = DADOS.clubes[sig];
    const cor = corViva(sig);
    // número da posição gigante, vazado, atrás (camada lenta da paralaxe)
    c.save(); c.globalAlpha = 0.16 * a;
    fonte(c, 900, 760); c.textAlign = 'right'; c.lineWidth = 4; c.strokeStyle = cor;
    c.strokeText(ORD(cl.pos), W - 80 + 40 * (1 - a) - lt * 10, 820);
    c.restore();
    // faixa diagonal na cor do clube
    c.save(); c.globalAlpha = 0.9 * a; c.fillStyle = rgba(cor, 0.85);
    c.beginPath(); c.moveTo(0, 690); c.lineTo(W * eOut(prog(lt, 0.1, 0.8)), 650); c.lineTo(W * eOut(prog(lt, 0.1, 0.8)), 664); c.lineTo(0, 704); c.fill(); c.restore();
    const ex = 420, ey = 470, eh = 330 * (0.85 + 0.15 * eBack(prog(lt, 0.1, 0.8)));
    escudo(c, sig, ex, ey - 10 * Math.sin(lt * 1.2), eh, { a });
    texto(c, ORD(cl.pos) + ' LUGAR', 700, 380, { tam: 54, peso: 800, cor, esp: 6, sombra: 10 });
    c.save(); c.globalAlpha = a;
    texto(c, cl.nome.toUpperCase(), 700 - 30 * (1 - a), 520, { tam: 150, peso: 900, sombra: 20, maxL: 1150 });
    texto(c, `${cl.of.pts} pontos · ${cl.of.v} vitórias · ${cl.of.e} empates · ${cl.of.d} derrotas`, 704, 590, { tam: 36, peso: 500, fam: 'Inter', cor: '#D5DAE2' });
    c.restore();
    particulas(c, lt, { n: 24, cor, seed: 21, alpha: 0.6 });
  } else {
    const tit = (p.args[0] || '').toUpperCase();
    c.save(); c.globalAlpha = a;
    texto(c, tit, W / 2, H / 2 + 40, { tam: 170, peso: 900, al: 'center', sombra: 24, esp: 4 * (1 - a) + 2 });
    c.fillStyle = COR.ambar; c.fillRect(W / 2 - 140 * a, H / 2 + 90, 280 * a, 8);
    c.restore();
  }
};

// ---------------------------------------------------------------- abertura do clube (foto do estádio + dados)
CENAS.abertura = (c, p, lt, D) => {
  const sig = p.clube, cl = DADOS.clubes[sig], cor = corViva(sig);
  if (!IMG[p.img]) fundo(c, lt, sig, { campo: 0.12, seed: 8 });
  const kb = p.k % 2 ? [0.42, 0.5, 1.18, 0.56, 0.48, 1.06] : [0.6, 0.5, 1.06, 0.45, 0.52, 1.18];
  foto(c, p.img, gradeClube(sig), lt / Math.max(D, 6), kb);
  degradeEsq(c, 0.92, 0.7); degradeBaixo(c, 0.7, 0.45);
  particulas(c, lt, { n: 30, cor: '#FFF', seed: 4, alpha: 0.35 });
  const a = eOut(prog(lt, 0.1, 0.8));
  // escudo com deslocamento de paralaxe (camada da frente se move mais que a foto)
  const px = 290 + 18 * Math.sin(lt * 0.4), py = 330;
  escudo(c, sig, px, py, 250 * (0.9 + 0.1 * a), { a });
  c.save(); c.globalAlpha = a;
  texto(c, ORD(cl.pos), 120, 650, { tam: 240, peso: 900, cor, sombra: 20 });
  const wpos = larguraTexto(c, ORD(cl.pos), { tam: 240, peso: 900 });
  texto(c, 'LUGAR', 140 + wpos, 560, { tam: 54, peso: 800, esp: 4 });
  texto(c, `${cl.of.pts} PONTOS`, 140 + wpos, 630, { tam: 54, peso: 800, cor: '#E6E9EE', esp: 2 });
  c.restore();
  // pílulas de números
  const itens = [[`${cl.of.v}-${cl.of.e}-${cl.of.d}`, 'vitórias, empates, derrotas'], [`${cl.of.gp}`, 'gols marcados'], [`${cl.of.gc}`, 'gols sofridos'], [`${cl.of.aproveitamento}%`, 'aproveitamento']];
  itens.forEach(([v, r], i) => {
    const u = eOut(prog(lt, 0.6 + i * 0.15, 0.6)); if (u <= 0) return;
    const x = 120 + i * 300, y = 720;
    c.save(); c.globalAlpha = u; c.translate(0, 20 * (1 - u));
    painel(c, x, y, 280, 130, { cor });
    texto(c, v, x + 30, y + 72, { tam: 62, peso: 900 });
    texto(c, r, x + 30, y + 108, { tam: 20, peso: 500, fam: 'Inter', cor: '#AEB5C1' });
    c.restore();
  });
  legendaFoto(c, p.legenda, 0.9 * eOut(prog(lt, 1.2, 0.8)));
  creditoFoto(c, p.img, eOut(prog(lt, 1.2, 0.8)));
};

// ---------------------------------------------------------------- foto de arquivo
CENAS.foto = (c, p, lt, D) => {
  if (!IMG[p.img]) fundo(c, lt, p.clube, { campo: 0.12, seed: 7 });
  const kbs = [[0.5, 0.55, 1.03, 0.5, 0.45, 1.16], [0.35, 0.5, 1.15, 0.62, 0.5, 1.05], [0.62, 0.45, 1.05, 0.4, 0.55, 1.15]];
  foto(c, p.img, p.clube ? gradeClube(p.clube) : 'natural', lt / Math.max(D, 5), kbs[p.k % 3]);
  degradeBaixo(c, 0.75, 0.4);
  particulas(c, lt, { n: 18, seed: 9, alpha: 0.25 });
  legendaFoto(c, p.legenda, 0.95 * eOut(prog(lt, 0.5, 0.8)));
  creditoFoto(c, p.img, eOut(prog(lt, 0.5, 0.8)));
};

// ---------------------------------------------------------------- frase em destaque (tipografia cinética)
CENAS.texto = (c, p, lt, D) => {
  const s = p.args[0] || '';
  fundo(c, lt, p.clube, { campo: 0.1, n: 70, seed: 17 });
  const ws = s.split(' ');
  fonte(c, 900, 150);
  const tot = ws.reduce((acc, w) => acc + c.measureText(w + ' ').width, 0);
  let x = W / 2 - tot / 2;
  const z = 1 + 0.05 * eIO(clamp(lt / Math.max(D, 3)));
  c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2);
  ws.forEach((w, i) => {
    const u = eOut(prog(lt, 0.1 + i * 0.22, 0.6));
    c.save(); c.globalAlpha = u;
    texto(c, w, x, H / 2 + 50 + 40 * (1 - u), { tam: 150, peso: 900, sombra: 24, cor: i === ws.length - 1 ? COR.ambar : COR.texto });
    c.restore();
    x += c.measureText(w + ' ').width + 0;
    fonte(c, 900, 150);
  });
  c.restore();
};

// ---------------------------------------------------------------- número grande
CENAS.numero = (c, p, lt, D) => {
  const v = Number(p.args[0]), rot = p.args[1] || '';
  const cor = p.clube ? corViva(p.clube) : COR.ambar;
  fundo(c, lt, p.clube, { campo: 0.14, seed: 23 });
  const u = prog(lt, 0.15, Math.min(1.6, D * 0.4));
  const a = eOut(prog(lt, 0, 0.5));
  c.save(); c.globalAlpha = a;
  const s = nf(contar(v, u));
  const tam = s.length > 7 ? 240 : 330;
  texto(c, s, W / 2, H / 2 + 80, { tam, peso: 900, al: 'center', cor, sombra: 30 });
  const ls = linhas(c, rot.toUpperCase(), 1400, { tam: 52, peso: 800, fam: 'Barlow Condensed' });
  ls.forEach((l, i) => texto(c, l, W / 2, H / 2 + 190 + i * 60, { tam: 52, peso: 800, al: 'center', esp: 3 }));
  c.restore();
  if (p.clube) escudo(c, p.clube, 160, 160, 120, { a: 0.9 * a });
};

// ---------------------------------------------------------------- manchete (com fonte)
CENAS.manchete = (c, p, lt, D) => {
  const m = DADOS.manchetes[p.args[0]];
  fundo(c, lt, p.clube, { campo: 0.08, seed: 31 });
  const a = eOut(prog(lt, 0.05, 0.7));
  const w = 1380, h = 470, x = (W - w) / 2, y = (H - h) / 2 + 30 * (1 - a);
  const ang = 0.06 * Math.sin(lt * 0.25);
  c.save(); c.globalAlpha = a;
  c.translate(W / 2, H / 2); c.rotate(-0.012); c.transform(1, 0, ang * 0.3, 1, 0, 0); c.translate(-W / 2, -H / 2);
  painel(c, x, y, w, h, { cor: p.clube ? corViva(p.clube) : COR.ambar, barra: 12 });
  const dom = [...new Set(m.fontes.map((k) => DADOS.fontes[k] || k))].join(' · ');
  texto(c, dom.toUpperCase(), x + 70, y + 80, { tam: 24, peso: 700, fam: 'Inter', cor: '#9AA3B2', esp: 2 });
  const ls = linhas(c, m.titulo, w - 140, { tam: 84, peso: 900, fam: 'Barlow Condensed' });
  ls.forEach((l, i) => texto(c, l, x + 70, y + 180 + i * 88, { tam: 84, peso: 900 }));
  const ts = linhas(c, m.texto, w - 140, { tam: 32, peso: 500 });
  ts.forEach((l, i) => { const u = eOut(prog(lt, 0.6 + i * 0.2, 0.6)); c.save(); c.globalAlpha = a * u; texto(c, l, x + 70, y + 210 + ls.length * 88 + i * 44, { tam: 32, peso: 500, fam: 'Inter', cor: '#D5DAE2' }); c.restore(); });
  c.restore();
};

// ---------------------------------------------------------------- mosaico dos 20 escudos (ordem da tabela final)
CENAS.mosaico = (c, p, lt, D) => {
  fundo(c, lt, null, { campo: 0.12, n: 60, seed: 41 });
  const tab = DADOS.tabela;
  const cols = 10, cw = 160, ch = 230, x0 = W / 2 - (cols * cw) / 2 + cw / 2, y0 = 370;
  const z = 1 + 0.06 * eIO(clamp(lt / Math.max(D, 3)));
  c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2);
  tab.forEach((r, i) => {
    const col = i % cols, lin = Math.floor(i / cols);
    const u = eBack(prog(lt, 0.1 + (col + lin * 2) * 0.07, 0.6));
    if (u <= 0) return;
    const x = x0 + col * cw, y = y0 + lin * ch + 8 * Math.sin(lt * 1.1 + i);
    escudo(c, r.sig, x, y, 120 * u, { a: clamp(u) });
    texto(c, ORD(r.pos), x, y + 100, { tam: 34, peso: 800, al: 'center', cor: r.pos <= 5 ? '#7CE0A3' : r.pos >= 17 ? '#FF7B85' : '#C9CED8' });
  });
  c.restore();
};

// ---------------------------------------------------------------- avaliação do clube (3 pontos)
CENAS.avaliacao = (c, p, lt, D) => {
  const sig = p.clube, cl = DADOS.clubes[sig], cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.1, seed: 53 });
  const a = eOut(prog(lt, 0, 0.6));
  // cada item entra quando a narração chega nele: o de 2027 na frase que fala de 2027, o do meio na frase seguinte
  // à primeira; o item em foco fica aceso e os anteriores recuam
  const fr = p.frases || [];
  const i27 = fr.findIndex((f) => /2027/.test(f[1]));
  const t27 = i27 > 0 ? fr[i27][0] : Math.min(D * 0.55, 3.7);
  const antes = fr.filter((f) => f[0] > 1.2 && f[0] < t27 - 1.5);
  const t1 = antes.length ? antes[0][0] : Math.max(1.6, t27 / 2);
  const tIn = [0.5, Math.min(t1, t27 - 0.8), t27];
  // (a aproximação lenta da câmera vem da DERIVA do main.js)
  const flut = 8 * Math.sin(lt * 0.7);
  escudo(c, sig, 330, 540 + flut, 300, { a });
  c.save(); c.globalAlpha = a;
  texto(c, 'AVALIAÇÃO', 640, 250, { tam: 46, peso: 800, cor, esp: 8 });
  texto(c, cl.nome.toUpperCase(), 640, 330, { tam: 84, peso: 900 });
  c.restore();
  const rot = [['✓', 'O que funcionou', '#2FBF71'], ['✕', 'O que pesou', '#E5484D'], ['→', '2027 · análise', COR.ambar]];
  const foco = tIn.reduce((f, t, i) => (lt >= t ? i : f), 0);
  cl.aval.forEach((txt, i) => {
    const u = eOut(prog(lt, tIn[i], 0.6)); if (u <= 0) return;
    const ativo = i === foco, k = eOut(prog(lt, tIn[Math.min(i + 1, 2)], 0.5));
    const recuo = ativo || i === 2 ? 0 : k; // itens que já passaram recuam um pouco
    const y = 400 + i * 170;
    c.save(); c.globalAlpha = u * (1 - 0.45 * recuo); c.translate(40 * (1 - u) + 14 * recuo, 0);
    painel(c, 640, y, 1160, 140, { cor: rot[i][2] });
    if (ativo) { // brilho que passa pelo painel em foco quando ele entra
      const sx = 640 + 1300 * eIO(prog(lt, tIn[i] + 0.2, 1.1)) - 120;
      const g = c.createLinearGradient(sx - 120, 0, sx + 120, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.save(); c.beginPath(); c.rect(640, y, 1160, 140); c.clip(); c.fillStyle = g; c.fillRect(640, y, 1160, 140); c.restore();
    }
    texto(c, rot[i][0], 690, y + 92, { tam: 64, peso: 900, cor: rot[i][2], al: 'center' });
    texto(c, rot[i][1].toUpperCase(), 750, y + 50, { tam: 22, peso: 800, cor: '#9AA3B2', esp: 3 });
    texto(c, txt, 750, y + 102, { tam: 44, peso: 700, maxL: 1020 });
    c.restore();
  });
  if (lt >= t27 - 0.01 && i27 > 0) seloProjecao(c, eOut(prog(lt, t27 + 0.3, 0.5)));
};

// ---------------------------------------------------------------- prêmio
CENAS.premio = (c, p, lt, D) => {
  const pr = DADOS.premios[p.args[0]];
  const sig = pr.clube || p.clube, cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.1, n: 70, seed: 61 });
  const a = eOut(prog(lt, 0, 0.6));
  if (p.img) { retrato(c, p.img, 1180, 180, 560, 720, lt / D, { cor: rgba(cor, 0.8) }); etiquetaAno(c, p.img, 1196, 884, { a: eOut(prog(lt, 0, 0.5)) }); }
  else escudo(c, sig, 1460, 540, 380, { a });
  // estrela / medalha vetorial
  c.save(); c.globalAlpha = a; c.translate(260, 300); c.rotate(lt * 0.2);
  c.fillStyle = COR.ambar; c.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 38 : 90; const an = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(r * Math.cos(an), r * Math.sin(an)); }
  c.fill(); c.restore();
  c.save(); c.globalAlpha = a;
  texto(c, pr.titulo.toUpperCase(), 160, 520, { tam: 74, peso: 900, maxL: 950 });
  pr.linhas.forEach((l, i) => { const u = eOut(prog(lt, 0.5 + i * 0.4, 0.6)); c.save(); c.globalAlpha = a * u; texto(c, l, 164, 600 + i * 64, { tam: i ? 40 : 52, peso: i ? 500 : 800, fam: i ? 'Inter' : 'Barlow Condensed', cor: i ? '#C9CED8' : cor, maxL: 950 }); c.restore(); });
  c.restore();
  if (p.img) creditoFoto(c, p.img, a);
  fontes(c, pr.fontes, a);
};

// ---------------------------------------------------------------- troféu
CENAS.trofeu = (c, p, lt, D) => {
  const qual = p.args[0];
  const a = eOut(prog(lt, 0, 0.6));
  if (qual === 'libertadores') {
    fundo(c, lt, 'PAL', { campo: 0.1, n: 80, seed: 71, corP: '#F5D27A' });
    retrato(c, p.img, 1020, 150, 780, 640, lt / D, { cor: 'rgba(245,210,122,0.7)', fy: 0.5 });
    c.save(); c.globalAlpha = a; texto(c, 'Estádio Centenário, Montevidéu: palco da final', 1030, 840, { tam: 24, peso: 500, fam: 'Inter', cor: '#D5DAE2' }); c.restore();
    c.save(); c.globalAlpha = a;
    texto(c, 'CAMPEÃO DA', 140, 330, { tam: 58, peso: 800, cor: '#F5D27A', esp: 6 });
    texto(c, 'LIBERTADORES', 140, 450, { tam: 150, peso: 900, sombra: 20 });
    c.restore();
    ['1999', '2020', '2021', '2026'].forEach((y, i) => {
      const u = eBack(prog(lt, 0.6 + i * 0.25, 0.6)); if (u <= 0) return;
      const x = 150 + i * 200;
      c.save(); c.globalAlpha = clamp(u); painel(c, x, 520, 180, 100, { fundo: i === 3 ? 'rgba(0,100,55,0.95)' : 'rgba(16,19,25,0.86)' });
      texto(c, y, x + 90, 590, { tam: 56, peso: 900, al: 'center', cor: i === 3 ? '#FFF' : '#C9CED8' }); c.restore();
    });
    c.save(); c.globalAlpha = eOut(prog(lt, 1.8, 0.6));
    texto(c, 'A terceira de Abel Ferreira', 150, 700, { tam: 44, peso: 600, fam: 'Inter', cor: '#E6E9EE' });
    c.restore();
    escudo(c, 'PAL', 230, 850, 150, { a });
    confete(c, lt - 0.5, ['#F5D27A', '#FFFFFF', '#17A05D'], 90, 7);
    creditoFoto(c, p.img, a);
  } else {
    fundo(c, lt, 'FLA', { campo: 0.14, n: 90, seed: 73, corP: '#F5D27A' });
    const anos = ['1980', '1982', '1983', '1992', '2009', '2019', '2020', '2025', '2026'];
    c.save(); c.globalAlpha = a;
    texto(c, String(contar(9, prog(lt, 0.1, 1.2))), 380, 660, { tam: 520, peso: 900, al: 'center', cor: '#E8233A', sombra: 40 });
    texto(c, 'TÍTULOS BRASILEIROS', 700, 420, { tam: 84, peso: 900 });
    texto(c, 'reconhecidos pela CBF', 704, 480, { tam: 36, peso: 500, fam: 'Inter', cor: '#C9CED8' });
    c.restore();
    anos.forEach((y, i) => {
      const u = eBack(prog(lt, 0.8 + i * 0.12, 0.5)); if (u <= 0) return;
      const x = 700 + (i % 5) * 220, yy = 560 + Math.floor(i / 5) * 120;
      c.save(); c.globalAlpha = clamp(u); painel(c, x, yy, 200, 96, { fundo: i === 8 ? 'rgba(200,16,46,0.95)' : 'rgba(16,19,25,0.86)' });
      texto(c, y, x + 100, yy + 66, { tam: 54, peso: 900, al: 'center' }); c.restore();
    });
    escudo(c, 'FLA', 1700, 200, 170, { a });
    confete(c, lt - 0.3, ['#E8233A', '#FFFFFF', '#141414', '#F5D27A'], 140, 9);
  }
};

// ---------------------------------------------------------------- créditos finais
CENAS.creditos = (c, p, lt, D) => {
  fundo(c, lt, null, { campo: 0.08, seed: 83 });
  const a = eOut(prog(lt, 0, 0.8));
  c.save(); c.globalAlpha = a;
  texto(c, 'BRASILEIRÃO 2026', W / 2, 250, { tam: 110, peso: 900, al: 'center' });
  texto(c, 'A HISTÓRIA COMPLETA', W / 2, 320, { tam: 46, peso: 800, al: 'center', cor: COR.ambar, esp: 8 });
  const ls = [
    'Dados: CBF (tabela e 380 resultados oficiais), Wikipédia, ge, ESPN e imprensa citada em cada tela.',
    'Recortes como turno, returno, casa, fora e sequências: contas nossas a partir dos resultados oficiais.',
    'Fotos: Wikimedia Commons, licenças livres (CC BY, CC BY-SA, CC0, domínio público), autor creditado em cada imagem.',
    'Escudos: marcas dos clubes, uso editorial sem alteração. Nenhuma imagem foi gerada por inteligência artificial.',
    'Projeções do capítulo de 2027 são análise nossa, não previsão. Lista completa de fontes e licenças na descrição.',
  ];
  ls.forEach((l, i) => { const u = eOut(prog(lt, 0.6 + i * 0.3, 0.6)); c.save(); c.globalAlpha = a * u; texto(c, l, W / 2, 470 + i * 64, { tam: 28, peso: 500, fam: 'Inter', al: 'center', cor: '#D5DAE2', maxL: 1700 }); c.restore(); });
  c.restore();
};
