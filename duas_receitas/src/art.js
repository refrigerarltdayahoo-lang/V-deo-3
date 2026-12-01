// Desenhos vetoriais (SVG) feitos à mão para o minidocumentário.
// Paleta: papel marfim, tinta azul-escura e cobre (reservado a Balkh e aos campos dos documentos).
(function () {
  const C = {
    paper: '#F3ECDD',
    paper2: '#EAE0CC',
    paper3: '#DDD0B6',
    sheet: '#FBF7EE',
    ink: '#1C2B4A',
    ink2: '#33476F',
    inkSoft: '#6C7A96',
    inkFaint: '#AEB7C8',
    wash: '#D5DCE6',
    wash2: '#BCC7D8',
    copper: '#B5652B',
    copperD: '#8E4A1C',
    copperL: '#DE9C66',
    copperPale: '#F3DCC3',
    counter: '#E4DAC6',
    counter2: '#D8CCB3',
  };
  const F = {
    serif: "font-family:'Fraunces',serif",
    sans: "font-family:'Inter',sans-serif",
    hand: "font-family:'Caveat',cursive",
  };

  // Linha manuscrita abstrata (sem texto legível)
  function scribble(x, y, w, seed, h = 14) {
    let d = `M${x} ${y}`;
    let cx = x;
    let i = 0;
    while (cx < x + w) {
      const r = L.rand(seed * 31 + i);
      if (r < 0.12 && cx > x + 30) {
        cx += 14 + r * 40;
        d += ` M${cx.toFixed(1)} ${y}`;
        i++;
        continue;
      }
      const dx = 9 + L.rand(seed * 17 + i) * 12;
      const hh = h * (0.4 + L.rand(seed * 7 + i * 3) * 0.9);
      const tall = L.rand(seed * 5 + i * 11) > 0.82 ? 1.8 : 1;
      d += ` c${(dx * 0.2).toFixed(1)} ${(-hh * tall).toFixed(1)} ${(dx * 0.8).toFixed(1)} ${(-hh * tall).toFixed(1)} ${dx.toFixed(1)} 0`;
      cx += dx;
      i++;
    }
    return d;
  }

  // ---------------- RECEITAS ----------------
  // Origem no centro; 420 x 580
  function receipt(id, variant) {
    const W = 420, H = 580, x0 = -210, y0 = -290;
    let s = `<g id="${id}">`;
    s += `<rect id="${id}-sh" x="${x0}" y="${y0}" width="${W}" height="${H}" rx="6" fill="${C.ink}" opacity="0.16" transform="translate(8 12)"/>`;
    s += `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" rx="6" fill="${C.sheet}" stroke="#D3C7AE" stroke-width="2"/>`;
    if (variant === 'A') {
      s += `<path d="M${x0} ${y0 + 6} a6 6 0 0 1 6 -6 h${W - 12} a6 6 0 0 1 6 6 v84 h${-W}z" fill="${C.ink}"/>`;
      s += `<circle cx="-162" cy="-246" r="24" fill="none" stroke="${C.paper}" stroke-width="3"/>`;
      s += `<path d="M-162 -259 v26 M-175 -246 h26" stroke="${C.paper}" stroke-width="6" stroke-linecap="round"/>`;
      s += `<text x="-122" y="-231" style="${F.serif};font-weight:600;font-size:40px;letter-spacing:7px" fill="${C.paper}">RECEITA</text>`;
      s += `<text x="-182" y="-160" style="${F.sans};font-weight:700;font-size:21px;letter-spacing:2.5px" fill="${C.ink2}">NOME DA PACIENTE</text>`;
      s += `<rect id="${id}-glow" x="-192" y="-154" width="384" height="102" rx="16" fill="${C.copper}" opacity="0"/>`;
      s += `<rect id="${id}-field" x="-184" y="-146" width="368" height="86" rx="10" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="3"/>`;
      s += `<text id="${id}-name" x="-160" y="-80" style="${F.hand};font-weight:700;font-size:78px" fill="${C.ink}">Bibi</text>`;
      s += `<line x1="-182" y1="-22" x2="182" y2="-22" stroke="${C.inkFaint}" stroke-width="2"/>`;
      s += `<text x="-184" y="40" style="${F.serif};font-style:italic;font-weight:600;font-size:58px" fill="${C.ink2}">Rx</text>`;
      const lines = [[-92, 30, 262], [-110, 92, 230], [-160, 150, 310], [-160, 206, 200]];
      lines.forEach(([x, y, w], i) => {
        s += `<path d="${scribble(x, y, w, 3 + i)}" fill="none" stroke="${C.ink2}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>`;
      });
      s += `<circle cx="-130" cy="236" r="34" fill="none" stroke="${C.inkSoft}" stroke-width="2.5" stroke-dasharray="4 5" opacity="0.7"/>`;
      s += `<circle cx="-130" cy="236" r="22" fill="none" stroke="${C.inkSoft}" stroke-width="2" opacity="0.6"/>`;
      s += `<path d="M40 252 c18 -38 34 -40 30 -8 c-4 26 20 -30 38 -24 c14 6 -6 30 12 22 c20 -10 30 -18 52 -14" fill="none" stroke="${C.ink}" stroke-width="3.2" stroke-linecap="round"/>`;
      s += `<line x1="30" y1="266" x2="190" y2="266" stroke="${C.inkFaint}" stroke-width="2"/>`;
    } else {
      s += `<line x1="${x0 + 22}" y1="${y0 + 26}" x2="${-x0 - 22}" y2="${y0 + 26}" stroke="${C.ink}" stroke-width="3"/>`;
      s += `<line x1="${x0 + 22}" y1="${y0 + 33}" x2="${-x0 - 22}" y2="${y0 + 33}" stroke="${C.ink}" stroke-width="1.5"/>`;
      s += `<path d="M0 -236 c-14 -10 -22 -26 -14 -34 c6 -6 12 -2 14 4 c2 -6 8 -10 14 -4 c8 8 0 24 -14 34z" fill="none" stroke="${C.ink}" stroke-width="2.5"/>`;
      s += `<text x="0" y="-188" text-anchor="middle" style="${F.serif};font-weight:600;font-size:34px;letter-spacing:5px" fill="${C.ink}">RECEITUÁRIO</text>`;
      s += `<line x1="${x0 + 22}" y1="-170" x2="${-x0 - 22}" y2="-170" stroke="${C.ink}" stroke-width="1.5"/>`;
      s += `<text x="-182" y="-130" style="${F.sans};font-weight:700;font-size:21px;letter-spacing:2.5px" fill="${C.ink2}">NOME DA PACIENTE</text>`;
      s += `<rect id="${id}-glow" x="-192" y="-124" width="384" height="102" rx="16" fill="${C.copper}" opacity="0"/>`;
      s += `<rect id="${id}-field" x="-184" y="-116" width="368" height="86" rx="10" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="3"/>`;
      s += `<text id="${id}-name" x="-150" y="-50" style="${F.hand};font-weight:700;font-size:78px" fill="#22305A" transform="rotate(-2 -150 -50)">Bibi</text>`;
      const lines = [[-150, 40, 300], [-150, 100, 250], [-150, 160, 280]];
      lines.forEach(([x, y, w], i) => {
        s += `<text x="-184" y="${y + 2}" style="${F.sans};font-weight:700;font-size:24px" fill="${C.ink2}">${i + 1}.</text>`;
        s += `<path d="${scribble(x, y, w, 11 + i)}" fill="none" stroke="#22305A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>`;
      });
      s += `<rect x="-184" y="206" width="150" height="62" rx="4" fill="none" stroke="${C.inkSoft}" stroke-width="2.5" opacity="0.7" transform="rotate(-4 -110 237)"/>`;
      s += `<path d="M-168 240 h118 M-168 226 h90" stroke="${C.inkSoft}" stroke-width="2" opacity="0.5" transform="rotate(-4 -110 237)"/>`;
      s += `<path d="M50 246 c10 -30 30 -26 22 0 c-6 18 24 -24 40 -16 c16 8 -10 26 10 20 c18 -6 26 -12 44 -8" fill="none" stroke="#22305A" stroke-width="3.2" stroke-linecap="round"/>`;
      s += `<line x1="30" y1="264" x2="190" y2="264" stroke="${C.inkFaint}" stroke-width="2"/>`;
    }
    s += `</g>`;
    return s;
  }

  // ---------------- MÃOS (vista de cima) ----------------
  // Ponta dos dedos perto de y=0, manga descendo para +y.
  function handTop(id, o) {
    const m = o.mirror ? -1 : 1;
    let s = `<g id="${id}"><g transform="scale(${m} 1)">`;
    // manga
    s += `<path d="M-82 175 C-86 150 -70 140 0 140 C70 140 86 150 82 175 L92 980 L-92 980 Z" fill="${o.sleeve}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-80 150 C-60 136 60 136 80 150 L82 188 C60 176 -60 176 -82 188 Z" fill="${o.cuff}" stroke="${C.ink}" stroke-width="3"/>`;
    if (o.pattern) {
      for (let i = -70; i <= 70; i += 20) s += `<path d="M${i - 6} 164 l6 -8 l6 8" fill="none" stroke="${o.pattern}" stroke-width="2.5"/>`;
    }
    // mão: dorso + dedos
    s += `<path d="M-56 150 C-62 110 -60 70 -52 44 L52 44 C60 70 62 110 56 150 Z" fill="${o.skin}" stroke="${C.ink}" stroke-width="3"/>`;
    const fingers = [[-38, -6, 22], [-13, -22, 23], [12, -18, 23], [36, 0, 21]];
    fingers.forEach(([x, y, w]) => {
      s += `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${70 - y}" rx="${w / 2}" fill="${o.skin}" stroke="${C.ink}" stroke-width="3"/>`;
      s += `<path d="M${x - w / 2 + 5} ${y + 18} q${w / 2 - 5} -4 ${w - 10} 0" fill="none" stroke="${o.shade}" stroke-width="2"/>`;
    });
    s += `<path d="M-52 44 C-40 52 40 52 52 44 L54 70 L-54 70 Z" fill="${o.skin}"/>`;
    s += `<path d="M-44 60 q6 4 12 0 M-20 60 q6 4 12 0 M4 60 q6 4 12 0 M28 60 q6 4 12 0" fill="none" stroke="${o.shade}" stroke-width="2"/>`;
    // polegar (por cima do papel)
    s += `<path d="M-54 110 C-80 96 -92 70 -86 52 C-82 40 -68 42 -64 54 C-60 70 -50 84 -44 92 Z" fill="${o.skin}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-52 140 C-30 150 30 150 52 140" fill="none" stroke="${o.shade}" stroke-width="2" opacity="0.7"/>`;
    if (o.ring) s += `<rect x="-24" y="40" width="23" height="8" rx="3" fill="#C7CCD6" stroke="${C.ink}" stroke-width="1.5"/>`;
    s += `</g></g>`;
    return s;
  }

  // ---------------- BALCÃO (vista de cima) ----------------
  function counterTop(id) {
    let s = `<g id="${id}">`;
    s += `<rect x="0" y="0" width="1080" height="1920" fill="${C.counter}"/>`;
    for (let i = 0; i < 46; i++) {
      const y = 20 + i * 42 + L.rand(i) * 20;
      const op = 0.18 + L.rand(i + 9) * 0.25;
      s += `<path d="M-10 ${y.toFixed(0)} C300 ${(y + 6 - L.rand(i + 3) * 12).toFixed(0)} 700 ${(y - 8 + L.rand(i + 4) * 14).toFixed(0)} 1090 ${(y + 3).toFixed(0)}" fill="none" stroke="${C.counter2}" stroke-width="${(1 + L.rand(i + 5) * 2.5).toFixed(1)}" opacity="${op.toFixed(2)}"/>`;
    }
    // pilha de formulários (canto superior esquerdo)
    s += `<g transform="translate(-60 560) rotate(-8)">`;
    for (let k = 0; k < 3; k++) s += `<rect x="${k * 4}" y="${-k * 4}" width="260" height="340" rx="4" fill="${C.sheet}" stroke="#D3C7AE" stroke-width="2"/>`;
    s += `<path d="${scribble(70, 60, 150, 41, 9)}" fill="none" stroke="${C.inkFaint}" stroke-width="2.5"/><path d="${scribble(70, 100, 120, 42, 9)}" fill="none" stroke="${C.inkFaint}" stroke-width="2.5"/></g>`;
    // caneta (canto superior direito)
    s += `<g transform="translate(905 610) rotate(64)">`;
    s += `<rect x="-14" y="-160" width="28" height="270" rx="12" fill="${C.ink}" stroke="#0F1930" stroke-width="2"/>`;
    s += `<path d="M-14 110 L0 160 L14 110 Z" fill="#B9BFCA" stroke="#0F1930" stroke-width="2"/>`;
    s += `<rect x="6" y="-150" width="6" height="110" rx="3" fill="#C7CCD6"/></g>`;
    // borda frontal do balcão
    s += `<rect x="0" y="1690" width="1080" height="230" fill="${C.ink2}"/>`;
    s += `<rect x="0" y="1682" width="1080" height="12" fill="#B9C3D3"/>`;
    s += `<rect x="0" y="1694" width="1080" height="4" fill="${C.ink}" opacity="0.5"/>`;
    s += `</g>`;
    return s;
  }

  // ---------------- PERSONAGENS (vista frontal, origem na base do pescoço) ----------------
  function eye(id, x, y, w, iris, lid, skin, older) {
    const hw = w / 2;
    let s = `<g id="${id}-open">`;
    s += `<path d="M${x - hw} ${y} Q${x} ${y - 13} ${x + hw} ${y} Q${x} ${y + 9} ${x - hw} ${y} Z" fill="#F8F2E8"/>`;
    s += `<circle cx="${x + 1}" cy="${y - 1.5}" r="6.6" fill="${iris}"/>`;
    s += `<circle cx="${x + 1}" cy="${y - 1.5}" r="3.2" fill="#140D0A"/>`;
    s += `<circle cx="${x + 3.2}" cy="${y - 3.8}" r="1.9" fill="#FFFFFF"/>`;
    s += `<path d="M${x - hw - 2} ${y + 0.5} Q${x} ${y - 15} ${x + hw + 2} ${y}" fill="none" stroke="${lid}" stroke-width="3.2" stroke-linecap="round"/>`;
    if (older) s += `<path d="M${x - hw + 2} ${y - 9} Q${x} ${y - 19} ${x + hw} ${y - 8}" fill="none" stroke="${lid}" stroke-width="1.6" opacity="0.55"/>`;
    s += `</g><g id="${id}-closed" style="display:none">`;
    s += `<path d="M${x - hw - 1} ${y - 1} Q${x} ${y - 4} ${x + hw + 1} ${y - 1}" fill="${skin}" stroke="none"/>`;
    s += `<path d="M${x - hw - 2} ${y - 1} Q${x} ${y + 5} ${x + hw + 2} ${y - 1}" fill="none" stroke="${lid}" stroke-width="3" stroke-linecap="round"/>`;
    s += `</g>`;
    return s;
  }

  const MARIAM = {
    skin: '#A9714E', shade: '#8A583B', lips: '#7C4434', lipsL: '#93573F', hair: '#231A1F',
    scarf: '#3D5280', scarfL: '#5B71A0', scarfD: '#2C3D63', tunic: '#C9D2DF', tunicD: '#AEB9CA', emb: '#1C2B4A',
    iris: '#3A2416',
  };
  const NADIA = {
    skin: '#E0B28C', shade: '#C38F6C', lips: '#A35F4D', lipsL: '#B9715C', brow: '#5A463A',
    scarf: '#CDB78E', scarfL: '#DCCAA6', scarfD: '#B39C70', border: '#1C2B4A', coat: '#27365A', coatL: '#34466F', coatD: '#1B2742',
    bag: '#8C7C66', bagD: '#6E604E', iris: '#4A3426',
  };

  // braço com cotovelo (mangas); a mão é desenhada à parte para ficar por cima do papel
  function armSVG(id, sleeve, cuff) {
    let s = `<g id="${id}">`;
    s += `<path id="${id}-uo" d="M0 0" fill="none" stroke="${C.ink}" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<path id="${id}-ui" d="M0 0" fill="none" stroke="${sleeve}" stroke-width="57" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<path id="${id}-cuff" d="M0 0" fill="none" stroke="${cuff}" stroke-width="54" stroke-linecap="butt"/>`;
    s += `</g>`;
    return s;
  }
  function handSVG(id, skin, shade) {
    // eixo +x = direção do antebraço
    let s = `<g id="${id}-hand">`;
    s += `<path d="M-4 -20 C16 -26 40 -24 52 -14 C62 -6 62 8 52 16 C40 25 14 26 -4 20 Z" fill="${skin}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M18 -22 C30 -40 46 -40 46 -30 C46 -22 36 -18 30 -14" fill="${skin}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="M36 -10 q8 2 14 0 M36 2 q8 2 14 0 M34 12 q8 2 12 0" fill="none" stroke="${shade}" stroke-width="2"/>`;
    s += `</g>`;
    return s;
  }
  // papel pequeno (receita vista de longe)
  function miniPaper(id, variant) {
    let s = `<g id="${id}">`;
    s += `<rect x="-75" y="-100" width="150" height="200" rx="3" fill="${C.sheet}" stroke="${C.ink}" stroke-width="2.5"/>`;
    if (variant === 'A') s += `<rect x="-75" y="-100" width="150" height="30" fill="${C.ink}"/>`;
    else s += `<path d="M-62 -84 H62 M-62 -79 H62" stroke="${C.ink}" stroke-width="2"/>`;
    s += `<rect x="-62" y="-60" width="124" height="30" rx="4" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="2.5"/>`;
    s += `<path d="${scribble(-52, -38, 60, 77, 9)}" fill="none" stroke="${C.ink}" stroke-width="2.5"/>`;
    [0, 26, 52].forEach((y, i) => (s += `<path d="${scribble(-60, y, 100 - i * 14, 80 + i, 7)}" fill="none" stroke="${C.ink2}" stroke-width="2"/>`));
    s += `</g>`;
    return s;
  }

  function mariam(id) {
    const c = MARIAM;
    let s = `<g id="${id}">`;
    s += `<g id="${id}-body">`;
    // túnica
    s += `<path d="M-36 -10 C-64 -2 -124 12 -152 44 C-174 68 -180 126 -182 206 L-188 600 L188 600 L182 206 C180 126 174 68 152 44 C124 12 64 -2 36 -10 Z" fill="${c.tunic}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-182 240 C-120 252 -60 258 0 258 C60 258 120 252 182 240" fill="none" stroke="${c.tunicD}" stroke-width="3"/>`;
    s += `<path d="M-60 270 L-58 600 M60 270 L58 600" stroke="${c.tunicD}" stroke-width="2.5"/>`;
    // bordado vertical da túnica
    s += `<path d="M0 200 L0 600" stroke="${c.emb}" stroke-width="14"/>`;
    for (let y = 214; y < 600; y += 26) s += `<path d="M-5 ${y} l5 -7 l5 7 l-5 7z" fill="${C.paper}"/>`;
    s += `</g>`;
    // xale (cabeça e ombros)
    s += `<path d="M0 -276 C72 -276 118 -222 118 -156 C118 -104 106 -66 98 -38 C122 -12 162 18 178 56 C194 94 198 152 190 216 L178 238 C120 208 60 198 0 208 C-60 198 -120 208 -178 238 L-190 216 C-198 152 -194 94 -178 56 C-162 18 -122 -12 -98 -38 C-106 -66 -118 -104 -118 -156 C-118 -222 -72 -276 0 -276 Z" fill="${c.scarf}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-150 40 C-136 100 -132 160 -140 222 M150 40 C136 100 132 160 140 222" fill="none" stroke="${c.scarfD}" stroke-width="2.5" opacity="0.7"/>`;
    s += `<path d="M-178 238 C-120 208 -60 198 0 208 C60 198 120 208 178 238" fill="none" stroke="${c.scarfL}" stroke-width="11"/>`;
    for (let i = -166; i <= 166; i += 22) {
      const u = Math.abs(i) / 178;
      const yy = 207 + 30 * u * u - (Math.abs(i) < 12 ? 0 : 2);
      s += `<circle cx="${i}" cy="${yy.toFixed(1)}" r="3" fill="${C.paper}"/>`;
    }
    // rosto
    s += `<path d="M0 -242 C44 -242 72 -206 72 -160 C72 -112 52 -76 0 -62 C-52 -76 -72 -112 -72 -160 C-72 -206 -44 -242 0 -242 Z" fill="${c.skin}"/>`;
    s += `<path d="M40 -226 C64 -206 72 -170 66 -132 C60 -100 44 -80 20 -68 C44 -92 56 -130 52 -170 C50 -196 46 -212 40 -226 Z" fill="${c.shade}" opacity="0.35"/>`;
    // cabelo (risca no meio)
    s += `<path d="M-66 -196 C-52 -244 52 -244 66 -196 C46 -222 14 -228 0 -214 C-14 -228 -46 -222 -66 -196 Z" fill="${c.hair}"/>`;
    // moldura contínua do xale em volta do rosto
    const faceM = 'M0 -238 C44 -238 70 -204 70 -160 C70 -112 50 -77 0 -64 C-50 -77 -70 -112 -70 -160 C-70 -204 -44 -238 0 -238 Z';
    s += `<path fill-rule="evenodd" d="M0 -262 C60 -262 96 -214 96 -150 C96 -82 56 -30 0 -22 C-56 -30 -96 -82 -96 -150 C-96 -214 -60 -262 0 -262 Z ${faceM}" fill="${c.scarfD}" stroke="${C.ink}" stroke-width="2.5"/>`;
    s += `<path d="M-84 -186 C-72 -236 -36 -254 0 -254 C36 -254 72 -236 84 -186 C66 -226 34 -244 0 -244 C-34 -244 -66 -226 -84 -186 Z" fill="${c.scarfL}" opacity="0.85"/>`;
    s += `<path d="M-60 -60 C-36 -36 36 -36 60 -60" fill="none" stroke="${c.scarf}" stroke-width="3" opacity="0.8"/>`;
    // ponta do xale caindo pelo ombro esquerdo dela (lado direito da tela)
    s += `<g id="${id}-tail"><path d="M70 -30 C112 30 132 190 124 440 L58 440 C64 270 58 120 30 26 Z" fill="${c.scarf}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M58 440 L124 440" stroke="${c.scarfL}" stroke-width="10"/>`;
    for (let x = 64; x <= 120; x += 14) s += `<circle cx="${x}" cy="440" r="3" fill="${C.paper}"/>`;
    s += `<path d="M84 40 C100 140 104 260 98 420" fill="none" stroke="${c.scarfD}" stroke-width="2.5" opacity="0.7"/></g>`;
    // traços do rosto
    s += `<path d="M-50 -183 Q-32 -194 -12 -185" fill="none" stroke="${c.hair}" stroke-width="6.5" stroke-linecap="round"/>`;
    s += `<path d="M50 -183 Q32 -194 12 -185" fill="none" stroke="${c.hair}" stroke-width="6.5" stroke-linecap="round"/>`;
    s += eye(`${id}-eL`, -30, -160, 32, c.iris, C.ink, c.skin, false);
    s += eye(`${id}-eR`, 30, -160, 32, c.iris, C.ink, c.skin, false);
    s += `<path d="M-3 -150 Q-1 -128 -8 -116 Q0 -110 10 -116" fill="none" stroke="${c.shade}" stroke-width="3" stroke-linecap="round"/>`;
    s += `<path d="M-21 -94 Q-10 -101 0 -97 Q10 -101 21 -94 Q0 -90 -21 -94 Z" fill="${c.lips}"/>`;
    s += `<path d="M-19 -93 Q0 -79 19 -93 Q0 -88 -19 -93 Z" fill="${c.lipsL}"/>`;
    s += `<path d="M-22 -94 Q0 -89 22 -94" fill="none" stroke="#5A2E22" stroke-width="2" stroke-linecap="round"/>`;
    s += `<circle cx="-44" cy="-122" r="13" fill="#C26A4E" opacity="0.16"/><circle cx="44" cy="-122" r="13" fill="#C26A4E" opacity="0.16"/>`;
    s += `</g>`;
    return s;
  }
  // camada da frente da Mariam: braços (recortados pelo xale), papel e mãos
  function mariamFront(id) {
    const c = MARIAM;
    let s = `<g id="${id}-front">`;
    s += `<clipPath id="${id}-clip"><path d="M-420 -420 L-198 -420 L-198 214 L-178 238 C-120 208 -60 198 0 208 C60 198 120 208 178 238 L198 214 L198 -420 L420 -420 L420 900 L-420 900 Z"/></clipPath>`;
    s += `<g clip-path="url(#${id}-clip)">${armSVG(`${id}-armR`, c.tunic, c.emb)}${armSVG(`${id}-armL`, c.tunic, c.emb)}</g>`;
    s += `<g id="${id}-paperPos">${miniPaper(`${id}-paper`, 'A')}</g>`;
    s += handSVG(`${id}-armR`, c.skin, c.shade) + handSVG(`${id}-armL`, c.skin, c.shade);
    s += `</g>`;
    return s;
  }

  function nadia(id) {
    const c = NADIA;
    let s = `<g id="${id}">`;
    // casaco
    s += `<path d="M-40 -6 C-70 2 -130 16 -158 48 C-180 72 -186 130 -188 210 L-194 600 L194 600 L188 210 C186 130 180 72 158 48 C130 16 70 2 40 -6 Z" fill="${c.coat}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-70 40 L-24 300 L0 600 M70 40 L24 300 L0 600" fill="none" stroke="${c.coatD}" stroke-width="4"/>`;
    s += `<path d="M-70 40 L-24 300 L-60 190 Z M70 40 L24 300 L60 190 Z" fill="${c.coatL}" opacity="0.8"/>`;
    [330, 410, 490].forEach((y) => (s += `<circle cx="-8" cy="${y}" r="9" fill="${c.coatD}" stroke="#0F1930" stroke-width="2"/>`));
    s += `<path d="M-150 80 C-160 200 -166 400 -168 600 M150 80 C160 200 166 400 168 600" fill="none" stroke="${c.coatD}" stroke-width="3" opacity="0.8"/>`;
    // alça da bolsa (diagonal)
    s += `<path d="M-120 30 L150 256" stroke="${c.bagD}" stroke-width="16" stroke-linecap="round"/>`;
    s += `<path d="M-120 30 L150 256" stroke="${c.bag}" stroke-width="10" stroke-linecap="round"/>`;
    // lenço
    s += `<path d="M0 -264 C84 -264 128 -204 126 -142 C124 -96 110 -64 116 -30 C122 6 110 40 76 72 C50 96 20 106 0 112 C-20 106 -50 96 -76 72 C-110 40 -122 6 -116 -30 C-110 -64 -124 -96 -126 -142 C-128 -204 -84 -264 0 -264 Z" fill="${c.scarf}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-76 72 C-50 96 -20 106 0 112 C20 106 50 96 76 72" fill="none" stroke="${c.border}" stroke-width="8"/>`;
    s += `<path d="M-108 -10 C-90 30 -50 70 0 90 M108 -10 C90 30 50 70 0 90" fill="none" stroke="${c.scarfD}" stroke-width="2.5" opacity="0.8"/>`;
    // rosto
    s += `<path d="M0 -236 C48 -236 78 -200 78 -152 C78 -104 52 -66 0 -62 C-52 -66 -78 -104 -78 -152 C-78 -200 -48 -236 0 -236 Z" fill="${c.skin}"/>`;
    s += `<path d="M-48 -222 C-70 -202 -78 -168 -72 -132 C-66 -102 -50 -82 -26 -70 C-50 -94 -60 -130 -58 -168 C-56 -194 -54 -210 -48 -222 Z" fill="${c.shade}" opacity="0.35"/>`;
    // moldura contínua do lenço (cobre mais a testa)
    const faceN = 'M0 -222 C48 -222 76 -194 76 -152 C76 -104 50 -68 0 -64 C-50 -68 -76 -104 -76 -152 C-76 -194 -48 -222 0 -222 Z';
    s += `<path fill-rule="evenodd" d="M0 -256 C62 -256 100 -208 100 -148 C100 -80 58 -26 0 -20 C-58 -26 -100 -80 -100 -148 C-100 -208 -62 -256 0 -256 Z ${faceN}" fill="${c.scarfD}" stroke="${C.ink}" stroke-width="2.5"/>`;
    s += `<path d="${faceN}" fill="none" stroke="${c.border}" stroke-width="9"/>`;
    s += `<path d="${faceN}" fill="none" stroke="${c.scarfL}" stroke-width="2" transform="translate(0 -1) scale(1.06) translate(0 -8)" opacity="0.9"/>`;
    s += `<path d="M-88 -196 C-72 -240 -36 -250 0 -250 C36 -250 72 -240 88 -196" fill="none" stroke="${c.scarfL}" stroke-width="6" opacity="0.8"/>`;
    // alfinete
    s += `<circle cx="70" cy="-96" r="6" fill="#C7CCD6" stroke="${C.ink}" stroke-width="1.5"/>`;
    // traços do rosto
    s += `<path d="M-52 -186 Q-34 -200 -14 -190" fill="none" stroke="${c.brow}" stroke-width="4.2" stroke-linecap="round"/>`;
    s += `<path d="M52 -186 Q34 -200 14 -190" fill="none" stroke="${c.brow}" stroke-width="4.2" stroke-linecap="round"/>`;
    s += eye(`${id}-eL`, -31, -155, 27, c.iris, '#3A2A22', c.skin, true);
    s += eye(`${id}-eR`, 31, -155, 27, c.iris, '#3A2A22', c.skin, true);
    s += `<path d="M-44 -136 Q-32 -131 -20 -136 M44 -136 Q32 -131 20 -136" fill="none" stroke="${c.shade}" stroke-width="2" opacity="0.6"/>`;
    // óculos
    s += `<circle cx="-31" cy="-155" r="25" fill="#FFFFFF" fill-opacity="0.08" stroke="${C.ink}" stroke-width="3.6"/>`;
    s += `<circle cx="31" cy="-155" r="25" fill="#FFFFFF" fill-opacity="0.08" stroke="${C.ink}" stroke-width="3.6"/>`;
    s += `<path d="M-7 -158 Q0 -165 7 -158 M-56 -160 L-78 -166 M56 -160 L78 -166" fill="none" stroke="${C.ink}" stroke-width="3.2" stroke-linecap="round"/>`;
    s += `<path d="M-3 -146 Q1 -126 -10 -118 Q-2 -110 10 -116 Q8 -121 6 -125" fill="none" stroke="${c.shade}" stroke-width="3" stroke-linecap="round"/>`;
    s += `<path d="M-22 -96 Q0 -86 22 -96 Q0 -91 -22 -96 Z" fill="${c.lips}"/>`;
    s += `<path d="M-23 -96 Q0 -87 23 -96" fill="none" stroke="#7D4436" stroke-width="2.6" stroke-linecap="round"/>`;
    s += `<path d="M-38 -114 Q-42 -98 -32 -86 M38 -114 Q42 -98 32 -86" fill="none" stroke="${c.shade}" stroke-width="2" opacity="0.5"/>`;
    s += `<circle cx="-48" cy="-118" r="13" fill="#D8806A" opacity="0.15"/><circle cx="48" cy="-118" r="13" fill="#D8806A" opacity="0.15"/>`;
    s += `</g>`;
    return s;
  }
  // camada da frente da Nadia: bolsa, braços, papel (dobrável), aba da bolsa e mãos
  function nadiaFront(id) {
    const c = NADIA;
    let s = `<g id="${id}-front">`;
    s += `<g transform="translate(150 290)">`;
    s += `<path d="M-74 -40 L74 -40 L80 70 C80 82 70 90 58 90 L-58 90 C-70 90 -80 82 -80 70 Z" fill="${c.bag}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-74 -40 L74 -40" stroke="${c.bagD}" stroke-width="6"/></g>`;
    s += armSVG(`${id}-armR`, '#3A4E80', c.scarf) + armSVG(`${id}-armL`, '#3A4E80', c.scarf);
    s += `<clipPath id="${id}-pclip"><rect id="${id}-pclipR" x="-600" y="-900" width="1200" height="2000"/></clipPath>`;
    s += `<g clip-path="url(#${id}-pclip)"><g id="${id}-paperPos">`;
    // papel dobrável: metade de baixo (fixa) + aba de cima; depois aba lateral
    s += `<g id="${id}-pB">${'<rect x="-75" y="0" width="150" height="100" rx="2" fill="' + C.sheet + '" stroke="' + C.ink + '" stroke-width="2.5"/>'}`;
    s += `<path d="${scribble(-60, 26, 110, 90, 7)}" fill="none" stroke="${C.ink2}" stroke-width="2"/><path d="${scribble(-60, 52, 90, 91, 7)}" fill="none" stroke="${C.ink2}" stroke-width="2"/></g>`;
    s += `<g id="${id}-pT"><g id="${id}-pTf"><rect x="-75" y="-100" width="150" height="100" rx="2" fill="${C.sheet}" stroke="${C.ink}" stroke-width="2.5"/>`;
    s += `<path d="M-62 -84 H62 M-62 -79 H62" stroke="${C.ink}" stroke-width="2"/><rect x="-62" y="-62" width="124" height="30" rx="4" fill="${C.copperPale}" stroke="${C.copper}" stroke-width="2.5"/>`;
    s += `<path d="${scribble(-52, -40, 60, 93, 9)}" fill="none" stroke="${C.ink}" stroke-width="2.5"/></g>`;
    s += `<g id="${id}-pTb" style="display:none"><rect x="-75" y="0" width="150" height="100" rx="2" fill="#EFE7D6" stroke="${C.ink}" stroke-width="2.5"/></g></g>`;
    s += `<g id="${id}-pL" style="display:none"><rect x="-75" y="0" width="75" height="100" fill="#EFE7D6" stroke="${C.ink}" stroke-width="2.5"/></g>`;
    s += `<g id="${id}-pS" style="display:none"><rect x="0" y="0" width="75" height="100" fill="#E9E0CD" stroke="${C.ink}" stroke-width="2.5"/></g>`;
    s += `</g></g>`;
    s += `<g id="${id}-flap" transform="translate(150 250)"><path d="M-78 -4 L78 -4 L76 64 C40 80 -40 80 -76 64 Z" fill="${c.bagD}" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<rect x="-10" y="58" width="20" height="14" rx="3" fill="#C7CCD6" stroke="${C.ink}" stroke-width="1.5"/></g>`;
    s += handSVG(`${id}-armR`, c.skin, c.shade) + handSVG(`${id}-armL`, c.skin, c.shade);
    s += `</g>`;
    return s;
  }

  // Busto simples para medalhões (estático, sem braços)
  function bust(id, who) {
    return who === 'M' ? mariam(id) : nadia(id);
  }

  // ---------------- CRIANÇA (retrato da identidade) ----------------
  function child(id) {
    const skin = '#C88C66', shade = '#A86F4E', hair = '#1F1A1C';
    let s = `<g id="${id}">`;
    s += `<path d="M-120 200 C-110 120 -70 96 -30 90 L30 90 C70 96 110 120 120 200 Z" fill="#5D79A8" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<path d="M-30 90 L0 128 L30 90" fill="#F3ECDD" stroke="${C.ink}" stroke-width="3"/>`;
    s += `<rect x="-18" y="60" width="36" height="40" fill="${skin}"/>`;
    s += `<path d="M0 -60 C48 -60 70 -24 70 14 C70 58 40 86 0 86 C-40 86 -70 58 -70 14 C-70 -24 -48 -60 0 -60 Z" fill="${skin}" stroke="${C.ink}" stroke-width="2.5"/>`;
    s += `<ellipse cx="-70" cy="18" rx="10" ry="16" fill="${skin}" stroke="${C.ink}" stroke-width="2.5"/><ellipse cx="70" cy="18" rx="10" ry="16" fill="${skin}" stroke="${C.ink}" stroke-width="2.5"/>`;
    s += `<path d="M-72 4 C-76 -50 -40 -74 2 -72 C44 -72 78 -48 72 6 C64 -16 50 -26 30 -24 C14 -36 -24 -36 -40 -22 C-56 -22 -66 -10 -72 4 Z" fill="${hair}"/>`;
    s += `<path d="M-40 -6 Q-28 -13 -16 -7 M40 -6 Q28 -13 16 -7" fill="none" stroke="${hair}" stroke-width="5" stroke-linecap="round"/>`;
    s += `<ellipse cx="-27" cy="12" rx="7" ry="8" fill="#1A120E"/><ellipse cx="27" cy="12" rx="7" ry="8" fill="#1A120E"/>`;
    s += `<circle cx="-25" cy="9" r="2.2" fill="#fff"/><circle cx="29" cy="9" r="2.2" fill="#fff"/>`;
    s += `<path d="M-2 18 Q0 36 -8 42 Q0 46 8 42" fill="none" stroke="${shade}" stroke-width="2.6" stroke-linecap="round"/>`;
    s += `<path d="M-16 58 Q0 68 16 58" fill="none" stroke="#6E3628" stroke-width="3.2" stroke-linecap="round"/>`;
    s += `</g>`;
    return s;
  }

  window.ART = { C, F, scribble, receipt, handTop, counterTop, mariam, nadia, mariamFront, nadiaFront, miniPaper, bust, child, MARIAM, NADIA };
})();
