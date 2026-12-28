import { inflateRawSync } from "node:zlib";

/** Extrait le premier fichier .xml d'une archive zip. */
export function unzipXml(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error("Archive illisible");
  let at = buf.readUInt32LE(end + 16);
  for (let n = buf.readUInt16LE(end + 10); n > 0; n--) {
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), nameLen = buf.readUInt16LE(at + 28);
    const local = buf.readUInt32LE(at + 42), name = buf.toString("utf8", at + 46, at + 46 + nameLen);
    if (name.endsWith(".xml")) {
      const from = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28), raw = buf.subarray(from, from + size);
      return (method === 0 ? raw : inflateRawSync(raw)).toString("utf8");
    }
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  throw new Error("Aucun fichier XML dans l'archive");
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
  if (e[0] !== "#") return NAMED[e.toLowerCase()] ?? all;
  const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
});
// Certaines données contiennent du HTML encodé : décodage puis retrait des balises.
const clean = (s) => decode(decode(s)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const all = (b, tag) => [...b.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => clean(m[1])).filter(Boolean);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const parseTime = (s = "") => {
  const m = s.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d\d)(\d\d)/);
  return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? "00"}${m[7]}:${m[8]}`) : NaN;
};

/** Classement pour les filtres. Le genre d'origine reste affiché dans la fiche. */
export function categorize(genres, minutes, hasEpisode, hasDirector) {
  const g = plain(genres.join(" | "));
  if (/telefilm/.test(g)) return "telefilms";
  if (/tele-?\s?realite/.test(g)) return "telerealite";
  if (/animation|dessin|jeunesse|enfant|manga/.test(g)) return "jeunesse";
  if (/politique/.test(g)) return "politique";
  if (/sport|rugby|football|tennis|golf|flechettes|automobilisme|cyclisme|basket|handball|volley|mma|boxe|arts martiaux|billard|precision|\bski\b|biathlon/.test(g)) return "sport";
  if (/docu|\bdoc\b|animalier|nature|decouverte|histo|civilisation|science/.test(g) && !/science-fiction/.test(g)) return "documentaires";
  if (/serie|feuilleton|sitcom/.test(g)) return "series";
  if (/\bfilm|cinema|courts?[ -]metrage/.test(g)) return "films";
  if (/comedie|drame|policier|action|thriller|suspense|western|fantastique|science-fiction|aventure|horreur|romance|guerre|fiction/.test(g)) return !hasEpisode && minutes >= 75 ? "films" : "series";
  if (/journal|info|meteo|actualite|reportage|debat|economie/.test(g)) return "actualites";
  if (/divertissement|jeu|humour|spectacle|variete|one man|cirque|talk/.test(g)) return "divertissement";
  if (/culture|musique|concert|clip|ballet|opera|theatre|religi|exposition/.test(g)) return "culture";
  if (/art de vivre|magazine|\bmag\b|societe|service|gastronomie|cuisine|interview|consommation|loisir/.test(g)) return "magazines";
  return "autre";
}

/** Clés courtes pour alléger les fichiers : c chaîne, s début, e fin, t titre, u sous-titre, d synopsis, k catégorie, g genre,
 *  y année, i image, a saison, b épisode, r réalisation, o acteurs, p présentation, l pays, x public, n inédit, z rediffusion, v direct, m ancien horaire. */
export function parseProgramme(attrs, body, channel) {
  const s = parseTime(attrs.match(/start="([^"]+)"/)?.[1]), e = parseTime(attrs.match(/stop="([^"]+)"/)?.[1]);
  let t = all(body, "title")[0];
  if (!t || !(e > s) || e - s > 864e5) return null;
  let a, b;
  const ns = body.match(/<episode-num system="xmltv_ns">\s*(\d*)[^.]*\.\s*(\d*)/);
  if (ns?.[1]) a = +ns[1] + 1;
  if (ns?.[2]) b = +ns[2] + 1;
  const inTitle = t.match(/\s*-?\s*S(\d+)\s*(?:E(\d+)|\((\d+)\/\d+\))\s*$/i);
  if (inTitle?.index) { t = t.slice(0, inTitle.index).trim(); a ??= +inTitle[1]; b ??= +(inTitle[2] ?? inTitle[3]); }
  const raw = all(body, "category"), flags = plain(raw.join(" "));
  const genres = [...new Set(raw.filter((c) => !/^(inédit|fin|xy|rediffusion|direct|en direct|divers|autre)$/i.test(c)))];
  const r = all(body, "director"), y = +(all(body, "date")[0] ?? "").slice(0, 4);
  const img = decode(body.match(/<icon src="([^"]+)"/)?.[1] ?? "").replace(/^http:/, "https:"), u = all(body, "sub-title")[0];
  const row = {
    c: channel, s, e, t, u: u === t ? undefined : u, d: all(body, "desc")[0], k: categorize(genres, (e - s) / 6e4, b !== undefined, r.length > 0),
    g: genres.slice(0, 2).join(", ") || undefined, y: y > 1880 && y < 2100 ? y : undefined, i: img.startsWith("https://") ? img : undefined, a, b,
    r: r.join(", ") || undefined, o: all(body, "actor").slice(0, 10).join(", ") || undefined, p: all(body, "presenter").slice(0, 5).join(", ") || undefined,
    l: all(body, "country")[0], x: all(body.match(/<rating[\s\S]*?<\/rating>/)?.[0] ?? "", "value")[0],
    n: body.includes("<premiere") || /\binedit\b/.test(flags) ? 1 : undefined, z: body.includes("<previously-shown") || /\brediffusion\b/.test(flags) ? 1 : undefined,
    v: body.includes("<live") || /\bdirect\b/.test(flags) ? 1 : undefined,
  };
  return JSON.parse(JSON.stringify(row));
}

export function parseGuide(xml, wanted) {
  const rows = new Map(), logos = {};
  for (const m of xml.matchAll(/<channel id="([^"]+)">([\s\S]*?)<\/channel>/g)) {
    const icon = m[2].match(/<icon src="(https:[^"]+)"/)?.[1];
    if (icon && wanted.has(m[1])) logos[m[1]] = decode(icon);
  }
  for (const m of xml.matchAll(/<programme ([^>]*)>([\s\S]*?)<\/programme>/g)) {
    const channel = m[1].match(/channel="([^"]+)"/)?.[1];
    if (!wanted.has(channel)) continue;
    const row = parseProgramme(m[1], m[2], channel);
    if (row) rows.set(`${channel}|${row.s}`, row);
  }
  return { rows: [...rows.values()], logos };
}

/** Fusionne le nouveau fichier avec les programmes enregistrés. Une chaîne absente du fichier n'est jamais effacée. */
export function merge(old, fresh) {
  const group = (list) => { const m = new Map(); for (const p of list) m.has(p.c) ? m.get(p.c).push(p) : m.set(p.c, [p]); return m; };
  const before = group(old), now = group(fresh), out = [];
  const n = { ajoutes: 0, modifies: 0, deplaces: 0, retires: 0 };
  const bare = (p) => JSON.stringify({ ...p, m: undefined });
  for (const [c, list] of before) if (!now.has(c)) out.push(...list);
  for (const [c, list] of now) {
    const from = Math.min(...list.map((p) => p.s)), to = Math.max(...list.map((p) => p.s));
    const prev = before.get(c) ?? [], byStart = new Map(prev.map((p) => [p.s, p])), starts = new Set(list.map((p) => p.s));
    out.push(...prev.filter((p) => p.s < from || p.s > to));
    const gone = new Set(prev.filter((p) => p.s >= from && p.s <= to && !starts.has(p.s)));
    for (const p of list) {
      const same = byStart.get(p.s);
      if (same) {
        if (bare(same) !== bare(p)) n.modifies++;
        out.push(same.m && same.t === p.t ? { ...p, m: same.m } : p);
        continue;
      }
      let match;
      if (p.e - p.s >= 6e5) for (const q of gone)
        if (q.t === p.t && Math.abs(q.s - p.s) <= 108e5 && (!match || Math.abs(q.s - p.s) < Math.abs(match.s - p.s))) match = q;
      if (match) { gone.delete(match); n.deplaces++; out.push({ ...p, m: match.m ?? match.s }); } else { n.ajoutes++; out.push(p); }
    }
    n.retires += gone.size;
  }
  return { programs: out, counts: n };
}
