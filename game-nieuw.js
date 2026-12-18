/* Nieuwe spellen (allemaal testmodus): Dichtst bij, Kluisroof, Bieden met Bluf, Katapult-duel, De Verkeerde Dirigent.
   Hangt aan GameExtra: dezelfde init/view/invoer/update/draw als de andere extra spellen. update() draait op vaste stapjes van 1/60 s. */
(function () {
  "use strict";
  const C = window.GameContent, K = C.KLUIS, KT = C.KAT;
  const NIVEAU = { makkelijk: 0, normaal: 1, moeilijk: 2 };
  const kans = a => a[Math.random() * a.length | 0];
  const besten = (c, f) => { const top = Math.max(...c.deel.map(f)); return c.deel.filter(p => f(p) === top); };
  const TICK = 1000 / 60;

  /* Onthoudt welke vragen/kaarten/plattegronden de laatste keren aan bod kwamen (alleen op het grote scherm). */
  const Geheugen = {
    lees(sleutel) { try { const w = JSON.parse(localStorage.getItem("spelkamer:" + sleutel)); return Array.isArray(w) ? w : []; } catch (e) { return []; } },
    schrijf(sleutel, lijst) { try { localStorage.setItem("spelkamer:" + sleutel, JSON.stringify(lijst)); } catch (e) {} }
  };
  const kiesNieuw = (sleutel, ids, aantal, bewaar) => {
    const recent = Geheugen.lees(sleutel), gekozen = C.kiesVers(ids, recent, aantal);
    Geheugen.schrijf(sleutel, C.onthoud(recent, gekozen, bewaar)); return gekozen;
  };

  const SPELLEN = {
    schatting: { naam: "Dichtst bij", duur: 0, min: 2, kleur: "#0f766e", uitleg: "Schat het getal. Wie er het dichtst bij zit, wint." },
    kluis: { naam: "Kluisroof", actie: "SPURT", duur: 0, min: 2, max: 8, kleur: "#374151", uitleg: "Samen de kluis kraken: één loopt, de rest ziet de gevaren." },
    bluf: { naam: "Bieden met Bluf", duur: 0, min: 2, kleur: "#9d174d", uitleg: "Bied geheim op een half bedekte kaart. Beloning of valstrik?" },
    katduel: { naam: "Katapult-duel", duur: 0, min: 2, max: 8, kleur: "#b45309", uitleg: "Schiet de eilanden van de anderen kapot. Let op de wind!" },
    dirigent: { naam: "De Verkeerde Dirigent", duur: 0, min: 2, kleur: "#4338ca", uitleg: "Eén speler volgt het ritme, de rest saboteert hem." }
  };
  const STAPPEN = {
    schatting: ["Op het grote scherm staat een schattingsvraag. Niemand hoeft het exacte antwoord te weten.", "Typ op je gsm een getal in. Je mag je antwoord nog aanpassen tot de tijd om is.", "Wie er het dichtst bij zit krijgt de meeste punten. Precies raak geeft een bonus. Er zijn 5 vragen."],
    kluis: ["Eén speler is de loper en stuurt met de joystick. De anderen krijgen elk een ander stukje informatie op hun gsm.", "Laserstralen, camera's en bewakers zijn bijna onzichtbaar op het grote scherm. Roep wat jullie zien!", "Raak je een laser, bewaker of camera, dan gaat het alarm. Bij te veel alarmen mislukt de overval. Haal 2 van de 3 kluizen."],
    bluf: ["Op het grote scherm ligt een half bedekte kaart: een beloning of een valstrik. Je start met 10 punten.", "Je krijgt geheime hints die allemaal kloppen. Bied tegelijk met de anderen met je eigen punten.", "De hoogste inzet wint de kaart, maar kijk goed naar de regel: soms wil je juist níét winnen. Gelijke inzet = niemand wint."],
    katduel: ["Elke speler heeft een eilandje met een poppetje. Sleep op je gsm naar achteren om te richten.", "Laat los om te schieten. De wind en bewegende obstakels sturen je schot af. Elk derde schot is een kettingschot.", "Sla stukken uit de eilanden van de anderen. Valt je poppetje, dan ben je eruit. De laatste overlevende wint."],
    dirigent: ["Om de beurt moet één speler het ritme volgen: tik de pijlen als ze de lijn raken.", "Alle anderen krijgen een sabotageknop met een korte wachttijd. Hou de volger uit zijn ritme!", "De volger scoort met raak tikken, de saboteurs scoren als de volger mist terwijl hun sabotage actief is."]
  };

  const omloop = (c, tekst, breed, groot) => {
    c.g.font = "700 " + groot + "px Fredoka, sans-serif";
    const regels = []; let huidig = "";
    for (const woord of String(tekst).split(" ")) {
      const probeer = huidig ? huidig + " " + woord : woord;
      if (c.g.measureText(probeer).width > breed && huidig) { regels.push(huidig); huidig = woord; } else huidig = probeer;
    }
    if (huidig) regels.push(huidig);
    return regels;
  };
  const tekstBlok = (c, tekst, x, y, breed, groot, kleur = "#fff", regelhoogte = 1.2) => {
    const r = omloop(c, tekst, breed, groot);
    r.forEach((regel, i) => c.tekst(regel, x, y + i * groot * regelhoogte, groot, kleur));
    return r.length * groot * regelhoogte;
  };

  /* Gegevens die het grote scherm rechtstreeks naar de gsm stuurt (positie van de loper e.d.). */
  const LIVE = {};

  /* =================================================================
     1. DICHTST BIJ
     ================================================================= */
  const schatting = {
    init(S, c) {
      S.rondes = 5;
      const ids = kiesNieuw("schatting", C.SCHATTING.map(v => v.id), S.rondes, 70);
      S.vragen = ids.map(id => C.SCHATTING.find(v => v.id === id));
      S.nr = -1; S.fase = "nieuw"; S.gok = new Map();
      c.deel.forEach(p => { p.buit = 0; });
    },
    view(S, p) {
      if (S.fase !== "vraag") return { type: "kijk", tekst: S.fase === "onthul" ? "Kijk naar het grote scherm voor het antwoord!" : "Volgende vraag komt eraan..." };
      const v = S.vragen[S.nr], g = S.gok.get(p);
      return { type: "schat", nr: S.nr + 1, van: S.rondes, vraag: v.vraag, eenheid: v.eenheid, gedaan: !!g, tekst: g ? g.tekst : "" };
    },
    invoer(S, p, d, c) {
      if (S.fase !== "vraag" || typeof d.gok !== "string") return;
      const waarde = C.parseGetal(d.gok.slice(0, 20));
      if (waarde == null) return;
      S.gok.set(p, { waarde, tekst: d.gok.slice(0, 20) }); c.piep(650, 0.1, "triangle", 0.1); c.meld();
    },
    update(S, t, c) {
      if (S.fase === "nieuw") {
        S.nr++;
        if (S.nr >= S.rondes) return c.klaar(besten(c, p => p.buit));
        S.fase = "vraag"; S.van = t; S.tot = t + 30000; S.gok = new Map(); S.allemaal = 0;
        c.deel.forEach(p => { if (p.bot) p.botTijd = t + 2500 + Math.random() * 9000; });
        return c.meld();
      }
      if (S.fase === "vraag") {
        const v = S.vragen[S.nr];
        for (const p of c.deel) if (p.bot && !S.gok.has(p) && t > p.botTijd) { const w = C.botGok(v.antwoord, c.niveau); S.gok.set(p, { waarde: w, tekst: String(w) }); }
        const iedereen = c.deel.every(p => S.gok.has(p));
        if (iedereen && !S.allemaal) { S.allemaal = t; S.tot = Math.min(S.tot, t + 3500); }
        if (t < S.tot) return;
        const uitslag = C.rangschik(c.deel.map(p => ({ id: p.id, waarde: S.gok.has(p) ? S.gok.get(p).waarde : null })), v.antwoord);
        S.uitslag = uitslag.map(u => ({ ...u, p: c.deel.find(p => p.id === u.id) }));
        S.uitslag.forEach(u => { u.p.buit += u.punten; });
        S.fase = "onthul"; S.sinds = t; S.tot = t + 11000; c.piep(880, 0.4, "triangle", 0.15);
        return c.meld();
      }
      if (t > S.tot) S.fase = "nieuw";
    },
    draw(S, t, c) {
      const { W, H, g } = c;
      g.fillStyle = "#0f766e"; g.fillRect(0, 0, W, H);
      if (S.nr < 0) return;
      const v = S.vragen[S.nr];
      c.tekst("Vraag " + (S.nr + 1) + " / " + S.rondes + "  ·  " + v.cat, W / 2, 105, 38, "#ffd93d");
      if (S.fase === "vraag") {
        const hoogte = tekstBlok(c, v.vraag, W / 2, 250, 1350, 78);
        c.tekst("Schat het! Typ een getal op je gsm" + (v.eenheid ? " (in " + v.eenheid + ")" : ""), W / 2, 250 + hoogte + 40, 38, "#fff");
        const rest = Math.max(0, (S.tot - t) / 1000);
        c.balk(W / 2 - 400, 700, 800, Math.min(1, rest / 30), rest < 8 ? "#e63946" : "#2a9d4b");
        c.tekst(Math.ceil(rest) + " s", W / 2, 765, 40);
        c.deel.forEach((p, i) => c.tekst((S.gok.has(p) ? "✅ " : "⏳ ") + c.nm(p), 40 + (i % 5) * 310, 830 + Math.floor(i / 5) * 40, c.deel.length > 10 ? 24 : 28, p.kleur, true, 290));
        return;
      }
      tekstBlok(c, v.vraag, W / 2, 175, 1350, 44, "#fff");
      c.tekst("Antwoord: " + C.formatAntwoord(v), W / 2, 290, 84, "#ffd93d");
      if (v.toelichting) c.tekst(v.toelichting, W / 2, 360, 30);
      // schaal met alle gokken
      const lijst = S.uitslag.filter(u => u.waarde != null), nodig = Math.max(1, Math.ceil(lijst.length * 0.7));
      const bereik = Math.max(1e-9, ...lijst.slice(0, nodig).map(u => u.afstand)) * 1.25, x0 = 160, x1 = W - 160, y = 470;
      c.lijn(x0, y, x1, y, 10, "#fff");
      const naarX = w => x0 + (x1 - x0) * C.klem((w - (v.antwoord - bereik)) / (2 * bereik), 0, 1);
      c.bol(naarX(v.antwoord), y, 22, "#ffd93d"); c.tekst("🎯", naarX(v.antwoord), y, 30);
      const zichtbaar = Math.min(lijst.length, Math.floor((t - S.sinds) / 400) + 1);
      lijst.slice(0, zichtbaar).forEach((u, i) => { const x = naarX(u.waarde), boven = i % 2 ? 1 : -1; c.bol(x, y, 14, u.p.kleur); c.tekst(u.p.avatar || "•", x, y + boven * 52, 34); });
      // ranglijst
      const rijen = S.uitslag, kolommen = rijen.length > 8 ? 2 : 1, perKolom = Math.ceil(rijen.length / kolommen);
      rijen.forEach((u, i) => {
        const kol = Math.floor(i / perKolom), x = kolommen === 1 ? W / 2 - 520 : 130 + kol * 780, yy = 560 + (i % perKolom) * (rijen.length > 8 ? 36 : 44);
        if (i >= zichtbaar && t - S.sinds < 9000) return;
        const tekst = u.waarde == null ? "geen antwoord" : C.formatGetal(u.waarde, v.eenheid !== "jaar") + (v.eenheid ? " " + v.eenheid : "");
        c.tekst((u.plaats === 1 ? "👑 " : "") + c.nm(u.p), x, yy, 28, u.p.kleur, true, 330);
        c.tekst(tekst, x + 350, yy, 26, "#fff", true, 300);
        c.tekst(u.punten ? "+" + u.punten : "", x + 680, yy, 28, "#7cff9a", true);
      });
    }
  };

  /* =================================================================
     2. KLUISROOF / LASERVELD
     ================================================================= */
  const KLUIS_RONDES = 3;
  const LAAG = { laser: { naam: "LASERS", emoji: "🔴", kleur: "#ff4d6d" }, camera: { naam: "CAMERA'S", emoji: "📹", kleur: "#ffd93d" }, wacht: { naam: "BEWAKERS", emoji: "👮", kleur: "#5cc8ff" }, combo: { naam: "LASERS + CAMERA'S", emoji: "👀", kleur: "#ffd93d" } };

  /* Tekent de plattegrond; wordt gebruikt door het grote scherm (alleen tijdens een scan) en door de gsm's. */
  function tekenKluisKaart(g, lv, o) {
    const s = o.s, CEL = K.CEL;
    g.save(); g.translate(o.ox, o.oy); g.scale(s, s);
    g.fillStyle = "#151b29"; g.fillRect(0, 0, lv.B * CEL, lv.R * CEL);
    for (let r = 0; r < lv.R; r++) for (let cc = 0; cc < lv.B; cc++) {
      if (lv.rijen[r][cc] === "#") { g.fillStyle = "#475269"; g.fillRect(cc * CEL, r * CEL, CEL, CEL); g.fillStyle = "#5a6784"; g.fillRect(cc * CEL, r * CEL, CEL, 8); }
    }
    g.fillStyle = "#2a9d4b66"; g.fillRect(lv.start.c * CEL, lv.start.r * CEL, CEL, CEL);
    g.fillStyle = "#ffd93d44"; g.fillRect(lv.kluis.c * CEL, lv.kluis.r * CEL, CEL, CEL);
    g.font = "700 " + CEL * 0.6 + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    g.fillText("💰", (lv.kluis.c + 0.5) * CEL, (lv.kluis.r + 0.55) * CEL);
    const inDeel = cc => o.van == null || (cc >= o.van && cc <= o.tot);
    if (o.lagen) {
      const T = o.T;
      if (o.lagen.laser) for (const l of lv.lasers) {
        const cellen = l.o === "h" ? [l.van, l.tot] : [l.lijn, l.lijn];
        if (!(l.o === "h" ? l.tot >= (o.van ?? 0) && l.van <= (o.tot ?? 99) : inDeel(l.lijn))) continue;
        const x1 = (l.o === "h" ? l.van : l.lijn) * CEL, y1 = (l.o === "h" ? l.lijn : l.van) * CEL, lang = (l.tot - l.van + 1) * CEL;
        const aan = C.laserAan(l, T); void cellen;
        if (l.o === "h") { g.fillStyle = aan ? "#ff2d4a" : "#ff2d4a33"; g.fillRect(x1, y1 + CEL / 2 - (aan ? 6 : 3), lang, aan ? 12 : 6); }
        else { g.fillStyle = aan ? "#ff2d4a" : "#ff2d4a33"; g.fillRect(x1 + CEL / 2 - (aan ? 6 : 3), y1, aan ? 12 : 6, lang); }
        if (aan) { g.fillStyle = "#ff2d4a55"; if (l.o === "h") g.fillRect(x1, y1 + CEL / 2 - 24, lang, 48); else g.fillRect(x1 + CEL / 2 - 24, y1, 48, lang); }
      }
      if (o.lagen.camera) for (const cam of lv.camera) {
        if (!inDeel(cam.c)) continue;
        const [cx, cy] = C.celMidden(cam.c, cam.r), h = C.camHoek(cam, T);
        g.fillStyle = "#ffd93d40"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, cam.bereik, h - cam.halfhoek, h + cam.halfhoek); g.closePath(); g.fill();
        g.strokeStyle = "#ffd93d"; g.lineWidth = 3; g.stroke();
        g.fillStyle = "#fff"; g.font = "700 " + CEL * 0.5 + "px sans-serif"; g.fillText("📹", cx, cy);
      }
      if (o.lagen.wacht) for (const w of lv.wachten) {
        const p = C.wachtPositie(w, T); if (!inDeel(Math.floor(p.x / CEL))) continue;
        g.fillStyle = "#5cc8ff66"; g.beginPath(); g.arc(p.x, p.y, CEL * 0.42, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.font = "700 " + CEL * 0.5 + "px sans-serif"; g.fillText("👮", p.x, p.y);
      }
    }
    if (o.van != null && (o.van > 0 || o.tot < lv.B - 1)) {
      g.fillStyle = "#0009"; g.fillRect(0, 0, o.van * CEL, lv.R * CEL); g.fillRect((o.tot + 1) * CEL, 0, (lv.B - o.tot - 1) * CEL, lv.R * CEL);
    }
    if (o.loper) {
      g.beginPath(); g.arc(o.loper.x, o.loper.y, K.LOPER_R + 3, 0, 7); g.fillStyle = o.loper.kleur || "#fff"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#111"; g.stroke();
    }
    g.restore();
  }
  const kluisNaarScherm = (x, y) => [K.X0 + x, K.Y0 + y];

  const kluis = {
    init(S, c) {
      const mensen = c.deel.filter(p => !p.bot);
      S.loper = kans(mensen);
      const kijkers = [...c.deel.filter(p => p !== S.loper && !p.bot), ...c.deel.filter(p => p.bot)];
      S.kijkers = new Map(C.verdeelKijkers(kijkers.length).map((r, i) => [kijkers[i], r]));
      S.rollen = C.rollenVoor(kijkers.length);
      S.layouts = kiesNieuw("kluis", C.PLATTEGRONDEN.map(l => l.id), KLUIS_RONDES, 5);
      S.ronde = -1; S.succes = 0; S.fase = "nieuw"; S.tick = 0; S.lv = null;
      c.deel.forEach(p => { p.buit = 0; });
    },
    kijkerData(S, p) {
      const r = S.kijkers.get(p), lv = S.lv;
      const data = { rijen: lv.rijen, B: lv.B, R: lv.R, start: lv.start, kluis: lv.kluis, tijd: lv.tijd, naam: lv.naam, ronde: S.ronde + 1, soort: r.soort, van: r.van, tot: r.tot, lasers: [], camera: [], wachten: [] };
      if (r.soort === "laser" || r.soort === "combo") data.lasers = lv.lasers;
      if (r.soort === "camera" || r.soort === "combo") data.camera = lv.camera;
      if (r.soort === "wacht") data.wachten = lv.wachten.map(w => ({ id: w.id, pad: w.pad, totaal: w.totaal, snelheid: w.snelheid }));
      return data;
    },
    view(S, p) {
      if (S.fase === "nieuw" || !S.lv) return { type: "kijk", tekst: "De volgende kluis wordt voorbereid..." };
      if (p === S.loper) return { type: "stick", kluis: true, ronde: S.ronde + 1 };
      if (S.kijkers.has(p)) return { type: "kluisKijker", kaart: this.kijkerData(S, p) };
      return { type: "kijk", tekst: "Kijk naar het grote scherm!" };
    },
    invoer(S, p, d) {
      if (p === S.loper && d.a && S.fase === "speel" && S.tick >= (S.sprintCd || 0)) { S.sprintTot = S.tick + 36; S.sprintCd = S.tick + 150; }
    },
    nieuweRonde(S, t, c) {
      S.ronde++;
      if (S.ronde >= KLUIS_RONDES) return S.succes >= 2 ? c.klaar(c.deel, "🏆 KLUIS GEKRAAKT! Jullie zijn rijk!") : c.klaar([], "🚨 GEPAKT! De kluis blijft dicht");
      S.lv = C.maakLevel({ niveau: c.niveau, ronde: S.ronde, rollen: S.rollen, layout: S.layouts[S.ronde] });
      const [sx, sy] = C.celMidden(S.lv.start.c, S.lv.start.r);
      Object.assign(S, { x: sx, y: sy, tick: 0, alarmen: 0, cam: 0, bevroren: 0, sprintTot: 0, sprintCd: 0, flitsTot: 0, flitsT: 0, laatsteScan: 0, fase: "intro", tot: t + 5000, alarmTot: 0, botCheck: 0 });
      c.meld();
    },
    alarm(S, c, reden) {
      S.alarmen++; S.bevroren = S.tick + 80; S.cam = 0; S.alarmTot = S.tick + 40;
      const [sx, sy] = C.celMidden(S.lv.start.c, S.lv.start.r); S.x = sx; S.y = sy;
      c.trilling(18); c.piep(120, 0.6, "sawtooth", 0.18);
      c.roep(reden === "camera" ? "📹 GEZIEN!" : reden === "wacht" ? "👮 GEPAKT!" : "🚨 LASER!", ...kluisNaarScherm(S.x + 150, S.y + 60), "#ff5252", 70);
    },
    beweeg(S, p) {
      const lv = S.lv;
      let jx = p.jx || 0, jy = p.jy || 0; const l = Math.hypot(jx, jy); if (l > 1) { jx /= l; jy /= l; }
      const v = K.SNELHEID * (S.tick < S.sprintTot ? 1.7 : 1);
      const bots = (x, y) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => C.isMuur(lv.rijen, Math.floor((x + a * K.LOPER_R) / K.CEL), Math.floor((y + b * K.LOPER_R) / K.CEL)));
      const nx = S.x + jx * v; if (!bots(nx, S.y)) S.x = nx;
      const ny = S.y + jy * v; if (!bots(S.x, ny)) S.y = ny;
    },
    botKijkers(S, c) {
      if (S.tick < S.botCheck) return; S.botCheck = S.tick + 48;
      const T = S.tick * TICK, lv = S.lv, kans0 = [0.4, 0.65, 0.85][NIVEAU[c.niveau]];
      for (const [p, r] of S.kijkers) {
        if (!p.bot || Math.random() > kans0) continue;
        const dichtbij = (x, y) => Math.hypot(x - S.x, y - S.y) < K.CEL * 2.3;
        const lasers = r.soort === "laser" || r.soort === "combo" ? lv.lasers.filter(l => { const [mx, my] = C.celMidden(l.o === "h" ? (l.van + l.tot) / 2 - 0.5 : l.lijn, l.o === "h" ? l.lijn : (l.van + l.tot) / 2 - 0.5); return dichtbij(mx, my) || (l.o === "h" ? Math.abs(S.y - (l.lijn + 0.5) * K.CEL) < K.CEL * 2 && S.x > l.van * K.CEL - K.CEL && S.x < (l.tot + 2) * K.CEL : Math.abs(S.x - (l.lijn + 0.5) * K.CEL) < K.CEL * 2 && S.y > l.van * K.CEL - K.CEL && S.y < (l.tot + 2) * K.CEL); }) : [];
        const nabij = lasers[0];
        if (nabij) c.roep(C.laserAan(nabij, T + 300) ? "🤖 WACHT!" : "🤖 NU DOOR!", ...kluisNaarScherm(S.x, S.y - 60), "#9bd1ff", 44);
        else if ((r.soort === "camera" || r.soort === "combo") && lv.camera.some(cam => C.cameraZietPunt(lv, cam, T + 400, S.x, S.y, 0.15))) c.roep("🤖 CAMERA!", ...kluisNaarScherm(S.x, S.y - 60), "#ffd93d", 44);
        else if (r.soort === "wacht" && lv.wachten.some(w => { const q = C.wachtPositie(w, T); return Math.hypot(q.x - S.x, q.y - S.y) < K.CEL * 2.2; })) c.roep("🤖 BEWAKER!", ...kluisNaarScherm(S.x, S.y - 60), "#5cc8ff", 44);
      }
    },
    zendLive(S, c) {
      if (S.tick % 5) return;
      const pakket = { k: "kluis", ronde: S.ronde, T: S.tick * TICK, x: S.x, y: S.y, al: S.alarmen, max: S.lv.alarmenMax, bev: S.tick < S.bevroren, rest: Math.max(0, S.lv.tijd - S.tick / 60) };
      for (const p of S.kijkers.keys()) if (!p.bot) c.stuur(p, pakket);
      if (!S.loper.bot) c.stuur(S.loper, { k: "kluisLoper", al: S.alarmen, max: S.lv.alarmenMax, rest: pakket.rest });
    },
    update(S, t, c) {
      if (S.fase === "nieuw") return this.nieuweRonde(S, t, c);
      if (S.fase === "intro") { if (t > S.tot) { S.fase = "speel"; S.tick = 0; c.meld(); } return; }
      if (S.fase === "open" || S.fase === "mislukt") { if (t > S.tot) { S.fase = "nieuw"; c.meld(); } return; }
      const lv = S.lv; S.tick++;
      const T = S.tick * TICK;
      if (S.tick >= S.bevroren) this.beweeg(S, S.loper);
      if (T - S.laatsteScan >= lv.scan) { S.laatsteScan = T; S.flitsTot = S.tick + 40; S.flitsT = T; c.piep(1200, 0.12, "triangle", 0.08); }
      if (S.tick >= S.bevroren) {
        const gevaar = C.gevaarOp(lv, T, S.x, S.y);
        if (gevaar) this.alarm(S, c, gevaar);
        else if (C.cameraGevaar(lv, T, S.x, S.y)) { S.cam += 1 / (0.55 * 60); if (S.cam >= 1) this.alarm(S, c, "camera"); }
        else S.cam = Math.max(0, S.cam - 1 / (1.2 * 60));
      }
      this.botKijkers(S, c); this.zendLive(S, c);
      if (S.alarmen >= lv.alarmenMax) { S.fase = "mislukt"; S.tot = t + 4000; c.piep(100, 0.8, "sawtooth", 0.2); return c.meld(); }
      const [kx, ky] = C.celMidden(lv.kluis.c, lv.kluis.r);
      if (Math.hypot(S.x - kx, S.y - ky) < K.CEL * 0.45) {
        S.succes++; S.fase = "open"; S.tot = t + 3500;
        c.deel.forEach(p => { p.buit += 3 + (lv.alarmenMax - S.alarmen); });
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => c.piep(f, 0.25, "triangle", 0.15), i * 120));
        return c.meld();
      }
      if (T > lv.tijd * 1000) { S.fase = "mislukt"; S.tot = t + 4000; c.piep(100, 0.8, "sawtooth", 0.2); c.meld(); }
    },
    draw(S, t, c) {
      const { W, H, g } = c;
      g.fillStyle = "#0b0f19"; g.fillRect(0, 0, W, H);
      if (!S.lv) return;
      const lv = S.lv, flits = S.fase === "speel" && S.tick < S.flitsTot, lagen = flits || S.fase === "open" || S.fase === "mislukt" ? { laser: true, camera: true, wacht: true } : null;
      const rood = S.fase === "speel" && S.tick < S.alarmTot && Math.floor(S.tick / 5) % 2 === 0;
      tekenKluisKaart(g, lv, { s: 1, ox: K.X0, oy: K.Y0, T: flits ? S.flitsT : S.tick * TICK, lagen, loper: null });
      if (rood) { g.fillStyle = "#ff000033"; g.fillRect(0, 0, W, H); }
      if (flits) c.tekst("📡 BEVEILIGINGSSCAN", W / 2, K.Y0 + 36, 44, "#ffd93d");
      if (S.fase !== "intro") { const [lx, ly] = kluisNaarScherm(S.x, S.y); c.bol(lx, ly, K.LOPER_R + 4, S.loper.kleur); c.tekst(S.loper.avatar || "", lx, ly - 34, 36); if (S.cam > 0.02) c.balk(lx - 40, ly + 24, 80, Math.min(1, S.cam), "#ffd93d"); }
      else { const [lx, ly] = kluisNaarScherm(S.x, S.y); c.bol(lx, ly, K.LOPER_R + 4, S.loper.kleur); }
      // kop
      c.tekst("Kluis " + (S.ronde + 1) + "/" + KLUIS_RONDES + ": " + lv.naam, 20, 30, 32, "#fff", true);
      const rest = Math.max(0, lv.tijd - (S.fase === "speel" || S.fase === "open" || S.fase === "mislukt" ? S.tick / 60 : 0));
      c.balk(W / 2 - 200, 14, 400, rest / lv.tijd, rest < 15 ? "#e63946" : "#2a9d4b"); c.tekst(Math.ceil(rest) + " s", W / 2 + 270, 28, 34);
      c.tekst("🚨".repeat(Math.max(0, lv.alarmenMax - (S.alarmen || 0))) + "·".repeat(S.alarmen || 0), W - 160, 30, 34);
      const onderlijn = "🏃 " + c.nm(S.loper) + "   " + [...S.kijkers].map(([p, r]) => LAAG[r.soort].emoji + " " + c.nm(p)).join("   ");
      c.tekst(onderlijn, W / 2, H - 22, 26, "#cbd5e1", false, W - 60);
      if (S.fase === "intro") {
        c.kaart(W / 2 - 520, 250, 1040, 400, "#1e293b");
        c.tekst("🔐 Kluisroof: " + lv.naam, W / 2, 310, 60, "#ffd93d");
        c.tekst("🏃 " + c.nm(S.loper) + " is de LOPER (joystick)", W / 2, 385, 36, S.loper.kleur);
        [...S.kijkers].slice(0, 7).forEach(([p, r], i) => c.tekst(LAAG[r.soort].emoji + " " + c.nm(p) + " ziet " + LAAG[r.soort].naam.toLowerCase() + (r.tot - r.van < 15 ? " (kolom " + (r.van + 1) + "–" + (r.tot + 1) + ")" : ""), W / 2, 435 + i * 34, 28, p.kleur, false, 980));
        c.tekst("Roep naar elkaar wat jullie op je gsm zien!", W / 2, 640, 30);
      }
      if (S.fase === "open") c.tekst("💰 KLUIS OPEN!", W / 2, H / 2, 130, "#ffd93d");
      if (S.fase === "mislukt") c.tekst(S.alarmen >= lv.alarmenMax ? "🚨 TE VEEL ALARMEN" : "⏱ TIJD OP", W / 2, H / 2, 110, "#ff7a7a");
    }
  };

  /* =================================================================
     3. BIEDEN MET BLUF
     ================================================================= */
  const bluf = {
    init(S, c) {
      const ids = kiesNieuw("bluf", C.KAARTEN.map(k => k.id), C.BLUF_RONDES, 20);
      S.kaarten = ids.map(id => C.KAARTEN.find(k => k.id === id));
      S.stack = new Map(c.deel.map(p => [p, C.BLUF_START])); S.nr = -1; S.fase = "nieuw"; S.inzet = new Map();
      c.deel.forEach(p => { p.buit = C.BLUF_START; });
    },
    view(S, p) {
      if (S.fase === "bied") return { type: "bluf", nr: S.nr + 1, van: C.BLUF_RONDES, stack: S.stack.get(p), hints: S.hintsVan.get(p).map(h => h.tekst), patroon: C.naamPatroon(S.kaart.naam), gedaan: S.inzet.has(p), inzet: S.inzet.get(p) ?? 0 };
      if (S.fase === "onthul") return { type: "kijk", tekst: S.kaart.emoji + " " + S.kaart.naam + " · jij bood " + (S.geboden.get(p) ?? 0) + " · nu heb je " + S.stack.get(p) + " punten" };
      return { type: "kijk", tekst: "Volgende kaart..." };
    },
    invoer(S, p, d, c) {
      if (S.fase !== "bied" || !Number.isInteger(d.bied)) return;
      S.inzet.set(p, C.klem(d.bied, 0, S.stack.get(p))); c.piep(600, 0.08); c.meld();
    },
    update(S, t, c) {
      if (S.fase === "nieuw") {
        S.nr++;
        if (S.nr >= C.BLUF_RONDES) return c.klaar(besten(c, p => p.buit));
        S.kaart = S.kaarten[S.nr]; S.fase = "bied"; S.tot = t + 30000; S.inzet = new Map(); S.allemaal = 0;
        const hints = C.deelHints(S.kaart, c.deel.length);
        S.hintsVan = new Map(c.deel.map((p, i) => [p, hints[i]]));
        c.deel.forEach(p => { if (S.stack.get(p) <= 0) S.inzet.set(p, 0); if (p.bot) p.botTijd = t + 3000 + Math.random() * 12000; });
        return c.meld();
      }
      if (S.fase === "bied") {
        for (const p of c.deel) if (p.bot && !S.inzet.has(p) && t > p.botTijd) S.inzet.set(p, C.botInzet(S.kaart, S.stack.get(p), c.niveau));
        if (c.deel.every(p => S.inzet.has(p)) && !S.allemaal) { S.allemaal = t; S.tot = Math.min(S.tot, t + 2000); }
        if (t < S.tot) return;
        S.geboden = new Map(c.deel.map(p => [p, S.inzet.get(p) ?? 0]));
        S.voor = new Map(S.stack);
        S.uitkomst = C.losBluf(S.kaart, c.deel.map(p => ({ id: p.id, stack: S.stack.get(p), inzet: S.geboden.get(p) })));
        for (const p of c.deel) S.stack.set(p, S.stack.get(p) + S.uitkomst.mutaties.get(p.id));
        c.deel.forEach(p => { p.buit = S.stack.get(p); });
        S.fase = "onthul"; S.sinds = t; S.tot = t + 13000; c.piep(440, 0.3, "triangle", 0.12);
        return c.meld();
      }
      if (S.fase === "onthul") {
        const s = (t - S.sinds) / 1000;
        if (S.stap !== 1 && s > 3) { S.stap = 1; c.piep(700, 0.3, "triangle", 0.14); }
        if (S.stap !== 2 && s > 6.5) { S.stap = 2; const delta = Math.max(...S.uitkomst.mutaties.values()); c.piep(delta > 0 ? 880 : 150, 0.5, delta > 0 ? "triangle" : "sawtooth", 0.15); }
        if (t > S.tot) { S.fase = "nieuw"; S.stap = 0; }
      }
    },
    kaartTekenen(c, S, x, y, breed, hoog, open) {
      const k = S.kaart, g = c.g;
      c.kaart(x, y, breed, hoog, open ? "#fff7e0" : "#312e81");
      g.save(); g.strokeStyle = C.KLEUR_HEX[k.kleur]; g.lineWidth = 12; g.beginPath(); g.roundRect(x + 10, y + 10, breed - 20, hoog - 20, 16); g.stroke(); g.restore();
      if (open) {
        c.tekst(k.emoji, x + breed / 2, y + hoog * 0.28, 150);
        c.tekst(k.naam, x + breed / 2, y + hoog * 0.5, 44, "#111", false, breed - 40);
        c.tekst(k.type === "beloning" ? "BELONING" : k.type === "valstrik" ? "VALSTRIK" : "TWIST", x + breed / 2, y + hoog * 0.6, 34, k.type === "beloning" ? "#1d8a3a" : k.type === "valstrik" ? "#c1121f" : "#6d28d9");
        tekstBlok(c, C.kaartRegel(k), x + breed / 2, y + hoog * 0.72, breed - 50, 27, "#222");
      } else {
        c.tekst("❓", x + breed / 2, y + hoog * 0.2, 120);
        c.tekst(C.naamPatroon(k.naam), x + breed / 2, y + hoog * 0.42, 36, "#ffd93d", false, breed - 30);
        g.fillStyle = "#1f1b4d"; g.beginPath(); g.roundRect(x + 6, y + hoog * 0.5, breed - 12, hoog * 0.5 - 6, [0, 0, 18, 18]); g.fill();
        g.strokeStyle = "#ffffff22"; g.lineWidth = 8;
        for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(x + i * 44, y + hoog * 0.5); g.lineTo(x + i * 44 + 120, y + hoog - 6); g.stroke(); }
        c.tekst("🙈", x + breed / 2, y + hoog * 0.75, 90);
      }
    },
    draw(S, t, c) {
      const { W, H, g } = c;
      g.fillStyle = "#831843"; g.fillRect(0, 0, W, H);
      if (S.nr < 0 || !S.kaart) return;
      c.tekst("Ronde " + (S.nr + 1) + " / " + C.BLUF_RONDES, 20, 34, 36, "#fff", true);
      const kleur = p => p.kleur, lijst = [...c.deel].sort((a, b) => S.stack.get(b) - S.stack.get(a));
      if (S.fase === "bied") {
        this.kaartTekenen(c, S, W / 2 - 200, 130, 400, 520, false);
        c.tekst("Wat ligt eronder? Bied met je gsm!", W / 2, 710, 44, "#ffd93d");
        c.tekst("Hoogste inzet wint de kaart · gelijke inzet = niemand", W / 2, 765, 28);
        const rest = Math.max(0, (S.tot - t) / 1000); c.balk(W / 2 - 300, 810, 600, Math.min(1, rest / 30), rest < 8 ? "#e63946" : "#2a9d4b");
        lijst.forEach((p, i) => c.tekst((S.inzet.has(p) ? "✅ " : "⏳ ") + c.nm(p) + "  " + S.stack.get(p), 40, 140 + i * 48, 32, kleur(p), true, 520));
        return;
      }
      const s = (t - S.sinds) / 1000, open = s > 3;
      const schud = open && s < 3.4 ? Math.sin(s * 80) * 6 : 0;
      this.kaartTekenen(c, S, 60 + schud, 110, 440, 560, open);
      const geboden = [...c.deel].sort((a, b) => S.geboden.get(b) - S.geboden.get(a));
      c.tekst("Inzetten", 800, 120, 44, "#ffd93d");
      geboden.forEach((p, i) => {
        const y = 185 + i * (c.deel.length > 9 ? 44 : 54), nu = s > 6.5 ? S.stack.get(p) : S.voor.get(p), d = S.uitkomst.mutaties.get(p.id);
        const win = S.uitkomst.winnaar === p.id && s > 3, laag = S.uitkomst.laagste === p.id && s > 3;
        c.tekst((win ? "🏆 " : laag ? "🪶 " : "") + c.nm(p), 620, y, 30, kleur(p), true, 420);
        c.tekst("bood " + S.geboden.get(p), 1050, y, 30, "#fff", true);
        c.tekst(nu + (s > 6.5 && d ? "  (" + (d > 0 ? "+" : "") + d + ")" : ""), 1290, y, 32, s > 6.5 && d ? (d > 0 ? "#7cff9a" : "#ff8a8a") : "#fff", true);
      });
      if (open && S.uitkomst.tekst) c.tekst(S.uitkomst.tekst, 1000, 790, 36, "#ffd93d");
    }
  };

  /* =================================================================
     4. KATAPULT-DUEL
     ================================================================= */
  const katduel = {
    init(S, c) {
      S.arena = C.maakArena(c.deel.length);
      S.thema = C.THEMAS.find(t => t.id === S.arena.thema);
      S.eiland = new Map();
      S.arena.eilanden.forEach((e, i) => {
        const p = c.deel[e.plek], bw = e.breed / KT.SEG;
        S.eiland.set(p, { x: e.x, y: e.y, breed: e.breed, bw, seg: Array(KT.SEG).fill(true), schild: e.schild, schildLeeft: e.schild >= 0, leeft: true, valt: 0, trek: [0, 0], cd: 0, schoten: 0, botVolgend: 120 + Math.random() * 200 });
      });
      S.schoten = []; S.tick = 0; S.obs = []; S.wind = 0; S.einde = 0;
      c.deel.forEach(p => { p.buit = 0; });
    },
    view(S, p) {
      const e = S.eiland.get(p);
      if (!e || !e.leeft) return { type: "kijk", tekst: "Je poppetje is gevallen! Kijk toe en moedig aan." };
      return { type: "katduel", ketting: e.schoten % 3 === 2, nr: e.schoten };
    },
    invoer(S, p, d, c) {
      const e = S.eiland.get(p); if (!e || !e.leeft) return;
      if (Array.isArray(d.trek)) e.trek = [0, 1].map(i => C.klem(Number(d.trek[i]) || 0, -1, 1));
      if (d.los && Math.hypot(...e.trek) > 0.15 && S.tick >= e.cd) this.schiet(S, p, e, e.trek, c);
    },
    schiet(S, p, e, trek, c) {
      const s = C.schotBegin(e, trek);
      S.schoten.push({ ...s, eig: p, leeftijd: 0, ketting: e.schoten % 3 === 2, hoek: 0 });
      e.schoten++; e.cd = S.tick + KT.CD_TICKS; e.trek = [0, 0];
      c.piep(260, 0.25, "sawtooth", 0.1); c.meld();
    },
    segRect(e, k) { return { x: e.x - e.breed / 2 + k * e.bw, y: e.y, w: e.bw, h: KT.SEGH }; },
    controleerVal(S, p, e, c) {
      if (!e.leeft) return;
      const weg = e.seg.filter(x => !x).length;
      if (!e.seg[2] || weg >= 3) { e.leeft = false; c.trilling(14); c.piep(150, 0.5, "sawtooth", 0.15); c.roep("😱 " + p.naam + " valt!", e.x, e.y - 100, p.kleur, 54); c.meld(); }
    },
    treft(S, c, sh, px, py) {
      for (const [p, e] of S.eiland) {
        if (p === sh.eig && sh.leeftijd < 30) continue;
        if (!e.leeft && e.valt > 0) continue;
        if (e.schildLeeft) {
          const r = this.segRect(e, e.schild); if (px > r.x && px < r.x + r.w && py > r.y - 52 && py < r.y) { e.schildLeeft = false; c.stof(px, py, S.thema.blok, 14, 8); c.piep(200, 0.2, "square", 0.1); return true; }
        }
        if (e.leeft && Math.hypot(px - e.x, py - (e.y - 30)) < 34) { e.leeft = false; sh.eig.buit += 3; c.stof(px, py, "#fff", 24, 10); c.trilling(14); c.roep("🎯 " + sh.eig.naam + " raakt " + p.naam + "!", e.x, e.y - 110, sh.eig.kleur, 46); c.piep(120, 0.5, "sawtooth", 0.16); c.meld(); return true; }
        for (let k = 0; k < KT.SEG; k++) {
          if (!e.seg[k]) continue; const r = this.segRect(e, k);
          if (px > r.x - 6 && px < r.x + r.w + 6 && py > r.y - 4 && py < r.y + r.h + 6) {
            e.seg[k] = false; if (sh.eig !== p) sh.eig.buit++; c.stof(px, py, S.thema.blok, 18, 9); c.piep(100, 0.25, "sawtooth", 0.14);
            this.controleerVal(S, p, e, c); return true;
          }
        }
      }
      return false;
    },
    update(S, t, c) {
      S.tick++;
      const a = S.arena;
      S.wind = C.windOp(a, S.tick);
      S.obs = a.obstakels.map(o => ({ o, ...C.obstakelPositie(o, S.tick) }));
      for (const [p, e] of S.eiland) {
        if (!e.leeft && e.valt < 400) e.valt += 6;
        if (p.bot && e.leeft && S.tick >= e.cd && S.tick >= e.botVolgend) {
          const vijanden = [...S.eiland].filter(([q, f]) => q !== p && f.leeft);
          if (vijanden.length) {
            const [, doel] = kans(vijanden), schade = Math.random() < 0.5 ? { x: doel.x, y: doel.y - 30 } : { x: doel.x + (Math.random() - 0.5) * doel.breed * 0.6, y: doel.y + 10 };
            const trek = C.botRichting({ x: e.x, y: e.y - 90 }, schade, S.wind, c.niveau);
            this.schiet(S, p, e, trek, c);
          }
          e.botVolgend = S.tick + [420, 300, 210][NIVEAU[c.niveau]] * (0.7 + Math.random() * 0.8);
        }
      }
      S.schoten = S.schoten.filter(sh => {
        sh.leeftijd++; C.schotStap(sh, S.wind); sh.hoek += 0.3;
        const punten = sh.ketting ? [[sh.x + Math.cos(sh.hoek) * 42, sh.y + Math.sin(sh.hoek) * 42], [sh.x - Math.cos(sh.hoek) * 42, sh.y - Math.sin(sh.hoek) * 42], [sh.x, sh.y]] : [[sh.x, sh.y]];
        for (const [px, py] of punten) {
          for (const ob of S.obs) {
            const o = ob.o, binnen = o.vorm === "cirkel" ? Math.hypot(px - ob.x, py - ob.y) < o.r + 8 : Math.abs(px - ob.x) < o.w / 2 + 8 && Math.abs(py - ob.y) < o.h / 2 + 8;
            if (!binnen) continue;
            if (o.soort === "veer") { if (!sh.stuit || S.tick - sh.stuit > 12) { sh.vy = -Math.abs(sh.vy) * 1.05 - 2; sh.vx *= 1.05; sh.stuit = S.tick; c.piep(700, 0.12, "triangle", 0.1); c.stof(px, py, "#fff", 8, 5); } }
            else { c.stof(px, py, "#fff", 10, 6); c.piep(300, 0.1, "square", 0.08); return false; }
          }
          if (this.treft(S, c, sh, px, py)) return false;
        }
        return sh.y < KT.H + 80 && sh.x > -150 && sh.x < KT.W + 150 && sh.y > -900;
      });
      const levend = [...S.eiland].filter(([, e]) => e.leeft);
      if (levend.length <= 1 && !S.einde) { S.einde = S.tick; }
      if (S.einde && S.tick - S.einde > 70) return c.klaar(levend.length === 1 ? [levend[0][0]] : besten(c, p => p.buit), levend.length === 1 ? "🏆 " + levend[0][0].naam + " staat als laatste!" : undefined);
      if (S.tick > 9000) {
        const score = p => { const e = S.eiland.get(p); return (e.leeft ? 100 : 0) + e.seg.filter(Boolean).length; };
        c.klaar(besten(c, score), "⏱ Tijd om! Het sterkste eiland wint");
      }
    },
    draw(S, t, c) {
      const { W, H, g } = c, th = S.thema;
      const lucht = g.createLinearGradient(0, 0, 0, H); lucht.addColorStop(0, th.hemel[0]); lucht.addColorStop(1, th.hemel[1]);
      g.fillStyle = lucht; g.fillRect(0, 0, W, H);
      g.fillStyle = th.water; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 40) g.lineTo(x, 840 + Math.sin(x / 90 + S.tick / 25) * 10);
      g.lineTo(W, H); g.closePath(); g.fill();
      for (const ob of S.obs || []) {
        const o = ob.o;
        g.fillStyle = o.soort === "veer" ? "#ff6fb5" : "#f8fafc"; g.strokeStyle = "#111"; g.lineWidth = 5; g.beginPath();
        if (o.vorm === "cirkel") g.arc(ob.x, ob.y, o.r, 0, 7); else g.roundRect(ob.x - o.w / 2, ob.y - o.h / 2, o.w, o.h, 18);
        g.fill(); g.stroke();
        if (o.soort === "veer") c.tekst("🌀", ob.x, ob.y, o.r);
      }
      for (const [p, e] of S.eiland) {
        const val = e.valt;
        for (let k = 0; k < KT.SEG; k++) {
          if (!e.seg[k]) continue; const r = this.segRect(e, k);
          g.fillStyle = th.blok; g.fillRect(r.x, r.y + val * 0.2, r.w - 2, r.h); g.strokeStyle = "#111"; g.lineWidth = 4; g.strokeRect(r.x, r.y + val * 0.2, r.w - 2, r.h);
          g.fillStyle = th.eiland; g.fillRect(r.x, r.y + val * 0.2, r.w - 2, 10);
        }
        if (e.schildLeeft) { const r = this.segRect(e, e.schild); g.fillStyle = "#94a3b8"; g.fillRect(r.x + 6, r.y - 52, r.w - 14, 52); g.strokeRect(r.x + 6, r.y - 52, r.w - 14, 52); }
        const py = e.y - 30 + (e.leeft ? 0 : val);
        if (py < H + 60) c.gezicht(p, e.x, py, 54);
        c.tekst(p.naam, e.x, e.y + 70 + (e.leeft ? 0 : 0), 26, p.kleur, false, e.breed);
        if (e.leeft) {
          const klaarIn = Math.max(0, e.cd - S.tick) / KT.CD_TICKS; if (klaarIn > 0) c.balk(e.x - 40, e.y + 90, 80, 1 - klaarIn, "#ffd93d");
          if (Math.hypot(...e.trek) > 0.15) {
            let x = e.x, y = e.y - 90, vx = e.trek[0] * KT.V / Math.max(1, Math.hypot(...e.trek)), vy = e.trek[1] * KT.V / Math.max(1, Math.hypot(...e.trek));
            for (let i = 1; i <= 16; i++) { x += vx; y += vy; vx += S.wind * KT.WIND; vy += KT.G; if (i % 3 === 0) c.bol(x, y, 5, "#fff"); }
          }
          if (e.schoten % 3 === 2) c.tekst("⛓️", e.x + 50, e.y - 110, 34);
        }
      }
      for (const sh of S.schoten) {
        if (sh.ketting) {
          const dx = Math.cos(sh.hoek) * 42, dy = Math.sin(sh.hoek) * 42;
          c.lijn(sh.x - dx, sh.y - dy, sh.x + dx, sh.y + dy, 5, "#222"); c.bol(sh.x - dx, sh.y - dy, 13, sh.eig.kleur); c.bol(sh.x + dx, sh.y + dy, 13, sh.eig.kleur);
        } else c.bol(sh.x, sh.y, 14, sh.eig.kleur);
      }
      // wind
      const w = S.wind || 0;
      c.kaart(W / 2 - 200, 14, 400, 66, "#ffffffdd");
      c.tekst("WIND", W / 2 - 120, 47, 30, "#111");
      const lang = Math.abs(w) * 130; c.lijn(W / 2 + 20 - (w < 0 ? lang : 0), 47, W / 2 + 20 + (w > 0 ? lang : 0), 47, 12, w > 0 ? "#2a9d4b" : "#e63946");
      c.tekst(w > 0.05 ? "➡️" : w < -0.05 ? "⬅️" : "·", W / 2 + 20 + (w > 0 ? lang + 24 : -lang - 24), 47, 38);
      const rest = Math.max(0, Math.ceil((9000 - S.tick) / 60)); c.tekst("⏱ " + rest, W - 110, 40, 42);
    }
  };

  /* =================================================================
     5. DE VERKEERDE DIRIGENT
     ================================================================= */
  const BAAN_KLEUR = ["#ff4d6d", "#4dd2ff", "#ffd93d", "#5cff7a"], BAAN_TEKEN = ["←", "↓", "↑", "→"];
  const LX = i => 330 + i * 140, HIT = 740, SNELH = 380;
  const dirigent = {
    init(S, c) {
      const volgorde = C.schud(c.deel);
      S.rondes = C.klem(c.deel.length, 2, 6);
      S.volgers = Array.from({ length: S.rondes }, (_, i) => volgorde[i % volgorde.length]);
      S.patronen = kiesNieuw("dirigent", C.PATRONEN.map(p => p.id), S.rondes * 2, 12);
      S.nr = -1; S.fase = "nieuw"; S.tick = 0; S.fx = []; S.tempo = 1; S.m = 0;
      c.deel.forEach(p => { p.buit = 0; });
    },
    actief(S, soort) { return S.fx.some(f => f.soort === soort); },
    view(S, p) {
      if (S.fase !== "speel" && S.fase !== "tel") return { type: "kijk", tekst: S.fase === "tussen" ? "Rondeuitslag op het grote scherm!" : "Volgende ronde..." };
      if (p === S.volger) return { type: "dirigent", rol: "volger", nr: S.nr + 1, fx: [...new Set(S.fx.map(f => f.soort))].sort() };
      return { type: "dirigent", rol: "saboteur", nr: S.nr + 1, soort: S.sab.get(p).soort, volger: S.volger.naam };
    },
    start(S, t, c) {
      S.nr++;
      if (S.nr >= S.rondes) return c.klaar(besten(c, p => p.buit));
      S.volger = S.volgers[S.nr];
      const ids = [S.patronen[(S.nr * 2) % S.patronen.length], S.patronen[(S.nr * 2 + 1) % S.patronen.length]];
      const muziek = C.maakNoten(ids[0] === ids[1] ? [ids[0]] : ids, c.niveau);
      Object.assign(S, { noten: muziek.noten.map(n => ({ ...n, klaar: false, mis: false })), einde: muziek.einde, bpm: muziek.bpm, fakes: [], fx: [], tempo: 1, m: 0, tick: 0, combo: 0, rondeScore: 0, oordeel: "", oordeelTot: 0, fase: "tel", tot: t + 4500 });
      const soorten = C.schud(Object.keys(C.SABOTAGES)), sabs = c.deel.filter(p => p !== S.volger);
      S.sab = new Map(sabs.map((p, i) => [p, { soort: soorten[i % soorten.length], cd: 0 }]));
      S.rondeStart = new Map(c.deel.map(p => [p, p.buit]));
      c.meld();
    },
    verwerk(S, c, baan) {
      const nu = S.m - 0.08;
      let beste = null, verschil = 0.3;
      for (const n of S.noten) { const v = Math.abs(n.t - nu); if (!n.klaar && n.baan === baan && v < verschil) { beste = n; verschil = v; } }
      const oordeel = beste && C.beoordeelTik(beste.t - nu);
      if (oordeel) {
        beste.klaar = true; beste.oordeel = oordeel; S.rondeScore += C.DIRIGENT_PUNTEN[oordeel]; S.volger.buit += C.DIRIGENT_PUNTEN[oordeel]; S.combo++;
        S.oordeel = oordeel === "perfect" ? "PERFECT!" : "goed"; S.oordeelTot = S.tick + 40; c.stof(LX(baan), HIT, BAAN_KLEUR[baan], 10, 7); return;
      }
      const nep = S.fakes.find(f => !f.klaar && f.baan === baan && Math.abs(f.t - nu) < 0.26);
      if (nep) {
        nep.klaar = true; S.combo = 0; S.volger.buit = Math.max(0, S.volger.buit - 1); S.oordeel = "NEP!"; S.oordeelTot = S.tick + 40; c.piep(130, 0.25, "sawtooth", 0.12);
        this.krediet(S, 1);
      }
    },
    krediet(S, n) { const eigenaars = [...new Set(S.fx.map(f => f.eig))].slice(0, 2); eigenaars.forEach(p => { p.buit += n; }); },
    invoer(S, p, d, c) {
      if (S.fase !== "speel") return;
      if (p === S.volger && Number.isInteger(d.noot) && d.noot >= 0 && d.noot <= 3) return this.verwerk(S, c, d.noot);
      if (d.sab && S.sab.has(p)) this.gebruik(S, p, c);
    },
    gebruik(S, p, c) {
      const s = S.sab.get(p); if (S.tick < s.cd) return;
      const def = C.SABOTAGES[s.soort]; s.cd = S.tick + def.cd / TICK;
      S.fx = S.fx.filter(f => !(f.eig === p));
      S.fx.push({ soort: s.soort, eig: p, tot: S.tick + def.duur / TICK });
      if (s.soort === "nep") {
        for (let i = 0; i < 7; i++) {
          const baan = Math.random() * 4 | 0, t = S.m + 0.9 + i * 0.5 + Math.random() * 0.2;
          if (!S.noten.some(n => n.baan === baan && Math.abs(n.t - t) < 0.4)) S.fakes.push({ t, baan, klaar: false });
        }
      }
      c.piep(300, 0.25, "sawtooth", 0.12); c.roep(def.emoji + " " + p.naam + ": " + def.naam + "!", 1230, 220, p.kleur, 40); c.meld();
    },
    update(S, t, c) {
      if (S.fase === "nieuw") return this.start(S, t, c);
      if (S.fase === "tel") { if (t > S.tot) { S.fase = "speel"; c.meld(); } return; }
      if (S.fase === "tussen") { if (t > S.tot) S.fase = "nieuw"; return; }
      S.tick++;
      const voor = S.fx.length; S.fx = S.fx.filter(f => S.tick < f.tot); if (S.fx.length !== voor) c.meld();
      S.tempo = this.actief(S, "snel") ? 1.5 : 1; S.m += S.tempo / 60;
      const volger = S.volger, n = NIVEAU[c.niveau];
      for (const note of S.noten) {
        if (note.klaar) continue;
        if (volger.bot && S.m >= note.t + (note.jitter ??= (Math.random() - 0.5) * 0.14)) {
          const kans0 = [0.6, 0.8, 0.93][n] * (S.fx.length ? 0.8 : 1);
          if (Math.random() < kans0) { note.klaar = true; note.oordeel = Math.random() < 0.5 ? "perfect" : "goed"; const pt = C.DIRIGENT_PUNTEN[note.oordeel]; S.rondeScore += pt; volger.buit += pt; S.combo++; c.stof(LX(note.baan), HIT, BAAN_KLEUR[note.baan], 8, 6); }
          else note.jitter = 9e9;
        }
        if (!note.klaar && S.m > note.t + 0.26) { note.klaar = true; note.mis = true; S.combo = 0; S.oordeel = "MIS"; S.oordeelTot = S.tick + 40; this.krediet(S, 1); }
      }
      for (const [p, s] of S.sab) if (p.bot && S.tick >= s.cd && Math.random() < [0.008, 0.012, 0.018][n]) this.gebruik(S, p, c);
      if (S.m > S.einde) {
        S.fase = "tussen"; S.tot = t + 7000; S.fx = []; S.fakes = []; c.piep(660, 0.4, "triangle", 0.14); c.meld();
      }
    },
    draw(S, t, c) {
      const { W, H, g } = c;
      g.fillStyle = "#312e81"; g.fillRect(0, 0, W, H);
      if (S.nr < 0 || !S.volger) return;
      c.tekst("Ronde " + (S.nr + 1) + " / " + S.rondes, 20, 34, 36, "#fff", true);
      c.tekst("🎤 " + c.nm(S.volger) + " volgt het ritme", W / 2, 38, 44, S.volger.kleur);
      if (S.fase === "tel") {
        c.tekst("Maak je klaar, " + S.volger.naam + "!", 560, 400, 64, "#ffd93d");
        c.tekst("De anderen: houd je sabotageknop klaar!", 560, 480, 38);
        c.tekst(Math.max(1, Math.ceil((S.tot - t) / 1000)), 560, 640, 150, "#fff");
      }
      const kop = this.actief(S, "kop");
      g.save(); if (kop) { g.translate(0, H); g.scale(1, -1); }
      g.fillStyle = "#0004"; g.fillRect(LX(0) - 70, 90, 140 * 4, 700);
      for (let i = 0; i < 4; i++) { c.lijn(LX(i), 100, LX(i), 790, 3, "#ffffff22"); g.beginPath(); g.arc(LX(i), HIT, 46, 0, 7); g.lineWidth = 6; g.strokeStyle = BAAN_KLEUR[i]; g.stroke(); }
      const wiebel = this.actief(S, "wiebel"), mix = this.actief(S, "kleurmix");
      const tekenNoot = (n, nep) => {
        const y = HIT - (n.t - S.m) * SNELH; if (y < 90 || y > HIT + 60) return;
        const x = LX(n.baan) + (wiebel ? Math.sin(y / 45 + S.tick / 9) * 45 : 0), kleur = BAAN_KLEUR[mix && !nep ? (n.baan + 2) % 4 : n.baan];
        g.save(); if (kop) { g.translate(x, y); g.scale(1, -1); g.translate(-x, -y); }
        g.globalAlpha = n.klaar && !nep ? 0.25 : nep ? 0.75 : 1;
        c.bol(x, y, 40, nep ? "#9aa4b8" : kleur);
        if (nep) { g.setLineDash([9, 7]); g.lineWidth = 5; g.strokeStyle = "#fff"; g.beginPath(); g.arc(x, y, 40, 0, 7); g.stroke(); g.setLineDash([]); }
        g.restore(); c.tekst(BAAN_TEKEN[n.baan], x, y + 2, 44, nep ? "#fff" : "#111");
      };
      for (const n of S.noten || []) if (!(n.klaar && !n.mis)) tekenNoot(n, false);
      for (const f of S.fakes || []) if (!f.klaar) tekenNoot(f, true);
      if (this.actief(S, "mist")) { const m = g.createLinearGradient(0, 90, 0, HIT - 140); m.addColorStop(0, "#e8eaf6"); m.addColorStop(0.75, "#e8eaf6f2"); m.addColorStop(1, "#e8eaf600"); g.fillStyle = m; g.fillRect(LX(0) - 70, 90, 560, HIT - 230); }
      if (this.actief(S, "flits") && S.tick % 36 < 6) { g.fillStyle = "#ffffffcc"; g.fillRect(LX(0) - 70, 90, 560, 700); }
      g.restore();
      c.tekst(S.oordeelTot > S.tick ? S.oordeel : "", LX(1.5), 850, 52, S.oordeel === "PERFECT!" ? "#ffd93d" : S.oordeel === "goed" ? "#7cff9a" : "#ff8a8a");
      c.tekst("Score " + (S.rondeScore || 0) + "   ·   Combo " + (S.combo || 0), 600, 860, 34, "#fff");
      // saboteurs
      c.tekst("😈 Saboteurs", 1230, 110, 44, "#ffd93d");
      let i = 0;
      for (const [p, s] of S.sab || []) {
        const y = 175 + i++ * 62, def = C.SABOTAGES[s.soort], klaarIn = Math.max(0, s.cd - S.tick) * TICK / def.cd, aan = S.fx.some(f => f.eig === p);
        c.tekst(def.emoji + " " + c.nm(p), 1000, y, 28, aan ? "#fff" : p.kleur, true, 330);
        c.tekst(def.naam, 1340, y - 8, 22, "#fff", true, 230);
        c.balk(1340, y + 6, 200, aan ? 1 : 1 - klaarIn, aan ? "#ff5252" : "#2a9d4b");
      }
      if (S.fase === "tussen") {
        g.fillStyle = "#000b"; g.fillRect(0, 0, W, H);
        c.tekst("Ronde " + (S.nr + 1) + " klaar!", W / 2, 130, 90, "#ffd93d");
        const rijen = [...c.deel].sort((a, b) => b.buit - a.buit);
        rijen.forEach((p, k) => { const dz = p.buit - (S.rondeStart.get(p) || 0), y = 230 + k * (rijen.length > 9 ? 44 : 54); c.tekst((p === S.volger ? "🎤 " : "😈 ") + c.nm(p), 480, y, 32, p.kleur, true, 460); c.tekst(p.buit + " punten", 980, y, 32, "#fff", true); c.tekst(dz ? "+" + dz : "", 1180, y, 32, "#7cff9a", true); });
        c.tekst("Volgende ronde: " + (S.nr + 1 < S.rondes ? c.nm(S.volgers[S.nr + 1]) + " volgt" : "einduitslag"), W / 2, H - 70, 38);
      }
    }
  };

  const spel = { schatting, kluis, bluf, katduel, dirigent };

  /* =================================================================
     GSM-SCHERMEN
     ================================================================= */
  function bouw(v, w, h) {
    const { zeg, knop, stuur } = h;
    const raak = (label, doe, kleur, ouder = v) => { const b = knop(ouder, label, null, "breed reus"); b.style.touchAction = "none"; if (kleur) b.style.background = kleur; b.onpointerdown = e => { e.preventDefault(); doe(b); }; return b; };
    const interval = (fn, ms) => { const id = setInterval(() => { if (!v.isConnected) return clearInterval(id); fn(); }, ms); return id; };

    if (w.type === "schat") {
      zeg("Vraag " + w.nr + " van " + w.van, 18);
      zeg(w.vraag, 26).style.fontWeight = "700";
      const f = document.createElement("form"), i = document.createElement("input"), voorbeeld = document.createElement("p");
      i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 20; i.placeholder = "Jouw schatting" + (w.eenheid ? " (" + w.eenheid + ")" : ""); i.value = w.tekst || "";
      i.setAttribute("aria-label", "Jouw schatting"); f.append(i); v.append(f); v.append(voorbeeld);
      const toon = () => { const n = C.parseGetal(i.value); voorbeeld.textContent = i.value.trim() ? (n == null ? "Typ een getal, bijvoorbeeld 1500 of 3,5" : "Jouw antwoord: " + C.formatGetal(n, w.eenheid !== "jaar") + (w.eenheid ? " " + w.eenheid : "")) : ""; };
      i.oninput = toon; toon();
      const b = knop(f, w.gedaan ? "✅ Aanpassen" : "Verstuur", null, "breed");
      f.onsubmit = e => { e.preventDefault(); if (C.parseGetal(i.value) == null) { voorbeeld.textContent = "Typ een getal, bijvoorbeeld 1500 of 3,5"; return; } stuur({ gok: i.value.trim() }); };
      if (w.gedaan) zeg("Je antwoord staat vast. Je mag het nog aanpassen.", 18);
      return true;
    }
    if (w.type === "bluf") {
      zeg("Ronde " + w.nr + " van " + w.van + " · jij hebt " + w.stack + " punten", 20);
      const hulp = document.createElement("div"); hulp.className = "keuken-hulp"; v.append(hulp);
      const kop = document.createElement("p"); kop.textContent = "🤫 Jouw geheime hints (ze kloppen allemaal):"; hulp.append(kop);
      w.hints.forEach(t => { const p = document.createElement("p"); p.textContent = "• " + t; p.style.fontWeight = "700"; hulp.append(p); });
      let n = w.gedaan ? w.inzet : 0;
      const rij = document.createElement("div"); rij.style.cssText = "display:flex;align-items:center;justify-content:center;gap:8px"; v.append(rij);
      const min = knop(rij, "−", null), tel = document.createElement("span"), plus = knop(rij, "+", null);
      tel.style.cssText = "font-size:64px;min-width:110px;font-weight:700"; rij.insertBefore(tel, plus);
      min.style.minWidth = plus.style.minWidth = "80px";
      const ververs = () => { tel.textContent = n; min.disabled = n <= 0; plus.disabled = n >= w.stack; };
      min.onclick = () => { n = Math.max(0, n - 1); ververs(); }; plus.onclick = () => { n = Math.min(w.stack, n + 1); ververs(); }; ververs();
      const b = knop(v, w.gedaan ? "✅ Ingezet: pas aan" : "💰 ZET IN", null, "breed reus");
      b.onclick = () => stuur({ bied: n });
      if (w.stack <= 0) { zeg("Je hebt niets meer om in te zetten.", 18); b.disabled = true; }
      return true;
    }
    if (w.type === "katduel") {
      zeg(w.ketting ? "⛓️ KETTINGSCHOT! Sleep naar achter en laat los." : "Sleep naar achter en laat los om te schieten.", 18);
      const pad = document.createElement("div"); pad.textContent = w.ketting ? "⛓️" : "🪨"; v.append(pad);
      pad.style.cssText = "margin:0 auto;width:92%;height:52vh;border:4px dashed #fff;border-radius:18px;touch-action:none;display:flex;align-items:center;justify-content:center;font-size:56px";
      let van = null, laatst = 0, wacht = false;
      const vector = e => { const R = Math.max(90, pad.clientHeight * 0.55); let x = (van[0] - e.clientX) / R, y = (van[1] - e.clientY) / R; const l = Math.max(1, Math.hypot(x, y)); return [x / l, y / l]; };
      pad.onpointerdown = e => { if (wacht) return; van = [e.clientX, e.clientY]; pad.setPointerCapture(e.pointerId); };
      pad.onpointermove = e => { if (van && Date.now() - laatst > 50) { laatst = Date.now(); stuur({ trek: vector(e) }); } };
      pad.onpointerup = e => {
        if (!van) return; stuur({ trek: vector(e) }); stuur({ los: 1 }); van = null; wacht = true; pad.style.opacity = 0.4;
        setTimeout(() => { wacht = false; pad.style.opacity = 1; }, C.KAT.CD_TICKS * TICK);
      };
      pad.onpointercancel = () => van = null;
      zeg("Kijk naar de wind op het grote scherm!", 16);
      return true;
    }
    if (w.type === "dirigent") {
      if (w.rol === "volger") {
        zeg("Jij volgt het ritme! Tik de pijl als hij de ring raakt.", 20);
        if (w.fx.length) zeg("⚠️ Sabotage! " + w.fx.map(f => C.SABOTAGES[f].emoji).join(" "), 30);
        const rij = document.createElement("div"); rij.style.cssText = "display:flex;gap:6px;padding:0 6px"; v.append(rij);
        if (w.fx.includes("kop")) rij.style.transform = "rotate(180deg)";
        [0, 1, 2, 3].forEach(i => { const b = raak(BAAN_TEKEN[i], () => stuur({ noot: i }), BAAN_KLEUR[i], rij); b.style.minHeight = "50vh"; b.style.flex = "1"; b.style.fontSize = "52px"; b.style.margin = "0"; });
      } else {
        const def = C.SABOTAGES[w.soort];
        zeg("Houd " + w.volger + " uit zijn ritme!", 22);
        zeg(def.emoji + " " + def.naam, 34); zeg(def.uitleg, 18);
        let tot = 0;
        const b = raak(def.emoji + " SABOTEER!", () => { if (Date.now() < tot) return; tot = Date.now() + def.cd; stuur({ sab: 1 }); if (navigator.vibrate) navigator.vibrate(40); }, "#ff5252");
        b.style.minHeight = "40vh";
        interval(() => { const rest = tot - Date.now(); b.disabled = rest > 0; b.style.opacity = rest > 0 ? 0.4 : 1; b.textContent = rest > 0 ? "⏳ " + Math.ceil(rest / 1000) + " s" : def.emoji + " SABOTEER!"; }, 200);
      }
      return true;
    }
    if (w.type === "stick" && w.kluis) { zeg("🏃 Jij bent de LOPER! Je ziet de gevaren niet: luister naar je team.", 20); const st = zeg("", 16); LIVE.loperEl = st; return false; }
    if (w.type === "kluisKijker") {
      const k = w.kaart, laag = LAAG[k.soort];
      zeg(laag.emoji + " Jij ziet: " + laag.naam + (k.tot - k.van < 15 ? " (kolom " + (k.van + 1) + "–" + (k.tot + 1) + ")" : ""), 20).style.color = laag.kleur;
      const info = zeg("Roep naar de loper wat je ziet!", 16);
      const cv = document.createElement("canvas"); v.append(cv);
      const breed = Math.min(v.clientWidth * 0.98 || 380, 900); cv.width = Math.round(breed * 2); cv.height = Math.round(breed * 2 * k.R / k.B); cv.style.cssText = "width:" + breed + "px;height:" + breed * k.R / k.B + "px;border:3px solid #fff;border-radius:10px;touch-action:none";
      const g = cv.getContext("2d"), lagen = { laser: k.soort === "laser" || k.soort === "combo", camera: k.soort === "camera" || k.soort === "combo", wacht: k.soort === "wacht" };
      const [sx, sy] = C.celMidden(k.start.c, k.start.r);
      (function lus() {
        if (!cv.isConnected) return;
        const l = LIVE.kluis && LIVE.kluis.ronde === k.ronde - 1 ? LIVE.kluis : null, T = l ? l.T + Math.min(250, Date.now() - l.ontv) : 0;
        g.clearRect(0, 0, cv.width, cv.height);
        tekenKluisKaart(g, k, { s: cv.width / (k.B * K.CEL), ox: 0, oy: 0, T, lagen, van: k.soort === "combo" ? null : k.van, tot: k.tot, loper: { x: l ? l.x : sx, y: l ? l.y : sy, kleur: "#fff" } });
        if (l) info.textContent = (l.bev ? "🚨 ALARM! " : "") + "Alarmen " + l.al + "/" + l.max + " · nog " + Math.ceil(l.rest) + " s";
        requestAnimationFrame(lus);
      })();
      return true;
    }
    return false;
  }

  function live(d) {
    if (d.k === "kluis") LIVE.kluis = { ...d, ontv: Date.now() };
    if (d.k === "kluisLoper" && LIVE.loperEl && LIVE.loperEl.isConnected) LIVE.loperEl.textContent = "Alarmen " + d.al + "/" + d.max + " · nog " + Math.ceil(d.rest) + " s";
  }

  window.GameExtra.registreer({ SPELLEN, STAPPEN, spel, bouw, live });
  window.GameNieuw = { Geheugen, tekenKluisKaart };
})();
