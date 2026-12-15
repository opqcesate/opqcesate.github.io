/* OPQ — comportamenti del sito: menu, copertina video, agenda e archivio */
(function () {
  "use strict";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Menu su telefono ---------- */
  var bottoneMenu = $(".apri-menu"), nav = $("#nav");
  if (bottoneMenu && nav) {
    bottoneMenu.addEventListener("click", function () {
      var aperto = nav.classList.toggle("aperto");
      bottoneMenu.setAttribute("aria-expanded", aperto ? "true" : "false");
      bottoneMenu.textContent = aperto ? "Chiudi" : "Menu";
    });
  }

  /* ---------- Testata sovrapposta: il velo prende il colore della fascia sottostante ---------- */
  var testata = $(".testata"), copertina = $(".copertina");
  if (testata) {
    /* ogni fascia con un fondo suo (pastelli, rosso della News): la testata prende lo stesso colore,
       così sopra si vede solo la sfocatura */
    var fasce = $$("main [class*='fondo-'], main .blocco-accento");
    var aggiornaTestata = function () {
      if (copertina) testata.classList.toggle("piena", window.scrollY > copertina.offsetHeight - 80);
      var y = testata.offsetHeight / 2, velo = "";
      fasce.forEach(function (f) {
        var r = f.getBoundingClientRect();
        if (r.top <= y && r.bottom > y) velo = f._colore || (f._colore = getComputedStyle(f).backgroundColor);
      });
      if (velo === veloAttuale) return;
      veloAttuale = velo;
      if (velo) testata.style.setProperty("--velo", velo); else testata.style.removeProperty("--velo");
    };
    /* al massimo un controllo per fotogramma: lo scorrimento resta fluido */
    var veloAttuale = null, inAttesa = false;
    var programma = function () {
      if (inAttesa) return; inAttesa = true;
      requestAnimationFrame(function () { inAttesa = false; aggiornaTestata(); });
    };
    window.addEventListener("scroll", programma, { passive: true });
    window.addEventListener("resize", programma);
    aggiornaTestata();
  }

  /* ---------- Video di copertina: sempre in riproduzione, si alternano in dissolvenza ---------- */
  var video = $$(".copertina video");
  function suona(v) {
    v.muted = true; v.defaultMuted = true; v.setAttribute("muted", ""); v.playsInline = true;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  if (video.length) {
    video[0].classList.add("attivo");
    var attivo = function () { return video.filter(function (v) { return v.classList.contains("attivo"); })[0] || video[0]; };
    /* Riavvia il video attivo se è fermo. Chrome sul telefono a volte rifiuta il primo play()
       (pagina pre-caricata, video non ancora pronto, pagina ripresa con "indietro"):
       per questo si riprova a ogni occasione utile, finché non parte. */
    var avvia = function () {
      if (document.hidden) return;
      var v = attivo();
      if (v.paused && !v.ended) suona(v);
    };
    video.forEach(function (v, i) {
      v.addEventListener("ended", function () {
        var prossimo = video[(i + 1) % video.length];
        prossimo.currentTime = 0; suona(prossimo);
        if (prossimo !== v) { prossimo.classList.add("attivo"); v.classList.remove("attivo"); }
      });
      ["loadedmetadata", "loadeddata", "canplay"].forEach(function (ev) { v.addEventListener(ev, avvia); });
    });
    avvia();
    document.addEventListener("visibilitychange", avvia);
    document.addEventListener("prerenderingchange", avvia);
    window.addEventListener("pageshow", avvia);
    window.addEventListener("load", avvia);
    ["touchstart", "pointerdown", "scroll", "keydown"].forEach(function (ev) {
      window.addEventListener(ev, avvia, { passive: true });
    });
    /* controllo di sicurezza leggero: ogni 2 secondi, se il video attivo è fermo, riparte */
    setInterval(avvia, 2000);
  }

  /* ---------- Eventi ---------- */
  var EVENTI = (window.EVENTI_OPQ || []).slice();
  var oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  var MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  var MESI_BREVI = ["gen","feb","mar","apr","mag","giu","lug","ago","set","ott","nov","dic"];
  var GIORNI = ["domenica","lunedì","martedì","mercoledì","giovedì","venerdì","sabato"];
  function dataDi(e) { var p = e.data.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function lunga(e) { var d = dataDi(e); return GIORNI[d.getDay()] + " " + d.getDate() + " " + MESI[d.getMonth()] + " " + d.getFullYear() + (e.ora ? ", ore " + e.ora : ""); }
  function breve(e) { var d = dataDi(e); return d.getDate() + "." + (d.getMonth() + 1) + "." + String(d.getFullYear()).slice(2); }
  function esc(t) { return String(t || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var futuri = EVENTI.filter(function (e) { return dataDi(e) >= oggi; }).sort(function (a, b) { return dataDi(a) - dataDi(b); });
  var passati = EVENTI.filter(function (e) { return dataDi(e) < oggi; }).sort(function (a, b) { return dataDi(b) - dataDi(a); });
  var registro = []; // eventi mostrati, per aprire la locandina

  function idDi(e) { var i = registro.indexOf(e); if (i < 0) { registro.push(e); i = registro.length - 1; } return i; }

  function rigaAgenda(e) {
    var d = dataDi(e);
    return '<li><button type="button" data-evento="' + idDi(e) + '" aria-label="' + esc(e.titolo + ", " + lunga(e)) + '">' +
      '<span class="giorno">' + d.getDate() + '<small>' + MESI_BREVI[d.getMonth()] + " " + d.getFullYear() + '</small></span>' +
      '<span class="titolo">' + esc(e.titolo) + (e.sottotitolo ? '<small>' + esc(e.sottotitolo) + '</small>' : '') + '</span>' +
      '<span class="rassegna etichetta">' + esc(e.rassegna || e.etichetta || etichettaTipo(e.tipo)) + '</span>' +
      '<img src="' + esc(e.locandina) + '" alt="" loading="lazy">' +
    '</button></li>';
  }
  function etichettaTipo(t) { return { musica: "Musica", incontri: "Incontro", feste: "Festa" }[t] || ""; }
  function schedaLocandina(e) {
    return '<li class="locandina"><button type="button" data-evento="' + idDi(e) + '">' +
      '<img src="' + esc(e.locandina) + '" alt="Locandina: ' + esc(e.titolo) + '" loading="lazy">' +
      '<span class="meta"><span class="etichetta">' + breve(e) + '</span><span class="etichetta grigio">' + esc(e.rassegna || e.etichetta || etichettaTipo(e.tipo)) + '</span></span>' +
      '<h3>' + esc(e.titolo) + '</h3>' +
    '</button></li>';
  }

  $$("[data-prossimi]").forEach(function (box) {
    if (!futuri.length) return;
    box.innerHTML = '<ul class="agenda">' + futuri.map(rigaAgenda).join("") + '</ul>';
  });
  $$("[data-ultimi]").forEach(function (ul) {
    ul.innerHTML = passati.slice(0, +ul.dataset.ultimi || 5).map(rigaAgenda).join("");
  });

  var archivio = $("[data-archivio]");
  if (archivio) {
    var conta = function (t) { return t === "tutti" ? passati.length : passati.filter(function (e) { return e.tipo === t; }).length; };
    var mostra = function (t) {
      var lista = t === "tutti" ? passati : passati.filter(function (e) { return e.tipo === t; });
      archivio.innerHTML = lista.map(rigaAgenda).join(""); /* archivio sempre a elenco, come il programma */
    };
    mostra("tutti");
    $$(".filtri button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$(".filtri button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        mostra(b.dataset.filtro);
      });
    });
  }

  /* Locandina a tutto schermo */
  var dialogo = $("dialog.lightbox");
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-evento]");
    if (!b || !dialogo) return;
    var e = registro[+b.dataset.evento];
    $("img", dialogo).src = e.locandina; $("img", dialogo).alt = "Locandina: " + e.titolo;
    $(".l-data", dialogo).textContent = lunga(e).replace(", ore ", " ✶ ore ");
    $("h3", dialogo).textContent = e.titolo;
    var info = [e.sottotitolo, e.rassegna ? "Rassegna " + e.rassegna : (e.etichetta || ""), e.ingresso].filter(Boolean);
    $(".l-info", dialogo).innerHTML = info.map(function (t) { return '<p class="riga-info">' + esc(t).replace(/tessera soci/i, function (m) { return '<span class="timbro">' + m + '</span>'; }) + '</p>'; }).join("");
    fotoEvento(e);
    dialogo.showModal(); dialogo.scrollTop = 0;
  });
  if (dialogo) {
    $(".chiudi", dialogo).addEventListener("click", function () { dialogo.close(); });
    dialogo.addEventListener("click", function (ev) { if (ev.target === dialogo) dialogo.close(); });
  }

  /* ---------- Foto grandi: al clic (o al tocco), con la didascalia sotto.
     Telefono: si scorre col dito, i puntini dicono a che punto si è.
     Computer: frecce a linee ai lati, o i tasti freccia.
     Servono alle gallerie delle pagine e alle foto sotto la locandina ---------- */
  var fd = null, pista = null, attuale = 0;

  /* ---------- Il tiratore: sbuca dal bordo dello schermo, afferra il bordo della foto, dà uno strattone e molla:
     la foto scivola via per inerzia mentre lui rientra. Segue il dito. Avanti esce da sinistra, indietro da destra ---------- */
  var fermo = 0, presaPronta = null, calma = window.matchMedia("(prefers-reduced-motion: reduce)");
  function liscio(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function tira(pos) {
    var svg = $(".tiratore", fd), W = pista.clientWidth, H = pista.clientHeight;
    if (Math.abs(pos - Math.round(pos)) < .004) fermo = Math.round(pos);
    if (pos > fermo + 1) fermo = Math.floor(pos);
    if (pos < fermo - 1) fermo = Math.ceil(pos);
    var f = Math.abs(pos - fermo), foto = pista.children[fermo], avanti = f < .004 && presaPronta ? presaPronta.verso > 0 : pos > fermo;
    if ((f < .004 && !presaPronta) || !foto || calma.matches) { svg.style.visibility = "hidden"; return; }
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    $(".figura", svg).setAttribute("transform", avanti ? "" : "translate(" + W + " 0) scale(-1 1)");

    var r = $("img", foto).getBoundingClientRect(), k = W < 760 ? .82 : 1.15;
    var cy = r.height > 40 ? r.top + r.height / 2 : H / 2, vicino = 95 * k;
    /* dov'era il bordo da afferrare: quello dalla sua parte o, se è troppo vicino (telefono), quello opposto */
    var bordo = (avanti ? r.left : W - r.right) + f * W;
    if (bordo < vicino + 120 * k) bordo = (avanti ? r.right : W - r.left) + f * W;
    var molla = Math.min(.5, (bordo - vicino) / W);                     /* quando lascia la presa */
    var tiro = Math.min(1, f / molla), via = liscio(molla, molla + .28, f);
    var presa = Math.max(presaPronta ? presaPronta.g : 0, liscio(0, .07, f));  /* allungo fino al bordo */
    var esce = presa * (1 - via);
    svg.style.visibility = esce > .01 ? "visible" : "hidden";
    var sx = (-95 + 130 * esce - 45 * liscio(0, 1, tiro) * (1 - via)) * k, sy = cy + 14 * k;   /* spalle: si butta indietro tirando */
    var tiene = presa > .97 && f <= molla, mano = bordo - Math.min(f, molla) * W;
    mano = sx + (mano - sx) * presa * (1 - via);
    var d = Math.max(0, mano - sx), piega = Math.max(0, 190 * k - d) * .5 + (tiene ? 0 : 16 * k);
    var P = function (x, y) { return x.toFixed(1) + "," + y.toFixed(1); };
    var braccio = function (y0, y1, g) {
      return "M" + P(sx, y0) + " C" + P(sx + d * .35, y0 + g) + " " + P(sx + d * .68, y1 + g * .8) + " " + P(mano, y1);
    };
    var m1 = cy - 46 * k, m2 = cy + 62 * k;
    var dita = function (y) {
      var a = tiene ? 8.5 : 15, l = (tiene ? 20 : 25) * k;
      return [-1, 0, 1].map(function (n) { return "M" + P(mano - 2, y + n * 6 * k) + " L" + P(mano + l - Math.abs(n) * 4, y + n * a * k); }).join(" ") +
        " M" + P(mano - 6, y + 4 * k) + " L" + P(mano + 4, y + 23 * k);
    };
    var corpo = "M" + P(-120 * k, sy + 190 * k) + " Q" + P(sx - 30 * k, sy + 90 * k) + " " + P(sx - 4 * k, sy + 6 * k) + " L" + P(sx + 2 * k, sy - 34 * k);
    var forme = { corpo: [corpo, 46], b1: [braccio(sy - 6 * k, m1, -piega), 27], b2: [braccio(sy + 14 * k, m2, piega), 27], d1: [dita(m1), 10], d2: [dita(m2), 10] };
    var tx = sx + (10 - 8 * tiro) * k, ty = sy - 62 * k;
    ["sotto", "sopra"].forEach(function (strato) {
      Object.keys(forme).forEach(function (n) {
        var e = $("." + strato + " ." + n, svg);
        e.setAttribute("d", forme[n][0]);
        e.setAttribute("stroke-width", forme[n][1] * k + (strato === "sotto" ? 11 * k : 0));
      });
      var t = $("." + strato + " .testa", svg);
      t.setAttribute("cx", tx); t.setAttribute("cy", ty); t.setAttribute("r", (strato === "sotto" ? 33.5 : 28) * k);
    });
    /* trattini: intorno alla testa nello sforzo, dietro le mani quando molla */
    var v = Math.floor(f * 20) % 2 * 5, raggi = "";
    if (f > .004) [-75, -40, -5].forEach(function (g) {
      var a = g * Math.PI / 180, r1 = (46 + v) * k, r2 = (62 + v) * k;
      raggi += "M" + P(tx + Math.cos(a) * r1, ty + Math.sin(a) * r1) + " L" + P(tx + Math.cos(a) * r2, ty + Math.sin(a) * r2) + " ";
    });
    if (f > molla) [m1 - 6 * k, (m1 + m2) / 2, m2 + 6 * k].forEach(function (y, n) { raggi += "M" + P(mano + (46 + n % 2 * 14) * k, y) + " l" + P(44 * k, 0) + " "; });
    $$(".raggi", svg).forEach(function (e, i) {
      e.setAttribute("d", raggi || "M0,0"); e.setAttribute("stroke-width", (i ? 6 : 13) * k);
      e.style.opacity = raggi ? esce : 0;
    });
  }

  function segnaFoto() {
    var n = pista.children.length;
    attuale = Math.max(0, Math.min(n - 1, Math.round(pista.scrollLeft / (pista.clientWidth || 1))));
    /* puntini: quello rosso resta al centro e gli altri scorrono con la foto (seguono il dito);
       se ne vedono tre, più due piccoli e sbiaditi ai margini */
    var pos = pista.scrollLeft / (pista.clientWidth || 1);
    $$(".foto-punti i", fd).forEach(function (p, k) {
      var v = k - pos, d = Math.abs(v), scala = d < 1 ? 1.4 - d * .4 : Math.max(0, 1 - (d - 1) * .45);
      p.style.transform = "translateX(" + v * 15 + "px) scale(" + scala + ")";
      p.style.opacity = d < 1 ? 1 - d * .65 : Math.max(0, .35 - (d - 1) * .18);
      p.style.visibility = d < 2.6 ? "visible" : "hidden";
      p.classList.toggle("attivo", k === attuale);
    });
    [attuale - 1, attuale + 1].forEach(function (k) { if (pista.children[k]) $("img", pista.children[k]).loading = "eager"; });
    tira(pos);
    $(".foto-indietro", fd).hidden = attuale === 0;
    $(".foto-avanti", fd).hidden = attuale === n - 1;
  }
  /* con le frecce: prima lui si allunga e afferra il bordo, poi lo strattone e la foto scivola fino a fermarsi */
  var corsa = 0;
  function vaiFoto(i, subito) {
    i = Math.max(0, Math.min(pista.children.length - 1, i));
    cancelAnimationFrame(corsa); presaPronta = null;
    var L = pista.clientWidth, da = pista.scrollLeft, a = i * L, inizio = null;
    if (subito || calma.matches || Math.abs(a - da) < 2) { pista.style.scrollSnapType = ""; pista.scrollLeft = a; return; }
    var attesa = Math.abs(da / L - Math.round(da / L)) < .01 ? 300 : 0;
    pista.style.scrollSnapType = "none";
    corsa = requestAnimationFrame(function passo(ora) {
      if (inizio === null) inizio = ora;
      var t = ora - inizio;
      presaPronta = { verso: a > da ? 1 : -1, g: attesa ? liscio(0, attesa * .85, t) : 1 };
      if (t < attesa) { segnaFoto(); corsa = requestAnimationFrame(passo); return; }
      t = Math.min(1, (t - attesa) / 950);
      var fatto = 1 - Math.pow(1 - Math.pow(t, 1.25), 3.2);
      if (fatto > .5) presaPronta = null;                               /* ha già mollato: non deve ricomparire all'arrivo */
      pista.scrollLeft = da + (a - da) * fatto;
      if (t < 1) { corsa = requestAnimationFrame(passo); return; }
      presaPronta = null; pista.style.scrollSnapType = ""; segnaFoto();
    });
  }
  function apriFoto(lista, i) {
    if (!fd) {
      var strati = '<path class="corpo"/><path class="b1"/><path class="b2"/><path class="d1"/><path class="d2"/><circle class="testa"/>';
      var TIRATORE = '<svg class="tiratore" aria-hidden="true"><g class="figura"><path class="raggi alone"/><path class="raggi"/><g class="sotto">' + strati + '</g><g class="sopra">' + strati + '</g></g></svg>';
      var punta = function (d) { return '<svg viewBox="0 0 40 100" aria-hidden="true"><polyline points="' + d + '"/></svg>'; };
      fd = document.createElement("dialog");
      fd.className = "lightbox lightbox-foto";
      fd.setAttribute("aria-label", "Foto");
      fd.innerHTML = '<button class="pulsante chiudi" type="button">Chiudi ✕</button>' +
        '<div class="foto-pista"></div>' + TIRATORE + '<div class="foto-punti" aria-hidden="true"></div>' +
        '<button class="foto-punta foto-indietro" type="button" aria-label="Foto precedente">' + punta("36,4 5,50 36,96") + '</button>' +
        '<button class="foto-punta foto-avanti" type="button" aria-label="Foto successiva">' + punta("4,4 35,50 4,96") + '</button>';
      document.body.appendChild(fd);
      pista = $(".foto-pista", fd);
      $(".chiudi", fd).addEventListener("click", function () { fd.close(); });
      $(".foto-indietro", fd).addEventListener("click", function () { vaiFoto(attuale - 1); });
      $(".foto-avanti", fd).addEventListener("click", function () { vaiFoto(attuale + 1); });
      fd.addEventListener("click", function (ev) { if (ev.target === fd || ev.target.closest("figure") && ev.target.tagName !== "IMG") fd.close(); });
      fd.addEventListener("keydown", function (ev) {
        if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
        ev.preventDefault();
        vaiFoto(Math.max(0, Math.min(pista.children.length - 1, attuale + (ev.key === "ArrowRight" ? 1 : -1))));
      });
      pista.addEventListener("scroll", function () { requestAnimationFrame(segnaFoto); }, { passive: true });
      window.addEventListener("resize", function () { if (fd.open) vaiFoto(attuale, true); });
    }
    pista.innerHTML = lista.map(function (f) {
      return '<figure><img src="' + esc(f.src) + '" alt="' + esc(f.alt) + '" loading="lazy">' + (f.testo ? '<figcaption>' + esc(f.testo) + '</figcaption>' : '') + '</figure>';
    }).join("");
    $(".foto-punti", fd).innerHTML = lista.length > 1 ? lista.map(function () { return "<i></i>"; }).join("") : "";
    if (!fd.open) fd.showModal();
    vaiFoto(i, true); fermo = i; segnaFoto();
  }
  function attivaFoto(figure) {
    var lista = figure.map(function (f) {
      var img = $("img", f), cap = $("figcaption", f);
      return { src: img.getAttribute("src"), alt: img.alt, testo: cap ? cap.textContent : (f.dataset.testo || "") };
    });
    figure.forEach(function (f, i) {
      f.tabIndex = 0; f.setAttribute("role", "button");
      f.addEventListener("click", function () { apriFoto(lista, i); });
      f.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); apriFoto(lista, i); } });
    });
  }
  attivaFoto($$(".galleria figure"));

  /* Sotto la locandina aperta: le foto di quella serata, se ci sono (campo "foto" in eventi.js) */
  function fotoEvento(e) {
    var vecchie = $(".lightbox-serata", dialogo); if (vecchie) vecchie.remove();
    if (!e.foto || !e.foto.length) return;
    var d = dataDi(e), testo = e.titolo + " ✶ " + d.getDate() + " " + MESI[d.getMonth()] + " " + d.getFullYear();
    $(".l-info", dialogo).insertAdjacentHTML("beforeend", '<p class="riga-info"><button type="button" class="vai-foto">Le foto ↓</button></p>');
    var box = document.createElement("section");
    box.className = "lightbox-serata"; box.setAttribute("aria-label", "Foto di " + e.titolo);
    box.innerHTML = e.foto.map(function (n, i) {
      return '<figure data-testo="' + esc(testo) + '"><img src="assets/img/eventi/' + esc(n) + '.jpg" alt="' + esc(e.titolo) + ', foto ' + (i + 1) + ' di ' + e.foto.length + '" loading="lazy"></figure>';
    }).join("") + '<p class="avviso-foto">✶ Sei in una foto e preferisci non comparire? Scrivici a <a href="mailto:info@opqcesate.it?subject=Rimozione%20foto">info@opqcesate.it</a> e la togliamo.</p>';
    dialogo.appendChild(box);
    attivaFoto($$("figure", box));
    $(".vai-foto", dialogo).addEventListener("click", function () { box.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  /* ---------- Schede della pagina eventi ---------- */
  var schede = $$("[data-scheda]");
  if (schede.length) {
    var attiva = function (nome, aggiornaUrl) {
      schede.forEach(function (b) {
        var si = b.dataset.scheda === nome;
        b.setAttribute("aria-selected", si ? "true" : "false");
        b.tabIndex = si ? 0 : -1;
        document.getElementById(b.dataset.scheda).hidden = !si;
      });
      if (aggiornaUrl && history.replaceState) history.replaceState(null, "", "#" + nome);
    };
    schede.forEach(function (b, i) {
      b.addEventListener("click", function () { attiva(b.dataset.scheda, true); });
      b.addEventListener("keydown", function (ev) {
        var d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        var n = schede[(i + d + schede.length) % schede.length]; n.focus(); attiva(n.dataset.scheda, true);
      });
    });
    var valide = schede.map(function (b) { return b.dataset.scheda; });
    var daHash = function (primaVolta) {
      var richiesta = location.hash.replace("#", "");
      var gruppo = richiesta && document.getElementById(richiesta);
      /* un gruppo di foto (es. #foto-sip-and-clay) apre la scheda Foto e ci porta sopra */
      if (gruppo && gruppo.closest("#foto") && richiesta !== "foto") {
        richiesta = "foto";
        var d = $("dialog.lightbox"); if (d && d.open) d.close();
        setTimeout(function () { gruppo.scrollIntoView({ block: "start" }); }, 50);
      }
      if (valide.indexOf(richiesta) >= 0) attiva(richiesta, false);
      else if (primaVolta) attiva("programma", false);
    };
    daHash(true);
    window.addEventListener("hashchange", function () { daHash(false); });
  }

  /* ---------- Statuto: apri/chiudi tutti ---------- */
  var apriTutti = $("[data-apri-tutti]");
  if (apriTutti) {
    apriTutti.addEventListener("click", function () {
      var art = $$(".statuto details");
      var apri = art.some(function (d) { return !d.open; });
      art.forEach(function (d) { d.open = apri; });
      apriTutti.textContent = apri ? "Chiudi tutti gli articoli" : "Apri tutti gli articoli";
    });
  }

  /* ---------- Sezioni apribili: un link diretto (#sezione) apre la sezione giusta ---------- */
  function apriDaHash() {
    var id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
    var el = document.getElementById(id); if (!el) return;
    var d = el.closest("details.apribile");
    if (d && !d.open) { d.open = true; }
    if (d) setTimeout(function () { el.scrollIntoView({ block: "start" }); }, 30);
  }
  apriDaHash();
  window.addEventListener("hashchange", apriDaHash);
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function () { if (a.getAttribute("href") === location.hash) apriDaHash(); });
  });

  /* ---------- Mappa di Google: si carica solo su richiesta (niente cookie prima del clic) ---------- */
  $$("[data-carica-mappa]").forEach(function (b) {
    b.addEventListener("click", function () {
      var box = b.closest("[data-mappa]");
      var f = document.createElement("iframe");
      f.title = "Mappa: OPQ, Via dei Martiri 10, Cesate"; f.src = box.getAttribute("data-mappa");
      box.innerHTML = ""; box.appendChild(f); box.classList.remove("mappa-consenso");
    });
  });

  /* ---------- Eventi per Google (schema.org Event), dalla stessa lista di eventi.js ---------- */
  (function () {
    var lista = window.EVENTI_OPQ; if (!lista || !lista.length) return;
    var SITO = "https://www.opqcesate.it/";
    function fuso(d) { /* ora legale italiana: dall'ultima domenica di marzo all'ultima di ottobre */
      var y = +d.slice(0, 4), m = +d.slice(5, 7), g = +d.slice(8, 10);
      function ultimaDom(mese) { var x = new Date(Date.UTC(y, mese, 0)); return x.getUTCDate() - x.getUTCDay(); }
      var estate = (m > 3 && m < 10) || (m === 3 && g >= ultimaDom(3)) || (m === 10 && g < ultimaDom(10));
      return estate ? "+02:00" : "+01:00";
    }
    var luogo = { "@type": "Place", "name": "OPQ Opificio Culturale", "address": { "@type": "PostalAddress",
      "streetAddress": "Via dei Martiri 10", "postalCode": "20031", "addressLocality": "Cesate", "addressRegion": "MI", "addressCountry": "IT" } };
    var dati = lista.map(function (e) {
      var ev = { "@type": "Event", "name": e.titolo, "startDate": e.data + "T" + (e.ora || "21:00") + ":00" + fuso(e.data),
        "eventStatus": "https://schema.org/EventScheduled", "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "location": luogo, "organizer": { "@type": "Organization", "name": "OPQ Opificio Culturale", "url": SITO },
        "description": [e.sottotitolo, e.rassegna, e.ingresso].filter(Boolean).join(". ") };
      if (e.locandina) ev.image = [SITO + e.locandina.replace(/^\//, "")];
      return ev;
    });
    var tag = document.createElement("script"); tag.type = "application/ld+json";
    tag.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": dati });
    document.head.appendChild(tag);
  })();

  /* Comparsa morbida */
  if ("IntersectionObserver" in window) {
    var oss = new IntersectionObserver(function (voci) {
      voci.forEach(function (v) { if (v.isIntersecting) { v.target.classList.add("visibile"); oss.unobserve(v.target); } });
    }, { rootMargin: "0px 0px -10% 0px" });
    $$(".rivela").forEach(function (el) { oss.observe(el); });
  } else { $$(".rivela").forEach(function (el) { el.classList.add("visibile"); }); }

  $$("[data-anno]").forEach(function (n) { n.textContent = new Date().getFullYear(); });
})();
