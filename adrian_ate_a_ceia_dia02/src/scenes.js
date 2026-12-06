// Planos do Dia 2, presos às palavras da narração (Wd = início da palavra i da fala).
const FALA = {};
for (const f of TL.falas) FALA[f.id] = f;
const Fa = (id) => FALA[id];
const Wd = (id, i) => { const p = FALA[id].palavras; return p[i < 0 ? p.length + i : i].t0; };
const centro = (b) => (inner) => G(inner, b.w / 2, -b.h / 2); // balão "dir" centrado na origem
const centroE = (b) => (inner) => G(inner, -b.w / 2, -b.h / 2); // balão "esq"
function cenaPuloFundo(c1, c2, t, cx = 540, cy = 900) { return raios(cx, cy, 18, c1, c2, t * 0.25); }

const SHOTS = [];
const ABRACO_ESPADA = [[[-165, -385], [-120, -250], [140, -300]], [[165, -385], [250, -250], [190, -360]]];
const plano = (a, b, draw, o = {}) => SHOTS.push({ a, b, draw, ...o });

// HUD do episódio: faltam 18 dias; a barra NAMORADA sobe de 0 a 50% no "cinquenta por cento"
window.EP = {
  pulsoDias: [Wd('L19', 1)],
  pulsoNam: [[Wd('L19', 3), 0.2], [Wd('L19', 4), 0.3], [Wd('L20', 7), 0.25]],
  namorada: (t) => 50 * E.out(prog(t, Wd('L19', 4), Wd('L19', 4) + 0.7)),
  piscar: (t) => t > Wd('L20', 7) && t < Wd('L20', 7) + 1.1 && Math.floor(t * 8) % 2 === 0,
};

// --------------------------------------------------------------------------- peças das cenas
const SIL = '<defs><filter id="fSil" x="-30%" y="-30%" width="160%" height="160%"><feFlood flood-color="#120f1c" result="f"/><feComposite in="f" in2="SourceAlpha" operator="in"/></filter></defs>';
function palco(t, luz = 1) {
  let s = fundoLiso('#2a0f1a');
  s += P('M430,300 L650,300 L1000,1560 L80,1560 Z', '#fff6c8', 0, OL, `opacity="${f2(0.14 * luz)}"`) + EL(540, 1560, 440, 80, '#fff6c8', 0, OL, `opacity="${f2(0.28 * luz)}"`);
  s += R(-300, 1560, 1680, 800, 0, '#6a3d22', 0) + P('M-300,1560 L1380,1560', 'none', 10);
  for (let i = 0; i < 9; i++) s += P(`M${-100 + i * 160},1560 L${-420 + i * 240},1960`, 'none', 5, '#4e2c18');
  for (const lado of [-1, 1]) {
    const m = (x) => (lado < 0 ? x : 1080 - x);
    s += P(`M${m(-120)},300 L${m(230)},300 Q${m(150)},900 ${m(230)},1600 L${m(-120)},1600 Z`, '#b3122e', W);
    s += P(`M${m(60)},320 Q${m(20)},900 ${m(80)},1590 M${m(150)},320 Q${m(110)},900 ${m(170)},1590`, 'none', 7, '#7e0c20');
  }
  let fest = `M-40,300 L1120,300 L1120,360`;
  for (let i = 0; i < 12; i++) fest += ` Q${f2(1120 - (i + 0.5) * 96.7)},${430} ${f2(1120 - (i + 1) * 96.7)},360`;
  s += P(fest + ' Z', '#b3122e', W);
  return s;
}
function etiquetaPreco(x, y, valor, k, cor = '#ffd84d', rot = 6) {
  return G(R(-190, -70, 380, 140, 24, cor, W) + C(-150, 0, 14, '#fff', 6) + T(20, 32, valor, { size: 92, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null }), x, y, k, rot);
}
function rotuloCandidata(n, k) {
  return G(R(-170, -36, 340, 72, 36, OL, 0) + T(0, 14, `CANDIDATA ${n}`, { size: 38, stroke: null, fill: '#fff' }), 540, 1420, k);
}
function passarinho(x, y, s = 1, t = 0) {
  const asa = Math.sin(t * 30) * 12;
  return G(EL(0, 0, 46, 36, '#ffd84d', 7) + P(`M-10,-6 Q-30,${-40 + asa} -54,-14 Z`, '#f2b33d', 6) + C(18, -12, 7, OL, 0) + P('M40,-4 L66,2 L40,10 Z', '#f28b39', 5) +
    P('M-6,34 l-6,20 M8,34 l6,20', 'none', 5), x, y, s);
}
function aviso(x, y, s, r, titulo, linhas, k = 1) {
  let c = R(-300, -360, 600, 720, 10, '#fffdf6', W) + R(-300, -360, 600, 110, 10, '#2e4a7a', W);
  c += T(0, -290, titulo, { size: 46, fam: 'Barlow Condensed', wt: 900, stroke: null });
  linhas.forEach((l, i) => { c += T(-250, -170 + i * 78, l, { size: 36, fill: OL, stroke: null, anchor: 'start', wt: i % 2 ? 600 : 800 }); });
  c += R(-70, -392, 140, 50, 6, '#e9d8a6', 0, OL, 'opacity="0.95"');
  return G(c, x, y, s * k, r);
}
// foto do Dia 1 (a selfie com o esfregão)
function selfie(t, flash = 0) {
  let s = R(-400, -470, 800, 900, 20, '#fff', W) + `<clipPath id="selfieClip"><rect x="-370" y="-440" width="740" height="740" rx="8"/></clipPath>`;
  s += `<g clip-path="url(#selfieClip)">${R(-370, -440, 740, 740, 0, '#2b3a80', 0)}${estrelas(77, 20, [-370, -440, 740, 400], t)}` +
    G(adrianCabeca({ pijama: true, olhos: 'normal', gx: 0.5, boca: 'sorriso', suor: 1, bochecha: 0.6 }), -150, 40, 0.95, -8) +
    G(esfregao({ peruca: 1, rosto: 1 }), 175, 190, 1.0, 8) + `</g>` + R(-370, -440, 740, 740, 8, 'none', 8);
  s += T(0, 390, 'eu e ela', { size: 56, fam: 'Inter', wt: 800, fill: OL, stroke: null });
  s += coracao(300, 330, 0.8, '#ff4d6d', 8);
  if (flash > 0) s += R(-400, -470, 800, 900, 20, '#fff', 0, OL, `opacity="${f2(flash)}"`);
  return s;
}
function lagrimasAdrian(d) {
  let s = '';
  for (const sx of [-1, 1]) {
    const p = `M${sx * 72},-540 C${sx * 80},${-480 + 40 * d} ${sx * 62},${-420 + 60 * d} ${sx * 84},${-360 + 110 * d}`;
    s += P(p, 'none', 34, OL) + P(p, 'none', 22, '#8fd3ff');
  }
  return s;
}
// pilha de moedas na mão do Adrian
function pilhaMoedas(k = 1) {
  let s = '';
  for (let i = 0; i < 11; i++) s += moeda(-80 + (i % 4) * 52 + (Math.floor(i / 4) % 2) * 26, -300 - Math.floor(i / 4) * 34, 0.95);
  return G(s, 0, 0, k);
}
const POSE_CELULAR_REB = [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [250, -300], [110, -420]]];

// --------------------------------------------------------------------------- 1. Gancho
plano(0, Wd('L02', 0) - 0.04, (t) => {
  let s = quartoNoite(t, { semCama: true });
  s += cartaz(330, 800, 0.68 * (0.95 + 0.05 * pop(t, Wd('L01', 3), 0.3)), -5);
  const tq = Wd('L01', 7);
  s += adrian({ x: 790, y: 1650, s: 0.92, pijama: true, t, olhos: t >= tq ? 'estrela' : 'normal', gx: -0.7, boca: 'sorriso', bochecha: 0.7,
    bracos: [[[-165, -385], [-240, -300], [-110, -300]], [[165, -385], [240, -300], [110, -300]]], frente: pilhaMoedas(1 + 0.12 * soco(t, tq, 0.4)) });
  if (t >= tq) {
    for (let i = 0; i < 7; i++) s += op(brilho(640 + Math.sin(i * 2.3) * 170, 1250 - ((t - tq) * 140 + i * 40) % 260, 16, '#fff6c8'), 0.9);
    s += G(etiqueta(0, 0, 'TODO O DINHEIRO DELE', { size: 40, bg: '#ffd84d' }), 760, 560, pop(t, tq, 0.25), 4);
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.07, fy: 900 }, punch: [{ t: Wd('L01', 3), k: 0.05 }, { t: Wd('L01', 7), k: 0.06 }] });

