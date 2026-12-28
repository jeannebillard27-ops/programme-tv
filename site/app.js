import { addDays, dayEnd, dayStart, duration, fullDay, instant, stamp, time, tvDate, weekday } from "./time.js";
import { forgetKey, getFile, keyFrom, readSealed, savedKey, saveKey } from "./vault.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").toLowerCase();
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  tv: icon('<rect x="2" y="7" width="20" height="14" rx="2"/><path d="m17 2-5 5-5-5"/>'), search: icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  star: icon('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>'), pulse: icon('<path d="M3 12h4l3 8 4-16 3 8h4"/>'),
  back: icon('<path d="M19 12H5m7 7-7-7 7-7"/>'), close: icon('<path d="M18 6 6 18M6 6l12 12"/>'), theme: icon('<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>'),
};
const CATS = { films: "Films", series: "Séries", telefilms: "Téléfilms", documentaires: "Documentaires", divertissement: "Divertissements", actualites: "Actualités", politique: "Politique", sport: "Sport", jeunesse: "Jeunesse", culture: "Culture", magazines: "Magazines", telerealite: "Téléréalité", autre: "Autres" };
const VIEWS = [["accueil", "Accueil", 1], ["maintenant", "En ce moment", 1], ["suivant", "À suivre", 1], ["soir", "Ce soir"], ["nuit", "2e partie de soirée"], ["journee", "Toute la journée"]];
const PX = 3.6, SIDE = 64;

const local = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } } };
let key, etat, loadedAt = 0, prefs = local.get("chaines", {}), shown = "";
const files = new Map();

/* Thème */
const media = matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => { const t = local.get("theme", "auto"); document.documentElement.dataset.theme = t === "auto" ? (media.matches ? "dark" : "light") : t; };
media.addEventListener("change", applyTheme); applyTheme();

/* Données */
const statusOf = (c) => prefs[c.id] ?? (c.base ? "shown" : "hidden");
const visible = () => etat.chaines.filter((c) => statusOf(c) !== "hidden");
const load = (name) => { if (!files.has(name)) { const p = readSealed(key, `${name}.bin`).then((x) => x ?? []); p.catch(() => files.delete(name)); files.set(name, p); } return files.get(name); };
async function day(date) {
  const list = visible(), ids = new Set(list.map((c) => c.id)), parts = [];
  if (etat.jours[date] === undefined) return [];
  if (list.some((c) => c.base)) parts.push(load(`${date}-a`));
  if (list.some((c) => !c.base)) parts.push(load(`${date}-b`));
  return (await Promise.all(parts)).flat().filter((p) => ids.has(p.c));
}
const idOf = (p) => `${p.c}~${p.s}`;

/* Navigation : tout est dans l'adresse, le bouton retour fonctionne donc partout. */
const params = () => new URLSearchParams(location.hash.slice(1));
const href = (changes, reset) => { const q = reset ? new URLSearchParams() : params(); for (const [k, v] of Object.entries(changes)) v ? q.set(k, v) : q.delete(k); return `#${q}`; };
const go = (changes) => { location.hash = href(changes); };

