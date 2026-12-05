// Arte: personagens, objetos e cenários em SVG chapado com contorno grosso (estilo da foto de perfil do Adrian).
const COR = {
  peleA: '#e0a27a', cabeloA: '#6b3f1f', tunica: '#6e8b3b', tunica2: '#566f2b', cinto: '#8b6b47', calca: '#3b2a20',
  dino: '#5cae5e', dino2: '#cfe8a2', dinoEsp: '#f08a3c',
  boca: '#5a1f24', lingua: '#e0626a', branco: '#ffffff', creme: '#fff8e7',
  verm: '#d6334a', verde: '#2f8f5b', ouro: '#f2c14e', azulNoite: '#1a2150', lima: '#9be15d', rosa: '#ff5fa2',
};

// ------------------------------------------------------------------ rosto
function olho(x, y, tipo, gx, gy, pele, r = 48) {
  switch (tipo) {
    case 'feliz': return P(`M${x - 38},${y + 12} Q${x},${y - 30} ${x + 38},${y + 12}`, 'none', 12);
    case 'fechado': return P(`M${x - 38},${y + 6} Q${x},${y + 24} ${x + 38},${y + 6}`, 'none', 11);
    case 'coracao': return coracao(x, y + 4, 1.25, '#ff4d6d', 8);
    case 'x': return P(`M${x - 28},${y - 28} L${x + 28},${y + 28} M${x + 28},${y - 28} L${x - 28},${y + 28}`, 'none', 12);
    case 'estrela': return estrela(x, y + 2, 46, COR.ouro, 8);
    default: break;
  }
  const big = tipo === 'arregalado', rr = big ? r * 1.16 : r;
  const pr = big ? 11 : tipo === 'pequeno' ? 9 : 20;
  const px = x + gx * (rr - pr - 10), py = y + gy * (rr - pr - 12) + (tipo === 'meio' ? 10 : 0);
  let s = C(x, y, rr, '#fff', 9) + C(px, py, pr, OL, 0) + C(px - pr * 0.35, py - pr * 0.4, Math.max(3.5, pr * 0.3), '#fff', 0);
  if (tipo === 'meio' || tipo === 'preocupado' || tipo === 'bravo') {
    // pálpebra
    let d;
    if (tipo === 'meio') d = `M${x - rr - 4},${y - 2} A${rr + 4},${rr + 4} 0 0 1 ${x + rr + 4},${y - 2} Z`;
    else if (tipo === 'preocupado') d = x < 0 ? `M${x - rr - 4},${y - 8} L${x + rr + 4},${y - rr - 8} L${x + rr + 4},${y - rr - 30} L${x - rr - 4},${y - rr - 30}Z`
      : `M${x - rr - 4},${y - rr - 8} L${x + rr + 4},${y - 8} L${x + rr + 4},${y - rr - 30} L${x - rr - 4},${y - rr - 30}Z`;
    else d = x < 0 ? `M${x - rr - 4},${y - rr - 6} L${x + rr + 4},${y - 4} L${x + rr + 4},${y - rr - 30} L${x - rr - 4},${y - rr - 30}Z`
      : `M${x - rr - 4},${y - 4} L${x + rr + 4},${y - rr - 6} L${x + rr + 4},${y - rr - 30} L${x - rr - 4},${y - rr - 30}Z`;
    const id = `cl${Math.round(x)}_${Math.round(y)}_${Math.round(rr)}`;
    s += `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${rr + 5}"/></clipPath><g clip-path="url(#${id})">${P(d, pele, 9)}</g>`;
  }
  return s;
}
function boca(x, y, tipo, s = 1) {
  const g = (inner) => G(inner, x, y, s);
  switch (tipo) {
    case 'sorriso': return g(P('M-44,-6 Q0,26 44,-6', 'none', 10));
    case 'malandro': return g(P('M-42,0 Q12,14 50,-18', 'none', 10));
    case 'triste': return g(P('M-40,16 Q0,-12 40,16', 'none', 10));
    case 'reto': return g(P('M-34,4 L34,4', 'none', 10));
    case 'nervoso': return g(P('M-48,6 l16,-12 l16,12 l16,-12 l16,12 l16,-12', 'none', 9));
    case 'o': return g(EL(0, 6, 20, 26, COR.boca, 9));
    case 'aberto': return g(P('M-58,-10 Q0,78 58,-10 Z', COR.boca, 9) + `<clipPath id="bc${x}${y}"><path d="M-58,-10 Q0,78 58,-10 Z"/></clipPath>` +
      `<g clip-path="url(#bc${x}${y})">${EL(0, 34, 30, 14, COR.lingua, 0)}${R(-50, -14, 100, 14, 3, '#fff', 0)}</g>` + P('M-58,-10 Q0,78 58,-10 Z', 'none', 9));
    case 'grito': return g(EL(0, 24, 50, 66, COR.boca, 10) + `<clipPath id="bg${x}${y}"><ellipse cx="0" cy="24" rx="50" ry="66"/></clipPath>` +
      `<g clip-path="url(#bg${x}${y})">${EL(0, 80, 36, 22, COR.lingua, 0)}${R(-50, -46, 100, 22, 2, '#fff', 0)}</g>` + EL(0, 24, 50, 66, 'none', 10));
    case 'batom': return g(P('M-40,0 Q-20,-16 0,-6 Q20,-16 40,0 Q0,30 -40,0 Z', '#d0284e', 7));
    case 'beijo': return g(P('M-6,-14 Q14,-8 0,0 Q16,8 -4,16', 'none', 9));
    default: return g(P('M-44,-6 Q0,26 44,-6', 'none', 10));
  }
}
function suor(x, y, s = 1) {
  return G(P('M0,-30 C14,-6 22,8 22,18 C22,32 12,40 0,40 C-12,40 -22,32 -22,18 C-22,8 -14,-6 0,-30 Z', '#8fd3ff', 6) + EL(-6, 18, 5, 8, '#fff', 0), x, y, s);
}
function bochecha(x, y, o = 0.5) { return EL(x, y, 30, 16, '#ff7a8a', 0, OL, `opacity="${o}"`); }

