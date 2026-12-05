// Gráficos esportivos com dados reais (tabela, evolução, corrida, sequências, turnos, casa/fora,
// comparações, desempate, mapa, linha do tempo, dinheiro, regras). Tudo lido de DADOS: nada inventado.
'use strict';

const jogosOrd = (sig) => DADOS.clubes[sig].jogos.slice().sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.rodada - b.rodada));
const dm = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };
const COR_R = { V: '#2FBF71', E: '#7C8594', D: '#E5484D' };

// coluna com volume (frente, topo e lateral): leitura 3D sem perder a escala
function coluna3d(c, x, yb, w, h, cor, prof = 26) {
  if (h <= 0) return;
  c.save();
  c.fillStyle = cor; c.fillRect(x, yb - h, w, h);
  const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
  c.fillStyle = g; c.fillRect(x, yb - h, w, h);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(x + w, yb - h); c.lineTo(x + w + prof, yb - h - prof * 0.6); c.lineTo(x + w + prof, yb - prof * 0.6); c.lineTo(x + w, yb); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.moveTo(x, yb - h); c.lineTo(x + prof, yb - h - prof * 0.6); c.lineTo(x + w + prof, yb - h - prof * 0.6); c.lineTo(x + w, yb - h); c.fill();
  c.restore();
}
// aproximação lenta de câmera (empurrão) em torno de um ponto
function empurra(c, lt, D, z = 0.05, cx = W / 2, cy = H / 2) {
  const k = 1 + z * eIO(clamp(lt / Math.max(D, 3)));
  c.translate(cx, cy); c.scale(k, k); c.translate(-cx, -cy);
}