/* Éléments */
const logo = (c, small) => `<span class="logo${small ? " sm" : ""}">${c.logo ? `<img src="${esc(c.logo)}" alt="${esc(c.name)}" loading="lazy" data-alt="${esc(c.name)}">` : esc(c.name)}</span>`;
const image = (p) => `<span class="img">${p.i ? `<img src="${esc(p.i)}" alt="" loading="lazy" decoding="async" data-alt="${esc(p.t[0])}">` : esc(p.t[0])}</span>`;
const meta = (p) => {
  const ep = p.a && p.b ? `S${p.a} É${p.b}` : p.b ? `Épisode ${p.b}` : p.a ? `Saison ${p.a}` : "";
  return `<span class="meta">${p.v ? "<b>Direct</b>" : ""}${p.n ? "<b>Inédit</b>" : ""}${p.z ? "<b>Rediffusion</b>" : ""}${esc([ep, p.g, duration(p.e - p.s)].filter(Boolean).join(", "))}</span>`;
};
const progress = (p) => `<span class="wide" data-s="${p.s}" data-e="${p.e}"><span class="bar"><i></i></span><span class="left"><span></span><span></span></span></span>`;
const row = (p, now, { c, next, when } = {}) => {
  const live = now >= p.s && now < p.e;
  return `<article class="row${c ? "" : " solo"}">${c ? `<button class="chan" data-chan="${esc(c.id)}" aria-label="Programme de ${esc(c.name)}">${logo(c)}${c.number ?? ""}</button>` : ""}
<button class="open${p.e <= now ? " done" : ""}" data-p="${esc(idOf(p))}"><span><span class="when">${when ? `${esc(when)}, ` : ""}${time(p.s)}${live ? "<em>En cours</em>" : ""}</span><b class="t">${esc(p.t)}</b>${p.u ? `<span class="u">${esc(p.u)}</span>` : ""}${meta(p)}</span>${image(p)}${p.d ? `<span class="syn wide">${esc(p.d)}</span>` : ""}${live ? progress(p) : ""}</button>
${next ? `<button class="next" data-p="${esc(idOf(next))}"><span>À suivre, ${time(next.s)}</span><b>${esc(next.t)}</b></button>` : ""}</article>`;
};
const tile = (p, c) => `<button class="tile" data-p="${esc(idOf(p))}"><span class="pic">${image(p)}${c ? logo(c, 1) : ""}</span><span class="when">${time(p.s)}</span><b class="t">${esc(p.t)}</b>${meta(p)}</button>`;
const empty = (text, more = "") => `<div><p class="info">${text}</p>${more}</div>`;

function grid(date, now, chans, by, match, tall) {
  const a = dayStart(date), z = dayEnd(date), x = (ms) => ((Math.min(z, Math.max(a, ms)) - a) / 6e4) * PX;
  let h = "";
  for (let t = a; t < z; t += 36e5) h += `<span style="left:${SIDE + x(t)}px">${time(t)}</span>`;
  const lines = chans.map((c) => {
    const list = by.get(c.id) ?? [];
    return `<div class="line"><button class="chan" data-chan="${esc(c.id)}" aria-label="Programme de ${esc(c.name)}">${logo(c)}</button>${list.map((p) => {
      const l = x(p.s), w = x(p.e) - l;
      return `<button class="block${now >= p.s && now < p.e ? " on" : p.e <= now ? " old" : ""}${match(p) ? "" : " dim"}" data-p="${esc(idOf(p))}" style="left:${SIDE + l}px;width:${Math.max(4, w - 2)}px" aria-label="${time(p.s)} ${esc(p.t)}">${w > 34 ? `<span><b>${esc(p.t)}</b><small>${time(p.s)}</small></span>` : ""}</button>`;
    }).join("")}${list.length ? "" : '<span class="none">Pas de données pour cette chaîne ce jour-là</span>'}</div>`;
  }).join("");
  return `<div class="grid${tall ? " tall" : ""}" tabindex="0" role="region" aria-label="Grille horaire" data-start="${a}" data-from="${now >= a && now < z ? now - 15e5 : instant(date, 20, 30)}"><div style="width:${SIDE + x(z)}px"><div class="hours"><i></i>${h}</div>${lines}${now >= a && now < z ? `<span class="now" style="left:${SIDE + x(now)}px"></span>` : ""}</div></div>`;
}

function evening(list, date) {
  const at = (h, m) => instant(date, h, m), long = (p, n) => p.e - p.s >= n * 6e4;
  const prime = list.find((p) => p.s >= at(20, 40) && p.s <= at(21, 45) && long(p, 35)) ?? list.find((p) => p.s <= at(21, 20) && p.e > at(21, 20));
  const from = Math.max(prime?.e ?? 0, at(22, 10));
  return { prime, second: list.find((p) => p.s >= from && p.s <= at(25, 0) && long(p, 25)) };
}

