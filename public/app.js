(function () {
  "use strict";

  var D = window.SPSTEAM || { hry: [], tymy: [] };
  var HRY = D.hry;
  var TYMY = {};
  D.tymy.forEach(function (t) { TYMY[t.id] = t; });
  var HRA_PODLE_ID = {};
  HRY.forEach(function (h) { HRA_PODLE_ID[h.id] = h; });

  var obsah = document.getElementById("obsah");
  var uloziste = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* nic */ } }
  };

  // ---------- pomocné ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function bezDiakritiky(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function velikost(b) {
    if (!b && b !== 0) return "";
    if (b < 1024 * 1024) return (b / 1024).toLocaleString("cs-CZ", { maximumFractionDigits: 0 }) + " kB";
    return (b / 1048576).toLocaleString("cs-CZ", { maximumFractionDigits: b > 104857600 ? 0 : 1 }) + " MB";
  }
  function datum(iso, kratce) {
    if (!iso) return "";
    var d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
    return d.toLocaleDateString("cs-CZ", kratce ? { day: "numeric", month: "numeric", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" });
  }
  function cislo(n, des) { return Number(n).toLocaleString("cs-CZ", { minimumFractionDigits: des || 0, maximumFractionDigits: des || 0 }); }
  function sklonuj(n, jedna, dve, pet) { return n === 1 ? jedna : (n >= 2 && n <= 4 ? dve : pet); }
  function velkym(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  function hodnoceniPopis(h) {
    if (!h.pocet_hodnoceni) return { text: "Zatím bez hodnocení", trida: "hodn-zadne" };
    var p = h.hodnoceni, n = h.pocet_hodnoceni, t;
    if (p >= 4.5) t = n >= 8 ? "Mimořádně kladné" : "Velmi kladné";
    else if (p >= 4) t = "Velmi kladné";
    else if (p >= 3.5) t = "Převážně kladné";
    else if (p >= 2.5) t = "Smíšené";
    else if (p >= 1.5) t = "Převážně záporné";
    else t = "Záporné";
    return { text: t, trida: p >= 3.5 ? "hodn-kladne" : (p >= 2.5 ? "hodn-smisene" : "hodn-zaporne") };
  }
  function hvezdy(p) {
    var plne = Math.round(p || 0), s = "";
    for (var i = 1; i <= 5; i++) s += i <= plne ? "★" : '<span class="prazdna">★</span>';
    return '<span class="hvezdy" aria-hidden="true">' + s + "</span>";
  }
  function hodnoceniHtml(h, kratce) {
    var p = hodnoceniPopis(h);
    if (!h.pocet_hodnoceni) return '<span class="hodnoceni hodn-zadne">' + p.text + "</span>";
    return '<span class="hodnoceni" title="' + esc(p.text + ": průměr " + cislo(h.hodnoceni, 1) + " z 5, " + h.pocet_hodnoceni + " hodnocení") + '">' +
      '<span class="stitek-hodn ' + p.trida + '">' + (kratce ? "" : p.text + " ") + "</span>" +
      hvezdy(h.hodnoceni) + " <span>" + cislo(h.hodnoceni, 1) + " (" + h.pocet_hodnoceni + ")</span></span>";
  }
  function cenaHtml() {
    return '<span class="cena" aria-label="Zdarma"><span class="sleva">−100 %</span><span class="castka"><s>' +
      "499 Kč</s> Zdarma</span></span>";
  }
  function barvy(seed) {
    var x = hash(seed);
    return "--h1:" + (x % 360) + ";--h2:" + ((x >> 9) % 360) + ";--sx:" + ((x >> 3) % 37) + "px;--sy:" + ((x >> 6) % 37) + "px";
  }
  function obal(h, extra) {
    var tridy = "obal" + (extra && extra.velky ? " velky" : "");
    var novinka = h.release && h.release.datum && (Date.now() - new Date(h.release.datum)) < 8 * 864e5;
    return '<div class="' + tridy + '" style="' + barvy(h.id) + '" role="img" aria-label="' + esc(h.nazev) + '">' +
      (extra && extra.img ? '<img src="' + esc(extra.img) + '" alt="">' : '<span class="obal-ikona">' + h.ikona + "</span>") +
      (novinka ? '<span class="obal-stuha">UPDATE</span>' : "") +
      (extra && extra.img ? "" : '<span class="obal-nazev">' + esc(h.nazev) + "</span>") + "</div>";
  }
  function tymJmeno(id) { return TYMY[id] ? TYMY[id].nazev : id; }
  function tymNametnika(h) {
    for (var id in TYMY) {
      if (TYMY[id].skupina === h.skupina && TYMY[id].clenove.indexOf(h.namet) >= 0) return id;
    }
    return null;
  }
  function nametHtml(h) {
    var t = tymNametnika(h);
    return t ? '<a href="#/tym/' + t + '">' + esc(h.namet) + "</a>" : esc(h.namet);
  }
  // Pololetní projekt dvojice: vlastní téma z pitche, bez námětu spolužáka a bez recenzí.
  function jeProjekt(h) { return h.typ === "projekt"; }
  function puvodText(h) { return jeProjekt(h) ? "pololetní projekt" : "na námět: " + h.namet; }
  function inicialy(t) { return t.clenove.map(function (c) { return c.charAt(0); }).join(""); }
  function stitkyHtml(h, odkazy) {
    var s = [
      ['druh-' + h.druh, velkym(h.druh), "druh=" + h.druh],
      ["", velkym(h.zanr), "zanr=" + encodeURIComponent(h.zanr)]
    ];
    if (h.tech) s.push(["", h.tech, "q=" + encodeURIComponent(h.tech.split(",")[0])]);
    if (jeProjekt(h)) s.push(["typ-projekt", "Pololetní projekt", "typ=projekt"]);
    return '<span class="stitky">' + s.map(function (x) {
      return odkazy ? '<a class="stitek ' + x[0] + '" href="#/obchod?' + x[2] + '">' + esc(x[1]) + "</a>" : '<span class="stitek ' + x[0] + '">' + esc(x[1]) + "</span>";
    }).join("") + "</span>";
  }

  // ---------- karty ----------
  function karta(h) {
    return '<a class="karta" href="#/hra/' + h.id + '">' + obal(h) +
      '<div class="karta-telo"><span class="nazev">' + esc(h.nazev) + "</span>" +
      '<span class="tym">' + esc(tymJmeno(h.tym)) + "</span>" +
      stitkyHtml(h, false) +
      '<div class="dolni">' + hodnoceniHtml(h, true) + cenaHtml() + "</div></div></a>";
  }
  function radek(h) {
    var r = h.release;
    return '<a class="radek" href="#/hra/' + h.id + '">' + obal(h) +
      '<div><div class="nazev">' + esc(h.nazev) + "</div>" +
      '<div class="meta">' + esc(tymJmeno(h.tym)) + " · " + esc(puvodText(h)) +
      (r ? " · vydáno " + datum(r.datum, true) : "") + "</div>" +
      '<div style="margin-top:.3rem">' + stitkyHtml(h, false) + "</div></div>" +
      '<div class="vpravo">' + hodnoceniHtml(h, true) + cenaHtml() + "</div></a>";
  }
  function tymKarta(t) {
    var hry = HRY.filter(function (h) { return h.tym === t.id; });
    var hv = prumerTymu(t);
    return '<a class="tym-karta" href="#/tym/' + t.id + '"><span class="avatar" style="' + barvy(t.id) + '">' + esc(inicialy(t)) + "</span>" +
      '<span><span class="nazev">' + esc(t.nazev) + "</span><br>" +
      '<span class="info">Skupina ' + t.skupina + " · " + hry.length + " " + sklonuj(hry.length, "projekt", "projekty", "projektů") +
      (hv ? " · ★ " + cislo(hv, 1) : "") + "</span></span></a>";
  }
  function prumerTymu(t) {
    var s = 0, n = 0;
    HRY.forEach(function (h) {
      if (h.tym !== t.id) return;
      h.recenze.forEach(function (r) { if (r.hvezdy != null) { s += r.hvezdy; n++; } });
    });
    return n ? s / n : null;
  }

  // ---------- řazení a hledání ----------
  function skore(h) { // Bayesovský průměr, ať jedna pětihvězdička nepřebije deset čtyřek
    var m = 3, c = 4;
    return ((h.hodnoceni || 0) * h.pocet_hodnoceni + m * c) / (h.pocet_hodnoceni + c);
  }
  var RAZENI = {
    relevance: ["Relevance", null],
    hodnoceni: ["Nejlépe hodnocené", function (a, b) { return skore(b) - skore(a); }],
    recenze: ["Nejvíc recenzí", function (a, b) { return b.recenze.length - a.recenze.length; }],
    nejnovejsi: ["Nejnovější vydání", function (a, b) { return datumReleasu(b).localeCompare(datumReleasu(a)); }],
    stazeni: ["Nejvíc stažení", function (a, b) { return b.stazeni - a.stazeni; }],
    nazev: ["Název A–Z", function (a, b) { return a.nazev.localeCompare(b.nazev, "cs"); }],
    velikost: ["Nejmenší stažení", function (a, b) { return velikostHry(a) - velikostHry(b); }]
  };
  function datumReleasu(h) { return (h.release && h.release.datum) || ""; }
  function velikostHry(h) {
    var s = (h.release && h.release.soubory) || [];
    return s.length ? Math.min.apply(null, s.map(function (x) { return x.velikost; })) : Infinity;
  }
  function textHry(h) {
    var t = TYMY[h.tym];
    return bezDiakritiky([h.nazev, h.zadani, h.druh, h.zanr, h.tech, h.namet, h.popis, h.namet_text, t ? t.nazev : ""].join(" "));
  }
  function hledej(q, seznam) {
    var slova = bezDiakritiky(q).split(/\s+/).filter(Boolean);
    if (!slova.length) return seznam.slice();
    return seznam.map(function (h) {
      var t = textHry(h), jm = bezDiakritiky(h.nazev), body = 0;
      for (var i = 0; i < slova.length; i++) {
        if (t.indexOf(slova[i]) < 0) return null;
        body += jm.indexOf(slova[i]) >= 0 ? 10 : 1;
      }
      return { h: h, b: body };
    }).filter(Boolean).sort(function (a, b) { return b.b - a.b; }).map(function (x) { return x.h; });
  }

  // ---------- stránky ----------
  var casovac = null;

  function stranaDomu() {
    var pripichnute = (D.doporucene || []).map(function (id) { return HRA_PODLE_ID[id]; }).filter(Boolean);
    var top = pripichnute.concat(HRY.filter(function (h) {
      return h.pocet_hodnoceni >= 3 && pripichnute.indexOf(h) < 0;
    }).sort(RAZENI.hodnoceni[1])).slice(0, 6);
    var nejnovejsi = HRY.slice().sort(RAZENI.nejnovejsi[1]).slice(0, 10);
    var hry = HRY.filter(function (h) { return h.druh === "hra"; }).sort(RAZENI.hodnoceni[1]);
    var apky = HRY.filter(function (h) { return h.druh === "aplikace"; }).sort(RAZENI.hodnoceni[1]);
    var nRec = HRY.reduce(function (s, h) { return s + h.recenze.length; }, 0);
    var projekty = HRY.filter(jeProjekt).sort(RAZENI.nazev[1]);
    var nNamet = HRY.length - projekty.length;
    var html = '<section class="banner"><h1>Zimní výprodej SPŠteam</h1>' +
      "<p>" + HRY.length + " her a aplikací, které ve dvojicích vytvořili studenti 2.EP: " +
      nNamet + " " + sklonuj(nNamet, "podle námětu", "podle námětů", "podle námětů") + " svých spolužáků" +
      (projekty.length ? " a " + projekty.length + " " + sklonuj(projekty.length, "pololetní projekt", "pololetní projekty", "pololetních projektů") +
        " s vlastním tématem" : "") + ". " +
      nRec + " " + sklonuj(nRec, "recenze", "recenze", "recenzí") + " z release day. Všechno ke stažení zdarma.</p>" +
      '<span class="stitek-sleva">−100 %</span></section>';
    html += '<section class="sekce"><div class="sekce-hlavicka"><h2>Doporučujeme</h2></div><div class="karusel" id="karusel"></div></section>';
    html += sekceRada("Čerstvé aktualizace", nejnovejsi, "#/obchod?razeni=nejnovejsi");
    if (projekty.length) html += sekceRada("Pololetní projekty dvojic", projekty, "#/obchod?typ=projekt&razeni=nazev",
      "Vlastní témata, která si dvojice vybraly a vyvíjely celé pololetí. Recenze a hodnocení zatím nemají.");
    html += sekceRada("Nejlépe hodnocené hry", hry, "#/obchod?druh=hra&razeni=hodnoceni");
    html += sekceRada("Aplikace", apky, "#/obchod?druh=aplikace&razeni=hodnoceni");
    [1, 2].forEach(function (sk) {
      html += sekceRada("Skupina " + sk, HRY.filter(function (h) { return h.skupina === sk; }).sort(RAZENI.nazev[1]), "#/obchod?skupina=" + sk);
    });
    html += '<section class="sekce"><div class="sekce-hlavicka"><h2>Vývojářské týmy</h2><a href="#/tymy">Všechny týmy →</a></div><div class="mrizka">' +
      D.tymy.map(tymKarta).join("") + "</div></section>";
    obsah.innerHTML = html;
    karusel(top);
  }
  function sekceRada(nadpis, seznam, odkaz, podnadpis) {
    return '<section class="sekce"><div class="sekce-hlavicka"><h2>' + esc(nadpis) + "</h2>" +
      (odkaz ? '<a href="' + odkaz + '">Zobrazit vše →</a>' : "") + "</div>" +
      (podnadpis ? '<p class="sekce-popis">' + esc(podnadpis) + "</p>" : "") + '<div class="rada">' +
      seznam.map(karta).join("") + "</div></section>";
  }
  function karusel(seznam) {
    var el = document.getElementById("karusel");
    if (!el || !seznam.length) return;
    var i = 0;
    function vykresli() {
      var h = seznam[i];
      var rec = h.recenze.filter(function (r) { return r.citat && r.hvezdy != null && r.hvezdy >= 4; })[0];
      el.innerHTML = '<a class="karusel-snimek" href="#/hra/' + h.id + '" style="color:inherit;text-decoration:none">' +
        obal(h, { velky: true, img: h.screenshoty[0] }) +
        '<div class="karusel-info"><h3>' + esc(h.nazev) + "</h3>" +
        '<div style="color:var(--text-slaby);font-size:.9rem">' + esc(tymJmeno(h.tym)) + " · " + esc(puvodText(h)) + "</div>" +
        (rec ? '<p class="citat">„' + esc(rec.citat) + "“</p>" : "") +
        stitkyHtml(h, false) +
        '<div class="spodek">' + hodnoceniHtml(h) + cenaHtml() + "</div></div></a>" +
        '<button class="karusel-sipka vlevo" type="button" aria-label="Předchozí">‹</button>' +
        '<button class="karusel-sipka vpravo" type="button" aria-label="Další">›</button>' +
        '<div class="tecky">' + seznam.map(function (_, j) {
          return '<button type="button" aria-label="Snímek ' + (j + 1) + '" class="' + (j === i ? "aktivni" : "") + '" data-i="' + j + '"></button>';
        }).join("") + "</div>";
    }
    function jdi(n) { i = (n + seznam.length) % seznam.length; vykresli(); }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      e.preventDefault();
      if (b.classList.contains("vlevo")) jdi(i - 1);
      else if (b.classList.contains("vpravo")) jdi(i + 1);
      else if (b.dataset.i) jdi(+b.dataset.i);
      restart();
    });
    function restart() {
      clearInterval(casovac);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) casovac = setInterval(function () { jdi(i + 1); }, 7000);
    }
    vykresli();
    restart();
  }

  function stranaObchod(p) {
    var stav = {
      q: p.q || "", razeni: RAZENI[p.razeni] ? p.razeni : (p.q ? "relevance" : "hodnoceni"),
      druh: p.druh || "", typ: p.typ || "", zanr: p.zanr || "", skupina: p.skupina || "", platforma: p.platforma || ""
    };
    var zanry = Array.from(new Set(HRY.map(function (h) { return h.zanr; }))).sort(function (a, b) { return a.localeCompare(b, "cs"); });
    var platformy = Array.from(new Set([].concat.apply([], HRY.map(function (h) { return h.platformy; })))).sort();
    function volby(klic, moznosti) {
      return '<div class="volby">' + moznosti.map(function (m) {
        return '<button type="button" class="volba" data-k="' + klic + '" data-v="' + esc(m[0]) + '" aria-pressed="' + (stav[klic] === m[0]) + '">' + esc(m[1]) + "</button>";
      }).join("") + "</div>";
    }
    obsah.innerHTML = '<div class="drobky"><a href="#/">Obchod</a> › Procházet</div><h1 class="hra-titul">Procházet hry a aplikace</h1>' +
      '<div class="katalog"><div><div class="ovladani">' +
      '<input type="search" id="k-hledat" placeholder="Hledat podle názvu, týmu, žánru, technologie…" aria-label="Hledat v katalogu" value="' + esc(stav.q) + '">' +
      '<label>Řadit: <select id="k-razeni">' + Object.keys(RAZENI).map(function (k) {
        return '<option value="' + k + '"' + (k === stav.razeni ? " selected" : "") + ">" + RAZENI[k][0] + "</option>";
      }).join("") + "</select></label></div>" +
      '<div class="vysledky-pocet" id="k-pocet" aria-live="polite"></div><div id="k-seznam"></div></div>' +
      '<aside class="panel filtry" aria-label="Filtry"><details id="k-filtry"><summary>Filtry <span id="k-aktivni"></span></summary><h3>Druh</h3>' + volby("druh", [["", "Vše"], ["hra", "Hry"], ["aplikace", "Aplikace"]]) +
      "<h3>Projekt</h3>" + volby("typ", [["", "Vše"], ["experiment", "Na námět spolužáka"], ["projekt", "Pololetní projekt"]]) +
      "<h3>Žánr</h3>" + volby("zanr", [["", "Vše"]].concat(zanry.map(function (z) { return [z, velkym(z)]; }))) +
      "<h3>Skupina</h3>" + volby("skupina", [["", "Obě"], ["1", "Skupina 1"], ["2", "Skupina 2"]]) +
      "<h3>Platforma</h3>" + volby("platforma", [["", "Vše"]].concat(platformy.map(function (x) { return [x, x]; }))) +
      "</details></aside></div>";
    // Na mobilu jsou filtry sbalené, ať výsledky nejsou až pod celou obrazovkou voleb.
    document.getElementById("k-filtry").open = !window.matchMedia("(max-width: 860px)").matches;
    var seznamEl = document.getElementById("k-seznam"), pocetEl = document.getElementById("k-pocet");
    function prekresli() {
      var vys = hledej(stav.q, HRY).filter(function (h) {
        return (!stav.druh || h.druh === stav.druh) && (!stav.typ || (h.typ || "experiment") === stav.typ) && (!stav.zanr || h.zanr === stav.zanr) &&
          (!stav.skupina || String(h.skupina) === stav.skupina) && (!stav.platforma || h.platformy.indexOf(stav.platforma) >= 0);
      });
      if (RAZENI[stav.razeni][1]) vys.sort(RAZENI[stav.razeni][1]);
      pocetEl.textContent = vys.length + " " + sklonuj(vys.length, "výsledek", "výsledky", "výsledků");
      var aktivni = ["druh", "typ", "zanr", "skupina", "platforma"].filter(function (k) { return stav[k]; }).length;
      document.getElementById("k-aktivni").textContent = aktivni ? "(" + aktivni + ")" : "";
      seznamEl.innerHTML = vys.length ? vys.map(radek).join("") : '<div class="prazdno">Nic takového tu zatím není. Zkus jiné hledání. ☃</div>';
      var q = Object.keys(stav).filter(function (k) { return stav[k]; }).map(function (k) { return k + "=" + encodeURIComponent(stav[k]); }).join("&");
      history.replaceState(null, "", "#/obchod" + (q ? "?" + q : ""));
    }
    document.getElementById("k-hledat").addEventListener("input", function (e) {
      stav.q = e.target.value;
      if (stav.q && stav.razeni === "hodnoceni") { stav.razeni = "relevance"; document.getElementById("k-razeni").value = "relevance"; }
      prekresli();
    });
    document.getElementById("k-razeni").addEventListener("change", function (e) { stav.razeni = e.target.value; prekresli(); });
    obsah.querySelector(".filtry").addEventListener("click", function (e) {
      var b = e.target.closest(".volba");
      if (!b) return;
      stav[b.dataset.k] = b.dataset.v;
      b.parentNode.querySelectorAll(".volba").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      prekresli();
    });
    prekresli();
  }

  function poznamkyHtml(text) {
    if (!text) return "";
    var radky = esc(text).split("\n"), out = [], seznam = false;
    radky.forEach(function (r) {
      r = r.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" rel="noopener" target="_blank">$1</a>');
      var li = /^\s*[-*]\s+(.*)/.exec(r);
      if (li) { if (!seznam) { out.push("<ul>"); seznam = true; } out.push("<li>" + li[1] + "</li>"); return; }
      if (seznam) { out.push("</ul>"); seznam = false; }
      if (/^\s*#{1,6}\s*/.test(r)) out.push("<p><b>" + r.replace(/^\s*#{1,6}\s*/, "") + "</b></p>");
      else if (r.trim()) out.push("<p>" + r + "</p>");
    });
    if (seznam) out.push("</ul>");
    return out.join("");
  }
  function souborHtml(s) {
    var ikona = { Windows: "🪟", macOS: "🍎", Linux: "🐧" }[s.platforma] || "📄";
    return '<div class="soubor"><div><div class="jmeno">' + ikona + " " + esc(s.jmeno) + "</div>" +
      '<div class="detail">' + esc(s.platforma || "Ostatní") + " · " + velikost(s.velikost) +
      (s.stazeni ? " · staženo " + cislo(s.stazeni) + "×" : "") + "</div></div>" +
      cenaHtml() + '<a class="btn-stahnout" href="' + esc(s.url) + '" rel="noopener">⬇ Stáhnout</a></div>';
  }

  function stranaHra(id) {
    var h = HRA_PODLE_ID[id];
    if (!h) return stranaNenalezeno();
    var t = TYMY[h.tym], r = h.release;
    var media = h.screenshoty.map(function (s) { return { img: s }; }).concat([{ obal: true }]);
    var html = '<div class="drobky"><a href="#/">Obchod</a> › <a href="#/obchod?druh=' + h.druh + '">' + (h.druh === "hra" ? "Hry" : "Aplikace") +
      '</a> › <a href="#/obchod?zanr=' + encodeURIComponent(h.zanr) + '">' + esc(velkym(h.zanr)) + "</a> › " + esc(h.nazev) + "</div>" +
      '<h1 class="hra-titul">' + esc(h.nazev) + "</h1>" +
      '<div class="hra-horni"><div class="galerie"><div class="hlavni" id="g-hlavni"></div>' +
      (media.length > 1 ? '<div class="nahledy" id="g-nahledy">' + media.map(function (m, i) {
        return '<button type="button" data-i="' + i + '" aria-label="Obrázek ' + (i + 1) + '" aria-pressed="' + (i === 0) + '">' +
          (m.img ? '<img src="' + esc(m.img) + '" alt="">' : obal(h)) + "</button>";
      }).join("") + "</div>" : "") + "</div>" +
      '<aside class="hra-bok">' + obal(h) + '<div class="hra-bok-telo">' +
      (h.popis && h.popis !== h.nazev ? '<p class="popis">' + esc(h.popis) + "</p>" : "") +
      '<dl class="udaje">' +
      "<dt>Hodnocení</dt><dd>" + hodnoceniHtml(h) + "</dd>" +
      "<dt>Vydáno</dt><dd>" + (r ? datum(r.datum) : "zatím ne") + "</dd>" +
      '<dt>Vývojáři</dt><dd><a href="#/tym/' + h.tym + '">' + esc(t ? t.nazev : h.tym) + "</a></dd>" +
      (jeProjekt(h) ? '<dt>Projekt</dt><dd><a href="#/obchod?typ=projekt">Pololetní projekt</a>, vlastní téma</dd>' :
        "<dt>Na námět</dt><dd>" + nametHtml(h) + "</dd>") +
      "<dt>Skupina</dt><dd>" + h.skupina + "</dd>" +
      (h.tech ? "<dt>Technologie</dt><dd>" + esc(h.tech) + "</dd>" : "") +
      (h.platformy.length ? "<dt>Platformy</dt><dd>" + esc(h.platformy.join(", ")) + "</dd>" : "") +
      "</dl>" + stitkyHtml(h, true) + "</div></aside></div>";

    html += '<div class="hra-dolni"><div>';
    html += '<section class="stahnout" id="stahnout"><h2>Stáhnout ' + esc(h.nazev) + "</h2>";
    if (r && r.soubory.length) {
      html += '<div class="verze">Verze ' + esc(r.tag) + " · " + datum(r.datum) +
        (r.url ? ' · <a href="' + esc(r.url) + '" rel="noopener" target="_blank">release na GitHubu</a>' : "") + "</div>" +
        r.soubory.map(souborHtml).join("") +
        '<p class="upozorneni">Studentské buildy nejsou digitálně podepsané, Windows SmartScreen se proto může zeptat, jestli je opravdu spustit (Další informace → Přesto spustit). ZIP před spuštěním rozbal.</p>';
    } else {
      html += '<p>Tým zatím nevydal soubor ke stažení.</p>';
    }
    // Repa pololetních projektů jsou privátní, odkaz na zdrojový kód by návštěvníkovi nefungoval.
    if (h.repo) html += '<p style="margin:.6rem 0 0"><a class="btn-druhy" href="https://github.com/' + esc(h.repo) + '" rel="noopener" target="_blank">⌨ Zdrojový kód na GitHubu</a></p>';
    html += "</section>";

    if (r && r.poznamky) html += '<section class="blok"><h2>Co je nového ve verzi ' + esc(r.tag) + '</h2><div class="poznamky">' + poznamkyHtml(r.poznamky) + "</div></section>";
    var starsi = h.releasy.filter(function (x) { return !r || x.tag !== r.tag; });
    if (starsi.length) {
      html += '<section class="blok"><h2>Starší verze</h2>' + starsi.map(function (x) {
        return '<details class="verze-starsi"><summary>' + esc(x.tag) + " · " + datum(x.datum, true) +
          (x.soubory.length ? " · " + x.soubory.length + " " + sklonuj(x.soubory.length, "soubor", "soubory", "souborů") : " · bez souborů") + "</summary>" +
          x.soubory.map(souborHtml).join("") + (x.poznamky ? '<div class="poznamky">' + poznamkyHtml(x.poznamky) + "</div>" : "") + "</details>";
      }).join("") + "</section>";
    }
    html += jeProjekt(h) ? '<section class="blok" id="recenze"><h2>Recenze</h2><p>Pololetní projekty se zatím nerecenzovaly.</p></section>' : recenzeHtml(h);
    html += "</div><div>";
    if (jeProjekt(h)) {
      html += '<section class="blok"><h2>O projektu</h2><p style="margin:0 0 .6rem;font-size:.9rem">Pololetní projekt dvojice s vlastním tématem, podzim 2026. ' +
        "Téma si dvojice vybrala sama a představila ho v pitchi na začátku pololetí.</p>" +
        (h.featury && h.featury.length ? '<h3 class="featury-nadpis">Hlavní featury z pitche</h3><ul class="featury">' +
          h.featury.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : "") + "</section>";
    } else {
      html += '<section class="blok"><h2>Původní námět</h2><p style="margin:0 0 .6rem;font-size:.9rem">Na námět: <b>' + nametHtml(h) +
        "</b> · původní zadání: <i>" + esc(h.zadani) + "</i></p>" +
        (h.namet_text ? '<blockquote class="namet-text">' + esc(h.namet_text) + "</blockquote>" : "") + "</section>";
    }
    html += '<section class="blok"><h2>Vývojáři</h2>' + (t ? tymKarta(t) : "") + "</section>";
    var dalsi = HRY.filter(function (x) { return x.tym === h.tym && x.id !== h.id; });
    if (dalsi.length) html += '<section class="blok"><h2>Další od týmu</h2><div class="mrizka">' + dalsi.map(karta).join("") + "</div></section>";
    var podobne = HRY.filter(function (x) { return x.zanr === h.zanr && x.id !== h.id && x.tym !== h.tym; }).sort(RAZENI.hodnoceni[1]).slice(0, 2);
    if (podobne.length) html += '<section class="blok"><h2>Podobné</h2><div class="mrizka">' + podobne.map(karta).join("") + "</div></section>";
    html += "</div></div>";
    obsah.innerHTML = html;

    var hlavni = document.getElementById("g-hlavni");
    function ukaz(i) {
      var m = media[i];
      hlavni.innerHTML = m.img ? '<img src="' + esc(m.img) + '" alt="Snímek obrazovky ' + esc(h.nazev) + '">' : obal(h, { velky: true });
      obsah.querySelectorAll("#g-nahledy button").forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.i === i); });
    }
    ukaz(0);
    var nahledy = document.getElementById("g-nahledy");
    if (nahledy) nahledy.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) ukaz(+b.dataset.i); });
    var rec = document.getElementById("recenze-seznam");
    if (rec) {
      obsah.querySelector("#recenze .zalozky").addEventListener("click", function (e) {
        var b = e.target.closest(".volba");
        if (!b) return;
        b.parentNode.querySelectorAll(".volba").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        rec.innerHTML = seznamRecenzi(h, b.dataset.f);
      });
    }
  }

  function recenzeHtml(h) {
    var html = '<section class="blok" id="recenze"><h2>Recenze</h2>';
    if (!h.recenze.length) return html + "<p>Zatím nikdo nenapsal recenzi.</p></section>";
    var hist = [0, 0, 0, 0, 0, 0];
    h.recenze.forEach(function (r) { if (r.hvezdy != null) hist[Math.round(r.hvezdy)]++; });
    var max = Math.max.apply(null, hist) || 1;
    var p = hodnoceniPopis(h);
    html += '<div class="prehled-hodnoceni"><div><div class="prumer">' + (h.pocet_hodnoceni ? cislo(h.hodnoceni, 1) : "–") + "</div>" +
      hvezdy(h.hodnoceni) + '<div class="' + p.trida + '" style="font-weight:600">' + p.text + "</div>" +
      '<div style="font-size:.8rem;color:var(--text-slaby)">' + h.pocet_hodnoceni + " " + sklonuj(h.pocet_hodnoceni, "hodnocení", "hodnocení", "hodnocení") + "</div></div>" +
      '<div class="histogram" aria-label="Rozložení hvězdiček">' + [5, 4, 3, 2, 1, 0].map(function (s) {
        return '<div class="r"><span>' + s + ' ★</span><span class="bar"><i style="width:' + (hist[s] / max * 100) + '%"></i></span><span>' + hist[s] + "</span></div>";
      }).join("") + "</div></div>";
    var nAutor = h.recenze.filter(function (r) { return r.role === "autor"; }).length;
    html += '<div class="zalozky"><button type="button" class="volba" data-f="" aria-pressed="true">Všechny (' + h.recenze.length + ")</button>" +
      '<button type="button" class="volba" data-f="kladne" aria-pressed="false">Kladné</button>' +
      '<button type="button" class="volba" data-f="zaporne" aria-pressed="false">Kritické</button>' +
      (nAutor ? '<button type="button" class="volba" data-f="autor" aria-pressed="false">Od autora námětu (' + nAutor + ")</button>" : "") + "</div>";
    return html + '<div id="recenze-seznam">' + seznamRecenzi(h, "") + "</div></section>";
  }
  function seznamRecenzi(h, filtr) {
    var s = h.recenze.filter(function (r) {
      if (filtr === "autor") return r.role === "autor";
      if (filtr === "kladne") return r.hvezdy != null && r.hvezdy >= 3.5;
      if (filtr === "zaporne") return r.problem || (r.hvezdy != null && r.hvezdy < 3);
      return true;
    });
    if (!s.length) return '<div class="prazdno">Takové recenze tu nejsou.</div>';
    return s.map(function (r) {
      var kladna = r.hvezdy != null && r.hvezdy >= 3;
      var palec = r.hvezdy == null ? (r.problem ? ["⚠️", "Hlášený problém"] : ["💬", "Komentář"]) :
        (kladna ? ["👍", "Doporučuje"] : ["👎", "Nedoporučuje"]);
      return '<article class="recenze"><div class="kdo"><strong' + (r.role === "autor" && !r.kdo ? ' class="role-autor" style="font-size:inherit"' : "") + '>' + esc(r.kdo || (r.role === "autor" ? "★ Autor námětu" : "Hráč")) + "</strong>" +
        (r.role === "autor" && r.kdo ? '<span class="role-autor">★ Autor námětu</span>' : "") +
        (r.verze ? '<span class="datum">Verze ' + esc(r.verze) + "</span>" : "") +
        '<span class="datum">' + datum(r.datum, true) + "</span></div>" +
        '<div><div class="palec"><span class="ikona">' + palec[0] + "</span><span><b>" + palec[1] + "</b>" +
        (r.hvezdy != null ? "<br>" + hvezdy(r.hvezdy) + " " + cislo(r.hvezdy, r.hvezdy % 1 ? 1 : 0) + " z 5" : "") + "</span></div>" +
        (r.citat ? '<p class="citat">' + esc(r.citat) + "</p>" : "") +
        (r.odpovedi.length ? '<div class="odpovedi">' + r.odpovedi.map(function (o) {
          return "<span><em>" + esc(o[0]) + ":</em> " + esc(o[1]) + "</span>";
        }).join("") + "</div>" : "") + "</div></article>";
    }).join("");
  }

  function stranaTymy() {
    obsah.innerHTML = '<div class="drobky"><a href="#/">Obchod</a> › Vývojáři</div><h1 class="hra-titul">Vývojářské týmy</h1>' +
      [1, 2].map(function (sk) {
        return '<section class="sekce"><h2>Skupina ' + sk + '</h2><div class="mrizka">' +
          D.tymy.filter(function (t) { return t.skupina === sk; }).map(tymKarta).join("") + "</div></section>";
      }).join("");
  }

  function stranaTym(id) {
    var t = TYMY[id];
    if (!t) return stranaNenalezeno();
    var vlastni = HRY.filter(function (h) { return h.tym === id; });
    var namety = HRY.filter(function (h) { return h.skupina === t.skupina && t.clenove.indexOf(h.namet) >= 0; });
    var hv = prumerTymu(t);
    var nRec = vlastni.reduce(function (s, h) { return s + h.recenze.length; }, 0);
    var nStaz = vlastni.reduce(function (s, h) { return s + h.stazeni; }, 0);
    var html = '<div class="drobky"><a href="#/">Obchod</a> › <a href="#/tymy">Vývojáři</a> › ' + esc(t.nazev) + "</div>" +
      '<div class="tym-hlavicka"><span class="avatar velky" style="' + barvy(t.id) + '">' + esc(inicialy(t)) + "</span>" +
      '<div><h1>' + esc(t.nazev) + '</h1><div class="info">Vývojářská dvojice · 2.EP, skupina ' + t.skupina + "</div></div></div>" +
      '<div class="statistiky"><div class="statistika"><b>' + vlastni.length + "</b><span>" + sklonuj(vlastni.length, "vydaný projekt", "vydané projekty", "vydaných projektů") + "</span></div>" +
      '<div class="statistika"><b>' + (hv ? "★ " + cislo(hv, 1) : "–") + "</b><span>průměrné hodnocení</span></div>" +
      '<div class="statistika"><b>' + nRec + "</b><span>" + sklonuj(nRec, "recenze", "recenze", "recenzí") + "</span></div>" +
      '<div class="statistika"><b>' + cislo(nStaz) + "</b><span>stažení z GitHubu</span></div></div>";
    html += '<section class="sekce"><h2>Hry a aplikace týmu</h2><div class="mrizka">' + vlastni.map(karta).join("") + "</div></section>";
    if (namety.length) {
      html += '<section class="sekce"><h2>Náměty od členů týmu</h2><p style="margin-top:-.4rem;color:var(--text-slaby);font-size:.9rem">Co si členové týmu objednali u jiných dvojic.</p><div class="mrizka">' +
        namety.map(function (h) {
          return '<div>' + karta(h) + '<div style="font-size:.82rem;color:var(--text-slaby);margin-top:.3rem">Námět: ' + esc(h.namet) +
            ' → vyvinul tým <a href="#/tym/' + h.tym + '">' + esc(tymJmeno(h.tym)) + "</a></div></div>";
        }).join("") + "</div></section>";
    }
    obsah.innerHTML = html;
  }

  function stranaNenalezeno() {
    obsah.innerHTML = '<div class="prazdno"><h1>Tahle stránka zapadla sněhem ☃</h1><p><a href="#/">Zpět do obchodu</a></p></div>';
  }

  // ---------- router ----------
  function router() {
    clearInterval(casovac);
    var hash = location.hash.replace(/^#\/?/, "");
    var otaznik = hash.indexOf("?");
    var cesta = (otaznik >= 0 ? hash.slice(0, otaznik) : hash).split("/").map(decodeURIComponent);
    var params = {};
    if (otaznik >= 0) hash.slice(otaznik + 1).split("&").forEach(function (kv) {
      var i = kv.indexOf("=");
      if (i > 0) params[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " "));
    });
    var nav = "domu", titulek = "SPŠteam";
    if (!cesta[0]) stranaDomu();
    else if (cesta[0] === "obchod") { nav = "obchod"; titulek = "Procházet · SPŠteam"; stranaObchod(params); }
    else if (cesta[0] === "hra") { nav = ""; stranaHra(cesta[1]); if (HRA_PODLE_ID[cesta[1]]) titulek = HRA_PODLE_ID[cesta[1]].nazev + " · SPŠteam"; }
    else if (cesta[0] === "tymy") { nav = "tymy"; titulek = "Vývojáři · SPŠteam"; stranaTymy(); }
    else if (cesta[0] === "tym") { nav = "tymy"; stranaTym(cesta[1]); if (TYMY[cesta[1]]) titulek = TYMY[cesta[1]].nazev + " · SPŠteam"; }
    else stranaNenalezeno();
    document.title = titulek;
    document.querySelectorAll("[data-nav]").forEach(function (a) { a.classList.toggle("aktivni", a.dataset.nav === nav); });
    if (cesta[0] !== "obchod" || !params._zustan) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", router);

  document.getElementById("hledani-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = document.getElementById("hledani").value.trim();
    location.hash = "#/obchod" + (q ? "?q=" + encodeURIComponent(q) : "");
  });

  // ---------- téma ----------
  var temaBtn = document.getElementById("prepni-tema");
  function nastavTema(t) {
    document.documentElement.dataset.theme = t;
    temaBtn.textContent = t === "dark" ? "☀" : "☾";
    temaBtn.title = t === "dark" ? "Přepnout na světlé téma" : "Přepnout na tmavé téma";
    temaBtn.setAttribute("aria-label", temaBtn.title);
  }
  nastavTema(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  temaBtn.addEventListener("click", function () {
    var t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    uloziste.set("spsteam-tema", t);
    nastavTema(t);
  });

  // ---------- sníh ----------
  var platno = document.getElementById("snih"), ctx = platno.getContext("2d"), vlocky = [], snihBezi = false, snimek = null;
  var snihBtn = document.getElementById("prepni-snih");
  function velikostPlatna() {
    var dpr = window.devicePixelRatio || 1;
    platno.width = innerWidth * dpr; platno.height = innerHeight * dpr;
    platno.style.width = innerWidth + "px"; platno.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function novaVlocka(nahore) {
    return { x: Math.random() * innerWidth, y: nahore ? -10 : Math.random() * innerHeight, r: 1 + Math.random() * 2.6,
      v: .35 + Math.random() * .9, f: Math.random() * Math.PI * 2, a: .35 + Math.random() * .55 };
  }
  function krok() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    var svetle = document.documentElement.dataset.theme === "light";
    vlocky.forEach(function (v, i) {
      v.y += v.v; v.f += .01; v.x += Math.sin(v.f) * .4;
      if (v.y > innerHeight + 10) vlocky[i] = novaVlocka(true);
      ctx.beginPath(); ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
      ctx.fillStyle = svetle ? "rgba(120,160,200," + v.a + ")" : "rgba(255,255,255," + v.a + ")";
      ctx.fill();
    });
    snimek = requestAnimationFrame(krok);
  }
  function nastavSnih(zap) {
    snihBezi = zap;
    snihBtn.setAttribute("aria-pressed", zap);
    snihBtn.title = zap ? "Vypnout sníh" : "Zapnout sníh";
    snihBtn.setAttribute("aria-label", snihBtn.title);
    cancelAnimationFrame(snimek);
    if (zap) {
      velikostPlatna();
      if (!vlocky.length) for (var i = 0; i < Math.min(90, Math.round(innerWidth / 14)); i++) vlocky.push(novaVlocka(false));
      krok();
    } else ctx.clearRect(0, 0, platno.width, platno.height);
  }
  addEventListener("resize", function () { if (snihBezi) velikostPlatna(); });
  snihBtn.addEventListener("click", function () { uloziste.set("spsteam-snih", snihBezi ? "0" : "1"); nastavSnih(!snihBezi); });
  var snihUlozeny = uloziste.get("spsteam-snih");
  nastavSnih(snihUlozeny ? snihUlozeny === "1" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ---------- patička ----------
  var nRec = HRY.reduce(function (s, h) { return s + h.recenze.length; }, 0);
  document.getElementById("paticka").innerHTML = "SPŠteam · " + HRY.length + " projektů · " + D.tymy.length + " týmů · " + nRec +
    " recenzí<br>Studentské projekty 2.EP, SPŠ Trutnov, školní rok 2026/27. Data aktualizována " + datum(D.vygenerovano) + ".";

  router();
})();
