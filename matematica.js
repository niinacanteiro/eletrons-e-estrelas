/* Elétrons e Estrelas — fórmulas tipografadas com KaTeX
   © 2026 Nicoly Canteiro Araújo
   Desenha as fórmulas escritas em TeX entre \( \) (no texto) e \[ \] (em destaque),
   inclusive as que aparecem depois (flash cards, quizzes, laboratórios),
   e oferece versões em texto simples e faladas para leitores de tela e leitura em voz alta. */
(function () {
  "use strict";

  /* ---------- leitor de TeX bem simples: só o que o site usa ---------- */
  function tokens(s) {
    var out = [], i = 0, m;
    while (i < s.length) {
      var ch = s[i];
      if (ch === "\\") {
        m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i));
        out.push({ t: "cmd", v: m[1] }); i += m[0].length;
      } else if (/\s/.test(ch)) { if (!out.length || out[out.length - 1].t !== "sp") out.push({ t: "sp" }); i++; }
      else if (/[0-9]/.test(ch)) {
        m = /^[0-9]+/.exec(s.slice(i)); out.push({ t: "num", v: m[0] }); i += m[0].length;
      } else { out.push({ t: "ch", v: ch }); i++; }
    }
    return out;
  }
  function parse(s) {
    var tk0 = tokens(s), p = 0;
    // espaços só importam dentro de \text{...}
    var tk = tk0.filter(function (x, i) {
      if (x.t !== "sp") return true;
      var nivel = 0;
      for (var j = i - 1; j >= 0; j--) {
        var y = tk0[j];
        if (y.t === "ch" && y.v === "}") nivel++;
        if (y.t === "ch" && y.v === "{") { if (nivel) nivel--; else { var c = tk0[j - 1]; return !!(c && c.t === "cmd" && /^(text|mathrm|operatorname)$/.test(c.v)); } }
      }
      return false;
    });
    function grupo(fim) {
      var lista = [];
      while (p < tk.length) {
        var t = tk[p];
        if (fim && t.t === "ch" && t.v === "}") { p++; break; }
        var no = item();
        if (!no) continue;
        // expoentes e índices
        while (p < tk.length && tk[p].t === "ch" && (tk[p].v === "^" || tk[p].v === "_")) {
          var k = tk[p].v; p++;
          var a = arg();
          if (k === "^") no = { k: "sup", base: no, e: a }; else no = { k: "sub", base: no, e: a };
        }
        lista.push(no);
      }
      return lista;
    }
    function arg() {
      var t = tk[p];
      if (!t) return [];
      if (t.t === "ch" && t.v === "{") { p++; return grupo(true); }
      if (t.t === "num") { p++; if (t.v.length > 1) tk.splice(p, 0, { t: "num", v: t.v.slice(1) }); return [{ k: "num", v: t.v[0] }]; }
      return [item()];
    }
    function cru() { // conteúdo literal de {...}
      var t = tk[p];
      if (!t || !(t.t === "ch" && t.v === "{")) return "";
      p++; var nivel = 1, txt = "";
      while (p < tk.length) {
        var x = tk[p++];
        if (x.t === "ch" && x.v === "{") nivel++;
        if (x.t === "ch" && x.v === "}") { nivel--; if (!nivel) break; }
        txt += x.t === "sp" ? " " : x.t === "cmd" ? (x.v === "," || x.v === " " ? " " : "") : x.v;
      }
      return txt;
    }
    function item() {
      var t = tk[p++];
      if (t.t === "num") return { k: "num", v: t.v };
      if (t.t === "ch") {
        if (t.v === "{") {
          var g = grupo(true);
          if (g.length === 1 && g[0].k === "op" && g[0].v === ",") return { k: "dec" };
          return { k: "g", c: g };
        }
        if (/[a-zA-Z]/.test(t.v)) return { k: "var", v: t.v };
        return { k: "op", v: t.v };
      }
      var c = t.v;
      if (c === "frac" || c === "dfrac" || c === "tfrac") { var n = arg(), d = arg(); return { k: "frac", n: n, d: d }; }
      if (c === "sqrt") return { k: "sqrt", c: arg() };
      if (c === "text" || c === "mathrm" || c === "operatorname") return { k: "text", v: cru(), op: c === "operatorname" };
      if (c === "hat" || c === "vec" || c === "bar") return { k: "hat", c: arg() };
      if (c === "left" || c === "right") { var dl = tk[p++]; return dl && dl.t === "ch" ? { k: "op", v: dl.v } : null; }
      return { k: "cmd", v: c };
    }
    return grupo(false);
  }

  var GREGO = { alpha: ["α", "alfa"], beta: ["β", "beta"], gamma: ["γ", "gama"], delta: ["δ", "delta"], Delta: ["Δ", "delta"],
    varepsilon: ["ε", "épsilon"], epsilon: ["ε", "épsilon"], eta: ["η", "eta"], theta: ["θ", "teta"], lambda: ["λ", "lambda"],
    mu: ["µ", "micro"], xi: ["ξ", "csi"], pi: ["π", "pi"], rho: ["ρ", "rô"], sigma: ["σ", "sigma"], tau: ["τ", "tau"],
    varphi: ["φ", "fi"], phi: ["φ", "fi"], Phi: ["Φ", "fi"], omega: ["ω", "ômega"], Omega: ["Ω", "ohms"] };
  var SIMB = { cdot: ["·", "vezes"], times: ["×", "vezes"], approx: ["≈", "aproximadamente igual a"], propto: ["∝", "proporcional a"],
    neq: ["≠", "diferente de"], leq: ["≤", "menor ou igual a"], geq: ["≥", "maior ou igual a"], sum: ["Σ", "soma de"], prod: ["Π", "produto de"],
    int: ["∫", "integral de"], dots: ["…", "e assim por diante"], ldots: ["…", "e assim por diante"], infty: ["∞", "infinito"],
    to: ["→", "tende a"], rightarrow: ["→", "resulta em"], Rightarrow: ["⇒", "implica"], cos: ["cos", "cosseno de"], sin: ["sen", "seno de"],
    circ: ["°", "graus"], "%": ["%", "por cento"], ",": [" ", " "], ";": [" ", " "], "!": ["", ""], " ": [" ", " "], quad: [" ", " "], qquad: [" ", " "], "{": ["{", ""], "}": ["}", ""] };
  var OPF = { "=": "igual a", "+": "mais", "-": "menos", "<": "menor que", ">": "maior que", "/": "sobre", "!": "fatorial", "'": "linha",
    "(": "", ")": "", "[": "", "]": "", ",": ",", ":": ":", "|": "" };
  var SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };

  function simples(lista) { return lista.length === 1 && /^(num|var|cmd|text|g)$/.test(lista[0].k) && (lista[0].k !== "g" || simples(lista[0].c)); }
  /* curto: só letras, números, índices e expoentes, sem operações (dq, R_2, 2\pi, 120 f) */
  function curto(lista) {
    return lista.length > 0 && lista.length <= 4 && lista.every(function (n) {
      if (n.k === "num" || n.k === "var" || n.k === "dec" || n.k === "text") return true;
      if (n.k === "cmd") return !!GREGO[n.v];
      if (n.k === "sub" || n.k === "sup") return curto([n.base]) && curto(n.e);
      if (n.k === "g" || n.k === "sqrt") return curto(n.c);
      return false;
    });
  }

  /* texto simples (para aria-label e mensagens) */
  function txt(lista) { return lista.map(function (n, i) { return i === 0 && n.k === "op" && n.v === "-" ? "−" : txtNo(n); }).join(""); }
  function emPar(lista) { var s = txt(lista); return curto(lista) ? s : "(" + s + ")"; }
  function txtNo(n) {
    switch (n.k) {
      case "num": return n.v;
      case "dec": return ",";
      case "var": return n.v;
      case "g": return txt(n.c);
      case "text": return n.v;
      case "hat": return txt(n.c) + "\u0302";
      case "sqrt": return "√" + emPar(n.c);
      case "frac": return emPar(n.n) + "/" + emPar(n.d);
      case "sub": return txtNo(n.base) + txt(n.e);
      case "sup":
        var e = txt(n.e), cru = n.e.map(function (x) { return x.k === "num" ? x.v : x.k === "op" && x.v === "-" ? "-" : "?"; }).join("");
        if (/^-?[0-9]+$/.test(cru)) return txtNo(n.base) + cru.split("").map(function (c) { return SUP[c]; }).join("");
        if (e === "°" || (n.e.length === 1 && n.e[0].k === "cmd" && n.e[0].v === "circ")) return txtNo(n.base) + "°";
        if (/^-?[0-9]+$/.test(e)) return txtNo(n.base) + e.split("").map(function (c) { return SUP[c]; }).join("");
        return txtNo(n.base) + "^(" + e + ")";
      case "op":
        if (n.v === "-") return " − ";
        if (n.v === "=" || n.v === "+" || n.v === "<" || n.v === ">") return " " + n.v + " ";
        return n.v;
      case "cmd":
        if (GREGO[n.v]) return GREGO[n.v][0];
        if (SIMB[n.v]) { var s = SIMB[n.v][0]; return /^(cdot|times|approx|propto|neq|leq|geq|to|rightarrow|Rightarrow)$/.test(n.v) ? " " + s + " " : (n.v === "cos" || n.v === "sin" ? s + " " : s); }
        return "";
    }
    return "";
  }

  /* versão falada (leitura em voz alta) */
  function fala(lista) {
    var partes = [];
    lista.forEach(function (n, i) {
      var f = falaNo(n);
      // v_C(t) → "v C de t"
      if (n.k === "op" && n.v === "(" && i > 0 && /^(var|sub)$/.test(lista[i - 1].k) && lista[i + 2] && lista[i + 2].k === "op" && lista[i + 2].v === ")" && curto([lista[i + 1]])) f = "de";
      else if (n.k === "op" && n.v === "(" && i > 0 && /^(var|sub|num)$/.test(lista[i - 1].k)) f = "vezes";
      // números colados: 1{,}5 → "1,5"; 12\,000 → "12000"
      if (n.k === "dec") { partes.push(","); return; }
      partes.push(f);
    });
    return partes.join(" ").replace(/\s*,\s*(?=\d)/g, ",").replace(/(\d) ,(\d)/g, "$1,$2");
  }
  function falaNo(n) {
    switch (n.k) {
      case "num": return n.v;
      case "dec": return ",";
      case "var": return n.v;
      case "g": return fala(n.c);
      case "text": return n.op && n.v === "sen" ? "seno de" : n.v;
      case "hat": return fala(n.c) + " chapéu";
      case "sqrt": return "raiz de " + fala(n.c) + (simples(n.c) ? "" : ",");
      case "frac":
        if (curto(n.n) && curto(n.d)) return fala(n.n) + " sobre " + fala(n.d);
        return "fração com numerador " + fala(n.n) + ", e denominador " + fala(n.d) + ",";
      case "sub": return falaNo(n.base) + " " + fala(n.e);
      case "sup":
        var e = txt(n.e);
        if (n.e.length === 1 && n.e[0].k === "cmd" && n.e[0].v === "circ") return falaNo(n.base) + " graus";
        if (e === "2") return falaNo(n.base) + " ao quadrado";
        if (e === "3") return falaNo(n.base) + " ao cubo";
        return falaNo(n.base) + " elevado a " + fala(n.e) + (simples(n.e) ? "" : ",");
      case "op": return OPF.hasOwnProperty(n.v) ? OPF[n.v] : n.v;
      case "cmd":
        if (GREGO[n.v]) return GREGO[n.v][1];
        if (SIMB[n.v]) return SIMB[n.v][1];
        return "";
    }
    return "";
  }

  function limpa(s) { return s.replace(/\s+/g, " ").replace(/\s+([,.;:)])/g, "$1").replace(/\(\s+/g, "(").trim(); }
  function semDelim(t) { return String(t).replace(/\\\(|\\\)|\\\[|\\\]/g, ""); }
  /* troca cada \( ... \) / \[ ... \] de um texto pela versão pedida */
  function porTrecho(t, fn) {
    return String(t).replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g, function (_, a, b) {
      try { return fn(parse(a != null ? a : b)); } catch (e) { return semDelim(a != null ? a : b); }
    });
  }
  window.EEMat = {
    texto: function (t) { return limpa(porTrecho(t, function (l) { return txt(l); })); },
    fala: function (t) { return limpa(porTrecho(t, function (l) { return fala(l); })); },
    falaTeX: function (tex) { try { return limpa(fala(parse(tex))); } catch (e) { return tex; } },
    textoTeX: function (tex) { try { return limpa(txt(parse(tex))); } catch (e) { return tex; } }
  };

  /* ---------- desenho com KaTeX ---------- */
  var OPC = {
    delimiters: [{ left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }],
    throwOnError: false,
    strict: "ignore",
    ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option", "svg"]
  };
  /* Nos flash cards e quizzes as frações no meio do texto ficam em tamanho cheio, para ler sem esforço */
  var OPC_ESTUDO = {};
  for (var k in OPC) OPC_ESTUDO[k] = OPC[k];
  OPC_ESTUDO.macros = { "\\frac": "\\dfrac" };
  var ESTUDO = ".ee-deck, .ee-quiz, .steps";
  var TEM_TEX = /\\\(|\\\[/;
  /* Mantém a pontuação colada à fórmula: sem isso, ". A solução" podia começar a linha seguinte.
     Uma cópia visual da pontuação entra no fim da fórmula (parte decorativa, oculta para leitores de tela)
     e a pontuação original continua no texto, só para leitores de tela. */
  function colaPontuacao(raiz) {
    [].forEach.call(raiz.querySelectorAll(".katex"), function (k) {
      if (k.closest(".katex-display") || k.getAttribute("data-pont")) return;
      var u = k.parentNode && k.parentNode.nodeName === "SPAN" && !k.parentNode.className && k.parentNode.childNodes.length === 1 ? k.parentNode : k;
      var dep = u.nextSibling;
      if (!dep || dep.nodeType !== 3) return;
      var m = /^[.,;:!?)\]\u201d]+/.exec(dep.nodeValue);
      var bases = k.querySelectorAll(".katex-html > .base");
      if (!m || !bases.length) return;
      var vis = document.createElement("span"); vis.className = "ee-pont"; vis.textContent = m[0];
      bases[bases.length - 1].appendChild(vis);
      var sr = document.createElement("span"); sr.className = "a11y-sr"; sr.textContent = m[0];
      dep.nodeValue = dep.nodeValue.slice(m[0].length);
      u.parentNode.insertBefore(sr, dep);
      k.setAttribute("data-pont", "1");
    });
  }
  function desenha(el) {
    if (!window.renderMathInElement || !el || !el.isConnected) return;
    if (!TEM_TEX.test(el.textContent)) return;
    try {
      if (el.closest && el.closest(ESTUDO)) window.renderMathInElement(el, OPC_ESTUDO);
      else {
        if (el.querySelectorAll) [].forEach.call(el.querySelectorAll(ESTUDO), function (e) { window.renderMathInElement(e, OPC_ESTUDO); });
        window.renderMathInElement(el, OPC);
      }
      colaPontuacao(el);
    } catch (e) { if (window.console) console.warn("KaTeX:", e); }
  }

  var pendentes = [], agendado = false, obs = null;
  function processa() {
    agendado = false;
    var lista = pendentes; pendentes = [];
    if (obs) obs.disconnect();
    lista.forEach(function (el) {
      // só desenha o mais externo; os de dentro já entram junto
      for (var p = el.parentElement; p; p = p.parentElement) if (lista.indexOf(p) >= 0) return;
      desenha(el);
    });
    if (obs) { obs.takeRecords(); liga(); }
  }
  function agenda(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest && el.closest(".katex")) return;
    if (pendentes.indexOf(el) < 0) pendentes.push(el);
    if (!agendado) { agendado = true; (window.queueMicrotask || function (f) { Promise.resolve().then(f); })(processa); }
  }
  function liga() { obs.observe(document.body, { childList: true, subtree: true, characterData: true }); }

  function inicia() {
    desenha(document.body);
    if (!("MutationObserver" in window)) return;
    obs = new MutationObserver(function (regs) {
      regs.forEach(function (r) {
        var alvo = r.type === "characterData" ? r.target.parentElement : r.target;
        agenda(alvo);
      });
    });
    liga();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inicia); else inicia();
})();
