// Cenas de dados: tabela animada, painel dos jogos simultâneos, mapa, critérios, sorteio, campo tático, encerramento.
'use strict';

function estadoAtual(estados, T) {
  let k = 0;
  for (let i = 0; i < estados.length; i++) if (estados[i].t <= T + 1e-6) k = i;
  return { k, cur: estados[k], prev: estados[Math.max(0, k - 1)], u: k === 0 ? 1 : clamp((T - estados[k].t) / 0.8) };
}

const ORDEM_JOGOS = [['CRU-INT', 'CRU', 'INT', 'MINEIRÃO'], ['GRE-MIR', 'GRE', 'MIR', 'ARENA DO GRÊMIO'], ['SAN-BOT', 'SAN', 'BOT', 'VILA BELMIRO'], ['REM-COR', 'REM', 'COR', 'MANGUEIRÃO']];

function desenharTabela(ctx, x, y, w, estados, T, lt, op = {}) {
  const { k, cur, prev, u } = estadoAtual(estados, T);
  const e = eIO(u), tab = cur.tab, tp = prev.tab;
  const temGP = op.gp || estados.some((s) => s.coluna === 'gp');
  const rh = 104, base = !!cur.base && !tab.simulacao;
  const cols = temGP ? [['PTS', 'pts'], ['V', 'v'], ['SG', 'sg'], ['GP', 'gp']] : [['PTS', 'pts'], ['V', 'v'], ['SG', 'sg']];
  const cw = 120, cx0 = x + w - cols.length * cw - (op.destino === false ? 20 : 190);
  const a0 = eOut(prog(lt, 0, 0.5));
  ctx.save(); ctx.globalAlpha = a0;
  // cabeçalho
  if (cur.titulo || op.titulo) texto(ctx, cur.titulo || op.titulo, x, y - 70, { tam: 34, peso: 800, esp: 4, cor: COR.suave, maxL: w });
  texto(ctx, 'CLUBE', x + (base ? 150 : 110), y - 18, { tam: 26, peso: 800, esp: 4, cor: COR.apagado });
  cols.forEach(([n, ch], i) => {
    const hl = cur.coluna === ch;
    if (hl) ret(ctx, cx0 + i * cw + 8, y - 52, cw - 16, rh * 5 + 62, 10, 'rgba(245,183,0,0.14)');
    texto(ctx, n, cx0 + i * cw + cw / 2, y - 18, { tam: 28, peso: 900, esp: 3, al: 'center', cor: hl ? COR.ambar : COR.apagado });
  });
  // zona
  const zy = y + 3 * rh;
  ret(ctx, x, zy + 4, w, rh * 2 - 4, 10, 'rgba(200,16,46,0.16)');
  ctx.fillStyle = COR.zona; ctx.fillRect(x, zy - 2, w, 4);
  texto(ctx, 'ZONA DE REBAIXAMENTO', x + w - 10, zy + rh * 2 + 34, { tam: 24, peso: 800, esp: 4, cor: '#E24A5F', al: 'right' });
  // linhas
  const codigos = ['COR', 'MIR', 'BOT', 'INT', 'GRE'];
  codigos.forEach((c) => {
    const ip = tp.ordem.indexOf(c), ic = tab.ordem.indexOf(c);
    const ry = y + lerp(ip, ic, e) * rh;
    const foco = (cur.foco || []).includes(c);
    const temFoco = (cur.foco || []).length > 0;
    ctx.save();
    ctx.globalAlpha = a0 * (temFoco && !foco ? 0.55 : 1);
    ret(ctx, x, ry + 6, w, rh - 12, 10, foco ? 'rgba(255,255,255,0.1)' : 'rgba(20,23,29,0.9)');
    if (foco) { ctx.strokeStyle = c === 'INT' ? COR.inter : c === 'GRE' ? COR.gre : '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke(); }
    let xx = x + 30;
    if (base) { texto(ctx, (14 + ic) + 'º', xx + 10, ry + rh / 2 + 14, { tam: 40, peso: 900, cor: COR.suave }); xx += 70; }
    selo(ctx, c, xx + 30, ry + rh / 2, 32, { sigla: true });
    texto(ctx, TIMES[c].nome.toUpperCase(), xx + 82, ry + rh / 2 + 15, { tam: 44, peso: 800, esp: 1, maxL: cx0 - xx - 100 });
    cols.forEach(([n, ch], i) => {
      const vp = tp.times[c][ch], vc = tab.times[c][ch];
      const v = Math.round(lerp(vp, vc, e));
      const mudou = vp !== vc && u < 1;
      const s = ch === 'sg' && v !== 0 ? (v > 0 ? '+' + v : '−' + Math.abs(v)) : String(v);
      texto(ctx, s, cx0 + i * cw + cw / 2, ry + rh / 2 + 17, { tam: ch === 'pts' ? 54 : 46, peso: 900, al: 'center', cor: mudou ? COR.ambar : ch === 'pts' ? '#FFFFFF' : '#D7DBE2' });
    });
    if (op.destino !== false && tab.simulacao && !cur.parcial) {
      const d = tab.destino[c];
      const lab = d === 'fica' ? 'FICA' : d === 'cai' ? 'CAI' : 'DESEMPATE';
      const cor = d === 'fica' ? COR.verde : d === 'cai' ? COR.zona : COR.ambar;
      const a = eOut(prog(T - cur.t, 0.5, 0.4));
      ctx.globalAlpha *= a;
      ret(ctx, x + w - 175, ry + 28, 155, rh - 56, 8, cor);
      texto(ctx, lab, x + w - 97, ry + rh / 2 + 13, { tam: lab.length > 6 ? 30 : 38, peso: 900, al: 'center', cor: '#0B0D11', esp: 2 });
    }
    ctx.restore();
  });
  if (base) {
    texto(ctx, '19º REMO  ·  20º CHAPECOENSE  —  JÁ REBAIXADOS', x + 30, y + 5 * rh + 44, { tam: 28, peso: 700, esp: 3, cor: COR.apagado });
  }
  ctx.restore();
  // selos
  if (tab.simulacao && !cur.sem_selo) seloSimulacao(ctx, x, y - 140, eOut(prog(T - estados.find((s) => s.tab.simulacao).t, 0, 0.4)), cur.selo_texto ? 'SIMULAÇÃO · ' + cur.selo_texto : (cur.parcial ? 'SIMULAÇÃO · SÓ OS JOGOS INDICADOS' : null));
  if (cur.selo) {
    const a = eOut(prog(T - cur.t, 0.1, 0.4));
    ctx.save(); ctx.globalAlpha = a;
    const wt = larguraTexto(ctx, cur.selo, { tam: 40, peso: 900, esp: 2 }) + 60;
    ret(ctx, x + w - wt, y + 5 * rh + 70, wt, 70, 8, '#FFFFFF');
    texto(ctx, cur.selo, x + w - wt / 2, y + 5 * rh + 119, { tam: 40, peso: 900, al: 'center', esp: 2, cor: '#111' });
    ctx.restore();
  }
  if (cur.nota) {
    const a = eOut(prog(T - cur.t, 0.1, 0.4));
    ctx.save(); ctx.globalAlpha = a;
    const wt = larguraTexto(ctx, cur.nota, { tam: 34, peso: 900, esp: 2 }) + 60;
    ret(ctx, x + (w - wt) / 2, y + 5 * rh + 74, wt, 64, 8, COR.ambar);
    texto(ctx, cur.nota, x + w / 2, y + 5 * rh + 118, { tam: 34, peso: 900, al: 'center', esp: 2, cor: '#111' });
    ctx.restore();
  }
}

function desenharPainel(ctx, x, y, w, estados, T, lt) {
  const { k, cur } = estadoAtual(estados, T);
  const a0 = eOut(prog(lt, 0, 0.5));
  ctx.save(); ctx.globalAlpha = a0;
  texto(ctx, 'JOGOS DA 38ª RODADA · 21h30', x, y - 70, { tam: 30, peso: 800, esp: 4, cor: COR.suave });
  ORDEM_JOGOS.forEach(([ch, m, v, est], i) => {
    const ry = y + i * 150;
    const g = (cur.jogos || {})[ch];
    let gol = 0, quando = -9;
    // quando foi o último gol deste jogo
    for (let j = 1; j <= k; j++) {
      const a = (estados[j - 1].jogos || {})[ch], b = (estados[j].jogos || {})[ch];
      if (b && (!a || a[0] + a[1] < b[0] + b[1])) { quando = estados[j].t; gol = (!a ? b[0] + b[1] > 0 : true) ? 1 : 0; }
    }
    const flash = gol ? clamp(1 - (T - quando) / 1.4) : 0;
    ret(ctx, x, ry, w, 128, 12, flash > 0 ? `rgba(245,183,0,${0.15 + 0.35 * flash})` : 'rgba(20,23,29,0.92)');
    if (ch === 'CRU-INT') { ctx.strokeStyle = COR.inter; ctx.lineWidth = 3; ctx.stroke(); }
    selo(ctx, m, x + 60, ry + 64, 34, { sigla: true }); selo(ctx, v, x + w - 60, ry + 64, 34, { sigla: true });
    texto(ctx, TIMES[m].s, x + 110, ry + 78, { tam: 46, peso: 900 });
    texto(ctx, TIMES[v].s, x + w - 110, ry + 78, { tam: 46, peso: 900, al: 'right' });
    texto(ctx, est, x + w / 2, ry + 118, { tam: 18, peso: 700, esp: 3, al: 'center', cor: COR.apagado });
    const placar = g ? `${g[0]} × ${g[1]}` : '–  ×  –';
    const esc = 1 + 0.25 * flash;
    ctx.save(); ctx.translate(x + w / 2, ry + 72); ctx.scale(esc, esc);
    texto(ctx, placar, 0, 0, { tam: 64, peso: 900, al: 'center', base: 'middle', cor: g ? '#FFFFFF' : COR.apagado });
    ctx.restore();
    if (flash > 0) {
      ctx.save(); ctx.globalAlpha = flash;
      ret(ctx, x + w / 2 - 50, ry - 18, 100, 36, 6, COR.ambar);
      texto(ctx, 'GOL', x + w / 2, ry + 9, { tam: 28, peso: 900, al: 'center', cor: '#111', esp: 3 });
      ctx.restore();
    }
  });
  if (cur.relogio) {
    const m = Math.floor(clamp((T - cur.t) / 4) * 90);
    texto(ctx, `${String(m).padStart(2, '0')}:00`, x + w / 2, y + 4 * 150 + 50, { tam: 44, peso: 900, al: 'center', cor: COR.ambar });
  }
  ctx.restore();
}

CENAS.tabela = (ctx, p, lt, D, T) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  desenharTabela(ctx, 310, 330, 1300, p.estados, T, lt);
};