// ------------------------------------------------------------------ Adrian
const CAB_ADRIAN = 'M-170,-40 C-172,-170 -110,-215 0,-215 C110,-215 172,-170 170,-40 L168,70 C162,165 100,192 0,192 C-100,192 -162,165 -168,70 Z';
function adrianCabeca(o = {}) {
  const pele = COR.peleA, gx = o.gx || 0, gy = o.gy || 0, ol = o.olhos || 'normal', bo = o.boca || 'sorriso';
  let s = '';
  if (o.pijama) {
    // capuz de dinossauro atrás do rosto, com espinhos e olhinhos
    let esp = '';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.12 + i * 0.127), cx = Math.cos(a) * 235, cy = -40 + Math.sin(a) * 250;
      const nx = Math.cos(a), ny = Math.sin(a), tx = -ny, ty = nx;
      esp += P(`M${f2(cx + tx * 34)},${f2(cy + ty * 34)} L${f2(cx + nx * 66)},${f2(cy + ny * 66)} L${f2(cx - tx * 34)},${f2(cy - ty * 34)} Z`, COR.dinoEsp, 9);
    }
    s += esp + P('M-232,110 C-250,-140 -160,-292 0,-294 C160,-292 250,-140 232,110 C220,190 170,228 130,232 L-130,232 C-170,228 -220,190 -232,110 Z', COR.dino, W);
    s += C(-86, -262, 30, '#fff', 8) + C(-80, -258, 12, OL, 0) + C(86, -262, 30, '#fff', 8) + C(92, -258, 12, OL, 0);
    s += P('M-150,-232 l10,-14 M-128,-246 l6,-16', 'none', 7);
  } else {
    s += EL(-170, 22, 26, 36, pele, 9) + EL(170, 22, 26, 36, pele, 9);
  }
  s += P(CAB_ADRIAN, pele, W);
  if (o.pijama) {
    s += P('M-168,-40 L-150,-96 L-126,-46 L-98,-104 L-66,-48 L-34,-106 L0,-50 L34,-106 L66,-48 L98,-104 L126,-46 L150,-96 L168,-40 C172,-140 120,-205 0,-208 C-120,-205 -172,-140 -168,-40 Z', COR.cabeloA, W);
    s += P('M-200,-60 C-196,-210 -110,-258 0,-258 C110,-258 196,-210 200,-60', 'none', 44, COR.dino) + P('M-222,-40 C-222,-230 -120,-282 0,-282 C120,-282 222,-230 222,-40', 'none', 6) +
      P('M-178,-60 C-174,-200 -104,-236 0,-236 C104,-236 174,-200 178,-60', 'none', 6);
  } else {
    s += P('M-180,-10 L-182,-120 C-182,-200 -122,-232 -62,-238 L-34,-336 L8,-242 L64,-306 L92,-230 C150,-215 182,-170 182,-110 L180,-40 L150,-95 L125,-45 L95,-105 L65,-48 L30,-108 L0,-50 L-35,-108 L-65,-48 L-100,-105 L-130,-45 L-155,-100 Z', COR.cabeloA, W);
  }
  s += olho(-72, 8, ol, gx, gy, pele) + olho(74, 8, ol, gx, gy, pele);
  if (o.bochecha) s += bochecha(-108, 92, o.bochecha) + bochecha(108, 92, o.bochecha);
  s += boca(0, 104, bo, o.bocaS || 1);
  if (o.suor) s += suor(150, -120, 1) + (o.suor > 1 ? suor(-158, -70, 0.8) : '');
  if (o.oculos) s += P('M-140,-10 L-10,-10 L-20,40 L-120,40 Z M10,-10 L140,-10 L120,40 L20,40 Z', OL, 8) + P('M-10,0 L10,0', 'none', 8) + P('M-110,-4 L-80,-4', 'none', 5, '#fff');
  return s;
}
const BRACOS = {
  solto: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [218, -282], [226, -175]]],
  celular: [[[-165, -385], [-210, -275], [-72, -292]], [[165, -385], [210, -275], [72, -292]]],
  panico: [[[-165, -385], [-262, -470], [-190, -560]], [[165, -385], [262, -470], [190, -560]]],
  abraco: [[[-165, -385], [-150, -255], [40, -300]], [[165, -385], [150, -235], [-40, -262]]],
  cima: [[[-165, -385], [-262, -520], [-282, -660]], [[165, -385], [262, -520], [282, -660]]],
  selfie: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [330, -470], [360, -640]]],
  facepalm: [[[-165, -385], [-218, -282], [-226, -175]], [[165, -385], [196, -500], [52, -610]]],
  cintura: [[[-165, -385], [-270, -300], [-190, -190]], [[165, -385], [270, -300], [190, -190]]],
};
function adrian(o = {}) {
  // pés em (0,0); cabeça centrada em (0,-600)
  const pij = !!o.pijama, cor = pij ? COR.dino : COR.tunica, br = Array.isArray(o.bracos) ? o.bracos : BRACOS[o.bracos || 'solto'];
  const resp = o.t !== undefined ? Math.sin(o.t * 3.2) * 4 : 0;
  let s = '';
  if (pij) {
    s += P('M150,-150 C260,-140 330,-90 380,-10 C300,-40 230,-60 160,-60 Z', COR.dino, W); // rabo
    s += P('M-150,-415 C-175,-410 -190,-380 -192,-330 L-195,-34 C-195,-12 -180,0 -160,0 L-40,0 L-30,-78 L30,-78 L40,0 L160,0 C180,0 195,-12 195,-34 L192,-330 C190,-380 175,-410 150,-415 Z', COR.dino, W);
    s += EL(0, -230, 110, 150, COR.dino2, 7);
    for (let i = 0; i < 4; i++) s += P(`M-80,${-330 + i * 50} Q0,${-318 + i * 50} 80,${-330 + i * 50}`, 'none', 5, '#9cc46e');
    s += EL(-110, 4, 76, 26, COR.dino, 8) + EL(110, 4, 76, 26, COR.dino, 8);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) s += P(`M${sx * (60 + k * 30)},${-14} l10,24 l10,-24`, '#fff', 5);
  } else {
    s += R(-120, -112, 86, 104, 14, COR.calca, 9) + R(34, -112, 86, 104, 14, COR.calca, 9);
    s += EL(-80, -6, 66, 22, '#2a1d17', 8) + EL(80, -6, 66, 22, '#2a1d17', 8);
    s += P('M-150,-415 C-170,-410 -185,-380 -188,-330 L-200,-130 C-200,-110 -185,-100 -165,-100 L165,-100 C185,-100 200,-110 200,-130 L188,-330 C185,-380 170,-410 150,-415 Z', COR.tunica, W);
    s += P('M-78,-416 L0,-340 L78,-416', 'none', 26, COR.tunica2) + R(-199, -176, 398, 36, 6, COR.cinto, 8);
  }
  s += R(-30, -440, 60, 40, 8, COR.peleA, 8);
  const cab = G(adrianCabeca({ ...o, pijama: pij }), 0, -600 + resp * 0.5, 1, o.inclina || 0);
  s += cab;
  if (o.atras) s += o.atras;
  for (const b of br) {
    s += membro(b, 72, cor);
    const h = b[b.length - 1];
    s += C(h[0], h[1], 36, COR.peleA, 9);
  }
  if (o.frente) s += o.frente;
  return G(s, o.x || 0, o.y || 0, o.s || 1, o.r || 0);
}