// 2. "Em moedinha!" ---------------------------------------------------------------------------
plano(Wd('L02', 0) - 0.04, Wd('L03', 0) - 0.05, (t) => {
  let s = cenaPuloFundo('#ffd36b', '#ffe39a', t);
  const r = rng(47);
  const t0 = Wd('L02', 0) - 0.04;
  let moedas = '';
  for (let i = 0; i < 47; i++) {
    const ti = t0 + i * 0.012, x = 90 + r() * 900, chao = 1500 + r() * 300, dt = t - ti;
    if (dt < 0) continue;
    moedas += moeda(x, Math.min(chao, -120 + 3200 * dt * dt), 1.15);
  }
  s += G(adrianCabeca({ pijama: true, olhos: 'feliz', boca: 'aberto', bochecha: 0.9 }), 540, 860, 1.3, ruido(t * 2, 1) * 3);
  s += moedas;
  s += G(etiqueta(0, 0, '47 MOEDAS DE R$ 1', { size: 52, bg: '#fff8e7' }), 540, 470, pop(t, Wd('L02', 1), 0.25), -3);
  return s;
}, { cam: { k0: 1.06, k1: 1.0 }, shake: [[Wd('L02', 1), Wd('L02', 1) + 0.35, 10]] });

// 3. "Vocês escolheram atriz." — os comentários do Dia 1 --------------------------------------------
const COMENTS = [['ju.matos', 'ATRIZ', '#c2185b'], ['bruno_', 'ATRIZ!!!', '#1565c0'], ['dani.rr', 'atriz kkkkk', '#6a1b9a'], ['lari', 'ATRIZZZZ', '#e65100'],
  ['pedro.h', 'atriz de aluguel', '#00838f'], ['nanda', 'ATRIZ, óbvio', '#ad1457'], ['gui', 'ATRIZ', '#2e7d32']];
plano(Wd('L03', 0) - 0.05, Wd('L04', 0) - 0.05, (t) => {
  let s = R(-300, -300, 1680, 2520, 0, '#8e65d0', 0) + raios(540, 1000, 20, '#8e65d0', '#9b75da', t * 0.15);
  const t0 = Wd('L03', 0) - 0.05, t1 = Wd('L03', 2);
  const n = Math.min(COMENTS.length, Math.floor(lerp(1, COMENTS.length + 0.99, prog(t, t0, t1))));
  const ini = Math.max(0, n - 5);
  for (let i = ini; i < n; i++) s += comentario(160, 400 + (i - ini) * 166, COMENTS[i][0], COMENTS[i][1], COMENTS[i][2], i === n - 1 ? 0.94 + 0.06 * pop(t, t0 + (i / COMENTS.length) * (t1 - t0), 0.15) : 1, i);
  const ta = Wd('L03', 2);
  if (t >= ta) {
    s += G(carimbo(0, 0, 'ATRIZ VENCEU', '#ffd84d', 96, -8), 540, 860, 1.6 - 0.6 * E.out(prog(t, ta, ta + 0.16)));
    const r = rng(9);
    for (let i = 0; i < 30; i++) { const a = r() * Math.PI * 2, v = 400 + r() * 700, dt = t - ta, x = 540 + Math.cos(a) * v * dt, y = 860 + Math.sin(a) * v * dt + 700 * dt * dt; s += R(x, y, 18, 30, 4, ['#ffd84d', '#ff5fa2', '#7ee6ff', '#9be15d'][i % 4], 0, OL, `transform="rotate(${f2(i * 40 + dt * 300)} ${f2(x)} ${f2(y)})"`); }
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L03', 2), k: 0.08 }], shake: [[Wd('L03', 2), Wd('L03', 2) + 0.3, 12]] });

// 4a. "A primeira cobrava quatro mil." ---------------------------------------------------------------
plano(Wd('L04', 0) - 0.05, Wd('L04', 5) - 0.05, (t) => {
  const t0 = Wd('L04', 0) - 0.05;
  let s = palco(t);
  s += atriz({ x: 540, y: 1560, s: 0.95 });
  s += claquete(220, 1500, 0.55, -8, 30 * (1 - E.out(prog(t, t0 + 0.05, t0 + 0.15))));
  s += rotuloCandidata(1, pop(t, t0 + 0.1, 0.2));
  s += etiquetaPreco(760, 520, 'R$ 4.000', pop(t, Wd('L04', 3), 0.25));
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 1000 }, flash: true, punch: [{ t: Wd('L04', 3), k: 0.06 }] });

// 4b. "Leu o anúncio e bloqueou ele." ------------------------------------------------------------------
plano(Wd('L04', 5) - 0.05, Wd('L05', 0) - 0.05, (t) => {
  let s = fundoLiso('#1f6f6a');
  const tb = Wd('L04', 9);
  s += celular(540, 860, 860, 1120, (sw, sh) => {
    let c = R(0, 0, sw, 210, 0, '#1f6f6a', 0) + P('M40,138 l-18,-18 l18,-18', 'none', 8, '#fff') + C(120, 120, 54, '#ea995c', 6) + estrela(120, 122, 34, '#fff', 0) +
      T(196, 112, 'Atriz Profissional', { size: 44, fill: '#fff', stroke: null, anchor: 'start', wt: 800 }) + T(196, 160, 'cachê a partir de R$ 4.000', { size: 30, fill: '#cfe9e4', stroke: null, anchor: 'start', wt: 600 });
    const lido = t >= Wd('L04', 5);
    c += balao(sw - 34, 280, ['oi!! vi seu perfil'], { lado: 'dir', size: 50, ticks: true, lido, hora: '15:02' }).svg;
    c += balao(sw - 34, 430, ['pago R$ 47', 'em moedinha'], { lado: 'dir', size: 50, ticks: true, lido, hora: '15:02' }).svg;
    if (t >= tb) {
      const k = pop(t, tb, 0.25);
      c += G(R(-sw / 2, -70, sw, 140, 0, COR.verm, 0) + T(0, 18, 'VOCÊ FOI BLOQUEADO', { size: 52, stroke: null }), sw / 2, 760, k);
    }
    return c + barraMsg(sw, sh, 'Você não pode responder');
  });
  if (t >= tb) s += G(carimbo(0, 0, 'BLOQUEADO', COR.verm, 90, -12), 560, 640, 1.5 - 0.5 * E.out(prog(t, tb, tb + 0.15)));
  return s;
}, { cam: { k0: 1.0, k1: 1.06, fy: 800 }, punch: [{ t: Wd('L04', 9), k: 0.07 }], shake: [[Wd('L04', 9), Wd('L04', 9) + 0.35, 14]] });

// 5a. "A segunda cobrava quatrocentos." ------------------------------------------------------------------
plano(Wd('L05', 0) - 0.05, Wd('L05', 4) - 0.05, (t) => {
  const t0 = Wd('L05', 0) - 0.05;
  let s = palco(t);
  s += arvoreAtriz({ x: 540, y: 1560, s: 0.78, t, olhos: 'feliz', boca: 'sorriso' });
  s += claquete(220, 1500, 0.55, -8, 30 * (1 - E.out(prog(t, t0 + 0.05, t0 + 0.15))));
  s += rotuloCandidata(2, pop(t, t0 + 0.1, 0.2));
  s += etiquetaPreco(800, 520, 'R$ 400', pop(t, Wd('L05', 3), 0.25), '#ffd84d', -5);
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 1000 }, flash: true, punch: [{ t: Wd('L05', 3), k: 0.06 }] });

// 5b. "E só sabe fazer árvore." -------------------------------------------------------------------------------
plano(Wd('L05', 4) - 0.05, Wd('L06', 0) - 0.05, (t) => {
  let s = palco(t);
  const ta = Wd('L05', 8);
  s += arvoreAtriz({ x: 540, y: 1840, s: 1.08, t, olhos: t >= ta ? 'fechado' : 'feliz', boca: t >= ta ? 'sorriso' : 'aberto' });
  const r = rng(12);
  for (let i = 0; i < 9; i++) { const ph = (t * 0.5 + r()) % 1; s += G(EL(0, 0, 26, 14, '#4fb35a', 5), 160 + r() * 760, 380 + ph * 1100, 1, ph * 400); }
  const pousa = E.out(prog(t, ta - 0.25, ta + 0.05));
  s += passarinho(lerp(1150, 900, pousa), lerp(300, 1840 - 1.08 * 780 + 10, pousa), 1.1, t);
  s += G(etiqueta(0, 0, 'ÁRVORE Nº 3', { size: 52, bg: '#9be15d' }) + T(0, 86, 'peça da escola, 2009', { size: 36 }), 400, 520, pop(t, Wd('L05', 6), 0.25), -4);
  return s;
}, { cam: { k0: 1.08, k1: 1.0, fy: 900 }, punch: [{ t: Wd('L05', 8), k: 0.06 }] });

// 6a. "A terceira cobrava quarenta e sete." -------------------------------------------------------------------
plano(Wd('L06', 0) - 0.05, Wd('L06', 6) - 0.05, (t) => {
  const t0 = Wd('L06', 0) - 0.05;
  let s = palco(t, 0.6) + SIL;
  s += `<g filter="url(#fSil)">${rebeca({ x: 540, y: 1560, s: 0.85, glam: true, bracos: 'cintura' })}</g>`;
  s += G(T(0, 0, '?', { size: 260, fill: '#ffd84d', sw: 26 }), 540, 760 + Math.sin(t * 4) * 10, pop(t, t0 + 0.2, 0.3));
  s += claquete(220, 1500, 0.55, -8, 30 * (1 - E.out(prog(t, t0 + 0.05, t0 + 0.15))));
  s += rotuloCandidata(3, pop(t, t0 + 0.1, 0.2));
  s += etiquetaPreco(790, 520, 'R$ 47', pop(t, Wd('L06', 3), 0.25), '#9be15d', 5);
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 1000 }, flash: true, punch: [{ t: Wd('L06', 3), k: 0.07 }] });

