// Arte nova do Dia 2: Rebeca Diamante (a vizinha do 302, atriz), as candidatas do teste de elenco,
// o primo Kléber e os objetos da história (cartaz, claquete, contrato, conta, carteira de trabalho...).
const PELE_REB = '#a8704f', CAB_REB = '#3a2a22';

function oculosEstrela() {
  return estrela(-70, 10, 74, '#ff5fa2', 9) + estrela(-70, 12, 44, '#2a1f3a', 0) + estrela(72, 10, 74, '#ff5fa2', 9) + estrela(72, 12, 44, '#2a1f3a', 0) +
    P('M-10,4 Q0,-8 10,4', 'none', 9) + P('M-96,-8 L-74,-24 M50,-8 L72,-24', 'none', 7, '#fff') + P('M-140,6 L-182,-10 M142,6 L184,-10', 'none', 9);
}
function rebecaCabeca(o = {}) {
  const pele = PELE_REB, cab = CAB_REB;
  let s = '';
  if (o.glam) {
    // cabelão armado de atriz, solto até os ombros
    s += P('M-236,210 C-300,40 -270,-200 -100,-246 C0,-272 100,-266 164,-238 C290,-176 304,40 236,210 C206,268 150,276 104,256 L-104,256 C-150,276 -206,268 -236,210 Z', cab, W);
    const r = rng(17);
    for (let i = 0; i < 15; i++) { const a = Math.PI * (0.78 + i * 0.1); s += C(Math.cos(a) * 236, -10 + Math.sin(a) * 250, 52 + r() * 16, cab, 8); }
    s += C(-166, 98, 28, 'none', 9, COR.ouro) + C(166, 98, 28, 'none', 9, COR.ouro);
  } else {
    s += P('M-190,40 C-220,-80 -186,-206 -70,-228 C0,-240 70,-238 120,-222 C204,-184 224,-70 190,40 Z', cab, W);
  }
  s += EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9);
  if (o.glam) s += C(-166, 98, 28, 'none', 9, COR.ouro) + C(166, 98, 28, 'none', 9, COR.ouro);
  s += P(CAB_RED, pele, W);
  // franja
  s += P('M-160,-20 C-150,-150 -60,-214 30,-206 C120,-198 166,-120 160,-20 C130,-96 80,-130 20,-126 C-20,-90 -90,-70 -160,-20 Z', cab, 9);
  if (o.toalha) {
    // toalha enrolada na cabeça ("cabelo molhado")
    s += P('M-200,-40 C-230,-210 -120,-310 0,-312 C120,-310 232,-210 200,-40 C130,-100 -130,-100 -200,-40 Z', '#ffffff', W);
    s += P('M-150,-150 C-80,-190 60,-200 160,-130 M-176,-90 C-90,-140 90,-150 186,-80', 'none', 7, '#c9dff0');
    s += P('M40,-300 C80,-370 150,-360 150,-310 C150,-280 110,-270 80,-290', '#ffffff', 9);
    for (const [x, y, k] of [[-196, 40, 0.7], [204, 70, 0.6], [-150, 170, 0.5]]) s += suor(x, y, k);
  } else if (!o.glam) {
    // bobes cor-de-rosa (a vizinha de sempre)
    for (const [x, y, a] of [[-150, -150, -40], [-70, -224, -10], [20, -236, 10], [110, -206, 35], [170, -120, 60]]) s += G(R(-30, -24, 60, 48, 20, '#ff8fb5', 8), x, y, 1, a);
  }
  const ol = o.olhos || (o.glam ? 'normal' : 'bravo');
  s += olho(-66, 18, ol, o.gx || 0, o.gy || 0, pele, 40) + olho(68, 18, ol, o.gx || 0, o.gy || 0, pele, 40);
  if (o.glam && !['coracao', 'estrela', 'x'].includes(ol)) s += P('M-104,-10 l-22,-16 M-92,-22 l-12,-22 M106,-10 l22,-16 M94,-22 l12,-22', 'none', 7);
  if (o.bochecha) s += bochecha(-104, 96, o.bochecha) + bochecha(104, 96, o.bochecha);
  if (o.lagrimas) {
    const d = o.lagrimas;
    for (const sx of [-1, 1]) {
      const p = `M${sx * 66},56 C${sx * 74},${110 + 60 * d} ${sx * 58},${170 + 80 * d} ${sx * 78},${230 + 120 * d}`;
      s += P(p, 'none', 32, OL) + P(p, 'none', 20, '#8fd3ff');
    }
  }
  s += boca(0, 116, o.boca || (o.glam ? 'batom' : 'aberto'), 0.8);
  if (o.oculos === 'estrela') s += G(oculosEstrela(), 0, 10);
  if (o.oculos === 'testa') s += G(oculosEstrela(), 0, -150, 0.8, -6);
  return s;
}
function boaPlumas() {
  let s = '';
  const cores = ['#ff5fa2', '#ff8cc0', '#ff4f97'];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, x = -180 + 360 * u, y = -420 + Math.sin(u * Math.PI) * 70;
    s += C(x, y, 34, cores[i % 3], 6);
  }
  for (let j = 0; j < 6; j++) s += C(-184 - (j % 2) * 10, -380 + j * 50, 30, cores[j % 3], 6) + C(184 + (j % 2) * 10, -380 + j * 50, 30, cores[(j + 1) % 3], 6);
  return s;
}
function rebeca(o = {}) {
  const glam = !!o.glam;
  let est = '';
  if (glam) {
    const r = rng(29);
    for (let i = 0; i < 14; i++) est += brilho(-150 + r() * 300, -380 + r() * 260, 10 + r() * 8, i % 2 ? '#ffe36b' : '#ffffff');
    est += boaPlumas();
  }
  const br = Array.isArray(o.bracos) ? o.bracos : BRACOS[o.bracos || 'cintura'];
  return corpo({ ...o, pele: PELE_REB, roupa: glam ? '#8e2fa8' : '#6fb3d9', saia: glam, calca: glam ? '#5e1d70' : '#3c5a74', estampa: est, cabeca: rebecaCabeca(o), bracos: br });
}

