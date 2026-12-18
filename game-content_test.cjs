"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../game-content.js");

test("schattingsbank: unieke id's, echte getallen, vraag en eenheid", () => {
  assert.ok(C.SCHATTING.length >= 70);
  assert.equal(new Set(C.SCHATTING.map(v => v.id)).size, C.SCHATTING.length);
  assert.equal(new Set(C.SCHATTING.map(v => v.vraag)).size, C.SCHATTING.length);
  for (const v of C.SCHATTING) {
    assert.ok(Number.isFinite(v.antwoord), v.id);
    assert.ok(v.vraag.endsWith("?"), v.id);
    assert.equal(typeof v.eenheid, "string");
    if (v.eenheid === "jaar" && /^In welk jaar/.test(v.vraag)) assert.ok(Number.isInteger(v.antwoord) && v.antwoord > 1000 && v.antwoord < 2100, v.id);
  }
});
test("gecontroleerde sleutelantwoorden", () => {
  const a = id => C.SCHATTING.find(v => v.id === id).antwoord;
  assert.equal(a("eiffel-treden"), 1665); assert.equal(a("belfort-treden"), 366); assert.equal(a("rombouts-treden"), 538);
  assert.equal(a("marathon"), 42.195); assert.equal(a("nulpunt"), -273.15);
});
test("getallen typen op Belgische manieren", () => {
  const p = C.parseGetal;
  assert.equal(p("1665"), 1665); assert.equal(p("1.665"), 1665); assert.equal(p("1 665"), 1665);
  assert.equal(p("42,195"), 42.195); assert.equal(p("3.05"), 3.05); assert.equal(p("0.44"), 0.44);
  assert.equal(p("2.500.000"), 2500000); assert.equal(p("1.234,5"), 1234.5); assert.equal(p("−273,15"), -273.15);
  for (const slecht of ["", "abc", "1,,2", "12a", ",5", "5,", null]) assert.equal(p(slecht), null, String(slecht));
});
test("rangschikking: dichtste wint, gelijke afstand deelt plaats, raak = bonus", () => {
  const r = C.rangschik([{ id: "a", waarde: 90 }, { id: "b", waarde: 110 }, { id: "c", waarde: 100 }, { id: "d", waarde: null }], 100);
  assert.equal(r[0].id, "c"); assert.equal(r[0].punten, 5);
  assert.deepEqual(r.filter(x => x.plaats === 2).map(x => x.id).sort(), ["a", "b"]);
  assert.equal(r.find(x => x.id === "d").punten, 0);
});
test("botgokken schalen met het niveau", () => {
  const r = C.maakRandom(7), fout = n => { let s = 0; for (let i = 0; i < 400; i++) s += Math.abs(Math.log(C.botGok(1000, n, r) / 1000)); return s / 400; };
  assert.ok(fout("moeilijk") < fout("normaal")); assert.ok(fout("normaal") < fout("makkelijk"));
});
test("variatie: recent gebruikte items komen laatst", () => {
  const ids = ["a", "b", "c", "d"], r = C.kiesVers(ids, ["a", "b"], 3, C.maakRandom(1));
  assert.deepEqual(r.slice(0, 2).sort(), ["c", "d"]); assert.equal(r[2], "a");
  assert.deepEqual(C.onthoud(["a", "b", "c"], ["b", "d"], 3), ["a", "c", "b", "d"].slice(-3));
});

