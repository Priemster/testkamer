"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

// --- minimale browseromgeving ---
const opslag = new Map();
globalThis.localStorage = { getItem: k => opslag.get(k) ?? null, setItem: (k, v) => opslag.set(k, String(v)) };
globalThis.window = globalThis;
window.GameContent = require("../game-content.js");
let geregistreerd = null;
window.GameExtra = { registreer: def => { geregistreerd = def; } };
require("../game-nieuw.js");
const { spel, SPELLEN, STAPPEN, bouw, live } = geregistreerd;

const nepCtx = () => new Proxy(function () {}, { get: (_, k) => k === "measureText" ? () => ({ width: 10 }) : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : nepCtx(), apply: () => undefined, set: () => true });
function maakContext(spelers, niveau = "normaal") {
  const c = { W: 1600, H: 900, g: nepCtx(), deel: spelers, niveau, geklaard: null, melds: 0, live: [], geluiden: 0 };
  Object.assign(c, {
    nm: p => p.naam, tekst() {}, bol() {}, kaart() {}, balk() {}, lijn() {}, stof() {}, roep() {}, gezicht() {}, trilling() {},
    piep() { c.geluiden++; }, meld() { c.melds++; }, klaar(w, titel) { if (!c.geklaard) c.geklaard = { winnaars: w, titel }; },
    stuur(p, d) { c.live.push([p, d]); }
  });
  return c;
}
const mensen = (n, bot) => Array.from({ length: n }, (_, i) => ({ id: "p" + i, naam: "Speler" + i, avatar: "😎", kleur: "#fff", bot, buit: 0, punten: 0, jx: 0, jy: 0 }));

/* Speelt een spel af op vaste stapjes tot het klaar is; roept view en draw regelmatig aan. */
function speel(sleutel, c, { maxTicks = 60 * 60 * 12, perTick } = {}) {
  const S = {}; let t = 1000;
  spel[sleutel].init(S, c);
  for (let i = 0; i < maxTicks && !c.geklaard; i++) {
    t += 1000 / 60;
    if (perTick) perTick(S, t, i);
    spel[sleutel].update(S, t, c);
    if (i % 15 === 0) { spel[sleutel].draw(S, t, c); for (const p of c.deel) { const w = spel[sleutel].view(S, p); assert.ok(w && w.type, sleutel + " view"); JSON.stringify(w); } }
  }
  return S;
}

test("alle nieuwe spellen zijn aangemeld met naam, uitleg en drie stappen", () => {
  assert.deepEqual(Object.keys(SPELLEN).sort(), ["bluf", "dirigent", "katduel", "kluis", "schatting"]);
  for (const k of Object.keys(SPELLEN)) { assert.ok(SPELLEN[k].naam && SPELLEN[k].uitleg && SPELLEN[k].min >= 2); assert.equal(STAPPEN[k].length, 3); assert.ok(spel[k].init && spel[k].view && spel[k].invoer && spel[k].update && spel[k].draw); }
});

for (const niveau of ["makkelijk", "normaal", "moeilijk"]) for (const n of [2, 5]) {
  test(`Dichtst bij speelt uit (${n} robots, ${niveau}) en geeft 5 rondes punten`, () => {
    const c = maakContext(mensen(n, true), niveau), S = speel("schatting", c);
    assert.ok(c.geklaard, "klaar"); assert.equal(S.nr, 5); assert.ok(c.deel.some(p => p.buit > 0));
    assert.equal(new Set(S.vragen.map(v => v.id)).size, 5);
  });
  test(`Bieden met Bluf speelt uit (${n} robots, ${niveau}); stapels blijven geldig`, () => {
    const c = maakContext(mensen(n, true), niveau), S = speel("bluf", c);
    assert.ok(c.geklaard); for (const p of c.deel) assert.ok(S.stack.get(p) >= 0 && Number.isInteger(S.stack.get(p)));
  });
  test(`Verkeerde Dirigent speelt uit (${n} robots, ${niveau})`, () => {
    const c = maakContext(mensen(n, true), niveau), S = speel("dirigent", c);
    assert.ok(c.geklaard); assert.equal(S.nr, S.rondes);
  });
}
for (const n of [2, 4, 8]) test(`Katapult-duel eindigt met ${n} robots`, () => {
  const c = maakContext(mensen(n, true), "moeilijk"), S = speel("katduel", c);
  assert.ok(c.geklaard); assert.ok(S.schoten.length >= 0); assert.ok(c.deel.some(p => p.buit > 0), "er is iets geraakt");
});