CENAS.simulacao = (ctx, p, lt, D, T) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  desenharPainel(ctx, 70, 300, 640, p.estados, T, lt);
  desenharTabela(ctx, 780, 300, 1080, p.estados, T, lt, { gp: p.estados.some((s) => s.coluna === 'gp') });
};

// ------------------------------------------------------------------------------------ mapa
function proj(lat, lon) {
  const x0 = 260, y0 = 70, k = 23.5;
  return [x0 + (lon + 74) * k * 0.97, y0 + (5.5 - lat) * k];
}
const NOMES_CIDADES = { POA: ['PORTO ALEGRE', 'Arena do Grêmio · Grêmio × Mirassol', 'GRE', 'MIR'], BH: ['BELO HORIZONTE', 'Mineirão · Cruzeiro × Internacional', 'CRU', 'INT'], SAN: ['SANTOS', 'Vila Belmiro · Santos × Botafogo', 'SAN', 'BOT'], BEL: ['BELÉM', 'Mangueirão · Remo × Corinthians', 'REM', 'COR'] };
CENAS.mapa = (ctx, p, lt, D, T) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const gl = ctx.createRadialGradient(700, 540, 50, 700, 540, 900); gl.addColorStop(0, 'rgba(60,70,90,0.35)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
  const a = 0.45 + 0.55 * eOut(prog(lt, 0, 0.6));
  ctx.save(); ctx.globalAlpha = a;
  ctx.beginPath();
  for (const anel of window.BRASIL) { anel.forEach(([lon, lat], i) => { const [x, y] = proj(lat, lon); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.closePath(); }
  ctx.fillStyle = '#171B23'; ctx.fill(); ctx.strokeStyle = '#3A4250'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  let foco = null;
  if (p.marcos) { const { cur } = estadoAtual(p.marcos, T); foco = cur.foco; }
  const C = window.TL.cidades;
  if (p.linha) {
    const [A, B] = p.linha.map((c) => proj(C[c][0], C[c][1]));
    const u = eIO(prog(lt, 0.6, 1.2));
    ctx.save(); ctx.setLineDash([18, 14]); ctx.lineDashOffset = -lt * 40; ctx.strokeStyle = COR.ambar; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(lerp(A[0], B[0], u), lerp(A[1], B[1], u)); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.6, 0.5));
    texto(ctx, p.rotulo, 1180, 560, { tam: 72, peso: 900, esp: 2 });
    texto(ctx, 'entre a Arena do Grêmio e o Mineirão', 1180, 615, { tam: 32, peso: 500, fam: 'Inter', cor: COR.suave });
    ctx.restore();
  } else {
    ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.3, 0.5));
    texto(ctx, p.rotulo, 1180, 220, { tam: 50, peso: 900, esp: 3, maxL: 700 });
    ctx.restore();
  }
  p.cidades.forEach((c, i) => {
    const [x, y] = proj(C[c][0], C[c][1]);
    const b = eBack(prog(lt, 0.2 + i * 0.2, 0.5));
    const f = foco === c;
    ctx.save(); ctx.translate(x, y); ctx.scale(b, b);
    const pulso = f ? 1 + 0.25 * Math.sin(lt * 6) : 1;
    ctx.beginPath(); ctx.arc(0, 0, 26 * pulso, 0, Math.PI * 2); ctx.fillStyle = f ? 'rgba(245,183,0,0.3)' : 'rgba(211,18,27,0.25)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fillStyle = f ? COR.ambar : (c === 'BH' ? COR.inter : '#FFFFFF'); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.globalAlpha = b * (foco && !f ? 0.5 : 1);
    texto(ctx, NOMES_CIDADES[c][0], x + 26, y - 18, { tam: 30, peso: 800, esp: 2 });
    ctx.restore();
    if (!p.linha) {
      const ly = 330 + i * 150;
      ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.4 + i * 0.25, 0.5)) * (foco && !f ? 0.45 : 1);
      ret(ctx, 1180, ly - 60, 640, 120, 10, f ? 'rgba(245,183,0,0.18)' : 'rgba(20,23,29,0.9)');
      selo(ctx, NOMES_CIDADES[c][2], 1240, ly, 36, { sigla: NOMES_CIDADES[c][2] !== 'CRU' }); selo(ctx, NOMES_CIDADES[c][3], 1320, ly, 36, { sigla: NOMES_CIDADES[c][3] !== 'INT' });
      texto(ctx, NOMES_CIDADES[c][0], 1380, ly - 8, { tam: 34, peso: 900, esp: 2 });
      texto(ctx, NOMES_CIDADES[c][1], 1380, ly + 30, { tam: 24, peso: 500, fam: 'Inter', cor: COR.suave, maxL: 430 });
      ctx.restore();
    }
  });
  fonteRodape(ctx, 'Mapa: Natural Earth (domínio público)', 0.6 * a, H - 40);
};

