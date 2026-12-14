/* Fundo cósmico do Elétrons e Estrelas
   © Nicoly Canteiro Araújo
   - Dois céus: "Galáxia" (tema escuro) e "Nebulosa" (tema claro), com transição suave ao trocar o tema.
   - Planetas com textura real projetada numa esfera de verdade (pixel a pixel), luz de estrela com
     terminador suave, borda de atmosfera, nuvens, luzes noturnas e brilho do oceano na Terra,
     anéis de Saturno com sombra.
   - Faixa da Via Láctea, estrelas em camadas que cintilam e estrelas cadentes frequentes.
   - Texturas carregadas só quando o planeta se aproxima da tela; qualidade menor em aparelhos fracos. */
(function () {
  'use strict';
  var cv = document.getElementById('cosmos');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var root = document.documentElement;
  /* Movimento: para quando o sistema pede menos movimento ou quando a pessoa usa "Pausar animações" */
  function pedeParado() { return window.EEA11y ? window.EEA11y.parado() : matchMedia('(prefers-reduced-motion: reduce)').matches; }
  var still = pedeParado();
  document.addEventListener('ee:movimento', function () {
    var antes = still; still = pedeParado();
    if (antes && !still && !laco) laco = requestAnimationFrame(frame);
    else if (still) frame(performance.now());
  });
  var conn = navigator.connection || {};
  var FRACO = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2 || !!conn.saveData;
  var DPR = Math.min(FRACO ? 1 : 1.5, window.devicePixelRatio || 1);
  var W = 0, H = 0, D = 0, t0 = performance.now(), SY = window.scrollY || 0;
  var TAU = Math.PI * 2;

  /* ---------- Paletas dos dois céus ---------- */
  var SKY = {
    galaxia:  { top: [0, 0, 0],     bot: [4, 5, 10],    star: ['255,255,255', '200,214,255', '255,244,230'], arm: [222, 230, 250], core: [255, 255, 255], halo: [190, 205, 240] },
    nebulosa: { top: [6, 8, 26],    bot: [20, 8, 34],   star: ['255,236,214', '255,200,236', '206,226,255'], arm: [255, 206, 170], core: [255, 240, 214], halo: [255, 150, 200] }
  };
  function themeMix() { return root.getAttribute('data-theme') === 'light' ? 1 : 0; }
  var mix = themeMix(), mixTarget = mix;
  new MutationObserver(function () { mixTarget = themeMix(); if (still) frame(performance.now()); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  function lerp(a, b, k) { return a + (b - a) * k; }
  function lerpRGB(a, b, k) { return 'rgb(' + Math.round(lerp(a[0], b[0], k)) + ',' + Math.round(lerp(a[1], b[1], k)) + ',' + Math.round(lerp(a[2], b[2], k)) + ')'; }

  /* ---------- Utilidades ---------- */
  function offscreen(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function parallaxY(f, sp) { return H * 0.5 + (f * (D - H) - SY) * sp; }

  /* ---------- Estrelas (3 camadas de paralaxe) ---------- */
  var layers = [], twinklers = [];
  function buildStars() {
    var r = rnd(7), area = W * H / (1366 * 768);
    twinklers = [];
    layers = (FRACO ? [[110, 0.08, 0.7], [55, 0.22, 1.05], [24, 0.45, 1.6]] : [[260, 0.05, 0.6], [120, 0.15, 0.95], [30, 0.42, 1.6]]).map(function (k, li) {
      var c = offscreen(W, H), g = c.getContext('2d');
      if (li === 0 && via) g.drawImage(via, 0, 0); /* a faixa da Via Láctea vai junto da camada mais distante: sem custo extra por quadro */
      var cols = [];
      for (var i = 0, n = Math.round(k[0] * Math.max(0.6, area)); i < n; i++) {
        var st = { x: r() * W, y: r() * H, r: r() * k[2] + 0.3, p: r() * TAU, c: r() < 0.7 ? 0 : (r() < 0.5 ? 1 : 2), k: li, sp: k[1] };
        if ((st.r > 1.25 || r() < 0.035) && twinklers.length < (FRACO ? 40 : 90)) { twinklers.push(st); continue; }
        var hue = ['255,255,255', '170,200,255', '255,214,150', '255,160,215', '160,235,255'][(r() * 5) | 0], al = 0.6 + r() * 0.4;
        if (st.r > 0.9) { var gl = g.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r * 4.5); gl.addColorStop(0, 'rgba(' + hue + ',' + (al * 0.55).toFixed(2) + ')'); gl.addColorStop(1, 'rgba(' + hue + ',0)'); g.fillStyle = gl; g.fillRect(st.x - st.r * 4.5, st.y - st.r * 4.5, st.r * 9, st.r * 9); }
        g.fillStyle = 'rgba(' + hue + ',' + al.toFixed(2) + ')';
        g.beginPath(); g.arc(st.x, st.y, st.r, 0, TAU); g.fill();
      }
      return { c: c, sp: k[1] };
    });
  }
  /* ---------- Galáxias espirais (sprites por paleta) ---------- */
  var GAL = [{ f: 0.15, x: 0.28, r: 170, a: 0.5, s: 11 }, { f: 0.5, x: 0.66, r: 230, a: -0.6, s: 23 }, { f: 0.85, x: 0.38, r: 190, a: 0.3, s: 37 }];
  function galaxySprite(R, pal, seed) {
    var size = R * 2.6, c = offscreen(size, size), g = c.getContext('2d'), m = size / 2, r = rnd(seed);
    g.globalCompositeOperation = 'lighter';
    var halo = g.createRadialGradient(m, m, 0, m, m, R * 1.25);
    halo.addColorStop(0, 'rgba(' + pal.halo + ',.16)'); halo.addColorStop(0.5, 'rgba(' + pal.halo + ',.05)'); halo.addColorStop(1, 'rgba(' + pal.halo + ',0)');
    g.fillStyle = halo; g.fillRect(0, 0, size, size);
    for (var i = 0; i < 2600; i++) {
      var arm = i % 2, t = r(), rr = Math.pow(t, 0.62) * R, ang = arm * Math.PI + (rr / R) * 5.2 + (r() - 0.5) * (0.35 + 0.5 * (1 - rr / R));
      var px = m + Math.cos(ang) * rr, py = m + Math.sin(ang) * rr, al = (1 - rr / R) * 0.55 + 0.06, s = r() < 0.06 ? 1.6 : 1;
      g.fillStyle = 'rgba(' + pal.arm + ',' + al.toFixed(2) + ')'; g.fillRect(px, py, s, s);
    }
    for (var j = 0; j < 40; j++) { /* aglomerados rosados de formação estelar */
      var aa = r() * TAU, d = (0.3 + r() * 0.6) * R, hx = m + Math.cos(aa) * d, hy = m + Math.sin(aa) * d, hr = 3 + r() * 6;
      var hg = g.createRadialGradient(hx, hy, 0, hx, hy, hr); hg.addColorStop(0, 'rgba(255,150,190,.22)'); hg.addColorStop(1, 'rgba(255,150,190,0)');
      g.fillStyle = hg; g.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    }
    var core = g.createRadialGradient(m, m, 0, m, m, R * 0.28);
    core.addColorStop(0, 'rgba(' + pal.core + ',.95)'); core.addColorStop(0.35, 'rgba(' + pal.core + ',.35)'); core.addColorStop(1, 'rgba(' + pal.core + ',0)');
    g.fillStyle = core; g.fillRect(0, 0, size, size);
    return c;
  }
  var galSprites = { galaxia: [], nebulosa: [] };
  GAL.forEach(function (gx) {
    galSprites.galaxia.push(galaxySprite(gx.r, SKY.galaxia, gx.s));
    galSprites.nebulosa.push(galaxySprite(gx.r, SKY.nebulosa, gx.s + 100));
  });

  /* ---------- Nuvens de nebulosa (só no céu "Nebulosa") ---------- */
  var nebula = null;
  function buildNebula() {
    nebula = offscreen(W, H * 2); var g = nebula.getContext('2d'), r = rnd(91);
    var cols = ['255,90,170', '120,90,255', '60,190,230', '255,150,90'];
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 26; i++) {
      var x = r() * W, y = r() * H * 2, rad = (0.18 + r() * 0.35) * Math.max(W, H), c = cols[i % cols.length];
      var gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(' + c + ',.10)'); gr.addColorStop(0.5, 'rgba(' + c + ',.035)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  /* ---------- Planetas com textura ---------- */
  var PLANETS = [
    { tex: 'saturno', f: 0.08, x: 0.86, r: 62,  sp: 0.55, spin: 0.020, tilt: -0.32, ring: true, atm: '240,220,180', atmA: 0.25 },
    { tex: 'marte',   f: 0.27, x: 0.08, r: 40,  sp: 0.75, spin: 0.030, atm: '255,170,130', atmA: 0.45 },
    { tex: 'jupiter', f: 0.45, x: 0.91, r: 104, sp: 0.45, spin: 0.045, atm: '255,225,190', atmA: 0.25 },
    { tex: 'terra',   f: 0.63, x: 0.07, r: 44,  sp: 0.80, spin: 0.025, atm: '110,170,255', atmA: 0.9, earth: true, moon: true },
    { tex: 'netuno',  f: 0.81, x: 0.89, r: 56,  sp: 0.60, spin: 0.030, atm: '110,190,255', atmA: 0.6 }
  ];
  /* Luz da estrela vinda de cima à esquerda, um pouco de frente (vetor unitário) */
  var LUZ = (function () { var v = [-0.62, -0.38, 0.69], n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n]; })();
  var MEIO = (function () { var h = [LUZ[0], LUZ[1], LUZ[2] + 1], n = Math.hypot(h[0], h[1], h[2]); return [h[0] / n, h[1] / n, h[2] / n]; })();
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  /* Lê os pixels de uma textura (uma vez só) */
  function pixels(img, w, h) {
    var c = offscreen(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    try { return g.getImageData(0, 0, w, h).data; } catch (e) { return null; }
  }
  function carregar(src, cb) { var im = new Image(); im.decoding = 'async'; im.onload = function () { cb(im); }; im.onerror = function () { cb(null); }; im.src = src; }

  function prepararPlaneta(p) {
    if (p.pedido) return; p.pedido = true;
    var faltam = 1, tw = FRACO ? 512 : 1024, th = tw / 2;
    function pronto() {
      if (--faltam) return;
      if (!p.tx) return;
      montarMapa(p); p.ready = true; if (still) frame(performance.now());
    }
    var lista = [['tx', 'planeta-' + p.tex + '.webp']];
    if (p.earth) lista.push(['nv', 'planeta-terra-nuvens.webp'], ['nt', 'planeta-terra-noite.webp']);
    if (p.ring) lista.push(['an', 'planeta-saturno-aneis.webp']);
    if (p.moon) lista.push(['lu', 'planeta-lua.webp']);
    faltam = lista.length;
    lista.forEach(function (it) {
      carregar(it[1], function (im) {
        if (im) {
          if (it[0] === 'an') p.an = pixels(im, im.naturalWidth, 1), p.anW = im.naturalWidth;
          else if (it[0] === 'lu') p.lu = { d: pixels(im, 256, 128), w: 256, h: 128 };
          else p[it[0]] = { d: pixels(im, tw, th), w: tw, h: th };
          if (p[it[0]] && p[it[0]].d === null) p[it[0]] = null;
        }
        pronto();
      });
    });
  }

  /* Mapa fixo de cada pixel do planeta: latitude, longitude-base, luz, sombra do anel, borda.
     A cada quadro só a longitude gira: barato. */
  function montarMapa(p) {
    var R = p.r, pad = p.ring ? R * 1.35 : R * 0.22, S = Math.ceil((R + pad) * 2 * DPR), c = S / 2, Rp = R * DPR;
    p.pad = pad; p.S = S; p.buf = offscreen(S, S); p.g = p.buf.getContext('2d'); p.img = p.g.createImageData(S, S);
    var ct = Math.cos(p.tilt || 0), st = Math.sin(p.tilt || 0);
    var L = [LUZ[0] * ct + LUZ[1] * st, -LUZ[0] * st + LUZ[1] * ct, LUZ[2]]; /* luz no referencial do planeta inclinado */
    var inc = 0.24, ci = Math.sqrt(1 - inc * inc);           /* anel visto com inclinação: eixo menor = 0,24 do maior */
    var nrm = [0, -ci, inc];                                   /* normal do plano do anel */
    var idx = [], lat = [], lon = [], luz = [], spec = [], borda = [], anel = [], anelLuz = [], sombra = [], cob = [];
    function pus(i, la, lo, lz, sp, bo, an, al, so, cb) { cob.push(cb === undefined ? 1 : cb); idx.push(i); lat.push(la); lon.push(lo); luz.push(lz); spec.push(sp); borda.push(bo); anel.push(an); anelLuz.push(al); sombra.push(so); }
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var dx = (x + 0.5 - c) / Rp, dy = (y + 0.5 - c) / Rp;
      var rx = dx * ct + dy * st, ry = -dx * st + dy * ct;     /* gira pela inclinação do eixo */
      var d2 = dx * dx + dy * dy, i = y * S + x, dentro = d2 <= 1;
      var ring = -1, rl = 1;
      if (p.ring) {
        var b = ry / inc, rr = Math.sqrt(rx * rx + b * b);
        if (rr > 1.24 && rr < 2.27 && (!dentro || b > 0)) {    /* atrás do planeta o anel não aparece */
          ring = (rr - 1.24) / (2.27 - 1.24);
          /* sombra do planeta sobre o anel: ponto do anel dentro do cilindro de sombra */
          var P0 = rx, P1 = b * inc, P2 = b * ci, pl = P0 * L[0] + P1 * L[1] + P2 * L[2];
          if (pl < 0) { var q0 = P0 - pl * L[0], q1 = P1 - pl * L[1], q2 = P2 - pl * L[2]; rl = 0.1 + 0.9 * smooth(0.95, 1.03, Math.sqrt(q0 * q0 + q1 * q1 + q2 * q2)); }
        }
      }
      if (!dentro) {
        if (ring >= 0) { pus(i, -1, 0, 0, 0, 0, ring, rl, 1); continue; }
        if (p.atm) {
          var dd = Math.sqrt(d2), w = (dd - 1) / 0.13;
          if (w < 1) { /* halo de atmosfera fora do disco, mais forte do lado iluminado */
            var lado = smooth(-0.6, 0.6, (dx * LUZ[0] + dy * LUZ[1]) / dd);
            pus(i, -2, 0, Math.pow(1 - w, 2.4) * (0.12 + 0.88 * lado), 0, 0, -1, 1, 1);
          }
        }
        continue;
      }
      var z = Math.sqrt(1 - d2);
      var nl = rx * L[0] + ry * L[1] + z * L[2];
      var li = smooth(-0.12, 0.35, nl) * (0.35 + 0.65 * Math.max(0, nl)) * 1.25;   /* terminador suave */
      var limbo = 0.55 + 0.45 * Math.pow(z, 0.35);                              /* escurecimento do limbo */
      var so = 1;
      if (p.ring) { /* sombra do anel sobre o planeta: raio até a luz cruza o plano do anel dentro da faixa */
        var dn = L[0] * nrm[0] + L[1] * nrm[1] + L[2] * nrm[2], t = -(rx * nrm[0] + ry * nrm[1] + z * nrm[2]) / dn;
        if (t > 0) { var Q0 = rx + t * L[0], Q1 = ry + t * L[1], Q2 = z + t * L[2], bq = Q1 * inc + Q2 * ci, rq = Math.sqrt(Q0 * Q0 + bq * bq); if (rq > 1.24 && rq < 2.27) so = -(rq - 1.24) / (2.27 - 1.24) - 0.0001; }
      }
      var hv = rx * MEIO[0] + ry * MEIO[1] + z * MEIO[2];
      pus(i, Math.acos(Math.max(-1, Math.min(1, ry))) / Math.PI, Math.atan2(rx, z) / TAU, li * limbo, nl > 0 ? Math.pow(Math.max(0, hv), 40) * 0.9 : 0, Math.pow(1 - z, 3), ring, rl, so, Math.min(1, (1 - Math.sqrt(d2)) * Rp + 0.5)); /* borda suavizada */
    }
    p.m = { idx: idx, lat: lat, lon: lon, luz: luz, spec: spec, borda: borda, anel: anel, al: anelLuz, so: sombra, cb: cob };
    p.atmRGB = (p.atm || '255,255,255').split(',').map(Number);
  }

  function amostra(t, u, v, o) { /* u, v em 0..1 → cor da textura */
    var x = ((u * t.w) | 0) % t.w, y = Math.min(t.h - 1, (v * t.h) | 0), k = (y * t.w + x) * 4;
    o[0] = t.d[k]; o[1] = t.d[k + 1]; o[2] = t.d[k + 2];
  }
  var C1 = [0, 0, 0], C2 = [0, 0, 0], C3 = [0, 0, 0];
  function renderPlanet(p, t) {
    var m = p.m, D8 = p.img.data, rot = still ? 0.2 : t * p.spin, rotN = still ? 0.23 : t * p.spin * 1.25, A = p.atmRGB, aA = p.atmA || 0;
    /* os pixels fora do mapa nunca mudam (continuam transparentes): não precisa limpar */
    for (var j = 0, n = m.idx.length; j < n; j++) {
      var k = m.idx[j] * 4, la = m.lat[j], r = 0, g = 0, b = 0, a = 255;
      if (la === -2) { /* halo */
        var h = m.luz[j] * aA; D8[k] = A[0]; D8[k + 1] = A[1]; D8[k + 2] = A[2]; D8[k + 3] = Math.min(255, h * 255); continue;
      }
      if (la >= 0) {
        var u = m.lon[j] + rot; u -= Math.floor(u);
        amostra(p.tx, u, la, C1);
        var li = m.luz[j], sh = m.so[j]; if (sh < 0) li *= 1 - 0.75 * (p.an ? p.an[(((-sh) * (p.anW - 1)) | 0) * 4 + 3] / 255 : 0.6);
        r = C1[0] * li; g = C1[1] * li; b = C1[2] * li;
        if (p.earth) {
          var oceano = C1[2] > C1[0] + 12 && C1[2] > C1[1] - 4 ? 1 : 0;
          if (p.nt) { amostra(p.nt, u, la, C2); var noite = 1 - Math.min(1, m.luz[j] * 2.2); r += C2[0] * noite * 0.9; g += C2[1] * noite * 0.8; b += C2[2] * noite * 0.6; }
          if (oceano) { var s = m.spec[j] * 255; r += s * 0.85; g += s * 0.9; b += s; }
          if (p.nv) { var un = m.lon[j] + rotN; un -= Math.floor(un); amostra(p.nv, un, la, C3); var ca = C3[0] / 255 * 0.95, cl = Math.min(1.15, li * 1.05) * 255; r = r * (1 - ca) + cl * ca; g = g * (1 - ca) + cl * ca; b = b * (1 - ca) + cl * ca; }
        }
        /* borda de atmosfera dentro do disco (lado iluminado) */
        var e = m.borda[j] * aA * Math.min(1, m.luz[j] * 1.6) * 255;
        r += A[0] / 255 * e; g += A[1] / 255 * e; b += A[2] / 255 * e;
      }
      var ri = m.anel[j];
      if (ri >= 0 && p.an) { /* anel: cor e transparência da textura radial */
        var q = ((ri * (p.anW - 1)) | 0) * 4, al = p.an[q + 3] / 255 * 0.92, lz = m.al[j] * 1.05;
        var rr2 = p.an[q] * lz, gg2 = p.an[q + 1] * lz, bb2 = p.an[q + 2] * lz;
        if (la >= 0) { r = r * (1 - al) + rr2 * al; g = g * (1 - al) + gg2 * al; b = b * (1 - al) + bb2 * al; }
        else { r = rr2; g = gg2; b = bb2; a = al * 255; }
      }
      D8[k] = r > 255 ? 255 : r; D8[k + 1] = g > 255 ? 255 : g; D8[k + 2] = b > 255 ? 255 : b; D8[k + 3] = la >= 0 && ri < 0 ? a * m.cb[j] : a;
    }
    p.g.putImageData(p.img, 0, 0);
    return p.buf;
  }

  function drawMoon(px, py, p, t) {
    var a = (still ? 1 : t * 0.35), mx = px + Math.cos(a) * p.r * 2.3, my = py + Math.sin(a) * p.r * 0.75, mr = p.r * 0.2;
    var behind = Math.sin(a) < 0;
    return { behind: behind, draw: function () {
      if (!p.luaBuf && p.lu) { /* Lua com textura e a mesma luz da estrela, pré-desenhada uma vez */
        var S = Math.ceil(mr * 2 * DPR), c = offscreen(S, S), g = c.getContext('2d'), im = g.createImageData(S, S);
        for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
          var dx = (x + 0.5) / S * 2 - 1, dy = (y + 0.5) / S * 2 - 1, d2 = dx * dx + dy * dy; if (d2 > 1) continue;
          var z = Math.sqrt(1 - d2), nl = dx * LUZ[0] + dy * LUZ[1] + z * LUZ[2], li = smooth(-0.1, 0.3, nl) * (0.3 + 0.7 * Math.max(0, nl)) * 1.2;
          amostra(p.lu, Math.atan2(dx, z) / TAU + 0.5, Math.acos(dy) / Math.PI, C1);
          var k = (y * S + x) * 4; im.data[k] = Math.min(255, C1[0] * li); im.data[k + 1] = Math.min(255, C1[1] * li); im.data[k + 2] = Math.min(255, C1[2] * li); im.data[k + 3] = 255 * smooth(1, 0.96, Math.sqrt(d2));
        }
        g.putImageData(im, 0, 0); p.luaBuf = c;
      }
      if (p.luaBuf) ctx.drawImage(p.luaBuf, mx - mr, my - mr, mr * 2, mr * 2);
    } };
  }

  /* ---------- Faixa da Via Láctea (pré-desenhada) ---------- */
  var via = null;
  function buildVia() {
    via = offscreen(W, H); var g = via.getContext('2d'), r = rnd(313);
    g.translate(W / 2, H / 2); g.rotate(-0.42);
    var L2 = Math.hypot(W, H);
    var faixa = g.createLinearGradient(0, -H * 0.32, 0, H * 0.32);
    faixa.addColorStop(0, 'rgba(150,170,230,0)'); faixa.addColorStop(0.35, 'rgba(170,180,230,.035)'); faixa.addColorStop(0.5, 'rgba(235,225,215,.075)'); faixa.addColorStop(0.65, 'rgba(170,180,230,.035)'); faixa.addColorStop(1, 'rgba(150,170,230,0)');
    g.fillStyle = faixa; g.fillRect(-L2 / 2, -H * 0.32, L2, H * 0.64);
    g.globalCompositeOperation = 'lighter';
    var n = FRACO ? 900 : 2200;
    for (var i = 0; i < n; i++) { /* poeira de estrelas concentrada no meio da faixa */
      var gx = (r() - 0.5) * L2, gy = (r() + r() + r() - 1.5) * H * 0.13, al = 0.08 + r() * 0.3;
      g.fillStyle = 'rgba(' + (r() < 0.7 ? '235,235,255' : '255,220,190') + ',' + al.toFixed(2) + ')'; g.fillRect(gx, gy, r() < 0.1 ? 1.4 : 0.8, r() < 0.1 ? 1.4 : 0.8);
    }
    g.globalCompositeOperation = 'source-over';
    for (var j = 0; j < 14; j++) { /* faixas escuras de poeira */
      var cx = (r() - 0.5) * L2, cy = (r() - 0.5) * H * 0.08, rx = 60 + r() * 160;
      var dg = g.createRadialGradient(cx, cy, 0, cx, cy, rx); dg.addColorStop(0, 'rgba(0,0,0,.35)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = dg; g.save(); g.translate(cx, cy); g.scale(1, 0.25); g.translate(-cx, -cy); g.fillRect(cx - rx, cy - rx, rx * 2, rx * 2); g.restore();
    }
  }

  /* ---------- Estrelas cadentes ---------- */
  var shots = [], nextShot = 900, bgC = null;

  /* ---------- Quadro ---------- */
  function resize() {
    W = innerWidth; H = innerHeight; D = Math.max(document.documentElement.scrollHeight, H);
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildVia(); buildStars(); buildNebula(); if (still) frame(performance.now());
  }

  var laco = 0; /* id do quadro agendado: evita dois laços de animação ao mesmo tempo */
  function frame(now) {
    laco = 0;
    var t = (now - t0) / 1000; SY += (scrollY - SY) * (still ? 1 : 0.22); if (Math.abs(scrollY - SY) < 0.3) SY = scrollY; var sy = SY;
    mix += (mixTarget - mix) * (still ? 1 : 0.06); if (Math.abs(mixTarget - mix) < 0.002) mix = mixTarget;
    var A = SKY.galaxia, B = SKY.nebulosa;

    ctx.globalCompositeOperation = 'source-over';
    if (!bgC || bgC.m !== mix || bgC.h !== H) { var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, lerpRGB(A.top, B.top, mix)); bg.addColorStop(1, lerpRGB(A.bot, B.bot, mix)); bgC = { g: bg, m: mix, h: H }; }
    ctx.fillStyle = bgC.g; ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    if (mix > 0.01 && nebula) { /* nebulosa com paralaxe lenta */
      ctx.globalAlpha = mix; var ny = -((sy * 0.05) % H); ctx.drawImage(nebula, 0, ny, W, H * 2); ctx.globalAlpha = 1;
    }

    GAL.forEach(function (gx, i) {
      var gy = parallaxY(gx.f, 0.3), cx = gx.x * W, R = gx.r; if (gy < -R * 2 || gy > H + R * 2) return;
      var rot = (still ? 0 : t * 0.02 * (i % 2 ? -1 : 1)) + gx.a;
      [['galaxia', 1 - mix], ['nebulosa', mix]].forEach(function (s) {
        if (s[1] < 0.01) return; var sp = galSprites[s[0]][i];
        ctx.save(); ctx.globalAlpha = s[1]; ctx.translate(cx, gy); ctx.scale(1, 0.42); ctx.rotate(rot);
        ctx.drawImage(sp, -sp.width / 2, -sp.height / 2); ctx.restore();
      });
    });

    var H3 = H;
    layers.forEach(function (l) {
      var off = ((sy * l.sp) % H + H) % H, first = H - off;
      if (first > 0.5) ctx.drawImage(l.c, 0, off, W, first, 0, 0, W, first);
      if (off > 0.5) ctx.drawImage(l.c, 0, 0, W, off, 0, first, W, off);
    });
    twinklers.forEach(function (s) {
      var yy = ((s.y - sy * s.sp) % H3 + H3) % H3; if (yy > H) return;
      var tw = still ? 0.8 : 0.3 + 0.7 * Math.pow((Math.sin(s.p + t * (1.2 + s.k * 0.5)) + 1) / 2, 3);
      ctx.fillStyle = 'rgba(' + (mix < 0.5 ? A.star[s.c] : B.star[s.c]) + ',' + tw.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(s.x, yy, s.r, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; var hg = ctx.createRadialGradient(s.x, yy, 0, s.x, yy, s.r * 6); hg.addColorStop(0, 'rgba(' + (mix < 0.5 ? A.star[s.c] : B.star[s.c]) + ',' + (tw * 0.5).toFixed(2) + ')'); hg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = hg; ctx.fillRect(s.x - s.r * 6, yy - s.r * 6, s.r * 12, s.r * 12); ctx.globalCompositeOperation = 'source-over';
      if (s.r > 1.4 && tw > 0.85) { ctx.fillRect(s.x - s.r * 3, yy - 0.3, s.r * 6, 0.6); ctx.fillRect(s.x - 0.3, yy - s.r * 3, 0.6, s.r * 6); }
    });

    ctx.globalCompositeOperation = 'source-over';
    PLANETS.forEach(function (p) {
      var py = parallaxY(p.f, p.sp), px = p.x * W;
      if (!p.pedido && py > -H * 1.5 && py < H * 2.5) prepararPlaneta(p); /* carrega só quando se aproxima */
      if (!p.ready) return;
      var ext = p.r + p.pad; if (py < -ext * 2 || py > H + ext * 2) return;
      var moon = p.moon ? drawMoon(px, py, p, t) : null;
      if (moon && moon.behind) moon.draw();
      if (p.lt === undefined || t - p.lt > (FRACO ? 0.2 : 0.1)) { renderPlanet(p, t); p.lt = t; }
      ctx.drawImage(p.buf, px - ext, py - ext, ext * 2, ext * 2);
      if (moon && !moon.behind) moon.draw();
    });

    if (!still) {
      ctx.globalCompositeOperation = 'lighter';
      if (now - t0 > nextShot) { nextShot = now - t0 + (FRACO ? 1000 : 600) + Math.random() * 1200; shots.push({ x: Math.random() * W * 0.8 + W * 0.2, y: Math.random() * H * 0.5, vx: -(7 + Math.random() * 6), vy: 4 + Math.random() * 3, l: 1 }); }
      shots = shots.filter(function (s) {
        s.x += s.vx; s.y += s.vy; s.l -= 0.011; if (s.l <= 0) return false;
        var gr = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 16, s.y - s.vy * 16);
        gr.addColorStop(0, 'rgba(255,255,255,' + s.l + ')'); gr.addColorStop(0.3, 'rgba(200,215,255,' + s.l * 0.5 + ')'); gr.addColorStop(1, 'rgba(150,170,255,0)');
        ctx.strokeStyle = gr; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 16, s.y - s.vy * 16); ctx.stroke();
        return true;
      });
      ctx.globalCompositeOperation = 'source-over';
      laco = requestAnimationFrame(frame);
    }
  }

  var rzT; addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(resize, 150); });
  addEventListener('scroll', function () { if (still) frame(performance.now()); }, { passive: true });
  resize(); setTimeout(resize, 1500);
  if (!still) laco = requestAnimationFrame(frame);
})();