// 6b. "Certinho." ------------------------------------------------------------------------------------------------
plano(Wd('L06', 6) - 0.05, Wd('L07', 0) - 0.05, (t, lt) => {
  let s = cenaPuloFundo('#9be15d', '#b6ee82', t);
  const pulo = Math.abs(Math.sin(lt * 7)) * 60;
  s += adrian({ x: 540, y: 1700 - pulo, s: 0.95, pijama: true, t, olhos: 'estrela', boca: 'aberto', bochecha: 0.9, bracos: 'cima' });
  const r = rng(4);
  for (let i = 0; i < 14; i++) { const dt = lt, a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = 700 + r() * 600; s += moeda(540 + Math.cos(a) * v * dt, 900 + Math.sin(a) * v * dt + 1400 * dt * dt, 1); }
  s += G(R(-300, -70, 600, 140, 30, '#fffdf6', W) + T(-30, 34, 'R$ 47 = R$ 47', { size: 70, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null }) +
    P('M200,0 l26,28 l52,-60', 'none', 16, '#2e7d32'), 540, 500, pop(t, Wd('L06', 6), 0.25), -3);
  return s;
}, { cam: { k0: 1.0, k1: 1.04 }, punch: [{ t: Wd('L06', 6), k: 0.06 }] });

// 7. "Aí ela tocou a campainha. E, gente..." — a porta abre contra a luz --------------------------------------
plano(Wd('L07', 0) - 0.05, Wd('L08', 0) - 0.04, (t) => {
  const tc = Wd('L07', 4), te = Wd('L07', 5);
  let s = R(-300, -300, 1680, 2520, 0, '#1d2350', 0) + R(-300, 1560, 1680, 800, 0, '#241d3a', 0) + P('M-300,1560 L1380,1560', 'none', 10);
  s += R(90, 520, 170, 220, 10, '#2f3a7a', 8) + G(espada({ brilho: 0.4 }), 175, 720, 0.3, 15);
  const ab = E.io(prog(t, te, te + 0.6));
  // batente e vão
  s += G(R(-230, -640, 460, 640, 8, '#3a2a1e', W) + R(-200, -610, 400, 610, 0, ab > 0 ? '#fff3c4' : '#2a1a12', 0), 600, 1560, 1.25);
  if (ab > 0) {
    s += op(EL(600, 1180, 520, 700, 'url(#gLuz)', 0), ab);
    s += SIL + `<g filter="url(#fSil)">${rebeca({ x: 600, y: 1560, s: 0.82, glam: true, bracos: 'cintura' })}</g>`;
    s += G(oculosEstrela(), 600, 1560 - 0.82 * 590, 0.82);
    s += op(G(brilho(0, 0, 40, '#ff9cd0') + brilho(0, 0, 18, '#fff'), 600 - 0.82 * 70, 1560 - 0.82 * 580) + G(brilho(0, 0, 40, '#ff9cd0') + brilho(0, 0, 18, '#fff'), 600 + 0.82 * 72, 1560 - 0.82 * 580), 0.5 + 0.5 * Math.sin(t * 10));
  }
  const w = 400 * (1 - 0.88 * ab);
  s += G(R(-200, -610, w, 610, 4, '#8a5a34', 9) + (w > 120 ? R(-170, -560, w - 60, 210, 8, 'none', 6, '#6b4426') + R(-170, -300, w - 60, 210, 8, 'none', 6, '#6b4426') + C(-200 + w - 36, -300, 14, COR.ouro, 6) : '') +
    (w > 200 ? R(-60, -680 + 50, 120, 54, 10, '#fff8e7', 7) + T(0, -640 + 50, '301', { size: 40, fill: OL, stroke: null }) : ''), 600, 1560, 1.25);
  const anda = E.io(prog(t, tc, te));
  s += adrian({ x: lerp(40, 190, anda), y: 1720, s: 0.88, pijama: true, t, olhos: ab > 0.5 ? 'arregalado' : 'normal', gx: 0.9, boca: ab > 0.5 ? 'o' : 'reto', bracos: 'solto' });
  if (t >= tc && t < te + 0.2) {
    const k = pop(t, tc, 0.2);
    s += G(T(0, 0, 'DING', { size: 120, fam: 'Barlow Condensed', wt: 900, fill: '#ffd84d', sw: 20 }), 740, 560, k, -8) + G(T(0, 0, 'DONG', { size: 120, fam: 'Barlow Condensed', wt: 900, fill: '#ffd84d', sw: 20 }), 860, 690, pop(t, tc + 0.35, 0.2), 6);
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.18, fy: 1150, fx: 600, ease: 'io' }, punch: [{ t: Wd('L07', 4), k: 0.04 }] });

// 8. "A vizinha do três zero dois?!" — revelação (reengajamento 1) ---------------------------------------------
plano(Wd('L08', 0) - 0.04, Wd('L09', 0) - 0.05, (t) => {
  let s = raios(640, 1000, 20, '#8e2fa8', '#a447be', t * 0.3);
  for (let i = 0; i < 10; i++) s += op(brilho(420 + Math.sin(i * 3.1) * 380, 560 + ((i * 131 + t * 90) % 700), 18 + (i % 3) * 8, '#fff6c8'), 0.8);
  s += rebeca({ x: 650, y: 1640, s: 0.95, glam: true, oculos: 'estrela', boca: 'batom', bracos: 'cintura' });
  s += G(adrianCabeca({ pijama: true, olhos: 'arregalado', boca: 'grito', suor: 2 }), 235, 1560, 0.72, ruido(t * 4, 2) * 5);
  s += G(etiqueta(0, 0, 'APARTAMENTO 302', { size: 44, bg: '#fff8e7', seta: [130, 150] }), 470, 470, pop(t, Wd('L08', 3) - 0.05, 0.25), -3);
  return s;
}, { cam: { k0: 1.12, k1: 1.0 }, flash: true, punch: [{ t: Wd('L08', 1), k: 0.08 }], shake: [[Wd('L08', 0), Wd('L08', 0) + 0.5, 20]] });

// 9. "Rebeca Diamante. Nome artístico." --------------------------------------------------------------------------
plano(Wd('L09', 0) - 0.05, Wd('L10', 0) - 0.05, (t) => {
  let s = fundoLiso('#2a0f3a') + estrelas(44, 50, [0, 300, 1080, 1300], t);
  s += P('M300,300 L780,300 L1000,1600 L80,1600 Z', '#fff6c8', 0, OL, 'opacity="0.12"');
  s += letreiro(540, 520, 'REBECA DIAMANTE', t, 0.9 * pop(t, Wd('L09', 0) - 0.05, 0.3), -2);
  const pose = [[[-165, -385], [-270, -300], [-190, -190]], [[165, -385], [262, -520], [282, -660]]];
  s += rebeca({ x: 540, y: 1700, s: 0.95, glam: true, oculos: 'testa', olhos: 'fechado', boca: 'batom', bracos: pose, inclina: -6 });
  for (let i = 0; i < 6; i++) s += op(brilho(300 + i * 100, 800 + Math.sin(t * 4 + i) * 80, 20, '#ffe36b'), 0.5 + 0.5 * Math.sin(t * 6 + i));
  const tn = Wd('L09', 2);
  if (t >= tn) s += G(etiqueta(0, 0, 'NOME ARTÍSTICO', { size: 50, bg: '#ff9cba' }) + T(0, 84, '(no RG: Rebeca Souza)', { size: 34 }), 540, 720, pop(t, tn, 0.25), 3);
  return s;
}, { cam: { k0: 1.0, k1: 1.06, fy: 900 }, punch: [{ t: Wd('L09', 1), k: 0.05 }, { t: Wd('L09', 2), k: 0.05 }] });