// ------------------------------------------------------------------------------------ cartões
function cartao(ctx, x, y, s, cor, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ret(ctx, -s * 0.36, -s / 2, s * 0.72, s, s * 0.06, cor); ctx.restore();
}
CENAS.cartoes_intro = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const a = eBack(prog(lt, 0.1, 0.6)), b = eBack(prog(lt, 0.35, 0.6));
  ctx.save(); ctx.translate(W / 2 - 160, 430); ctx.scale(a, 1); cartao(ctx, 0, 0, 380, COR.ambar, -0.18); ctx.restore();
  ctx.save(); ctx.translate(W / 2 + 160, 430); ctx.scale(b, 1); cartao(ctx, 0, 0, 380, COR.zona, 0.16); ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 0.7, 0.5));
  texto(ctx, 'O REBAIXAMENTO PODE SER DECIDIDO POR CARTÕES?', W / 2, 800, { tam: 72, peso: 900, al: 'center', esp: 1, maxL: 1700 });
  ctx.restore();
  const s = eBack(prog(lt, D - 1.3, 0.4));
  if (s > 0) {
    ctx.save(); ctx.translate(W / 2, 950); ctx.scale(s, s); ctx.rotate(-0.04);
    ret(ctx, -140, -62, 280, 110, 10, '#FFFFFF'); texto(ctx, 'SIM.', 0, 26, { tam: 92, peso: 900, al: 'center', cor: '#111', esp: 4 });
    ctx.restore();
  }
};

