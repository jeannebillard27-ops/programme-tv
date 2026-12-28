import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { channels } from "./channels.mjs";
import { deriveKey, ITERATIONS, seal, unseal } from "./crypto.mjs";
import { merge, parseGuide, unzipXml } from "./parse.mjs";
import { addDays, dayEnd, dayStart, tvDate } from "../site/time.js";

const DIR = process.env.DOSSIER ?? "donnees";
const BASE = process.env.SOURCE ?? "https://xmltvfr.fr/xmltv/";
const SOURCES = [
  { id: "france", file: "xmltv_fr.zip", label: "XML TV Fr, fichier France", min: 5000 },
  { id: "tnt", file: "xmltv_tnt.zip", label: "XML TV Fr, fichier TNT (secours)", min: 2000 },
];
const KEEP_DAYS = 30;
const password = process.env.MOT_DE_PASSE ?? "";
if (password.length < 10) {
  console.error("::error::" + (password ? "Le secret MOT_DE_PASSE est trop court : 10 caractères au minimum." : "Le secret MOT_DE_PASSE n'existe pas encore dans les réglages GitHub."));
  process.exit(1);
}

mkdirSync(DIR, { recursive: true });
const metaPath = `${DIR}/cle.json`, statePath = `${DIR}/etat.bin`;
let meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : null;
let key = meta && deriveKey(password, Buffer.from(meta.sel, "base64")), state = null;
if (key && existsSync(statePath)) {
  try { state = unseal(key, readFileSync(statePath)); } catch { console.warn("Le mot de passe a changé : l'historique repart de zéro."); }
}
if (!state) {
  for (const f of readdirSync(DIR)) if (f.endsWith(".bin")) rmSync(`${DIR}/${f}`);
  const salt = randomBytes(16);
  meta = { sel: salt.toString("base64"), iterations: ITERATIONS };
  key = deriveKey(password, salt);
  writeFileSync(metaPath, JSON.stringify(meta));
  state = { chaines: [], sources: {}, verifications: [], jours: {}, succes: null };
}

const wanted = new Set(channels.map((c) => c.id));
// Si la liste des chaînes change, le fichier est relu même s'il n'a pas bougé, pour reclasser les programmes.
const liste = JSON.stringify(channels.map((c) => [c.id, c.base]));
if (state.liste !== liste) for (const s of Object.values(state.sources)) delete s.etag;
const started = Date.now(), errors = [];
let run = null, essais = 0;
for (const src of SOURCES) {
  const known = (state.sources[src.id] ??= { nom: src.label });
  for (let i = 0; i < 3 && !run; i++) {
    essais++;
    try {
      const res = await fetch(BASE + src.file, { headers: known.etag ? { "If-None-Match": known.etag } : {}, signal: AbortSignal.timeout(120000) });
      const etag = res.headers.get("etag");
      if (res.status === 304 || (res.ok && known.etag && etag === known.etag)) {
        await res.body?.cancel();
        run = { statut: "inchange" };
      } else {
        if (!res.ok) throw new Error(`Réponse ${res.status} de la source`);
        const { rows, logos } = parseGuide(unzipXml(Buffer.from(await res.arrayBuffer())), wanted);
        if (rows.length < src.min) throw new Error(`Fichier incomplet : ${rows.length} programmes`);
        store(rows, logos, run = { statut: "succes", total: rows.length });
        known.etag = etag;
        known.publie = Date.parse(res.headers.get("last-modified") ?? "") || null;
      }
      run.source = src.label;
      state.succes = known.succes = Date.now();
    } catch (e) {
      run = null;
      known.erreur = String(e?.cause?.message ?? e?.message ?? e).slice(0, 200);
      known.erreurLe = Date.now();
      errors.push(`${src.label}, essai ${i + 1} : ${known.erreur}`);
      console.warn(errors.at(-1));
      if (i < 2) await new Promise((r) => setTimeout(r, 4000 * (i + 1)));
    }
  }
  if (run) break;
}

/** Fusionne, puis réécrit uniquement les journées modifiées. */
function store(rows, logos, run) {
  const old = new Map();
  for (const f of readdirSync(DIR)) if (/^\d{4}-\d\d-\d\d-[ab]\.bin$/.test(f)) for (const p of unseal(key, readFileSync(`${DIR}/${f}`))) old.set(`${p.c}|${p.s}`, p);
  const { programs, counts } = merge([...old.values()], rows);
  Object.assign(run, counts);
  const base = new Set(channels.filter((c) => c.base).map((c) => c.id));
  const oldest = addDays(tvDate(started), -KEEP_DAYS), days = new Map();
  for (const p of programs) {
    // Un programme à cheval sur deux journées figure dans les deux.
    for (let d = tvDate(p.s); dayStart(d) < p.e; d = addDays(d, 1)) {
      if (d < oldest) continue;
      const name = `${d}-${base.has(p.c) ? "a" : "b"}`;
      days.has(name) ? days.get(name).push(p) : days.set(name, [p]);
    }
  }
  for (const f of readdirSync(DIR)) if (/^\d{4}-\d\d-\d\d-[ab]\.bin$/.test(f) && !days.has(f.slice(0, -4))) rmSync(`${DIR}/${f}`);
  state.jours = {};
  for (const [name, list] of days) {
    list.sort((x, y) => x.s - y.s);
    const d = name.slice(0, 10);
    state.jours[d] = (state.jours[d] ?? 0) + list.filter((p) => p.s >= dayStart(d) && p.s < dayEnd(d)).length;
    const path = `${DIR}/${name}.bin`;
    if (!existsSync(path) || JSON.stringify(unseal(key, readFileSync(path))) !== JSON.stringify(list)) writeFileSync(path, seal(key, list));
  }
  state.logos = { ...state.logos, ...logos };
  state.liste = liste;
}

run ??= { statut: "echec" };
Object.assign(run, { le: started, origine: { schedule: "automatique", push: "installation", workflow_dispatch: "manuelle" }[process.env.ORIGINE] ?? "locale", essais, message: errors.join(" ; ").slice(0, 900) || undefined });
state.verifications = [run, ...state.verifications].slice(0, 48);
// En cas de panne pendant un changement de liste, l'ancienne liste reste affichée : elle correspond encore aux fichiers.
if (state.liste === liste) state.chaines = channels.map((c) => ({ ...c, logo: state.logos?.[c.id] ?? null }));
writeFileSync(statePath, seal(key, state));
console.log(JSON.stringify({ ...run, le: new Date(started).toISOString() }));
// Un échec de la source ne bloque pas la mise en ligne : les programmes déjà enregistrés restent affichés.
if (!state.succes) { console.error("Aucune donnée disponible pour le moment."); process.exit(1); }
