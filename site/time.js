// Dates du guide en heure de Paris. Une journée TV va de 6 h à 6 h le lendemain.
const TZ = "Europe/Paris";
const f = (o, l = "fr-FR") => new Intl.DateTimeFormat(l, { timeZone: TZ, ...o });
const partsFmt = f({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }, "en-GB");
const timeFmt = f({ hour: "2-digit", minute: "2-digit" }), fullFmt = f({ weekday: "long", day: "numeric", month: "long" });
const dowFmt = f({ weekday: "short" }), stampFmt = f({ day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const parts = (ms) => Object.fromEntries(partsFmt.formatToParts(ms).filter((p) => p.type !== "literal").map((p) => [p.type, +p.value]));
const pad = (n) => String(n).padStart(2, "0");
export const addDays = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const instant = (date, h, m = 0) => {
  const wanted = Date.parse(`${date}T00:00:00Z`) + (h * 60 + m) * 60000;
  const off = (ms) => { const p = parts(ms); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
  return wanted - off(wanted - off(wanted));
};
export const tvDate = (ms) => { const p = parts(ms), d = `${p.year}-${pad(p.month)}-${pad(p.day)}`; return p.hour < 6 ? addDays(d, -1) : d; };
export const dayStart = (d) => instant(d, 6), dayEnd = (d) => instant(addDays(d, 1), 6);
export const time = (ms) => timeFmt.format(ms).replace(":", "h");
export const fullDay = (d) => { const s = fullFmt.format(instant(d, 12)); return s[0].toUpperCase() + s.slice(1); };
export const weekday = (d) => dowFmt.format(instant(d, 12)).replace(".", "");
export const stamp = (ms) => stampFmt.format(ms).replace(":", "h");
export const duration = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${pad(m % 60)}` : ""}`; };