// candidata 2: a atriz que só sabe fazer árvore (fantasia da peça da escola)
function arvoreAtriz(o = {}) {
  const pele = '#f1c6a5';
  let s = EL(-70, -6, 60, 22, '#2a1d17', 8) + EL(70, -6, 60, 22, '#2a1d17', 8);
  s += P('M-150,-470 C-160,-300 -176,-120 -206,-14 L206,-14 C176,-120 160,-300 150,-470 Z', '#8a5a34', W);
  s += P('M-80,-380 Q-60,-300 -90,-200 M60,-420 Q90,-320 50,-220 M-20,-170 Q0,-110 -30,-50 M100,-130 Q120,-80 100,-30', 'none', 7, '#6b4426');
  const sway = Math.sin((o.t || 0) * 2.2) * 14;
  for (const sx of [-1, 1]) s += membro([[sx * 140, -420], [sx * 270, -570], [sx * (330 + sway * sx * 0.5), -780 + Math.abs(sway)]], 54, '#8a5a34');
  const r = rng(23);
  const folhas = [];
  for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, rr = 170 + r() * 110; folhas.push([Math.cos(a) * rr * 1.2, -660 + Math.sin(a) * rr * 0.95]); }
  folhas.push([-330 - sway, -820], [330 + sway, -820], [-280, -730], [280, -730]);
  const verdes = ['#3f9d4a', '#4fb35a', '#2f8a3e'];
  for (const [x, y] of folhas) s += C(x, y, 66 + r() * 28, verdes[Math.floor(r() * 3)], W);
  s += C(0, -640, 168, '#2f6b33', W);
  let rosto = P('M-150,-20 C-150,-150 -80,-200 0,-200 C80,-200 150,-150 150,-20 Z', '#7a4a2a', 9) + P(CAB_RED, pele, W) +
    P('M-160,-30 C-140,-150 -40,-200 40,-186 C120,-170 160,-110 160,-30 C110,-100 40,-120 -40,-110 C-90,-100 -130,-70 -160,-30 Z', '#7a4a2a', 9);
  rosto += olho(-64, 22, o.olhos || 'feliz', 0, 0, pele, 38) + olho(66, 22, o.olhos || 'feliz', 0, 0, pele, 38) + bochecha(-104, 96, 0.6) + bochecha(104, 96, 0.6) + boca(0, 116, o.boca || 'aberto', 0.8);
  s += G(rosto, 0, -630, 0.74);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s += EL(Math.cos(a) * 172, -640 + Math.sin(a) * 172, 34, 20, verdes[i % 3], 6, OL, `transform="rotate(${f2((a * 180) / Math.PI + 90)} ${f2(Math.cos(a) * 172)} ${f2(-640 + Math.sin(a) * 172)})"`); }
  return G(s, o.x || 0, o.y || 0, o.s || 1, o.r || 0);
}