/* Pages */
async function guide(q) {
  const now = Date.now(), today = tvDate(now), asked = q.get("date") ?? "";
  const date = asked >= addDays(today, -7) && asked <= addDays(today, 7) ? asked : today;
  const views = VIEWS.filter((v) => date === today || !v[2]), view = views.find((v) => v[0] === q.get("vue"))?.[0] ?? views[0][0];
  const cat = q.get("cat"), fav = q.get("fav"), cards = q.get("aff") === "cartes", programs = await day(date), by = new Map();
  for (const p of programs) by.has(p.c) ? by.get(p.c).push(p) : by.set(p.c, [p]);
  const all = visible(), favs = all.filter((c) => statusOf(c) === "favorite"), chans = fav ? favs : [...favs, ...all.filter((c) => !favs.includes(c))];
  const match = (p) => !cat || p.k === cat, chan = all.find((c) => c.id === q.get("chaine"));
  const cur = (c) => { const l = by.get(c.id) ?? [], p = l.find((p) => now >= p.s && now < p.e); return { p, next: l.find((n) => n.s >= (p?.e ?? now)) }; };
  const nothing = empty("Aucun programme trouvé avec ces filtres.");
  const rows = (pick) => chans.map((c) => { const { p, next } = pick(c); return p && match(p) ? row(p, now, { c, next }) : ""; });
  const body = () => {
    if (!all.length) return empty("Aucune chaîne affichée.", `<p><a class="btn" href="#page=chaines">Choisir mes chaînes</a></p>`);
    if (!programs.length) return empty(date < today ? "Aucune archive pour cette journée. Les programmes sont enregistrés depuis le 27 décembre 2026." : "La source n'a pas encore publié les programmes de cette journée. Ils apparaîtront ici dès leur publication.");
    if (chan) { const l = (by.get(chan.id) ?? []).filter(match); return `<section><div class="head"><h2><button class="btn" data-go="chaine=" aria-label="Retour au guide">${I.back}</button>${logo(chan)}${esc(chan.name)}</h2></div><div class="columns">${l.map((p) => row(p, now)).join("")}</div>${l.length ? "" : nothing}</section>`; }
    if (fav && !favs.length) return empty("Tu n'as pas encore de chaîne favorite.", `<p><a class="btn" href="#page=chaines">Choisir mes favorites</a></p>`);
    if (view === "accueil") {
      const lead = rows(cur).filter(Boolean).slice(0, 6), named = new Map(chans.map((c) => [c.id, c]));
      const tonight = chans.map((c) => [evening(by.get(c.id) ?? [], date).prime, c]).filter(([p]) => p && match(p));
      const fiction = programs.filter((p) => named.has(p.c) && p.e > now && match(p) && p.e - p.s >= 24e5 && ["films", "telefilms", "series"].includes(p.k)).sort((a, b) => a.s - b.s).slice(0, 24);
      return `<section><div class="head"><h2>En ce moment</h2><button class="link" data-go="vue=maintenant">Toutes les chaînes</button></div><div class="columns">${lead.join("")}</div>${lead.length ? "" : nothing}</section>
${tonight.length ? `<section><div class="head"><h2>Ce soir</h2><button class="link" data-go="vue=soir">Tout voir</button></div><div class="shelf">${tonight.map(([p, c]) => tile(p, c)).join("")}</div></section>` : ""}
${fiction.length ? `<section><div class="head"><h2>Films et séries du jour</h2></div><div class="shelf">${fiction.map((p) => tile(p, named.get(p.c))).join("")}</div></section>` : ""}
<section><div class="head"><h2>${favs.length ? "Grille de mes favorites" : "Grille horaire"}</h2><button class="link" data-go="vue=journee&aff=">Grille complète</button></div>${grid(date, now, (favs.length ? favs : chans).slice(0, 10), by, match)}</section>`;
    }
    if (view === "journee" && !cards) return grid(date, now, chans, by, match, 1);
    if (view === "journee") return chans.map((c) => { const l = (by.get(c.id) ?? []).filter((p) => match(p) && (cat || p.e - p.s >= 9e5)); return l.length ? `<section class="lazy"><div class="head"><h2>${logo(c, 1)}${esc(c.name)}</h2><button class="link" data-chan="${esc(c.id)}">Voir la liste</button></div><div class="shelf">${l.map((p) => tile(p)).join("")}</div></section>` : ""; }).join("") || nothing;
    const list = rows(view === "maintenant" ? cur : view === "suivant" ? (c) => ({ p: cur(c).next }) : (c) => { const e = evening(by.get(c.id) ?? [], date); return { p: view === "soir" ? e.prime : e.second }; }).join("");
    return list ? `<div class="columns">${list}</div>` : nothing;
  };
  const days = Array.from({ length: 15 }, (_, i) => addDays(today, i - 7));
  return `<header><h1>${fullDay(date)}</h1><p class="info small">Données vérifiées le ${stamp(etat.succes)}</p></header>
<div class="scroll days" role="group" aria-label="Choisir une date">${days.map((d) => `<button data-go="date=${d === today ? "" : d}" ${d === date ? 'aria-current="date"' : ""} class="${d < today ? "past" : ""}" aria-label="${fullDay(d)}"><span>${d === today ? "auj." : weekday(d)}</span><b>${+d.slice(8)}</b></button>`).join("")}</div>
<div class="scroll views" role="group" aria-label="Moment de la journée">${views.map(([id, label]) => `<button data-go="vue=${id}&chaine=" aria-pressed="${!chan && id === view}">${label}</button>`).join("")}</div>
<div class="filters"><button class="btn" data-go="fav=${fav ? "" : 1}&chaine=" aria-pressed="${!!fav}">${I.star}Favorites</button><select data-param="cat" aria-label="Catégorie"><option value="">Toutes catégories</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === cat ? "selected" : ""}>${v}</option>`).join("")}</select>${view === "journee" && !chan ? `<button class="btn" data-go="aff=${cards ? "" : "cartes"}">${cards ? "Voir la grille" : "Voir en cartes"}</button>` : ""}</div>${body()}`;
}

async function results(q) {
  const text = (q.get("q") ?? "").trim(), cat = q.get("cat"), words = plain(text).split(/\s+/).filter(Boolean);
  if (text.length < 2 && !cat) return empty("Écris au moins deux lettres ou choisis une catégorie. La recherche porte sur les 15 jours et sur tes chaînes affichées.");
  const now = Date.now(), today = tvDate(now), byId = new Map(etat.chaines.map((c) => [c.id, c])), found = new Map();
  const lists = await Promise.all(Array.from({ length: 15 }, (_, i) => day(addDays(today, i - 7))));
  for (const p of lists.flat()) {
    if (cat && p.k !== cat) continue;
    const hay = p.hay ??= plain([p.t, p.u, p.o, p.r, p.p, byId.get(p.c)?.name].filter(Boolean).join(" | "));
    if (words.every((w) => hay.includes(w))) found.set(idOf(p), p);
  }
  const list = [...found.values()], next = list.filter((p) => p.e > now).sort((a, b) => a.s - b.s), past = list.filter((p) => p.e <= now).sort((a, b) => b.s - a.s);
  if (!list.length) return empty("Aucun résultat. Vérifie l'orthographe, ou affiche plus de chaînes dans l'onglet Chaînes.");
  const show = (l) => `<div class="columns">${l.map((p) => { const d = tvDate(p.s); return row(p, now, { c: byId.get(p.c), when: `${weekday(d)} ${+d.slice(8)}` }); }).join("")}</div>`;
  return `${next.length ? `<section><h2>En cours et à venir</h2>${show(next.slice(0, 80))}</section>` : ""}${past.length ? `<section><h2>Déjà diffusés</h2>${show(past.slice(0, 40))}</section>` : ""}${next.length > 80 || past.length > 40 ? '<p class="info">Seuls les résultats les plus proches s\'affichent. Précise ta recherche pour en voir d\'autres.</p>' : ""}`;
}
async function search(q) {
  const cat = q.get("cat");
  return `<header><h1>Recherche</h1></header><input class="field" type="search" id="q" enterkeyhint="search" autocomplete="off" value="${esc(q.get("q"))}" placeholder="Film, série, acteur, chaîne" aria-label="Rechercher un programme">
