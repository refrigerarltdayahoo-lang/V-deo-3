// Planos do episódio, presos às palavras da narração (Wd = início da palavra i da fala).
const FALA = {};
for (const f of TL.falas) FALA[f.id] = f;
const Fa = (id) => FALA[id];
const Wd = (id, i) => { const p = FALA[id].palavras; return p[i < 0 ? p.length + i : i].t0; };
const centro = (b) => (inner) => G(inner, b.w / 2, -b.h / 2); // balão "dir" centrado na origem
const centroE = (b) => (inner) => G(inner, -b.w / 2, -b.h / 2); // balão "esq"

// telas de conversa reutilizadas -------------------------------------------------------------
function telaFamilia(t, sw, sh, extra = '') {
  return cabecalho(sw, 'Família', '43 participantes', 'GRUPO') + extra + barraMsg(sw, sh);
}
function cenaPuloFundo(c1, c2, t, cx = 540, cy = 900) { return raios(cx, cy, 18, c1, c2, t * 0.25); }

// --------------------------------------------------------------------------------------------
const SHOTS = [];
const ABRACO_ESPADA = [[[-165, -385], [-120, -250], [140, -300]], [[165, -385], [250, -250], [190, -360]]];
const plano = (a, b, draw, o = {}) => SHOTS.push({ a, b, draw, ...o });

// 1. Gancho: a mentira já na tela ------------------------------------------------------------
plano(0, Wd('L02', 0), (t) => {
  let s = quartoNoite(t);
  const susto = t >= Wd('L01', 5);
  s += adrian({ x: 540, y: 1600, s: 1.08, pijama: true, bracos: 'celular', t, olhos: susto ? 'arregalado' : 'meio', boca: susto ? 'o' : 'malandro', gy: susto ? 0 : 0.6,
    frente: R(-74, -408, 148, 220, 20, '#1c1a24', 8) + C(-30, -380, 6, '#555', 0) });
  s += EL(540, 1600 - 600 * 1.08 + 60, 320, 280, 'url(#gTela)', 0, OL, 'opacity="0.32"');
  const b = balao(0, 0, ['tô namorando, sim'], { lado: 'dir', size: 70, ticks: true, lido: true, hora: '03:12' });
  s += G(centro(b)(b.svg), 540, 480, 1 + 0.06 * Math.sin(Math.min(1, t / 0.4) * Math.PI), -2);
  const n = Math.round(lerp(1, 43, E.out(prog(t, 0.3, 1.55))));
  s += G(R(-200, -40, 400, 80, 40, '#1f6f6a', 7) + iconeOlho(-140, 0, 0.8) + T(20, 15, `LIDA POR ${n}`, { size: 38, stroke: null }), 540, 640, pop(t, 0.28, 0.25));
  return s;
}, { cam: { k0: 1.0, k1: 1.07, fy: 900 }, punch: [{ t: Wd('L01', 5), k: 0.08 }] });

// 2. "Apaga! Apaga! Apaga!" -----------------------------------------------------------------
plano(Wd('L02', 0), Wd('L03', 0) - 0.05, (t) => {
  const ap = [Wd('L02', 0), Wd('L02', 1), Wd('L02', 2)];
  const tarde = ap[2] + 0.42;
  let s = fundoLiso('#141a3f') + linhasVel(540, 900, 40, 3, '#2a3a8a', 0.8, t);
  s += celular(540, 800, 820, 1000, (sw, sh) => {
    let c = telaFamilia(t, sw, sh);
    const b = balao(sw - 34, 300, ['tô namorando, sim'], { lado: 'dir', size: 54, ticks: true, lido: true });
    c += R(0, 284, sw, b.h + 34, 0, 'rgba(31,111,106,0.18)', 0) + b.svg;
    // menu de apagar
    c += R(sw - 520, 520, 486, 250, 26, '#fff', 6) + T(sw - 480, 600, 'Apagar para mim', { size: 40, fill: OL, stroke: null, anchor: 'start', wt: 600 }) +
      R(sw - 506, 646, 458, 96, 18, ap.some((x) => t >= x && t < x + 0.18) ? '#ffd6dc' : '#fff', 0) +
      T(sw - 480, 708, 'Apagar para todos', { size: 40, fill: COR.verm, stroke: null, anchor: 'start', wt: 800 });
    if (t >= tarde) {
      const k = pop(t, tarde, 0.3);
      c += G(R(-330, -150, 660, 300, 30, '#fff', 8) + R(-330, -150, 660, 90, 30, COR.verm, 0) + R(-330, -100, 660, 40, 0, COR.verm, 0) + R(-330, -150, 660, 300, 30, 'none', 8) +
        T(0, -88, 'TARDE DEMAIS', { size: 50, stroke: null }) + T(0, 30, '43 pessoas', { size: 52, fill: OL, stroke: null }) + T(0, 96, 'já viram.', { size: 52, fill: OL, stroke: null }), sw / 2, 620, k);
    }
    return c;
  });
  // dedo apertando
  const ultimo = ap.filter((x) => t >= x).pop() || ap[0];
  const aperto = Math.exp(-(t - ultimo) * 9);
  s += mao(925, 1175 + 40 * (1 - aperto), 0.9 - 0.1 * aperto, -22);
  s += G(adrianCabeca({ pijama: true, olhos: 'arregalado', boca: 'grito', suor: 2 }), 540, 1720, 0.95, ruido(t * 4, 2) * 4);
  return s;
}, { cam: { k0: 1.04, k1: 1.0 }, punch: [Wd('L02', 0), Wd('L02', 1), Wd('L02', 2)].map((t) => ({ t, k: 0.05 })),
  shake: [[Wd('L02', 0), Wd('L02', 0) + 0.3, 14], [Wd('L02', 1), Wd('L02', 1) + 0.3, 16], [Wd('L02', 2), Wd('L02', 2) + 0.45, 22]] });

// 3. A tia perguntou pela 40ª vez ------------------------------------------------------------
plano(Wd('L03', 0) - 0.05, Wd('L04', 0) - 0.05, (t) => {
  let s = cenaPuloFundo('#f6b6c8', '#f9c9d6', t);
  s += tia({ x: 250, y: 1660, s: 1.0, boca: 'batom', olhos: 'meio', gx: 0.8, bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [250, -300], [170, -470]]],
    frente: R(120, -560, 100, 170, 16, '#1c1a24', 8) });
  const n = Math.floor(lerp(1, 40.99, prog(t, Wd('L03', 1), Wd('L03', 8))));
  const r = rng(40);
  for (let i = 0; i < n; i++) {
    const x = 450 + r() * 160, y = 380 + r() * 560, rot = (r() - 0.5) * 12;
    const b = balao(0, 0, ['E as namoradinhas,', 'Adrian?'], { size: 42, autor: 'Tia Cleide', corAutor: '#c2185b', hora: ['12/03', '25/06', '02/09', '14/11', '20/12'][i % 5] });
    s += G(b.svg, x, y, i === n - 1 ? 0.9 + 0.1 * pop(t, Wd('L03', 1) + (i / 40) * (Wd('L03', 8) - Wd('L03', 1)), 0.12) : 1, rot);
  }
  if (t >= Wd('L03', 7)) s += G(carimbo(0, 0, 'PERGUNTA Nº 40', COR.verm, 60, -9), 730, 1150, 1.6 - 0.6 * E.out(prog(t, Wd('L03', 7), Wd('L03', 7) + 0.18)));
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L03', 7), k: 0.06 }], shake: [[Wd('L03', 7), Wd('L03', 7) + 0.3, 12]] });

