// Carrega fotos e fontes, e desenha qualquer instante do vídeo: window.renderFrame(t).
'use strict';
(function () {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const camadaA = document.createElement('canvas'); camadaA.width = W; camadaA.height = H;
  const camadaB = document.createElement('canvas'); camadaB.width = W; camadaB.height = H;
  const TL = window.TL;
  window.DURATION = TL.duracao;
  const SEM_HUD = new Set(['capitulo', 'pergunta', 'fim', 'cta', 'quatro', 'titulo', 'continua']);
  const TR = 0.45;
  // cenas de dados ganham um movimento lento de câmera (nada fica parado como slide)
  const DERIVA = new Set(['tabela', 'simulacao', 'criterios', 'sorteio', 'barras', 'saldos', 'campo', 'mapa', 'equacao', 'cartoes_intro', 'cta', 'chaves', 'capitulo', 'quatro', 'linha_tempo', 'numeros', 'resultado', 'subida', 'sequencia', 'campanha', 'cronometro', 'grade', 'ranking', 'transferencia', 'contrato', 'medidores', 'virada', 'eliminacao', 'clube', 'motivo']);

  function imagensUsadas() {
    const s = new Set(Object.values(TIMES).map((t) => t.escudo).filter(Boolean));
    const add = (v) => { if (typeof v === 'string' && /\.(jpe?g|png|webp)$/i.test(v)) s.add(v); };
    const varre = (o) => { if (Array.isArray(o)) o.forEach(varre); else if (o && typeof o === 'object') Object.values(o).forEach(varre); else add(o); };
    TL.planos.forEach(varre);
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
    // pré-gradua as fotos para não pesar no primeiro quadro de cada plano
    TL.planos.forEach((p) => { if (p.img && p.grade) graduada(p.img, p.grade === 'fade' ? 'glory' : p.grade); });
  }

  function planoEm(t) {
    let k = 0;
    for (let i = 0; i < TL.planos.length; i++) if (TL.planos[i].t0 <= t + 1e-6) k = i;
    return k;
  }

  function desenharPlano(c, p, t) {
    const f = CENAS[p.tipo];
    const lt = t - p.t0, D = p.t1 - p.t0;
    c.save();
    if (DERIVA.has(p.tipo)) {
      const z = 1 + 0.035 * eIO(clamp(lt / Math.max(D, 0.1)));
      const dx = 14 * Math.sin(lt * 0.35), dy = 8 * Math.cos(lt * 0.27);
      c.fillStyle = COR.fundo; c.fillRect(0, 0, W, H);
      c.translate(W / 2 + dx, H / 2 + dy); c.scale(z, z); c.translate(-W / 2, -H / 2);
    }
    if (f) f(c, p, lt, D, t);
    else { c.fillStyle = '#300'; c.fillRect(0, 0, W, H); texto(c, 'CENA SEM DESENHO: ' + p.tipo, 100, 200, { tam: 60 }); }
    c.restore();
  }

  function hud(c, p, t) {
    if (SEM_HUD.has(p.tipo) || p.cap === 'c01') return;
    const cap = TL.capitulos.find((x) => x.id === p.cap);
    if (!cap) return;
    const a = clamp((t - (cap.card ? cap.card[1] : 0)) / 0.6);
    c.save(); c.globalAlpha = 0.9 * a;
    const s = cap.titulo.toUpperCase();
    const w = larguraTexto(c, s, { tam: 24, peso: 800, esp: 4 }) + 110;
    ret(c, 40, 34, w, 46, 6, 'rgba(8,10,13,0.72)');
    ret(c, 40, 34, 64, 46, [6, 0, 0, 6], corCap(p.cap));
    texto(c, String(cap.n).padStart(2, '0'), 72, 67, { tam: 28, peso: 900, al: 'center', cor: corCap(p.cap) === '#E6E8EC' ? '#111' : (corCap(p.cap) === COR.ambar ? '#111' : '#FFF') });
    texto(c, s, 122, 66, { tam: 24, peso: 800, esp: 4, cor: '#E9EBEF' });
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
    // início em preto rápido e fim
    if (t < 0.25) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.25})`; ctx.fillRect(0, 0, W, H); }
    if (t > TL.duracao - 0.6) { ctx.fillStyle = `rgba(0,0,0,${clamp((t - (TL.duracao - 0.6)) / 0.5)})`; ctx.fillRect(0, 0, W, H); }
    return true;
  };

  window.READY = carregar();
})();