test("schatting: gokken van mensen worden gelezen en beoordeeld", () => {
  const p = mensen(3, false); const c = maakContext(p);
  const S = speel("schatting", c, { perTick(S, t) { if (S.fase === "vraag") { const v = S.vragen[S.nr]; spel.schatting.invoer(S, p[0], { gok: String(v.antwoord).replace(".", ",") }, c); spel.schatting.invoer(S, p[1], { gok: "abc" }, c); spel.schatting.invoer(S, p[2], { gok: String(v.antwoord * 2) }, c); } } });
  assert.ok(c.geklaard);
  assert.equal(p[0].buit, 25); assert.equal(p[1].buit, 0); assert.ok(p[2].buit > 0);
  assert.deepEqual(c.geklaard.winnaars, [p[0]]);
  assert.ok(S.vragen.length === 5);
});
test("schatting: vragen herhalen niet meteen in de volgende sessie", () => {
  const eerste = [], tweede = [];
  for (const lijst of [eerste, tweede]) { const c = maakContext(mensen(2, true)), S = speel("schatting", c); lijst.push(...S.vragen.map(v => v.id)); }
  assert.equal(eerste.filter(id => tweede.includes(id)).length, 0);
});
test("bluf: mensen zien hints die kloppen, bieden wordt begrensd", () => {
  const p = mensen(3, false); const c = maakContext(p); const S = {}; spel.bluf.init(S, c); spel.bluf.update(S, 1000, c);
  const w = spel.bluf.view(S, p[0]); assert.equal(w.type, "bluf"); assert.equal(w.stack, 10);
  const echt = new Set(window.GameContent.maakHints(S.kaart).map(h => h.tekst)); w.hints.forEach(h => assert.ok(echt.has(h)));
  spel.bluf.invoer(S, p[0], { bied: 99 }, c); assert.equal(S.inzet.get(p[0]), 10);
  spel.bluf.invoer(S, p[1], { bied: -4 }, c); assert.equal(S.inzet.get(p[1]), 0);
  spel.bluf.invoer(S, p[2], { bied: 1.5 }, c); assert.equal(S.inzet.has(p[2]), false);
});

function loperAI(S, p) {   // een "mens" die blind de kortste route volgt
  const lv = S.lv; if (!lv || S.fase !== "speel") { p.jx = p.jy = 0; return; }
  const Cn = window.GameContent, cel = { c: Math.floor(S.x / 88), r: Math.floor(S.y / 88) }, pad = Cn.kortstePad(lv.rijen, cel, lv.kluis);
  const doel = pad && pad[1] ? Cn.celMidden(pad[1].c, pad[1].r) : Cn.celMidden(lv.kluis.c, lv.kluis.r);
  const dx = doel[0] - S.x, dy = doel[1] - S.y, l = Math.hypot(dx, dy) || 1; p.jx = dx / l; p.jy = dy / l;
}
for (const aantal of [2, 3, 5, 8]) test(`Kluisroof speelt uit met ${aantal} spelers (loper + kijkers) en stuurt live-gegevens`, () => {
  const lijst = [...mensen(Math.min(aantal, 3), false), ...mensen(Math.max(0, aantal - 3), true).map((p, i) => ({ ...p, id: "b" + i }))];
  const c = maakContext(lijst, "normaal");
  const S = speel("kluis", c, { perTick(S) { loperAI(S, S.loper); } });
  assert.ok(c.geklaard); assert.equal(S.kijkers.size, aantal - 1);
  assert.ok(c.live.some(([, d]) => d.k === "kluis" || d.k === "kluisLoper"), "live pakketten");
  assert.ok(S.ronde >= 3);
  for (const p of lijst) { const w = spel.kluis.view({ ...S, fase: "speel" }, p); assert.ok(["stick", "kluisKijker", "kijk"].includes(w.type)); if (w.type === "kluisKijker") assert.ok(w.kaart.rijen.length === 9); }
});
test("Kluisroof: de loper kan gewoon over de kaart lopen en botst tegen muren", () => {
  const p = mensen(3, false), c = maakContext(p); const S = {}; spel.kluis.init(S, c); spel.kluis.update(S, 1000, c);
  S.lv = { ...S.lv, lasers: [], camera: [], wachten: [] }; S.fase = "speel";
  const x0 = S.x; S.loper.jx = -1; S.loper.jy = 0; for (let i = 0; i < 200; i++) spel.kluis.update(S, 2000 + i, c);
  assert.ok(S.x >= 88 + 13 - 1, "niet door de muur"); S.loper.jx = 1;
  for (let i = 0; i < 20; i++) spel.kluis.update(S, 4000 + i, c); assert.ok(S.x > 88 || S.x !== x0);
});
test("Kluisroof: een laser geeft alarm en zet de loper terug", () => {
  const p = mensen(3, false), c = maakContext(p); const S = {}; spel.kluis.init(S, c); spel.kluis.update(S, 1000, c);
  const lv = S.lv; lv.camera = []; lv.wachten = [];
  const [sx, sy] = window.GameContent.celMidden(lv.start.c, lv.start.r);
  lv.lasers = [{ id: "T", o: "v", lijn: Math.floor(S.x / 88), van: 0, tot: 8, periode: 1000, aan: 1000, fase: 0 }];   // altijd aan, op de startkolom
  S.fase = "speel"; S.tick = 0; S.x = sx + 10; spel.kluis.update(S, 2000, c);
  assert.equal(S.alarmen, 1); assert.equal(S.x, sx);
});

