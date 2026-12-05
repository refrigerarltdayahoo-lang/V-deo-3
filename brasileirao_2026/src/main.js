// Player do documentário longo: carrega fontes, fotos e escudos e desenha qualquer instante: window.renderFrame(t).
'use strict';
(function () {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const camadaA = document.createElement('canvas'); camadaA.width = W; camadaA.height = H;
  const camadaB = document.createElement('canvas'); camadaB.width = W; camadaB.height = H;
  const TL = window.TL;
  window.DURATION = TL.duracao;
  const SEM_HUD = new Set(['cartela', 'abertura', 'texto', 'mosaico', 'creditos', 'trofeu']);
  const TR = 0.45;
  // cenas sem câmera própria ganham deriva lenta (nada fica parado como slide)
  const DERIVA = new Set(['numero', 'manchete', 'avaliacao', 'premio', 'regras', 'dinheiro', 'copa', 'tecnicos', 'vagas', 'rebaixados', 'projecao', 'mercado', 'jogador', 'jogo', 'comparacao', 'desempate', 'corrida']);

  function imagensUsadas() {
    const s = new Set(Object.values(TIMES).map((t) => t.escudo).filter(Boolean));
    const add = (v) => { if (typeof v === 'string' && /\.(jpe?g|png|webp)$/i.test(v)) s.add(v); };
    const varre = (o) => { if (Array.isArray(o)) o.forEach(varre); else if (o && typeof o === 'object') Object.values(o).forEach(varre); else add(o); };
    TL.planos.forEach(varre);
    Object.values(DADOS.tecnicos).forEach((ts) => ts.forEach((t) => add(t.foto)));
    return [...s];
  }

  async function carregar() {
    const fontes = [];
    [[500, 'barlow-condensed-latin-500-normal'], [600, 'barlow-condensed-latin-600-normal'], [700, 'barlow-condensed-latin-700-normal'], [800, 'barlow-condensed-latin-800-normal'], [900, 'barlow-condensed-latin-900-normal']]
      .forEach(([w, f]) => fontes.push(new FontFace('Barlow Condensed', `url(../assets/fonts/${f}.woff2)`, { weight: String(w) })));
    [[400, 'inter-latin-400-normal'], [500, 'inter-latin-500-normal'], [600, 'inter-latin-600-normal'], [700, 'inter-latin-700-normal'], [800, 'inter-latin-800-normal']]
      .forEach(([w, f]) => fontes.push(new FontFace('Inter', `url(../assets/fonts/${f}.woff2)`, { weight: String(w) })));
    await Promise.all(fontes.map((f) => f.load().then((ff) => document.fonts.add(ff))));
    const faltando = [];
    await Promise.all(imagensUsadas().map((n) => new Promise((ok) => {
      const im = new Image();
      im.onload = () => { IMG[n] = im; ok(); };
      im.onerror = () => { faltando.push(n); ok(); };
      im.src = '../assets/fotos/' + n;
    })));
    window.FALTANDO = faltando;
    prepararGrao();
  }

  function planoEm(t) {
    let lo = 0, hi = TL.planos.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (TL.planos[m].t0 <= t + 1e-6) lo = m; else hi = m - 1; }
    return lo;
  }

  function desenharPlano(c, p, t) {
    const f = CENAS[p.tipo];
    const lt = t - p.t0, D = p.t1 - p.t0;
    c.save();
    c.fillStyle = COR.fundo; c.fillRect(0, 0, W, H);
    if (DERIVA.has(p.tipo)) {
      const z = 1 + 0.03 * eIO(clamp(lt / Math.max(D, 0.1)));
      const dx = 12 * Math.sin(lt * 0.33 + p.k), dy = 7 * Math.cos(lt * 0.27 + p.k);
      c.translate(W / 2 + dx, H / 2 + dy); c.scale(z, z); c.translate(-W / 2, -H / 2);
    }
    if (f) f(c, p, lt, D, t);
    else { c.fillStyle = '#300'; c.fillRect(0, 0, W, H); texto(c, 'CENA SEM DESENHO: ' + p.tipo, 100, 200, { tam: 60 }); }
    c.restore();
  }

  // selo discreto do capítulo (canto superior esquerdo): escudo + posição, ou o título do capítulo
  function hud(c, p, t) {
    if (SEM_HUD.has(p.tipo) || p.cap === 'c00') return;
    const cap = TL.capitulos.find((x) => x.id === p.cap);
    if (!cap) return;
    const a = clamp((t - p.t0) / 0.6) * clamp((p.t1 - t) / 0.3 + 0.0001);
    c.save(); c.globalAlpha = 0.92 * clamp((t - (cap.card ? cap.card[1] : cap.t0)) / 0.6);
    if (cap.clube) {
      const cl = DADOS.clubes[cap.clube];
      const s = `${cl.pos}º · ${cl.curto.toUpperCase()}`;
      const w = larguraTexto(c, s, { tam: 24, peso: 800, esp: 3 }) + 92;
      ret(c, 40, 30, w, 50, 8, 'rgba(8,10,13,0.72)');
      c.fillStyle = corViva(cap.clube); c.fillRect(40, 30, 5, 50);
      escudo(c, cap.clube, 78, 55, 34, { semHalo: true, sombra: false });
      texto(c, s, 108, 64, { tam: 24, peso: 800, esp: 3, cor: '#E9EBEF' });
    } else {
      const s = cap.titulo.toUpperCase();
      const w = larguraTexto(c, s, { tam: 24, peso: 800, esp: 4 }) + 50;
      ret(c, 40, 30, w, 50, 8, 'rgba(8,10,13,0.72)');
      c.fillStyle = COR.ambar; c.fillRect(40, 30, 5, 50);
      texto(c, s, 64, 64, { tam: 24, peso: 800, esp: 4, cor: '#E9EBEF' });
    }
    c.restore();
  }

  window.renderFrame = function (t) {
    const f = Math.round(t * TL.fps);
    const k = planoEm(t);
    const p = TL.planos[k];
    const ca = camadaA.getContext('2d');
    desenharPlano(ca, p, t);
    hud(ca, p, t);
    const u = clamp((t - p.t0) / TR);
    if (k > 0 && u < 1) {
      const cb = camadaB.getContext('2d');
      const q = TL.planos[k - 1];
      desenharPlano(cb, q, t);
      hud(cb, q, t);
      ctx.globalAlpha = 1; ctx.drawImage(camadaB, 0, 0);
      ctx.globalAlpha = eIO(u); ctx.drawImage(camadaA, 0, 0); ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(camadaA, 0, 0);
    }
    acabamento(ctx, f);
    if (t < 0.25) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.25})`; ctx.fillRect(0, 0, W, H); }
    if (t > TL.duracao - 1.2) { ctx.fillStyle = `rgba(0,0,0,${clamp((t - (TL.duracao - 1.2)) / 1.0)})`; ctx.fillRect(0, 0, W, H); }
    return true;
  };

  window.READY = carregar();
})();