// ------------------------------------------------------------------ outras pessoas (corpo genérico)
function corpo(o) {
  // pés em (0,0); cabeça em (0,-600). o.roupa, o.pele, o.bracos (pontos), o.cabeca (svg já pronto)
  const br = o.bracos || BRACOS.solto;
  let s = '';
  s += R(-115, -112, 80, 104, 14, o.calca || '#3a3550', 9) + R(35, -112, 80, 104, 14, o.calca || '#3a3550', 9);
  s += EL(-76, -6, 62, 22, '#2a1d17', 8) + EL(76, -6, 62, 22, '#2a1d17', 8);
  s += P(o.saia ? 'M-150,-415 C-170,-410 -185,-380 -188,-330 L-235,-90 L235,-90 L188,-330 C185,-380 170,-410 150,-415 Z'
    : 'M-150,-415 C-170,-410 -185,-380 -188,-330 L-200,-130 C-200,-110 -185,-100 -165,-100 L165,-100 C185,-100 200,-110 200,-130 L188,-330 C185,-380 170,-410 150,-415 Z', o.roupa, W);
  if (o.estampa) s += o.estampa;
  if (o.avental) s += P('M-110,-360 L110,-360 L130,-120 L-130,-120 Z', o.avental, 9) + [[-60, -300], [20, -260], [-30, -200], [70, -180], [60, -320], [-90, -160]].map((p) => C(p[0], p[1], 9, '#fff', 0)).join('');
  if (o.colar) s += [...Array(9)].map((_, i) => C(-80 + i * 20, -392 + Math.sin((i / 8) * Math.PI) * 30, 9, '#fff', 4)).join('');
  s += R(-30, -440, 60, 40, 8, o.pele, 8);
  s += G(o.cabeca, 0, -600, 1, o.inclina || 0);
  if (o.atras) s += o.atras;
  for (const b of br) {
    s += membro(b, 70, o.manga || o.roupa);
    const h = b[b.length - 1];
    s += C(h[0], h[1], 34, o.pele, 9);
  }
  if (o.frente) s += o.frente;
  return G(s, o.x || 0, o.y || 0, o.s || 1, o.r || 0);
}
const CAB_RED = 'M-160,-30 C-162,-160 -100,-205 0,-205 C100,-205 162,-160 160,-30 L158,60 C152,160 95,190 0,190 C-95,190 -152,160 -158,60 Z';
function maeCabeca(o = {}) {
  const pele = '#c58662';
  let s = C(0, -250, 80, '#2a1b17', W) + C(-40, -296, 30, '#2a1b17', 8); // coque
  s += P('M-196,60 C-230,-60 -200,-200 -90,-226 C-20,-246 60,-246 120,-220 C210,-180 236,-60 198,60 Z', '#2a1b17', W);
  s += EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9) + C(-162, 86, 16, COR.ouro, 6) + C(162, 86, 16, COR.ouro, 6);
  s += P(CAB_RED, pele, W);
  s += P('M-158,-40 C-130,-150 -40,-190 30,-176 C-10,-140 -40,-100 -60,-80 C-20,-130 80,-160 158,-40 C150,-160 80,-208 0,-208 C-90,-208 -150,-160 -158,-40 Z', '#2a1b17', 9);
  s += olho(-66, 16, o.olhos || 'normal', o.gx || 0, o.gy || 0, pele, 44) + olho(68, 16, o.olhos || 'normal', o.gx || 0, o.gy || 0, pele, 44);
  s += bochecha(-104, 96, 0.4) + bochecha(104, 96, 0.4) + boca(0, 112, o.boca || 'sorriso');
  return s;
}
function mae(o = {}) {
  return corpo({ ...o, pele: '#c58662', roupa: '#7b5ea7', avental: '#d6334a', cabeca: maeCabeca(o), bracos: o.bracos ? BRACOS[o.bracos] || o.bracos : BRACOS.solto });
}
function tiaCabeca(o = {}) {
  const pele = '#f1bf9b', cab = '#c8462e';
  const r = rng(7);
  let nuvem = '';
  const pts = [];
  for (let i = 0; i < 16; i++) { const a = Math.PI * (0.85 + i * 0.1); pts.push([Math.cos(a) * 250, -40 + Math.sin(a) * 270 + 40]); }
  for (const p of pts) nuvem += C(p[0], p[1], 78 + r() * 18, cab, W);
  nuvem += EL(0, -110, 250, 230, cab, 0);
  let s = nuvem;
  s += EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9);
  s += C(-166, 92, 26, 'none', 9, COR.ouro) + C(166, 92, 26, 'none', 9, COR.ouro);
  s += P(CAB_RED, pele, W);
  s += P('M-160,-30 C-150,-150 -60,-215 40,-200 C120,-190 165,-120 160,-30 C120,-110 60,-140 -10,-140 C-80,-140 -130,-90 -160,-30 Z', cab, 9);
  s += olho(-66, 18, o.olhos || 'normal', o.gx || 0, o.gy || 0, pele, 40) + olho(68, 18, o.olhos || 'normal', o.gx || 0, o.gy || 0, pele, 40);
  // óculos gatinho
  s += P('M-150,-14 L-12,-6 L-22,52 L-122,56 Z M150,-14 L12,-6 L22,52 L122,56 Z', 'none', 12, '#8e2fa8') + P('M-150,-14 l-26,-24 M150,-14 l26,-24', 'none', 12, '#8e2fa8') + P('M-12,8 L12,8', 'none', 10, '#8e2fa8');
  s += bochecha(-104, 100, 0.45) + bochecha(104, 100, 0.45) + boca(0, 118, o.boca || 'batom');
  s += C(40, 140, 5, OL, 0); // pinta
  return s;
}
function tia(o = {}) {
  let est = '';
  const r = rng(3);
  for (let i = 0; i < 18; i++) { const x = -150 + r() * 300, y = -390 + r() * 250; est += EL(x, y, 16, 11, '#7a4a1a', 0, OL, `transform="rotate(${f2(r() * 90)} ${f2(x)} ${f2(y)})"`); }
  return corpo({ ...o, pele: '#f1bf9b', roupa: '#e7a33e', estampa: est, cabeca: tiaCabeca(o), calca: '#4a2d5f', bracos: o.bracos ? BRACOS[o.bracos] || o.bracos : BRACOS.solto });
}
function voCabeca(o = {}) {
  const pele = '#e9b58f', cab = '#e7e7ef';
  let s = C(0, -236, 84, cab, W) + P('M-30,-300 L40,-270', 'none', 8, '#b07a3a');
  s += P('M-186,40 C-214,-80 -180,-206 -70,-226 C0,-238 70,-236 120,-220 C200,-180 220,-70 188,40 Z', cab, W);
  s += EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9);
  s += P(CAB_RED, pele, W);
  s += P('M-158,-40 C-130,-150 -60,-190 0,-190 C60,-190 130,-150 158,-40 C120,-120 60,-140 0,-130 C-60,-140 -120,-120 -158,-40 Z', cab, 9);
  s += olho(-66, 20, o.olhos || 'feliz', o.gx || 0, o.gy || 0, pele, 36) + olho(68, 20, o.olhos || 'feliz', o.gx || 0, o.gy || 0, pele, 36);
  s += C(-66, 20, 52, 'none', 9, '#7a5a3a') + C(68, 20, 52, 'none', 9, '#7a5a3a') + P('M-14,16 L16,16', 'none', 8, '#7a5a3a');
  s += P('M-120,-60 Q-90,-74 -60,-64 M60,-64 Q90,-74 120,-60', 'none', 6, '#9a8a8a');
  s += bochecha(-104, 104, 0.5) + bochecha(104, 104, 0.5) + boca(0, 120, o.boca || 'sorriso', 0.9);
  return s;
}
function vo(o = {}) {
  return corpo({ ...o, pele: '#e9b58f', roupa: '#b89ad6', colar: true, saia: true, calca: '#6a5a7a', cabeca: voCabeca(o), bracos: o.bracos ? BRACOS[o.bracos] || o.bracos : BRACOS.solto });
}
function vizinhaCabeca(o = {}) {
  const pele = '#a8704f';
  let s = P('M-190,40 C-220,-80 -186,-206 -70,-228 C0,-240 70,-238 120,-222 C204,-184 224,-70 190,40 Z', '#3a2a22', W);
  for (const [x, y, a] of [[-150, -150, -40], [-70, -224, -10], [20, -236, 10], [110, -206, 35], [170, -120, 60]]) s += G(R(-30, -24, 60, 48, 20, '#ff8fb5', 8), x, y, 1, a);
  s += EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9);
  s += P(CAB_RED, pele, W);
  s += olho(-66, 18, o.olhos || 'bravo', o.gx || 0, o.gy || 0, pele, 40) + olho(68, 18, o.olhos || 'bravo', o.gx || 0, o.gy || 0, pele, 40);
  s += boca(0, 116, o.boca || 'aberto', 0.8);
  return s;
}
function vizinha(o = {}) {
  return corpo({ ...o, pele: '#a8704f', roupa: '#6fb3d9', calca: '#3c5a74', cabeca: vizinhaCabeca(o), bracos: o.bracos ? BRACOS[o.bracos] || o.bracos : BRACOS.solto });
}
function atrizCabeca(o = {}) {
  const pele = '#e8ad86', cab = '#f2cf63';
  let s = P('M-200,260 C-250,60 -220,-200 -80,-230 C0,-246 80,-240 140,-210 C230,-160 250,40 200,260 Z', cab, W);
  s += EL(-160, 30, 24, 34, pele, 9) + EL(160, 30, 24, 34, pele, 9);
  s += P(CAB_RED, pele, W);
  s += P('M-160,-20 C-140,-170 -20,-226 60,-200 C140,-176 170,-100 160,-20 C110,-120 20,-150 -60,-120 C-110,-100 -140,-60 -160,-20 Z', cab, 9);
  s += P('M-150,-6 L-14,-6 L-24,60 L-120,60 Z M150,-6 L14,-6 L24,60 L120,60 Z', OL, 8) + P('M-14,10 L14,10', 'none', 8) + P('M-120,6 L-80,6 M40,6 L80,6', 'none', 5, '#fff');
  s += boca(0, 118, o.boca || 'batom') + C(-46, 150, 0, 'none', 0);
  return s;
}
function atriz(o = {}) {
  return corpo({ ...o, pele: '#e8ad86', roupa: '#c72c48', saia: true, calca: '#c72c48', cabeca: atrizCabeca(o), bracos: o.bracos ? BRACOS[o.bracos] || o.bracos : BRACOS.cintura });
}