// 4. "E ele respondeu: tô namorando, sim." -----------------------------------------------------
plano(Wd('L04', 0) - 0.05, Wd('L05', 0) - 0.05, (t) => {
  let s = quartoNoite(t);
  const tt = Wd('L04', 3);
  const dy = t < tt - 0.25 ? -900 : lerp(-900, 0, E.out(prog(t, tt - 0.25, tt)));
  s += adrian({ x: 540, y: 1640, s: 1.05, pijama: true, bracos: 'celular', t, olhos: 'meio', boca: 'malandro', gy: 0.6,
    atras: G(oculosEscuros(), 0, -592 + dy, 1, 0), frente: R(-74, -408, 148, 220, 20, '#1c1a24', 8) });
  s += EL(540, 1640 - 630 + 60, 320, 280, 'url(#gTela)', 0, OL, 'opacity="0.3"');
  if (t >= tt) {
    const k = E.out(prog(t, tt, tt + 0.35));
    const b = balao(0, 0, ['tô namorando, sim'], { lado: 'dir', size: 70, ticks: true, lido: t > tt + 0.9, hora: '03:12' });
    s += G(centro(b)(b.svg), 540, lerp(1150, 520, k), lerp(0.3, 1, k), lerp(8, -2, k));
  }
  if (t >= tt + 0.12) s += op(etiqueta(540, 760, 'ENVIADO PRO GRUPO DA FAMÍLIA', { size: 34, bg: '#fff8e7' }), prog(t, tt + 0.12, tt + 0.3));
  return s;
}, { cam: { k0: 1.0, k1: 1.06, fy: 900 }, punch: [{ t: Wd('L04', 3), k: 0.06 }] });

// 5a. "Às três da manhã." --------------------------------------------------------------------
plano(Wd('L05', 0) - 0.05, Wd('L05', 4) - 0.04, (t) => {
  let s = quartoNoite(t, { semCama: true });
  s += relogio(540, 800, 1.35 * (0.7 + 0.3 * pop(t, Wd('L05', 0), 0.3)), 3, 12);
  s += G(R(-200, -70, 400, 140, 26, '#101329', 8) + T(0, 36, '03:12', { size: 104, fam: 'Barlow Condensed', wt: 900, fill: '#ff4d4d', stroke: null }), 540, 1160, pop(t, Wd('L05', 1), 0.25));
  return s;
}, { cam: { k0: 1.08, k1: 1.0 }, punch: [{ t: Wd('L05', 1), k: 0.05 }] });

// 5b. "De pijama de dinossauro." ----------------------------------------------------------------
plano(Wd('L05', 4) - 0.04, Wd('L06', 0) - 0.05, (t) => {
  let s = quartoNoite(t);
  s += adrian({ x: 520, y: 1520, s: 0.98, pijama: true, bracos: 'cintura', t, olhos: 'meio', boca: 'malandro', gx: -0.2 });
  const k = pop(t, Wd('L05', 7) - 0.1, 0.3);
  s += op(G(etiqueta(0, 0, 'PIJAMA DE DINOSSAURO', { size: 44, seta: [-140, 150] }), 600, 420, k), k);
  s += op(G(etiqueta(0, 0, 'TAMANHO: 12 ANOS', { size: 36, bg: '#ffe36b' }), 760, 1230, 1, 6), prog(t, Wd('L05', 7) + 0.25, Wd('L05', 7) + 0.45));
  return s;
}, { cam: { k0: 1.12, k1: 1.0, fy: 820 } });

// 6a. "A mãe viu." -------------------------------------------------------------------------
plano(Wd('L06', 0) - 0.05, Wd('L06', 3) - 0.05, (t) => {
  let s = fundoLiso('#141a3f') + estrelas(9, 40, [0, 300, 1080, 900], t);
  const viu = t >= Wd('L06', 2);
  s += mae({ x: 540, y: 1720, s: 1.08, bracos: 'celular', olhos: viu ? 'arregalado' : 'fechado', boca: viu ? 'o' : 'reto',
    atras: G(R(-150, -52, 300, 70, 30, '#5a4a8a', 8) + EL(-60, -18, 40, 22, '#3a2f60', 0) + EL(60, -18, 40, 22, '#3a2f60', 0), 0, -600 - 170),
    frente: R(-74, -408, 148, 220, 20, '#1c1a24', 8) });
  s += EL(540, 1720 - 648 + 40, 300, 260, 'url(#gTela)', 0, OL, `opacity="${viu ? 0.4 : 0.2}"`);
  if (viu) s += G(iconeOlho(0, 0, 2.2) + T(0, 110, 'VISUALIZOU', { size: 46 }), 540, 470, pop(t, Wd('L06', 2), 0.25));
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 900 }, punch: [{ t: Wd('L06', 2), k: 0.08 }] });

// 6b. "E a mãe respondeu." -----------------------------------------------------------------------
plano(Wd('L06', 3) - 0.05, Wd('L07', 0) - 0.04, (t) => {
  let s = fundoLiso('#1f6f6a');
  s += celular(540, 900, 860, 1100, (sw, sh) => {
    let c = cabecalho(sw, 'Mãe', 'digitando...', 'MAE');
    c += balao(sw - 34, 290, ['tô namorando, sim'], { lado: 'dir', size: 62, ticks: true, lido: true }).svg;
    c += G(digitando(0, 0, t), 40, 520, 1.9);
    return c + barraMsg(sw, sh);
  });

  return s;
}, { cam: { k0: 1.0, k1: 1.08, fy: 700 } });

// 7a. "NAMORANDO?!" ------------------------------------------------------------------------------
plano(Wd('L07', 0) - 0.04, Wd('L07', 1) - 0.04, (t) => {
  let s = cenaPuloFundo('#ff7aa2', '#ff9cba', t);
  s += G(maeCabeca({ olhos: t > Wd('L07', 0) + 0.35 ? 'coracao' : 'arregalado', boca: 'grito' }), 540, 860, 1.55);
  const b = balao(0, 0, ['NAMORANDO?!'], { size: 74, wt: 800, autor: 'Mãe', corAutor: '#7b5ea7', hora: '03:13' });
  s += G(centroE(b)(b.svg), 540, 500, pop(t, Wd('L07', 0), 0.25), -4);
  return s;
}, { cam: { k0: 1.0, k1: 1.08 }, flash: true, shake: [[Wd('L07', 0), Wd('L07', 0) + 0.4, 16]] });

