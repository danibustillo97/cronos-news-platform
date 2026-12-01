// Itinerario: the dates that matter in a series (final ida/vuelta, playoff,
// celebration…). Each event gets an analog clock showing kick-off time, a
// calendar tile and venue/TV; the next one gets a live countdown (the reader
// layer ticks it and shows the reader's own time zone).
//
// Times are Colombian time (UTC-5, no daylight saving) unless the row says
// otherwise ("UTC", "hora de España"…) — the fence keeps what the editor wrote.

import { delay, esc, registerVisual, srTable, type Visual } from "../core";

export interface ItineraryEvent {
  label: string;
  /** Epoch ms of the event, or null when only the date is known. */
  at: number | null;
  /** Calendar parts in Colombian time. */
  day: number; month: number; year: number;
  hour: number | null; minute: number | null;
  venue: string;
  tv: string;
  raw: string;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MONTH_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const COL_OFFSET_H = -5;

function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** "2026-12-03 19:30", "03/12/2026 7:30 p. m.", "3 de diciembre de 2026, 19:30", "3 dic 2026 15:30". */
export function parseWhen(text: string, fallbackYear = new Date().getFullYear()): { day: number; month: number; year: number; hour: number | null; minute: number | null } | null {
  const t = fold(text).replace(/\s+/g, " ").trim();
  let day: number | undefined; let month: number | undefined; let year: number | undefined;
  let m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) { year = +m[1]; month = +m[2]; day = +m[3]; }
  if (!m) { m = t.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b/); if (m) { day = +m[1]; month = +m[2]; year = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : undefined; } }
  if (!m) {
    m = t.match(/\b(\d{1,2})\s*(?:de\s*)?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?(?:\s*(?:de|del)?\s*(\d{4}))?/);
    if (m) { day = +m[1]; month = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"].indexOf(m[2] === "set" ? "sep" : m[2]) + 1; year = m[3] ? +m[3] : undefined; }
  }
  if (!day || !month || month < 1 || month > 12 || day > 31) return null;
  // Time: after the date part, "19:30", "7:30 p. m.", "15 h", "8 pm".
  const rest = m ? t.slice((m.index ?? 0) + m[0].length) : t;
  const tm = rest.match(/(\d{1,2})(?:[:.h](\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|h\b|hrs?\b)?/);
  let hour: number | null = null; let minute: number | null = null;
  if (tm && (tm[2] || tm[3])) {
    hour = +tm[1]; minute = tm[2] ? +tm[2] : 0;
    if (tm[3] && /p/.test(tm[3]) && hour < 12) hour += 12;
    if (tm[3] && /a/.test(tm[3]) && hour === 12) hour = 0;
    if (hour > 23 || minute > 59) { hour = null; minute = null; }
  }
  return { day, month, year: year ?? fallbackYear, hour, minute };
}

export function itinerary(v: Visual): ItineraryEvent[] {
  return v.rows.map(([label, when, venue, tv]) => {
    const p = parseWhen(when ?? "")!;
    const at = p.hour !== null ? Date.UTC(p.year, p.month - 1, p.day, p.hour - COL_OFFSET_H, p.minute ?? 0) : null;
    return { label: label.trim(), at, day: p.day, month: p.month, year: p.year, hour: p.hour, minute: p.minute, venue: (venue ?? "").trim(), tv: (tv ?? "").trim(), raw: when ?? "" };
  });
}

/** 19:30 -> "7:30 p. m." */
export function clock12(hour: number, minute: number): string {
  const h = hour % 12 || 12;
  return `${h}:${String(minute).padStart(2, "0")} ${hour < 12 ? "a. m." : "p. m."}`;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function weekday(e: ItineraryEvent): string {
  return WEEKDAYS[new Date(Date.UTC(e.year, e.month - 1, e.day, 12)).getUTCDay()];
}

/** An analog clock face (SVG) showing a time. */
function clockFace(hour: number, minute: number): string {
  const ha = ((hour % 12) + minute / 60) * 30;
  const ma = minute * 6;
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    const r1 = i % 3 === 0 ? 33 : 36; const r2 = 40;
    return `<line x1="${(50 + Math.sin(a) * r1).toFixed(1)}" y1="${(50 - Math.cos(a) * r1).toFixed(1)}" x2="${(50 + Math.sin(a) * r2).toFixed(1)}" y2="${(50 - Math.cos(a) * r2).toFixed(1)}" class="${i % 3 === 0 ? "nx-it-tick-major" : "nx-it-tick"}"/>`;
  }).join("");
  return `<svg class="nx-it-clock" viewBox="0 0 100 100" role="img" aria-label="${esc(clock12(hour, minute))}"><circle cx="50" cy="50" r="46" class="nx-it-face"/>${ticks}<line x1="50" y1="50" x2="50" y2="27" class="nx-it-hour" style="transform:rotate(${ha}deg)"/><line x1="50" y1="50" x2="50" y2="16" class="nx-it-min" style="transform:rotate(${ma}deg)"/><circle cx="50" cy="50" r="3.5" class="nx-it-pin"/></svg>`;
}