// ------------------------------------------------------------------------------------ escada de critérios
CENAS.criterios = (ctx, p, lt, D, T) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const { cur } = estadoAtual(p.marcos, T);
  const x = 240, y = 250, rh = 84, w = 1440;
  seloSimulacao(ctx, x, 108, eOut(prog(lt, 0, 0.4)), 'SIMULAÇÃO · INTER 2×1 · GRÊMIO 3×0 · BOTAFOGO VENCE');
  selo(ctx, 'INT', x + 960, y - 40, 40); selo(ctx, 'GRE', x + 1220, y - 40, 40, { sigla: true });
  p.valores.forEach((v, i) => {
    const vis = i <= cur.ate;
    const ry = y + 20 + i * rh;
    const novo = vis && p.marcos.findIndex((m) => m.ate >= i) === p.marcos.indexOf(cur);
    const a = vis ? (novo ? eOut(prog(T - cur.t, (i - (p.marcos[p.marcos.indexOf(cur) - 1] || { ate: -1 }).ate - 1) * 0.3, 0.4)) : 1) : 0.25;
    ctx.save(); ctx.globalAlpha = a;
    const disciplinar = i >= 5 && i <= 6 && vis;
    ret(ctx, x, ry, w, rh - 12, 8, disciplinar ? 'rgba(245,183,0,0.16)' : i === 7 ? 'rgba(255,255,255,0.04)' : 'rgba(20,23,29,0.92)');
    texto(ctx, `${i + 1}`, x + 40, ry + 52, { tam: 38, peso: 900, al: 'center', cor: COR.apagado });
    texto(ctx, v[0], x + 90, ry + 52, { tam: 40, peso: 800, esp: 2, cor: disciplinar ? COR.ambar : '#FFFFFF' });
    if (vis && i < 7) {
      texto(ctx, v[1], x + 960, ry + 52, { tam: 40, peso: 900, al: 'center' });
      texto(ctx, v[2], x + 1220, ry + 52, { tam: 40, peso: 900, al: 'center' });
      if (i <= 4) texto(ctx, '=', x + 1090, ry + 52, { tam: 44, peso: 900, al: 'center', cor: COR.ambar });
    }
    ctx.restore();
  });
  if (p.marcos.some((m) => m.grenais && m.t <= T)) {
    const a = eOut(prog(T - p.marcos.find((m) => m.grenais).t, 0.2, 0.5));
    ctx.save(); ctx.globalAlpha = a * (cur.ate > 4 ? 0 : 1);
    ['INTER 0 × 0 GRÊMIO · BEIRA-RIO · 11/04', 'GRÊMIO 1 × 1 INTER · ARENA · 11/10'].forEach((s, i) => {
      ret(ctx, x + 600 + i * 420, y + 20 + 8 * rh + 10, 400, 56, 6, COR.painel2);
      texto(ctx, s, x + 800 + i * 420, y + 20 + 8 * rh + 48, { tam: 24, peso: 700, al: 'center', esp: 1 });
    });
    texto(ctx, 'OS GRE-NAIS DO BRASILEIRÃO 2026:', x, y + 20 + 8 * rh + 48, { tam: 26, peso: 800, esp: 2, cor: COR.suave });
    ctx.restore();
  }
  if (cur.aviso) {
    const a = eOut(prog(T - cur.t, 0.2, 0.4));
    ctx.save(); ctx.globalAlpha = a;
    const wt = larguraTexto(ctx, cur.aviso, { tam: 32, peso: 900, esp: 2 }) + 60;
    ret(ctx, W / 2 - wt / 2, H - 95, wt, 60, 8, COR.ambar);
    texto(ctx, cur.aviso, W / 2, H - 53, { tam: 32, peso: 900, al: 'center', esp: 2, cor: '#111' });
    ctx.restore();
  }
};