// 7b. "Traz ela na ceia de Natal!" --------------------------------------------------------------
plano(Wd('L07', 1) - 0.04, Wd('L07', 7) - 0.04, (t) => {
  let s = salaNatal(t);
  s += mae({ x: 540, y: 1700, s: 1.0, bracos: 'cima', olhos: 'coracao', boca: 'aberto' });
  const b = balao(0, 0, ['TRAZ ELA NA', 'CEIA DE NATAL!!!'], { size: 66, wt: 800, autor: 'Mãe', corAutor: '#7b5ea7', hora: '03:13' });
  s += G(centroE(b)(b.svg), 540, 590, pop(t, Wd('L07', 1), 0.28), 3);
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L07', 4), k: 0.06 }] });

// 7c. "A família toda quer conhecer!" -------------------------------------------------------------
const REACOES = [['Tio Beto', 'NAMORADAAA'], ['Prima Jéssica', 'quem é???'], ['Vó Nena', 'que benção'], ['Tio Jairo', 'FOTO!!!'],
  ['Dinda Rose', 'traz ela sim'], ['Primo Kauã', 'kkkkkkk duvido'], ['Tia Cleide', 'EU SABIA'], ['Tio Beto', 'vou fazer pavê']];
plano(Wd('L07', 7) - 0.04, Wd('L08', 0) - 0.02, (t) => {
  let s = fundoLiso('#1f6f6a');
  const t0 = Wd('L07', 7), t1 = Fa('L07').t1 + 0.1;
  s += celular(540, 860, 860, 1180, (sw, sh) => {
    let c = '';
    const n = Math.min(REACOES.length, Math.floor(lerp(0, REACOES.length + 0.99, prog(t, t0, t1))));
    let y = 250;
    const items = [];
    for (let i = 0; i < n; i++) {
      const [quem, txt] = REACOES[i];
      const b = balao(30 + (i % 2) * 40, 0, [txt], { size: 46, autor: quem, corAutor: ['#c2185b', '#1565c0', '#6a1b9a', '#2e7d32'][i % 4], hora: '03:13' });
      items.push([b, i]);
    }
    let total = items.reduce((a, [b]) => a + b.h + 18, 0);
    y = Math.min(250, sh - 150 - total);
    for (const [b, i] of items) { c += G(b.svg, 0, y, i === n - 1 ? 0.92 + 0.08 * pop(t, t0 + (i / REACOES.length) * (t1 - t0), 0.12) : 1); y += b.h + 18; }
    return c + cabecalho(sw, 'Família', 'todo mundo digitando...', 'GRUPO') + barraMsg(sw, sh);
  });
  return s;
}, { cam: { k0: 1.0, k1: 1.05 } });

// 8. "A ceia." — reengajamento 1 -----------------------------------------------------------------
plano(Wd('L08', 0) - 0.02, Wd('L09', 0) - 0.05, (t) => {
  let s = salaNatal(t) + `<rect x="-300" y="-300" width="1680" height="2520" fill="#5a0010" opacity="0.35"/>`;
  s += mesaCeia(540, 1300, 1.0, t);
  const k = pop(t, Wd('L08', 1) - 0.05, 0.3);
  s += G(R(-260, -250, 520, 500, 30, '#fff8e7', W) + R(-260, -250, 520, 140, 30, COR.verm, W) + T(0, -160, 'DEZEMBRO', { size: 56, stroke: null }) +
    T(0, 90, '24', { size: 280, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null }) +
    EL(0, 0, 200, 160, 'none', 14, COR.verm, `stroke-dasharray="${f2(1200 * prog(t, Wd('L08', 1), Wd('L08', 1) + 0.4))} 1400"`), 540, 700, 0.6 + 0.4 * k, -4);
  s += G(T(0, 0, `${TL.dias} DIAS?!`, { size: 120, fam: 'Barlow Condensed', wt: 900, fill: '#ffd84d', sw: 22 }), 540, 1100, pop(t, Wd('L08', 1) + 0.12, 0.25), 3);
  return s;
}, { cam: { k0: 1.18, k1: 1.0, ease: 'io' }, flash: true, shake: [[Wd('L08', 1), Wd('L08', 1) + 0.5, 22]] });

// 9. "Agora olha o estado dele." -------------------------------------------------------------------
plano(Wd('L09', 0) - 0.05, Wd('L11', 0) - 0.05, (t) => {
  let s = fundoLiso('#16142a');
  s += P('M380,180 L700,180 L1000,1700 L80,1700 Z', '#fff6c8', 0, OL, 'opacity="0.18"') + EL(540, 1640, 460, 70, '#fff6c8', 0, OL, 'opacity="0.25"');
  s += adrian({ x: 540, y: 1640, s: 1.0, pijama: true, t, olhos: 'normal', gx: 0.6, gy: -0.3, boca: 'o', bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [250, -300], [150, -330]]],
    frente: copo(150, -300, 1.1, 7) });
  const varre = prog(t, Wd('L09', 1), Fa('L09').t1);
  if (varre > 0 && varre < 1) s += R(60, 400 + 1200 * varre, 960, 10, 4, '#9be15d', 0, OL, 'opacity="0.8"');
  s += op(etiqueta(540, 420, 'ANÁLISE DO NAMORADO', { size: 44, bg: '#9be15d' }), prog(t, Wd('L09', 1), Wd('L09', 1) + 0.15));
  return s;
}, { cam: { k0: 1.0, k1: 1.1, fy: 900 } });

// 10. Quarto com mais copo sujo que a cozinha ---------------------------------------------------
plano(Wd('L11', 0) - 0.05, Wd('L12', 0) - 0.05, (t) => {
  let s = quartoNoite(t, { semCama: true, copos: 0 });
  s += R(-200, 1080, 1480, 60, 8, '#8a5a34', W) + R(-180, 1140, 40, 400, 8, '#6b4426', 8) + R(1220, 1140, 40, 400, 8, '#6b4426', 8);
  const r = rng(21);
  const n = Math.floor(lerp(8, 44, prog(t, Wd('L11', 0), Wd('L11', 5))));
  for (let i = 0; i < n; i++) {
    const col = i % 11, lin = Math.floor(i / 11);
    s += copo(-60 + col * 112 + (lin % 2) * 40 + (r() - 0.5) * 20, 1080 - lin * 92, 1.05, i + 3);
  }
  for (let i = 0; i < 6; i++) s += mosca(150 + i * 160, 620 + (i % 3) * 90, t, i * 3);
  s += op(etiqueta(330, 460, `QUARTO: ${n} COPOS`, { size: 46, bg: '#fff8e7', rot: -3 }), prog(t, Wd('L11', 1), Wd('L11', 1) + 0.15));
  const kz = pop(t, Wd('L11', 8) - 0.05, 0.28);
  s += G(R(-200, -170, 400, 340, 26, 'url(#gQuente)', W) + copo(-50, 70, 1.1, 2) + copo(60, 70, 1.1, 5) + R(-200, 110, 400, 60, 0, '#c5784b', 8) +
    T(0, -100, 'COZINHA', { size: 44, stroke: null, fill: OL }) + T(0, 220, '2 COPOS', { size: 52 }), 800, 1290, 0.5 * kz + 0.0001, 4);
  return s;
}, { cam: { k0: 1.06, k1: 1.0, x0: 40, x1: -40 }, punch: [{ t: Wd('L11', 8), k: 0.05 }] });