function render(v: Visual): string {
  const events = itinerary(v);
  // The countdown targets the first event with a time (the reader layer picks the next upcoming one).
  const target = events.find((e) => e.at !== null);
  const countdown = target
    ? `<div class="nx-it-count" data-nx-kickoffs="${events.map((e) => e.at ?? "").join(",")}" data-nx-labels="${esc(events.map((e) => e.label).join("|"))}" aria-live="polite">`
      + `<span class="nx-it-count-k">${esc(target.label)}</span>`
      + `<span class="nx-it-count-v">${esc(`${cap(weekday(target))} ${target.day} de ${MONTHS[target.month - 1]}`)}${target.hour !== null ? ` · ${esc(clock12(target.hour, target.minute ?? 0))}` : ""}</span>`
      + `<span class="nx-it-units" hidden>${["días", "horas", "min", "seg"].map((u) => `<span><b>--</b><small>${u}</small></span>`).join("")}</span>`
      + `<span class="nx-it-local" hidden></span></div>`
    : "";
  const list = `<ol class="nx-it">${events.map((e, i) =>
    `<li style="${delay(i)}">`
    + `<span class="nx-it-cal"><small>${MONTH_SHORT[e.month - 1]}</small><b>${e.day}</b><em>${weekday(e).slice(0, 3)}</em></span>`
    + (e.hour !== null ? clockFace(e.hour, e.minute ?? 0) : `<span class="nx-it-clock nx-it-tbd">Hora por confirmar</span>`)
    + `<span class="nx-it-info"><b>${esc(e.label)}</b>`
    + `<span>${esc(`${cap(weekday(e))} ${e.day} de ${MONTHS[e.month - 1]}${e.hour !== null ? ` · ${clock12(e.hour, e.minute ?? 0)} (hora de Colombia)` : ""}`)}</span>`
    + (e.venue ? `<span class="nx-it-venue">${esc(e.venue)}</span>` : "")
    + (e.tv ? `<span class="nx-it-tv">${esc(e.tv)}</span>` : "")
    + `</span></li>`).join("")}</ol>`;
  return countdown + list + srTable(v.title || "Itinerario", ["Evento", "Fecha", "Lugar", "Transmisión"], events.map((e) => [e.label, e.raw, e.venue, e.tv]));
}

registerVisual({
  kind: "itinerario", label: "Itinerario", family: "contexto",
  purpose: "Las fechas clave de una serie o una final: cada partido con su reloj, fecha, estadio y transmisión, y la cuenta regresiva al próximo.",
  aliases: ["agenda", "horarios", "cuentaregresiva", "cuenta", "reloj", "programacion", "programación"],
  columns: ["Evento", "Fecha y hora (Colombia)", "Estadio y ciudad (opcional)", "Transmisión (opcional)"], minCells: 2, minRows: 1, maxRows: 6,
  exampleTitle: "Final del torneo", example: [["Ida", "2099-12-30 20:00", "Estadio, ciudad", "Canal"], ["Vuelta", "2099-12-31 20:00", "Estadio, ciudad", "Canal"]],
  rule: "Fecha y hora oficiales en hora de Colombia, formato AAAA-MM-DD HH:MM (24 h). Si la hora no está confirmada, solo la fecha",
  graphic: false,
  normalize: (rows) => { const ok = rows.filter((r) => parseWhen(r[1] ?? "")); return ok.length ? ok : null; },
  render,
  describe: (v) => itinerary(v).map((e) => `${e.label}: ${weekday(e)} ${e.day} de ${MONTHS[e.month - 1]}${e.hour !== null ? ` a las ${clock12(e.hour, e.minute ?? 0)}` : ""}${e.venue ? `, en ${e.venue}` : ""}`).join(". ") + ".",
  insight: (v) => {
    const ev = itinerary(v).filter((e) => e.at !== null);
    if (ev.length < 2) return null;
    const days = Math.round((ev[ev.length - 1].at! - ev[0].at!) / 86_400_000);
    return days > 0 ? `Entre ${ev[0].label.toLowerCase()} y ${ev[ev.length - 1].label.toLowerCase()} hay ${days} ${days === 1 ? "día" : "días"} de diferencia.` : null;
  },
});