test("alle plattegronden: afmetingen, start, kluis en route", () => {
  for (const l of C.PLATTEGRONDEN) {
    assert.equal(l.rijen.length, 9, l.id); l.rijen.forEach(r => assert.equal(r.length, 16, l.id));
    assert.equal(l.rijen.join("").split("S").length, 2, l.id); assert.equal(l.rijen.join("").split("K").length, 2, l.id);
    const lv = C.maakLevel({ layout: l.id, random: C.maakRandom(3), niveau: "makkelijk", rollen: { laser: true, camera: true, wacht: false } });
    assert.ok(C.kortstePad(lv.rijen, lv.start, lv.kluis), l.id);
  }
});
test("elk gegenereerd kluislevel is oplosbaar en veilig bij de start", () => {
  for (const niveau of ["makkelijk", "normaal", "moeilijk"]) for (let seed = 1; seed <= 12; seed++) for (const wacht of [false, true]) {
    const lv = C.maakLevel({ random: C.maakRandom(seed * 31), niveau, ronde: seed % 3, rollen: { laser: true, camera: true, wacht } });
    assert.ok(C.valideer(lv), `${niveau} seed ${seed} ${lv.id}`);
    assert.ok(lv.lasers.length + lv.camera.length > 0, "level heeft gevaren: " + lv.id);
    if (!wacht) assert.equal(lv.wachten.length, 0);
  }
});
test("levels verschillen van elkaar", () => {
  const sleutels = new Set();
  for (let s = 1; s <= 30; s++) { const lv = C.maakLevel({ random: C.maakRandom(s * 97), niveau: "normaal" }); sleutels.add(JSON.stringify([lv.rijen, lv.lasers, lv.camera])); }
  assert.ok(sleutels.size >= 28);
});
test("laser en camera: gevaar volgt de tijd", () => {
  const lv = { rijen: C.PLATTEGRONDEN[5].rijen.map(r => r.replace(/[SK]/g, ".")), lasers: [{ o: "v", lijn: 5, van: 1, tot: 3, periode: 4000, aan: 2000, fase: 0 }], camera: [], wachten: [] };
  const [x, y] = C.celMidden(5, 2);
  assert.equal(C.gevaarOp(lv, 500, x, y), "laser"); assert.equal(C.gevaarOp(lv, 2500, x, y), null);
  assert.equal(C.gevaarOp(lv, 500, ...C.celMidden(7, 2)), null);
});
test("kijkersverdeling: ieder deel van de kaart heeft een kijker", () => {
  assert.deepEqual(C.verdeelKijkers(1), [{ soort: "combo" }]);
  const v = C.verdeelKijkers(5);
  assert.deepEqual(v.map(k => k.soort), ["laser", "camera", "wacht", "laser", "camera"]);
  for (const soort of ["laser", "camera"]) { const g = v.filter(k => k.soort === soort); assert.equal(g[0].van, 0); assert.equal(g[g.length - 1].tot, 15); assert.equal(g[0].tot + 1, g[1].van); }
  assert.equal(C.rollenVoor(2).wacht, false); assert.equal(C.rollenVoor(3).wacht, true);
});