// 11. A última mulher que falou com ele foi a do GPS -------------------------------------------
plano(Wd('L12', 0) - 0.05, Wd('L13', 0) - 0.05, (t) => {
  let s = fundoLiso('#1d2a5a') + estrelas(12, 30, [0, 300, 1080, 700], t);
  s += celular(380, 820, 600, 920, (sw, sh) => {
    let c = R(0, 0, sw, sh, 0, '#e9eef0', 0);
    for (let i = 0; i < 7; i++) c += R(-40 + i * 120, -40, 60, sh + 80, 0, '#fff', 3, '#cfd6da');
    for (let j = 0; j < 9; j++) c += R(-40, 60 + j * 120, sw + 80, 50, 0, '#fff', 3, '#cfd6da');
    c += R(150, 330, 160, 160, 20, '#bfe3a8', 0) + R(390, 600, 120, 200, 20, '#bfe3a8', 0);
    c += P(`M${sw / 2},${sh - 60} L${sw / 2},560 L${sw - 80},560`, 'none', 34, '#2b7bff') + P(`M${sw / 2 - 30},${sh - 170} l30,-50 l30,50 Z`, '#fff', 6);
    c += R(0, 0, sw, 210, 0, '#1f8f4e', 0) + P('M60,120 L110,120 L110,90 L150,135 L110,180 L110,150 L60,150 Z', '#fff', 0) +
      T(180, 110, 'Em 300 m,', { size: 46, stroke: null, anchor: 'start' }) + T(180, 170, 'vire à direita', { size: 40, stroke: null, anchor: 'start', wt: 600 });
    c += R(40, sh - 170, sw - 80, 100, 30, '#fff', 6) + T(sw / 2, sh - 104, 'Recalculando rota...', { size: 36, fill: OL, stroke: null, wt: 700 });
    return c;
  }, { r: -6 });
  // ondas de voz saindo do celular e corações
  for (let i = 0; i < 3; i++) { const ph = (t * 1.4 + i / 3) % 1; s += P(`M${700 + ph * 120},${600 - ph * 80} q40,60 0,120`, 'none', 10, '#9eeaff', `opacity="${f2(1 - ph)}"`); }
  s += adrian({ x: 820, y: 1720, s: 0.82, pijama: true, t, olhos: 'coracao', boca: 'sorriso', bochecha: 0.8, bracos: [[[-165, -385], [-260, -300], [-330, -420]], [[165, -385], [218, -282], [226, -175]]] });
  for (let i = 0; i < 4; i++) { const ph = (t * 0.8 + i / 4) % 1; s += op(coracao(760 + Math.sin(i * 2 + t * 3) * 60, 900 - ph * 300, 0.7, '#ff4d6d', 8), 1 - ph); }
  if (t >= Wd('L12', 10) - 0.05) s += G(etiqueta(0, 0, 'ÚLTIMA MULHER QUE FALOU COM ELE', { size: 34, bg: '#ffe36b' }), 540, 430, pop(t, Wd('L12', 10) - 0.05, 0.25), -3);
  return s;
}, { cam: { k0: 1.0, k1: 1.07 }, punch: [{ t: Wd('L12', 10), k: 0.07 }] });

// 12. Único relacionamento sério: a espada de madeira (cenário da foto de perfil) ---------------
plano(Wd('L13', 0) - 0.05, Wd('L14', 0) - 0.05, (t) => {
  let s = R(-300, -300, 1680, 2520, 0, 'url(#gNoite)', 0) + estrelas(31, 70, [0, 300, 1080, 1100], t) + C(250, 560, 110, '#f4e7b5', 0) + C(220, 540, 26, '#e8d79a', 0);
  s += P('M-100,1500 L-100,1240 L60,1100 L220,1240 L220,1500 Z M820,1500 L820,1000 L900,900 L980,1000 L980,1500 Z', '#0d1028', 0) + R(140, 1260, 40, 46, 4, '#e2b24e', 0) + R(880, 1060, 40, 46, 4, '#e2b24e', 0);
  const g = 0.7 + 0.3 * pop(t, Wd('L13', 9), 0.4) + 0.08 * Math.sin(t * 6);
  s += adrian({ x: 500, y: 1660, s: 1.0, pijama: true, t, olhos: 'feliz', boca: 'sorriso', bochecha: 0.9, inclina: 10, bracos: ABRACO_ESPADA,
    atras: espada({ x: 170, y: -190, s: 1.05, r: 20, brilho: g }) });
  for (let i = 0; i < 6; i++) { const ph = (t * 0.6 + i / 6) % 1; s += op(coracao(380 + i * 70 + Math.sin(t * 2 + i) * 30, 960 - ph * 520, 0.6 + 0.2 * (i % 2), '#ff4d6d', 8), Math.min(1, (1 - ph) * 2)); }
  for (let i = 0; i < 10; i++) s += op(brilho(560 + Math.sin(i * 7) * 150, 500 + ((i * 97 + t * 80) % 600), 12 + (i % 3) * 6, '#bff4ff'), g * 0.8);
  if (t >= Wd('L13', 3) - 0.05) s += G(etiqueta(0, 0, 'RELACIONAMENTO SÉRIO', { size: 46, bg: '#ff9cba' }) + T(0, 92, 'desde 2019', { size: 36, fill: '#fff' }), 540, 430, pop(t, Wd('L13', 3) - 0.05, 0.25), -2);
  return s;
}, { cam: { k0: 1.0, k1: 1.08, fy: 850 }, punch: [{ t: Wd('L13', 9), k: 0.06 }] });

// 13. Tia: "Manda uma foto de vocês dois juntinhos pra tia ver!" -----------------------------------
plano(Wd('L14', 0) - 0.05, Wd('L15', 0) - 0.05, (t) => {
  let s = cenaPuloFundo('#ffd36b', '#ffe39a', t);
  s += tia({ x: 330, y: 1720, s: 1.05, olhos: 'coracao', boca: 'aberto', bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [300, -470], [330, -620]]],
    frente: camera(330, -680, 0.9) });
  const b = balao(0, 0, ['manda foto de vcs', 'dois JUNTINHOS', 'pra tia ver!!'], { size: 50, autor: 'Tia Cleide', corAutor: '#c2185b', hora: '03:14' });
  s += G(centroE(b)(b.svg), 700, 560, pop(t, Wd('L14', 0), 0.28), 3);
  if (t > Wd('L14', 2)) s += `<rect x="-300" y="-300" width="1680" height="2520" fill="#fff" opacity="${f2(Math.max(0, 0.7 - (t - Wd('L14', 2)) * 4))}"/>`;
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L14', 6), k: 0.06 }] });

// 14. "Juntinhos..." ---------------------------------------------------------------------------
plano(Wd('L15', 0) - 0.05, Wd('L16', 0) - 0.05, (t) => {
  let s = fundoLiso('#10122a') + linhasVel(540, 900, 46, 8, '#26306a', 0.9, t);
  const gx = Math.sin(t * 9) > 0 ? -0.9 : 0.9;
  s += G(adrianCabeca({ pijama: true, olhos: 'pequeno', gx, boca: 'nervoso', suor: 2 }), 540, 900, 1.9);
  return s;
}, { cam: { k0: 1.0, k1: 1.22, fy: 900 } });