// rosto procedural para os 43 parentes
function parente(seed, o = {}) {
  const r = rng(seed * 97 + 13);
  const peles = ['#f1c6a5', '#e0a27a', '#c58662', '#a8704f', '#8a5a3c', '#f3d0b5', '#d99a74'];
  const cabelos = ['#2a1b17', '#6b3f1f', '#c8462e', '#e7e7ef', '#f2cf63', '#3a2a22', '#8a8a8a', '#b5651d'];
  const pele = peles[Math.floor(r() * peles.length)], cab = cabelos[Math.floor(r() * cabelos.length)], est = Math.floor(r() * 5);
  let s = '';
  if (est === 1) s += C(0, -150, 60, cab, 9); // coque
  if (est === 3) s += P('M-150,120 C-190,-40 -160,-190 0,-196 C160,-190 190,-40 150,120 Z', cab, 9); // cabelo longo
  s += P(CAB_RED, pele, 9);
  if (est !== 4) s += P('M-160,-30 C-150,-160 -60,-212 0,-210 C80,-212 160,-150 160,-30 C120,-110 40,-140 -20,-130 C-80,-130 -130,-90 -160,-30 Z', cab, 9);
  else s += P('M-160,-10 C-160,-60 -150,-90 -130,-110 M160,-10 C160,-60 150,-90 130,-110', 'none', 22, cab);
  const tipoOlho = o.olhos || 'normal';
  s += olho(-62, 24, tipoOlho, o.gx || 0, o.gy || 0, pele, 36) + olho(64, 24, tipoOlho, o.gx || 0, o.gy || 0, pele, 36);
  if (r() < 0.3) s += C(-62, 24, 50, 'none', 8) + C(64, 24, 50, 'none', 8) + P('M-12,20 L14,20', 'none', 8);
  if (r() < 0.25 && est !== 3) s += P('M-60,118 Q0,96 60,118 Q0,140 -60,118 Z', cab, 7); // bigode
  s += boca(0, 120, o.boca || ['sorriso', 'o', 'malandro', 'aberto'][Math.floor(r() * 4)], 0.8);
  return G(s, o.x || 0, o.y || 0, o.s || 1);
}