// ------------------------------------------------------------------------------------ Grêmio x Mirassol e o sorteio
CENAS.sorteio = (ctx, p, lt, D, T) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const { cur } = estadoAtual(p.marcos, T);
  const f = cur.fase, tf = T - cur.t;
  seloSimulacao(ctx, 160, 105, eOut(prog(lt, 0, 0.4)), 'SIMULAÇÃO · GRÊMIO 1 × 0 MIRASSOL');
  selo(ctx, 'GRE', 520, 230, 70, { sigla: true }); selo(ctx, 'MIR', 1400, 230, 70, { sigla: true });
  texto(ctx, 'GRÊMIO', 520, 345, { tam: 50, peso: 900, al: 'center', esp: 3 }); texto(ctx, 'MIRASSOL', 1400, 345, { tam: 50, peso: 900, al: 'center', esp: 3 });
  const linhasS = [
    ['PONTOS', '44', '44'], ['VITÓRIAS', '11', '11'], ['SALDO', '−8', '−8'], ['GOLS MARCADOS', '42', '42'], ['CONFRONTO DIRETO', '1 vitória', '1 vitória'],
  ];
  if (f >= 1) {
    linhasS.forEach((l, i) => {
      const a = f === 1 ? eOut(prog(tf, i * 0.25, 0.35)) : 0.55;
      const y = 430 + i * 62;
      ctx.save(); ctx.globalAlpha = a;
      texto(ctx, l[0], W / 2, y, { tam: 32, peso: 800, al: 'center', esp: 3, cor: COR.suave });
      texto(ctx, l[1], 520, y, { tam: 40, peso: 900, al: 'center' }); texto(ctx, l[2], 1400, y, { tam: 40, peso: 900, al: 'center' });
      ctx.restore();
    });
  }
  const yc = 790;
  if (f >= 2) {
    const a = f === 2 ? eOut(prog(tf, 0, 0.4)) : 0.7;
    ctx.save(); ctx.globalAlpha = a;
    cartao(ctx, 380, yc, 90, COR.zona, -0.1); cartao(ctx, 1260, yc, 90, COR.zona, 0.1);
    texto(ctx, '10', 520, yc + 28, { tam: 80, peso: 900, al: 'center' }); texto(ctx, '10', 1400, yc + 28, { tam: 80, peso: 900, al: 'center' });
    texto(ctx, 'VERMELHOS', W / 2, yc + 20, { tam: 34, peso: 800, al: 'center', esp: 3, cor: COR.suave });
    ctx.restore();
  }
  if (f >= 3) {
    const a = f === 3 ? eOut(prog(tf, 0, 0.4)) : 1;
    const y2 = yc + 140;
    ctx.save(); ctx.globalAlpha = a;
    cartao(ctx, 380, y2, 90, COR.ambar, -0.1); cartao(ctx, 1260, y2, 90, COR.ambar, 0.1);
    let mir = 95;
    if (f >= 4) mir = 95 + Math.round(eOut(prog(tf, 0.6, 0.6)) * (f >= 4 ? 1 : 0));
    if (f >= 5) mir = 96;
    texto(ctx, '96', 520, y2 + 28, { tam: 80, peso: 900, al: 'center' });
    texto(ctx, String(mir), 1400, y2 + 28, { tam: 80, peso: 900, al: 'center', cor: f >= 4 && mir === 96 ? COR.ambar : '#FFFFFF' });
    texto(ctx, f >= 4 && mir === 96 ? 'AMARELOS  =' : 'AMARELOS', W / 2, y2 + 20, { tam: 34, peso: 800, al: 'center', esp: 3, cor: f >= 4 && mir === 96 ? COR.ambar : COR.suave });
    if (f === 4) { ctx.globalAlpha = a * eOut(prog(tf, 0.2, 0.4)); texto(ctx, '+1 NO JOGO', 1530, y2 - 40, { tam: 34, peso: 900, cor: COR.ambar }); }
    ctx.restore();
  }
  if (f >= 5) {
    ctx.fillStyle = `rgba(6,7,10,${0.9 * eOut(prog(tf, 0, 0.5))})`; ctx.fillRect(0, 0, W, H);
    const giro = Math.cos(tf * 9) * (1 - eOut(prog(tf, 0.3, 2.2)) * 0.0);
    ctx.save(); ctx.translate(W / 2, 470); ctx.scale(Math.abs(giro) * 0.9 + 0.1, 1);
    ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.fillStyle = giro > 0 ? '#D8B04A' : '#B8923A'; ctx.fill();
    ctx.lineWidth = 10; ctx.strokeStyle = '#8A6B22'; ctx.stroke();
    texto(ctx, giro > 0 ? 'GRE' : 'MIR', 0, 0, { tam: 90, peso: 900, al: 'center', base: 'middle', cor: '#4A3A12' });
    ctx.restore();
    ctx.save(); ctx.globalAlpha = eOut(prog(tf, 0.2, 0.5));
    texto(ctx, 'SORTEIO', W / 2, 780, { tam: 150, peso: 900, al: 'center', esp: 8 });
    texto(ctx, 'último critério previsto no regulamento', W / 2, 840, { tam: 34, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
    ctx.restore();
  }
  if (p.nota && f >= 4) fonteRodape(ctx, p.nota, eOut(prog(tf, 0.5, 0.5)) * 0.9, H - 40);
};

// ------------------------------------------------------------------------------------ campo tático
function posicoes(p) {
  const xs = [0.08, 0.3, 0.56, 0.82];
  const out = {};
  p.linhas.forEach((ln, i) => {
    ln.forEach((nome, j) => {
      const n = ln.length;
      const yy = n === 1 ? 0.5 : 0.14 + (0.72 * j) / (n - 1);
      out[nome] = [xs[i], yy];
    });
  });
  return out;
}
CENAS.campo = (ctx, p, lt, D, T) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const X = 120, Y = 225, PW = 1290, PH = 700;
  const cor = p.time === 'INT' ? COR.inter : COR.cru;
  // gramado
  const g = ctx.createLinearGradient(X, 0, X + PW, 0);
  g.addColorStop(0, '#13321F'); g.addColorStop(1, '#0F2A1A');
  ret(ctx, X, Y, PW, PH, 14, null); ctx.fillStyle = g; ctx.fill();
  for (let i = 0; i < 10; i++) if (i % 2) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(X + i * PW / 10, Y, PW / 10, PH); }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.strokeRect(X + 20, Y + 20, PW - 40, PH - 40);
  ctx.beginPath(); ctx.moveTo(X + PW / 2, Y + 20); ctx.lineTo(X + PW / 2, Y + PH - 20); ctx.stroke();
  ctx.beginPath(); ctx.arc(X + PW / 2, Y + PH / 2, 100, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(X + 20, Y + PH / 2 - 180, 200, 360); ctx.strokeRect(X + PW - 220, Y + PH / 2 - 180, 200, 360);
  ctx.strokeRect(X + 20, Y + PH / 2 - 80, 70, 160); ctx.strokeRect(X + PW - 90, Y + PH / 2 - 80, 70, 160);
  // cabeçalho
  selo(ctx, p.time, 240, 150, 46);
  texto(ctx, `${TIMES[p.time].nome.toUpperCase()} · PROVÁVEL ESCALAÇÃO (${p.formacao})`, 305, 150, { tam: 48, peso: 900, esp: 2 });
  texto(ctx, `TÉCNICO: ${p.tecnico.toUpperCase()}`, 305, 192, { tam: 30, peso: 700, esp: 4, cor: COR.suave });
  ret(ctx, W - 470, 118, 290, 56, 6, COR.ambar); texto(ctx, 'NÃO É A OFICIAL', W - 325, 157, { tam: 32, peso: 900, al: 'center', cor: '#111', esp: 2 });
  const { cur } = estadoAtual(p.marcos, T);
  const pos = posicoes(p);
  const focos = cur.foco || [];
  // setas
  if (cur.setas) {
    const u = eIO(prog(T - cur.t, 0.4, 0.9));
    cur.setas.forEach(([a, b]) => {
      const A = pos[a], B = pos[b]; if (!A || !B) return;
      const ax = X + A[0] * PW, ay = Y + A[1] * PH, bx = X + B[0] * PW, by = Y + B[1] * PH;
      const mx = (ax + bx) / 2 + 60, my = (ay + by) / 2 - 80;
      ctx.save(); ctx.strokeStyle = COR.ambar; ctx.lineWidth = 7; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -T * 40;
      ctx.beginPath(); ctx.moveTo(ax, ay);
      const N = 30; for (let k = 1; k <= N * u; k++) { const s = k / N; ctx.lineTo((1 - s) * (1 - s) * ax + 2 * (1 - s) * s * mx + s * s * bx, (1 - s) * (1 - s) * ay + 2 * (1 - s) * s * my + s * s * by); }
      ctx.stroke(); ctx.restore();
    });
  }
  Object.entries(pos).forEach(([nome, [px, py]], i) => {
    const x = X + px * PW, y = Y + py * PH;
    const a = eBack(prog(lt, 0.15 + i * 0.07, 0.4));
    const f = focos.includes(nome);
    ctx.save(); ctx.globalAlpha = (focos.length && !f) ? 0.5 : 1;
    ctx.translate(x, y); ctx.scale(a, a);
    if (f) { ctx.beginPath(); ctx.arc(0, 0, 50 + 6 * Math.sin(T * 6), 0, Math.PI * 2); ctx.fillStyle = 'rgba(245,183,0,0.3)'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fillStyle = i === 0 ? '#E3B21C' : cor; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    const w = larguraTexto(ctx, nome.toUpperCase(), { tam: 26, peso: 800, esp: 1 }) + 24;
    ret(ctx, -w / 2, 44, w, 38, 6, 'rgba(8,10,13,0.88)');
    texto(ctx, nome.toUpperCase(), 0, 72, { tam: 26, peso: 800, al: 'center', esp: 1, cor: f ? COR.ambar : '#FFFFFF' });
    ctx.restore();
  });
  if (cur.fora) {
    const a = eOut(prog(T - cur.t, 0.1, 0.4));
    ctx.save(); ctx.globalAlpha = a;
    const bw = 450, bh = 70 + cur.fora.length * 54;
    ret(ctx, W - bw - 30, Y + 40, bw, bh, 10, 'rgba(10,12,16,0.92)');
    ctx.strokeStyle = COR.zona; ctx.lineWidth = 3; ctx.stroke();
    texto(ctx, 'FORA DO JOGO · SUSPENSOS', W - bw, Y + 92, { tam: 30, peso: 900, esp: 3, cor: '#FF5A6E' });
    cur.fora.forEach((n, i) => {
      cartao(ctx, W - bw + 20, Y + 140 + i * 54, 40, COR.zona, 0);
      texto(ctx, n.toUpperCase(), W - bw + 60, Y + 152 + i * 54, { tam: 36, peso: 800, esp: 1 });
    });
    ctx.restore();
  }
  fonteRodape(ctx, p.fonte, 0.85, H - 70);
};

// ------------------------------------------------------------------------------------ chamada para comentar
CENAS.cta = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const a = eOut(prog(lt, 0, 0.5));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, 'QUAL É O SEU PALPITE?', W / 2, 250, { tam: 90, peso: 900, al: 'center', esp: 3 });
  ret(ctx, W / 2 - 800, 330, 1600, 220, 16, COR.painel);
  selo(ctx, 'CRU', W / 2 - 700, 440, 70); selo(ctx, 'INT', W / 2 + 700, 440, 70);
  texto(ctx, 'CRUZEIRO', W / 2 - 600, 462, { tam: 58, peso: 900 }); texto(ctx, 'INTERNACIONAL', W / 2 + 600, 462, { tam: 58, peso: 900, al: 'right' });
  const pisca = Math.floor(lt * 2) % 2 === 0;
  [-90, 90].forEach((dx) => { ret(ctx, W / 2 + dx - 60, 380, 120, 120, 12, '#0B0D11'); ctx.strokeStyle = COR.ambar; ctx.lineWidth = 4; ctx.stroke(); if (pisca) { ctx.fillStyle = COR.ambar; ctx.fillRect(W / 2 + dx - 3, 405, 6, 70); } });
  texto(ctx, '×', W / 2, 468, { tam: 70, peso: 900, al: 'center', cor: COR.suave });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = eOut(prog(lt, 1.2, 0.5));
  texto(ctx, 'E QUEM VOCÊ ACHA QUE CAI?', W / 2, 680, { tam: 60, peso: 900, al: 'center', esp: 3 });
  ['COR', 'MIR', 'BOT', 'INT', 'GRE'].forEach((c, i) => { const x = W / 2 + (i - 2) * 230; ret(ctx, x - 100, 730, 200, 150, 12, COR.painel); selo(ctx, c, x, 790, 40, { sigla: c !== 'INT' }); texto(ctx, TIMES[c].nome.toUpperCase(), x, 860, { tam: 26, peso: 800, al: 'center', maxL: 180 }); });
  texto(ctx, 'DEIXE NOS COMENTÁRIOS', W / 2, 970, { tam: 40, peso: 800, al: 'center', esp: 8, cor: COR.ambar });
  ctx.restore();
};

