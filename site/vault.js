// Déchiffrement dans le navigateur. Le mot de passe ne quitte jamais l'appareil : seule une clé non exportable y est conservée.
const db = () => new Promise((ok, ko) => { const r = indexedDB.open("programme-tv", 1); r.onupgradeneeded = () => r.result.createObjectStore("cle"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const store = async (mode, run) => { const d = await db(); return new Promise((ok, ko) => { const r = run(d.transaction("cle", mode).objectStore("cle")); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); };
export const savedKey = () => store("readonly", (s) => s.get("cle")).catch(() => undefined);
export const saveKey = (k) => store("readwrite", (s) => s.put(k, "cle")).catch(() => {});
export const forgetKey = () => store("readwrite", (s) => s.delete("cle")).catch(() => {});

export async function keyFrom(password, { sel, iterations }) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  const salt = Uint8Array.from(atob(sel), (c) => c.charCodeAt(0));
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
}
export async function getFile(name) {
  const res = await fetch(`donnees/${name}`, { cache: "no-cache" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Le serveur ne répond pas.");
  return res;
}
export async function readSealed(key, name) {
  const res = await getFile(name);
  if (!res) return null;
  const buf = await res.arrayBuffer();
  const zipped = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  return new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}