// ------------------------------------------------------------------ objetos
function espada(o = {}) {
  // espada de madeira com runas que brilham (como na foto de perfil); ponta para cima, centro no cabo
  const g = o.brilho === undefined ? 1 : o.brilho;
  let s = '';
  if (g > 0) s += `<ellipse cx="0" cy="-330" rx="${150 + 40 * g}" ry="${430}" fill="url(#gBrilho)" opacity="${f2(0.55 * g)}"/>`;
  s += P('M-34,-60 L-40,-560 L0,-660 L40,-560 L34,-60 Z', '#8a5a34', W) + P('M-6,-80 L-8,-560', 'none', 6, '#6b4426');
  const runas = ['M-14,-520 l18,16 l-18,16', 'M0,-460 l0,40 M-16,-444 l32,0', 'M-16,-380 l32,0 l-32,30 l32,0', 'M0,-300 l-16,22 l16,22 l16,-22 Z', 'M-14,-210 l14,-20 l14,20'];
  for (const d of runas) s += P(d, 'none', 14, '#bff4ff', `opacity="${f2(0.4 + 0.6 * g)}"`) + P(d, 'none', 7, '#ffffff');
  s += R(-120, -70, 240, 40, 18, '#8a5a34', W) + R(-24, -40, 48, 110, 14, '#6b4426', W) + C(0, 86, 24, '#8a5a34', 9);
  return G(s, o.x || 0, o.y || 0, o.s || 1, o.r || 0);
}
function peruca(x, y, s = 1, seed = 4) {
  const r = rng(seed);
  let out = '';
  const cores = ['#ff5fa2', '#ff7ab8', '#ff4f97'];
  const pts = [];
  for (let i = 0; i < 26; i++) { const a = Math.PI * (0.95 + r() * 1.1), rr = 120 + r() * 70; pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.85 + 40]); }
  pts.push([-170, 120], [170, 120], [-190, 200], [190, 200], [-180, 280], [180, 280]);
  for (const p of pts) out += C(p[0], p[1], 46 + r() * 18, cores[Math.floor(r() * 3)], 9);
  for (let i = 0; i < 16; i++) out += brilho(-170 + r() * 340, -150 + r() * 380, 14 + r() * 10, i % 2 ? '#ffe36b' : '#7ee6ff');
  return G(out, x, y, s);
}
function esfregao(o = {}) {
  // esfregão de pé, com os fios para cima (vira "cabelo"); o.peruca, o.rosto
  let s = R(-14, -40, 28, 760, 12, '#c9935a', W); // cabo
  s += P('M-150,690 L150,690 L120,900 L-120,900 Z', '#3d7bd9', W) + P('M-150,690 C-150,600 150,600 150,690', 'none', 9) + R(-160, 676, 320, 30, 12, '#2d63b8', 8);
  // fios do esfregão no topo
  const r = rng(11);
  let fios = '';
  for (let i = 0; i < 22; i++) {
    const x0 = -60 + r() * 120, x1 = -190 + r() * 380, y1 = -60 + r() * 200;
    fios += P(`M${f2(x0)},-40 Q${f2((x0 + x1) / 2 + (r() - 0.5) * 80)},${f2(-200 + r() * 60)} ${f2(x1)},${f2(-200 + y1)}`, 'none', 26, OL) +
      P(`M${f2(x0)},-40 Q${f2((x0 + x1) / 2 + (r() - 0.5) * 80)},${f2(-200 + r() * 60)} ${f2(x1)},${f2(-200 + y1)}`, 'none', 14, '#c3c8cf');
  }
  s += fios;
  if (o.peruca) s += peruca(0, -200, 0.95 * o.peruca, 4);
  if (o.rosto) s += G(rostoEsfregao(), 0, -150, 1, -4);
  return G(s, o.x || 0, o.y || 0, o.s || 1, o.r || 0);
}
function rostoEsfregao() {
  return R(-90, -80, 180, 160, 10, '#fffdf6', 8) +
      P('M-60,-30 Q-38,-50 -16,-30 M16,-30 Q38,-50 60,-30', 'none', 7) + P('M-60,-34 l-10,-14 M-50,-40 l-4,-16 M60,-34 l10,-14 M50,-40 l4,-16', 'none', 5) +
      C(-38, -20, 9, OL, 0) + C(38, -20, 9, OL, 0) + P('M-34,26 Q-16,12 0,22 Q16,12 34,26 Q0,52 -34,26 Z', '#d0284e', 6) + EL(-56, 14, 16, 9, '#ff9aa8', 0) + EL(56, 14, 16, 9, '#ff9aa8', 0) +
      R(-110, -92, 60, 26, 4, '#e9d8a6', 0, OL, 'transform="rotate(-24 -80 -80)" opacity="0.92"') + R(50, -92, 60, 26, 4, '#e9d8a6', 0, OL, 'transform="rotate(24 80 -80)" opacity="0.92"');
}
function copo(x, y, s = 1, seed = 1) {
  const r = rng(seed);
  const tint = ['#cfe9f7', '#f7e3c2', '#e6f2d0', '#f5d6e0'][Math.floor(r() * 4)];
  let c = P('M-34,-90 L34,-90 L26,0 L-26,0 Z', tint, 7);
  c += P('M-28,-40 L28,-40 L24,0 L-24,0 Z', ['#8a5a34', '#b5651d', '#6b8e23', '#7a3b5a'][Math.floor(r() * 4)], 0, OL, 'opacity="0.75"');
  c += P('M-34,-90 L34,-90 L26,0 L-26,0 Z', 'none', 7);
  return G(c, x, y, s, (r() - 0.5) * 10);
}
function presente(x, y, s = 1, cor = '#d6334a', fita = '#f2c14e') {
  return G(R(-120, -100, 240, 200, 16, cor, W) + R(-18, -100, 36, 200, 0, fita, 8) + R(-130, -130, 260, 56, 14, cor, W) + R(-20, -130, 40, 56, 0, fita, 8) +
    P('M0,-130 C-40,-200 -120,-190 -90,-150 C-70,-126 -30,-130 0,-130 C30,-130 70,-126 90,-150 C120,-190 40,-200 0,-130 Z', fita, 8), x, y, s);
}
function relogio(x, y, s, h, m) {
  let c = C(0, 0, 220, '#fff8e7', 14) + C(0, 0, 196, 'none', 6, '#e0d5bd');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c += P(`M${f2(Math.sin(a) * 170)},${f2(-Math.cos(a) * 170)} L${f2(Math.sin(a) * 190)},${f2(-Math.cos(a) * 190)}`, 'none', 10); }
  const ah = ((h % 12) + m / 60) / 12 * Math.PI * 2, am = (m / 60) * Math.PI * 2;
  c += P(`M0,0 L${f2(Math.sin(ah) * 100)},${f2(-Math.cos(ah) * 100)}`, 'none', 18) + P(`M0,0 L${f2(Math.sin(am) * 160)},${f2(-Math.cos(am) * 160)}`, 'none', 12) + C(0, 0, 14, OL, 0);
  return G(c, x, y, s);
}