// 15a. "Ele pegou o esfregão." -------------------------------------------------------------------
plano(Wd('L16', 0) - 0.05, Wd('L16', 4) - 0.05, (t) => {
  let s = quartoNoite(t, { semCama: true });
  const lev = E.out(prog(t, Wd('L16', 1), Wd('L16', 3) + 0.2));
  s += esfregao({ x: 700, y: 760 - 240 * lev, s: 1.0, r: 4 });
  s += P('M560,1360 L840,1360 L820,1560 L580,1560 Z', '#3d7bd9', W);
  s += adrian({ x: 300, y: 1700, s: 0.95, pijama: true, t, olhos: 'bravo', boca: 'reto', bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [300, -470], [420, -560 + 240 * (1 - lev)]]] });
  s += G(T(0, 0, '!', { size: 200, fill: '#ffd84d', sw: 26 }), 260, 600, pop(t, Wd('L16', 3), 0.2));
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L16', 3), k: 0.06 }] });

// 15b. "Botou a peruca do Carnaval." -------------------------------------------------------------
plano(Wd('L16', 4) - 0.05, Wd('L16', 9) - 0.05, (t) => {
  let s = cenaPuloFundo('#7a4fd0', '#8f66e0', t);
  const tp = Wd('L16', 6), tr = Wd('L16', 8);
  const cai = t < tp - 0.3 ? 0 : E.out(prog(t, tp - 0.3, tp));
  s += esfregao({ x: 540, y: 820, s: 1.35, r: 0 });
  if (t >= tr) {
    const r = rng(5);
    for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, v = 300 + r() * 600, dt = t - tr; s += R(540 + Math.cos(a) * v * dt, 620 + Math.sin(a) * v * dt + 500 * dt * dt, 18, 30, 4, ['#ffd84d', '#ff5fa2', '#7ee6ff', '#9be15d'][i % 4], 0, OL, `transform="rotate(${f2(i * 40 + dt * 300)} ${f2(540 + Math.cos(a) * v * dt)} ${f2(620 + Math.sin(a) * v * dt + 500 * dt * dt)})"`); }
  }
  if (cai > 0) s += peruca(540, lerp(-500, 820 - 270, cai), 1.28, 4);
  if (t >= tr) {
    s += G(rostoEsfregao(), 540, 820 - 150 * 1.35, 1.35 * (0.8 + 0.2 * pop(t, tr, 0.25)), -4);
    s += G(etiqueta(0, 0, 'A NAMORADA', { size: 62, bg: '#ff9cba' }), 540, 1170, pop(t, tr + 0.08, 0.25), -4);
  }
  return s;
}, { cam: { k0: 1.0, k1: 1.05, fy: 800 }, punch: [{ t: Wd('L16', 6), k: 0.06 }, { t: Wd('L16', 8), k: 0.07 }] });

// 15c. "E mandou." — a selfie (fator UAU) ---------------------------------------------------------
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
plano(Wd('L16', 9) - 0.05, Wd('L17', 0) - 0.05, (t, lt) => {
  let s = cenaPuloFundo('#ff7aa2', '#ff9cba', t);
  s += G(selfie(t, Math.max(0, 1 - lt / 0.25)), 540, 800, 1.0, -3);
  if (t >= Wd('L16', 10)) s += G(carimbo(0, 0, 'ENVIADO', COR.verm, 90, -12), 760, 1180, 1.5 - 0.5 * E.out(prog(t, Wd('L16', 10), Wd('L16', 10) + 0.15)));
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, flash: true, punch: [{ t: Wd('L16', 10), k: 0.06 }] });

// 16. Tia: "Adrian... ela é de pano?" ----------------------------------------------------------
plano(Wd('L17', 0) - 0.05, Wd('L18', 0) - 0.05, (t) => {
  let s = fundoLiso('#1f6f6a');
  s += celular(540, 820, 860, 1120, (sw, sh) => {
    let c = cabecalho(sw, 'Família', '43 participantes', 'GRUPO');
    c += G(R(-250, -280, 500, 560, 20, '#d7f7c4', 6) + G(selfie(t), 0, -10, 0.58), sw - 280, 470, 0.85);
    if (t >= Wd('L17', 1) - 0.1) c += G(balao(0, 0, ['Adrian...', 'ela é de pano?'], { size: 54, autor: 'Tia Cleide', corAutor: '#c2185b', hora: '03:15' }).svg, 30, 730, pop(t, Wd('L17', 1) - 0.1, 0.25));
    return c + barraMsg(sw, sh);
  });
  s += G(tiaCabeca({ olhos: 'meio', gx: 0.8, boca: 'reto' }), 180, 1640, 0.8, -6);
  return s;
}, { cam: { k0: 1.0, k1: 1.08, fy: 760 }, punch: [{ t: Wd('L17', 4), k: 0.07 }] });

// 17a. Mãe: "Que moça magrinha." -------------------------------------------------------------------
plano(Wd('L18', 0) - 0.05, Wd('L18', 3) - 0.05, (t) => {
  let s = cozinha();
  s += mae({ x: 540, y: 1720, s: 1.05, bracos: 'celular', olhos: 'preocupado', boca: 'o', frente: R(-74, -408, 148, 220, 20, '#1c1a24', 8) });
  const b = balao(0, 0, ['que moça magrinha.', 'ela come?'], { size: 56, autor: 'Mãe', corAutor: '#7b5ea7', hora: '03:15' });
  s += G(centroE(b)(b.svg), 540, 480, pop(t, Wd('L18', 0), 0.25), -2);
  return s;
}, { cam: { k0: 1.0, k1: 1.05 } });

// 17b. "Ela come?" — a cintura da namorada ----------------------------------------------------------
plano(Wd('L18', 3) - 0.05, Wd('L19', 0) - 0.05, (t) => {
  let s = fundoLiso('#f3ead7');
  s += esfregao({ x: 540, y: 780, s: 1.6, peruca: 1, rosto: 1 });
  const k = pop(t, Wd('L18', 4) - 0.05, 0.25);
  s += G(P('M-200,0 L200,0', 'none', 34, '#ffd84d') + P('M-200,0 L200,0', 'none', 6) + [...Array(9)].map((_, i) => P(`M${-180 + i * 45},-16 L${-180 + i * 45},16`, 'none', 5)).join(''), 540, 1040, k);
  s += op(etiqueta(540, 1170, 'CINTURA: 3 CM', { size: 54, bg: '#fff8e7' }), k);
  return s;
}, { cam: { k0: 1.1, k1: 1.0, fy: 900 }, punch: [{ t: Wd('L18', 4), k: 0.06 }] });

// 18. "E a família toda confirmou." -----------------------------------------------------------------
const CONFIRMA = [['Vó Nena', 'vou!! levo o panetone'], ['Tio Beto', 'confirmado. levo o pavê'], ['Tia Cleide', 'confirmadíssima'], ['Primo Kauã', 'quero ver essa namorada kkkk'],
  ['Tio Jairo', 'vou e levo o violão'], ['Dinda Rose', 'CONFIRMADA'], ['Prima Jéssica', 'vou levar meu noivo tb'], ['Tio Zé', 'confirmado']];
