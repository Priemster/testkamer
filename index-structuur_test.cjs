"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");

test("alle nieuwe spellen staan in de testmodus en niet erbuiten", () => {
  const lijst = html.match(/const TESTSPELLEN = \[(.*?)\]/)[1];
  for (const spel of ["schatting", "kluis", "bluf", "katduel", "dirigent", "zwaard", "spoor", "keuken"]) assert.ok(lijst.includes('"' + spel + '"'), spel);
});
test("scripts laden in de juiste volgorde", () => {
  const volgorde = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
  assert.deepEqual(volgorde, ["game-rules.js", "game-connections.js", "game-extra.js", "game-content.js", "game-nieuw.js"]);
});
test("pauzes en aftelklok: ruimer dan voorheen en door de spelleider over te slaan", () => {
  const nummer = naam => Number(html.match(new RegExp(naam + " = (\\d+)"))[1]);
  assert.ok(nummer("PAUZE_TUSSEN") >= 12000 && nummer("PAUZE_LOS") >= 10000 && nummer("PAUZE_KAMPIOEN") >= nummer("PAUZE_TUSSEN"));
  assert.ok(nummer("AFTEL_MS") >= 8000);
  assert.match(html, /cmd === "skip"/); assert.match(html, /cmd\("skip"\)/);
  assert.doesNotMatch(html, /t - eind > 6500/);
});
test("de aftelklok komt op de laptop én op de gsm's", () => {
  assert.match(html, /telTekst/); assert.match(html, /id = "aftel"/); assert.match(html, /Maak je klaar!/);
});