// ------------------------------------------------------------------ celular e conversa
function avatar(x, y, r, quem) {
  const cores = { MAE: '#7b5ea7', TIA: '#e7a33e', VO: '#b89ad6', ADRIAN: COR.tunica, FAMILIA: COR.verde, GRUPO: COR.verm };
  let s = C(x, y, r, cores[quem] || '#888', 6);
  const k = r / 260;
  if (quem === 'MAE') s += G(maeCabeca({ boca: 'sorriso' }), x, y + r * 0.12, k * 1.05);
  else if (quem === 'TIA') s += G(tiaCabeca({}), x, y + r * 0.18, k * 0.9);
  else if (quem === 'VO') s += G(voCabeca({}), x, y + r * 0.15, k);
  else if (quem === 'ADRIAN') s += G(adrianCabeca({}), x, y + r * 0.22, k * 0.95);
  else s += T(x, y + r * 0.35, quem === 'GRUPO' ? '43' : 'F', { size: r * 0.95, stroke: null, fill: '#fff' });
  return `<clipPath id="av${Math.round(x)}${Math.round(y)}"><circle cx="${x}" cy="${y}" r="${r - 3}"/></clipPath>` +
    C(x, y, r, cores[quem] || '#888', 0) + `<g clip-path="url(#av${Math.round(x)}${Math.round(y)})">${s}</g>` + C(x, y, r, 'none', 6);
}
// mede largura aproximada de texto Inter
const larg = (s, size, wt = 600) => s.length * size * (wt >= 800 ? 0.6 : 0.54);
function balao(x, y, linhas, o = {}) {
  // x,y = canto superior (esq. para recebidas, dir. para enviadas)
  const size = o.size || 40, lh = size * 1.28, pad = 26;
  const ls = Array.isArray(linhas) ? linhas : [linhas];
  const autor = o.autor ? 1 : 0;
  const w = Math.max(...ls.map((l) => larg(l, size, o.wt || 600)), o.autor ? larg(o.autor, size * 0.72, 800) : 0, 120) + pad * 2 + (o.ticks ? 50 : 0);
  const h = ls.length * lh + pad * 1.5 + (autor ? size * 0.9 : 0) + size * 0.55;
  const dir = o.lado === 'dir';
  const x0 = dir ? x - w : x;
  const cor = o.cor || (dir ? '#d7f7c4' : '#ffffff');
  let s = R(x0, y, w, h, 26, cor, 6);
  s += dir ? P(`M${x - 10},${y + 16} L${x + 18},${y + 6} L${x - 4},${y + 40}`, cor, 0) : P(`M${x + 10},${y + 16} L${x - 18},${y + 6} L${x + 4},${y + 40}`, cor, 0);
  let ty = y + pad + size * 0.82;
  if (autor) { s += T(x0 + pad, ty - size * 0.1, o.autor, { size: size * 0.72, fill: o.corAutor || '#c2185b', stroke: null, anchor: 'start', wt: 800 }); ty += size * 0.9; }
  for (const l of ls) { s += T(x0 + pad, ty, l, { size, fill: OL, stroke: null, anchor: 'start', wt: o.wt || 600 }); ty += lh; }
  s += T(x0 + w - pad - (o.ticks ? 50 : 0), y + h - 14, o.hora || '03:12', { size: size * 0.55, fill: '#7a7a85', stroke: null, anchor: 'end', wt: 600 });
  if (o.ticks) s += P(`M${x0 + w - 66},${y + h - 30} l10,10 l18,-20 M${x0 + w - 50},${y + h - 22} l4,2 l18,-20`, 'none', 5, o.lido ? '#2b9be6' : '#9a9aa5');
  return { svg: s, w, h };
}
function celular(cx, cy, w, h, tela, o = {}) {
  // tela: função (sw, sh) -> svg em coordenadas da tela
  const sw = w - 44, sh = h - 60;
  const id = `tel${Math.round(cx)}${Math.round(cy)}${Math.round(w)}`;
  let s = R(-w / 2, -h / 2, w, h, 70, '#1c1a24', W) + R(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 64, '#2c2a36', 0);
  s += `<clipPath id="${id}"><rect x="${-sw / 2}" y="${-sh / 2}" width="${sw}" height="${sh}" rx="50"/></clipPath>`;
  s += `<g clip-path="url(#${id})"><g transform="translate(${-sw / 2} ${-sh / 2})">${R(0, 0, sw, sh, 0, o.fundo || '#efe7dc', 0)}${tela(sw, sh)}</g></g>`;
  s += R(-60, -h / 2 + 26, 120, 26, 13, '#1c1a24', 0);
  return G(s, cx, cy, o.s || 1, o.r || 0);
}
function cabecalho(sw, nome, sub, quem, cor = '#1f6f6a') {
  return R(0, 0, sw, 210, 0, cor, 0) + P(`M40,138 l-18,-18 l18,-18`, 'none', 8, '#fff') + avatar(120, 120, 54, quem) +
    T(196, 112, nome, { size: 46, fill: '#fff', stroke: null, anchor: 'start', wt: 800 }) +
    T(196, 160, sub, { size: 32, fill: '#cfe9e4', stroke: null, anchor: 'start', wt: 600 });
}
function barraMsg(sw, sh, texto = 'Mensagem') {
  return R(18, sh - 120, sw - 140, 92, 46, '#fff', 0) + T(60, sh - 60, texto, { size: 36, fill: '#9a9aa5', stroke: null, anchor: 'start', wt: 600 }) +
    C(sw - 66, sh - 74, 46, '#1f6f6a', 0) + P(`M${sw - 84},${sh - 96} L${sw - 44},${sh - 74} L${sw - 84},${sh - 52} L${sw - 76},${sh - 74} Z`, '#fff', 0);
}
function digitando(x, y, t) {
  let s = R(x, y, 150, 80, 30, '#fff', 6);
  for (let i = 0; i < 3; i++) s += C(x + 42 + i * 33, y + 40 - Math.max(0, Math.sin(t * 9 - i * 0.9)) * 10, 10, '#8a8a95', 0);
  return s;
}