// ---------------------------------------------------------------- tabela final animada (cartões que giram em 3D)
CENAS.tabela = (c, p, lt, D) => {
  fundo(c, lt, null, { campo: 0.08, seed: 101 });
  const V = DADOS.vagas;
  const zona = (s) => V.lib_grupos.includes(s) ? ['#2FBF71', 'Libertadores · fase de grupos'] : V.lib_previa.includes(s) ? ['#8FD9A8', 'Libertadores · fase preliminar'] : V.sula.includes(s) ? ['#3D8BFD', 'Sul-Americana'] : V.rebaixados.includes(s) ? ['#E5484D', 'Rebaixados'] : null;
  const a = eOut(prog(lt, 0, 0.5));
  c.save();
  tituloCena(c, 'Classificação final', 'Série A 2026 · 38 rodadas · CBF', a, COR.ambar);
  const x = 360, w = 1100, y0 = 205, rh = 40;
  const cols = [['P', 640], ['J', 735], ['V', 810], ['E', 880], ['D', 950], ['SG', 1040]];
  c.save(); c.globalAlpha = a;
  cols.forEach(([k, cx]) => texto(c, k, x + cx, y0 - 10, { tam: 24, peso: 800, al: 'center', cor: '#8A93A3' }));
  c.restore();
  DADOS.tabela.forEach((r, i) => {
    const u = eOut(prog(lt, 0.3 + i * 0.07, 0.55)); if (u <= 0) return;
    const y = y0 + i * rh, z = zona(r.sig);
    cartao3d(c, (1 - u) * 1.4, x + w / 2, y + rh / 2, (cc) => {
      cc.globalAlpha = u;
      const dx = -w / 2, dy = -rh / 2;
      ret(cc, dx, dy + 2, w, rh - 4, 8, i % 2 ? 'rgba(20,24,31,0.88)' : 'rgba(26,31,40,0.9)');
      if (z) { cc.fillStyle = z[0]; cc.fillRect(dx, dy + 2, 7, rh - 4); }
      texto(cc, String(r.pos), dx + 44, dy + 31, { tam: 28, peso: 800, al: 'center' });
      escudo(cc, r.sig, dx + 100, dy + rh / 2, 32, { semHalo: true, sombra: false });
      texto(cc, DADOS.clubes[r.sig].nome, dx + 135, dy + 31, { tam: 28, peso: 700 });
      const vs = [r.pts, r.j, r.v, r.e, r.d, (r.sg > 0 ? '+' : '') + r.sg];
      cols.forEach(([, cx], k) => texto(cc, String(vs[k]), dx + cx, dy + 31, { tam: 28, peso: k ? 600 : 900, al: 'center', fam: k ? 'Inter' : 'Barlow Condensed', cor: k ? '#D5DAE2' : '#FFF' }));
    });
  });
  // legenda das zonas
  const leg = [['#2FBF71', 'Libertadores (grupos)'], ['#8FD9A8', 'Libertadores (preliminar)'], ['#3D8BFD', 'Sul-Americana'], ['#E5484D', 'Rebaixados']];
  const la = eOut(prog(lt, 1.8, 0.6));
  c.save(); c.globalAlpha = la;
  leg.forEach(([cor, s], i) => { const lx = x + w + 70, ly = y0 + 40 + i * 50; c.fillStyle = cor; c.fillRect(lx, ly, 18, 18); texto(c, s, lx + 30, ly + 16, { tam: 22, peso: 500, fam: 'Inter', cor: '#C9CED8' }); });
  texto(c, 'Grêmio: vaga como finalista', x + w + 70, y0 + 280, { tam: 20, peso: 500, fam: 'Inter', cor: '#8A93A3' });
  texto(c, 'da Copa do Brasil', x + w + 70, y0 + 306, { tam: 20, peso: 500, fam: 'Inter', cor: '#8A93A3' });
  c.restore();
  c.restore();
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- evolução da posição rodada a rodada
CENAS.evolucao = (c, p, lt, D) => {
  const sig = p.args[0] || p.clube, cl = DADOS.clubes[sig], cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.06, seed: 111 });
  const a = eOut(prog(lt, 0, 0.5));
  const x0 = 250, x1 = 1680, y0 = 260, y1 = 930;
  const X = (r) => x0 + (r - 1) / 37 * (x1 - x0), Y = (pos) => y0 + (pos - 1) / 19 * (y1 - y0);
  c.save(); empurra(c, lt, D, 0.04, X(38), Y(cl.pos));
  tituloCena(c, `${cl.curto} · posição rodada a rodada`, 'Classificação depois de cada rodada · cálculo a partir dos resultados oficiais da CBF', a, cor);
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(47,191,113,0.10)'; c.fillRect(x0, Y(1) - 17, x1 - x0, Y(4) - Y(1) + 34);
  c.fillStyle = 'rgba(229,72,77,0.12)'; c.fillRect(x0, Y(17) - 17, x1 - x0, Y(20) - Y(17) + 34);
  texto(c, '4 PRIMEIROS', x0 + 14, Y(1) - 24, { tam: 22, peso: 800, cor: '#7CE0A3', esp: 2 });
    texto(c, 'ZONA DE REBAIXAMENTO', x0 + 14, Y(20) + 44, { tam: 22, peso: 800, cor: '#FF8A92', esp: 2 });
  [1, 5, 10, 15, 20].forEach((q) => { texto(c, q + 'º', x0 - 24, Y(q) + 9, { tam: 26, peso: 700, al: 'right', cor: '#8A93A3' }); c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x0, Y(q), x1 - x0, 1); });
  [1, 10, 19, 20, 30, 38].forEach((r) => texto(c, String(r), X(r), y1 + 50, { tam: 24, peso: 600, al: 'center', cor: '#8A93A3', fam: 'Inter' }));
  texto(c, 'RODADA', (x0 + x1) / 2, y1 + 92, { tam: 22, peso: 800, al: 'center', cor: '#6B7382', esp: 3 });
  c.restore();
  const u = eIO(prog(lt, 0.4, Math.min(D * 0.55, 6)));
  const n = 1 + u * 37;
  const P = cl.posr;
  c.save(); c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = cor; c.shadowColor = cor; c.shadowBlur = 18;
  c.beginPath();
  for (let r = 1; r <= Math.floor(n); r++) { const px = X(r), py = Y(P[r - 1]); r === 1 ? c.moveTo(px, py) : c.lineTo(px, py); }
  const rf = Math.floor(n), fr = n - rf;
  let hx = X(rf), hy = Y(P[rf - 1]);
  if (rf < 38) { hx = lerp(X(rf), X(rf + 1), fr); hy = lerp(Y(P[rf - 1]), Y(P[rf]), fr); c.lineTo(hx, hy); }
  c.stroke(); c.restore();
  // pontos de cada rodada já percorrida
  for (let r = 1; r <= rf; r++) { c.fillStyle = '#FFF'; c.beginPath(); c.arc(X(r), Y(P[r - 1]), 4, 0, Math.PI * 2); c.fill(); }
  escudo(c, sig, hx, hy - 46, 62, {});
  // anotações: pior e melhor posição (aparecem depois que a linha passa por elas)
  const pior = Math.max(...P), melhor = Math.min(...P);
  const rp = P.indexOf(pior) + 1, rm = P.lastIndexOf(melhor) + 1;
  [[rp, pior, 'pior posição', '#FF8A92'], [rm, melhor, 'melhor posição', '#7CE0A3']].forEach(([r, q, s, cc], i) => {
    if (n < r || (i === 1 && rm === rp)) return;
    const ua = eOut(clamp((n - r) / 3));
    c.save(); c.globalAlpha = ua * a;
    const ly = q > 10 ? Y(q) - 34 : Y(q) + 52;
    texto(c, `${q}º · ${s} (rodada ${r})`, clamp(X(r), x0 + 160, x1 - 160), ly, { tam: 28, peso: 800, al: 'center', cor: cc, sombra: 8 });
    c.restore();
  });
  c.restore();
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- corrida pelo título (pontos acumulados e líder de cada rodada)
CENAS.corrida = (c, p, lt, D) => {
  fundo(c, lt, null, { campo: 0.06, seed: 121 });
  const a = eOut(prog(lt, 0, 0.5));
  const x0 = 220, x1 = 1640, y0 = 240, y1 = 780;
  const X = (r) => x0 + r / 38 * (x1 - x0), Y = (pt) => y1 - pt / 85 * (y1 - y0);
  tituloCena(c, 'A corrida pelo título', 'Pontos acumulados rodada a rodada · CBF', a, COR.ambar);
  // depois do traçado, a câmera se aproxima da virada (rodada 26), onde o Flamengo passa à frente
  c.save(); c.beginPath(); c.rect(0, 200, W, 630); c.clip();
  const zc = eIO(prog(lt, 9, Math.max(3, D - 11)));
  { const k = 1 + 0.22 * zc, cx = X(26), cy = Y(48); c.translate(cx, cy); c.scale(k, k); c.translate(-cx, -cy); }
  c.save(); c.globalAlpha = a;
  [0, 20, 40, 60, 80].forEach((q) => { texto(c, String(q), x0 - 20, Y(q) + 8, { tam: 24, peso: 600, al: 'right', cor: '#8A93A3', fam: 'Inter' }); c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x0, Y(q), x1 - x0, 1); });
  [1, 10, 19, 29, 38].forEach((r) => texto(c, String(r), X(r), y1 + 36, { tam: 22, peso: 600, al: 'center', cor: '#8A93A3', fam: 'Inter' }));
  c.restore();
  const u = eIO(prog(lt, 0.4, Math.min(D * 0.6, 8)));
  const n = u * 38;
  ['PAL', 'FLA'].forEach((s) => {
    const P = [0, ...DADOS.clubes[s].ptsr], cor = corViva(s);
    c.save(); c.lineWidth = 6; c.strokeStyle = cor; c.shadowColor = cor; c.shadowBlur = 14; c.beginPath();
    const rf = Math.floor(n);
    for (let r = 0; r <= rf; r++) { r ? c.lineTo(X(r), Y(P[r])) : c.moveTo(X(0), Y(0)); }
    let hx = X(rf), hy = Y(P[rf]);
    if (rf < 38) { hx = lerp(X(rf), X(rf + 1), n - rf); hy = lerp(Y(P[rf]), Y(P[rf + 1]), n - rf); c.lineTo(hx, hy); }
    c.stroke(); c.restore();
    escudo(c, s, hx + 40, hy, 54, {});
    texto(c, String(Math.round(lerp(P[rf], P[Math.min(38, rf + 1)], n - rf))), hx + 76, hy + 12, { tam: 34, peso: 900, cor });
  });
  c.restore(); // fim da câmera do gráfico; a faixa do líder fica fixa
  // faixa do líder de cada rodada
  const lider = [];
  for (let r = 1; r <= 38; r++) lider.push(Object.keys(DADOS.clubes).find((s) => DADOS.clubes[s].posr[r - 1] === 1));
  const fy = 860;
  c.save(); c.globalAlpha = a;
  texto(c, 'LÍDER DEPOIS DE CADA RODADA', x0, fy - 16, { tam: 22, peso: 800, cor: '#8A93A3', esp: 2 });
  for (let r = 1; r <= Math.min(38, Math.ceil(n)); r++) { c.fillStyle = corViva(lider[r - 1]); c.fillRect(X(r - 1) + 1, fy, (x1 - x0) / 38 - 2, 26); }
  // rótulos dos trechos de liderança
  let ini = 1;
  for (let r = 2; r <= 39; r++) {
    if (r === 39 || lider[r - 1] !== lider[ini - 1]) {
      if (n >= r - 1 && r - ini >= 3) {
        const xm = (X(ini - 1) + X(r - 1)) / 2;
        escudo(c, lider[ini - 1], xm, fy + 62, 40, { semHalo: true });
        texto(c, `${ini}ª–${r - 1}ª`, xm, fy + 112, { tam: 22, peso: 700, al: 'center', cor: '#C9CED8', fam: 'Inter' });
      }
      ini = r;
    }
  }
  c.restore();
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- sequência (resultados em ordem cronológica, trecho destacado)
CENAS.sequencia = (c, p, lt, D) => {
  const sig = p.clube, cor = corViva(sig);
  const [ra, rb] = p.args[0].slice(1).split('-r').map(Number);
  const js = jogosOrd(sig), ord = js.map((j) => j.rodada);
  const i0 = ord.indexOf(ra), i1 = ord.indexOf(rb);
  const tr = js.slice(i0, i1 + 1).map((j) => j.r);
  const nn = tr.length;
  const tipo = tr.every((r) => r === 'V') ? 'vitórias seguidas' : tr.every((r) => r === 'D') ? 'derrotas seguidas' : !tr.includes('V') ? 'jogos sem vencer' : !tr.includes('D') ? 'jogos sem perder' : 'jogos';
  const corT = tipo.includes('vit') || tipo.includes('perder') ? '#2FBF71' : '#E5484D';
  fundo(c, lt, sig, { campo: 0.08, seed: 131 });
  const a = eOut(prog(lt, 0, 0.5));
  c.save(); empurra(c, lt, D, 0.04, W / 2, 560);
  escudo(c, sig, 190, 170, 120, { a });
  c.save(); c.globalAlpha = a;
  const k = Math.min(nn, Math.ceil(prog(lt, 0.6, Math.min(2.5, D * 0.4)) * nn));
  texto(c, String(k), 290, 230, { tam: 170, peso: 900, cor: corT, sombra: 20 });
  texto(c, tipo.toUpperCase(), 300 + larguraTexto(c, String(nn), { tam: 170, peso: 900 }) + 20, 190, { tam: 64, peso: 900 });
  texto(c, `de ${dm(js[i0].data)} a ${dm(js[i1].data)} · ${DADOS.clubes[sig].curto} no Brasileirão`, 304 + larguraTexto(c, String(nn), { tam: 170, peso: 900 }) + 20, 236, { tam: 30, peso: 500, fam: 'Inter', cor: '#C9CED8' });
  c.restore();
  const r0 = 30, sp = 84, xs = W / 2 - 9 * sp;
  js.forEach((j, i) => {
    const lin = i < 19 ? 0 : 1, col = i % 19;
    const x = xs + col * sp, y = 520 + lin * 190;
    const dentro = i >= i0 && i <= i1;
    const u = eBack(prog(lt, 0.15 + i * 0.025, 0.4)); if (u <= 0) return;
    const ativo = dentro ? eOut(prog(lt, 0.6 + (i - i0) * Math.min(2.5, D * 0.4) / nn, 0.3)) : 0;
    c.save(); c.globalAlpha = clamp(u) * (dentro ? 0.5 + 0.5 * ativo : 0.28);
    c.translate(x, y); c.scale(clamp(u, 0, 1.2) * (1 + 0.12 * ativo), clamp(u, 0, 1.2) * (1 + 0.12 * ativo));
    if (dentro && ativo > 0.5) { c.shadowColor = COR_R[j.r]; c.shadowBlur = 24; }
    c.fillStyle = COR_R[j.r]; c.beginPath(); c.arc(0, 0, r0, 0, Math.PI * 2); c.fill();
    c.shadowBlur = 0;
    texto(c, j.r, 0, 12, { tam: 34, peso: 900, al: 'center', cor: '#FFF' });
    c.restore();
    if (dentro && ativo > 0.5) { c.save(); c.globalAlpha = a * 0.85; escudo(c, j.adv, x, y + 62, 34, { semHalo: true, sombra: false }); c.restore(); }
  });
  // colchete do trecho
  const ua = eOut(prog(lt, 0.6 + Math.min(2.5, D * 0.4), 0.5));
  c.save(); c.globalAlpha = ua; c.strokeStyle = corT; c.lineWidth = 4;
  for (let lin = 0; lin < 2; lin++) {
    const a0 = Math.max(i0, lin * 19), a1 = Math.min(i1, lin * 19 + 18); if (a0 > a1) continue;
    const xa = xs + (a0 % 19) * sp - 40, xb = xs + (a1 % 19) * sp + 40, y = 520 + lin * 190 - 52;
    c.beginPath(); c.moveTo(xa, y + 12); c.lineTo(xa, y); c.lineTo(xb, y); c.lineTo(xb, y + 12); c.stroke();
  }
  c.restore();
  c.save(); c.globalAlpha = a;
  texto(c, 'V vitória · E empate · D derrota · em ordem cronológica, 38 jogos', W / 2, 960, { tam: 24, peso: 500, fam: 'Inter', al: 'center', cor: '#8A93A3' });
  c.restore();
  c.restore();
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- duas colunas 3D (turno × returno, casa × fora)
function duasColunas(c, p, lt, D, itens, titulo, sub) {
  const sig = p.clube, cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.1, seed: 141 });
  const a = eOut(prog(lt, 0, 0.5));
  c.save(); empurra(c, lt, D, 0.04, W / 2, 700);
  tituloCena(c, titulo, sub, a, cor);
  escudo(c, sig, 1700, 160, 120, { a });
  const yb = 860, esc = 9.5, w = 240;
  c.save(); c.globalAlpha = a * 0.6;
  [0, 15, 30, 45, 57].forEach((q) => { c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(420, yb - q * esc, 1100, 1); texto(c, String(q), 400, yb - q * esc + 8, { tam: 22, peso: 600, al: 'right', fam: 'Inter', cor: '#8A93A3' }); });
  texto(c, 'máximo possível: 57 pontos', 1520, yb - 57 * esc - 12, { tam: 20, peso: 500, al: 'right', fam: 'Inter', cor: '#8A93A3' });
  c.restore();
  itens.forEach((it, i) => {
    const x = 560 + i * 560, u = eOut(prog(lt, 0.4 + i * 0.6, 1.1));
    const h = it.d.pts * esc * u;
    coluna3d(c, x, yb, w, h, i ? rgba(cor, 0.95) : rgba(cor, 0.6));
    c.save(); c.globalAlpha = clamp(u * 1.5);
    texto(c, String(Math.round(it.d.pts * u)), x + w / 2, yb - h - 40, { tam: 96, peso: 900, al: 'center', sombra: 16 });
    texto(c, it.rot.toUpperCase(), x + w / 2, yb + 52, { tam: 36, peso: 900, al: 'center', esp: 2 });
    texto(c, `${it.d.v}V ${it.d.e}E ${it.d.d}D · ${it.d.pos}ª campanha${it.sub || ''}`, x + w / 2, yb + 92, { tam: 24, peso: 500, al: 'center', fam: 'Inter', cor: '#C9CED8' });
    c.restore();
  });
  const dif = itens[1].d.pts - itens[0].d.pts;
  const ud = eBack(prog(lt, 1.8, 0.6));
  if (ud > 0) {
    c.save(); c.globalAlpha = clamp(ud); c.translate(W / 2 + 120, 420); c.scale(ud, ud);
    painel(c, -90, -50, 180, 100, { fundo: dif >= 0 ? 'rgba(25,120,70,0.95)' : 'rgba(170,40,48,0.95)' });
    texto(c, (dif > 0 ? '+' : dif < 0 ? '−' : '') + Math.abs(dif), 0, 24, { tam: 70, peso: 900, al: 'center' });
    c.restore();
  }
  c.restore();
  fontes(c, ['cbf_tabela'], a, 'Recorte e posições: cálculo nosso com os resultados oficiais');
}
CENAS.turnos = (c, p, lt, D) => {
  const cl = DADOS.clubes[p.clube];
  duasColunas(c, p, lt, D, [{ rot: '1º turno', d: cl.turno }, { rot: 'Returno', d: cl.returno }], 'Primeiro turno × returno', 'Pontos em cada metade do campeonato (19 jogos)');
};
CENAS.casafora = (c, p, lt, D) => {
  const cl = DADOS.clubes[p.clube];
  duasColunas(c, p, lt, D, [{ rot: 'Em casa', d: cl.casa }, { rot: 'Fora', d: cl.fora }], 'Mandante × visitante', `Pontos como mandante e como visitante (19 jogos cada)`);
};

