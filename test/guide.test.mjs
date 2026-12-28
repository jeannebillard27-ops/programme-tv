import test from "node:test";
import assert from "node:assert/strict";
import { deriveKey, seal, unseal } from "../scripts/crypto.mjs";
import { merge, parseGuide } from "../scripts/parse.mjs";
import { dayEnd, dayStart, instant, tvDate } from "../site/time.js";

const xml = `<tv><channel id="A.fr"><icon src="https://x.fr/a.png?a=1&amp;b=2"/></channel>
<programme start="20261228211000 +0100" stop="20261228231500 +0100" channel="A.fr"><title lang="fr">L&apos;essai S1 (3/10)</title><desc>Un r&#233;sum&amp;eacute; &amp;lt;b&amp;gt;court&amp;lt;/b&amp;gt;</desc><category>&lt;span&gt;Inédit&lt;/span&gt;</category><category>Drame</category></programme>
<programme start="20261228211000 +0100" stop="20261228200000 +0100" channel="A.fr"><title>Faux</title></programme>
<programme start="20261228211000 +0100" stop="20261228221000 +0100" channel="Z.fr"><title>Ignoré</title></programme></tv>`;

test("lecture d'un programme", () => {
  const { rows, logos } = parseGuide(xml, new Set(["A.fr"]));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].t, "L'essai");
  assert.deepEqual([rows[0].a, rows[0].b, rows[0].n, rows[0].k], [1, 3, 1, "series"]);
  assert.equal(rows[0].s, Date.parse("2026-12-28T20:10:00Z"));
  assert.ok(!rows[0].d.includes("<"));
  assert.equal(logos["A.fr"], "https://x.fr/a.png?a=1&b=2");
});
test("fusion : horaire déplacé, retrait, archives, chaîne absente", () => {
  const p = (c, h, t) => ({ c, s: h * 36e5, e: (h + 1) * 36e5, t });
  const { programs, counts } = merge([p("A", 1, "Archive"), p("A", 10, "Film"), p("A", 12, "Retiré"), p("B", 10, "Autre chaîne")], [p("A", 9, "Avant"), p("A", 11, "Film"), p("A", 13, "Après")]);
  assert.deepEqual(counts, { ajoutes: 2, modifies: 0, deplaces: 1, retires: 1 });
  assert.equal(programs.find((x) => x.t === "Film").m, 10 * 36e5);
  assert.ok(programs.some((x) => x.t === "Archive") && programs.some((x) => x.c === "B"));
  const again = merge(programs, [p("A", 9, "Avant"), p("A", 11, "Film"), p("A", 13, "Après")]);
  assert.deepEqual(again.counts, { ajoutes: 0, modifies: 0, deplaces: 0, retires: 0 });
  assert.equal(again.programs.length, programs.length);
});
test("chiffrement", () => {
  const key = deriveKey("un mot de passe", Buffer.from("sel")), other = deriveKey("un autre mot", Buffer.from("sel"));
  const box = seal(key, { é: 1 });
  assert.deepEqual(unseal(key, box), { é: 1 });
  assert.throws(() => unseal(other, box));
});
test("journée TV et changements d'heure", () => {
  assert.equal(tvDate(Date.parse("2026-12-28T04:30:00Z")), "2026-12-27");
  assert.equal(instant("2027-07-01", 21, 10), Date.parse("2027-07-01T19:10:00Z"));
  assert.equal((dayEnd("2027-03-27") - dayStart("2027-03-27")) / 36e5, 23);
});