// ------------------------------------------------------------------ cenários (1080 x 1920)
function defs() {
  return `<radialGradient id="gBrilho"><stop offset="0" stop-color="#9eeaff" stop-opacity="1"/><stop offset="1" stop-color="#4fc3ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="gTela" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#bfe6ff" stop-opacity="0.85"/><stop offset="1" stop-color="#5aa9ff" stop-opacity="0"/></radialGradient>
  <linearGradient id="gNoite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e1230"/><stop offset="1" stop-color="#263578"/></linearGradient>
  <linearGradient id="gQuente" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dcae"/><stop offset="1" stop-color="#eebd7d"/></linearGradient>
  <linearGradient id="gNatal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c1622"/><stop offset="1" stop-color="#9c2a36"/></linearGradient>
  <radialGradient id="gVinheta" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>
  <radialGradient id="gLuz" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.9"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>`;
}
function estrelas(seed, n, area = [0, 0, 1080, 1100], t = 0) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = area[0] + r() * area[2], y = area[1] + r() * area[3], rr = 2 + r() * 5, tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
    s += C(x, y, rr, '#fff', 0, OL, `opacity="${f2(0.35 + 0.5 * tw)}"`);
  }
  return s;
}
function quartoNoite(t = 0, o = {}) {
  let s = R(-300, -300, 1680, 2520, 0, 'url(#gNoite)', 0);
  // janela com lua (rima com a foto de perfil)
  s += R(560, 380, 400, 470, 18, '#121a46', W) + `<g>${estrelas(5, 26, [580, 400, 360, 430], t)}</g>` + C(820, 520, 86, '#f4e7b5', 0) + C(790, 500, 22, '#e8d79a', 0) +
    P('M760,380 L760,850 M560,615 L960,615', 'none', 14) + R(540, 840, 440, 34, 10, '#3a3f78', 9);
  // pôster de espada
  s += R(110, 470, 260, 340, 12, '#2f3a7a', 8) + G(espada({ brilho: 0.6 }), 240, 790, 0.42, 20);
  // chão e cama
  s += R(-300, 1380, 1680, 900, 0, '#241d3a', 0) + P('M-300,1380 L1380,1380', 'none', 10);
  if (!o.semCama) s += R(-60, 1200, 1200, 260, 40, '#3d5bd1', W) + R(-60, 1170, 360, 120, 50, '#f2efe6', W) + R(-80, 1400, 1240, 120, 20, '#5a3b2a', W);
  if (o.copos) { for (let i = 0; i < o.copos; i++) s += copo(120 + (i % 12) * 74, 1360 - Math.floor(i / 12) * 92, 1, i + 3); }
  return s;
}
function cozinha() {
  let s = R(-300, -300, 1680, 2520, 0, 'url(#gQuente)', 0);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 6; j++) s += R(-100 + i * 90, 930 + j * 90, 90, 90, 0, (i + j) % 2 ? '#fdf1dc' : '#e9d5b3', 3, '#d7c09a');
  s += R(60, 330, 340, 360, 16, '#1d2a5a', W) + C(300, 420, 46, '#f4e7b5', 0) + P('M230,330 L230,690 M60,510 L400,510', 'none', 12);
  s += R(560, 300, 500, 300, 16, '#c5784b', W) + P('M810,300 L810,600', 'none', 9) + C(780, 450, 12, OL, 0) + C(840, 450, 12, OL, 0);
  s += R(-100, 1400, 1300, 560, 0, '#c5784b', W) + R(-100, 1380, 1300, 50, 8, '#e8dccb', W);
  return s;
}
function salaNatal(t = 0) {
  let s = R(-300, -300, 1680, 2520, 0, 'url(#gNatal)', 0);
  for (let i = 0; i < 14; i++) s += R(-200 + i * 110, -300, 50, 2520, 0, '#ffffff', 0, OL, 'opacity="0.05"');
  // guirlanda com luzinhas
  let d = 'M-60,250';
  for (let i = 0; i < 8; i++) d += ` Q${-60 + i * 160 + 80},${330} ${-60 + (i + 1) * 160},250`;
  s += P(d, 'none', 26, '#2f8f5b') + P(d, 'none', 6, '#1e6b42');
  const cores = ['#ffd84d', '#ff5f6d', '#7ee6ff', '#9be15d'];
  for (let i = 0; i < 17; i++) { const x = -60 + i * 80, y = i % 2 ? 300 : 266; const on = Math.sin(t * 6 + i) > -0.2; s += C(x, y, 13, on ? cores[i % 4] : '#555', 5); }
  // árvore
  s += R(830, 1240, 70, 110, 6, '#6b4426', 8);
  for (let k = 0; k < 3; k++) s += P(`M${865},${640 + k * 170} L${1060 - k * -10},${1000 + k * 120} L${670 + k * -10},${1000 + k * 120} Z`, '#2f8f5b', W);
  s += estrela(865, 640, 60, COR.ouro, 9);
  for (let i = 0; i < 10; i++) s += C(720 + ((i * 53) % 290), 900 + ((i * 97) % 380), 16, cores[i % 4], 5);
  s += R(-300, 1500, 1680, 800, 0, '#4a1a20', 0);
  return s;
}
function mesaCeia(cx, cy, s = 1, t = 0) {
  let m = EL(0, 120, 560, 70, '#3a1216', 0, OL, 'opacity="0.4"') + R(-560, 0, 1120, 120, 26, '#fff8e7', W) + R(-560, 60, 1120, 140, 10, '#d6334a', W);
  for (const x of [-430, -230, 230, 430]) m += R(x - 10, -110, 20, 110, 6, '#fff', 7) + EL(x, -128, 12, 22 + Math.sin(t * 12 + x) * 3, '#ffd84d', 5);
  // chester
  m += EL(0, -40, 170, 100, '#c9793e', W) + EL(-60, -70, 50, 30, '#e3a066', 0) + R(150, -90, 120, 30, 15, '#c9793e', 8) + C(275, -75, 24, '#fff', 7) +
    R(-270, -90, 120, 30, 15, '#c9793e', 8) + C(-275, -75, 24, '#fff', 7);
  m += EL(-330, -18, 90, 26, '#fff', 7) + EL(330, -18, 90, 26, '#fff', 7) + C(-330, -40, 34, '#9be15d', 7) + C(330, -40, 34, '#f28b39', 7);
  return G(m, cx, cy, s);
}
function fundoLiso(cor) { return R(-300, -300, 1680, 2520, 0, cor, 0); }