CENAS.fim = (ctx, p, lt, D) => {
  ctx.fillStyle = COR.fundo; ctx.fillRect(0, 0, W, H);
  const a = eOut(prog(lt, 0, 0.6)) * (1 - eIn(prog(lt, D - 1.2, 1.2)));
  ctx.save(); ctx.globalAlpha = a;
  texto(ctx, '90 MINUTOS', W / 2, 330, { tam: 150, peso: 900, al: 'center', esp: 4 });
  texto(ctx, 'PARA SOBREVIVER', W / 2, 400, { tam: 50, peso: 800, al: 'center', esp: 18, cor: COR.suave });
  const b = eBack(prog(lt, 0.4, 0.5));
  ctx.save(); ctx.translate(W / 2, 560); ctx.scale(b, b);
  ret(ctx, -270, -60, 540, 120, 60, COR.inter); texto(ctx, 'INSCREVA-SE', 0, 22, { tam: 64, peso: 900, al: 'center', esp: 4 });
  ctx.restore();
  texto(ctx, 'e acompanhe o desfecho da última rodada', W / 2, 680, { tam: 34, peso: 500, fam: 'Inter', al: 'center', cor: COR.suave });
  const cred = [
    'Fotos: Wikimedia Commons (CC BY, CC BY-SA e domínio público), autores e licenças na descrição · Mapa: Natural Earth',
    'Dados: UFMG (Probabilidades do Futebol), CBF e imprensa esportiva, consultados em 02/12/2026',
    'Simulações são cenários hipotéticos, não resultados · Narração: voz sintética ElevenLabs · Trilha e efeitos originais',
  ];
  cred.forEach((s, i) => texto(ctx, s, W / 2, 860 + i * 36, { tam: 22, peso: 500, fam: 'Inter', al: 'center', cor: COR.apagado }));
  ctx.restore();
};