// ---------------------------------------------------------------- comparações
const TOP4 = DADOS.tabela.slice(0, 4).map((r) => r.sig), REB = DADOS.vagas.rebaixados;
const DUELOS = {
  vasco_rbb: { a: 'RBB', b: 'VAS', tit: 'Empate até o saldo', linhas: [['Pontos', (s) => DADOS.clubes[s].of.pts], ['Vitórias', (s) => DADOS.clubes[s].of.v], ['Saldo de gols', (s) => DADOS.clubes[s].of.sg, true], ['Pontos nos últimos 10 jogos', (s) => DADOS.clubes[s].ult10.pts], ['Posição final', (s) => DADOS.clubes[s].pos + 'º']] },
  atp_ctb: { a: 'ATP', b: 'CTB', tit: 'Os dois promovidos de Curitiba', linhas: [['Pontos', (s) => DADOS.clubes[s].of.pts, true], ['Posição final', (s) => DADOS.clubes[s].pos + 'º'], ['Vitórias', (s) => DADOS.clubes[s].of.v], ['Gols marcados', (s) => DADOS.clubes[s].of.gp], ['Saldo de gols', (s) => DADOS.clubes[s].of.sg]] },
};
CENAS.comparacao = (c, p, lt, D) => {
  const id = p.args[0];
  const a = eOut(prog(lt, 0, 0.5));
  if (DUELOS[id]) {
    const d = DUELOS[id];
    fundo(c, lt, d.a, { campo: 0.08, seed: 151 });
    tituloCena(c, d.tit, 'Campanhas no Brasileirão 2026 · CBF', a, COR.ambar);
    const xa = 560, xb = 1360;
    [d.a, d.b].forEach((s, i) => {
      const u = eBack(prog(lt, 0.2 + i * 0.2, 0.6));
      escudo(c, s, i ? xb : xa, 330, 170 * clamp(u, 0, 1.1), { a: clamp(u) });
      c.save(); c.globalAlpha = clamp(u); texto(c, DADOS.clubes[s].nome.toUpperCase(), i ? xb : xa, 460, { tam: 44, peso: 900, al: 'center' }); c.restore();
    });
    d.linhas.forEach(([rot, f, chave], i) => {
      const u = eOut(prog(lt, 0.8 + i * 0.35, 0.5)); if (u <= 0) return;
      const y = 540 + i * 86;
      c.save(); c.globalAlpha = u;
      painel(c, 360, y, 1200, 72, { fundo: chave ? 'rgba(245,183,0,0.18)' : 'rgba(16,19,25,0.8)', r: 12 });
      const va = f(d.a), vb = f(d.b);
      const fmt = (v) => (typeof v === 'number' && rot.startsWith('Saldo') && v > 0 ? '+' + v : String(v));
      texto(c, fmt(va), xa, y + 52, { tam: 46, peso: 900, al: 'center', cor: chave ? COR.ambar : '#FFF' });
      texto(c, fmt(vb), xb, y + 52, { tam: 46, peso: 900, al: 'center', cor: chave ? COR.ambar : '#FFF' });
      texto(c, rot.toUpperCase(), W / 2, y + 47, { tam: 26, peso: 800, al: 'center', cor: chave ? COR.ambar : '#AEB5C1', esp: 2 });
      c.restore();
    });
    fontes(c, ['cbf_tabela'], a);
    return;
  }
  // contra os de cima × contra os de baixo
  const sig = p.clube, cl = DADOS.clubes[sig], cor = corViva(sig);
  fundo(c, lt, sig, { campo: 0.08, seed: 153 });
  tituloCena(c, 'Contra quem estava em cima e embaixo', `${cl.curto} · confrontos com os 4 primeiros e com os 4 rebaixados`, a, cor);
  const blocos = [['g4', 'CONTRA OS 4 PRIMEIROS', TOP4, '#2FBF71'], ['z4', 'CONTRA OS 4 REBAIXADOS', REB, '#E5484D']];
  blocos.forEach(([k, rot, sigs, cc], i) => {
    const d = cl[k], foco = k === id;
    const u = eOut(prog(lt, 0.3 + i * 0.5, 0.7)); if (u <= 0) return;
    const x = 200 + i * 800, y = 290, w = 720, h = 560;
    c.save(); c.globalAlpha = u * (foco ? 1 : 0.72);
    c.translate(x + w / 2, y + h / 2); const s = foco ? 1 + 0.03 * eOut(prog(lt, 1.5, 0.6)) : 0.97; c.scale(s, s); c.translate(-(x + w / 2), -(y + h / 2));
    painel(c, x, y, w, h, { cor: cc, barra: 10 });
    texto(c, rot, x + 50, y + 70, { tam: 34, peso: 900, cor: cc, esp: 2 });
    sigs.filter((q) => q !== sig).forEach((q, j) => escudo(c, q, x + 90 + j * 110, y + 150, 76, { semHalo: true }));
    texto(c, String(contar(d.pts, prog(lt, 0.6 + i * 0.5, 1))), x + 50, y + 360, { tam: 180, peso: 900, sombra: 16 });
    texto(c, d.pts === 1 ? 'PONTO' : 'PONTOS', x + 70 + larguraTexto(c, String(d.pts), { tam: 180, peso: 900 }), y + 300, { tam: 46, peso: 900 });
    texto(c, `em ${d.j} jogos`, x + 70 + larguraTexto(c, String(d.pts), { tam: 180, peso: 900 }), y + 352, { tam: 36, peso: 500, fam: 'Inter', cor: '#C9CED8' });
    texto(c, `${d.v} vitórias · ${d.e} empates · ${d.d} derrotas`, x + 50, y + 440, { tam: 32, peso: 600, fam: 'Inter', cor: '#E6E9EE' });
    texto(c, `gols: ${d.gp} marcados, ${d.gc} sofridos`, x + 50, y + 490, { tam: 28, peso: 500, fam: 'Inter', cor: '#AEB5C1' });
    c.restore();
  });
  fontes(c, ['cbf_tabela'], a, 'Recorte: cálculo nosso com os resultados oficiais');
};