test("bluf: unieke kaarten, regels en minstens 8 hints", () => {
  assert.ok(C.KAARTEN.length >= 30); assert.equal(new Set(C.KAARTEN.map(k => k.naam)).size, C.KAARTEN.length);
  for (const k of C.KAARTEN) { assert.ok(C.kaartRegel(k).length > 10, k.id); assert.ok(C.maakHints(k).length >= 8, k.id); assert.ok(C.KLEUR_HEX[k.kleur], k.id); }
});
test("bluf: elke hint klopt met de kaart", () => {
  for (const k of C.KAARTEN) {
    const regel = C.kaartRegel(k), h = Object.fromEntries(C.maakHints(k).map(x => [x.id, x.tekst]));
    assert.ok(h.type.includes({ beloning: "beloning", valstrik: "valstrik", twist: "twist" }[k.type]), k.id);
    assert.ok(h.kleur.includes(k.kleur)); assert.equal(k.type, C.KIND[k.kind].type);
    assert.ok(h.begin.endsWith(k.naam[0].toUpperCase() + "."), k.id);
    assert.ok(h.eind.endsWith(k.naam.replace(/[^A-Za-z]/g, "").slice(-1).toUpperCase() + "."), k.id);
    const getallen = regel.match(/\d+/g); assert.equal(Boolean(h.getal), Boolean(getallen)); assert.equal(Boolean(h.geengetal), !getallen);
    if (h.getal) assert.ok(regel.includes(h.getal.match(/\d+/)[0]));
    for (const [id, tekst] of Object.entries(h)) if (id.startsWith("woord-")) assert.ok(regel.toLowerCase().includes(id.slice(6)), k.id);
    assert.equal(Boolean(h["woord-hoogste"]), regel.includes("hoogste"));
  }
});
test("bluf: hints worden verdeeld en zijn allemaal waar (komen uit de hintlijst)", () => {
  const k = C.KAARTEN[0], alle = new Set(C.maakHints(k).map(x => x.tekst)), d = C.deelHints(k, 5, C.maakRandom(2));
  assert.equal(d.length, 5); d.flat().forEach(x => assert.ok(alle.has(x.tekst)));
  assert.equal(new Set(d.flat().map(x => x.id)).size, d.flat().length);
});
const sp = (...inzetten) => inzetten.map(([stack, inzet], i) => ({ id: "p" + i, stack, inzet }));
const kaart = k => C.KAARTEN.find(x => x.kind === k);
test("bluf: regels per kaartsoort", () => {
  let r = C.losBluf({ kind: "winnaarKrijgt", n: 6 }, sp([10, 4], [10, 2], [10, 0]));
  assert.equal(r.mutaties.get("p0"), 2); assert.equal(r.mutaties.get("p1"), 0);
  r = C.losBluf({ kind: "winnaarVerdubbelt", m: 3 }, sp([10, 4], [10, 2]));
  assert.equal(r.mutaties.get("p0"), 8);
  r = C.losBluf({ kind: "potWinnaar" }, sp([10, 3], [10, 5], [10, 1]));
  assert.deepEqual([...r.mutaties.values()], [-3, 4, -1]);
  r = C.losBluf({ kind: "anderenVerliezen", n: 3 }, sp([10, 2], [10, 1], [2, 0]));
  assert.deepEqual([...r.mutaties.values()], [-2, -3, -2]);
  r = C.losBluf({ kind: "laagsteKrijgt", n: 4 }, sp([10, 3], [10, 1], [10, 2]));
  assert.deepEqual([...r.mutaties.values()], [0, 4, 0]);
  r = C.losBluf({ kind: "nietBieders", n: 3 }, sp([10, 0], [10, 2]));
  assert.deepEqual([...r.mutaties.values()], [3, -2]);
  r = C.losBluf({ kind: "winnaarVerliest", n: 5 }, sp([3, 3], [10, 1]));
  assert.deepEqual([...r.mutaties.values()], [-3, 0]);
  r = C.losBluf({ kind: "winnaarVerliestHelft" }, sp([9, 5], [10, 1]));
  assert.deepEqual([...r.mutaties.values()], [-4, 0]);
  r = C.losBluf({ kind: "winnaarGeeft", n: 2 }, sp([3, 3], [5, 0], [1, 0]));
  assert.deepEqual([...r.mutaties.values()], [-3, 1, 2]);
  r = C.losBluf({ kind: "ruil" }, sp([10, 5], [2, 0], [6, 2]));
  assert.deepEqual([...r.mutaties.values()], [-8, 8, 0]); assert.deepEqual(r.ruil, ["p0", "p1"]);
});
test("bluf: gelijke hoogste inzet geeft niemand de kaart", () => {
  for (const k of ["winnaarKrijgt", "potWinnaar", "winnaarVerliest", "ruil"]) {
    const r = C.losBluf({ ...kaart(k) }, sp([10, 3], [10, 3], [10, 1]));
    assert.equal(r.winnaar, null); assert.ok([...r.mutaties.values()].every(v => v === 0), k); assert.match(r.tekst, /Gelijke/);
  }
});
test("bluf: de regeltekst 'niemand betaalt' klopt met de uitkomst en stand wordt nooit negatief", () => {
  const r = C.maakRandom(11);
  for (let i = 0; i < 4000; i++) {
    const k = C.kies(C.KAARTEN, r), spelers = Array.from({ length: 2 + Math.floor(r() * 6) }, (_, j) => { const stack = Math.floor(r() * 16); return { id: "p" + j, stack, inzet: Math.floor(r() * (stack + 1)) }; });
    const u = C.losBluf(k, spelers);
    for (const s of spelers) assert.ok(s.stack + u.mutaties.get(s.id) >= 0, k.id);
    if (C.KIND[k.kind].betaalt === "Niemand betaalt zijn inzet." && k.kind !== "laagsteKrijgt" && k.kind !== "ruil") for (const s of spelers) if (s.id !== u.winnaar) assert.ok(u.mutaties.get(s.id) >= 0);
    if (k.kind === "winnaarVerliest" && u.winnaar) assert.ok(u.mutaties.get(u.winnaar) <= 0);
  }
});
test("bluf: robots bieden binnen hun stapel", () => {
  const r = C.maakRandom(5);
  for (const k of C.KAARTEN) for (const n of ["makkelijk", "normaal", "moeilijk"]) { const b = C.botInzet(k, 7, n, r); assert.ok(Number.isInteger(b) && b >= 0 && b <= 7); }
  assert.equal(C.botInzet(C.KAARTEN[0], 0, "moeilijk"), 0);
});

