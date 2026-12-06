// Composição de cada quadro: cena (com câmera), HUD fixo da série e legenda palavra a palavra.
window.DURATION = TL.dur;
const svg = document.getElementById('root');
const DEFS = defs();

// ------------------------------------------------------------------ HUD (igual em todos os episódios)
function hud(t) {
  const dias = TL.dias;
  let s = '';
  const caixa = (x, y, w, h, inner, k = 1, cor = '#fffdf6') =>
    G(R(-w / 2 + 6, -h / 2 + 8, w, h, 26, 'rgba(10,8,20,0.35)', 0) + R(-w / 2, -h / 2, w, h, 26, cor, 8) + inner, x + w / 2, y + h / 2, k);
  // pulsos e barra "NAMORADA" vêm do episódio (window.EP, definido em scenes.js)
  const ep = window.EP || {};
  const kDias = 1 + (ep.pulsoDias || []).reduce((acc, x) => acc + 0.2 * soco(t, x, 0.5), 0);
  s += caixa(36, 150, 236, 170,
    T(0, -42, 'FALTAM', { size: 30, fill: OL, stroke: null }) +
    T(0, 40, String(dias), { size: 96, fam: 'Barlow Condensed', wt: 900, fill: COR.verm, stroke: null }) +
    T(0, 70, 'DIAS PRA CEIA', { size: 25, fill: OL, stroke: null }), kDias);
  s += caixa(290, 150, 250, 170,
    T(0, -46, 'ADRIAN ATÉ A CEIA', { size: 22, fill: '#5b5870', stroke: null }) +
    T(0, 48, `DIA ${TL.dia || 1}`, { size: 100, fam: 'Barlow Condensed', wt: 900, fill: OL, stroke: null }), 1);
  const pct = ep.namorada ? ep.namorada(t) : 0;
  const kNam = 1 + (ep.pulsoNam || []).reduce((acc, [x, a]) => acc + a * soco(t, x, 0.55), 0);
  const piscar = ep.piscar ? ep.piscar(t) : false;
  s += caixa(558, 150, 486, 170,
    coracao(-196, -30, 0.62, '#ff4d6d', 10) +
    T(-164, -14, 'NAMORADA', { size: 36, fill: OL, stroke: null, anchor: 'start' }) +
    T(212, -6, `${Math.round(pct)}%`, { size: pct >= 9.5 ? 62 : 74, fam: 'Barlow Condensed', wt: 900, fill: piscar ? OL : COR.verm, stroke: null, anchor: 'end' }) +
    R(-210, 28, 420, 40, 20, '#f3e3e3', 7) + R(-206, 32, 10 + 402 * clamp(pct / 100), 32, 16, pct > 0 ? '#ff4d6d' : COR.verm, 0), kNam);
  return s;
}