// ---------------------------------------------------------------- desempate (critérios lado a lado)
CENAS.desempate = (c, p, lt, D) => {
  const sig = p.clube, pts = DADOS.clubes[sig].of.pts;
  const grupo = DADOS.tabela.filter((r) => r.pts === pts);
  const crit = [['pts', 'Pontos'], ['v', 'Vitórias'], ['sg', 'Saldo'], ['gp', 'Gols pró'], ['ca', 'Amarelos']];
  // critério que separou o clube do vizinho mais parecido
  const iS = grupo.findIndex((r) => r.sig === sig);
  const viz = [grupo[iS - 1], grupo[iS + 1]].filter(Boolean);
  let decisivo = 1, par = viz[0];
  viz.forEach((v) => { const k = crit.findIndex(([q]) => grupo[iS][q] !== v[q]); if (k > decisivo || par === viz[0] && k >= decisivo) { decisivo = k; par = v; } });
  fundo(c, lt, sig, { campo: 0.08, seed: 161 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, `${pts} pontos para três clubes`, 'Ordem definida pelos critérios de desempate do regulamento · CBF', a, corViva(sig));
  const x0 = 360, cw = 230, y0 = 360, rh = 150;
  crit.forEach(([, rot], k) => {
    const u = eOut(prog(lt, 0.5 + k * 0.45, 0.5)); if (u <= 0) return;
    const x = x0 + 330 + k * cw;
    c.save(); c.globalAlpha = u;
    if (k === decisivo) { const g = eOut(prog(lt, 0.5 + k * 0.45 + 0.3, 0.5)); c.fillStyle = `rgba(245,183,0,${0.16 * g})`; ret(c, x - cw / 2 + 10, y0 - 70, cw - 20, rh * grupo.length + 70, 14, `rgba(245,183,0,${0.16 * g})`); }
    texto(c, rot.toUpperCase(), x, y0 - 22, { tam: 26, peso: 800, al: 'center', cor: k === decisivo ? COR.ambar : '#AEB5C1', esp: 2 });
    grupo.forEach((r, i) => texto(c, (r[crit[k][0]] > 0 && crit[k][0] === 'sg' ? '+' : '') + r[crit[k][0]], x, y0 + i * rh + 92, { tam: 64, peso: 900, al: 'center', cor: k === decisivo && (r.sig === sig || r.sig === par.sig) ? COR.ambar : '#FFF' }));
    c.restore();
  });
  grupo.forEach((r, i) => {
    const u = eOut(prog(lt, 0.2 + i * 0.2, 0.5));
    c.save(); c.globalAlpha = u * (r.sig === sig || r.sig === par.sig ? 1 : 0.7);
    painel(c, x0 - 200, y0 + i * rh + 14, 1500, rh - 24, { cor: corViva(r.sig), fundo: 'rgba(16,19,25,0.6)' });
    texto(c, r.pos + 'º', x0 - 150, y0 + i * rh + 96, { tam: 56, peso: 900, cor: '#C9CED8' });
    escudo(c, r.sig, x0 - 30, y0 + i * rh + 76, 84, { semHalo: true });
    texto(c, DADOS.clubes[r.sig].curto.toUpperCase(), x0 + 30, y0 + i * rh + 92, { tam: 40, peso: 900 });
    c.restore();
  });
  c.save(); c.globalAlpha = eOut(prog(lt, 0.5 + crit.length * 0.45 + 0.5, 0.6));
  texto(c, `Critério que separou ${DADOS.clubes[sig].curto} e ${DADOS.clubes[par.sig].curto}: ${crit[decisivo][1].toLowerCase()}${crit[decisivo][0] === 'ca' ? ' (menos cartões fica à frente)' : ''}`, W / 2, 900, { tam: 32, peso: 600, fam: 'Inter', al: 'center', cor: '#E6E9EE' });
  c.restore();
  fontes(c, ['cbf_tabela'], a);
};

// ---------------------------------------------------------------- mapa 3D dos clubes (Brasil inclinado, escudos em pé)
CENAS.mapa = (c, p, lt, D) => {
  const promo = p.args[0] === 'promovidos';
  const PROMO = ['ATP', 'CTB', 'CHA', 'REM'];
  fundo(c, lt, null, { campo: 0.0, semCampo: true, seed: 171, n: 50 });
  const a = eOut(prog(lt, 0, 0.7));
  const ang = 0.62 + 0.05 * Math.sin(lt * 0.12) - 0.1 * (1 - a);
  const esc = 27, lon0 = -52, lat0 = -14;
  const cx = W * 0.5 + (promo ? 60 : 0), cy = H * 0.56, foco = 1500;
  const giro = 0.04 * Math.sin(lt * 0.1);
  const pr = (lon, lat, plano) => {
    let x = plano ? lon : (lon - lon0) * esc, y = plano ? lat : -(lat - lat0) * esc;
    const xr = x * Math.cos(giro) - y * Math.sin(giro), yr = x * Math.sin(giro) + y * Math.cos(giro);
    const Y = yr * Math.cos(ang), Z = yr * Math.sin(ang);
    const k = foco / (foco + Z);
    return [cx + xr * k, cy + Y * k, k];
  };
  // contorno com volume (camada de baixo deslocada = espessura)
  c.save(); c.globalAlpha = a;
  for (const camada of [1, 0]) {
    c.beginPath();
    for (const poly of window.BRASIL) poly.forEach(([lon, lat], i) => { const [x, y] = pr(lon, lat); i ? c.lineTo(x, y + camada * 14) : c.moveTo(x, y + camada * 14); });
    if (camada) { c.fillStyle = 'rgba(8,10,14,0.9)'; c.fill(); }
    else {
      const g = c.createLinearGradient(0, cy - 400, 0, cy + 400); g.addColorStop(0, '#1F2A3A'); g.addColorStop(1, '#141C28');
      c.fillStyle = g; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(160,190,230,0.45)'; c.stroke();
    }
  }
  c.restore();
  // escudos em pé, afastados entre si por repulsão (cada um ligado ao ponto da sua cidade)
  const L = layoutMapa(esc, lon0, lat0, promo ? PROMO : null);
  const itens = L.map((q) => { const [x0, y0, k] = pr(q.ax, q.ay, true); const [x, y] = pr(q.x, q.y, true); return { s: q.s, x0, y0, x, y, k }; });
  itens.sort((p1, p2) => p1.y - p2.y);
  itens.forEach((it, i) => {
    const u = eBack(prog(lt, 0.4 + i * 0.05, 0.5)); if (u <= 0) return;
    const real = !promo || PROMO.includes(it.s);
    c.save(); c.globalAlpha = clamp(u) * (real ? 1 : 0.22);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.ellipse(it.x0, it.y0, 10 * it.k, 4 * it.k, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(it.x0, it.y0); c.lineTo(it.x, it.y); c.stroke();
    c.fillStyle = corViva(it.s); c.beginPath(); c.arc(it.x0, it.y0, 5 * it.k, 0, Math.PI * 2); c.fill();
    const hh = (promo && real ? 84 : 58) * it.k * clamp(u, 0, 1.15);
    escudo(c, it.s, it.x, it.y - hh * 0.55, hh, { semHalo: !(promo && real) });
    if (promo && real) texto(c, DADOS.clubes[it.s].curto, it.x, it.y + 30 * it.k, { tam: 30, peso: 900, al: 'center', sombra: 8 });
    c.restore();
  });
  c.save(); c.globalAlpha = a;
  if (promo) tituloCena(c, 'Os quatro que subiram', 'Promovidos da Série B 2025', a, COR.ambar);
  else tituloCena(c, '20 clubes · 380 jogos', 'De Belém a Porto Alegre · 28 de janeiro a 2 de dezembro', a, COR.ambar);
  c.restore();
  fontes(c, ['cbf_clubes'], a, 'Mapa: Natural Earth (domínio público)');
};

// posição dos escudos no plano do mapa: começa no ponto da cidade e se afasta dos vizinhos (determinístico, em cache)
const _LAYOUT = {};
function layoutMapa(esc, lon0, lat0, foco) {
  const key = (foco || []).join('');
  if (_LAYOUT[key]) return _LAYOUT[key];
  const ps = Object.entries(DADOS.clubes).map(([s, cl], i) => {
    const ax = (cl.lon - lon0) * esc, ay = -(cl.lat - lat0) * esc;
    return { s, ax, ay, x: ax + Math.cos(i * 2.4) * 6, y: ay - 40 + Math.sin(i * 2.4) * 6, r: foco ? (foco.includes(s) ? 170 : 40) : 78 };
  });
  for (let it = 0; it < 400; it++) {
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const A = ps[i], B = ps[j]; let dx = B.x - A.x, dy = (B.y - A.y) * 1.3; const d = Math.hypot(dx, dy) || 0.01, m = (A.r + B.r) / 2;
      if (d < m) { const f = (m - d) / d * 0.5; dx *= f; dy *= f / 1.3; A.x -= dx; A.y -= dy; B.x += dx; B.y += dy; }
    }
    ps.forEach((q) => { q.x += (q.ax - q.x) * 0.03; q.y += (q.ay - 45 - q.y) * 0.03; });
  }
  return (_LAYOUT[key] = ps);
}

// ---------------------------------------------------------------- linha do tempo da temporada (câmera percorre)
CENAS.linha_tempo = (c, p, lt, D) => {
  const ev = DADOS.linha_tempo;
  fundo(c, lt, null, { campo: 0.08, seed: 181 });
  const a = eOut(prog(lt, 0, 0.5));
  const passo = 430, larg = (ev.length - 1) * passo;
  const cam = eIO(prog(lt, 0.3, Math.max(2, D - 1.5))) * Math.max(0, larg - (W - 520));
  const y = 600;
  tituloCena(c, 'A temporada em datas', 'Brasileirão 2026', a, COR.ambar);
  c.save(); c.translate(260 - cam, 0);
  c.globalAlpha = a; c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-100, y - 2, larg + 300, 4);
  ev.forEach(([data, s], i) => {
    const x = i * passo;
    const vis = (x - cam + 260) / W;
    const u = eOut(clamp((1.05 - vis) * 4)) * eOut(prog(lt, 0.2 + i * 0.1, 0.5));
    c.save(); c.globalAlpha = a * clamp(u);
    const cima = i % 2 === 0;
    c.fillStyle = COR.ambar; c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x - 1, cima ? y - 120 : y + 12, 2, 108);
    painel(c, x - 30, cima ? y - 300 : y + 120, 380, 180, { cor: COR.ambar });
    texto(c, data, x, cima ? y - 230 : y + 190, { tam: 48, peso: 900, cor: COR.ambar });
    linhas(c, s, 320, { tam: 30, peso: 600, fam: 'Inter' }).slice(0, 2).forEach((l, k) => texto(c, l, x, (cima ? y - 180 : y + 240) + k * 38, { tam: 30, peso: 600, fam: 'Inter' }));
    c.restore();
  });
  c.restore();
  fontes(c, ['cbf_tabela', 'wiki_pt', 'mp1394_congresso'], a);
};