<div class="chips" role="group" aria-label="Catégories">${Object.entries(CATS).map(([k, v]) => `<button class="btn" data-go="cat=${k === cat ? "" : k}" aria-pressed="${k === cat}">${v}</button>`).join("")}</div><div id="resultats" aria-live="polite">${await results(q)}</div>`;
}

const chanItem = (c) => { const s = statusOf(c); return `<li><span class="n">${c.number ?? ""}</span>${logo(c, 1)}<span class="name">${esc(c.name)}</span><button class="star" data-pref="${esc(c.id)}" data-to="${s === "favorite" ? "shown" : "favorite"}" aria-pressed="${s === "favorite"}" aria-label="${esc(c.name)} en favorite">${I.star}</button><button class="switch" role="switch" data-pref="${esc(c.id)}" data-to="${s === "hidden" ? "shown" : "hidden"}" aria-checked="${s !== "hidden"}" aria-label="Afficher ${esc(c.name)}"><i></i></button></li>`; };
const channelsPage = () => `<header><h1>Mes chaînes</h1><p class="info">L'étoile place une chaîne en tête du guide. L'interrupteur l'affiche ou la masque. Ces choix restent sur cet appareil.</p></header>
<section><h2>Chaînes 1 à 29</h2><ul class="chanlist">${etat.chaines.filter((c) => c.base).map(chanItem).join("")}</ul></section><section><h2>Autres chaînes</h2><ul class="chanlist">${etat.chaines.filter((c) => !c.base).map(chanItem).join("")}</ul></section>`;

function statusPage() {
  const today = tvDate(Date.now()), days = Array.from({ length: 15 }, (_, i) => addDays(today, i - 7)), max = Math.max(1, ...days.map((d) => etat.jours[d] ?? 0));
  const last = etat.verifications[0], age = Date.now() - last.le, S = { succes: "Programmes mis à jour", inchange: "Aucun changement", echec: "Échec" };
  const [cls, text] = last.statut === "echec" ? ["ko", "La dernière récupération a échoué. Les programmes enregistrés restent affichés."] : age > 6 * 36e5 ? ["ko", "Aucune vérification depuis plus de 6 heures. GitHub a sans doute suspendu la tâche automatique."] : ["ok", "La mise à jour automatique fonctionne."];
  return `<header><h1>État du système</h1><p class="${cls}">${text}</p></header>