// primo Kléber (o ex da Rebeca)
function kleberCabeca(o = {}) {
  const pele = '#c58662';
  let s = EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9) + C(168, 92, 12, COR.ouro, 5);
  s += P(CAB_RED, pele, W);
  // topete com luzes
  s += P('M-166,-20 L-170,-120 C-160,-210 -80,-250 0,-252 C90,-262 170,-220 172,-120 L166,-20 C150,-90 120,-120 80,-130 C20,-110 -60,-110 -120,-130 C-150,-100 -160,-60 -166,-20 Z', '#2a1b17', W);
  s += P('M-120,-200 C-60,-250 40,-262 120,-214 M-80,-220 C-20,-250 60,-250 110,-226', 'none', 12, '#f2cf63');
  s += olho(-66, 16, o.olhos || 'normal', o.gx || 0, o.gy || 0, pele, 42) + olho(68, 16, o.olhos || 'normal', o.gx || 0, o.gy || 0, pele, 42);
  s += G(oculosEscuros(), 0, 14);
  s += P('M-40,150 Q0,170 40,150', 'none', 9) + boca(0, 112, o.boca || 'malandro', 0.9);
  return s;
}
function kleber(o = {}) {
  const pele = '#c58662';
  let est = P('M-110,-400 Q0,-300 110,-400', 'none', 14, COR.ouro) + P('M-110,-400 Q0,-300 110,-400', 'none', 4, '#b8860b') + C(0, -330, 22, COR.ouro, 6);
  est += P('M-150,-415 L-90,-415 L-70,-330 L70,-330 L90,-415 L150,-415', 'none', 0);
  return corpo({ ...o, pele, roupa: '#ffffff', manga: pele, calca: '#2d3a5a', estampa: est, cabeca: kleberCabeca(o), bracos: Array.isArray(o.bracos) ? o.bracos : BRACOS[o.bracos || 'cintura'] });
}

