// Cenas do minidocumentário "Duas receitas, o mesmo nome".
// Cada cena: build() devolve SVG; update(t) ajusta atributos para o tempo t (segundos de vídeo).
(function () {
  const { C, F } = ART;
  const { clamp, lerp, prog, E, keys, fio, attr, op, show, tf, rand, blink } = L;
  const V = TL.V;
  const T = TL.T;
  const SANS = F.sans, SERIF = F.serif, HAND = F.hand;
  const deg = Math.PI / 180;

  function recLabel(id, x = 64, y = 492) {
    return `<g id="${id}" transform="translate(${x} ${y})">
      <rect x="-10" y="-30" width="414" height="50" rx="10" fill="${C.sheet}" opacity="0.88"/>
      <g opacity="0.85"><g transform="translate(10 -9) rotate(-45)"><rect x="-4" y="-16" width="8" height="26" rx="1.5" fill="none" stroke="${C.ink}" stroke-width="2.2"/><path d="M-4 10 L0 18 L4 10" fill="${C.ink}"/></g>
      <text x="32" y="0" style="${SANS};font-weight:600;font-size:23px;letter-spacing:2.2px" fill="${C.ink}">RECONSTITUIÇÃO ILUSTRADA</text>
      </g></g>`;
  }

  // ---------- braço (IK de dois segmentos) ----------
  function setArm(id, S, H, L1, L2, bend, handRot = 0) {
    const dx = H[0] - S[0], dy = H[1] - S[1];
    const d = Math.hypot(dx, dy) || 1;
    const dd = clamp(d, Math.abs(L1 - L2) + 1, L1 + L2 - 0.5);
    const a = Math.atan2(dy, dx);
    const cosA = (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd);
    const A = Math.acos(clamp(cosA, -1, 1));
    const ea = a + bend * A;
    const Ex = S[0] + L1 * Math.cos(ea), Ey = S[1] + L1 * Math.sin(ea);
    const Hx = S[0] + (dx / d) * dd, Hy = S[1] + (dy / d) * dd;
    const p = `M${S[0].toFixed(1)} ${S[1].toFixed(1)} L${Ex.toFixed(1)} ${Ey.toFixed(1)} L${Hx.toFixed(1)} ${Hy.toFixed(1)}`;
    attr(id + '-uo', 'd', p);
    attr(id + '-ui', 'd', p);
    const fx = Hx - Ex, fy = Hy - Ey, fl = Math.hypot(fx, fy) || 1;
    const ux = fx / fl, uy = fy / fl;
    attr(id + '-cuff', 'd', `M${(Hx - ux * 34).toFixed(1)} ${(Hy - uy * 34).toFixed(1)} L${(Hx - ux * 14).toFixed(1)} ${(Hy - uy * 14).toFixed(1)}`);
    const ang = Math.atan2(uy, ux) / deg + handRot;
    tf(id + '-hand', Hx - ux * 12, Hy - uy * 12, 1, ang);
    return [Hx, Hy];
  }
  function eyes(prefix, t, seed) {
    const closed = blink(t, seed) > 0.35;
    for (const e of ['-eL', '-eR']) {
      show(prefix + e + '-open', !closed);
      show(prefix + e + '-closed', closed);
    }
  }
  const P = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
  function path(t, pts) {
    // pts: [[t, [x,y], ease?], ...]
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) {
        const e = pts[i][2] || E.inOut;
        return P(pts[i - 1][1], pts[i][1], e((t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
      }
    }
    return pts[pts.length - 1][1];
  }

  // =====================================================================
  // CENA 1 e 7 — DUAS RECEITAS SOBRE O BALCÃO
  // =====================================================================
  const RA = { x: 300, y: 1040, r: -2.5 };
  const RB = { x: 780, y: 1060, r: 2 };
  const HANDS = {
    A: { sleeve: ART.MARIAM.tunic, cuff: ART.MARIAM.emb, pattern: C.paper, skin: ART.MARIAM.skin, shade: ART.MARIAM.shade },
    B: { sleeve: ART.NADIA.coat, cuff: ART.NADIA.coatL, skin: ART.NADIA.skin, shade: ART.NADIA.shade, mirror: true, ring: true },
  };
  function qmark(id, x, y) {
    return `<g id="${id}" transform="translate(${x} ${y})"><circle r="46" fill="${C.copper}" stroke="${C.sheet}" stroke-width="5"/>
      <text y="22" text-anchor="middle" style="${SERIF};font-weight:700;font-size:64px" fill="${C.sheet}">?</text></g>`;
  }
  function nameTag(id, name, x, y, ax, ay) {
    return `<g id="${id}" transform="translate(${x} ${y})">
      <path d="M0 -58 L${ax - x} ${ay - y}" stroke="${C.copper}" stroke-width="4" stroke-dasharray="2 8" stroke-linecap="round"/>
      <circle cx="${ax - x}" cy="${ay - y}" r="8" fill="${C.copper}"/>
      <rect x="-165" y="-58" width="330" height="116" rx="58" fill="${C.ink}" stroke="${C.copperL}" stroke-width="5"/>
      <text y="24" text-anchor="middle" style="${SERIF};font-weight:700;font-size:68px" fill="${C.sheet}">${name}</text></g>`;
  }
  function portrait(id, who, cx, cy, r) {
    const body = who === 'M' ? ART.mariam(id) : ART.nadia(id);
    return `<clipPath id="${id}-clip"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <g clip-path="url(#${id}-clip)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.wash}"/>
      <circle cx="${cx}" cy="${cy + r * 0.9}" r="${r * 1.1}" fill="${C.wash2}" opacity="0.5"/>
      <g transform="translate(${cx} ${cy + 150 * 0.95}) scale(0.95)">${body}</g></g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.ink}" stroke-width="4"/>`;
  }

  const S1 = {
    id: 'tbl',
    build() {
      let s = `<g id="tbl"><g id="tbl-cam">`;
      s += ART.counterTop('tbl-ct');
      s += `<g id="tbl-rApos">${ART.receipt('tbl-rA', 'A')}</g>`;
      s += `<g id="tbl-rBpos">${ART.receipt('tbl-rB', 'B')}</g>`;
      s += `<g id="tbl-eq" transform="translate(540 962)"><circle r="38" fill="${C.sheet}" stroke="${C.copper}" stroke-width="4"/>
        <path d="M-17 -9 H17 M-17 9 H17" stroke="${C.copper}" stroke-width="7" stroke-linecap="round"/></g>`;
      s += `<g id="tbl-hApos">${ART.handTop('tbl-hA', HANDS.A)}</g>`;
      s += `<g id="tbl-hBpos">${ART.handTop('tbl-hB', HANDS.B)}</g>`;
      s += qmark('tbl-qA', 476, 742) + qmark('tbl-qB', 952, 770);
      s += nameTag('tbl-nA', 'Mariam', 300, 1130, 298, 1000);
      s += nameTag('tbl-nB', 'Nadia', 782, 1158, 780, 1032);
      s += `</g>`;
      s += recLabel('tbl-label');
      // cartela das personagens
      s += `<g id="tbl-cast"><rect width="1080" height="1920" fill="${C.paper}" opacity="0.62"/>
        <g id="tbl-castCard" transform="translate(540 1010)">
        <rect x="-445" y="-275" width="890" height="545" rx="22" fill="${C.ink}" opacity="0.15" transform="translate(8 12)"/>
        <rect x="-445" y="-275" width="890" height="545" rx="22" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3"/>
        <text y="-212" text-anchor="middle" style="${SANS};font-weight:700;font-size:25px;letter-spacing:4px" fill="${C.ink2}">PERSONAGENS ILUSTRATIVAS</text>
        ${portrait('cM', 'M', -205, -20, 140)}${portrait('cN', 'N', 205, -20, 140)}
        <text x="-205" y="200" text-anchor="middle" style="${SERIF};font-weight:600;font-size:60px" fill="${C.ink}">Mariam</text>
        <text x="205" y="200" text-anchor="middle" style="${SERIF};font-weight:600;font-size:60px" fill="${C.ink}">Nadia</text>
        </g></g>`;
      // final
      s += `<rect id="tbl-veil" width="1080" height="1920" fill="${C.paper}" opacity="0"/>`;
      s += `<g id="tbl-final" transform="translate(540 960)">
        <text y="-40" text-anchor="middle" style="${SERIF};font-weight:700;font-size:118px" fill="${C.ink}">Onde está</text>
        <text y="100" text-anchor="middle" style="${SERIF};font-weight:700;font-size:118px" fill="${C.ink}">o meu <tspan fill="${C.copper}">nome?</tspan></text>
        <line x1="-120" y1="170" x2="120" y2="170" stroke="${C.copper}" stroke-width="5" stroke-linecap="round"/></g>`;
      s += `</g>`;
      return s;
    },
    // posiciona receitas e mãos (animação de depósito começando em t0)
    deposit(t, t0) {
      const items = [
        { k: 'A', R: RA, start: t0, ang: 14, from: [-280, 960], back: [-240, 1000] },
        { k: 'B', R: RB, start: t0 + 0.17, ang: -12, from: [280, 960], back: [250, 1000] },
      ];
      for (const it of items) {
        const p = E.out(prog(t, it.start, it.start + 0.45));
        const ox = it.from[0] * (1 - p), oy = it.from[1] * (1 - p);
        const lift = 1 - p;
        tf(`tbl-r${it.k}pos`, it.R.x + ox, it.R.y + oy, 1 + 0.035 * lift, it.R.r);
        attr(`tbl-r${it.k}-sh`, 'transform', `translate(${(8 + 14 * lift).toFixed(1)} ${(12 + 22 * lift).toFixed(1)})`);
        const q = E.in2(prog(t, it.start + 0.72, it.start + 1.3));
        const a = it.R.r * deg;
        const ax = it.R.x - Math.sin(a) * 236, ay = it.R.y + Math.cos(a) * 236;
        tf(`tbl-h${it.k}pos`, ax + ox + it.back[0] * q, ay + oy + it.back[1] * q, 1, it.R.r + it.ang);
        show(`tbl-h${it.k}pos`, t < it.start + 1.32);
      }
    },
    update(t) {
      const final = t >= T.s7[0] - 0.01;
      this.deposit(t, final ? T.s7[0] : 0);
      // câmera
      const cs = final ? 1 : keys(t, [[0, 1], [V(6.2), 1], [V(9.2), 1.1], [V(12.25), 1.1], [V(13.1), 1]]);
      tf('tbl-cam', 540 - cs * 540, 960 - cs * 960, cs);
      op('tbl-label', final ? fio(t, T.s7[0] + 0.1, V(90.0), 0.3, 0.3) : fio(t, 0.25, V(14.4), 0.35, 0.3));
      // destaque dos campos
      let g = 0;
      if (!final) {
        g = 0.2 * fio(t, V(9.7), V(14.35), 0.3, 0.4) + 0.22 * Math.max(0, Math.sin(prog(t, V(11.62), V(12.45)) * Math.PI));
      } else {
        g = 0.16 * fio(t, V(82.0), V(90.0), 0.3, 0.4);
      }
      attr('tbl-rA-glow', 'opacity', g);
      attr('tbl-rB-glow', 'opacity', g);
      const eqp = final ? 0 : fio(t, V(10.15), V(14.35), 0.01, 0.3);
      op('tbl-eq', eqp);
      tf('tbl-eq', 540, 962, E.outBack(prog(t, V(10.15), V(10.5))));
      const qa = final ? 0 : fio(t, V(12.6), V(14.4), 0.01, 0.3);
      op('tbl-qA', qa); op('tbl-qB', qa);
      tf('tbl-qA', 476, 742, E.outBack(prog(t, V(12.6), V(12.92))));
      tf('tbl-qB', 952, 770, E.outBack(prog(t, V(12.72), V(13.04))));
      // cartela das personagens
      const cp = final ? 0 : fio(t, V(14.42), V(16.27), 0.3, 0.28);
      op('tbl-cast', cp);
      if (cp > 0) {
        tf('tbl-castCard', 540, 1010 + 40 * (1 - E.out(prog(t, V(14.42), V(14.85)))), 1);
        eyes('cM', t, 3); eyes('cN', t, 7);
      }
      // nomes sobrepostos no final
      const na = final ? fio(t, V(82.04), 999, 0.01, 0) : 0;
      const nb = final ? fio(t, V(82.91), 999, 0.01, 0) : 0;
      op('tbl-nA', na); op('tbl-nB', nb);
      tf('tbl-nA', 300, 1130, 0.6 + 0.4 * E.outBack(prog(t, V(82.04), V(82.36))));
      tf('tbl-nB', 782, 1158, 0.6 + 0.4 * E.outBack(prog(t, V(82.91), V(83.23))));
      // cartela final
      const fv = final ? E.out(prog(t, V(89.95), V(90.5))) : 0;
      op('tbl-veil', 0.94 * fv);
      const fq = final ? E.out(prog(t, V(90.06), V(90.6))) : 0;
      op('tbl-final', fq);
      tf('tbl-final', 540, 960 + 30 * (1 - fq), 1);
    },
  };

  // =====================================================================
  // CENA 2 — A FOLHA VIRA MAPA
  // =====================================================================
  const MD = window.MAP_DATA;
  const MS = 0.62, MX = 540 - 133 * MS, MY = 960 - 106 * MS;
  const toSheet = (X, Y) => [MX + X * MS, MY + Y * MS];
  const lonlat = (lon, lat) => toSheet((lon - MD.projection.lon0) * MD.projection.kx, (MD.projection.lat0 - lat) * MD.projection.k);
  const BS = toSheet(MD.centroids.Balkh[0], MD.centroids.Balkh[1]);

  function mapDefs() {
    let s = `<g id="mapArt">`;
    s += `<rect x="120" y="380" width="840" height="1160" fill="#E9E1CF"/>`;
    for (let y = 392; y < 1540; y += 13) s += `<line x1="120" y1="${y}" x2="960" y2="${y}" stroke="${C.ink}" stroke-width="1" opacity="0.045"/>`;
    s += `<g transform="translate(${MX.toFixed(2)} ${MY.toFixed(2)}) scale(${MS})">`;
    s += `<path d="${MD.land}" fill="#F7F1E5"/>`;
    // graticula
    const P0 = MD.projection;
    for (let lon = 55; lon <= 80; lon += 5) {
      const x = (lon - P0.lon0) * P0.kx;
      s += `<line x1="${x.toFixed(1)}" y1="-1400" x2="${x.toFixed(1)}" y2="1600" stroke="${C.ink2}" stroke-width="0.8" opacity="0.18" vector-effect="non-scaling-stroke"/>`;
    }
    for (let lat = 25; lat <= 45; lat += 5) {
      const y = (P0.lat0 - lat) * P0.k;
      s += `<line x1="-1400" y1="${y}" x2="1600" y2="${y}" stroke="${C.ink2}" stroke-width="0.8" opacity="0.18" vector-effect="non-scaling-stroke"/>`;
    }
    for (const [k, d] of Object.entries(MD.countries)) {
      s += `<path d="${d}" fill="none" stroke="${C.inkSoft}" stroke-width="1.3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }
    s += `<path d="${MD.afg}" fill="#EBDFC6"/>`;
    for (const [k, d] of Object.entries(MD.provinces)) {
      s += `<path d="${d}" fill="none" stroke="#B9AE98" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }
    s += `<path id="m-balkhFill" d="${MD.provinces.Balkh}" fill="${C.copper}" opacity="0"/>`;
    s += `<path d="${MD.afg}" fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    s += `<path id="m-balkhLine" d="${MD.provinces.Balkh}" fill="none" stroke="${C.copperD}" stroke-width="4.5" stroke-linejoin="round" pathLength="1" stroke-dasharray="0 1" vector-effect="non-scaling-stroke"/>`;
    s += `</g>`;
    s += `<rect x="138" y="398" width="804" height="1124" fill="none" stroke="${C.ink}" stroke-width="2.2" vector-effect="non-scaling-stroke"/>`;
    s += `<rect x="146" y="406" width="788" height="1108" fill="none" stroke="${C.ink}" stroke-width="0.8" vector-effect="non-scaling-stroke"/>`;
    s += `</g>`;
    s += `<clipPath id="qBR"><rect x="540" y="960" width="420" height="580"/></clipPath>`;
    s += `<clipPath id="qBL"><rect x="120" y="960" width="420" height="580"/></clipPath>`;
    s += `<clipPath id="qTop"><rect x="120" y="380" width="840" height="580"/></clipPath>`;
    return s;
  }

  function mapLabel(id, text, size, color, weight = 600, ls = 4, fam = SANS) {
    return `<text id="${id}" text-anchor="middle" style="${fam};font-weight:${weight};font-size:${size}px;letter-spacing:${ls}px;paint-order:stroke" stroke="#F7F1E5" stroke-width="6" stroke-linejoin="round" fill="${color}">${text}</text>`;
  }

  // âncoras conferidas: cada rótulo (centro e pontas) cai dentro do país correspondente
  const OVER_LABELS = [
    { id: 'mlo-IRN', text: 'IRÃ', sheet: lonlat(60.3, 32.5) },
    { id: 'mlo-TKM', text: 'TURCOMENISTÃO', sheet: lonlat(62.6, 38.7) },
    { id: 'mlo-UZB', text: 'UZBEQUISTÃO', sheet: lonlat(64.6, 40.7) },
    { id: 'mlo-TJK', text: 'TAJIQUISTÃO', sheet: lonlat(70.8, 38.9) },
    { id: 'mlo-PAK', text: 'PAQUISTÃO', sheet: lonlat(68.6, 28.0) },
  ];
  const DETAIL_LABELS = [
    { id: 'mld-uzb', text: 'UZBEQUISTÃO', sheet: lonlat(66.4, 38.35) },
    { id: 'mld-tjk', text: 'TAJIQUISTÃO', sheet: lonlat(69.3, 38.05) },
    { id: 'mld-afg', text: 'AFEGANISTÃO', sheet: lonlat(66.9, 35.05), big: true },
  ];

  const S2 = {
    id: 'map',
    defs: mapDefs,
    build() {
      let s = `<g id="map"><g id="m-cam">`;
      s += ART.counterTop('m-ct');
      s += `<g id="m-rApos">${ART.receipt('m-rA', 'A')}</g>`;
      s += `<g id="m-sheet">`;
      s += `<rect id="m-shadow" fill="${C.ink}" opacity="0.18"/>`;
      s += `<g clip-path="url(#qBR)"><use href="#mapArt"/></g>`;
      s += `<g id="m-flapBack"><g clip-path="url(#qBL)"><use href="#mapArt"/></g><rect id="m-flapBackShade" x="120" y="960" width="420" height="580" fill="${C.ink}" opacity="0"/></g>`;
      s += `<g id="m-flapFront"><g transform="translate(750 1250)">${ART.receipt('m-rB', 'B')}</g><rect id="m-flapFrontShade" x="540" y="960" width="420" height="580" fill="${C.ink}" opacity="0"/></g>`;
      s += `<g id="m-top"><g clip-path="url(#qTop)"><use href="#mapArt"/></g><rect id="m-topShade" x="120" y="380" width="840" height="580" fill="${C.ink}" opacity="0"/></g>`;
      s += `<g id="m-creases"><line x1="540" y1="380" x2="540" y2="1540" stroke="${C.ink}" stroke-width="2" opacity="0.22" vector-effect="non-scaling-stroke"/>
        <line x1="120" y1="960" x2="960" y2="960" stroke="${C.ink}" stroke-width="2" opacity="0.22" vector-effect="non-scaling-stroke"/>
        <line x1="542" y1="380" x2="542" y2="1540" stroke="#FFFFFF" stroke-width="1.5" opacity="0.5" vector-effect="non-scaling-stroke"/>
        <line x1="120" y1="962" x2="960" y2="962" stroke="#FFFFFF" stroke-width="1.5" opacity="0.5" vector-effect="non-scaling-stroke"/></g>`;
      s += `</g></g>`;
      // rótulos em espaço de tela
      s += `<g id="m-labels">`;
      for (const l of OVER_LABELS) s += mapLabel(l.id, l.text, 23, C.inkSoft, 600, 3.5);
      s += mapLabel('mlo-afg', 'AFEGANISTÃO', 32, C.ink, 700, 5);
      for (const l of DETAIL_LABELS) s += mapLabel(l.id, l.text, l.big ? 34 : 26, l.big ? C.ink : C.inkSoft, l.big ? 700 : 600, l.big ? 5 : 3.5);
      // pino + rótulo Balkh
      s += `<g id="m-pin"><path id="m-pinLead" d="M0 0 L150 -64" pathLength="1" stroke-dasharray="0 1" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>
        <g id="m-pinTag">
        <rect x="-118" y="-46" width="236" height="92" rx="12" fill="${C.ink}" stroke="${C.copperL}" stroke-width="4"/>
        <text y="22" text-anchor="middle" style="${SERIF};font-weight:700;font-size:64px" fill="${C.sheet}">Balkh</text></g>
        <circle r="11" fill="${C.sheet}" stroke="${C.ink}" stroke-width="4"/></g>`;
      // data
      s += `<g id="m-date" transform="translate(540 1335)">
        <rect x="-330" y="-62" width="660" height="124" rx="16" fill="${C.ink}" opacity="0.15" transform="translate(6 9)"/>
        <rect x="-330" y="-62" width="660" height="124" rx="16" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3"/>
        <g transform="translate(-264 0)"><rect x="-30" y="-28" width="60" height="58" rx="7" fill="none" stroke="${C.copper}" stroke-width="4"/>
        <rect x="-30" y="-28" width="60" height="16" rx="5" fill="${C.copper}"/><path d="M-16 -36 v14 M16 -36 v14" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>
        <path d="M-17 4 h8 M-4 4 h8 M9 4 h8 M-17 17 h8 M-4 17 h8" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/></g>
        <text x="-206" y="19" style="${SERIF};font-weight:600;font-size:54px" fill="${C.ink}">Novembro de 2026</text></g>`;
      s += `<g id="m-compass" transform="translate(96 590)"><circle r="34" fill="${C.sheet}" stroke="${C.ink}" stroke-width="2.5"/>
        <path d="M0 -26 L10 6 L0 0 L-10 6 Z" fill="${C.ink}"/><path d="M0 26 L10 -6 L0 0 L-10 -6 Z" fill="none" stroke="${C.ink}" stroke-width="2"/>
        <text y="-44" text-anchor="middle" style="${SANS};font-weight:700;font-size:22px" fill="${C.ink}">N</text></g>`;
      s += `<text id="m-credit" x="64" y="1462" style="${SANS};font-weight:500;font-size:21px" fill="${C.inkSoft}">Limites provinciais: geoBoundaries (CC BY 4.0)</text>`;
      s += `</g></g>`;
      return s;
    },
    cam(t) {
      // devolve {s, tx, ty}: screen = s*sheet + (tx,ty)
      const k0 = V(17.7), k1 = V(18.65), k2 = V(20.75), k3 = V(24.7);
      let s, F, Pp;
      if (t <= k0) { s = 1; F = [540, 960]; Pp = [540, 960]; }
      else if (t <= k1) {
        const p = E.sine(prog(t, k0, k1));
        s = lerp(1, 1.1, p); F = P([540, 960], [540, 930], p); Pp = [540, 960];
      } else if (t <= k2) {
        const p = E.inOut(prog(t, k1, k2));
        s = Math.exp(lerp(Math.log(1.1), Math.log(3.3), p));
        F = P([540, 930], [BS[0] + 6, BS[1] + 6], p);
        Pp = P([540, 960], [540, 880], p);
      } else {
        const p = prog(t, k2, k3);
        s = lerp(3.3, 3.45, p); F = [BS[0] + 6, BS[1] + 6]; Pp = [540, 880];
      }
      return { s, tx: Pp[0] - s * F[0], ty: Pp[1] - s * F[1] };
    },
    update(t) {
      const t0 = T.s2[0];
      // 1) folha esquerda sai, a da direita vai ao centro
      const pc = E.inOut(prog(t, t0, t0 + 0.45));
      tf('m-rApos', RA.x - 640 * E.in2(prog(t, t0, t0 + 0.5)), RA.y + 120 * pc, 1, RA.r - 8 * pc);
      // 2) dobras
      const f1 = E.inOut(prog(t, t0 + 0.45, t0 + 0.92));
      const f2 = E.out(prog(t, t0 + 0.92, t0 + 1.38));
      const th = 180 * (1 - f1); // 180 -> 0
      const ph = 90 * (1 - f2); // 90 -> 0
      const cth = Math.cos(th * deg), sth = Math.sin(th * deg);
      const extraX = (780 - 540) * (1 - pc), extraY = (1060 - 960) * (1 - pc);
      const ox = lerp(-210, 0, f1) + extraX;
      const oy = lerp(-290, 0, f2) + extraY;
      const rr = RB.r * (1 - pc);
      attr('m-sheet', 'transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)}) rotate(${rr.toFixed(3)} 750 1250)`);
      attr('m-rB-sh', 'opacity', 0.16 * (1 - pc));
      // aba (verso = receita; frente = mapa)
      const sy = 1 + 0.08 * sth;
      if (th > 90) {
        show('m-flapFront', true); show('m-flapBack', false);
        attr('m-flapFront', 'transform', `translate(540 1250) scale(${(-cth).toFixed(4)} ${sy.toFixed(4)}) translate(-540 -1250)`);
        attr('m-flapFrontShade', 'opacity', 0.3 * sth);
      } else {
        show('m-flapFront', false); show('m-flapBack', true);
        attr('m-flapBack', 'transform', `translate(540 1250) scale(${cth.toFixed(4)} ${sy.toFixed(4)}) translate(-540 -1250)`);
        attr('m-flapBackShade', 'opacity', 0.35 * sth);
      }
      const cph = Math.cos(ph * deg), sph = Math.sin(ph * deg);
      show('m-top', cph > 0.02);
      attr('m-top', 'transform', `translate(540 960) scale(${(1 + 0.06 * sph).toFixed(4)} ${cph.toFixed(4)}) translate(-540 -960)`);
      attr('m-topShade', 'opacity', 0.26 * sph);
      // sombra da folha
      const vx0 = th > 90 ? 540 : 540 - 420 * cth;
      const vy0 = 960 - 580 * cph * (cph > 0.02 ? 1 : 0);
      attr('m-shadow', 'x', vx0 + 10); attr('m-shadow', 'y', vy0 + 14);
      attr('m-shadow', 'width', 960 - vx0); attr('m-shadow', 'height', 1540 - vy0);
      op('m-creases', th > 90 ? 0 : 1 - 0.85 * prog(t, V(18.4), V(19.4)));
      // câmera
      const c = this.cam(t);
      attr('m-cam', 'transform', `translate(${c.tx.toFixed(2)} ${c.ty.toFixed(2)}) scale(${c.s.toFixed(5)})`);
      const sc = (p) => [c.tx + c.s * p[0], c.ty + c.s * p[1]];
      // Balkh: contorno e preenchimento
      const lp = E.inOut(prog(t, V(18.5), V(19.75)));
      attr('m-balkhLine', 'stroke-dasharray', `${lp.toFixed(4)} 1`);
      attr('m-balkhFill', 'opacity', 0.62 * E.out(prog(t, V(19.2), V(20.2))));
      // rótulos
      const lo = fio(t, t0 + 1.4, 999, 0.35, 0) * clamp((1.75 - c.s) / 0.45);
      for (const l of OVER_LABELS) { const q = sc(l.sheet); attr(l.id, 'x', q[0]); attr(l.id, 'y', q[1]); op(l.id, lo); }
      const qa = sc(lonlat(65.6, 33.7)); attr('mlo-afg', 'x', qa[0]); attr('mlo-afg', 'y', qa[1]); op('mlo-afg', lo);
      const ld = clamp((c.s - 2.3) / 0.6) * fio(t, 0, T.s2[1], 0, 0.2);
      for (const l of DETAIL_LABELS) { const q = sc(l.sheet); attr(l.id, 'x', q[0]); attr(l.id, 'y', q[1]); op(l.id, ld); }
      const pin = sc(BS);
      const pp = prog(t, V(19.75), V(20.15));
      op('m-pin', pp > 0 ? 1 : 0);
      tf('m-pin', pin[0], pin[1], 1);
      attr('m-pinLead', 'stroke-dasharray', `${E.out(pp).toFixed(3)} 1`);
      tf('m-pinTag', 268, -110 + 14 * (1 - E.out(pp)), Math.max(0.001, E.outBack(prog(t, V(19.85), V(20.2)))));
      op('m-date', fio(t, V(21.7), 999, 0.35, 0));
      tf('m-date', 540, 1335 + 30 * (1 - E.out(prog(t, V(21.7), V(22.15)))), 1);
      op('m-compass', fio(t, t0 + 1.4, 999, 0.4, 0));
      op('m-credit', fio(t, t0 + 1.5, 999, 0.4, 0));
    },
  };

  // =====================================================================
  // CENA 3a — NO BALCÃO DA CLÍNICA (Mariam e Nadia)
  // =====================================================================
  const WM = [300, 900], WN = [786, 915];
  function clinicBg(id) {
    let s = `<g id="${id}">`;
    s += `<rect width="1080" height="1300" fill="#EFE7D6"/>`;
    s += `<rect y="1060" width="1080" height="240" fill="#CFD7E1"/>`;
    s += `<rect y="1052" width="1080" height="10" fill="${C.ink2}"/>`;
    for (let x = 40; x < 1080; x += 150) s += `<rect x="${x}" y="1086" width="120" height="190" rx="4" fill="none" stroke="#B6C1CF" stroke-width="3"/>`;
    // janela com treliça
    s += `<g transform="translate(540 700)"><rect x="-150" y="-250" width="300" height="470" rx="150" ry="150" fill="${C.ink2}"/>`;
    s += `<clipPath id="${id}-win"><rect x="-134" y="-234" width="268" height="440" rx="134" ry="134"/></clipPath>`;
    s += `<g clip-path="url(#${id}-win)"><rect x="-140" y="-240" width="280" height="460" fill="#DDE6EE"/>`;
    s += `<path d="M-160 120 C-60 60 60 80 160 30 L160 240 L-160 240 Z" fill="#C9D6E2"/>`;
    for (let k = -8; k <= 8; k++) {
      s += `<line x1="${k * 34 - 300}" y1="-260" x2="${k * 34 + 300}" y2="340" stroke="${C.ink2}" stroke-width="5" opacity="0.75"/>`;
      s += `<line x1="${k * 34 + 300}" y1="-260" x2="${k * 34 - 300}" y2="340" stroke="${C.ink2}" stroke-width="5" opacity="0.75"/>`;
    }
    s += `</g><rect x="-134" y="-234" width="268" height="440" rx="134" ry="134" fill="none" stroke="${C.ink}" stroke-width="4"/>`;
    s += `<rect x="-170" y="218" width="340" height="20" rx="4" fill="${C.ink}"/></g>`;
    // relógio
    s += `<g transform="translate(118 760)"><circle r="54" fill="${C.sheet}" stroke="${C.ink}" stroke-width="5"/>`;
    for (let i = 0; i < 12; i++) { const a = i * 30 * deg; s += `<line x1="${(Math.sin(a) * 42).toFixed(1)}" y1="${(-Math.cos(a) * 42).toFixed(1)}" x2="${(Math.sin(a) * 48).toFixed(1)}" y2="${(-Math.cos(a) * 48).toFixed(1)}" stroke="${C.ink}" stroke-width="3"/>`; }
    s += `<line id="${id}-clkM" x1="0" y1="0" x2="0" y2="-36" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/><line x1="0" y1="0" x2="22" y2="10" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/><circle r="5" fill="${C.ink}"/></g>`;
    // cartaz com cruz (sem texto)
    s += `<g transform="translate(985 760) rotate(1.5)"><rect x="-80" y="-110" width="160" height="220" rx="6" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-14 -70 h28 v24 h24 v28 h-24 v24 h-28 v-24 h-24 v-28 h24 z" fill="${C.wash2}" stroke="${C.ink}" stroke-width="2.5"/>`;
    s += `<path d="M-54 40 h108 M-54 62 h80 M-54 84 h96" stroke="${C.inkFaint}" stroke-width="5" stroke-linecap="round"/></g>`;
    s += `</g>`;
    return s;
  }
  function counterFront(id) {
    let s = `<g id="${id}">`;
    s += `<rect y="1290" width="1080" height="630" fill="${C.counter}"/>`;
    for (let i = 0; i < 9; i++) {
      const x0 = -200 + i * 185;
      s += `<line x1="${x0 * 0.62 + 205}" y1="1292" x2="${x0 * 1.6 - 324}" y2="1920" stroke="${C.counter2}" stroke-width="2" opacity="0.6"/>`;
    }
    s += `<rect y="1284" width="1080" height="10" fill="#F6F0E3"/>`;
    s += `<line x1="0" y1="1284" x2="1080" y2="1284" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<line x1="0" y1="1294" x2="1080" y2="1294" stroke="${C.ink}" stroke-width="1.5" opacity="0.5"/>`;
    // porta-canetas à direita
    s += `<g transform="translate(985 1420)"><rect x="-36" y="-50" width="72" height="90" rx="8" fill="${C.ink2}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<rect x="-24" y="-112" width="12" height="70" rx="5" fill="${C.ink}" transform="rotate(-8)"/><rect x="8" y="-104" width="12" height="62" rx="5" fill="#C7CCD6" stroke="${C.ink}" stroke-width="2" transform="rotate(10)"/></g>`;
    s += `</g>`;
    return s;
  }
  function personTag(id, name, x, y) {
    return `<g id="${id}" transform="translate(${x} ${y})">
      <rect x="-172" y="-46" width="344" height="98" rx="12" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3"/>
      <text y="4" text-anchor="middle" style="${SERIF};font-weight:600;font-size:46px" fill="${C.ink}">${name}</text>
      <text y="38" text-anchor="middle" style="${SANS};font-weight:700;font-size:21px;letter-spacing:1.5px" fill="${C.ink2}">PERSONAGEM ILUSTRATIVA</text>
      <path d="M-10 50 L0 62 L10 50 Z" fill="${C.ink}"/></g>`;
  }

  const S3A = {
    id: 'w',
    build() {
      let s = `<g id="w"><g id="w-cam">`;
      s += clinicBg('w-bg');
      s += `<g transform="translate(${WM[0]} ${WM[1]})"><g id="wm-breath">${ART.mariam('wm')}</g></g>`;
      s += `<g transform="translate(${WN[0]} ${WN[1]})"><g id="wn-breath">${ART.nadia('wn')}</g></g>`;
      s += counterFront('w-counter');
      s += `<g transform="translate(${WM[0]} ${WM[1]})">${ART.mariamFront('wm')}</g>`;
      s += `<g transform="translate(${WN[0]} ${WN[1]})">${ART.nadiaFront('wn')}</g>`;
      s += `<g id="w-phpos">${ART.handTop('w-ph', { sleeve: '#F7F4EE', cuff: '#E4E0D6', skin: '#C3926F', shade: '#A57656' })}</g>`;
      s += `</g>`;
      s += personTag('w-tagM', 'Mariam', WM[0], 568) + personTag('w-tagN', 'Nadia', WN[0], 590);
      s += recLabel('w-label');
      // glossário
      s += `<g id="w-gloss" transform="translate(540 1392)">
        <rect x="-420" y="-80" width="840" height="160" rx="18" fill="${C.ink}" opacity="0.18" transform="translate(6 10)"/>
        <rect x="-420" y="-80" width="840" height="160" rx="18" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3"/>
        <rect x="-396" y="-58" width="236" height="116" rx="12" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="3.5"/>
        <text x="-278" y="30" text-anchor="middle" style="${HAND};font-weight:700;font-size:92px" fill="${C.ink}">Bibi</text>
        <text x="-118" y="16" text-anchor="middle" style="${SERIF};font-weight:600;font-size:56px" fill="${C.copper}">=</text>
        <text x="-80" y="-8" style="${SANS};font-weight:700;font-size:39px" fill="${C.ink}">forma respeitosa</text>
        <text x="-80" y="42" style="${SANS};font-weight:700;font-size:39px" fill="${C.ink}">de tratamento</text></g>`;
      s += `</g>`;
      return s;
    },
    update(t) {
      const a = T.s3a[0];
      // respiração / piscadas
      tf('wm-breath', 0, 0, 1, 0, 1, 1 + 0.006 * Math.sin(t * 2.1));
      tf('wn-breath', 0, 0, 1, 0, 1, 1 + 0.006 * Math.sin(t * 1.8 + 1));
      eyes('wm', t, 11); eyes('wn', t, 23);
      attr('w-bg-clkM', 'transform', `rotate(${(t * 6).toFixed(2)})`);
      // ---- Mariam entrega a receita no balcão
      const mr0 = V(24.75), mr1 = V(25.45), give = V(25.62);
      const hM = path(t, [
        [mr0, [-70, 268]],
        [mr1, [-36, 448], E.inOut],
        [give + 0.15, [-36, 448]],
        [give + 0.75, [-112, 410], E.inOut],
      ]);
      setArm('wm-armR', [-150, 56], hM, 210, 190, 1, 8);
      setArm('wm-armL', [150, 56], [118, 412], 210, 190, -1, 0);
      // papel: na mão -> deitado no balcão -> levado pela mão da farmacêutica
      const lay = E.inOut(prog(t, mr0 + 0.35, mr1));
      const take0 = V(25.9), take1 = V(26.55);
      const phIn = E.out(prog(t, give, take0));
      const phOut = E.in2(prog(t, take0 + 0.1, take1));
      let px, py, psx, psy, pr;
      if (t < mr1) {
        px = hM[0] + 32; py = hM[1] - 70 + 40 * lay;
        psx = lerp(1, 1.25, lay); psy = lerp(1, 0.46, lay); pr = lerp(-4, 3, lay);
      } else {
        px = -36 + 32; py = 448 - 30 + 520 * phOut;
        psx = 1.25; psy = 0.46 + 0.2 * phOut; pr = 3;
      }
      attr('wm-paperPos', 'transform', `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${pr.toFixed(2)}) scale(${psx.toFixed(3)} ${psy.toFixed(3)})`);
      show('wm-paperPos', t < take1);
      const phy = lerp(2150, 1372, phIn) + 520 * phOut;
      tf('w-phpos', WM[0] + 10, phy, 0.82, -6);
      show('w-phpos', t > give && t < take1 + 0.05);
      // ---- Nadia dobra o papel e guarda na bolsa
      const f1a = V(25.0), f1b = V(25.5), f2a = V(25.62), f2b = V(26.1);
      const st0 = V(26.2), st1 = V(26.85), ins0 = V(26.95), ins1 = V(27.35);
      const ph1 = 180 * E.inOut(prog(t, f1a, f1b));
      const ph2 = 180 * E.inOut(prog(t, f2a, f2b));
      const folded1 = ph1 >= 179.9;
      show('wn-pB', !folded1);
      show('wn-pT', !folded1);
      show('wn-pL', folded1);
      show('wn-pS', folded1);
      if (!folded1) {
        const c1 = Math.cos(ph1 * deg);
        show('wn-pTf', c1 >= 0); show('wn-pTb', c1 < 0);
        attr('wn-pT', 'transform', `scale(${(1 + 0.05 * Math.sin(ph1 * deg)).toFixed(3)} ${Math.max(0.001, Math.abs(c1)).toFixed(3)})`);
      } else {
        const c2 = Math.cos(ph2 * deg);
        attr('wn-pS', 'transform', `scale(${(Math.abs(c2) < 0.001 ? 0.001 : c2).toFixed(3)} ${(1 + 0.05 * Math.sin(ph2 * deg)).toFixed(3)})`);
      }
      // pacote: centro do papel em (0,230) -> bolsa
      const packet = path(t, [
        [st0, [0, 205]],
        [st1, [188, 160], E.inOut],
        [ins0, [188, 168]],
        [ins1, [188, 268], E.in2],
      ]);
      attr('wn-paperPos', 'transform', `translate(${packet[0].toFixed(1)} ${packet[1].toFixed(1)})`);
      show('wn-paperPos', t < ins1 + 0.05);
      attr('wn-pclipR', 'height', t > ins0 - 0.05 ? 900 + 250 : 2000);
      const flapOpen = Math.sin(Math.PI * prog(t, st1 - 0.1, ins1 + 0.25));
      attr('wn-flap', 'transform', `translate(150 250) scale(1 ${(1 - 1.35 * flapOpen).toFixed(3)})`);
      // mãos da Nadia
      const fx = 75 * Math.cos(ph2 * deg); // borda móvel da 2ª dobra
      let hL, hR;
      if (t < f2a) { hL = [84, 262]; hR = [-84, 262]; }
      else if (t < st0) { hL = [fx + 10, 262]; hR = [-84, 262]; }
      else {
        hL = [packet[0] - 10, packet[1] + 56];
        hR = path(t, [[st0, [-84, 262]], [st0 + 0.6, [-112, 412]]]);
      }
      if (t > ins1) hL = path(t, [[ins1, [178, 318]], [ins1 + 0.55, [140, 322]]]);
      setArm('wn-armL', [150, 60], hL, 190, 175, -1, 180);
      setArm('wn-armR', [-150, 60], hR, 190, 175, 1, 0);
      // etiquetas e glossário
      const tg = fio(t, a + 0.25, T.s3a[1] + 1, 0.35, 0);
      op('w-tagM', tg); op('w-tagN', fio(t, a + 0.4, T.s3a[1] + 1, 0.35, 0));
      op('w-label', fio(t, a + 0.1, 999, 0.3, 0));
      const gl = fio(t, V(27.82), 999, 0.01, 0);
      op('w-gloss', gl);
      tf('w-gloss', 540, 1392 + 26 * (1 - E.out(prog(t, V(27.82), V(28.2)))), 0.94 + 0.06 * E.outBack(prog(t, V(27.82), V(28.2))));
      const cz = keys(t, [[a, 1], [T.s3a[1], 1.04]], E.lin);
      tf('w-cam', 540 - cz * 540, 900 - cz * 900, cz);
    },
  };

  // =====================================================================
  // CENA 3b — CARTÕES COM NOMES
  // =====================================================================
  const CARDS = [
    { n: 'Mariam', x: 290, y: 690, r: -2, tint: '#FBF7EE', head: C.ink },
    { n: 'Nadia', x: 790, y: 690, r: 1.5, tint: '#EEF1F5', head: C.ink2 },
    { n: 'Sima', x: 290, y: 950, r: 1, tint: '#F6EEDF', head: '#55698F' },
    { n: 'Roya', x: 790, y: 950, r: -1.5, tint: '#F1F2EA', head: C.ink },
    { n: 'Parwana', x: 290, y: 1210, r: -1, tint: '#F8F0E8', head: '#4A5D84' },
    { n: 'Hadia', x: 790, y: 1210, r: 2, tint: '#ECEFF4', head: C.ink2 },
  ];
  const TOMB = { cx: 540, cy: 1060, s: 640 / 440 };

  function card(i, c) {
    const id = 'c-card' + i;
    let s = `<g id="${id}">`;
    s += `<rect x="-220" y="-115" width="440" height="230" rx="10" fill="${C.ink}" opacity="0.15" transform="translate(6 10)"/>`;
    s += `<rect id="${id}-bg" x="-220" y="-115" width="440" height="230" rx="10" fill="${c.tint}" stroke="#CDBFA5" stroke-width="2"/>`;
    s += `<g id="${id}-deco"><path d="M-220 -105 a10 10 0 0 1 10 -10 h420 a10 10 0 0 1 10 10 v30 h-440 z" fill="${c.head}"/>`;
    s += `<circle cx="188" cy="-95" r="8" fill="${c.tint}"/>`;
    for (let k = 0; k < 5; k++) s += `<rect x="${-200 + k * 22}" y="-99" width="12" height="8" rx="2" fill="${c.tint}" opacity="${0.35 + k * 0.1}"/>`;
    s += `<text x="-196" y="-46" style="${SANS};font-weight:700;font-size:19px;letter-spacing:3px" fill="${C.ink2}">NOME</text>`;
    s += `<rect x="-200" y="-32" width="400" height="104" rx="9" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="2.5"/></g>`;
    s += `<text id="${id}-name" x="-176" y="44" style="${SERIF};font-weight:600;font-size:64px" fill="${C.ink}">${c.n}</text>`;
    s += `<rect id="${id}-stone" x="-220" y="-115" width="440" height="230" rx="10" fill="#D9D3C6" opacity="0"/>`;
    s += `<g id="c-st${i}" transform="rotate(${(rand(i + 40) * 6 - 3).toFixed(1)})"><rect x="-204" y="-36" width="408" height="112" rx="10" fill="#F6E2CA" stroke="${C.copper}" stroke-width="3.5"/>`;
    s += `<text x="-170" y="48" style="${HAND};font-weight:700;font-size:80px" fill="${C.ink}">Bibi</text></g>`;
    s += `</g>`;
    return s;
  }

  const S3B = {
    id: 'cards',
    build() {
      let s = `<g id="cards">`;
      s += ART.counterTop('c-ct');
      CARDS.forEach((c, i) => (s += card(i, c)));
      s += `<g id="c-note" transform="translate(76 1370)">
        <rect x="0" y="0" width="928" height="108" rx="10" fill="${C.sheet}" stroke="${C.inkFaint}" stroke-width="2"/>
        <rect x="0" y="0" width="10" height="108" rx="4" fill="${C.ink2}"/>
        <text x="34" y="46" style="${SANS};font-weight:600;font-size:33px" fill="${C.ink}">Ativistas também relataram insultos</text>
        <text x="34" y="88" style="${SANS};font-weight:600;font-size:33px" fill="${C.ink}">verbais, como “cabra”.</text></g>`;
      s += recLabel('c-label');
      s += `<rect id="c-dusk" width="1080" height="1920" fill="#3A4560" opacity="0"/>`;
      s += `</g>`;
      return s;
    },
    update(t) {
      const a = T.s3b[0];
      const ex0 = V(36.62), ex1 = V(37.25);
      const mv0 = V(36.85), mv1 = V(38.3);
      CARDS.forEach((c, i) => {
        const ap = E.out(prog(t, a + 0.05 + i * 0.08, a + 0.33 + i * 0.08));
        let x = c.x, y = c.y, sc = 1.07 - 0.07 * ap, r = c.r + 4 * (1 - ap), o = ap;
        if (i > 0) {
          const ep = E.in2(prog(t, ex0 + i * 0.04, ex1 + i * 0.04));
          x += (c.x < 540 ? -1 : 1) * 700 * ep; y += 60 * ep; o *= 1 - ep;
        } else {
          const mp = E.inOut(prog(t, mv0, mv1));
          x = lerp(c.x, TOMB.cx, mp); y = lerp(c.y, TOMB.cy, mp); sc = lerp(sc, TOMB.s, mp); r = lerp(r, 0, mp);
          const sp = E.inOut(prog(t, V(37.8), V(39.0)));
          attr('c-card0-stone', 'opacity', 0.92 * sp);
          op('c-card0-deco', 1 - sp);
        }
        tf('c-card' + i, x, y, sc, r);
        op('c-card' + i, o);
        const sp = E.outBack(prog(t, V(31.55) + i * 0.11, V(31.81) + i * 0.11));
        const so = fio(t, V(31.55) + i * 0.11, ex0 + 0.25, 0.05, 0.25);
        op('c-st' + i, so);
        attr('c-st' + i, 'transform', `rotate(${(rand(i + 40) * 6 - 3).toFixed(1)}) scale(${(1.25 - 0.25 * sp).toFixed(3)})`);
      });
      op('c-note', fio(t, V(33.05), V(36.62), 0.35, 0.3));
      tf('c-note', 76, 1370 + 20 * (1 - E.out(prog(t, V(33.05), V(33.45)))), 1);
      op('c-label', fio(t, a + 0.1, V(36.6), 0.3, 0.3));
      attr('c-dusk', 'opacity', 0.38 * E.inOut(prog(t, V(37.2), V(39.25))));
    },
  };

  // =====================================================================
  // CENA 4 — A LÁPIDE
  // =====================================================================
  const STONE = { x0: 220, x1: 860, y0: TOMB.cy - 115 * TOMB.s, y1: TOMB.cy + 115 * TOMB.s };
  function callout(id, x, y, size, rot) {
    return `<g id="${id}" transform="translate(${x} ${y}) rotate(${rot})">
      <rect x="${-size * 1.75}" y="${-size * 0.85}" width="${size * 3.5}" height="${size * 1.35}" rx="${size * 0.5}" fill="${C.sheet}" stroke="${C.ink}" stroke-width="2.5" opacity="0.95"/>
      <path d="M${-size * 0.4} ${size * 0.48} L${-size * 0.9} ${size * 1.05} L${size * 0.1} ${size * 0.48} Z" fill="${C.sheet}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="${-size * 0.6}" y="${size * 0.3}" width="${size * 0.9}" height="${size * 0.3}" fill="${C.sheet}"/>
      <text y="${size * 0.3}" text-anchor="middle" style="${HAND};font-weight:700;font-size:${size}px" fill="${C.ink}">Mariam</text></g>`;
  }
  const S4 = {
    id: 'tomb',
    build() {
      const { x0, x1, y0, y1 } = STONE;
      const w = x1 - x0, cx = (x0 + x1) / 2;
      let s = `<g id="tomb"><g id="g-cam">`;
      s += `<defs><linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9CFDA"/><stop offset="0.55" stop-color="#E6E1D6"/><stop offset="1" stop-color="#F1EADB"/></linearGradient>
        <linearGradient id="g-stoneG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E2DDD2"/><stop offset="0.75" stop-color="#D9D3C6"/><stop offset="1" stop-color="#C6BFB0"/></linearGradient>
        <linearGradient id="g-reveal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="0.85" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
        <mask id="g-mask" maskUnits="userSpaceOnUse"><rect id="g-maskR" x="${x0}" y="${y0}" width="0" height="${y1 - y0}" fill="url(#g-reveal)"/></mask></defs>`;
      s += `<rect width="1080" height="1920" fill="url(#g-sky)"/>`;
      s += `<path d="M-20 1170 C120 1120 260 1150 380 1110 C520 1066 640 1130 780 1096 C900 1068 1000 1110 1100 1090 L1100 1300 L-20 1300 Z" fill="#D3D6DB" opacity="0.8"/>`;
      s += `<path d="M-20 1170 C120 1120 260 1150 380 1110 C520 1066 640 1130 780 1096 C900 1068 1000 1110 1100 1090" fill="none" stroke="${C.inkSoft}" stroke-width="2.5" opacity="0.6"/>`;
      s += `<rect y="1235" width="1080" height="700" fill="#E3D9C4"/>`;
      s += `<path d="M-10 1238 C300 1226 700 1248 1090 1232" fill="none" stroke="${C.ink2}" stroke-width="2.5" opacity="0.5"/>`;
      // lápides distantes
      [[110, 1205, 0.45], [960, 1200, 0.5], [870, 1214, 0.35], [190, 1222, 0.32]].forEach(([x, y, k]) => {
        s += `<path d="M${x - 60 * k} ${y} v${-90 * k} a${60 * k} ${50 * k} 0 0 1 ${120 * k} 0 v${90 * k} z" fill="#C9C7C2" stroke="${C.inkSoft}" stroke-width="2" opacity="0.85"/>`;
      });
      // árvore à direita (traço)
      s += `<g stroke="${C.ink2}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.75"><path d="M985 1240 C980 1120 990 1020 970 900"/><path d="M975 1010 C1010 960 1040 940 1080 930"/><path d="M972 960 C940 900 900 880 860 870"/><path d="M970 905 C990 850 1010 820 1040 800"/><path d="M968 930 C950 880 945 840 930 800"/></g>`;
      s += `<g fill="#B9C3CF" opacity="0.7"><circle cx="860" cy="860" r="26"/><circle cx="1040" cy="790" r="30"/><circle cx="930" cy="790" r="24"/><circle cx="1075" cy="925" r="26"/></g>`;
      // capim
      for (let i = 0; i < 70; i++) {
        const x = rand(i * 3) * 1080, y = 1250 + rand(i * 7) * 220, h = 10 + rand(i * 5) * 16;
        s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l-4 ${-h.toFixed(0)} M${(x + 5).toFixed(0)} ${y.toFixed(0)} l3 ${(-h * 0.8).toFixed(0)}" stroke="${C.inkSoft}" stroke-width="2" opacity="0.55"/>`;
      }
      // lápide
      s += `<path d="M${x0 - 30} ${y1} h${w + 60} v58 h${-(w + 60)} z" fill="#CFC8BA" stroke="${C.ink}" stroke-width="3"/>`;
      s += `<path id="g-stone" d="M${x0} ${y1} V${y0} C${x0} ${y0 - 70} ${cx - 190} ${y0 - 140} ${cx} ${y0 - 140} C${cx + 190} ${y0 - 140} ${x1} ${y0 - 70} ${x1} ${y0} V${y1} Z" fill="url(#g-stoneG)" stroke="${C.ink}" stroke-width="3.5"/>`;
      s += `<path d="M${x0 + 26} ${y1 - 24} V${y0 + 8} C${x0 + 26} ${y0 - 50} ${cx - 170} ${y0 - 112} ${cx} ${y0 - 112} C${cx + 170} ${y0 - 112} ${x1 - 26} ${y0 - 50} ${x1 - 26} ${y0 + 8} V${y1 - 24} Z" fill="none" stroke="#B3AB9B" stroke-width="2.5"/>`;
      for (let k = 0; k < 9; k++) s += `<line x1="${x1 - 14 - k * 9}" y1="${y0 + 40 + k * 14}" x2="${x1 - 14}" y2="${y0 + 40 + k * 14 + 60}" stroke="${C.inkSoft}" stroke-width="1.6" opacity="0.4"/>`;
      s += `<path d="M${cx - 26} ${y0 - 62} q26 -26 52 0 q-26 26 -52 0 z" fill="none" stroke="#A69E8E" stroke-width="3"/>`;
      // linha-guia
      s += `<line id="g-guide" x1="${x0 + 70}" y1="${TOMB.cy + 30}" x2="${x1 - 70}" y2="${TOMB.cy + 30}" stroke="#B0A898" stroke-width="2" stroke-dasharray="6 6" opacity="0"/>`;
      // nome imaginado
      s += `<text id="g-mar" x="${cx}" y="${TOMB.cy + 34}" text-anchor="middle" style="${HAND};font-weight:700;font-size:118px" fill="${C.ink}" opacity="0">Mariam</text>`;
      // inscrição entalhada
      s += `<g mask="url(#g-mask)" id="g-insc">
        <text x="${cx + 2}" y="${TOMB.cy + 26}" text-anchor="middle" style="${SERIF};font-weight:600;font-size:68px" fill="#F5F1E8">Esposa de Ahmad</text>
        <text x="${cx}" y="${TOMB.cy + 23}" text-anchor="middle" style="${SERIF};font-weight:600;font-size:68px" fill="#6F685A">Esposa de Ahmad</text></g>`;
      s += `</g>`;
      // etiquetas de parentesco
      const kin = [['g-k1', 'filha de …', 168, 760, x0 + 30, 900], ['g-k2', 'esposa de …', 900, 676, x1 - 120, 860], ['g-k3', 'mãe de …', 150, 1330, x0 + 40, 1180]];
      for (const [id, txt, x, y, ax, ay] of kin) {
        s += `<g id="${id}"><path d="M${x} ${y + 14} L${ax} ${ay}" stroke="${C.ink2}" stroke-width="2.5" stroke-dasharray="4 7" stroke-linecap="round"/><circle cx="${ax}" cy="${ay}" r="6" fill="${C.ink2}"/>
          <text x="${x}" y="${y}" text-anchor="middle" style="${SERIF};font-style:italic;font-weight:600;font-size:44px;paint-order:stroke" stroke="#EDE6D8" stroke-width="8" fill="${C.ink}">${txt}</text></g>`;
      }
      s += callout('g-c1', 250, 640, 64, -4) + callout('g-c2', 840, 560, 56, 3) + callout('g-c3', 790, 1400, 60, -2);
      // poeira do cinzel
      s += `<g id="g-dust">`;
      for (let i = 0; i < 10; i++) s += `<circle id="g-d${i}" r="${(2 + rand(i + 90) * 3).toFixed(1)}" fill="#F5F1E8"/>`;
      s += `</g>`;
      s += `</g>`;
      return s;
    },
    update(t) {
      const a = T.s4[0];
      const cz = lerp(1, 1.16, E.sine(prog(t, a, T.s4[1])));
      tf('g-cam', 540 - cz * 540, 1010 - cz * 1010, cz);
      const kin = [['g-k1', V(41.95)], ['g-k2', V(42.55)], ['g-k3', V(43.15)]];
      for (const [id, t0] of kin) op(id, fio(t, t0, V(45.15), 0.3, 0.35));
      const calls = [['g-c1', V(45.5)], ['g-c2', V(46.15)], ['g-c3', V(46.8)]];
      for (const [id, t0] of calls) {
        op(id, fio(t, t0, V(48.3), 0.25, 0.45));
      }
      attr('g-mar', 'opacity', 0.55 * fio(t, V(47.3), V(48.35), 0.35, 0.5));
      attr('g-guide', 'opacity', 0.8 * fio(t, V(49.0), V(51.95), 0.3, 0.6));
      // revelação lenta da inscrição
      const r0 = V(49.75), r1 = V(51.92);
      const rp = E.sine(prog(t, r0, r1));
      const W = (STONE.x1 - STONE.x0) * 1.12;
      attr('g-maskR', 'width', (W * rp).toFixed(1));
      // poeira acompanhando a borda
      const edge = STONE.x0 + W * rp * 0.85;
      const carving = t > r0 && t < r1 + 0.1;
      for (let i = 0; i < 10; i++) {
        const ph = ((t * 3 + rand(i)) % 1);
        attr('g-d' + i, 'cx', (edge - 10 + rand(i + 3) * 30 + ph * 20).toFixed(1));
        attr('g-d' + i, 'cy', (TOMB.cy - 20 + rand(i + 7) * 50 + ph * 40).toFixed(1));
        attr('g-d' + i, 'opacity', carving && edge < STONE.x1 - 60 ? (0.8 * (1 - ph)).toFixed(2) : 0);
      }
    },
  };

  // =====================================================================
  // CENA 5 — A CAMPANHA (2017) E A CONQUISTA (2020)
  // =====================================================================
  const Q_TEXT = 'Onde está o meu nome?';
  const HASH = '#WhereIsMyName';
  function keyboard() {
    let s = '';
    const rows = [10, 9, 7];
    rows.forEach((n, r) => {
      const kw = 38, gap = 6, w = n * kw + (n - 1) * gap;
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + i * (kw + gap) + (r === 2 ? 0 : 0);
        s += `<rect id="k-${r}-${i}" x="${x.toFixed(1)}" y="${r * 62}" width="${kw}" height="52" rx="7" fill="#E4DCCB" stroke="#C9BFA9" stroke-width="1.5"/>`;
      }
    });
    s += `<rect x="-120" y="186" width="240" height="52" rx="7" fill="#E4DCCB" stroke="#C9BFA9" stroke-width="1.5"/>`;
    return s;
  }
  function idCard() {
    let s = `<g id="id-card">`;
    s += `<rect x="-450" y="-280" width="900" height="560" rx="24" fill="${C.ink}" opacity="0.16" transform="translate(8 12)"/>`;
    s += `<rect x="-450" y="-280" width="900" height="560" rx="24" fill="#F7F3EA" stroke="${C.ink}" stroke-width="3"/>`;
    // guilhoche
    for (let k = 0; k < 7; k++) s += `<path d="M-430 ${170 + k * 12} C-250 ${130 + k * 12} -100 ${210 + k * 12} 80 ${170 + k * 12} S330 ${130 + k * 12} 430 ${170 + k * 12}" fill="none" stroke="${C.wash2}" stroke-width="1.5" opacity="0.8"/>`;
    s += `<path d="M-450 -256 a24 24 0 0 1 24 -24 h852 a24 24 0 0 1 24 24 v58 h-900 z" fill="${C.ink}"/>`;
    s += `<text x="-410" y="-232" style="${SANS};font-weight:700;font-size:23px;letter-spacing:4px" fill="${C.sheet}">DOCUMENTO ILUSTRATIVO</text>`;
    s += `<text x="414" y="258" text-anchor="end" style="${SANS};font-weight:700;font-size:17px;letter-spacing:3px" fill="${C.ink2}">MODELO ILUSTRATIVO · SEM DADOS REAIS</text>`;
    s += `<g transform="translate(395 -241)"><circle r="22" fill="none" stroke="${C.sheet}" stroke-width="2.5"/><circle r="12" fill="none" stroke="${C.sheet}" stroke-width="2"/></g>`;
    // retrato
    s += `<clipPath id="id-pclip"><rect x="-410" y="-170" width="240" height="300" rx="10"/></clipPath>`;
    s += `<g clip-path="url(#id-pclip)"><rect x="-410" y="-170" width="240" height="300" fill="${C.wash}"/><g transform="translate(-290 -10) scale(1.05)">${ART.child('id-child')}</g></g>`;
    s += `<rect x="-410" y="-170" width="240" height="300" rx="10" fill="none" stroke="${C.ink}" stroke-width="3"/>`;
    // campos
    const fields = [['NOME', -150, 'Omid'], ['NOME DO PAI', -10, 'Karim'], ['NOME DA MÃE', 130, '']];
    fields.forEach(([lab, y, val], i) => {
      s += `<text x="-130" y="${y}" style="${SANS};font-weight:700;font-size:22px;letter-spacing:3px" fill="${C.ink2}">${lab}</text>`;
      if (i < 2) {
        s += `<line x1="-130" y1="${y + 86}" x2="410" y2="${y + 86}" stroke="${C.inkFaint}" stroke-width="2.5"/>`;
        s += `<text x="-118" y="${y + 74}" style="${HAND};font-weight:700;font-size:70px" fill="${C.ink}">${val}</text>`;
      } else {
        s += `<rect id="id-glow" x="-142" y="${y + 6}" width="564" height="104" rx="16" fill="${C.copper}" opacity="0"/>`;
        s += `<rect x="-134" y="${y + 14}" width="548" height="88" rx="10" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="3.5"/>`;
        s += `<clipPath id="id-wclip"><rect id="id-wclipR" x="-130" y="${y - 20}" width="0" height="140"/></clipPath>`;
        s += `<text clip-path="url(#id-wclip)" x="-108" y="${y + 86}" style="${HAND};font-weight:700;font-size:82px" fill="${C.ink}">Laila</text>`;
      }
    });
    s += `</g>`;
    return s;
  }
  function pen() {
    return `<g id="id-pen"><g transform="rotate(-38)">
      <path d="M0 0 L-9 -34 L9 -34 Z" fill="#9EA5B2" stroke="${C.ink}" stroke-width="2"/>
      <path d="M0 -6 L0 -26" stroke="${C.ink}" stroke-width="1.5"/>
      <rect x="-12" y="-88" width="24" height="56" rx="5" fill="#2A3A60" stroke="${C.ink}" stroke-width="2"/>
      <rect x="-15" y="-300" width="30" height="214" rx="13" fill="${C.ink}" stroke="#0E1730" stroke-width="2"/>
      <rect x="-15" y="-110" width="30" height="10" fill="#B9BFCA"/>
      <rect x="6" y="-286" width="6" height="110" rx="3" fill="#C7CCD6"/></g></g>`;
  }
  const S5 = {
    id: 'camp',
    build() {
      let s = `<g id="camp">`;
      s += `<rect width="1080" height="1920" fill="${C.paper}"/>`;
      for (let x = 30; x < 1080; x += 40) for (let y = 30; y < 1920; y += 40) s += `<circle cx="${x}" cy="${y}" r="1.6" fill="${C.ink}" opacity="0.12"/>`;
      // ano
      s += `<g id="y-year" transform="translate(540 690)">
        <clipPath id="y-clip"><rect x="-20" y="-150" width="240" height="180"/></clipPath>
        <text x="0" y="0" text-anchor="end" style="${SERIF};font-weight:700;font-size:176px;letter-spacing:2px" fill="${C.ink}">20</text>
        <g clip-path="url(#y-clip)"><text id="y-17" x="4" y="0" style="${SERIF};font-weight:700;font-size:176px;letter-spacing:2px" fill="${C.ink}">17</text>
        <text id="y-20" x="4" y="180" style="${SERIF};font-weight:700;font-size:176px;letter-spacing:2px" fill="${C.ink}">20</text></g>
        <line x1="-110" y1="40" x2="110" y2="40" stroke="${C.copper}" stroke-width="5" stroke-linecap="round"/></g>`;
      s += `<g id="y-name" transform="translate(540 800)">
        <text y="0" text-anchor="middle" style="${SERIF};font-weight:600;font-size:60px" fill="${C.ink}">Lalah Osmany</text>
        <text y="46" text-anchor="middle" style="${SANS};font-weight:600;font-size:29px;letter-spacing:2px" fill="${C.inkSoft}">ATIVISTA AFEGÃ</text></g>`;
      // celular
      s += `<g id="ph" transform="translate(540 900)">
        <rect x="-262" y="0" width="524" height="1000" rx="64" fill="${C.ink}"/>
        <rect x="-240" y="22" width="480" height="960" rx="46" fill="${C.sheet}"/>
        <rect x="-50" y="38" width="100" height="22" rx="11" fill="${C.ink}"/>
        <g id="ph-hashg" transform="translate(0 132)"><rect id="ph-hashbg" x="-190" y="-40" width="380" height="72" rx="36" fill="${C.copper}"/>
        <text id="ph-hash" y="12" text-anchor="middle" style="${SANS};font-weight:700;font-size:38px" fill="${C.sheet}"></text></g>
        <rect x="-210" y="210" width="420" height="250" rx="22" fill="#FFFFFF" stroke="${C.inkFaint}" stroke-width="3"/>
        <text id="ph-l1" x="-184" y="296" style="${SANS};font-weight:700;font-size:54px" fill="${C.ink}"></text>
        <text id="ph-l2" x="-184" y="370" style="${SANS};font-weight:700;font-size:54px" fill="${C.ink}"></text>
        <rect id="ph-caret" x="-184" y="250" width="5" height="60" fill="${C.copper}"/>
        <g transform="translate(0 560)">${keyboard()}</g>
      </g>`;
      // identidade
      s += `<g id="id-cam"><g id="id-pos" transform="translate(540 1080)">${idCard()}</g>${pen()}</g>`;
      s += `</g>`;
      return s;
    },
    update(t) {
      const a = T.s5[0];
      // ano 2017 -> 2020
      const yIn = E.out(prog(t, a + 0.02, a + 0.4));
      const yOut = 1 - E.inOut(prog(t, V(63.9), V(64.35)));
      op('y-year', yIn * yOut);
      tf('y-year', 540, 690 + 24 * (1 - yIn), 1);
      const roll = E.inOut(prog(t, V(61.52), V(61.95)));
      attr('y-17', 'y', (-180 * roll).toFixed(1));
      attr('y-20', 'y', (180 - 180 * roll).toFixed(1));
      // nome da ativista
      const nm = fio(t, V(55.25), V(61.55), 0.4, 0.3);
      op('y-name', nm);
      tf('y-name', 540, 800 + 16 * (1 - E.out(prog(t, V(55.25), V(55.7)))), 1);
      // celular
      const pin = E.out(prog(t, V(56.2), V(56.85)));
      const pout = E.in2(prog(t, V(61.5), V(62.05)));
      tf('ph', 540, 900 + 1100 * (1 - pin) + 1150 * pout, 1);
      show('ph', pin > 0 && pout < 1);
      // hashtag
      const nh = Math.floor(HASH.length * prog(t, V(57.55), V(58.6)));
      el('ph-hash').textContent = HASH.slice(0, nh);
      op('ph-hashg', nh > 0 ? 1 : 0);
      attr('ph-hashbg', 'width', 380);
      // pergunta
      const nq = Math.floor((Q_TEXT.length + 0.99) * prog(t, V(59.45), V(60.92)));
      const qs = Q_TEXT.slice(0, nq);
      const l1 = qs.slice(0, Math.min(qs.length, 11));
      const l2 = qs.length > 11 ? qs.slice(11).trimStart() : '';
      el('ph-l1').textContent = l1;
      el('ph-l2').textContent = l2;
      const line2 = qs.length > 11;
      const tw = (line2 ? el('ph-l2') : el('ph-l1')).getComputedTextLength();
      attr('ph-caret', 'x', (-184 + tw + 4).toFixed(1));
      attr('ph-caret', 'y', line2 ? 324 : 250);
      op('ph-caret', (Math.floor(t * 2.4) % 2 === 0 || (t > V(59.4) && t < V(60.95))) && t > V(58.7) ? 1 : 0);
      // teclas
      const typingQ = t > V(59.45) && t < V(60.92);
      const typingH = t > V(57.55) && t < V(58.6);
      const kIdx = typingQ ? nq : typingH ? nh + 50 : -1;
      for (let r = 0; r < 3; r++) for (let i = 0; i < [10, 9, 7][r]; i++) {
        const on = kIdx >= 0 && Math.floor(rand(kIdx * 7 + 1) * 26) === [0, 10, 19][r] + i;
        attr(`k-${r}-${i}`, 'fill', on ? C.copperL : '#E4DCCB');
      }
      // identidade + caneta
      const iin = E.out(prog(t, V(61.85), V(62.6)));
      op('id-cam', iin > 0 ? 1 : 0);
      const zp = E.inOut(prog(t, V(64.1), V(65.0)));
      const zs = lerp(1, 1.7, zp);
      const F = [540 + 140, 1080 + 188];
      const Pp = [lerp(540 + 140, 540, zp), lerp(1080 + 188, 1090, zp)];
      attr('id-cam', 'transform', `translate(${(Pp[0] - zs * F[0]).toFixed(2)} ${(Pp[1] - zs * F[1]).toFixed(2)}) scale(${zs.toFixed(4)})`);
      tf('id-pos', 540, 1080 + 900 * (1 - iin), 1);
      // escrita de "Laila"
      const w0 = V(64.95), w1 = V(66.55);
      const wp = prog(t, w0, w1);
      const ww = 230 * wp;
      attr('id-wclipR', 'width', ww.toFixed(1));
      const tipX = 540 - 108 + ww, tipY = 1080 + 130 + 70 - 14 * Math.abs(Math.sin(wp * 26)) - (wp < 0.2 ? 20 * Math.sin(wp * 15) : 0);
      const penIn = E.out(prog(t, V(64.45), w0));
      const penOut = E.in2(prog(t, w1 + 0.1, w1 + 0.6));
      tf('id-pen', tipX + 260 * (1 - penIn) + 300 * penOut, tipY - 200 * (1 - penIn) - 260 * penOut, 1);
      show('id-pen', penIn > 0 && penOut < 1);
      attr('id-glow', 'opacity', 0.18 * fio(t, V(64.2), 999, 0.4, 0) + 0.12 * Math.max(0, Math.sin(prog(t, w1, w1 + 0.8) * Math.PI)));
    },
  };
  function el(id) { return L.el(id); }

  // =====================================================================
  // CENA 6 — LINHA DO TEMPO
  // =====================================================================
  const TLN = [
    { y: 570, year: '2017', lines: ['#WhereIsMyName'] },
    { y: 770, year: '2020', lines: ['Nome da mãe na identidade', 'dos filhos'] },
    { y: 990, year: '2021', lines: ['Talibã volta ao poder'] },
    { y: 1200, year: '2024', lines: ['Novas regras restringem o rosto', 'e a voz das mulheres em público'] },
  ];
  const S6 = {
    id: 'tl',
    build() {
      let s = `<g id="tl"><rect width="1080" height="1920" fill="${C.paper}"/>`;
      for (let x = 30; x < 1080; x += 40) for (let y = 30; y < 1920; y += 40) s += `<circle cx="${x}" cy="${y}" r="1.6" fill="${C.ink}" opacity="0.08"/>`;
      s += `<line x1="120" y1="520" x2="120" y2="1470" stroke="${C.inkFaint}" stroke-width="3"/>`;
      s += `<line id="tl-line" x1="120" y1="570" x2="120" y2="570" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>`;
      TLN.forEach((n, i) => {
        s += `<g id="tl-n${i}"><circle cx="120" cy="${n.y}" r="22" fill="${C.paper}" stroke="${C.ink}" stroke-width="6"/>
          <circle id="tl-d${i}" cx="120" cy="${n.y}" r="11" fill="${C.ink}"/>
          <text x="176" y="${n.y + 27}" style="${SERIF};font-weight:700;font-size:78px" fill="${C.ink}">${n.year}</text>`;
        n.lines.forEach((ln, j) => (s += `<text x="178" y="${n.y + 84 + j * 50}" style="${SANS};font-weight:600;font-size:41px" fill="${C.ink2}">${ln}</text>`));
        s += `</g>`;
      });
      // ícones (rosto e voz)
      s += `<g id="tl-i1" transform="translate(222 1418)"><circle r="44" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3.5"/>
        <path d="M0 -26 C15 -26 22 -14 22 0 C22 16 12 26 0 26 C-12 26 -22 16 -22 0 C-22 -14 -15 -26 0 -26 Z" fill="none" stroke="${C.ink}" stroke-width="3.5"/>
        <circle cx="-8" cy="-3" r="2.8" fill="${C.ink}"/><circle cx="8" cy="-3" r="2.8" fill="${C.ink}"/><path d="M-7 12 Q0 15 7 12" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
      s += `<g id="tl-i2" transform="translate(332 1418)"><circle r="44" fill="${C.sheet}" stroke="${C.ink}" stroke-width="3.5"/>
        <path d="M-20 -8 h10 l14 -12 v40 l-14 -12 h-10 z" fill="${C.ink}"/>
        <path d="M10 -10 q8 10 0 20 M17 -18 q15 18 0 36" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/></g>`;
      s += `</g>`;
      return s;
    },
    update(t) {
      const a = T.s6[0];
      const p0 = E.out(prog(t, a, a + 0.4));
      const p1 = E.out(prog(t, a + 0.12, a + 0.5));
      op('tl-n0', 0.42 * p0); op('tl-n1', 0.42 * p1);
      const p21 = E.out(prog(t, V(68.35), V(68.85)));
      const p24 = E.out(prog(t, V(71.84), V(72.35)));
      op('tl-n2', p21); op('tl-n3', p24);
      tf('tl-n2', 18 * (1 - p21), 0, 1); tf('tl-n3', 18 * (1 - p24), 0, 1);
      let y2 = lerp(570, 770, p1);
      if (p21 > 0) y2 = lerp(770, 990, p21);
      if (p24 > 0) y2 = lerp(990, 1200, p24);
      attr('tl-line', 'y2', y2.toFixed(1));
      const i1 = E.outBack(prog(t, V(76.85), V(77.2)));
      const i2 = E.outBack(prog(t, V(77.95), V(78.3)));
      op('tl-i1', i1 > 0 ? 1 : 0); tf('tl-i1', 222, 1418, Math.max(0.001, i1));
      op('tl-i2', i2 > 0 ? 1 : 0); tf('tl-i2', 332, 1418, Math.max(0.001, i2));
    },
  };

  // =====================================================================
  window.SCENES = [
    { ...S1, range: T.s1, fin: 0, upd: S1 },
    { ...S2, range: T.s2, fin: 0, upd: S2 },
    { ...S3A, range: T.s3a, fin: 0.3, upd: S3A },
    { ...S3B, range: T.s3b, fin: 0.12, upd: S3B },
    { ...S4, range: T.s4, fin: 0.2, upd: S4 },
    { ...S5, range: T.s5, fin: 0, upd: S5 },
    { ...S6, range: T.s6, fin: 0.3, upd: S6 },
    { id: 'tbl', range: T.s7, fin: 0, upd: S1, reuse: true },
  ];
  window.MAP_DEFS = mapDefs;
})();