<section><h2>Programmes enregistrés par jour</h2><ul class="count">${days.map((d) => `<li><span>${weekday(d)} ${+d.slice(8)}</span><span><i style="width:${((etat.jours[d] ?? 0) / max) * 100}%"></i></span><span>${etat.jours[d] ?? (d < today ? "pas d'archive" : "pas encore publié")}</span></li>`).join("")}</ul></section>
<section><h2>Sources</h2><ul class="state">${Object.values(etat.sources).map((s) => `<li><b>${esc(s.nom)}</b>${s.publie ? `<span>Fichier publié le ${stamp(s.publie)}</span>` : ""}${s.succes ? `<span>Dernière vérification réussie le ${stamp(s.succes)}</span>` : ""}${s.erreur ? `<span class="ko">Erreur du ${stamp(s.erreurLe)} : ${esc(s.erreur)}</span>` : ""}</li>`).join("")}</ul><p class="info small">Données : <a href="https://xmltvfr.fr" target="_blank" rel="noreferrer">xmltvfr.fr</a>. La source publie un nouveau fichier par jour.</p></section>
<section><h2>Dernières vérifications</h2><ul class="state">${etat.verifications.slice(0, 24).map((r) => `<li><b class="${r.statut === "echec" ? "ko" : ""}">${S[r.statut]}</b><span>${stamp(r.le)}, ${esc(r.origine)}</span>${r.statut === "succes" ? `<span>${r.ajoutes} ajoutés, ${r.modifies} modifiés, ${r.deplaces} horaires déplacés, ${r.retires} retirés</span>` : ""}${r.message ? `<span class="ko">${esc(r.message)}</span>` : ""}</li>`).join("")}</ul></section>
<p><button class="btn" id="oublier">Verrouiller cet appareil</button></p>`;
}

/* Fiche */
async function sheet(id) {
  const box = $("#fiche");
  if (!id) { if (box.open) box.close(); return; }
  const at = id.lastIndexOf("~"), c = etat.chaines.find((x) => x.id === id.slice(0, at)), s = +id.slice(at + 1), d = tvDate(s || 0);
  const p = c && etat.jours[d] !== undefined ? (await load(`${d}-${c.base ? "a" : "b"}`)).find((x) => x.c === c.id && x.s === s) : null;
  const close = `<button class="close" data-go="p=" aria-label="Fermer">${I.close}</button>`, now = Date.now();
  box.innerHTML = !p ? `<div class="sheet"><h2 id="fiche-titre">Fiche indisponible</h2><p>La source a sans doute modifié ce programme.</p></div>${close}` : `${image(p)}${close}<div class="sheet"><div class="slot">${logo(c)}<span><span>${esc(c.name)}${c.number ? `, canal ${c.number}` : ""}</span><b>${fullDay(d)}, ${time(p.s)} à ${time(p.e)}</b></span></div>
