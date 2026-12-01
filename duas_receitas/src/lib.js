// Utilitários de animação determinística: tudo é função do tempo t (segundos de vídeo).
(function () {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    lin: (t) => t,
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    outQuint: (t) => 1 - Math.pow(1 - t, 5),
    in: (t) => t * t * t,
    in2: (t) => t * t,
    sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    outBack: (t) => {
      const c1 = 1.4, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
  };
  // valor animado entre keyframes [[t, v], ...] com easing por trecho
  function keys(t, ks, ease = E.inOut) {
    if (t <= ks[0][0]) return ks[0][1];
    for (let i = 1; i < ks.length; i++) {
      if (t <= ks[i][0]) {
        const [t0, v0] = ks[i - 1];
        const [t1, v1, e] = ks[i];
        const p = (e || ease)((t - t0) / (t1 - t0));
        if (Array.isArray(v0)) return v0.map((a, j) => lerp(a, v1[j], p));
        return lerp(v0, v1, p);
      }
    }
    return ks[ks.length - 1][1];
  }
  // fade in/out simples
  function fio(t, a, b, fi = 0.25, fo = 0.25) {
    if (t < a || t > b) return 0;
    return Math.min(fi > 0 ? clamp((t - a) / fi) : 1, fo > 0 ? clamp((b - t) / fo) : 1);
  }
  const $ = (id) => {
    const el = document.getElementById(id);
    if (!el) throw new Error('missing #' + id);
    return el;
  };
  const cache = {};
  function el(id) {
    return cache[id] || (cache[id] = $(id));
  }
  function attr(id, k, v) {
    const e = el(id);
    const s = typeof v === 'number' ? (Math.round(v * 1000) / 1000).toString() : v;
    if (e.getAttribute(k) !== s) e.setAttribute(k, s);
  }
  function op(id, v) {
    const e = el(id);
    const s = (Math.round(clamp(v) * 1000) / 1000).toString();
    if (e.style.opacity !== s) e.style.opacity = s;
    const d = v <= 0.001 ? 'none' : '';
    if (e.style.display !== d) e.style.display = d;
  }
  function show(id, on) {
    const e = el(id);
    const d = on ? '' : 'none';
    if (e.style.display !== d) e.style.display = d;
  }
  const r3 = (v) => Math.round(v * 100) / 100;
  function tf(id, x = 0, y = 0, s = 1, r = 0, sx = null, sy = null) {
    let str = `translate(${r3(x)} ${r3(y)})`;
    if (r) str += ` rotate(${r3(r)})`;
    if (sx !== null || sy !== null) str += ` scale(${r3(sx ?? s)} ${r3(sy ?? s)})`;
    else if (s !== 1) str += ` scale(${Math.round(s * 10000) / 10000})`;
    attr(id, 'transform', str);
  }
  // pseudo-aleatório determinístico
  function rand(seed) {
    let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  // piscar de olhos: devolve 0..1 (1 = olho fechado)
  function blink(t, seed) {
    const period = 3.2 + rand(seed) * 1.6;
    const ph = (t + rand(seed + 1) * period) % period;
    const d = 0.14;
    if (ph < d) return Math.sin((ph / d) * Math.PI);
    return 0;
  }
  window.L = { clamp, lerp, prog, E, keys, fio, el, attr, op, show, tf, rand, blink };
})();