// ------------------------------------------------------------------ objetos
function cartaz(x, y, s = 1, r = 0) {
  let c = R(-300, -400, 600, 800, 10, '#fff8e7', W);
  c += R(-70, -432, 140, 54, 6, '#e9d8a6', 0, OL, 'opacity="0.95"');
  c += T(0, -290, 'PROCURA-SE', { size: 78, fam: 'Barlow Condensed', wt: 900, fill: COR.verm, stroke: null });
  c += T(0, -176, 'NAMORADA', { size: 116, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null });
  c += T(0, -108, 'pra ceia de Natal', { size: 40, fill: '#4a4760', stroke: null, wt: 700 });
  c += R(-230, -60, 460, 136, 22, '#ffd84d', 8) + T(0, 36, 'PAGO R$ 47', { size: 84, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null });
  c += T(0, 152, 'falar com Adrian · ap. 301', { size: 34, fill: '#4a4760', stroke: null, wt: 700 });
  for (let i = 0; i < 8; i++) {
    const tx = -263 + i * 75;
    c += R(tx - 37, 214, 75, 186, 0, '#fff8e7', 5) + T(tx + 12, 300, 'ap. 301', { size: 26, fill: OL, stroke: null, wt: 700, extra: `transform="rotate(-90 ${tx + 12} 300)"` });
  }
  return G(c, x, y, s, r);
}
function claquete(x, y, s = 1, r = 0, ab = 0) {
  let c = R(-170, -90, 340, 220, 14, '#24222e', W) + P('M-170,-20 L170,-20 M-170,50 L170,50 M10,-20 L10,50', 'none', 6, '#fff');
  c += T(-150, 28, 'CENA 1', { size: 34, stroke: null, anchor: 'start' }) + T(30, 28, 'TAKE 47', { size: 34, stroke: null, anchor: 'start' }) +
    T(0, 104, 'NAMORADA', { size: 40, stroke: null, fill: '#ffd84d' });
  let barra = R(-170, -152, 340, 62, 10, '#fff', W);
  for (let i = 0; i < 5; i++) barra += P(`M${-150 + i * 68},-148 L${-112 + i * 68},-148 L${-136 + i * 68},-94 L${-174 + i * 68},-94 Z`, OL, 0);
  c += `<g transform="rotate(${f2(-ab)} -170 -90)">${barra}</g>`;
  return G(c, x, y, s, r);
}
function contrato(x, y, s, regras, o = {}) {
  // regras: [[texto, k]] (k = 0..1, quanto já apareceu); o.carimbo, o.assinado
  let c = R(-330, -430, 660, 860, 12, '#fffdf6', W) + R(-330, -430, 660, 120, 12, '#8e2fa8', W);
  c += T(0, -352, 'CONTRATO DE NAMORO', { size: 50, fam: 'Barlow Condensed', wt: 900, stroke: null });
  c += T(0, -260, 'Contratante: Adrian (ap. 301)', { size: 28, fill: '#4a4760', stroke: null, wt: 700 }) + T(0, -222, 'Atriz: Rebeca Diamante', { size: 28, fill: '#4a4760', stroke: null, wt: 700 });
  regras.forEach(([txt, k], i) => {
    if (k <= 0) return;
    const yy = -130 + i * 96;
    c += op(R(-290, yy - 40, 60, 60, 10, '#fff', 6) + P(`M${-278},${yy - 12} l16,18 l28,-36`, 'none', 9, '#2e7d32') + T(-210, yy + 2, txt, { size: 36, fill: OL, stroke: null, anchor: 'start', wt: 800 }), k);
  });
  c += P('M-280,300 L60,300', 'none', 5, '#9a96a8') + T(-280, 340, 'assinatura', { size: 24, fill: '#9a96a8', stroke: null, anchor: 'start', wt: 600 });
  if (o.assinado) c += P('M-260,290 C-230,220 -200,320 -170,260 C-150,220 -130,300 -100,270 C-80,250 -60,290 -20,262 C10,240 40,280 70,250', 'none', 7, '#1f3f9a', `stroke-dasharray="${f2(900 * o.assinado)} 900"`);
  if (o.carimbo) c += G(carimbo(0, 0, 'R$ 47 PAGO', COR.verm, 46, -12), 170, 330, o.carimbo);
  return G(c, x, y, s, o.r || 0);
}
function placaPreco(x, y, s = 1, r = 0) {
  let c = R(-8, 0, 16, 330, 6, '#8a5a34', 8) + R(-250, -170, 500, 210, 22, '#fffdf6', W) + R(-236, -156, 472, 182, 16, 'none', 6, COR.verm);
  c += T(-30, -40, 'R$ 47', { size: 104, fam: 'Barlow Condensed', wt: 900, fill: COR.verm, stroke: null }) + T(0, 14, 'POR HORA', { size: 46, fill: OL, stroke: null });
  c += G(C(0, 0, 44, '#fff', 7) + P('M0,0 L0,-28 M0,0 L20,10', 'none', 7), 180, -70);
  return G(c, x, y, s, r);
}
function recibo(x, y, s, k, t = 0) {
  // conta impressa: k = 0..1 (quanto já saiu da impressora)
  const linhas = [['CONTA DA NAMORADA', 'tit'], ['ceia: 6 horas', ''], ['6 x R$ 47', ''], ['TOTAL   R$ 282', 'b'], ['PAGO    R$ 47', 'b'], ['FALTA', 'f'], ['R$ 235', 'F']];
  const h = 940, vis = h * k;
  let c = `<clipPath id="recClip"><rect x="-300" y="-40" width="600" height="${f2(vis + 40)}"/></clipPath>`;
  let papel = P(`M-250,0 L250,0 L250,${h} ${[...Array(10)].map((_, i) => `L${250 - (i + 0.5) * 50},${h + 26} L${250 - (i + 1) * 50},${h}`).join(' ')} Z`, '#fffdf6', W);
  let yy = 90;
  for (const [txt, tipo] of linhas) {
    if (tipo === 'tit') { papel += T(0, yy, txt, { size: 38, fill: OL, stroke: null }); papel += P(`M-210,${yy + 34} L210,${yy + 34}`, 'none', 5, '#9a96a8', 'stroke-dasharray="14 10"'); yy += 110; }
    else if (tipo === 'b') { papel += T(-210, yy, txt, { size: 50, fill: OL, stroke: null, anchor: 'start', fam: 'Barlow Condensed', wt: 900 }); yy += 86; }
    else if (tipo === 'f') { papel += P(`M-210,${yy - 50} L210,${yy - 50}`, 'none', 5, '#9a96a8', 'stroke-dasharray="14 10"'); papel += T(0, yy + 20, txt, { size: 60, fill: COR.verm, stroke: null, fam: 'Barlow Condensed', wt: 900 }); yy += 140; }
    else if (tipo === 'F') { papel += T(0, yy + 10, txt, { size: 150, fill: COR.verm, stroke: null, fam: 'Barlow Condensed', wt: 900 }); yy += 120; }
    else { papel += T(-210, yy, txt, { size: 40, fill: '#4a4760', stroke: null, anchor: 'start', wt: 700 }); yy += 70; }
  }
  c += `<g clip-path="url(#recClip)"><g transform="translate(0 ${f2(vis - h)})">${papel}</g></g>`;
  // impressora
  c += R(-300, -110, 600, 120, 26, '#3a3550', W) + R(-262, -14, 524, 22, 8, '#1c1a24', 0) + C(230, -60, 14, k < 1 ? (Math.floor(t * 8) % 2 ? '#9be15d' : '#3a7a2a') : '#9be15d', 5);
  return G(c, x, y, s);
}
function carteiraTrabalho(x, y, s = 1, r = 0) {
  let c = R(-170, -230, 340, 460, 18, '#1d4f91', W) + R(-150, -210, 300, 420, 10, 'none', 5, '#e8c15a');
  c += C(0, -60, 70, 'none', 8, '#e8c15a') + estrela(0, -60, 46, '#e8c15a', 0);
  c += T(0, 70, 'CARTEIRA', { size: 46, fam: 'Barlow Condensed', wt: 900, fill: '#e8c15a', stroke: null }) + T(0, 120, 'DE TRABALHO', { size: 40, fam: 'Barlow Condensed', wt: 900, fill: '#e8c15a', stroke: null });
  return G(c, x, y, s, r);
}
function armario(x, y, s = 1, aberto = 0) {
  let c = R(-280, -760, 560, 760, 14, '#9a6a40', W) + R(-300, -790, 600, 50, 10, '#7a4f2e', W);
  c += R(-260, -740, 520, 720, 6, '#2a1a12', 0);
  c += R(-260, -740, 260, 720, 6, '#b07a4a', 8) + C(-30, -380, 12, COR.ouro, 6);
  const w = 260 * (1 - 0.82 * aberto);
  c += R(0, -740, w, 720, 6, '#b07a4a', 8) + (aberto < 0.5 ? C(30, -380, 12, COR.ouro, 6) : '');
  return G(c, x, y, s);
}
function carteiraVazia(x, y, s, t) {
  let c = P('M-170,-20 L170,-20 L160,130 L-160,130 Z', '#7a4a2a', W) + P('M-170,-20 L-150,-120 L150,-120 L170,-20', '#5e361c', W) + R(-170, 20, 340, 18, 0, '#5e361c', 0);
  const fx = Math.sin(t * 3) * 60, fy = -200 - ((t * 120) % 260);
  const asa = 0.5 + 0.5 * Math.sin(t * 40);
  c += EL(fx - 26, fy, 30, 20 * asa + 4, '#c9c2b0', 5) + EL(fx + 26, fy, 30, 20 * asa + 4, '#c9c2b0', 5) + EL(fx, fy, 12, 22, '#8a8270', 5);
  return G(c, x, y, s);
}
function letreiro(x, y, texto, t, s = 1, r = 0) {
  const w = texto.length * 54 + 120, h = 190;
  let c = R(-w / 2, -h / 2, w, h, 24, '#2a0f3a', W) + R(-w / 2 + 22, -h / 2 + 22, w - 44, h - 44, 14, 'none', 5, '#ffd84d');
  const n = Math.floor(w / 46);
  for (let i = 0; i < n; i++) {
    const on = Math.floor(t * 8 + i) % 3 !== 0;
    const bx = -w / 2 + 23 + (i * (w - 46)) / (n - 1);
    c += C(bx, -h / 2 + 11, 9, on ? '#fff6c8' : '#7a6a3a', 3) + C(bx, h / 2 - 11, 9, on ? '#fff6c8' : '#7a6a3a', 3);
  }
  c += T(0, 30, texto, { size: 84, fam: 'Barlow Condensed', wt: 900, fill: '#ffd84d', stroke: '#b5651d', sw: 8, ls: 3 });
  return G(c, x, y, s, r);
}
function comentario(x, y, nome, texto, cor, k = 1, seed = 1) {
  const w = 760;
  let c = R(0, 0, w, 150, 28, '#ffffff', 6);
  c += C(80, 75, 46, cor, 6) + T(80, 92, nome[0].toUpperCase(), { size: 46, stroke: null, fill: '#fff' });
  c += T(150, 58, nome, { size: 30, fill: '#6a6680', stroke: null, anchor: 'start', wt: 700 }) + T(150, 118, texto, { size: 56, fill: OL, stroke: null, anchor: 'start', wt: 800 });
  c += coracao(w - 60, 70, 0.55, seed % 3 ? '#ff4d6d' : '#ffffff', 8);
  return G(c, x, y, k);
}
// janelinha da chamada de vídeo com o rosto de um parente
function quadroVideo(x, y, w, h, rosto, nome, cor, k = 1) {
  const id = `qv${Math.round(x)}_${Math.round(y)}`;
  let c = `<clipPath id="${id}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="24"/></clipPath>`;
  c += `<g clip-path="url(#${id})">${R(-w / 2, -h / 2, w, h, 0, cor, 0)}${rosto}</g>` + R(-w / 2, -h / 2, w, h, 24, 'none', 8);
  c += R(-w / 2 + 14, h / 2 - 58, larg(nome, 28, 800) + 28, 44, 22, 'rgba(10,8,20,0.6)', 0) + T(-w / 2 + 28, h / 2 - 26, nome, { size: 28, stroke: null, anchor: 'start' });
  return G(c, x, y, k);
}