test("katapult-duel: arena's zijn geldig en wisselen", () => {
  const sleutels = new Set();
  for (let n = 2; n <= 8; n++) for (let s = 1; s <= 8; s++) {
    const a = C.maakArena(n, C.maakRandom(n * 100 + s));
    assert.equal(a.eilanden.length, n); assert.ok(C.THEMAS.some(t => t.id === a.thema));
    for (const e of a.eilanden) assert.ok(e.x - e.breed / 2 > 0 && e.x + e.breed / 2 < 1600);
    for (const o of a.obstakels) for (const t of [0, 100, 200, 300, 400]) { const p = C.obstakelPositie(o, t); assert.ok(p.y < 560 && p.y > 100, o.id); }
    sleutels.add(JSON.stringify(a));
  }
  assert.equal(sleutels.size, 56);
  assert.throws(() => C.maakArena(1)); assert.throws(() => C.maakArena(9));
});
test("wind blijft tussen -1 en 1 en verandert", () => {
  const a = C.maakArena(4, C.maakRandom(9)); let min = 9, max = -9;
  for (let t = 0; t < 4000; t += 10) { const w = C.windOp(a, t); assert.ok(w >= -1 && w <= 1); min = Math.min(min, w); max = Math.max(max, w); }
  assert.ok(max - min > 0.5);
});
test("schot: robots raken in de buurt, harder trekken = verder", () => {
  const van = { x: 300, y: 650 }, doel = { x: 1200, y: 650 };
  const dichtbij = (niveau, seed) => { const r = C.maakRandom(seed), trek = C.botRichting(van, doel, 0, niveau, r), s = C.schotBegin(van, trek); let min = 1e9; for (let t = 0; t < 300 && s.y < 950; t++) { C.schotStap(s, 0); min = Math.min(min, Math.hypot(s.x - doel.x, s.y - doel.y)); } return min; };
  let m = 0; for (let i = 1; i <= 20; i++) m += dichtbij("moeilijk", i); assert.ok(m / 20 < 120, "gemiddeld " + m / 20);
  const ver = t => { const s = C.schotBegin(van, [t, -t]); for (let i = 0; i < 400 && s.y < 950; i++) C.schotStap(s, 0); return s.x; };
  assert.ok(ver(1) > ver(0.5));
  const wind = C.schotBegin(van, [0.5, -0.5]), stil = C.schotBegin(van, [0.5, -0.5]);
  for (let i = 0; i < 60; i++) { C.schotStap(wind, 1); C.schotStap(stil, 0); } assert.ok(wind.x > stil.x);
});

test("dirigent: patronen geldig, transformaties behouden lengte", () => {
  assert.ok(C.PATRONEN.length >= 14); assert.equal(new Set(C.PATRONEN.map(p => p.id)).size, C.PATRONEN.length);
  for (const p of C.PATRONEN) { assert.match(p.s, /^[LRUD.]+$/); assert.equal(p.s.length % 8, 0); assert.ok(p.s.replace(/\./g, "").length >= 9, p.id); for (const f of C.TRANSFORMATIES) assert.equal(f(p.s).length, p.s.length); }
  assert.equal(C.TRANSFORMATIES[1]("LRUD"), "RLUD"); assert.equal(C.TRANSFORMATIES[2]("LRUD"), "LRDU");
});
test("dirigent: noten staan op volgorde in de tijd, binnen de baan, en tempo schaalt per niveau", () => {
  const r = C.maakRandom(4), lengte = {};
  for (const n of ["makkelijk", "normaal", "moeilijk"]) {
    const s = C.maakNoten(["p1", "p2"], n, r); lengte[n] = s.einde;
    s.noten.forEach((x, i) => { assert.ok(x.baan >= 0 && x.baan <= 3); if (i) assert.ok(x.t > s.noten[i - 1].t); });
    assert.ok(s.einde > s.noten[s.noten.length - 1].t);
  }
  assert.ok(lengte.makkelijk > lengte.moeilijk);
  assert.throws(() => C.maakNoten(["p1"], "nope"));
});
test("dirigent: beoordeling en sabotages", () => {
  assert.equal(C.beoordeelTik(0.05), "perfect"); assert.equal(C.beoordeelTik(-0.2), "goed"); assert.equal(C.beoordeelTik(0.4), null);
  assert.ok(Object.keys(C.SABOTAGES).length >= 7);
  for (const s of Object.values(C.SABOTAGES)) { assert.ok(s.cd >= 6000 && s.cd <= 9000); assert.ok(s.duur < s.cd); }
});
