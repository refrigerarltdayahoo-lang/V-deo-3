/* Academia Pulsar Saúde: interações (sem dependências) */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');
  var calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var WA = '5531983936075';
  var MSG = 'Olá! Vim pelo site e quero agendar uma visita na Pulsar.';

  /* Links de WhatsApp com mensagem pronta */
  document.querySelectorAll('[data-wa]').forEach(function (a) {
    a.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(a.getAttribute('data-msg') || MSG);
    a.target = '_blank';
    a.rel = 'noopener';
  });

  /* Topo: fundo ao rolar e esconde ao descer */
  var topo = document.getElementById('topo');
  var ultimoY = 0;
  function aoRolar() {
    var y = window.scrollY;
    topo.classList.toggle('rolou', y > 40);
    topo.classList.toggle('esconde', y > 500 && y > ultimoY && !menu.classList.contains('aberto'));
    ultimoY = y;
  }

  /* Menu mobile */
  var menu = document.getElementById('menu');
  var burger = document.getElementById('burger');
  function fecharMenu() {
    menu.classList.remove('aberto');
    topo.classList.remove('menu-aberto');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Abrir menu');
    document.body.style.overflow = '';
  }
  burger.addEventListener('click', function () {
    var abrir = !menu.classList.contains('aberto');
    if (!abrir) return fecharMenu();
    menu.classList.add('aberto');
    topo.classList.add('menu-aberto');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Fechar menu');
    document.body.style.overflow = 'hidden';
    var primeiro = menu.querySelector('a');
    if (primeiro) setTimeout(function () { primeiro.focus(); }, 150);
  });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) fecharMenu(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.classList.contains('aberto')) { fecharMenu(); burger.focus(); }
  });

  /* Aparecer ao rolar */
  var observar = 'IntersectionObserver' in window;
  var alvos = document.querySelectorAll('.reveal, .reveal-img, .dist, .mapa-calor, [data-contar]');
  if (!observar || calmo) {
    alvos.forEach(function (el) { el.classList.add('visivel'); if (el.dataset.contar) contar(el, true); });
  } else {
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add('visivel');
        if (el.dataset.contar) contar(el, false);
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    var irmaos = new Map();
    alvos.forEach(function (el) {
      /* pequeno atraso em cascata entre irmãos */
      var pai = el.parentElement, n = irmaos.get(pai) || 0;
      irmaos.set(pai, n + 1);
      if (el.classList.contains('reveal')) el.style.transitionDelay = Math.min(n * 70, 350) + 'ms';
      io.observe(el);
    });
  }

  /* Contadores (apenas números reais do perfil) */
  function contar(el, direto) {
    var alvo = parseFloat(el.dataset.contar);
    var dec = parseInt(el.dataset.decimais || '0', 10);
    var milhar = el.hasAttribute('data-milhar');
    function fmt(v) {
      var s = v.toFixed(dec).replace('.', ',');
      if (milhar) s = Math.round(v).toLocaleString('pt-BR');
      return s;
    }
    if (direto) { el.textContent = fmt(alvo); return; }
    var dur = 1600, t0 = null;
    function passo(t) {
      if (!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      var e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(alvo * e);
      if (p < 1) requestAnimationFrame(passo); else el.textContent = fmt(alvo);
    }
    requestAnimationFrame(passo);
  }

  /* Parallax suave */
  var para = document.querySelectorAll('[data-parallax]');
  var pedido = false;
  function quadro() {
    pedido = false;
    aoRolar();
    if (calmo) return;
    var y = window.scrollY;
    para.forEach(function (el) {
      if (y < window.innerHeight * 1.2) el.style.transform = 'translate3d(0,' + (y * parseFloat(el.dataset.parallax)).toFixed(1) + 'px,0)';
    });
  }
  window.addEventListener('scroll', function () {
    if (!pedido) { pedido = true; requestAnimationFrame(quadro); }
  }, { passive: true });
  quadro();

  /* Aberto agora (horário de Belo Horizonte) */
  var HORAS = { 0: [9, 13], 1: [5, 22], 2: [5, 22], 3: [5, 22], 4: [5, 22], 5: [5, 22], 6: [8, 13] };
  function agoraBH() {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    var dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return { dia: dias[o.weekday], h: parseInt(o.hour, 10) + parseInt(o.minute, 10) / 60 };
  }
  function proximaAbertura(dia, h) {
    var nomes = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    if (h < HORAS[dia][0]) return 'abre hoje às ' + HORAS[dia][0] + 'h';
    var d = (dia + 1) % 7;
    return 'abre ' + (d === (dia + 1) % 7 ? 'amanhã' : nomes[d]) + ' às ' + HORAS[d][0] + 'h';
  }
  (function () {
    var a = agoraBH(), faixa = HORAS[a.dia], aberto = a.h >= faixa[0] && a.h < faixa[1];
    var box = document.getElementById('status-aberto');
    if (box) {
      box.classList.toggle('sim', aberto);
      box.querySelector('dd').innerHTML = aberto
        ? '<b>Aberto</b> até ' + faixa[1] + 'h'
        : '<b>Fechado</b> ' + proximaAbertura(a.dia, a.h);
    }
    document.querySelectorAll('.horas tr[data-dias]').forEach(function (tr) {
      if (tr.dataset.dias.split(',').indexOf(String(a.dia)) > -1) tr.classList.add('hoje');
    });
  })();

  /* Mapa de calor: movimento típico (dados públicos do Google, 0–100) */
  var MOV = {
    Seg: [18,27,34,38,38,36,31,28,27,30,34,47,67,87,89,71,47],
    Ter: [30,45,49,48,41,36,30,27,29,33,42,58,82,100,99,77,47],
    Qua: [24,37,47,50,43,35,30,30,32,35,41,54,74,93,93,73,47],
    Qui: [28,41,50,49,41,34,30,29,29,32,38,51,70,84,82,64,41],
    Sex: [21,27,34,38,39,33,28,22,23,25,31,39,48,54,55,46,32],
    'Sáb': [null,null,null,18,29,37,37,27,null,null,null,null,null,null,null,null,null],
    Dom: [null,null,null,null,11,17,19,15,null,null,null,null,null,null,null,null,null]
  };
  var DIA_LONGO = { Seg: 'Segunda', Ter: 'Terça', Qua: 'Quarta', Qui: 'Quinta', Sex: 'Sexta', 'Sáb': 'Sábado', Dom: 'Domingo' };
  var mapa = document.getElementById('mapa-calor');
  if (mapa) {
    var html = '', i = 0;
    Object.keys(MOV).forEach(function (dia) {
      html += '<span class="dia">' + dia + '</span>';
      MOV[dia].forEach(function (v, k) {
        var h = 5 + k, d = Math.min(i++ * 6, 700);
        if (v === null) {
          html += '<span class="cel fechado" style="transition-delay:' + d + 'ms" aria-hidden="true"></span>';
        } else {
          var txt = DIA_LONGO[dia] + ', ' + h + 'h: ' + v + '% do pico';
          html += '<span class="cel" tabindex="0" role="img" aria-label="' + txt + '" data-v="' + v + '" data-txt="' + txt + '" style="--a:' + (0.12 + 0.88 * v / 100).toFixed(2) + ';transition-delay:' + d + 'ms"></span>';
        }
      });
    });
    html += '<span></span>';
    for (var h = 5; h <= 21; h++) html += '<span class="hora" aria-hidden="true">' + h + 'h</span>';
    mapa.innerHTML = html;
    mapa.setAttribute('role', 'group');
    mapa.setAttribute('aria-label', 'Movimento típico por dia e hora');

    var dica = document.createElement('div');
    dica.className = 'dica';
    dica.setAttribute('aria-hidden', 'true');
    document.body.appendChild(dica);
    function mostra(el) {
      var r = el.getBoundingClientRect();
      dica.textContent = el.dataset.txt;
      var x = Math.min(Math.max(r.left + r.width / 2, 90), window.innerWidth - 90);
      dica.style.left = x + 'px';
      dica.style.top = r.top + 'px';
      dica.classList.add('on');
    }
    function some() { dica.classList.remove('on'); }
    mapa.addEventListener('pointerover', function (e) { var c = e.target.closest('.cel[data-v]'); if (c) mostra(c); });
    mapa.addEventListener('pointerleave', some);
    mapa.addEventListener('focusin', function (e) { var c = e.target.closest('.cel[data-v]'); if (c) mostra(c); });
    mapa.addEventListener('focusout', some);
    window.addEventListener('scroll', some, { passive: true });
  }

  /* Botão flutuante: aparece depois do hero e some no CTA final */
  var flut = document.getElementById('wa-flutuante');
  var hero = document.getElementById('inicio');
  var fim = document.getElementById('final');
  if (flut && observar) {
    var vis = { hero: true, fim: false };
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { vis[e.target === hero ? 'hero' : 'fim'] = e.isIntersecting; });
      flut.classList.toggle('on', !vis.hero && !vis.fim);
    });
    obs.observe(hero); obs.observe(fim);
  } else if (flut) { flut.classList.add('on'); }

  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
})();