// ------------------------------------------------------------------ extras
function oculosEscuros() {
  return P('M-150,-16 L-10,-16 L-24,48 L-126,48 Z M150,-16 L10,-16 L24,48 L126,48 Z', OL, 8) + P('M-10,-6 L10,-6', 'none', 9) +
    P('M-118,-2 L-70,-2 M40,-2 L88,-2', 'none', 7, '#fff') + P('M-150,-16 L-190,-30 M150,-16 L190,-30', 'none', 9);
}
function mosca(x, y, t, seed) {
  const fx = x + Math.sin(t * 5 + seed) * 40 + Math.sin(t * 11 + seed * 2) * 18, fy = y + Math.cos(t * 6 + seed) * 30;
  const asa = 0.6 + 0.4 * Math.sin(t * 60 + seed);
  return EL(fx - 10, fy - 12, 12, 9 * asa, '#dff3ff', 4, OL, 'opacity="0.9"') + EL(fx + 10, fy - 12, 12, 9 * asa, '#dff3ff', 4, OL, 'opacity="0.9"') + C(fx, fy, 9, OL, 0);
}
function iconeOlho(x, y, s = 1) {
  return G(P('M-40,0 Q0,-34 40,0 Q0,34 -40,0 Z', '#fff', 6) + C(0, 0, 12, OL, 0), x, y, s);
}
function mao(x, y, s = 1, r = 0) {
  // mão com indicador esticado (aponta para cima)
  return G(R(-20, -150, 44, 140, 22, COR.peleA, 9) + P('M-60,-40 C-70,40 -40,110 30,110 C90,110 110,50 100,-30 C96,-60 70,-66 60,-40 L60,-60 C58,-90 30,-92 26,-60 L22,-20 L-20,-20 L-20,-30 C-26,-60 -56,-62 -60,-40 Z', COR.peleA, 9), x, y, s, r);
}
function camera(x, y, s = 1) {
  return G(R(-110, -70, 220, 150, 24, '#3a3550', W) + R(-50, -100, 80, 40, 10, '#3a3550', 9) + C(0, 6, 52, '#cfd8e6', W) + C(0, 6, 26, '#1c1a24', 0) + C(-10, -4, 8, '#fff', 0) + C(70, -40, 10, '#ffd84d', 6), x, y, s);
}
function nota(x, y, s = 1, r = 0) {
  return G(R(-120, -60, 240, 120, 14, '#9be17d', W) + C(0, 0, 36, '#7cc865', 8) + T(0, 18, 'R$', { size: 40, fill: '#2f6a2a', stroke: null }) + T(-80, -22, '20', { size: 30, fill: '#2f6a2a', stroke: null }), x, y, s, r);
}
function moeda(x, y, s = 1) { return G(C(0, 0, 40, COR.ouro, 9) + C(0, 0, 26, 'none', 5, '#c99a2e') + T(0, 12, '1', { size: 34, fill: '#8a6420', stroke: null }), x, y, s); }
function porta(x, y, s, numero, aberta = 0) {
  let p = R(-180, -560, 360, 560, 8, '#5a3b2a', W) + R(-150, -530, 300, 530, 6, '#8a5a34', 9);
  p += R(-110, -470, 220, 180, 10, 'none', 7, '#6b4426') + R(-110, -250, 220, 180, 10, 'none', 7, '#6b4426') + C(110, -260, 14, COR.ouro, 6);
  p += R(-60, -620, 120, 54, 10, '#fff8e7', 7) + T(0, -580, numero, { size: 40, fill: OL, stroke: null });
  return G(p, x, y, s);
}