// 10. "A mesma que denunciou ele pro síndico. Duas vezes." ---------------------------------------------------------
plano(Wd('L10', 0) - 0.05, Wd('L11', 0) - 0.05, (t) => {
  let s = R(-300, -300, 1680, 2520, 0, '#cfd8e6', 0) + R(-300, 1500, 1680, 800, 0, '#8a8fa3', 0) + P('M-300,1500 L1380,1500', 'none', 10);
  s += porta(180, 1500, 1.15, '301') + porta(900, 1500, 1.15, '302');
  const td = Wd('L10', 3), t2 = Wd('L10', 7);
  s += aviso(440, 830, 0.82, -4, 'CONDOMÍNIO · RECLAMAÇÃO', ['Contra: ap. 301 (Adrian)', 'barulho de espada', 'Horário: 03:00', 'eu não aguento mais', 'Quem reclamou: ap. 302'], 0.92 + 0.08 * pop(t, td - 0.1, 0.25));
  if (t >= t2) {
    s += aviso(650, 900, 0.82, 5, 'CONDOMÍNIO · RECLAMAÇÃO', ['Contra: ap. 301 (Adrian)', 'barulho de espada', 'Horário: 03:00', 'DE NOVO', 'Quem reclamou: ap. 302'], pop(t, t2, 0.22));
    s += G(carimbo(0, 0, '2 VEZES', COR.verm, 90, -12), 640, 1140, 1.5 - 0.5 * E.out(prog(t, Wd('L10', 8), Wd('L10', 8) + 0.15)));
  }
  s += G(rebecaCabeca({ glam: true, oculos: 'testa', olhos: 'meio', gx: -0.6, boca: 'malandro' }), 900, 1660, 0.6);
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L10', 3), k: 0.05 }, { t: Wd('L10', 8), k: 0.07 }] });

// 11. "Eu topo. Mas tem regras." — o contrato -----------------------------------------------------------------------
const REGRAS = ['NÃO PODE ENCOSTAR', 'ESPADA NO ARMÁRIO', 'ESFREGÃO = EU MOLHADA', 'PAGAMENTO ADIANTADO'];
plano(Wd('L11', 0) - 0.05, Wd('L12', 0) - 0.05, (t) => {
  let s = quartoNoite(t, { semCama: true });
  const tr = Wd('L11', 4);
  s += rebeca({ x: 250, y: 1700, s: 0.82, glam: true, oculos: 'testa', olhos: 'meio', gx: 0.8, boca: t >= Wd('L11', 2) ? 'malandro' : 'batom',
    bracos: [[[-165, -385], [-270, -300], [-190, -190]], [[165, -385], [300, -450], [420, -540]]] });
  s += contrato(680, 880, 0.78 * pop(t, Wd('L11', 2) - 0.1, 0.3), REGRAS.map((x, i) => [x, prog(t, tr + i * 0.14, tr + i * 0.14 + 0.12)]), { r: 4 });
  if (t < Wd('L11', 2)) s += G(etiqueta(0, 0, 'EU TOPO', { size: 64, bg: '#9be15d' }), 680, 760, pop(t, Wd('L11', 1), 0.2), -4);
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L11', 2), k: 0.05 }] });

// 12a. Regra 1: "Não pode encostar." -------------------------------------------------------------------------------------
plano(Wd('L12', 0) - 0.05, Wd('L12', 3) - 0.05, (t) => {
  let s = fundoLiso('#f3ead7') + R(-300, 1560, 1680, 800, 0, '#d9c9a8', 0) + P('M-300,1560 L1380,1560', 'none', 10);
  const te = Wd('L12', 2);
  const chega = E.out(prog(t, Wd('L12', 0), te));
  s += adrian({ x: 240 + 60 * chega, y: 1640, s: 0.8, pijama: true, t, olhos: t >= te ? 'x' : 'feliz', boca: t >= te ? 'grito' : 'beijo', bochecha: 0.8, inclina: 10 * chega,
    bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [300, -380], [420 + 60 * chega, -400]]] });
  s += rebeca({ x: 830, y: 1640, s: 0.8, glam: true, oculos: 'testa', olhos: 'bravo', boca: 'reto', bracos: [[[-165, -385], [-300, -420], [-360, -560]], [[165, -385], [270, -300], [190, -190]]] });
  // linha proibida no chão
  s += P('M560,1300 L560,1700', 'none', 14, COR.verm, 'stroke-dasharray="40 26"') + G(R(-150, -40, 300, 80, 20, '#fff8e7', 8) + T(0, 16, '1 METRO', { size: 44, fill: COR.verm, stroke: null }), 560, 1250);
  if (t >= te) {
    for (let i = 0; i < 6; i++) s += P(`M${600},${1000 + i * 30} l${40 + i * 10},${-30} l-20,40 l${50 + i * 8},-30`, 'none', 9, '#ffd84d');
    s += G(etiqueta(0, 0, 'REGRA 1', { size: 58, bg: '#ffd84d' }), 540, 520, pop(t, te, 0.2), -4);
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L12', 2), k: 0.07 }], shake: [[Wd('L12', 2), Wd('L12', 2) + 0.35, 14]] });

// 12b. Regra 2: "A espada vai pro armário." ----------------------------------------------------------------------------
plano(Wd('L12', 3) - 0.05, Wd('L13', 0) - 0.05, (t) => {
  let s = quartoNoite(t, { semCama: true });
  const tv = Wd('L12', 5), ta = Wd('L12', 7);
  const vai = E.io(prog(t, tv, ta));
  const fecha = E.io(prog(t, ta + 0.15, ta + 0.5));
  const ab = 1 - fecha;
  s += armario(760, 1600, 0.95, ab);
  if (vai < 1 || ab > 0.2) s += espada({ x: lerp(290 + 170 * 0.82, 760, vai), y: lerp(1650 - 190 * 0.82, 1420, vai), s: lerp(0.86, 0.7, vai), r: lerp(20, 0, vai), brilho: 0.8 });
  if (vai >= 1 && ab <= 0.2) s += op(brilho(760 + 60, 1100, 40, '#bff4ff'), 0.6 + 0.4 * Math.sin(t * 9));
  s += adrian({ x: 290, y: 1650, s: 0.82, pijama: true, t, olhos: 'preocupado', boca: 'triste', bracos: vai < 0.3 ? ABRACO_ESPADA : [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [300, -420], [400, -470]]],
    frente: lagrimasAdrian(prog(t, tv, ta + 0.6)) });
  s += G(etiqueta(0, 0, 'REGRA 2', { size: 58, bg: '#ffd84d' }), 540, 520, pop(t, Wd('L12', 3), 0.2), 3);
  if (t >= ta + 0.4) s += G(etiqueta(0, 0, 'TCHAU, AMOR', { size: 46, bg: '#ff9cba' }), 300, 700, pop(t, ta + 0.4, 0.2), -5);
  return s;
}, { cam: { k0: 1.0, k1: 1.06, fy: 1000 }, punch: [{ t: Wd('L12', 7) + 0.5, k: 0.05 }] });

// 13. Regra 3: "E se perguntarem do esfregão: era ela de cabelo molhado." -----------------------------------------------
plano(Wd('L13', 0) - 0.05, Wd('L14', 0) - 0.05, (t) => {
  let s = cenaPuloFundo('#8fd3ff', '#a9ddff', t);
  const te = Wd('L13', 5), tm = Wd('L13', 9);
  s += G(selfie(t), 290, 820, 0.48 * (0.9 + 0.1 * pop(t, Wd('L13', 3), 0.25)), -7) + G(etiqueta(0, 0, 'A FOTO DE ONTEM', { size: 34, bg: '#fff8e7' }), 290, 1110, pop(t, Wd('L13', 3), 0.2), -4);
  if (t >= te) {
    s += G(T(0, 0, '=', { size: 220, fill: '#fff', sw: 24 }), 545, 830, pop(t, te, 0.2));
    s += G(rebecaCabeca({ toalha: true, olhos: 'feliz', boca: 'malandro', bochecha: 0.7 }), 800, 820, 0.78 * pop(t, te + 0.05, 0.25), 6);
  }
  if (t >= tm) {
    for (let i = 0; i < 8; i++) { const ph = (t * 1.3 + i / 8) % 1; s += op(suor(660 + (i % 4) * 90, 620 + ph * 520, 0.7), 1 - ph); }
    s += G(etiqueta(0, 0, 'REGRA 3', { size: 58, bg: '#ffd84d' }), 540, 470, pop(t, tm, 0.2), -3);
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L13', 5), k: 0.05 }, { t: Wd('L13', 9), k: 0.06 }] });

// 14. "Aí a mãe ligou. De vídeo. Agora." --------------------------------------------------------------------------------
plano(Wd('L14', 0) - 0.05, Wd('L15', 0) - 0.05, (t) => {
  let s = fundoLiso('#141a3f') + linhasVel(540, 860, 40, 6, '#2a3a8a', 0.8, t);
  const tv = Wd('L14', 4), tg = Wd('L14', 6);
  const vib = Math.sin(t * 60) * 5;
  s += celular(540 + vib, 800, 640, 1000, (sw, sh) => {
    let c = R(0, 0, sw, sh, 0, '#2b2a3f', 0) + `<rect x="0" y="0" width="${sw}" height="${sh}" fill="url(#gTela)" opacity="0.25"/>`;
    for (let i = 0; i < 3; i++) { const ph = (t * 1.2 + i / 3) % 1; c += C(sw / 2, 330, 130 + ph * 160, 'none', 6, '#ffffff', `opacity="${f2(1 - ph)}"`); }
    c += avatar(sw / 2, 330, 130, 'MAE');
    c += T(sw / 2, 540, 'Mãe', { size: 64, stroke: null }) + T(sw / 2, 600, t >= tv ? 'chamada de VÍDEO...' : 'chamando...', { size: 36, stroke: null, fill: '#cfd0e6', wt: 600 });
    c += C(sw / 2 - 150, sh - 150, 64, COR.verm, 6) + P(`M${sw / 2 - 180},${sh - 150} L${sw / 2 - 120},${sh - 150}`, 'none', 14, '#fff');
    c += C(sw / 2 + 150, sh - 150, 64 + 6 * Math.sin(t * 12), '#2e9d4a', 6) + G(camera(0, 0, 0.36), sw / 2 + 150, sh - 150);
    return c;
  }, { r: vib * 0.3 });
  if (t >= tv) s += G(camera(0, 0, 1.1), 860, 520, pop(t, tv, 0.2), 10);
  s += G(adrianCabeca({ pijama: true, olhos: 'arregalado', boca: 'grito', suor: 2 }), 210, 1600, 0.58, ruido(t * 4, 1) * 6);
  s += G(rebecaCabeca({ glam: true, oculos: 'testa', olhos: 'arregalado', boca: 'o' }), 870, 1600, 0.58, ruido(t * 4, 3) * 6);
  if (t >= tg) s += G(carimbo(0, 0, 'AGORA', COR.verm, 120, -10), 540, 1120, 1.5 - 0.5 * E.out(prog(t, tg, tg + 0.15)));
  return s;
}, { cam: { k0: 1.0, k1: 1.08 }, punch: [{ t: Wd('L14', 4), k: 0.05 }, { t: Wd('L14', 6), k: 0.08 }], shake: [[Wd('L14', 6), Wd('L14', 6) + 0.4, 16]] });

// 15–18. A chamada de vídeo (reengajamento 2) ------------------------------------------------------------------------------
function uiChamada(t, t0, tiles) {
  // cronômetro no topo e a família nas janelinhas de baixo
  const seg = Math.max(0, Math.floor(t - t0)) + 3;
  let s = G(R(-130, -34, 260, 68, 34, 'rgba(10,8,20,0.6)', 0) + C(-92, 0, 11, '#ff4d4d', 0, OL, `opacity="${Math.floor(t * 2) % 2 ? 1 : 0.4}"`) +
    T(18, 13, `00:${String(seg).padStart(2, '0')}`, { size: 36, stroke: null }), 540, 392);
  const ws = [[190, 'Mãe', '#7b5ea7'], [540, 'Tia Cleide', '#e7a33e'], [890, 'Vó Nena', '#b89ad6']];
  ws.forEach(([x, nome, cor], i) => { s += quadroVideo(x, 1660, 320, 250, tiles[i], nome, cor); });
  return s;
}
const tileMae = (o) => G(maeCabeca(o), 0, 40, 0.5);
const tileTia = (o) => G(tiaCabeca(o), 0, 50, 0.44);
const tileVo = (o) => G(voCabeca(o), 0, 50, 0.48);
function quartoDia(t) {
  return R(-300, -300, 1680, 2520, 0, '#3b4a8f', 0) + R(560, 420, 400, 470, 18, '#9fd3ff', W) + C(820, 560, 70, '#ffe7a0', 0) + P('M760,420 L760,890 M560,655 L960,655', 'none', 14) +
    R(110, 500, 260, 340, 12, '#2f3a7a', 8) + G(espada({ brilho: 0.3 }), 240, 820, 0.42, 20) + R(-300, 1380, 1680, 900, 0, '#2c2550', 0);
}
plano(Wd('L15', 0) - 0.05, Wd('L16', 0) - 0.05, (t) => {
  const t0 = Wd('L15', 0) - 0.05, td = Wd('L15', 2);
  let s = quartoDia(t);
  for (let i = 0; i < 6; i++) { const ph = (t * 0.7 + i / 6) % 1; s += op(coracao(420 + i * 60 + Math.sin(t * 3 + i) * 40, 1000 - ph * 500, 0.7, '#ff4d6d', 8), Math.min(1, (1 - ph) * 2)); }
  s += rebeca({ x: 690, y: 1470, s: 0.8, glam: true, oculos: 'testa', olhos: 'coracao', boca: 'aberto', lagrimas: 0.5 + 0.3 * Math.sin(t * 5), inclina: -12,
    bracos: [[[-165, -385], [-330, -470], [-400, -560]], [[165, -385], [262, -520], [282, -660]]] });
  s += adrian({ x: 400, y: 1470, s: 0.8, pijama: true, t, olhos: 'arregalado', boca: 'reto', suor: 2, bracos: 'solto', frente: C(170, -470, 30, PELE_REB, 8) });
  if (t >= td) s += G(etiqueta(0, 0, 'E A REGRA 1?!', { size: 50, bg: '#ffd84d' }), 330, 560, pop(t, td, 0.2), -5);
  s += uiChamada(t, t0, [tileMae({ olhos: 'coracao', boca: 'aberto' }), tileTia({ olhos: 'meio', gx: 0.5 }), tileVo({ olhos: 'feliz' })]);
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 1000 }, flash: true, punch: [{ t: Wd('L15', 0), k: 0.05 }, { t: Wd('L15', 2), k: 0.05 }] });

plano(Wd('L16', 0) - 0.05, Wd('L17', 0) - 0.05, (t) => {
  let s = fundoLiso('#1d1b2e');
  const tp = Wd('L16', 5);
  const rosto = G(tiaCabeca({ olhos: 'meio', gx: 0.7, gy: 0.3, boca: t >= tp ? 'o' : 'reto' }), 0, 120, 1.25);
  s += quadroVideo(540, 860, 920, 1000, R(-460, -500, 920, 1000, 0, '#e7a33e', 0) + raios(0, 0, 16, '#e7a33e', '#f0b85a', t * 0.2, 900) + rosto, 'Tia Cleide', '#e7a33e');
  s += G(selfie(t), 870, 1220, 0.28, 8);
  if (t >= tp) for (let i = 0; i < 3; i++) s += G(T(0, 0, '?', { size: 150, fill: '#ffd84d', sw: 18 }), 220 + i * 120, 520 - (i % 2) * 60, pop(t, tp + i * 0.08, 0.2), -10 + i * 10);
  return s;
}, { cam: { k0: 1.0, k1: 1.1, fy: 860 }, punch: [{ t: Wd('L16', 5), k: 0.07 }] });

plano(Wd('L17', 0) - 0.05, Wd('L18', 0) - 0.05, (t, lt) => {
  const t0 = Wd('L15', 0) - 0.05, tm = Wd('L17', 3), tt = Wd('L17', 4);
  let s = quartoDia(t);
  s += adrian({ x: 330, y: 1470, s: 0.78, pijama: true, t, olhos: 'meio', boca: 'nervoso', suor: 2, bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [270, -420], [300, -560]]] });
  s += rebeca({ x: 690, y: 1470, s: 0.82, glam: true, toalha: true, olhos: 'feliz', boca: 'malandro', bochecha: 0.6,
    bracos: [[[-165, -385], [-270, -300], [-190, -190]], [[165, -385], [250, -540], [130, -760]]] });
  if (t >= tm) for (let i = 0; i < 6; i++) { const ph = (t * 1.5 + i / 6) % 1; s += op(suor(560 + (i % 3) * 120, 640 + ph * 420, 0.6), 1 - ph); }
  if (t >= tt) s += G(carimbo(0, 0, 'CONVENCEU', '#2e7d32', 90, -10), 540, 560, 1.5 - 0.5 * E.out(prog(t, tt, tt + 0.15)));
  s += uiChamada(t, t0, [tileMae({ olhos: 'coracao', boca: 'sorriso' }), tileTia({ olhos: t >= tt ? 'normal' : 'meio', boca: t >= tt ? 'o' : 'batom' }), tileVo({ olhos: 'feliz' })]);
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 1000 }, punch: [{ t: Wd('L17', 4), k: 0.07 }] });

plano(Wd('L18', 0) - 0.05, Wd('L19', 0) - 0.05, (t) => {
  let s = salaNatal(t);
  const tj = Wd('L18', 3), tf = Wd('L18', 6);
  s += quadroVideo(540, 650, 640, 500, R(-320, -250, 640, 500, 0, '#7b5ea7', 0) + G(maeCabeca({ olhos: 'coracao', boca: 'aberto' }), 0, 60, 0.85), 'Mãe', '#7b5ea7', 0.9 + 0.1 * pop(t, Wd('L18', 0), 0.25));
  const cores = ['#1565c0', '#2e7d32', '#c2185b', '#e65100', '#6a1b9a', '#00838f'];
  for (let i = 0; i < 6; i++) {
    const x = 200 + (i % 3) * 340, y = 1010 + Math.floor(i / 3) * 210;
    const k = pop(t, tj + i * 0.07, 0.2);
    if (k > 0) s += quadroVideo(x, y, 300, 190, R(-150, -95, 300, 190, 0, cores[i], 0) + parente(i + 3, { y: 40, s: 0.42, olhos: 'coracao', boca: 'sorriso' }), ['Tio Beto', 'Prima Jéssica', 'Dinda Rose', 'Tio Jairo', 'Primo Kauã', 'Tio Zé'][i], cores[i], k);
  }
  if (t >= tf) {
    s += G(carimbo(0, 0, 'APROVADA', '#2e7d32', 110, -10), 540, 840, 1.5 - 0.5 * E.out(prog(t, tf, tf + 0.15)));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, dt = t - tf; s += op(coracao(540 + Math.cos(a) * 600 * dt, 840 + Math.sin(a) * 600 * dt, 0.8, '#ff4d6d', 8), Math.max(0, 1 - dt * 1.2)); }
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L18', 6), k: 0.07 }], capY: 1500 });

// 19a. "Faltam dezoito dias." -------------------------------------------------------------------------------------------------
plano(Wd('L19', 0) - 0.05, Wd('L19', 3) - 0.05, (t) => {
  let s = fundoLiso('#f3ead7');
  const cab = R(-420, -420, 840, 840, 30, '#fff8e7', W) + R(-420, -420, 840, 150, 30, COR.verm, W) + T(0, -320, 'DEZEMBRO 2026', { size: 60, stroke: null });
  let cal = '', hl = '';
  for (let d = 1; d <= 31; d++) {
    const col = (d + 1) % 7, row = Math.floor((d + 1) / 7);
    const x = -360 + col * 120, y = -200 + row * 120;
    cal += T(x, y + 22, String(d), { size: 52, fam: 'Barlow Condensed', wt: 800, fill: d === 24 ? COR.verm : OL, stroke: null });
    if (d <= 6) cal += P(`M${x - 34},${y - 30} L${x + 34},${y + 34} M${x + 34},${y - 30} L${x - 34},${y + 34}`, 'none', 8, COR.verm);
    if (d >= 7 && d <= 24) { const td = Wd('L19', 0) + ((d - 7) / 17) * (Wd('L19', 2) - Wd('L19', 0)); if (t >= td) hl += R(x - 52, y - 44, 104, 96, 16, '#ffd84d', 0, OL, `opacity="${f2(0.85 * pop(t, td, 0.15))}"`); }
    if (d === 24) cal += C(x, y + 4, 50, 'none', 9, COR.verm);
    if (d === 6) cal += C(x, y + 4, 50, 'none', 7, '#2e7d32');
  }
  s += G(cab + hl + cal, 540, 820, 0.9 + 0.1 * pop(t, Wd('L19', 0), 0.25), -2);
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L19', 1), k: 0.07 }] });

// 19b. "Namorada: cinquenta por cento." ------------------------------------------------------------------------------------------
plano(Wd('L19', 3) - 0.05, Wd('L20', 0) - 0.05, (t) => {
  let s = fundoLiso('#2a2840');
  const tc = Wd('L19', 4);
  const k = pop(t, Wd('L19', 3), 0.25), enche = E.out(prog(t, tc, tc + 0.7));
  s += G(R(-470, -170, 940, 340, 40, '#fffdf6', W) + coracao(-380, -70, 1.2, '#ff4d6d', 10) + T(-320, -40, 'NAMORADA', { size: 84, fill: OL, stroke: null, anchor: 'start' }) +
    R(-420, 40, 840, 90, 45, '#f3e3e3', 9) + R(-414, 46, 22 + 806 * 0.5 * enche, 78, 39, '#ff4d6d', 0) + P('M0,30 L0,140', 'none', 6, '#9a96a8', 'stroke-dasharray="10 8"'), 540, 640, k);
  s += G(T(0, 0, `${Math.round(50 * enche)}%`, { size: 300, fam: 'Barlow Condensed', wt: 900, fill: '#ff4d6d', sw: 30 }), 540, 1110, pop(t, tc, 0.3), -4);
  s += adrian({ x: 200, y: 1820, s: 0.55, pijama: true, t, olhos: 'feliz', boca: 'sorriso', bochecha: 0.8, bracos: 'cima' });
  s += rebeca({ x: 880, y: 1820, s: 0.55, glam: true, oculos: 'testa', olhos: 'fechado', boca: 'beijo', bracos: [[[-165, -385], [-270, -300], [-190, -190]], [[165, -385], [200, -520], [80, -600]]] });
  if (t >= tc) { const r = rng(3); for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.4, v = 500 + r() * 600, dt = t - tc, x = 540 + Math.cos(a) * v * dt, y = 1100 + Math.sin(a) * v * dt + 900 * dt * dt; s += R(x, y, 16, 28, 4, ['#ffd84d', '#ff5fa2', '#7ee6ff', '#9be15d'][i % 4], 0, OL, `transform="rotate(${f2(i * 37 + dt * 300)} ${f2(x)} ${f2(y)})"`); } }
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L19', 4), k: 0.08 }] });

// 20. "Ah, os quarenta e sete são por hora, tá?" ----------------------------------------------------------------------------------
plano(Wd('L20', 0) - 0.05, Wd('L21', 0) - 0.05, (t) => {
  let s = fundoLiso('#f3ead7') + R(-300, 1560, 1680, 800, 0, '#d9c9a8', 0) + P('M-300,1560 L1380,1560', 'none', 10);
  const tq = Wd('L20', 2), th = Wd('L20', 7);
  s += rebeca({ x: 400, y: 1660, s: 0.88, glam: true, oculos: 'testa', olhos: 'meio', gx: 0.6, boca: 'malandro',
    bracos: [[[-165, -385], [-270, -300], [-190, -190]], [[165, -385], [250, -460], [250, -560]]], frente: t >= tq ? placaPreco(250, -860, 1.0 * pop(t, tq, 0.25), 4) : '' });
  const caiu = t >= th;
  s += G(adrianCabeca({ pijama: true, olhos: caiu ? 'arregalado' : 'feliz', boca: caiu ? 'grito' : 'sorriso', suor: caiu ? 2 : 0, bochecha: caiu ? 0 : 0.7 }), 860, 1420, 0.62, caiu ? ruido(t * 4, 2) * 6 : 0);
  if (caiu) for (let i = 0; i < 3; i++) s += G(T(0, 0, i === 1 ? '!' : '?', { size: 130, fill: '#ffd84d', sw: 16 }), 760 + i * 90, 1170 - (i % 2) * 40, pop(t, th + i * 0.06, 0.2), -12 + i * 12);
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L20', 2), k: 0.05 }, { t: Wd('L20', 7), k: 0.09 }], shake: [[Wd('L20', 7), Wd('L20', 7) + 0.5, 18]] });

// 21a. "A ceia dura seis horas." ---------------------------------------------------------------------------------------------------
plano(Wd('L21', 0) - 0.05, Wd('L21', 5) - 0.05, (t) => {
  let s = salaNatal(t) + mesaCeia(540, 1420, 0.95, t);
  const ts = Wd('L21', 3);
  const arco = E.out(prog(t, ts, ts + 0.5));
  let rel = relogio(0, 0, 1, 0, 0);
  if (arco > 0) {
    const a1 = Math.PI * arco; // de 6h até 12h (meio relógio = 6 horas)
    rel += P(`M0,0 L0,190 A190,190 0 0 1 ${f2(-Math.sin(a1) * 190)},${f2(Math.cos(a1) * 190)} Z`, '#ff4d6d', 0, OL, 'opacity="0.55"');
  }
  s += G(rel, 540, 760, 1.15 * pop(t, Wd('L21', 0), 0.3));
  if (t >= ts) s += G(R(-230, -62, 460, 124, 30, '#fffdf6', W) + T(0, 30, '6 HORAS', { size: 84, fam: 'Barlow Condensed', wt: 900, fill: COR.verm, stroke: null }), 540, 1110, pop(t, ts, 0.22), -3);
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L21', 3), k: 0.06 }] });

// 21b. "Faltam duzentos e trinta e cinco reais." — a conta ------------------------------------------------------------------------
plano(Wd('L21', 5) - 0.05, Wd('L22', 0) - 0.05, (t) => {
  let s = fundoLiso('#2a2840');
  const k = prog(t, Wd('L21', 5) - 0.05, Wd('L21', 7));
  s += recibo(470, 440, 0.82, E.io(k), t);
  s += adrian({ x: 870, y: 1820, s: 0.58, pijama: true, t, olhos: 'preocupado', boca: 'triste', bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [250, -330], [120, -330]]],
    frente: carteiraVazia(120, -360, 0.6, t) });
  return s;
}, { cam: { k0: 1.0, k1: 1.06, fy: 800 }, punch: [{ t: Wd('L21', 6), k: 0.07 }] });

// 22. Escolha do público (cartão final) -----------------------------------------------------------------------------------------
function cartaoOpcao(x, y, w, h, titulo, sub, cor, desenho, k = 1, destaque = 0) {
  let c = R(-w / 2 + 8, -h / 2 + 12, w, h, 34, 'rgba(10,8,20,0.35)', 0) + R(-w / 2, -h / 2, w, h, 34, cor, W);
  c += `<clipPath id="cc${Math.round(x)}"><rect x="${-w / 2 + 6}" y="${-h / 2 + 6}" width="${w - 12}" height="${h - 220}" rx="30"/></clipPath><g clip-path="url(#cc${Math.round(x)})">${desenho}</g>`;
  c += R(-w / 2, h / 2 - 220, w, 220, 0, '#fffdf6', 0) + R(-w / 2, -h / 2, w, h, 34, 'none', W) + P(`M${-w / 2},${h / 2 - 220} L${w / 2},${h / 2 - 220}`, 'none', W);
  c += T(0, h / 2 - 130, titulo, { size: 86, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null });
  c += sub.map((l, i) => T(0, h / 2 - 70 + i * 40, l, { size: 32, fill: '#4a4760', stroke: null, wt: 700 })).join('');
  if (destaque > 0) c += R(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 44, 'none', 12, COR.lima, `opacity="${f2(destaque)}"`);
  return G(c, x, y, k * (1 + 0.06 * destaque));
}
function desenhoEspada(t) {
  return R(-300, -400, 600, 800, 0, '#1a2150', 0) + estrelas(8, 16, [-240, -330, 480, 300], t) +
    adrian({ x: -10, y: 340, s: 0.56, pijama: true, t, olhos: 'preocupado', boca: 'triste', bracos: ABRACO_ESPADA, atras: espada({ x: 170, y: -190, s: 1.0, r: 20, brilho: 0.9 }), frente: lagrimasAdrian(0.8) }) +
    G(R(-90, -30, 180, 60, 12, '#ffd84d', 6) + T(0, 16, 'R$ 235', { size: 40, fill: OL, stroke: null, fam: 'Barlow Condensed', wt: 900 }), 120, -180, 1, 12);
}
function desenhoEmprego(t) {
  return R(-300, -400, 600, 800, 0, '#2a2a33', 0) + `<ellipse cx="0" cy="-120" rx="230" ry="260" fill="url(#gLuz)" opacity="0.5"/>` + carteiraTrabalho(0, -130, 0.75, -6) +
    G(adrianCabeca({ pijama: true, olhos: 'pequeno', gx: 0, gy: -0.6, boca: 'nervoso', suor: 2 }), 0, 260, 0.62);
}
function telaEscolha(t, dV, dA) {
  let s = R(-300, -300, 1680, 2520, 0, '#8e65d0', 0) + raios(540, 1000, 20, '#8e65d0', '#9b75da', t * 0.15);
  s += G(R(-420, -60, 840, 120, 60, OL, 0) + T(0, 26, 'VOCÊ ESCOLHE O DIA 3', { size: 64, fill: '#fff', stroke: null }), 540, 420, 1, -1);
  s += cartaoOpcao(285, 880, 470, 700, 'ESPADA', ['vender o único', 'amor da vida dele'], '#6fb3d9', desenhoEspada(t), 1, dV);
  s += cartaoOpcao(795, 880, 470, 700, 'EMPREGO', ['palavra que ele', 'nunca falou'], '#ea995c', desenhoEmprego(t), 1, dA);
  s += G(R(-330, -48, 660, 96, 48, '#fffdf6', 8) + T(0, 18, 'COMENTE UMA PALAVRA', { size: 46, fill: OL, stroke: null }), 540, 1320, 1 + 0.05 * Math.sin(t * 6));
  return s;
}
plano(Wd('L22', 0) - 0.05, Wd('L23', 0) - 0.05, (t) => {
  const dV = t >= Wd('L22', 8) && t < Wd('L22', 10) ? 1 : 0, dA = t >= Wd('L22', 10) ? 1 : 0;
  return telaEscolha(t, dV, dA);
}, { cam: { k0: 1.0, k1: 1.03 }, flash: true, punch: [{ t: Wd('L22', 8), k: 0.04 }, { t: Wd('L22', 10), k: 0.04 }], capY: 1560 });

// 23. "Espada: vender o único amor verdadeiro dele." --------------------------------------------------------------------------
plano(Wd('L23', 0) - 0.05, Wd('L24', 0) - 0.05, (t) => {
  let s = R(-300, -300, 1680, 2520, 0, 'url(#gNoite)', 0) + estrelas(31, 70, [0, 300, 1080, 1100], t) + C(250, 560, 110, '#f4e7b5', 0) + C(220, 540, 26, '#e8d79a', 0);
  s += P('M-100,1500 L-100,1240 L60,1100 L220,1240 L220,1500 Z M820,1500 L820,1000 L900,900 L980,1000 L980,1500 Z', '#0d1028', 0);
  const tv = Wd('L23', 1);
  s += adrian({ x: 500, y: 1660, s: 1.0, pijama: true, t, olhos: 'preocupado', boca: 'triste', inclina: 10, bracos: ABRACO_ESPADA,
    atras: espada({ x: 170, y: -190, s: 1.05, r: 20, brilho: 0.8 + 0.1 * Math.sin(t * 6) }) +
      (t >= tv ? G(R(-130, -46, 260, 92, 16, '#ffd84d', 7) + C(-100, 0, 10, '#fff', 4) + T(14, 20, 'À VENDA', { size: 46, fill: OL, stroke: null, fam: 'Barlow Condensed', wt: 900 }), 330, -520, pop(t, tv, 0.22), 14) : ''),
    frente: lagrimasAdrian(prog(t, Wd('L23', 0), Wd('L23', 0) + 1.5)) });
  if (t >= Wd('L23', 4)) for (let i = 0; i < 5; i++) { const ph = (t * 0.6 + i / 5) % 1; s += op(G(coracao(0, 0, 0.7, '#ff4d6d', 8) + P('M-6,-30 L6,-8 L-6,8 L4,28', 'none', 6), 380 + i * 80, 960 - ph * 420), Math.min(1, (1 - ph) * 2)); }
  return s;
}, { cam: { k0: 1.0, k1: 1.08, fy: 850 }, punch: [{ t: Wd('L23', 1), k: 0.05 }, { t: Wd('L23', 4), k: 0.05 }] });

// 24. "Ou emprego: palavra que ele nunca falou em voz alta." — terror ---------------------------------------------------------
plano(Wd('L24', 0) - 0.05, Wd('L25', 0) - 0.05, (t) => {
  const te = Wd('L24', 1);
  let s = fundoLiso('#0c0a14');
  const raio = t >= te && t < te + 0.12 ? 1 : t >= te + 0.22 && t < te + 0.3 ? 0.7 : 0;
  s += `<ellipse cx="540" cy="760" rx="420" ry="460" fill="#ff3b3b" opacity="${f2(0.12 + 0.06 * Math.sin(t * 7))}"/>`;
  s += carteiraTrabalho(540, 760, 1.25 * (0.85 + 0.15 * pop(t, te, 0.3)), Math.sin(t * 3) * 3);
  for (let i = 0; i < 6; i++) s += op(T(540 + Math.sin(i * 2.1) * 360, 520 + i * 120, 'EMPREGO', { size: 40 + i * 4, fill: '#ff6b6b', stroke: null, wt: 800 }), (0.12 + 0.1 * Math.sin(t * 5 + i)) * prog(t, te, te + 0.4));
  // Adrian escondido no cobertor
  s += P('M200,1920 L200,1650 C200,1460 880,1460 880,1650 L880,1920 Z', '#3d5bd1', W);
  s += G(adrianCabeca({ pijama: true, olhos: 'pequeno', gx: 0, gy: -0.7, boca: 'nervoso', suor: 2 }), 540, 1470, 0.6, ruido(t * 6, 2) * 4);
  s += P('M160,1700 C160,1500 920,1500 920,1700 L920,1920 L160,1920 Z', '#3d5bd1', W);
  if (t >= Wd('L24', 5)) s += G(etiqueta(0, 0, 'PALAVRA PROIBIDA', { size: 50, bg: '#ff6b6b' }), 540, 430, pop(t, Wd('L24', 5), 0.2), -3);
  if (raio) s += `<rect x="-300" y="-300" width="1680" height="2520" fill="#ffffff" opacity="${raio * 0.8}"/>`;
  return s;
}, { cam: { k0: 1.0, k1: 1.08 }, punch: [{ t: Wd('L24', 1), k: 0.08 }], shake: [[Wd('L24', 1), Wd('L24', 1) + 0.5, 16]] });

// 25. "A mais comentada decide o dia três." ------------------------------------------------------------------------------------
plano(Wd('L25', 0) - 0.05, Wd('L26', 0) - 0.1, (t) => {
  let s = telaEscolha(t, 0.5 + 0.5 * Math.sin(t * 8), 0.5 + 0.5 * Math.sin(t * 8 + Math.PI));
  s += G(R(-380, -56, 760, 112, 56, '#ffd84d', 8) + T(0, 20, 'A MAIS COMENTADA GANHA', { size: 50, fill: OL, stroke: null }), 540, 1450, pop(t, Wd('L25', 2), 0.25), 2);
  return s;
}, { cam: { k0: 1.03, k1: 1.0 }, capY: 1640 });

// 26a. "Ah, e o meu ex vai na ceia." ------------------------------------------------------------------------------------------
function fotoEx(t, revela) {
  // foto no celular dela: o ex com um adesivo de coração partido em cima do rosto (que cai no "primo")
  return (sw, sh) => {
    let c = R(0, 0, sw, sh, 0, '#f6d3df', 0) + T(sw / 2, 90, 'meu ex', { size: 44, fill: OL, stroke: null }) + G(kleberCabeca({}), sw / 2, 520, 0.95);
    const cai = E.in(clamp(revela));
    if (cai < 1) c += G(coracao(0, 0, 3.4, '#ff4d6d', 14) + P('M-10,-90 L14,-30 L-10,10 L12,80', 'none', 14), sw / 2 + 40 * cai, 500 + 900 * cai, 1, 30 * cai);
    return c;
  };
}
plano(Wd('L26', 0) - 0.1, Wd('L26', 8) - 0.05, (t) => {
  let s = salaNatal(t);
  s += rebeca({ x: 330, y: 1700, s: 0.85, glam: true, oculos: 'testa', olhos: 'meio', gx: 0.7, boca: 'malandro', bracos: POSE_CELULAR_REB });
  s += celular(760, 830, 460, 760, fotoEx(t, 0), { r: 6 });
  if (t >= Wd('L26', 4)) s += G(etiqueta(0, 0, 'O EX DELA', { size: 50, bg: '#ff9cba', seta: [120, 120] }), 640, 470, pop(t, Wd('L26', 4), 0.2), -3);
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L26', 4), k: 0.05 }] });

// 26b. "É seu primo." — o Kléber ---------------------------------------------------------------------------------------------
plano(Wd('L26', 8) - 0.05, Wd('L27', 0) - 0.04, (t) => {
  let s = raios(540, 1000, 18, '#f28b39', '#f7a35a', t * 0.3);
  const tp = Wd('L26', 10);
  const flex = [[[-165, -385], [-300, -400], [-280, -560]], [[165, -385], [300, -400], [280, -560]]];
  s += kleber({ x: 540, y: 1720, s: 0.98, bracos: flex });
  for (let i = 0; i < 6; i++) s += op(brilho(300 + i * 90, 800 + Math.sin(t * 5 + i) * 60, 16, '#fff'), 0.6 + 0.4 * Math.sin(t * 9 + i));
  if (t >= tp - 0.05) s += G(etiqueta(0, 0, 'PRIMO KLÉBER', { size: 62, bg: '#fff8e7' }) + T(0, 94, 'confirmado na ceia', { size: 38 }), 540, 520, pop(t, tp - 0.05, 0.22), -3);
  return s;
}, { cam: { k0: 1.1, k1: 1.0 }, flash: true, punch: [{ t: Wd('L26', 10), k: 0.07 }] });

// 27. "O Kléber?!" — corte seco no fim -----------------------------------------------------------------------------------------
plano(Wd('L27', 0) - 0.04, TL.dur + 1, (t) => {
  let s = raios(540, 900, 20, '#d6334a', '#e8505e', t * 0.6);
  s += G(adrianCabeca({ pijama: true, olhos: 'arregalado', boca: 'grito', suor: 2 }), 540, 950, 1.75 + 0.15 * pop(t, Wd('L27', 1), 0.2), ruido(t * 3, 4) * 5);
  s += G(R(-150, -170, 300, 340, 14, '#fff', W) + `<clipPath id="kfoto"><rect x="-130" y="-150" width="260" height="250"/></clipPath><g clip-path="url(#kfoto)">${R(-130, -150, 260, 250, 0, '#f7a35a', 0)}${G(kleberCabeca({}), 0, 0, 0.5)}</g>` +
    T(0, 140, 'KLÉBER', { size: 38, fill: OL, stroke: null }), 860, 520, pop(t, Wd('L27', 1), 0.2), 12);
  return s;
}, { cam: { k0: 1.0, k1: 1.0 }, flash: true, punch: [{ t: Wd('L27', 0), k: 0.06 }, { t: Wd('L27', 1), k: 0.08 }], shake: [[Wd('L27', 0), TL.dur + 1, 18]] });

// --------------------------------------------------------------------------------------------
// Efeitos sonoros (lidos por tools/exportar_sfx.js -> build/sfx.json -> tools/make_audio.py)
window.SFX = (() => {
  const s = [];
  const add = (t, tipo, g = 1) => s.push({ t: Math.max(0, +t.toFixed(3)), tipo, g });
  for (const sh of SHOTS) if (sh.a > 0.05) add(sh.a, sh.flash ? 'whoosh_forte' : 'whoosh', sh.flash ? 0.9 : 0.45);
  add(0.02, 'pop', 0.6);
  add(Wd('L01', 7), 'moedas', 0.9); add(Wd('L01', 7) + 0.05, 'brilho', 0.6);
  for (let i = 0; i < 14; i++) add(Wd('L02', 0) + i * 0.045, 'copo', 0.35);
  add(Wd('L02', 1), 'moedas', 1);
  for (let i = 0; i < 7; i++) add(Wd('L03', 0) + i * 0.17, 'notificacao', 0.45);
  add(Wd('L03', 2), 'carimbo', 1); add(Wd('L03', 2) + 0.02, 'confete', 0.8);
  [Wd('L04', 0), Wd('L05', 0), Wd('L06', 0)].forEach((x) => add(x + 0.07, 'claquete', 1));
  add(Wd('L04', 3), 'caixa', 0.7);
  add(Wd('L04', 9), 'erro', 1); add(Wd('L04', 9) + 0.05, 'carimbo', 0.9);
  add(Wd('L05', 3), 'caixa', 0.6);
  add(Wd('L05', 6), 'pop', 0.7); add(Wd('L05', 8) - 0.2, 'piu', 0.9);
  add(Wd('L06', 3), 'caixa', 1);
  add(Wd('L06', 6), 'brilho', 0.9); add(Wd('L06', 6) + 0.05, 'moedas', 0.8);
  add(Wd('L07', 4), 'campainha', 1);
  add(Wd('L07', 5), 'porta', 0.9);
  add(Wd('L07', 5) + 0.3, 'rufar', 0.8);
  add(Wd('L08', 0), 'boom', 1);
  add(Wd('L09', 0), 'brilho', 0.9); add(Wd('L09', 2), 'pop', 0.7);
  add(Wd('L10', 3), 'carimbo', 0.6); add(Wd('L10', 7), 'pop', 0.7); add(Wd('L10', 8), 'carimbo', 1);
  add(Wd('L11', 1), 'pop', 0.7); add(Wd('L11', 2), 'papel', 0.9);
  for (let i = 0; i < 4; i++) add(Wd('L11', 4) + i * 0.14, 'tique', 0.6);
  add(Wd('L12', 0), 'beijo', 0.6); add(Wd('L12', 2), 'zap', 1);
  add(Wd('L12', 5), 'whoosh', 0.5); add(Wd('L12', 7) + 0.45, 'porta_fecha', 0.9);
  add(Wd('L13', 3), 'pop', 0.7); add(Wd('L13', 5), 'pop', 0.8); add(Wd('L13', 9), 'agua', 0.9);
  add(Wd('L14', 0), 'toque_celular', 1);
  add(Wd('L14', 4), 'ding', 0.6); add(Wd('L14', 6), 'carimbo', 1);
  add(Wd('L15', 0), 'beijo', 0.9); add(Wd('L15', 1) + 0.1, 'beijo', 0.7); add(Wd('L15', 2), 'pop', 0.6);
  add(Wd('L16', 5), 'scratch', 0.6);
  add(Wd('L17', 3), 'agua', 0.7); add(Wd('L17', 4), 'carimbo', 1);
  for (let i = 0; i < 6; i++) add(Wd('L18', 3) + i * 0.07, 'pop', 0.35);
  add(Wd('L18', 6), 'carimbo', 1); add(Wd('L18', 6) + 0.02, 'brilho', 0.7);
  add(Wd('L19', 1), 'pop', 0.8);
  add(Wd('L19', 4), 'subida', 0.9); add(Wd('L19', 4) + 0.6, 'confete', 0.8);
  add(Wd('L20', 2), 'pop', 0.8);
  add(Wd('L20', 7), 'scratch', 1);
  add(Wd('L21', 3), 'tique_relogio', 0.8); add(Wd('L21', 3) + 0.25, 'tique_relogio', 0.8);
  add(Wd('L21', 5) - 0.05, 'impressora', 0.9);
  add(Wd('L21', 7) + 0.1, 'erro', 0.6);
  add(Wd('L22', 8), 'ding', 0.6); add(Wd('L22', 10), 'ding', 0.6);
  add(Wd('L23', 1), 'carimbo', 0.6); add(Wd('L23', 4), 'brilho', 0.6);
  add(Wd('L24', 1), 'trovao', 1);
  add(Wd('L24', 5), 'pop', 0.6);
  add(Wd('L25', 2), 'pop', 0.7);
  add(Wd('L26', 4), 'ding', 0.6);
  add(Wd('L26', 8) - 0.05, 'boom', 0.8);
  add(Wd('L26', 10), 'brilho', 0.7);
  [0, 1].forEach((i) => add(Wd('L27', i), 'impacto', 0.9));
  return s.sort((a, b) => a.t - b.t);
})();
