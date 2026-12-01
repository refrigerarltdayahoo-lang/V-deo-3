// Monta o documento e expõe renderFrame(t) para o renderizador quadro a quadro.
(function () {
  const { clamp, E } = L;
  const V = TL.V;
  const defs = document.getElementById('defs');
  defs.innerHTML = window.MAP_DEFS() +
    `<radialGradient id="vig" cx="50%" cy="48%" r="75%"><stop offset="0.62" stop-color="#1C2B4A" stop-opacity="0"/><stop offset="1" stop-color="#1C2B4A" stop-opacity="0.22"/></radialGradient>`;
  const root = document.getElementById('scenes');
  const built = new Set();
  let html = '';
  for (const sc of SCENES) {
    if (built.has(sc.id)) continue;
    built.add(sc.id);
    html += sc.build.call(sc.upd);
  }
  root.innerHTML = html;

  // intervalos de visibilidade por grupo
  const groups = {};
  SCENES.forEach((sc, i) => {
    const next = SCENES[i + 1];
    const end = sc.range[1] + (next ? next.fin : 0);
    (groups[sc.id] = groups[sc.id] || []).push({ a: sc.range[0], b: end, fin: sc.fin, upd: sc.upd });
  });

  // legendas
  const capBox = document.getElementById('capBox');
  const cap = document.getElementById('cap');
  let curCue = -2;
  function fmt(txt) {
    return txt.split('\n').map((ln) => ln.replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>')).join('<br>');
  }
  function captions(t) {
    const C = TL.CUES;
    let found = -1, a = 0, b = 0;
    for (let i = 0; i < C.length; i++) {
      const s = V(C[i][0]) - 0.06;
      const nxt = i + 1 < C.length ? V(C[i + 1][0]) - 0.06 : Infinity;
      const e = Math.min(V(C[i][1]) + 0.32, nxt);
      if (t >= s && t < e) { found = i; a = s; b = e; break; }
    }
    if (found < 0 || C[found][2] === null) { cap.style.display = 'none'; curCue = -1; return; }
    if (found !== curCue) { capBox.innerHTML = fmt(C[found][2]); curCue = found; }
    cap.style.display = 'flex';
    const o = Math.min(clamp((t - a) / 0.1), clamp((b - t) / 0.12));
    cap.style.opacity = o.toFixed(3);
    cap.style.transform = `translateY(${(6 * (1 - E.out(clamp((t - a) / 0.16)))).toFixed(2)}px)`;
  }

  window.renderFrame = function (t) {
    for (const [id, list] of Object.entries(groups)) {
      const g = document.getElementById(id);
      let vis = null;
      for (const r of list) if (t >= r.a && t < r.b) vis = r;
      if (!vis) { if (g.style.display !== 'none') g.style.display = 'none'; continue; }
      g.style.display = '';
      g.style.opacity = vis.fin > 0 ? clamp((t - vis.a) / vis.fin).toFixed(3) : '1';
      vis.upd.update(t);
    }
    captions(t);
    return true;
  };
  window.DURATION = TL.DURATION;
  window.READY = document.fonts.ready.then(() => Promise.all([
    document.fonts.load("600 40px Fraunces"), document.fonts.load("700 40px Fraunces"), document.fonts.load("italic 600 40px Fraunces"),
    document.fonts.load("700 40px Caveat"), document.fonts.load("600 40px Inter"), document.fonts.load("700 40px Inter"), document.fonts.load("500 40px Inter"),
  ])).then(() => { const img = document.getElementById('grain'); return img.complete ? true : new Promise((r) => (img.onload = r, img.onerror = r)); });
})();
