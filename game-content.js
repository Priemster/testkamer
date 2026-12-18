/* Inhoud en spelregels voor de nieuwe spellen: Dichtst bij, Kluisroof, Bieden met Bluf, Katapult-duel en De Verkeerde Dirigent.
   Alles hier is "puur" (geen canvas, geen netwerk), zodat het met node getest kan worden. */
(function (root, factory) {
  const content = factory();
  if (typeof module === "object" && module.exports) module.exports = content;
  else root.GameContent = content;
})(globalThis, function () {
  "use strict";

  /* ---------- gedeelde hulpjes ---------- */
  function maakRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const kies = (lijst, random = Math.random) => lijst[Math.floor(random() * lijst.length)];
  function schud(lijst, random = Math.random) {
    const r = [...lijst];
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
  const tussen = (a, b, random = Math.random) => a + random() * (b - a);
  const geheel = (a, b, random = Math.random) => Math.floor(tussen(a, b + 1, random));
  const klem = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Variatie: kies items die de laatste keren niet aan bod kwamen. `recent` staat oudste → nieuwste. */
  function kiesVers(ids, recent, aantal, random = Math.random) {
    const nieuw = schud(ids.filter(id => !recent.includes(id)), random);
    const oud = recent.filter(id => ids.includes(id));          // het langst geleden eerst
    return [...nieuw, ...oud].slice(0, aantal);
  }
  function onthoud(recent, gekozen, max) {
    return [...recent.filter(id => !gekozen.includes(id)), ...gekozen].slice(-max);
  }

  /* ================= 1. DICHTST BIJ (schattingsvragen) ================= */
  const JAAR = "jaar";
  // [id, categorie, vraag, antwoord, eenheid, toelichting]
  const SCHATTING_RIJEN = [
    ["atomium-hoogte", "België", "Hoe hoog is het Atomium in Brussel?", 102, "meter"],
    ["atomium-bollen", "België", "Uit hoeveel bollen bestaat het Atomium?", 9, "bollen"],
    ["atomium-jaar", "België", "In welk jaar werd het Atomium gebouwd voor de wereldtentoonstelling?", 1958, JAAR, "Het was het icoon van Expo 58."],
    ["botrange", "België", "Hoe hoog ligt het hoogste punt van België, de Signal de Botrange?", 694, "meter", "Het ligt in de Hoge Venen."],
    ["kustlengte", "België", "Hoe lang is de Belgische kust?", 67, "kilometer"],
    ["provincies", "België", "Hoeveel provincies heeft België (het Brussels Gewest niet meegerekend)?", 10, "provincies"],
    ["kamerzetels", "België", "Hoeveel zetels telt de Kamer van volksvertegenwoordigers?", 150, "zetels"],
    ["belfort-hoogte", "België", "Hoe hoog is het Belfort van Brugge?", 83, "meter"],
    ["belfort-treden", "België", "Hoeveel trappen moet je op naar de top van het Belfort van Brugge?", 366, "treden"],
    ["rombouts-treden", "België", "Hoeveel treden telt de Sint-Romboutstoren in Mechelen?", 538, "treden"],
    ["rombouts-hoogte", "België", "Hoe hoog is de Sint-Romboutstoren in Mechelen?", 97.3, "meter", "Net geen 100 meter."],
    ["belgie-oppervlak", "België", "Hoe groot is de oppervlakte van België?", 30689, "km²"],
    ["onafhankelijk", "België", "In welk jaar werd België onafhankelijk?", 1830, JAAR],
    ["waterloo", "België", "In welk jaar werd de Slag bij Waterloo uitgevochten?", 1815, JAAR],
    ["tdf-eerste", "België", "In welk jaar werd de allereerste Tour de France gereden?", 1903, JAAR],
    ["filip", "België", "In welk jaar werd Filip koning der Belgen?", 2013, JAAR],
    ["btw", "België", "Hoeveel procent bedraagt het standaard-btw-tarief in België?", 21, "procent"],
    ["snelweg", "België", "Wat is de maximumsnelheid op de Belgische snelwegen?", 120, "km/u"],
    ["neuhaus", "België", "In welk jaar vond Jean Neuhaus de praline uit?", 1912, JAAR],
    ["eiffel-hoogte", "Wereld", "Hoe hoog is de Eiffeltoren, antenne inbegrepen?", 330, "meter"],
    ["eiffel-treden", "Wereld", "Hoeveel treden telt de Eiffeltoren vanaf de esplanade tot de top?", 1665, "treden", "Bezoekers mogen de trap alleen tot de tweede verdieping nemen (674 treden)."],
    ["eiffel-jaar", "Wereld", "In welk jaar werd de Eiffeltoren voltooid?", 1889, JAAR],
    ["burj", "Wereld", "Hoe hoog is de Burj Khalifa in Dubai?", 828, "meter"],
    ["everest", "Wereld", "Hoe hoog is de Mount Everest volgens de officiële meting van 2020?", 8849, "meter", "Exact 8848,86 meter, afgerond."],
    ["big-ben", "Wereld", "Hoe hoog is de Elizabeth Tower, de toren van Big Ben?", 96, "meter"],
    ["vrijheidsbeeld", "Wereld", "Hoe hoog is het Vrijheidsbeeld in New York, sokkel inbegrepen?", 93, "meter"],
    ["witte-huis", "Wereld", "Hoeveel kamers telt het Witte Huis in Washington?", 132, "kamers"],
    ["usa-sterren", "Wereld", "Hoeveel sterren staan er op de Amerikaanse vlag?", 50, "sterren"],
    ["usa-strepen", "Wereld", "Hoeveel strepen heeft de Amerikaanse vlag?", 13, "strepen"],
    ["eu-sterren", "Wereld", "Hoeveel sterren staan er op de Europese vlag?", 12, "sterren"],
    ["vn", "Wereld", "Hoeveel lidstaten heeft de Verenigde Naties?", 193, "landen"],
    ["eu-landen", "Wereld", "Hoeveel lidstaten telt de Europese Unie?", 27, "landen"],
    ["rusland-zones", "Wereld", "Hoeveel tijdzones telt Rusland?", 11, "tijdzones"],
    ["maan-afstand", "Ruimte", "Wat is de gemiddelde afstand tussen de aarde en de maan?", 384400, "km"],
    ["lichtsnelheid", "Ruimte", "Hoeveel kilometer per seconde legt licht af in vacuüm?", 299792, "km/s"],
    ["zon-afstand", "Ruimte", "Wat is de gemiddelde afstand tussen de aarde en de zon?", 149.6, "miljoen km"],
    ["licht-zon", "Ruimte", "Hoeveel seconden doet zonlicht erover om de aarde te bereiken?", 499, "seconden", "Dat is ongeveer 8 minuten en 19 seconden."],
    ["planeten", "Ruimte", "Hoeveel planeten telt ons zonnestelsel?", 8, "planeten"],
    ["manen-mars", "Ruimte", "Hoeveel manen heeft Mars?", 2, "manen"],
    ["mars-jaar", "Ruimte", "Hoeveel aardse dagen duurt een jaar op Mars?", 687, "dagen"],
    ["aarde-diameter", "Ruimte", "Wat is de middellijn van de aarde aan de evenaar?", 12756, "km"],
    ["aarde-omtrek", "Ruimte", "Hoe lang is de omtrek van de aarde langs de evenaar?", 40075, "km"],
    ["maanlanding", "Geschiedenis", "In welk jaar zette de mens voor het eerst voet op de maan?", 1969, JAAR],
    ["titanic", "Geschiedenis", "In welk jaar zonk de Titanic?", 1912, JAAR],
    ["berlijnse-muur", "Geschiedenis", "In welk jaar viel de Berlijnse Muur?", 1989, JAAR],
    ["olympisch-eerste", "Geschiedenis", "In welk jaar waren de eerste moderne Olympische Spelen in Athene?", 1896, JAAR],
    ["sputnik", "Geschiedenis", "In welk jaar lanceerde de Sovjet-Unie de Spoetnik, de eerste satelliet?", 1957, JAAR],
    ["wo1", "Geschiedenis", "In welk jaar begon de Eerste Wereldoorlog?", 1914, JAAR],
    ["wo2", "Geschiedenis", "In welk jaar eindigde de Tweede Wereldoorlog in Europa?", 1945, JAAR],
    ["honderdjarig", "Geschiedenis", "Hoeveel jaar duurde de Honderdjarige Oorlog (1337 tot 1453)?", 116, "jaar", "Ze heet dus eigenlijk niet eens helemaal juist."],
    ["euro-cash", "Geschiedenis", "In welk jaar kwamen de eurobiljetten en -munten in omloop?", 2002, JAAR],
    ["iphone", "Techniek", "In welk jaar kwam de eerste iPhone uit?", 2007, JAAR],
    ["google", "Techniek", "In welk jaar werd Google opgericht?", 1998, JAAR],
    ["facebook", "Techniek", "In welk jaar werd Facebook opgericht?", 2004, JAAR],
    ["youtube", "Techniek", "In welk jaar werd YouTube opgericht?", 2005, JAAR],
    ["a380", "Techniek", "Hoe groot is de spanwijdte van een Airbus A380?", 79.8, "meter"],
    ["botten", "Lichaam", "Hoeveel botten heeft een volwassen mens?", 206, "botten"],
    ["tanden", "Lichaam", "Hoeveel tanden heeft een volwassen mens (verstandskiezen inbegrepen)?", 32, "tanden"],
    ["ribben", "Lichaam", "Hoeveel ribben heeft een mens in totaal?", 24, "ribben"],
    ["chromosomen", "Lichaam", "Hoeveel chromosomen zitten er in een menselijke lichaamscel?", 46, "chromosomen"],
    ["bloed", "Lichaam", "Hoeveel liter bloed heeft een volwassene ongeveer?", 5, "liter", "Gemiddeld tussen 4,5 en 5,5 liter."],
    ["marathon", "Sport", "Hoe lang is een marathon?", 42.195, "km"],
    ["basketring", "Sport", "Op welke hoogte hangt een basketbalring?", 3.05, "meter"],
    ["volleynet", "Sport", "Hoe hoog hangt het net bij volleybal voor heren?", 2.43, "meter"],
    ["voetbaldoel", "Sport", "Hoe breed is een voetbaldoel (binnenmaat)?", 7.32, "meter"],
    ["dartbord", "Sport", "Op welke hoogte hangt het midden (de bullseye) van een dartbord?", 1.73, "meter"],
    ["bolt", "Sport", "Wat is het wereldrecord op de 100 meter (Usain Bolt)?", 9.58, "seconden"],
    ["hoogspringen", "Sport", "Wat is het wereldrecord hoogspringen bij de mannen?", 2.45, "meter"],
    ["schaakbord", "Sport", "Uit hoeveel vakjes bestaat een schaakbord?", 64, "vakjes"],
    ["darts-max", "Sport", "Wat is de hoogste score met drie darts in één beurt?", 180, "punten"],
    ["zwembad", "Sport", "Hoeveel liter water zit er minstens in een olympisch zwembad?", 2500000, "liter", "50 × 25 × 2 meter = 2 500 kubieke meter."],
    ["cola", "Eten & drinken", "Hoeveel gram suiker zit er in één liter gewone Coca-Cola?", 106, "gram"],
    ["nutella", "Eten & drinken", "Hoeveel kilocalorieën zitten er in 100 gram Nutella?", 539, "kcal"],
    ["munt-2", "Dagelijks", "Hoeveel gram weegt een munt van 2 euro?", 8.5, "gram"],
    ["a4", "Dagelijks", "Hoe lang is de lange zijde van een A4-blad?", 297, "millimeter"],
    ["piano", "Dagelijks", "Hoeveel toetsen heeft een standaardpiano?", 88, "toetsen"],
    ["seconden-dag", "Dagelijks", "Hoeveel seconden telt een dag?", 86400, "seconden"],
    ["minuten-week", "Dagelijks", "Hoeveel minuten telt een week?", 10080, "minuten"],
    ["uren-jaar", "Dagelijks", "Hoeveel uren telt een gewoon jaar van 365 dagen?", 8760, "uren"],
    ["water-gram", "Dagelijks", "Hoeveel gram weegt een liter water?", 1000, "gram"],
    ["goud", "Wetenschap", "Wat is het atoomnummer van goud?", 79, ""],
    ["nulpunt", "Wetenschap", "Bij hoeveel graden Celsius ligt het absolute nulpunt?", -273.15, "°C"],
    ["geluid", "Wetenschap", "Hoeveel meter per seconde legt geluid af in lucht van 20 °C?", 343, "m/s"]
  ];
  const SCHATTING = SCHATTING_RIJEN.map(([id, cat, vraag, antwoord, eenheid, toelichting]) => ({ id, cat, vraag, antwoord, eenheid, toelichting: toelichting || "" }));

  /* Typ-invoer → getal. Begrijpt "1665", "1.665", "1 665", "42,195", "3.05", "−273,15" en "2.500.000". */
  function parseGetal(tekst) {
    if (tekst == null) return null;
    let s = String(tekst).trim().replace(/[\u00a0\u202f\s']/g, "").replace(/[−–]/g, "-");
    if (!s || s.length > 18 || !/^-?[\d.,]+$/.test(s)) return null;
    const negatief = s[0] === "-"; if (negatief) s = s.slice(1);
    if (!s || /^[.,]|[.,]$/.test(s) || /[.,]{2}/.test(s)) return null;
    const punten = (s.match(/\./g) || []).length, komma = (s.match(/,/g) || []).length;
    let n;
    if (punten && komma) {
      const dec = s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : ".", dup = dec === "," ? "." : ",";
      if (s.split(dec).length > 2 || s.indexOf(dup) > s.lastIndexOf(dec)) return null;
      const [heel, deel] = s.split(dec);
      if (!new RegExp("^\\d{1,3}(\\" + dup + "\\d{3})*$").test(heel)) return null;
      n = Number(heel.split(dup).join("") + "." + deel);
    } else if (punten > 1 || komma > 1) {
      const sep = punten > 1 ? "." : ",";
      if (!new RegExp("^\\d{1,3}(\\" + sep + "\\d{3})+$").test(s)) return null;
      n = Number(s.split(sep).join(""));
    } else if (punten === 1 || komma === 1) {
      const sep = punten ? "." : ",", [a, b] = s.split(sep);
      // "1.665" is op een Belgische gsm duizendvijfhonderd…, "1,665" een decimaal
      n = sep === "." && /^[1-9]\d{0,2}$/.test(a) && /^\d{3}$/.test(b) ? Number(a + b) : Number(a + "." + b);
    } else n = Number(s);
    if (!Number.isFinite(n)) return null;
    return negatief ? -n : n;
  }

  function formatGetal(n, groepeer = true) {
    if (!Number.isFinite(n)) return "?";
    const afgerond = Math.round(n * 1e6) / 1e6, neg = afgerond < 0;
    let [heel, deel] = Math.abs(afgerond).toString().split(".");
    if (groepeer) heel = heel.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
    return (neg ? "−" : "") + heel + (deel ? "," + deel : "");
  }
  const formatAntwoord = v => formatGetal(v.antwoord, v.eenheid !== JAAR) + (v.eenheid ? " " + v.eenheid : "");

  /* Rangschikking: dichtste gok wint. Plaats 1 = 3 punten, plaats 2 = 2, plaats 3 = 1; precies raak = +2. */
  function rangschik(gokken, antwoord) {
    const lijst = gokken.map(g => ({ id: g.id, waarde: g.waarde, afstand: g.waarde == null ? Infinity : Math.abs(g.waarde - antwoord) }));
    const afstanden = [...new Set(lijst.filter(g => g.afstand !== Infinity).map(g => g.afstand))].sort((a, b) => a - b);
    return lijst.map(g => {
      const plaats = g.afstand === Infinity ? null : afstanden.indexOf(g.afstand) + 1;
      const punten = plaats == null ? 0 : [0, 3, 2, 1][plaats] || 0;
      return { ...g, plaats, punten: punten + (g.afstand === 0 ? 2 : 0) };
    }).sort((a, b) => a.afstand - b.afstand);
  }

  function botGok(antwoord, niveau, random = Math.random) {
    const spreiding = { makkelijk: 0.9, normaal: 0.45, moeilijk: 0.18 }[niveau];
    if (spreiding == null) throw new RangeError("Onbekend niveau: " + niveau);
    const gauss = (random() + random() + random() + random() - 2) * 1.7;
    let gok = antwoord === 0 ? gauss * 10 : antwoord > 0 ? antwoord * Math.exp(gauss * spreiding) : antwoord - Math.abs(antwoord) * gauss * spreiding;
    const grootte = Math.abs(gok), decimalen = grootte >= 100 ? 0 : grootte >= 10 ? 1 : 2;
    if (grootte >= 1000) { const stap = Math.pow(10, Math.floor(Math.log10(grootte)) - 1); gok = Math.round(gok / stap) * stap; }
    else gok = Math.round(gok * Math.pow(10, decimalen)) / Math.pow(10, decimalen);
    return gok;
  }

  /* ================= 2. KLUISROOF / LASERVELD ================= */
  const KLUIS = { B: 16, R: 9, CEL: 88, X0: 96, Y0: 72, LOPER_R: 13, SNELHEID: 5.2, DT: 300 };

  const PLATTEGRONDEN = [
    { id: "bank", naam: "Bankkluis", rijen: [
      "################",
      "#S.....#.......#",
      "#......#..####.#",
      "#..##..#..#..#.#",
      "#..##.....#..#.#",
      "#......#..####.#",
      "#......#......K#",
      "#..............#",
      "################"] },
    { id: "doolhof", naam: "Doolhof", rijen: [
      "################",
      "#S.#.....#.....#",
      "#..#.###.#.###.#",
      "#..#.#.....#...#",
      "#....#.#####.#.#",
      "#.####.#...#.#.#",
      "#......#.#...#.#",
      "#.######.#####K#",
      "################"] },
    { id: "museum", naam: "Museum", rijen: [
      "################",
      "#S...#.....#...#",
      "#....#.....#...#",
      "#....#.....#...#",
      "#..............#",
      "#....#.....#...#",
      "#....#.....#...#",
      "#....#.....#..K#",
      "################"] },
    { id: "kruis", naam: "Dakterras", rijen: [
      "################",
      "#S.....##......#",
      "#.####.##.####.#",
      "#.#..#....#..#.#",
      "#.#..#.##.#..#.#",
      "#.####.##.####.#",
      "#......##......#",
      "#.####....####K#",
      "################"] },
    { id: "zigzag", naam: "Zigzag-gang", rijen: [
      "################",
      "#S.............#",
      "######.#########",
      "#..............#",
      "#.##############",
      "#..............#",
      "######.#########",
      "#.............K#",
      "################"] },
    { id: "pilaren", naam: "Zaal met pilaren", rijen: [
      "################",
      "#S.............#",
      "#..#..#..#..#..#",
      "#..............#",
      "#..#..#..#..#..#",
      "#..............#",
      "#..#..#..#..#..#",
      "#.............K#",
      "################"] },
    { id: "vleugels", naam: "Twee vleugels", rijen: [
      "################",
      "#S....#..#.....#",
      "#.....#..#.....#",
      "#.....#..#.....#",
      "#..............#",
      "#.....#..#.....#",
      "#.....#..#.....#",
      "#.....#..#....K#",
      "################"] },
    { id: "kantoor", naam: "Kantoorgang", rijen: [
      "################",
      "#S..#..#..#...K#",
      "#...#..#..#....#",
      "##.####.####.###",
      "#..............#",
      "###.####.####.##",
      "#...#..#..#....#",
      "#...#..#..#....#",
      "################"] },
    { id: "wirwar", naam: "Wirwar", rijen: [
      "################",
      "#S...#.....#...#",
      "#.##.#.###.#.#.#",
      "#.#..#.#...#.#.#",
      "#.#.##.#.###.#.#",
      "#.#....#.....#.#",
      "#.######.#####.#",
      "#........#....K#",
      "################"] }
  ];

  function spiegelRijen(rijen, x, y) {
    let r = rijen.map(rij => (x ? [...rij].reverse().join("") : rij));
    if (y) r = [...r].reverse();
    return r;
  }
  const zoek = (rijen, teken) => { for (let r = 0; r < rijen.length; r++) { const c = rijen[r].indexOf(teken); if (c >= 0) return { c, r }; } return null; };
  const isMuur = (rijen, c, r) => c < 0 || r < 0 || r >= rijen.length || c >= rijen[0].length || rijen[r][c] === "#";
  const celMidden = (c, r) => [(c + 0.5) * KLUIS.CEL, (r + 0.5) * KLUIS.CEL];
  const BUREN = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function kortstePad(rijen, van, naar) {
    const B = rijen[0].length, vorige = new Map(), wachtrij = [van];
    vorige.set(van.r * B + van.c, null);
    for (let i = 0; i < wachtrij.length; i++) {
      const cel = wachtrij[i];
      if (cel.c === naar.c && cel.r === naar.r) break;
      for (const [dc, dr] of BUREN) {
        const c = cel.c + dc, r = cel.r + dr, sleutel = r * B + c;
        if (isMuur(rijen, c, r) || vorige.has(sleutel)) continue;
        vorige.set(sleutel, cel); wachtrij.push({ c, r });
      }
    }
    if (!vorige.has(naar.r * B + naar.c)) return null;
    const pad = []; let cel = naar;
    while (cel) { pad.unshift({ c: cel.c, r: cel.r }); cel = vorige.get(cel.r * B + cel.c); }
    return pad;
  }

  /* --- gevaren op een tijdstip t (ms sinds het begin van de ronde) --- */
  const laserAan = (l, t) => ((t + l.fase) % l.periode) < l.aan;
  const camHoek = (cam, t) => cam.hoek0 + cam.amp * Math.sin((t + cam.fase) / cam.periode * Math.PI * 2);
  function laserDekt(l, c, r) { return l.o === "h" ? r === l.lijn && c >= l.van && c <= l.tot : c === l.lijn && r >= l.van && r <= l.tot; }

  function wachtPositie(w, t) {
    const lengte = w.totaal, af = (t * w.snelheid) % (lengte * 2), s = af <= lengte ? af : lengte * 2 - af;
    let rest = s;
    for (let i = 0; i + 1 < w.pad.length; i++) {
      const a = w.pad[i], b = w.pad[i + 1], seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (rest <= seg || i === w.pad.length - 2) { const f = seg ? Math.min(1, rest / seg) : 0; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
      rest -= seg;
    }
    return { x: w.pad[0].x, y: w.pad[0].y };
  }
  function maakWacht(cellen, snelheidCellenPerSeconde) {
    const pad = cellen.map(({ c, r }) => { const [x, y] = celMidden(c, r); return { x, y }; });
    let totaal = 0; for (let i = 0; i + 1 < pad.length; i++) totaal += Math.hypot(pad[i + 1].x - pad[i].x, pad[i + 1].y - pad[i].y);
    return { cellen, pad, totaal: Math.max(1, totaal), snelheid: snelheidCellenPerSeconde * KLUIS.CEL / 1000 };
  }

  function cameraZietPunt(level, cam, t, x, y, marge = 0) {
    const [cx, cy] = celMidden(cam.c, cam.r), dx = x - cx, dy = y - cy, afstand = Math.hypot(dx, dy);
    if (afstand > cam.bereik || afstand < KLUIS.CEL * 0.6) return false;
    let verschil = Math.atan2(dy, dx) - camHoek(cam, t);
    verschil = Math.atan2(Math.sin(verschil), Math.cos(verschil));
    if (Math.abs(verschil) > cam.halfhoek + marge) return false;
    const stappen = Math.ceil(afstand / 14);
    for (let i = 1; i < stappen; i++) {                       // zicht geblokkeerd door een muur?
      const f = i / stappen, px = cx + dx * f, py = cy + dy * f;
      const c = Math.floor(px / KLUIS.CEL), r = Math.floor(py / KLUIS.CEL);
      if (!(c === cam.c && r === cam.r) && isMuur(level.rijen, c, r)) return false;
    }
    return true;
  }

  /* Gevaar voor een speler op positie x,y (px in kaartruimte) — dit is de echte spelregel. */
  function gevaarOp(level, t, x, y) {
    const c = Math.floor(x / KLUIS.CEL), r = Math.floor(y / KLUIS.CEL), band = 12 + KLUIS.LOPER_R;
    for (const l of level.lasers) {
      if (!laserAan(l, t)) continue;
      const [lx, ly] = celMidden(l.o === "h" ? l.van : l.lijn, l.o === "h" ? l.lijn : l.van);
      if (l.o === "h") { if (Math.abs(y - ly) < band && x >= l.van * KLUIS.CEL && x <= (l.tot + 1) * KLUIS.CEL) return "laser"; }
      else if (Math.abs(x - lx) < band && y >= l.van * KLUIS.CEL && y <= (l.tot + 1) * KLUIS.CEL) return "laser";
    }
    for (const w of level.wachten) { const p = wachtPositie(w, t); if (Math.hypot(p.x - x, p.y - y) < KLUIS.CEL * 0.42) return "wacht"; }
    return null;
  }
  const cameraGevaar = (level, t, x, y) => level.camera.some(cam => cameraZietPunt(level, cam, t, x, y));

  /* Voorzichtige variant per cel, voor de oplosbaarheidscontrole. */
  function celGevaarlijk(level, t, c, r) {
    for (const l of level.lasers) {
      if (!laserDekt(l, c, r)) continue;
      if (laserAan(l, t) || laserAan(l, t - 140) || laserAan(l, t + 140)) return true;
    }
    const [x, y] = celMidden(c, r);
    for (const w of level.wachten) { const p = wachtPositie(w, t); if (Math.hypot(p.x - x, p.y - y) < KLUIS.CEL * 0.95) return true; }
    for (const cam of level.camera) if (cameraZietPunt(level, cam, t, x, y, 0.12)) return true;
    return false;
  }

  /* Kan een team in de tijd van de kluis komen? Zoekt in tijdstappen van 0,3 s (iets sneller dan de loper). */
  function eersteAankomst(level) {
    const { B, R } = level, stappen = Math.floor(level.tijd * 1000 / KLUIS.DT);
    let huidig = new Uint8Array(B * R); huidig[level.start.r * B + level.start.c] = 1;
    for (let s = 0; s < stappen; s++) {
      const volgend = new Uint8Array(B * R), t0 = s * KLUIS.DT, tm = t0 + KLUIS.DT * 0.5, t1 = t0 + KLUIS.DT;
      for (let i = 0; i < B * R; i++) {
        if (!huidig[i]) continue;
        const c = i % B, r = Math.floor(i / B);
        if (!celGevaarlijk(level, t1, c, r)) volgend[i] = 1;
        for (const [dc, dr] of BUREN) {
          const nc = c + dc, nr = r + dr;
          if (isMuur(level.rijen, nc, nr)) continue;
          if (nc === level.kluis.c && nr === level.kluis.r) return t1;
          const j = nr * B + nc;
          if (volgend[j]) continue;
          if (!celGevaarlijk(level, tm, nc, nr) && !celGevaarlijk(level, t1, nc, nr) && !celGevaarlijk(level, t0 + KLUIS.DT * 0.25, c, r)) volgend[j] = 1;
        }
      }
      huidig = volgend;
    }
    return null;
  }

  function startVeilig(level) {
    for (let t = 0; t <= level.tijd * 1000; t += 150) {
      for (const [dc, dr] of [[0, 0], ...BUREN]) {
        const c = level.start.c + dc, r = level.start.r + dr;
        if (!isMuur(level.rijen, c, r) && celGevaarlijk(level, t, c, r)) return false;
      }
    }
    return true;
  }
  const valideer = level => { if (!startVeilig(level)) return false; const t = eersteAankomst(level); return t != null && t <= level.tijd * 1000 * 0.6; };

  const KLUIS_NIVEAU = {
    makkelijk: { lasers: 2, extra: 1, camera: 1, wachten: 0, tijd: 90, alarmen: 4, scan: 6500 },
    normaal: { lasers: 3, extra: 1, camera: 2, wachten: 1, tijd: 80, alarmen: 3, scan: 8500 },
    moeilijk: { lasers: 4, extra: 2, camera: 3, wachten: 2, tijd: 70, alarmen: 3, scan: 11000 }
  };

  function laserOpPad(level, pad, bezet, random) {
    for (let poging = 0; poging < 40; poging++) {
      const k = geheel(2, pad.length - 3, random), vorige = pad[k - 1], cel = pad[k], volgende = pad[k + 1];
      if (!vorige || !volgende) continue;
      const horizontaal = vorige.r === cel.r && volgende.r === cel.r, verticaal = vorige.c === cel.c && volgende.c === cel.c;
      if (!horizontaal && !verticaal) continue;
      if (Math.abs(cel.c - level.start.c) + Math.abs(cel.r - level.start.r) < 3) continue;
      if (Math.abs(cel.c - level.kluis.c) + Math.abs(cel.r - level.kluis.r) < 2) continue;
      if (bezet.some(b => Math.abs(b.c - cel.c) + Math.abs(b.r - cel.r) < 3)) continue;
      const o = horizontaal ? "v" : "h";                         // de straal ligt dwars op de looprichting
      let van = o === "h" ? cel.c : cel.r, tot = van;
      const lijn = o === "h" ? cel.r : cel.c;
      const vrij = i => o === "h" ? !isMuur(level.rijen, i, lijn) : !isMuur(level.rijen, lijn, i);
      const maxZijde = geheel(1, 3, random);
      for (let i = 0; i < maxZijde && vrij(van - 1); i++) van--;
      for (let i = 0; i < maxZijde && vrij(tot + 1); i++) tot++;
      bezet.push(cel);
      return { o, lijn, van, tot };
    }
    return null;
  }
  function nieuweLaser(vorm, niveauWaarde, random) {
    const periode = geheel(28, 52, random) * 100, aanDeel = tussen(0.36, 0.52, random) + niveauWaarde * 0.03;
    return { ...vorm, periode, aan: Math.round(periode * aanDeel / 100) * 100, fase: Math.floor(random() * periode / 100) * 100 };
  }
  function nieuweCamera(level, pad, random) {
    const muren = [];
    for (let r = 1; r < level.R - 1; r++) for (let c = 1; c < level.B - 1; c++) {
      if (!isMuur(level.rijen, c, r)) continue;
      for (const [dc, dr] of BUREN) if (!isMuur(level.rijen, c + dc, r + dr)) muren.push({ c, r, hoek0: Math.atan2(dr, dc) });
    }
    for (let poging = 0; poging < 60; poging++) {
      const m = kies(muren, random);
      const cam = { c: m.c, r: m.r, hoek0: m.hoek0, amp: tussen(0.7, 1.25, random), periode: geheel(45, 80, random) * 100, fase: Math.floor(random() * 8000),
        bereik: tussen(3.3, 5.2, random) * KLUIS.CEL, halfhoek: tussen(0.3, 0.4, random) };
      let dekt = 0;                                           // moet echt iets van de route bewaken
      for (let t = 0; t < cam.periode; t += 200) for (const p of pad) { const [x, y] = celMidden(p.c, p.r); if (cameraZietPunt(level, cam, t, x, y)) dekt++; }
      if (dekt >= 6) return cam;
    }
    return null;
  }
  function nieuweWacht(level, pad, random) {
    for (let poging = 0; poging < 30; poging++) {
      const begin = kies(pad.slice(2, -1), random), floor = [];
      for (let r = 1; r < level.R - 1; r++) for (let c = 1; c < level.B - 1; c++) if (!isMuur(level.rijen, c, r)) floor.push({ c, r });
      const einde = kies(floor, random), route = kortstePad(level.rijen, begin, einde);
      if (!route || route.length < 4 || route.length > 9) continue;
      if (Math.abs(begin.c - level.start.c) + Math.abs(begin.r - level.start.r) < 3) continue;
      return maakWacht(route, tussen(1.2, 1.9, random));
    }
    return null;
  }

  function bouwLevelVan(layout, opties) {
    const { random, niveau, ronde, rollen } = opties, n = KLUIS_NIVEAU[niveau], moeilijkheid = Object.keys(KLUIS_NIVEAU).indexOf(niveau);
    const spiegelX = random() < 0.5, spiegelY = random() < 0.5, rijen = spiegelRijen(layout.rijen, spiegelX, spiegelY);
    const basis = {
      id: layout.id, naam: layout.naam, B: KLUIS.B, R: KLUIS.R, rijen: rijen.map(rij => rij.replace(/[SK]/g, ".")),
      start: zoek(rijen, "S"), kluis: zoek(rijen, "K"), tijd: n.tijd, alarmenMax: n.alarmen, scan: n.scan
    };
    const pad = kortstePad(basis.rijen, basis.start, basis.kluis);
    for (let poging = 0; poging < 40; poging++) {
      const zwakker = poging > 30 ? 2 : poging > 20 ? 1 : 0;                      // lukt het niet, dan wat minder gevaren
      const level = { ...basis, lasers: [], camera: [], wachten: [] };
      const bezet = [];
      const aantalLasers = Math.max(1, n.lasers + ronde - zwakker);
      for (let i = 0; i < aantalLasers; i++) { const vorm = laserOpPad(level, pad, bezet, random); if (vorm) level.lasers.push({ id: "L" + i, ...nieuweLaser(vorm, moeilijkheid, random) }); }
      for (let i = 0; i < n.extra; i++) {                       // lokjes: stralen die niet per se op de route liggen
        const cel = { c: geheel(1, level.B - 2, random), r: geheel(1, level.R - 2, random) };
        if (isMuur(level.rijen, cel.c, cel.r) || Math.abs(cel.c - level.start.c) + Math.abs(cel.r - level.start.r) < 4) continue;
        const o = random() < 0.5 ? "h" : "v", lijn = o === "h" ? cel.r : cel.c;
        let van = o === "h" ? cel.c : cel.r, tot = van;
        const vrij = x => o === "h" ? !isMuur(level.rijen, x, lijn) : !isMuur(level.rijen, lijn, x);
        for (let k = 0; k < 2 && vrij(van - 1); k++) van--;
        for (let k = 0; k < 2 && vrij(tot + 1); k++) tot++;
        level.lasers.push({ id: "D" + level.lasers.length, ...nieuweLaser({ o, lijn, van, tot }, moeilijkheid, random) });
      }
      if (rollen.camera !== false) for (let i = 0; i < Math.max(1, n.camera + (ronde > 1 ? 1 : 0) - zwakker); i++) { const cam = nieuweCamera(level, pad, random); if (cam) level.camera.push({ id: "C" + i, ...cam }); }
      if (rollen.wacht) for (let i = 0; i < Math.max(1, n.wachten + (ronde > 1 ? 1 : 0) - zwakker); i++) { const w = nieuweWacht(level, pad, random); if (w) level.wachten.push({ id: "W" + i, ...w }); }
      if (!rollen.laser && rollen.laser !== undefined) level.lasers = level.lasers.slice(0, 0);
      if (valideer(level)) return level;
    }
    return { ...basis, lasers: [], camera: [], wachten: [] };   // vangnet: een leeg level is altijd oplosbaar
  }

  function maakLevel(opties) {
    const random = opties.random || Math.random, rollen = opties.rollen || { laser: true, camera: true, wacht: false };
    const gewenst = PLATTEGRONDEN.find(l => l.id === opties.layout), kandidaten = gewenst ? [gewenst] : schud(PLATTEGRONDEN, random);
    let level = null;
    for (const layout of kandidaten.slice(0, 6)) {              // lukt een plattegrond niet met gevaren, probeer een andere
      level = bouwLevelVan(layout, { random, niveau: opties.niveau || "normaal", ronde: opties.ronde || 0, rollen });
      if (level.lasers.length + level.camera.length > 0) break;
    }
    return level;
  }

  /* Rollen: de loper is altijd een mens; de rest zijn kijkers. Meerdere kijkers van één soort delen de kaart in stroken. */
  function verdeelKijkers(aantalKijkers) {
    if (aantalKijkers < 1) throw new RangeError("Minstens één kijker nodig");
    if (aantalKijkers === 1) return [{ soort: "combo" }];
    const soorten = ["laser", "camera", "wacht"], lijst = [];
    for (let i = 0; i < aantalKijkers; i++) lijst.push({ soort: soorten[i % 3] });
    for (const soort of soorten) {
      const groep = lijst.filter(k => k.soort === soort);
      groep.forEach((k, i) => { k.van = Math.round(i * KLUIS.B / groep.length); k.tot = Math.round((i + 1) * KLUIS.B / groep.length) - 1; });
    }
    return lijst.map(k => ({ ...k, van: k.van ?? 0, tot: k.tot ?? KLUIS.B - 1 }));
  }
  const rollenVoor = aantalKijkers => ({ laser: true, camera: true, wacht: aantalKijkers >= 3 });

  /* ================= 3. BIEDEN MET BLUF ================= */
  const BLUF_START = 10, BLUF_RONDES = 6;
  const KIND = {
    winnaarKrijgt: { type: "beloning", doel: "Het draait om de hoogste bieder.", betaalt: "De hoogste bieder betaalt zijn inzet.", regel: k => `De hoogste bieder betaalt zijn inzet en krijgt ${k.n} punten.` },
    winnaarVerdubbelt: { type: "beloning", doel: "Het draait om de hoogste bieder.", betaalt: "De hoogste bieder betaalt zijn inzet.", regel: k => `De hoogste bieder betaalt zijn inzet en krijgt ${k.m} keer zijn inzet terug.` },
    potWinnaar: { type: "beloning", doel: "Alle spelers doen mee met de inzet.", betaalt: "Iedereen betaalt zijn inzet.", regel: () => "Iedereen betaalt zijn inzet. De hoogste bieder krijgt de hele pot." },
    anderenVerliezen: { type: "beloning", doel: "De spelers die níét het hoogst bieden worden geraakt.", betaalt: "De hoogste bieder betaalt zijn inzet.", regel: k => `De hoogste bieder betaalt zijn inzet. Alle anderen verliezen ${k.n} punten.` },
    laagsteKrijgt: { type: "beloning", doel: "Het draait om de laagste bieder.", betaalt: "Niemand betaalt zijn inzet.", regel: k => `Niemand betaalt zijn inzet. De laagste bieder krijgt ${k.n} punten.` },
    nietBieders: { type: "beloning", doel: "Wie niets inzet wordt beloond.", betaalt: "Wie wel inzet, verliest die inzet.", regel: k => `Wie niets inzet krijgt ${k.n} punten. Wie wel inzet, verliest zijn inzet.` },
    winnaarVerliest: { type: "valstrik", doel: "Het draait om de hoogste bieder.", betaalt: "Niemand betaalt zijn inzet.", regel: k => `De hoogste bieder verliest ${k.n} punten en betaalt zijn inzet niet.` },
    winnaarVerliestHelft: { type: "valstrik", doel: "Het draait om de hoogste bieder.", betaalt: "Niemand betaalt zijn inzet.", regel: () => "De hoogste bieder verliest de helft van zijn punten (naar beneden afgerond) en betaalt zijn inzet niet." },
    winnaarGeeft: { type: "valstrik", doel: "Het draait om de hoogste bieder.", betaalt: "Niemand betaalt zijn inzet.", regel: k => `De hoogste bieder geeft ${k.n} ${k.n === 1 ? "punt" : "punten"} aan elke andere speler (zolang hij genoeg heeft).` },
    ruil: { type: "twist", doel: "Twee spelers wisselen van punten.", betaalt: "Niemand betaalt zijn inzet.", regel: () => "De hoogste bieder ruilt al zijn punten met de laagste bieder." }
  };
  const CAT_TEKST = { dier: "een dier", eten: "iets eetbaars", voorwerp: "een voorwerp", weer: "het weer", gebouw: "een gebouw", vervoer: "een voertuig", natuur: "iets uit de natuur" };
  const BLUF_KLEUREN = ["goud", "rood", "groen", "blauw", "paars", "oranje"];
  const KLEUR_HEX = { goud: "#e0a800", rood: "#d62839", groen: "#2a9d4b", blauw: "#2b6fd6", paars: "#8e5cd9", oranje: "#e76f1f" };

  const KAARTEN = [
    { id: "dubbel", naam: "Dubbele punten", emoji: "💰", cat: "voorwerp", kleur: "goud", kind: "winnaarVerdubbelt", m: 2 },
    { id: "jackpot", naam: "Driedubbele jackpot", emoji: "🎰", cat: "voorwerp", kleur: "rood", kind: "winnaarVerdubbelt", m: 3 },
    { id: "raket", naam: "Raketstart", emoji: "🚀", cat: "vervoer", kleur: "blauw", kind: "winnaarVerdubbelt", m: 2 },
    { id: "turbo", naam: "Turbolader", emoji: "🏎️", cat: "vervoer", kleur: "rood", kind: "winnaarVerdubbelt", m: 3 },
    { id: "diamant", naam: "Diamantenkist", emoji: "💎", cat: "voorwerp", kleur: "blauw", kind: "winnaarKrijgt", n: 6 },
    { id: "goudmijn", naam: "Goudmijn", emoji: "⛏️", cat: "voorwerp", kleur: "goud", kind: "winnaarKrijgt", n: 8 },
    { id: "gouden-ei", naam: "Gouden ei", emoji: "🥚", cat: "eten", kleur: "goud", kind: "winnaarKrijgt", n: 5 },
    { id: "lotto", naam: "Lottowinst", emoji: "🎟️", cat: "voorwerp", kleur: "groen", kind: "winnaarKrijgt", n: 7 },
    { id: "erfenis", naam: "Erfenis van tante", emoji: "👑", cat: "voorwerp", kleur: "paars", kind: "winnaarKrijgt", n: 6 },
    { id: "feestmaal", naam: "Feestmaal", emoji: "🍰", cat: "eten", kleur: "oranje", kind: "winnaarKrijgt", n: 5 },
    { id: "regenboog", naam: "Pot goud", emoji: "🌈", cat: "weer", kleur: "groen", kind: "potWinnaar" },
    { id: "honingpot", naam: "Honingpot", emoji: "🍯", cat: "eten", kleur: "oranje", kind: "potWinnaar" },
    { id: "bankoverval", naam: "Bankoverval", emoji: "🏦", cat: "gebouw", kleur: "rood", kind: "anderenVerliezen", n: 2 },
    { id: "storm", naam: "Storm op komst", emoji: "⛈️", cat: "weer", kleur: "paars", kind: "anderenVerliezen", n: 3 },
    { id: "spaarvarken", naam: "Spaarvarken", emoji: "🐷", cat: "dier", kleur: "groen", kind: "laagsteKrijgt", n: 4 },
    { id: "schildpad", naam: "Slimme schildpad", emoji: "🐢", cat: "dier", kleur: "blauw", kind: "laagsteKrijgt", n: 3 },
    { id: "wachtkamer", naam: "Wachtkamer", emoji: "⏳", cat: "voorwerp", kleur: "goud", kind: "nietBieders", n: 3 },
    { id: "kat-in-zak", naam: "Kat uit de boom", emoji: "🐈", cat: "dier", kleur: "oranje", kind: "nietBieders", n: 2 },
    { id: "bananenschil", naam: "Bananenschil", emoji: "🍌", cat: "eten", kleur: "goud", kind: "winnaarVerliest", n: 3 },
    { id: "gat-in-zak", naam: "Gat in de zak", emoji: "🕳️", cat: "voorwerp", kleur: "paars", kind: "winnaarVerliest", n: 4 },
    { id: "muizenval", naam: "Muizenval", emoji: "🪤", cat: "voorwerp", kleur: "rood", kind: "winnaarVerliest", n: 5 },
    { id: "haai", naam: "Hongerige haai", emoji: "🦈", cat: "dier", kleur: "blauw", kind: "winnaarVerliest", n: 5 },
    { id: "donderwolk", naam: "Donderwolk", emoji: "🌩️", cat: "weer", kleur: "paars", kind: "winnaarVerliest", n: 3 },
    { id: "helft-kwijt", naam: "De helft kwijt", emoji: "🔥", cat: "natuur", kleur: "rood", kind: "winnaarVerliestHelft" },
    { id: "belasting", naam: "Belastingcontrole", emoji: "🧾", cat: "voorwerp", kleur: "groen", kind: "winnaarVerliestHelft" },
    { id: "kerstman", naam: "Gulle kerstman", emoji: "🎅", cat: "voorwerp", kleur: "rood", kind: "winnaarGeeft", n: 1 },
    { id: "uitdeel", naam: "Uitdeelronde", emoji: "🎁", cat: "voorwerp", kleur: "oranje", kind: "winnaarGeeft", n: 2 },
    { id: "ruilkaart", naam: "Ruilkaart", emoji: "🔄", cat: "voorwerp", kleur: "paars", kind: "ruil" },
    { id: "spiegel", naam: "Spiegeltruc", emoji: "🪞", cat: "voorwerp", kleur: "blauw", kind: "ruil" },
    { id: "zonnebloem", naam: "Zonnebloemoogst", emoji: "🌻", cat: "natuur", kleur: "goud", kind: "winnaarKrijgt", n: 4 }
  ].map(k => ({ ...k, type: KIND[k.kind].type }));

  const kaartRegel = k => KIND[k.kind].regel(k);
  const naamPatroon = naam => naam.split(" ").map(w => "_".repeat([...w].length)).join("   ");

  /* Hints worden uit de kaart zelf afgeleid, dus ze kloppen altijd met wat eronder ligt. */
  function maakHints(k) {
    const regel = kaartRegel(k), kind = KIND[k.kind], letters = [...k.naam.replace(/[^A-Za-zÀ-ÿ]/g, "")];
    const hints = [
      { id: "type", tekst: k.type === "beloning" ? "Dit is een beloning." : k.type === "valstrik" ? "Dit is een valstrik." : "Dit is een twist: niemand wint of verliest zomaar iets." },
      { id: "kleur", tekst: `De rand van de kaart is ${k.kleur}.` },
      { id: "cat", tekst: `Op de kaart staat ${CAT_TEKST[k.cat]}.` },
      { id: "doel", tekst: kind.doel },
      { id: "betaalt", tekst: kind.betaalt },
      { id: "begin", tekst: `De naam begint met een ${letters[0].toUpperCase()}.` },
      { id: "eind", tekst: `De naam eindigt op een ${letters[letters.length - 1].toUpperCase()}.` }
    ];
    const getallen = [...new Set(regel.match(/\d+/g) || [])];
    hints.push(getallen.length ? { id: "getal", tekst: `In de regel komt het getal ${getallen[0]} voor.` } : { id: "geengetal", tekst: "In de regel komt geen getal voor." });
    for (const woord of ["iedereen", "helft", "hoogste", "laagste", "verliest", "krijgt", "pot", "ruilt", "geeft"]) {
      if (regel.toLowerCase().includes(woord)) hints.push({ id: "woord-" + woord, tekst: `In de regel staat het woord "${woord}".` });
    }
    return hints;
  }
  function deelHints(kaart, aantalSpelers, random = Math.random) {
    const alle = schud(maakHints(kaart), random), per = klem(Math.round(8 / aantalSpelers), 1, 3);
    return Array.from({ length: aantalSpelers }, (_, i) => Array.from({ length: per }, (_, j) => alle[(i * per + j) % alle.length]));
  }

  /* Eén biedronde afwikkelen. spelers: [{ id, stack, inzet }]; geeft per speler het verschil in punten. */
  function losBluf(kaart, spelers) {
    const mut = new Map(spelers.map(s => [s.id, 0]));
    const inzet = s => klem(Math.floor(s.inzet || 0), 0, s.stack);
    const uniek = (waarde, volgorde) => {
      const top = volgorde(...spelers.map(waarde)), wie = spelers.filter(s => waarde(s) === top);
      return wie.length === 1 ? wie[0] : null;
    };
    const hoogste = uniek(inzet, Math.max), laagste = uniek(inzet, Math.min);
    const uitkomst = { winnaar: hoogste ? hoogste.id : null, laagste: laagste ? laagste.id : null, mutaties: mut, ruil: null, tekst: "" };
    const voeg = (s, n) => mut.set(s.id, mut.get(s.id) + n);
    switch (kaart.kind) {
      case "winnaarKrijgt": if (hoogste) { voeg(hoogste, -inzet(hoogste) + kaart.n); } break;
      case "winnaarVerdubbelt": if (hoogste) { voeg(hoogste, (kaart.m - 1) * inzet(hoogste)); } break;
      case "potWinnaar": if (hoogste) { for (const s of spelers) voeg(s, -inzet(s)); voeg(hoogste, spelers.reduce((som, s) => som + inzet(s), 0)); } break;
      case "anderenVerliezen": if (hoogste) { voeg(hoogste, -inzet(hoogste)); for (const s of spelers) if (s !== hoogste) voeg(s, -Math.min(kaart.n, s.stack)); } break;
      case "laagsteKrijgt": if (laagste) voeg(laagste, kaart.n); break;
      case "nietBieders": for (const s of spelers) voeg(s, inzet(s) === 0 ? kaart.n : -inzet(s)); break;
      case "winnaarVerliest": if (hoogste) voeg(hoogste, -Math.min(kaart.n, hoogste.stack)); break;
      case "winnaarVerliestHelft": if (hoogste) voeg(hoogste, -Math.floor(hoogste.stack / 2)); break;
      case "winnaarGeeft":
        if (hoogste) {
          let over = hoogste.stack;
          for (const s of spelers.filter(x => x !== hoogste).sort((a, b) => a.stack - b.stack || (a.id < b.id ? -1 : 1))) {
            const geef = Math.min(kaart.n, over); over -= geef; voeg(s, geef); voeg(hoogste, -geef);
          }
        }
        break;
      case "ruil":
        if (hoogste && laagste && hoogste !== laagste) { uitkomst.ruil = [hoogste.id, laagste.id]; voeg(hoogste, laagste.stack - hoogste.stack); voeg(laagste, hoogste.stack - laagste.stack); }
        break;
      default: throw new RangeError("Onbekende kaartsoort: " + kaart.kind);
    }
    const hoogsteNodig = !["nietBieders", "laagsteKrijgt"].includes(kaart.kind), laagsteNodig = ["laagsteKrijgt", "ruil"].includes(kaart.kind);
    uitkomst.tekst = (hoogsteNodig && !hoogste) || (laagsteNodig && !laagste) ? "Gelijke inzet: niemand krijgt de kaart." : "";
    return uitkomst;
  }

  function botInzet(kaart, stack, niveau, random = Math.random) {
    if (stack <= 0) return 0;
    const weetHet = random() < { makkelijk: 0.3, normaal: 0.6, moeilijk: 0.9 }[niveau];
    if (!weetHet) return Math.min(stack, geheel(0, 3, random));
    const waarde = { winnaarKrijgt: kaart.n, winnaarVerdubbelt: kaart.m * 2, potWinnaar: 5, anderenVerliezen: kaart.n * 1.5, laagsteKrijgt: 0, nietBieders: 0, ruil: 0 }[kaart.kind];
    if (waarde == null || waarde === 0) return Math.min(stack, random() < 0.15 ? geheel(1, 2, random) : 0);
    return Math.min(stack, Math.max(0, Math.round(waarde * tussen(0.35, 0.7, random) + (random() < 0.15 ? 2 : 0))));
  }

  /* ================= 4. KATAPULT-DUEL ================= */
  const KAT = { W: 1600, H: 900, G: 0.35, V: 22, WIND: 0.02, SEG: 5, SEGH: 34, CD_TICKS: 180 };
  const THEMAS = [
    { id: "zon", naam: "Zonnige zee", hemel: ["#7fd0ff", "#d8f3ff"], water: "#2a7de1", eiland: "#8bd450", blok: "#c68642" },
    { id: "avond", naam: "Zonsondergang", hemel: ["#ff9a5a", "#ffd9a0"], water: "#7b3fa0", eiland: "#c9a227", blok: "#a8583a" },
    { id: "nacht", naam: "Sterrennacht", hemel: ["#0b1445", "#3b3f8f"], water: "#12306b", eiland: "#4a8c6a", blok: "#8a7f9e" },
    { id: "winter", naam: "Ijsvlakte", hemel: ["#bfe3f5", "#f4fbff"], water: "#5fa8d3", eiland: "#ffffff", blok: "#9cc7e0" },
    { id: "woestijn", naam: "Woestijn", hemel: ["#ffe08a", "#fff3c9"], water: "#d9a441", eiland: "#e8c37a", blok: "#b3702f" },
    { id: "snoep", naam: "Snoepland", hemel: ["#ff9ed2", "#ffe1f1"], water: "#a56bff", eiland: "#7fe0c3", blok: "#ff6fa5" },
    { id: "vulkaan", naam: "Vulkaan", hemel: ["#5a1a1a", "#d9552b"], water: "#e63b1f", eiland: "#3a3a3a", blok: "#7a4b3a" },
    { id: "jungle", naam: "Jungle", hemel: ["#9be37a", "#e5ffd2"], water: "#1f9e8f", eiland: "#3c8a2e", blok: "#8a5a2b" }
  ];
  // stukken die in de lucht heen en weer zweven: [vorm, soort, breedte|straal, hoogte, ax, ay, periode in ticks]
  const OBSTAKEL_STUKKEN = [
    { id: "wolk-h", soort: "muur", vorm: "rect", w: 150, h: 46, ax: 230, ay: 0, per: 420 },
    { id: "wolk-lang", soort: "muur", vorm: "rect", w: 220, h: 34, ax: 160, ay: 0, per: 540 },
    { id: "lift", soort: "muur", vorm: "rect", w: 56, h: 170, ax: 0, ay: 110, per: 360 },
    { id: "toren", soort: "muur", vorm: "rect", w: 70, h: 120, ax: 0, ay: 80, per: 300 },
    { id: "baan", soort: "muur", vorm: "rect", w: 110, h: 110, ax: 120, ay: 90, per: 480 },
    { id: "ballon", soort: "muur", vorm: "cirkel", r: 56, ax: 0, ay: 70, per: 380 },
    { id: "ballon-zwaar", soort: "muur", vorm: "cirkel", r: 72, ax: 150, ay: 0, per: 600 },
    { id: "veer", soort: "veer", vorm: "cirkel", r: 44, ax: 0, ay: 0, per: 300 },
    { id: "veer-zwevend", soort: "veer", vorm: "cirkel", r: 40, ax: 90, ay: 60, per: 420 },
    { id: "vogelzwerm", soort: "muur", vorm: "rect", w: 90, h: 50, ax: 300, ay: 40, per: 330 },
    { id: "slinger", soort: "muur", vorm: "rect", w: 40, h: 140, ax: 200, ay: 0, per: 270 },
    { id: "meteoor", soort: "muur", vorm: "cirkel", r: 50, ax: 260, ay: 120, per: 520 }
  ];

  function obstakelPositie(o, tick) {
    const hoek = tick / o.per * Math.PI * 2 + o.fase;
    return { x: o.x + o.ax * Math.sin(hoek), y: o.y + o.ay * Math.cos(hoek) };
  }
  function maakArena(aantal, random = Math.random) {
    if (aantal < 2 || aantal > 8) throw new RangeError("Katapult-duel is voor 2 tot 8 spelers");
    const rand = 70, breedteVak = (KAT.W - 2 * rand) / aantal, breedte = Math.min(300, breedteVak - 26);
    const volgorde = schud([...Array(aantal).keys()], random);
    const eilanden = volgorde.map((_, i) => ({ plek: volgorde[i], x: rand + breedteVak * (i + 0.5), y: kies([590, 650, 710], random), breed: breedte, schild: random() < 0.6 ? (random() < 0.5 ? 1 : 3) : -1 }));
    const stukken = schud(OBSTAKEL_STUKKEN, random).slice(0, geheel(3, 5, random));
    const zones = schud([380, 560, 740, 920, 1100, 1260], random);
    const obstakels = stukken.map((s, i) => {
      const hoogte = s.vorm === "cirkel" ? s.r : s.h / 2, y = tussen(230 + s.ay + hoogte, 500 - s.ay - hoogte, random);
      return { ...s, x: zones[i], y: Math.max(200 + s.ay + hoogte, y), fase: random() * Math.PI * 2 };
    });
    const wind = { sterkte: tussen(0.55, 1, random), a1: tussen(0.55, 0.85, random), p1: geheel(600, 950, random), f1: random() * 7, a2: tussen(0.15, 0.4, random), p2: geheel(240, 420, random), f2: random() * 7 };
    return { thema: kies(THEMAS, random).id, eilanden, obstakels, wind };
  }
  function windOp(arena, tick) {
    const w = arena.wind;
    return klem((w.a1 * Math.sin(tick / w.p1 * Math.PI * 2 + w.f1) + w.a2 * Math.sin(tick / w.p2 * Math.PI * 2 + w.f2)) * w.sterkte, -1, 1);
  }
  function schotStap(s, wind) { s.x += s.vx; s.y += s.vy; s.vx += wind * KAT.WIND; s.vy += KAT.G; }
  function schotBegin(eiland, trek) {
    const lengte = Math.hypot(trek[0], trek[1]), f = lengte > 1 ? 1 / lengte : 1;
    return { x: eiland.x, y: eiland.y - 90, vx: trek[0] * f * KAT.V, vy: trek[1] * f * KAT.V };
  }
  /* Een robot zoekt een trekvector die (zonder obstakels) dicht bij het doel uitkomt, met menselijke fout. */
  function botRichting(van, doel, wind, niveau, random = Math.random) {
    const fout = { makkelijk: 0.22, normaal: 0.1, moeilijk: 0.035 }[niveau];
    if (fout == null) throw new RangeError("Onbekend niveau: " + niveau);
    const richting = doel.x >= van.x ? 1 : -1;
    let beste = null, besteAfstand = Infinity;
    for (let i = 0; i < 160; i++) {
      const hoek = tussen(0.15, 1.45, random), kracht = tussen(0.3, 1, random);
      const s = schotBegin(van, [Math.cos(hoek) * kracht * richting, -Math.sin(hoek) * kracht]);
      let min = Infinity;
      for (let t = 0; t < 260; t++) { schotStap(s, wind); min = Math.min(min, Math.hypot(s.x - doel.x, s.y - doel.y)); if (s.y > KAT.H + 40) break; }
      if (min < besteAfstand) { besteAfstand = min; beste = { hoek, kracht }; }
    }
    const kracht = klem(beste.kracht * (1 + (random() - 0.5) * 2 * fout), 0.1, 1), hoek = klem(beste.hoek + (random() - 0.5) * 2 * fout * 0.6, 0.1, 1.5);
    return [Math.cos(hoek) * kracht * richting, -Math.sin(hoek) * kracht];
  }

  /* ================= 5. DE VERKEERDE DIRIGENT ================= */
  const DIRIGENT_BANEN = ["L", "D", "U", "R"];
  const PATRONEN = [
    { id: "p1", s: "L.R.L.R. D...U... L.L.R.R. D.U.D.U." },
    { id: "p2", s: "L...D... U...R... L.D.U.R. L...R..." },
    { id: "p3", s: "D.D.U.U. L.R.L.R. D.U.D.U. L.L.R.R." },
    { id: "p4", s: "L..R..L. .R..D..U ..D..U.. L.R.D.U." },
    { id: "p5", s: "LLRR.... DDUU.... LRLR.... DUDU...." },
    { id: "p6", s: "L.L.L... R.R.R... D.D.D... U.U.U..." },
    { id: "p7", s: "L.D.R.U. L.D.R.U. U.R.D.L. U.R.D.L." },
    { id: "p8", s: "L...L.R. ....R.L. D...D.U. ....U.D." },
    { id: "p9", s: "R.L.U.D. R.L.U.D. R.R.L.L. U.U.D.D." },
    { id: "p10", s: "L.RL.RL. .D.UD.U. L.RL.RL. .D.UD.U." },
    { id: "p11", s: "D...U... D.U.D.U. L...R... L.R.L.R." },
    { id: "p12", s: "L.R...D. U...L.R. L...R.D. ..D...U." },
    { id: "p13", s: "U.U.D.D. L.R.L.R. U.U.D.D. L.R.L.R." },
    { id: "p14", s: "L.R...D. U...L.R. ..D.U... L.R.D.U." },
    { id: "p15", s: "R...R.L. L...L.R. U.D.U.D. R.L.R.L." },
    { id: "p16", s: "D.L.D.R. U.L.U.R. D.L.D.R. U.L.U.R." }
  ].map(p => ({ id: p.id, s: p.s.replace(/ /g, "") }));
  const spiegelLR = s => s.replace(/[LR]/g, ch => ch === "L" ? "R" : "L");
  const spiegelUD = s => s.replace(/[UD]/g, ch => ch === "U" ? "D" : "U");
  const omgekeerd = s => [...s].reverse().join("");
  const TRANSFORMATIES = [s => s, spiegelLR, spiegelUD, s => spiegelLR(spiegelUD(s)), omgekeerd, s => spiegelLR(omgekeerd(s))];

  const SABOTAGES = {
    kop: { naam: "Beeld op zijn kop", emoji: "🙃", duur: 4500, cd: 7000, uitleg: "Het scherm én zijn knoppen staan op hun kop" },
    snel: { naam: "Turbo-tempo", emoji: "⚡", duur: 4000, cd: 8000, uitleg: "De muziek gaat veel sneller" },
    nep: { naam: "Neppijlen", emoji: "🎭", duur: 4500, cd: 7000, uitleg: "Nepjes met een stippelrand: niet tikken!" },
    mist: { naam: "Mist", emoji: "🌫️", duur: 4000, cd: 7500, uitleg: "Pijlen duiken pas op het laatste moment op" },
    wiebel: { naam: "Wiebelpijlen", emoji: "🌀", duur: 4000, cd: 6500, uitleg: "De baan slingert heen en weer" },
    flits: { naam: "Flitslicht", emoji: "📸", duur: 3500, cd: 7000, uitleg: "Felle flitsen over de baan" },
    kleurmix: { naam: "Kleurenchaos", emoji: "🎨", duur: 4500, cd: 6500, uitleg: "De kleuren van de pijlen kloppen niet meer" }
  };
  const BPM = { makkelijk: 80, normaal: 96, moeilijk: 112 };

  function maakNoten(patroonIds, niveau, random = Math.random) {
    if (!BPM[niveau]) throw new RangeError("Onbekend niveau: " + niveau);
    const bpm = BPM[niveau] + geheel(-6, 6, random), stap = 60 / bpm / 2, noten = [];
    let positie = 0;
    const delen = patroonIds.map(id => PATRONEN.find(p => p.id === id)).filter(Boolean);
    for (const deel of delen) {
      const s = kies(TRANSFORMATIES, random)(deel.s);
      for (const ch of s) { if (ch !== ".") noten.push({ t: 2.5 + positie * stap, baan: DIRIGENT_BANEN.indexOf(ch), nep: false }); positie++; }
    }
    return { noten, einde: 2.5 + positie * stap + 1.5, bpm };
  }
  const beoordeelTik = verschil => { const v = Math.abs(verschil); return v <= 0.1 ? "perfect" : v <= 0.24 ? "goed" : null; };
  const DIRIGENT_PUNTEN = { perfect: 3, goed: 1 };

  return {
    maakRandom, kies, schud, kiesVers, onthoud, klem,
    SCHATTING, parseGetal, formatGetal, formatAntwoord, rangschik, botGok,
    KLUIS, KLUIS_NIVEAU, PLATTEGRONDEN, maakLevel, valideer, eersteAankomst, kortstePad, laserAan, camHoek, wachtPositie, gevaarOp, cameraGevaar, cameraZietPunt, celGevaarlijk,
    celMidden, isMuur, verdeelKijkers, rollenVoor,
    BLUF_START, BLUF_RONDES, KIND, KAARTEN, KLEUR_HEX, kaartRegel, naamPatroon, maakHints, deelHints, losBluf, botInzet,
    KAT, THEMAS, OBSTAKEL_STUKKEN, maakArena, windOp, obstakelPositie, schotStap, schotBegin, botRichting,
    DIRIGENT_BANEN, PATRONEN, SABOTAGES, BPM, maakNoten, beoordeelTik, DIRIGENT_PUNTEN, TRANSFORMATIES
  };
});