<h2 id="fiche-titre">${esc(p.t)}</h2>${p.u ? `<p><b>${esc(p.u)}</b></p>` : ""}${meta(p)}${p.m ? `<p class="warn">Horaire modifié : prévu au départ à ${time(p.m)}.</p>` : ""}${now >= p.s && now < p.e ? progress(p) : ""}<p>${esc(p.d ?? "La source ne fournit pas de synopsis pour ce programme.")}</p>
<dl>${[["Année", p.y], ["Réalisation", p.r], ["Avec", p.o], ["Présentation", p.p], ["Pays", p.l], ["Public", p.x && p.x !== "-0" ? p.x.replace(/^-(\d+)$/, "Déconseillé aux moins de $1 ans") : ""]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
${c.url ? `<div><a class="btn" href="${esc(c.url)}" target="_blank" rel="noreferrer">Ouvrir ${esc(c.site)}</a><p class="info small">Site officiel de la chaîne. La source ne donne pas de lien direct vers le replay.</p></div>` : ""}</div>`;
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  tick();
}
$("#fiche").addEventListener("cancel", (e) => { e.preventDefault(); go({ p: "" }); });

/* Rendu */
let turn = 0;
async function render(force) {
  const q = params(), p = q.get("p"); q.delete("p");
  const page = q.get("page") ?? "guide", id = q.toString(), mine = ++turn;
  try {
    if (force || id !== shown) {
      const y = force ? scrollY : 0, keep = force ? [...document.querySelectorAll(".shelf, .grid")].map((e) => [e.scrollLeft, e.scrollTop]) : [];
      const html = await ({ recherche: search, chaines: channelsPage, etat: statusPage }[page] ?? guide)(q);
      if (mine !== turn) return;
      const oldDate = params().get("date"), sameGuide = page === "guide" && !force && shown && !/page=/.test(shown);
      $("#page").innerHTML = `<button class="theme" id="theme" aria-label="Changer de thème" title="Thème ${{ auto: "automatique", light: "clair", dark: "sombre" }[local.get("theme", "auto")]}">${I.theme}</button>${html}`;
      shown = id;
      $("#nav").hidden = false;
      $("#nav").innerHTML = [["guide", "Guide", I.tv, "#"], ["recherche", "Recherche", I.search, "#page=recherche"], ["chaines", "Chaînes", I.star, "#page=chaines"], ["etat", "État", I.pulse, "#page=etat"]].map(([k, l, i, h]) => `<a href="${h}" ${k === page ? 'aria-current="page"' : ""}>${i}<span>${l}</span></a>`).join("");
      const on = $(".days [aria-current]"), strip = $(".days"), tab = $('.views [aria-pressed="true"]');
      if (on) strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2 + on.clientWidth / 2;
      if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - 16;
      for (const g of document.querySelectorAll(".grid")) g.scrollLeft = ((+g.dataset.from - +g.dataset.start) / 6e4) * PX;
      if (keep.length) document.querySelectorAll(".shelf, .grid").forEach((e, i) => keep[i] && ([e.scrollLeft, e.scrollTop] = keep[i]));
      if (!sameGuide || force) scrollTo(0, y); else if (oldDate !== null || scrollY > 200) scrollTo(0, 0);
      tick();
    }
    await sheet(p);
  } catch (e) {
    console.error(e);
    if (mine === turn) $("#page").innerHTML = `<div class="lock"><h1>Chargement impossible</h1><p class="info">${esc(navigator.onLine ? "Les programmes n'ont pas pu être lus. Réessaie dans un instant." : "Tu n'es pas connectée à internet.")}</p><button class="btn main-btn" id="relancer">Réessayer</button></div>`;
  }
}
let ended = false;
function tick() {
  const now = Date.now();
  for (const e of document.querySelectorAll("[data-e]")) {
    const s = +e.dataset.s, z = +e.dataset.e, [a, b] = e.querySelectorAll(".left span");
    $("i", e).style.transform = `scaleX(${Math.min(1, Math.max(0, (now - s) / (z - s)))})`;
    a.textContent = `${duration(now - s)} écoulées`; b.textContent = now < z ? `reste ${duration(z - now)}` : "terminé";
    if (now >= z) ended = true;
  }
  const g = document.querySelectorAll(".grid");
  for (const x of g) { const n = $(".now", x); if (n) n.style.left = `${SIDE + ((now - +x.dataset.start) / 6e4) * PX}px`; }
}
setInterval(() => { if (!etat || document.hidden) return; tick(); if (ended && !$("#fiche").open && document.activeElement?.id !== "q") { ended = false; render(true); } }, 20000);

/* Ouverture */
async function refresh() {
  const next = await readSealed(key, "etat.bin");
  if (!next) throw new Error("absent");
  if (next.succes !== etat?.succes || Object.keys(next.jours).join() !== Object.keys(etat?.jours ?? {}).join()) files.clear();
  etat = next; loadedAt = Date.now();
}
function lock(message = "") {
  $("#nav").hidden = true; shown = "";
  $("#page").innerHTML = `<form class="lock"><img src="icone.png" alt=""><h1>Programme TV</h1><label for="mdp">Mot de passe</label><input class="field" id="mdp" type="password" autocomplete="current-password" required><button class="btn main-btn">Ouvrir le guide</button><p class="ko" role="alert">${esc(message)}</p></form>`;
}
async function start() {
  key = await savedKey();
  if (!key) return lock();
  try { await refresh(); } catch (e) { return e.name === "OperationError" ? lock("Le mot de passe a changé. Saisis le nouveau.") : lock(navigator.onLine ? "Les programmes ne sont pas encore disponibles. Réessaie dans quelques minutes." : "Tu n'es pas connectée à internet."); }
  await render(true);
}
addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $(".main-btn"), value = $("#mdp").value; b.disabled = true; b.textContent = "Ouverture";
  try {
    const m = await getFile("cle.json");
    if (!m) return lock("Les programmes ne sont pas encore disponibles. Réessaie dans quelques minutes.");
    key = await keyFrom(value, await m.json());
    await refresh(); await saveKey(key); await render(true);
  } catch (err) { lock(err.name === "OperationError" ? "Mot de passe incorrect." : "Connexion impossible. Réessaie."); $("#mdp").focus(); }
});
addEventListener("hashchange", () => etat && render());
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !etat || Date.now() - loadedAt < 15 * 6e4) return;
  try { await refresh(); } catch { return; }
  if (!$("#fiche").open) render(true);
});

let typing;
addEventListener("input", (e) => {
  if (e.target.id !== "q") return;
  clearTimeout(typing);
  typing = setTimeout(async () => {
    history.replaceState(null, "", href({ q: e.target.value.trim() })); shown = params().toString();
    const html = await results(params()); if ($("#resultats")) { $("#resultats").innerHTML = html; tick(); }
  }, 300);
});
addEventListener("change", (e) => { if (e.target.dataset.param) go({ [e.target.dataset.param]: e.target.value }); });
addEventListener("error", (e) => { const t = e.target; if (t.tagName === "IMG" && t.dataset.alt) t.replaceWith(t.dataset.alt); }, true);
addEventListener("click", async (e) => {
  if (e.target.id === "fiche") return go({ p: "" });
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.p) go({ p: d.p });
  else if (d.go !== undefined) go(Object.fromEntries(new URLSearchParams(d.go)));
  else if (d.chan) go({ chaine: d.chan, page: "", q: "", ...(params().get("page") ? { cat: "" } : {}) });
  else if (d.pref) { prefs = { ...prefs, [d.pref]: d.to }; local.set("chaines", prefs); const li = b.closest("li"); li.outerHTML = chanItem(etat.chaines.find((c) => c.id === d.pref)); }
  else if (b.id === "theme") { local.set("theme", { auto: "light", light: "dark", dark: "auto" }[local.get("theme", "auto")]); applyTheme(); b.title = `Thème ${{ auto: "automatique", light: "clair", dark: "sombre" }[local.get("theme", "auto")]}`; }
  else if (b.id === "oublier") { await forgetKey(); key = etat = undefined; files.clear(); lock("Cet appareil est verrouillé."); }
  else if (b.id === "relancer") { shown = ""; render(true); }
});
start();