// ---------------------------------------------------------------- regras novas (cartões que viram)
CENAS.regras = (c, p, lt, D) => {
  fundo(c, lt, null, { campo: 0.1, seed: 191 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, 'O que mudou no regulamento', 'Série A e Copa do Brasil 2026', a, COR.ambar);
  DADOS.regras.forEach(([t, s], i) => {
    const t0 = 0.4 + i * Math.max(0.6, (D - 2) / 3.2);
    const u = eOut(prog(lt, t0, 0.8)); if (u <= 0) return;
    const cx = 380 + i * 580, cy = 590;
    cartao3d(c, (1 - u) * Math.PI / 2, cx, cy, (cc) => {
      painel(cc, -250, -230, 500, 460, { cor: COR.ambar, barra: 10 });
      linhas(cc, t.toUpperCase(), 420, { tam: 66, peso: 900, fam: 'Barlow Condensed' }).forEach((l, k) => texto(cc, l, -200, -90 + k * 70, { tam: 66, peso: 900 }));
      linhas(cc, s, 420, { tam: 32, peso: 500 }).forEach((l, k) => texto(cc, l, -200, 60 + k * 44, { tam: 32, peso: 500, fam: 'Inter', cor: '#D5DAE2' }));
    });
  });
  fontes(c, ['wiki_pt', 'wiki_en'], a);
};

// ---------------------------------------------------------------- dinheiro (barras proporcionais e destaques)
CENAS.dinheiro = (c, p, lt, D) => {
  const d = DADOS.dinheiro[p.args[0]];
  const sig = p.clube && p.args[0] === 'corinthians' ? p.clube : null;
  fundo(c, lt, sig, { campo: 0.06, seed: 201 });
  const a = eOut(prog(lt, 0, 0.5));
  tituloCena(c, d.titulo, d.nota || '', a, sig ? corViva(sig) : COR.ambar);
  if (sig) escudo(c, sig, 1700, 160, 120, { a });
  if (d.barras.length) {
    const max = Math.max(...d.barras.map((b) => b[1]));
    d.barras.forEach(([rot, v, s], i) => {
      const u = eOut(prog(lt, 0.4 + i * 0.7, 1.2));
      const y = 420 + i * 240, w = 1300 * v / max * u;
      c.save(); c.globalAlpha = clamp(u * 2);
      texto(c, rot.toUpperCase(), 200, y - 24, { tam: 32, peso: 800, cor: '#C9CED8', esp: 1 });
      const cor = i === d.barras.length - 1 ? '#E5484D' : '#2FBF71';
      coluna3dH(c, 200, y, w, 120, sig && i === 0 ? rgba(corViva(sig), 0.7) : cor);
      texto(c, s, 230 + w + 20, y + 84, { tam: 76, peso: 900, sombra: 12 });
      c.restore();
    });
  }
  d.destaques.forEach(([v, s], i) => {
    const u = eOut(prog(lt, 0.4 + i * 1.2, 0.7)); if (u <= 0) return;
    const x = 200 + i * 800, y = 360;
    c.save(); c.globalAlpha = u; c.translate(0, 30 * (1 - u));
    painel(c, x, y, 720, 420, { cor: COR.ambar, barra: 10 });
    texto(c, v, x + 60, y + 210, { tam: 150, peso: 900, cor: COR.ambar, sombra: 14 });
    linhas(c, s, 600, { tam: 40, peso: 600 }).forEach((l, k) => texto(c, l, x + 60, y + 290 + k * 50, { tam: 40, peso: 600, fam: 'Inter' }));
    c.restore();
  });
  fontes(c, d.fontes, a);
};
// barra horizontal com volume
function coluna3dH(c, x, y, w, h, cor, prof = 22) {
  if (w <= 0) return;
  c.save();
  c.fillStyle = cor; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + prof, y - prof * 0.6); c.lineTo(x + w + prof, y - prof * 0.6); c.lineTo(x + w, y); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w + prof, y - prof * 0.6); c.lineTo(x + w + prof, y + h - prof * 0.6); c.lineTo(x + w, y + h); c.fill();
  c.restore();
}