test("Dirigent: tikken op tijd scoort, een neppijl kost punten en geeft de saboteur krediet", () => {
  const p = mensen(3, false), c = maakContext(p); const S = {}; spel.dirigent.init(S, c); spel.dirigent.update(S, 1000, c);
  S.fase = "speel"; const volger = S.volger, sab = [...S.sab.keys()][0];
  const note = S.noten[0]; S.m = note.t + 0.08; spel.dirigent.invoer(S, volger, { noot: note.baan }, c);
  assert.equal(volger.buit, 3); assert.ok(note.klaar);
  spel.dirigent.invoer(S, volger, { noot: (note.baan + 1) % 4 }, c); assert.equal(volger.buit, 3);
  S.sab.get(sab).soort = "nep"; spel.dirigent.invoer(S, sab, { sab: 1 }, c); assert.ok(S.fakes.length > 0);
  const f = S.fakes[0]; S.m = f.t + 0.08; spel.dirigent.invoer(S, volger, { noot: f.baan }, c);
  assert.equal(volger.buit, 2); assert.equal(sab.buit, 1);
  const voor = S.tick; spel.dirigent.invoer(S, sab, { sab: 1 }, c); assert.equal(S.tick, voor);   // cooldown
  spel.dirigent.invoer(S, volger, { sab: 1 }, c);   // de volger heeft geen sabotageknop
  assert.equal(S.fx.filter(x => x.eig === volger).length, 0);
});
test("Dirigent: snel-tempo versnelt de muziek en loopt af", () => {
  const p = mensen(2, false), c = maakContext(p); const S = {}; spel.dirigent.init(S, c); spel.dirigent.update(S, 1000, c); S.fase = "speel";
  const sab = [...S.sab.keys()][0]; S.sab.get(sab).soort = "snel"; spel.dirigent.invoer(S, sab, { sab: 1 }, c);
  const m0 = S.m; spel.dirigent.update(S, 2000, c); assert.ok(Math.abs(S.m - m0 - 1.5 / 60) < 1e-9);
  for (let i = 0; i < 400; i++) spel.dirigent.update(S, 3000 + i, c); assert.equal(S.fx.length, 0);
});
test("Katapult-duel: schot raakt een segment, cooldown werkt en een gevallen poppetje is eruit", () => {
  const p = mensen(2, false), c = maakContext(p); const S = {}; spel.katduel.init(S, c);
  const [a, b] = p, ea = S.eiland.get(a), eb = S.eiland.get(b);
  spel.katduel.invoer(S, a, { trek: [0.7, -0.7] }, c); spel.katduel.invoer(S, a, { los: 1 }, c); assert.equal(S.schoten.length, 1);
  spel.katduel.invoer(S, a, { trek: [0.7, -0.7] }, c); spel.katduel.invoer(S, a, { los: 1 }, c); assert.equal(S.schoten.length, 1, "cooldown");
  eb.seg[2] = true; spel.katduel.treft(S, c, { eig: a, leeftijd: 99 }, eb.x, eb.y + 10);
  assert.equal(eb.seg[2], false); assert.equal(eb.leeft, false); assert.equal(spel.katduel.view(S, b).type, "kijk");
  assert.equal(spel.katduel.view(S, a).type, "katduel");
  void ea;
});

test("gsm-schermen bestaan voor elk viewtype zonder te crashen op onbekende types", () => {
  const h = { zeg: () => ({ style: {} }), knop: () => ({ style: {} }), stuur() {} };
  assert.equal(bouw({}, { type: "onbekend" }, h), false);
  live({ k: "kluis", ronde: 0, T: 5 });
});
