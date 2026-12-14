/* Elétrons e Estrelas — motor de indução trifásico em 3D (three.js)
   © 2026 Nicoly Canteiro Araújo */
(function () {
  "use strict";
  function ok3d() {
    if (!window.THREE) return false;
    try { var c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
  }
  function init() {
    var box = document.getElementById("mf-3d"), svg = document.getElementById("mf-svg");
    if (!box) return;
    if (!ok3d()) { box.hidden = true; if (svg) svg.hidden = false; var lg = document.getElementById("mf-leg"); if (lg) lg.hidden = true; return; }
    if (svg) svg.hidden = true;
    var T = window.THREE;
    var cv = document.createElement("canvas");
    cv.setAttribute("role", "img");
    box.insertBefore(cv, box.firstChild);
    var renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    var scene = new T.Scene();
    var cam = new T.PerspectiveCamera(36, 1, 0.1, 100);

    scene.add(new T.HemisphereLight(0xc8d4ff, 0x1a1208, 0.75));
    var key = new T.DirectionalLight(0xfff1d6, 1.1); key.position.set(6, 8, 9); scene.add(key);
    var rim = new T.DirectionalLight(0x8fb4ff, 0.6); rim.position.set(-7, -2, -6); scene.add(rim);

    /* estrelas ao fundo, no mesmo clima do céu do site */
    (function () {
      var n = 500, pos = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) { var r = 18 + Math.random() * 14, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1); pos[i * 3] = r * Math.sin(b) * Math.cos(a); pos[i * 3 + 1] = r * Math.sin(b) * Math.sin(a); pos[i * 3 + 2] = r * Math.cos(b); }
      var g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3));
      scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xfff1c9, size: 0.06, transparent: true, opacity: 0.75 })));
    })();

    var motor = new T.Group(); scene.add(motor);
    motor.rotation.y = -0.62; motor.rotation.x = 0.32;

    var L = 2.6, RO = 3.0, RI = 2.05, SLOTS = 24, SD = 0.42;
    /* ---------- estator: pacote de chapas com ranhuras (corte de 90° para ver dentro) ---------- */
    var A0 = 0.35 * Math.PI, A1 = 2 * Math.PI - 0.15 * Math.PI; // abertura do corte
    function statorShape() {
      var s = new T.Shape(), N = 240, i, a;
      for (i = 0; i <= N; i++) { a = A0 + (A1 - A0) * i / N; var x = RO * Math.cos(a), y = RO * Math.sin(a); if (i) s.lineTo(x, y); else s.moveTo(x, y); }
      for (i = N; i >= 0; i--) {
        a = A0 + (A1 - A0) * i / N;
        var k = a / (2 * Math.PI / SLOTS), frac = k - Math.floor(k), r = (frac > 0.3 && frac < 0.7) ? RI + SD : RI;
        s.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      return s;
    }
    var steel = new T.MeshStandardMaterial({ color: 0x8792a6, metalness: 0.75, roughness: 0.38 });
    var steelDark = new T.MeshStandardMaterial({ color: 0x4a5264, metalness: 0.7, roughness: 0.5 });
    var sh = statorShape(), LAM = 14, gap = 0.025, dz = (L - gap * (LAM - 1)) / LAM;
    var lamGeo = new T.ExtrudeGeometry(sh, { depth: dz, bevelEnabled: false, curveSegments: 1 });
    for (var li = 0; li < LAM; li++) { var m = new T.Mesh(lamGeo, li % 2 ? steel : steelDark); m.position.z = -L / 2 + li * (dz + gap); motor.add(m); }
    /* carcaça com aletas (só a metade de trás, para não esconder nada) */
    var finMat = new T.MeshStandardMaterial({ color: 0x2c3446, metalness: 0.5, roughness: 0.55 });
    for (var fi = 0; fi < 28; fi++) {
      var fa = A0 + 0.1 + (A1 - A0 - 0.2) * fi / 27;
      var fin = new T.Mesh(new T.BoxGeometry(0.34, 0.06, L + 0.2), finMat);
      fin.position.set((RO + 0.15) * Math.cos(fa), (RO + 0.15) * Math.sin(fa), 0); fin.rotation.z = fa; motor.add(fin);
    }

    /* ---------- bobinas: lados nas ranhuras + cabeças de bobina ---------- */
    var PH = [{ n: "A", c: 0xff6b5e }, { n: "B", c: 0x5bd17d }, { n: "C", c: 0x5aa8ff }];
    var coilG = new T.Group(); motor.add(coilG);
    var poleG = new T.Group(); motor.add(poleG);
    var copper = {};
    PH.forEach(function (p) { copper[p.n] = new T.MeshStandardMaterial({ color: p.c, emissive: p.c, emissiveIntensity: 0.18, metalness: 0.55, roughness: 0.35 }); });
    function inCut(a) { a = (a % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return a >= A0 - 0.01 && a <= A1 + 0.01; }
    function clear(g) { while (g.children.length) { var o = g.children.pop(); if (o.geometry) o.geometry.dispose(); } }
    var P = 4;
    function buildWinding() {
      clear(coilG);
      var pairs = P / 2, slotA = 2 * Math.PI / SLOTS;
      // faixa de fase de 60° elétricos: A, −C, B, −A, C, −B
      var seq = ["A", "C", "B", "A", "C", "B"];
      for (var k = 0; k < SLOTS; k++) {
        var a = (k + 0.5) * slotA; if (!inCut(a)) continue;
        var el = ((k + 0.5) * (360 / SLOTS) * pairs) % 360, band = Math.floor(el / 60), ph = seq[band];
        var side = new T.Mesh(new T.BoxGeometry(0.24, 0.26, L + 0.16), copper[ph]);
        side.position.set((RI + SD * 0.55) * Math.cos(a), (RI + SD * 0.55) * Math.sin(a), 0); side.rotation.z = a; coilG.add(side);
      }
      // cabeças de bobina: um arco por grupo de fase em cada ponta, abrangendo um passo polar
      var pitch = 2 * Math.PI / P;
      for (var g = 0; g < 3 * P; g++) {
        var ph2 = PH[g % 3].n, a0 = g * pitch / 3, a1 = a0 + pitch * 0.92;
        [-1, 1].forEach(function (sz) {
          var pts = [], N = 18;
          for (var i = 0; i <= N; i++) {
            var t = i / N, a = a0 + (a1 - a0) * t, bulge = Math.sin(Math.PI * t), r = RI + SD * 0.55 + 0.12 * bulge + (g % 3) * 0.06;
            if (!inCut(a)) { if (pts.length > 1) addTube(pts, ph2); pts = []; continue; }
            pts.push(new T.Vector3(r * Math.cos(a), r * Math.sin(a), sz * (L / 2 + 0.08 + 0.42 * bulge + (g % 3) * 0.05)));
          }
          if (pts.length > 1) addTube(pts, ph2);
        });
      }
      function addTube(pts, ph) { coilG.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.075, 8, false), copper[ph])); }
    }

    /* ---------- polos do campo girante: um ponto para cada polo ---------- */
    function glowTex(rgb) {
      var c = document.createElement("canvas"); c.width = c.height = 128; var g = c.getContext("2d");
      var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, "rgba(" + rgb + ",.95)"); gr.addColorStop(0.5, "rgba(" + rgb + ",.25)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      // pequenos braços espirais, como as galáxias dos gráficos
      g.globalCompositeOperation = "lighter";
      for (var arm = 0; arm < 2; arm++) for (var i = 0; i < 160; i++) { var u = Math.random(), r = 6 + u * 50, a = arm * Math.PI + u * 4 + (Math.random() - .5) * .5; g.fillStyle = "rgba(" + rgb + "," + ((1 - u) * .6 + .1).toFixed(2) + ")"; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * .62, .9, 0, 6.3); g.fill(); }
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
    }
    function letterTex(ch) {
      var c = document.createElement("canvas"); c.width = c.height = 64; var g = c.getContext("2d");
      g.font = "600 40px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = 6; g.fillText(ch, 32, 34);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
    }
    var texN = glowTex("255,120,100"), texS = glowTex("110,170,255"), lN = letterTex("N"), lS = letterTex("S");
    function buildPoles() {
      clear(poleG);
      for (var i = 0; i < P; i++) {
        var a = i * 2 * Math.PI / P, north = i % 2 === 0, r = RI - 0.32;
        var sp = new T.Sprite(new T.SpriteMaterial({ map: north ? texN : texS, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
        sp.scale.set(0.95, 0.95, 1); sp.position.set(r * Math.cos(a), r * Math.sin(a), L / 2 + 0.25); poleG.add(sp);
        var tx = new T.Sprite(new T.SpriteMaterial({ map: north ? lN : lS, transparent: true, depthWrite: false, depthTest: false }));
        tx.scale.set(0.42, 0.42, 1); tx.position.set((r - 0.02) * Math.cos(a), (r - 0.02) * Math.sin(a), L / 2 + 0.3); poleG.add(tx);
      }
    }

    /* ---------- rotor gaiola de esquilo ---------- */
    var rotor = new T.Group(); motor.add(rotor);
    var RR = 1.9;
    var core = new T.Mesh(new T.CylinderGeometry(RR, RR, L, 64, 1, false), new T.MeshStandardMaterial({ color: 0x5d6677, metalness: 0.7, roughness: 0.42 }));
    core.rotation.x = Math.PI / 2; rotor.add(core);
    var alu = new T.MeshStandardMaterial({ color: 0xd9dee8, metalness: 0.9, roughness: 0.22 });
    var BARS = 28, skew = 0.22;
    for (var b = 0; b < BARS; b++) {
      var ba = b * 2 * Math.PI / BARS;
      var p0 = new T.Vector3(RR * Math.cos(ba - skew / 2), RR * Math.sin(ba - skew / 2), -L / 2 - 0.05);
      var p1 = new T.Vector3(RR * Math.cos(ba + skew / 2), RR * Math.sin(ba + skew / 2), L / 2 + 0.05);
      var len = p0.distanceTo(p1), bar = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, len, 8), alu);
      bar.position.copy(p0.clone().add(p1).multiplyScalar(0.5));
      bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
      rotor.add(bar);
    }
    [-1, 1].forEach(function (sz) { var ring = new T.Mesh(new T.TorusGeometry(RR - 0.12, 0.16, 12, 64), alu); ring.position.z = sz * (L / 2 + 0.08); rotor.add(ring); });
    var shaft = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 6.4, 32), new T.MeshStandardMaterial({ color: 0xe6e9ef, metalness: 0.95, roughness: 0.15 }));
    shaft.rotation.x = Math.PI / 2; rotor.add(shaft);
    var keyw = new T.Mesh(new T.BoxGeometry(0.12, 0.1, 1.2), new T.MeshStandardMaterial({ color: 0xc9a96e, metalness: 0.8, roughness: 0.3 }));
    keyw.position.set(0, 0.3, 2.6); rotor.add(keyw);

    /* ---------- controles ---------- */
    var sl = document.getElementById("mf-s"), btn = document.getElementById("mf-play"), selP = document.getElementById("mf-p"), mtP = document.getElementById("mt-p"), st = document.getElementById("mf-polos");
    function setP(v) {
      P = +v || 4; buildWinding(); buildPoles();
      if (selP && selP.value !== String(P)) selP.value = String(P);
      if (mtP && mtP.value !== String(P)) { mtP.value = String(P); mtP.dispatchEvent(new Event("change")); }
      if (st) st.textContent = P + " polos (" + (P / 2) + (P === 2 ? " par" : " pares") + "): " + P + " pontos no campo, alternando norte (N) e sul (S). Em 60 Hz o campo gira a " + (7200 / P) + " rpm.";
      cv.setAttribute("aria-label", "Motor de indução trifásico em 3D, com corte no estator: pacote de chapas cinza, bobinas das fases A (vermelha), B (verde) e C (azul), rotor gaiola de esquilo com barras inclinadas e anéis de curto, e " + P + " pontos luminosos marcando os polos do campo girante.");
    }
    if (selP) selP.addEventListener("change", function () { setP(selP.value); });
    if (mtP) mtP.addEventListener("change", function () { if (+mtP.value !== P) setP(mtP.value); });
    setP(mtP ? mtP.value : 4);

    /* arrastar para girar a vista */
    var drag = null, yaw = motor.rotation.y, pitchV = motor.rotation.x;
    cv.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, yaw: yaw, pitch: pitchV }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) { if (!drag) return; yaw = drag.yaw + (e.clientX - drag.x) * 0.008; pitchV = Math.max(-1, Math.min(1.1, drag.pitch + (e.clientY - drag.y) * 0.006)); });
    cv.addEventListener("pointerup", function () { drag = null; });
    cv.addEventListener("pointercancel", function () { drag = null; });
    cv.style.touchAction = "pan-y";

    function resize() {
      var w = box.clientWidth || 320, h = Math.round(Math.min(w * 0.82, 460));
      renderer.setSize(w, h, false); cv.style.width = w + "px"; cv.style.height = h + "px";
      cam.aspect = w / h; cam.position.set(0, 0, w < 480 ? 10.4 : 11); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    }
    resize(); window.addEventListener("resize", resize);

    var reduz = matchMedia("(prefers-reduced-motion: reduce)").matches, th = 0, ang = 0, last = 0, visivel = true;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visivel = es[0].isIntersecting; }).observe(box);
    function rodando() { return btn ? btn.getAttribute("aria-pressed") !== "true" : true; }
    function pausado() { return document.documentElement.classList.contains("a11y-pausar"); }
    function frame(t) {
      requestAnimationFrame(frame);
      if (!visivel) { last = t; return; }
      var dt = last ? Math.min((t - last) / 1000, 0.05) : 0; last = t;
      if (rodando() && !pausado() && !reduz) {
        var w = 2.4 / P * 2 * 0.7, s = sl ? +sl.value / 100 : 0.05; // velocidade mecânica do campo = ω_e / pares de polos (câmera lenta)
        th += w * dt; ang += w * (1 - s) * dt;
      }
      poleG.rotation.z = th; rotor.rotation.z = ang;
      motor.rotation.y += (yaw - motor.rotation.y) * 0.15; motor.rotation.x += (pitchV - motor.rotation.x) * 0.15;
      renderer.render(scene, cam);
    }
    requestAnimationFrame(frame);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