plano(Wd('L19', 0) - 0.05, Wd('L20', 0) - 0.05, (t) => {
  let s = salaNatal(t);
  const t0 = Wd('L19', 0), t1 = Fa('L19').t1;
  s += celular(540, 820, 860, 1120, (sw, sh) => {
    let c = '';
    const n = Math.min(CONFIRMA.length, Math.floor(lerp(1, CONFIRMA.length + 0.99, prog(t, t0, t1))));
    const items = [];
    for (let i = 0; i < n; i++) items.push([balao(30, 0, [CONFIRMA[i][1]], { size: 44, autor: CONFIRMA[i][0], corAutor: ['#c2185b', '#1565c0', '#6a1b9a', '#2e7d32'][i % 4], hora: '03:16' }), i]);
    const total = items.reduce((a, [b]) => a + b.h + 16, 0);
    let y = Math.min(250, sh - 150 - total);
    for (const [b, i] of items) { c += G(b.svg + T(b.w + 70, b.h / 2 + 20, '✔', { size: 54, fill: '#2e7d32', stroke: null }), 0, y); y += b.h + 16; }
    return c + cabecalho(sw, 'CEIA 2026', '43 participantes', 'FAMILIA', COR.verm) + barraMsg(sw, sh);
  });
  if (t >= Wd('L19', 4)) s += G(carimbo(0, 0, '43 CONFIRMADOS', '#2e7d32', 70, -8), 540, 1180, 1.5 - 0.5 * E.out(prog(t, Wd('L19', 4), Wd('L19', 4) + 0.15)));
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L19', 4), k: 0.06 }] });

// 19. "Quarenta e três parentes. Quarenta e três perguntas." -------------------------------------------
const PERGUNTAS = ['ela trabalha?', 'é de onde?', 'quando casa?', 'cadê a foto?', 'ela fala?', 'é de família?'];
plano(Wd('L20', 0) - 0.05, Wd('L21', 0) - 0.05, (t) => {
  let s = salaNatal(t) + `<rect x="-300" y="-300" width="1680" height="2520" fill="#2a0a10" opacity="0.35"/>`;
  const linhas = [7, 7, 7, 7, 7, 8];
  const tA = Wd('L20', 0), tB = Wd('L20', 3), tP = Wd('L20', 4), tQ = Fa('L20').t1;
  let i = 0;
  linhas.forEach((n, row) => {
    for (let c = 0; c < n; c++) {
      const x = 540 + (c - (n - 1) / 2) * (n === 8 ? 124 : 140), y = 450 + row * 150;
      const ti = tA + (i / 43) * (tB - tA + 0.2), k = pop(t, ti, 0.2);
      const pergunta = t >= tP + (i / 43) * (tQ - tP);
      if (k > 0) s += parente(i + 1, { x, y, s: 0.36 * k, olhos: pergunta ? 'arregalado' : 'normal', boca: pergunta ? 'o' : undefined });
      if (pergunta) s += G(C(0, 0, 30, '#fff', 6) + T(0, 17, '?', { size: 46, fill: COR.verm, stroke: null }), x + 52, y - 64, pop(t, tP + (i / 43) * (tQ - tP), 0.18));
      i++;
    }
  });
  if (t >= tP) {
    const pos = [[70, 400, -4], [610, 470, 5], [130, 690, 3], [660, 760, -5], [80, 960, -3], [600, 1030, 4]];
    PERGUNTAS.forEach((q, j) => { const tj = tP + 0.1 + j * 0.12; if (t >= tj) s += G(balao(0, 0, [q], { size: 48, hora: '03:17' }).svg, pos[j][0], pos[j][1], pop(t, tj, 0.2), pos[j][2]); });
  }
  const lab = t < tP ? `${Math.min(43, Math.floor(lerp(1, 43.99, prog(t, tA, tB + 0.2))))} PARENTES` : '43 PERGUNTAS';
  s += G(etiqueta(0, 0, lab, { size: 60, bg: t < tP ? '#fff8e7' : '#ffd84d' }), 540, 1240, t < tP ? 1 : 1 + 0.15 * soco(t, tP, 0.3), -2);
  return s;
}, { cam: { k0: 1.0, k1: 1.05 }, punch: [{ t: Wd('L20', 4), k: 0.06 }], capY: 1420 });

// 20a. "Faltam dezenove dias." ------------------------------------------------------------------------
plano(Wd('L21', 0) - 0.05, Wd('L21', 3) - 0.05, (t) => {
  let s = fundoLiso('#f3ead7');
  let cal = R(-420, -420, 840, 840, 30, '#fff8e7', W) + R(-420, -420, 840, 150, 30, COR.verm, W) + T(0, -320, 'DEZEMBRO 2026', { size: 60, stroke: null });
  let hl = '';
  for (let d = 1; d <= 31; d++) {
    const col = (d + 1) % 7, row = Math.floor((d + 1) / 7);
    const x = -360 + col * 120, y = -200 + row * 120;
    cal += T(x, y + 22, String(d), { size: 52, fam: 'Barlow Condensed', wt: 800, fill: d === 24 ? COR.verm : OL, stroke: null });
    if (d <= 5) cal += P(`M${x - 34},${y - 30} L${x + 34},${y + 34} M${x + 34},${y - 30} L${x - 34},${y + 34}`, 'none', 8, COR.verm);
    if (d >= 6 && d <= 24) { const td = Wd('L21', 0) + ((d - 6) / 18) * (Wd('L21', 2) - Wd('L21', 0)); if (t >= td) hl += R(x - 52, y - 44, 104, 96, 16, '#ffd84d', 0, OL, `opacity="${f2(0.85 * pop(t, td, 0.15))}"`); }
    if (d === 24) cal += C(x, y + 4, 50, 'none', 9, COR.verm);
  }
  cal = cal.replace('<!--HL-->', '');
  const cab = R(-420, -420, 840, 840, 30, '#fff8e7', W) + R(-420, -420, 840, 150, 30, COR.verm, W) + T(0, -320, 'DEZEMBRO 2026', { size: 60, stroke: null });
  s += G(cab + hl + cal.slice(cab.length), 540, 820, 0.9 + 0.1 * pop(t, Wd('L21', 0), 0.25), -2);
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L21', 1), k: 0.07 }] });

// 20b. "Namorada: zero por cento." -----------------------------------------------------------------------
plano(Wd('L21', 3) - 0.05, Wd('L22', 0) - 0.05, (t) => {
  let s = fundoLiso('#2a2840');
  const k = pop(t, Wd('L21', 3), 0.25);
  s += G(R(-470, -170, 940, 340, 40, '#fffdf6', W) + coracao(-380, -70, 1.2, '#ff4d6d', 10) + T(-320, -40, 'NAMORADA', { size: 84, fill: OL, stroke: null, anchor: 'start' }) +
    R(-420, 40, 840, 90, 45, '#f3e3e3', 9) + R(-414, 46, 22, 78, 39, COR.verm, 0), 540, 640, k);
  const z = pop(t, Wd('L21', 4), 0.3);
  s += G(T(0, 0, '0%', { size: 300, fam: 'Barlow Condensed', wt: 900, fill: COR.verm, sw: 30 }), 540, 1100, z, -4);
  s += adrian({ x: 860, y: 1760, s: 0.6, pijama: true, t, olhos: 'preocupado', boca: 'triste' });
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L21', 4), k: 0.1 }], shake: [[Wd('L21', 4), Wd('L21', 4) + 0.5, 20]] });

// 21. Escolha do público (cartão final) ---------------------------------------------------------------
function cartaoOpcao(x, y, w, h, titulo, sub, cor, desenho, k = 1, destaque = 0) {
  let c = R(-w / 2 + 8, -h / 2 + 12, w, h, 34, 'rgba(10,8,20,0.35)', 0) + R(-w / 2, -h / 2, w, h, 34, cor, W);
  c += `<clipPath id="cc${Math.round(x)}"><rect x="${-w / 2 + 6}" y="${-h / 2 + 6}" width="${w - 12}" height="${h - 220}" rx="30"/></clipPath><g clip-path="url(#cc${Math.round(x)})">${desenho}</g>`;
  c += R(-w / 2, h / 2 - 220, w, 220, 0, '#fffdf6', 0) + R(-w / 2, -h / 2, w, h, 34, 'none', W) + P(`M${-w / 2},${h / 2 - 220} L${w / 2},${h / 2 - 220}`, 'none', W);
  c += T(0, h / 2 - 130, titulo, { size: 86, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null });
  c += sub.map((l, i) => T(0, h / 2 - 70 + i * 40, l, { size: 32, fill: '#4a4760', stroke: null, wt: 700 })).join('');
  if (destaque > 0) c += R(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 44, 'none', 12, COR.lima, `opacity="${f2(destaque)}"`);
  return G(c, x, y, k * (1 + 0.06 * destaque));
}
function desenhoVizinha(t) { return R(-300, -400, 600, 800, 0, '#6fb3d9', 0) + porta(130, 140, 0.62, '302') + vizinha({ x: -50, y: 330, s: 0.58, bracos: 'cintura', boca: 'aberto' }); }
function desenhoAtriz(t) { return raios(0, -100, 14, '#ffcf6b', '#ffe39a', t * 0.3, 900) + atriz({ x: 0, y: 340, s: 0.58 }) + [...Array(5)].map((_, i) => brilho(-180 + i * 90, -280 + (i % 2) * 50, 18, '#fff')).join(''); }
function telaEscolha(t, dV, dA) {
  let s = R(-300, -300, 1680, 2520, 0, '#8e65d0', 0) + raios(540, 1000, 20, '#8e65d0', '#9b75da', t * 0.15);
  s += G(R(-420, -60, 840, 120, 60, OL, 0) + T(0, 26, 'VOCÊ ESCOLHE O DIA 2', { size: 64, fill: '#fff', stroke: null }), 540, 420, 1, -1);
  s += cartaoOpcao(285, 880, 470, 700, 'VIZINHA', ['só falou com ele pra', 'reclamar da espada'], '#6fb3d9', desenhoVizinha(t), 1, dV);
  s += cartaoOpcao(795, 880, 470, 700, 'ATRIZ', ['de aluguel, com', 'os R$ 47 dele'], '#ea995c', desenhoAtriz(t), 1, dA);
  s += G(R(-330, -48, 660, 96, 48, '#fffdf6', 8) + T(0, 18, 'COMENTE UMA PALAVRA', { size: 46, fill: OL, stroke: null }), 540, 1320, 1 + 0.05 * Math.sin(t * 6));
  return s;
}
plano(Wd('L22', 0) - 0.05, Wd('L23', 0) - 0.05, (t) => {
  const dV = t >= Wd('L22', 7) && t < Wd('L22', 9) ? 1 : 0, dA = t >= Wd('L22', 9) ? 1 : 0;
  return telaEscolha(t, dV, dA);
}, { cam: { k0: 1.0, k1: 1.03 }, flash: true, punch: [{ t: Wd('L22', 7), k: 0.04 }, { t: Wd('L22', 9), k: 0.04 }], capY: 1560 });

// 21b. Vizinha do 302 -------------------------------------------------------------------------------
plano(Wd('L23', 0) - 0.05, Wd('L24', 0) - 0.05, (t) => {
  let s = R(-300, -300, 1680, 2520, 0, '#cfd8e6', 0) + R(-300, 1500, 1680, 800, 0, '#8a8fa3', 0) + P('M-300,1500 L1380,1500', 'none', 10);
  s += porta(270, 1500, 1.25, '302') + porta(860, 1500, 1.25, '301');
  s += vizinha({ x: 290, y: 1520, s: 0.95, boca: 'grito', bracos: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [300, -430], [400, -470]]] });
  s += adrian({ x: 780, y: 1540, s: 0.88, pijama: true, t, olhos: 'pequeno', gx: -0.8, boca: 'nervoso', suor: 1, bracos: ABRACO_ESPADA, atras: espada({ x: 170, y: -190, s: 1.0, r: 20, brilho: 0.8 }) });
  const k = pop(t, Wd('L23', 9) - 0.6, 0.25);
  const b = balao(0, 0, ['ABAIXA ESSA ESPADA,', 'SÃO 3 DA MANHÃ!'], { size: 50, wt: 800, autor: 'Vizinha do 302', corAutor: '#1565c0', hora: '03:02' });
  s += G(centroE(b)(b.svg), 540, 480, k, -3);
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L23', 9), k: 0.06 }], shake: [[Wd('L23', 9), Wd('L23', 9) + 0.4, 12]] });

// 21c. Atriz de aluguel com R$ 47 ---------------------------------------------------------------------
plano(Wd('L24', 0) - 0.05, Wd('L25', 0) - 0.05, (t) => {
  let s = raios(540, 900, 16, '#ffcf6b', '#ffe39a', t * 0.2);
  s += atriz({ x: 320, y: 1560, s: 1.0 });
  const tm = Wd('L24', 6);
  const dinheiro = t >= tm ? nota(0, 0, 1.1, -8) + moeda(150, 40, 1) + moeda(190, -20, 0.9) + moeda(120, 110, 0.9) : '';
  s += adrian({ x: 820, y: 1600, s: 0.88, pijama: true, t, olhos: 'normal', gx: -0.8, boca: 'sorriso', suor: 1,
    bracos: [[[-165, -385], [-300, -360], [-420, -420]], [[165, -385], [218, -282], [226, -175]]], frente: G(dinheiro, -470, -450, pop(t, tm, 0.25)) });
  if (t >= Wd('L24', 9)) s += G(R(-150, -60, 300, 120, 20, '#fff8e7', W) + T(0, 26, 'R$ 47,00', { size: 66, fam: 'Barlow Condensed', wt: 900, fill: COR.verm, stroke: null }), 640, 560, pop(t, Wd('L24', 9), 0.25), 8 + Math.sin(t * 5) * 6);
  if (t >= Wd('L24', 1)) s += op(etiqueta(400, 400, 'ATRIZ DE ALUGUEL', { size: 46, bg: '#fff8e7', rot: -3 }), prog(t, Wd('L24', 1), Wd('L24', 1) + 0.15));
  return s;
}, { cam: { k0: 1.0, k1: 1.06 }, punch: [{ t: Wd('L24', 6), k: 0.06 }] });

// 21d. "A mais comentada decide o dia dois." -------------------------------------------------------------
plano(Wd('L25', 0) - 0.05, Wd('L26', 0) - 0.1, (t) => {
  let s = telaEscolha(t, 0.5 + 0.5 * Math.sin(t * 8), 0.5 + 0.5 * Math.sin(t * 8 + Math.PI));
  s += G(R(-380, -56, 760, 112, 56, '#ffd84d', 8) + T(0, 20, 'A MAIS COMENTADA GANHA', { size: 50, fill: OL, stroke: null }), 540, 1450, pop(t, Wd('L25', 2), 0.25), 2);
  return s;
}, { cam: { k0: 1.03, k1: 1.0 }, capY: 1640 });

// 22. "Ah, e a vó já comprou o presente dela." ------------------------------------------------------------
plano(Wd('L26', 0) - 0.1, Wd('L27', 0) - 0.06, (t) => {
  let s = salaNatal(t);
  s += vo({ x: 470, y: 1580, s: 1.0, olhos: 'feliz', boca: 'sorriso', bracos: [[[-165, -385], [-150, -255], [10, -330]], [[165, -385], [230, -300], [120, -330]]],
    frente: G(presente(0, 0, 1.0) + G(R(-120, -34, 240, 68, 12, '#fff8e7', 6) + T(0, 14, 'PRA NAMORADA', { size: 30, fill: COR.verm, stroke: null }), 140, -150, 1, 14), 60, -320, 0.85 + 0.15 * pop(t, Wd('L26', 6), 0.25)) });
  for (let i = 0; i < 8; i++) s += op(brilho(300 + i * 70, 700 + Math.sin(t * 3 + i) * 120, 16, '#ffd84d'), 0.8);
  if (t >= Wd('L26', 5)) s += op(etiqueta(540, 440, 'A VÓ JÁ EMBRULHOU', { size: 46, bg: '#fff8e7', rot: -3 }), prog(t, Wd('L26', 5), Wd('L26', 5) + 0.15));
  return s;
}, { cam: { k0: 1.0, k1: 1.07 }, punch: [{ t: Wd('L26', 6), k: 0.05 }] });

// 23. "Não. Não, não, não!" — corte seco no fim ---------------------------------------------------------
plano(Wd('L27', 0) - 0.06, TL.dur + 1, (t) => {
  let s = raios(540, 900, 20, '#d6334a', '#e8505e', t * 0.6);
  const ns = [0, 1, 2, 3].map((i) => Wd('L27', i));
  const k = 1.6 + ns.filter((x) => t >= x).length * 0.12;
  s += G(adrianCabeca({ pijama: true, olhos: 'arregalado', boca: 'grito', suor: 2 }), 540, 900, k, ruido(t * 3, 4) * 5);
  return s;
}, { cam: { k0: 1.0, k1: 1.0 }, flash: true, punch: [0, 1, 2, 3].map((i) => ({ t: Wd('L27', i), k: 0.07 })), shake: [[Wd('L27', 0), TL.dur + 1, 18]] });

// --------------------------------------------------------------------------------------------
// Efeitos sonoros (lidos por tools/exportar_sfx.js -> build/sfx.json -> tools/make_audio.py)
window.SFX = (() => {
  const s = [];
  const add = (t, tipo, g = 1) => s.push({ t: Math.max(0, +t.toFixed(3)), tipo, g });
  for (const sh of SHOTS) if (sh.a > 0.05) add(sh.a, sh.flash ? 'whoosh_forte' : 'whoosh', sh.flash ? 0.9 : 0.45);
  add(0.02, 'notificacao', 0.9);
  for (let i = 0; i < 12; i++) add(0.3 + i * 0.1, 'tique', 0.25);
  [0, 1, 2].forEach((i) => add(Wd('L02', i), 'toque', 0.9));
  add(Wd('L02', 2) + 0.42, 'erro', 0.9);
  for (let i = 0; i < 14; i++) add(Wd('L03', 1) + i * 0.19, 'pop', 0.35);
  add(Wd('L03', 7), 'carimbo', 1);
  add(Wd('L04', 3) - 0.25, 'queda', 0.6);
  add(Wd('L04', 3), 'enviado', 0.9);
  add(Wd('L05', 0), 'tique_relogio', 0.8); add(Wd('L05', 1) + 0.3, 'tique_relogio', 0.8);
  add(Wd('L05', 7) - 0.1, 'pop', 0.7);
  add(Wd('L06', 2), 'ding', 0.8);
  add(Wd('L06', 3), 'digitando', 0.6);
  add(Wd('L07', 0), 'notificacao', 1);
  add(Wd('L07', 1), 'pop', 0.8);
  for (let i = 0; i < 8; i++) add(Wd('L07', 7) + i * 0.2, 'notificacao', 0.5);
  add(Wd('L08', 1), 'boom', 1);
  add(Wd('L09', 1), 'scan', 0.6);
  for (let i = 0; i < 8; i++) add(Wd('L11', 0) + i * 0.22, 'copo', 0.5);
  add(Wd('L11', 8), 'pop', 0.8);
  add(Wd('L12', 10), 'ding', 0.6);
  add(Wd('L13', 9), 'brilho', 0.9);
  add(Wd('L14', 2), 'camera', 0.8);
  add(Wd('L15', 0), 'tensao', 0.8);
  add(Wd('L16', 3), 'pop', 0.8);
  add(Wd('L16', 6) - 0.05, 'queda', 0.7); add(Wd('L16', 6), 'pop', 0.9);
  add(Wd('L16', 8), 'confete', 1);
  add(Wd('L16', 9) - 0.05, 'camera', 1);
  add(Wd('L16', 10), 'carimbo', 1);
  add(Wd('L17', 1) - 0.1, 'notificacao', 0.8);
  add(Wd('L17', 4), 'scratch', 0.6);
  add(Wd('L18', 0), 'notificacao', 0.7);
  add(Wd('L18', 4), 'boing', 0.9);
  for (let i = 0; i < 8; i++) add(Wd('L19', 0) + i * 0.17, 'notificacao', 0.4);
  add(Wd('L19', 4), 'carimbo', 0.9);
  for (let i = 0; i < 16; i++) add(Wd('L20', 0) + i * 0.06, 'pop', 0.25);
  for (let i = 0; i < 12; i++) add(Wd('L20', 4) + i * 0.07, 'pop', 0.25);
  add(Wd('L21', 1), 'pop', 0.8);
  add(Wd('L21', 4), 'scratch', 1);
  add(Wd('L22', 7), 'ding', 0.6); add(Wd('L22', 9), 'ding', 0.6);
  add(Wd('L23', 9), 'boing', 0.7);
  add(Wd('L24', 6), 'moedas', 0.9);
  add(Wd('L25', 2), 'pop', 0.7);
  add(Wd('L26', 6), 'brilho', 0.8);
  [0, 1, 2, 3].forEach((i) => add(Wd('L27', i), 'impacto', 0.8));
  return s.sort((a, b) => a.t - b.t);
})();