// ------------------------------------------------------------------ legendas (2–3 palavras, palavra ativa em verde)
const FRACAS = new Set(['A', 'O', 'E', 'DA', 'DE', 'DO', 'DAS', 'DOS', 'QUE', 'PRA', 'COM', 'NA', 'NO', 'UM', 'UMA', 'OS', 'AS', 'EM', 'POR', 'OU', 'ÀS', 'É', 'SE']);
const BLOCOS = (() => {
  const out = [];
  for (const f of TL.falas) {
    const toks = f.texto.split(/\s+/);
    const pal = f.palavras;
    const usar = toks.length === pal.length;
    let cur = null;
    for (let i = 0; i < pal.length; i++) {
      const raw = usar ? toks[i] : pal[i].p;
      const limpo = raw.replace(/[.,:;!…]+/g, '').replace(/\.\.\./g, '').toUpperCase();
      const fim = /[.,:;!?…]$/.test(raw);
      if (!cur) cur = { t0: pal[i].t0 - 0.04, falaFim: f.t1, palavras: [] };
      cur.palavras.push({ p: limpo, t0: pal[i].t0, t1: pal[i].t1 });
      const chars = cur.palavras.map((w) => w.p).join(' ').length;
      const prox = pal[i + 1] ? (usar ? toks[i + 1] : pal[i + 1].p) : '';
      const corta = fim || cur.palavras.length >= 3 || chars >= 13 || chars + prox.length + 1 > 17 || i === pal.length - 1;
      if (corta && !fim && i < pal.length - 1 && cur.palavras.length > 1 && FRACAS.has(limpo)) {
        // não termina bloco em palavra fraca ("da", "de", "que"...): ela abre o próximo
        const w = cur.palavras.pop();
        out.push(cur);
        cur = { t0: w.t0 - 0.04, falaFim: f.t1, palavras: [w] };
      } else if (corta) { out.push(cur); cur = null; }
    }
  }
  for (let i = 0; i < out.length; i++) {
    const prox = out[i + 1];
    out[i].t1 = prox ? Math.min(prox.t0, out[i].falaFim + 0.35) : out[i].falaFim + 0.4;
  }
  return out;
})();
function legenda(t, y) {
  const b = BLOCOS.find((x) => t >= x.t0 && t < x.t1);
  if (!b) return '';
  const size0 = 98;
  const texto = b.palavras.map((w) => w.p).join(' ');
  const wEst = larg(texto, size0, 800);
  const size = wEst > 960 ? Math.floor((size0 * 960) / wEst) : size0;
  const k = 0.82 + 0.18 * E.back(prog(t, b.t0, b.t0 + 0.13));
  let tsp = '';
  b.palavras.forEach((w, i) => {
    const ativa = t >= w.t0 - 0.02 && (i === b.palavras.length - 1 || t < b.palavras[i + 1].t0 - 0.02);
    tsp += `<tspan fill="${ativa ? COR.lima : '#ffffff'}">${esc(w.p)}${i < b.palavras.length - 1 ? ' ' : ''}</tspan>`;
  });
  const txt = `<text x="0" y="${f2(size * 0.36)}" font-family="Inter" font-weight="800" font-size="${size}" text-anchor="middle" stroke="${OL}" stroke-width="${f2(size * 0.2)}" stroke-linejoin="round" style="paint-order:stroke" letter-spacing="-1">${tsp}</text>`;
  const sombra = `<text x="6" y="${f2(size * 0.36 + 9)}" font-family="Inter" font-weight="800" font-size="${size}" text-anchor="middle" fill="${OL}" stroke="${OL}" stroke-width="${f2(size * 0.2)}" stroke-linejoin="round" letter-spacing="-1" opacity="0.5">${esc(texto)}</text>`;
  return G(sombra + txt, 540, y, k);
}

// ------------------------------------------------------------------ câmera e quadro
function cameraDe(sh, t) {
  const c = sh.cam || {};
  const lt = prog(t, sh.a, sh.b);
  let k = lerp(c.k0 || 1, c.k1 === undefined ? 1.06 : c.k1, c.ease === 'io' ? E.io(lt) : lt);
  let x = lerp(c.x0 || 0, c.x1 || 0, E.io(lt)), y = lerp(c.y0 || 0, c.y1 || 0, E.io(lt)), r = 0;
  for (const p of sh.punch || []) k += (p.k || 0.07) * soco(t, p.t !== undefined ? p.t : p, 0.35);
  for (const [t0, t1, amp] of sh.shake || []) {
    if (t >= t0 && t < t1) {
      const a = amp * (1 - prog(t, t0, t1) * 0.6);
      x += ruido(t * 3, 1) * a; y += ruido(t * 3, 2) * a; r += ruido(t * 3, 3) * a * 0.04;
    }
  }
  return { k, x, y, r, fx: c.fx || 540, fy: c.fy || 960 };
}
function shotEm(t) {
  for (const sh of SHOTS) if (t >= sh.a && t < sh.b) return sh;
  return SHOTS[SHOTS.length - 1];
}
window.renderFrame = (t) => {
  const sh = shotEm(t);
  const lt = t - sh.a;
  const cam = cameraDe(sh, t);
  let cena = sh.draw(t, lt, sh);
  cena = `<g transform="translate(${f2(cam.fx + cam.x)} ${f2(cam.fy + cam.y)}) rotate(${f2(cam.r)}) scale(${f2(cam.k)}) translate(${-cam.fx} ${-cam.fy})">${cena}</g>`;
  let topo = '<rect width="1080" height="1920" fill="url(#gVinheta)"/>';
  if (sh.flash) topo += `<rect width="1080" height="1920" fill="#fff" opacity="${f2(Math.max(0, 1 - lt / 0.16))}"/>`;
  if (sh.sobre) topo += sh.sobre(t, lt, sh);
  const hudOn = sh.semHud ? '' : hud(t);
  svg.innerHTML = `<defs>${DEFS}</defs>${cena}${topo}${hudOn}${legenda(t, sh.capY || 1335)}`;
};
window.READY = document.fonts.ready.then(() => { window.renderFrame(0); return true; });
