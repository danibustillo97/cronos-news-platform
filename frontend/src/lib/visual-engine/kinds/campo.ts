// Campo: events placed on a pitch from real coordinates (an event-data
// provider: x 0→100 toward the rival goal, y 0→100 from left to right
// touchline). No coordinates, no pitch — the parser refuses rows without
// them, so a tactical graphic can never be "drawn by eye". With 6+ events
// the reader can switch to zones (a 3×3 density computed by NEXUS).

import { esc, fold, numberOf, registerVisual, srTable, type Visual } from "../core";

export type PitchType = "gol" | "remate" | "atajado" | "pase" | "recuperacion" | "falta" | "otro";
export interface PitchEvent { x: number; y: number; label: string; type: PitchType }

export function pitchType(text: string): PitchType {
  const w = fold(text);
  if (/\bgol\b/.test(w)) return "gol";
  if (/atajad|parad|salvad|bloquead/.test(w)) return "atajado";
  if (/remate|tiro|disparo|cabezazo/.test(w)) return "remate";
  if (/pase|asistencia|centro/.test(w)) return "pase";
  if (/recuper|intercep|robo/.test(w)) return "recuperacion";
  if (/falta/.test(w)) return "falta";
  return "otro";
}

const inRange = (n: number | null): n is number => n !== null && n >= 0 && n <= 100;

export function pitchEvents(v: Visual): PitchEvent[] {
  return v.rows.map(([x, y, label = "", type = ""]) => ({
    x: numberOf(x)!, y: numberOf(y)!, label, type: pitchType(type || label),
  }));
}

const ZONE_ROW = ["banda izquierda", "carril central", "banda derecha"];
const ZONE_COL = ["campo propio", "medio campo", "último tercio"];

/** 3×3 counts: [third][lane]. */
export function zones(events: PitchEvent[]): number[][] {
  const z = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const e of events) z[Math.min(2, Math.floor(e.x / 33.34))][Math.min(2, Math.floor(e.y / 33.34))] += 1;
  return z;
}

const TYPE_LABEL: Record<PitchType, string> = { gol: "Gol", remate: "Remate", atajado: "Atajado", pase: "Pase", recuperacion: "Recuperación", falta: "Falta", otro: "Acción" };

const LINES = `<svg class="nx-pitch-lines" viewBox="0 0 105 68" aria-hidden="true">`
  + `<rect x="0.5" y="0.5" width="104" height="67" rx="0.6"></rect><line x1="52.5" y1="0.5" x2="52.5" y2="67.5"></line><circle cx="52.5" cy="34" r="9.15"></circle>`
  + `<rect x="0.5" y="13.85" width="16.5" height="40.3"></rect><rect x="0.5" y="24.85" width="5.5" height="18.3"></rect>`
  + `<rect x="88" y="13.85" width="16.5" height="40.3"></rect><rect x="99" y="24.85" width="5.5" height="18.3"></rect>`
  + `<circle cx="11" cy="34" r="0.5" class="nx-pitch-spot"></circle><circle cx="94" cy="34" r="0.5" class="nx-pitch-spot"></circle><circle cx="52.5" cy="34" r="0.5" class="nx-pitch-spot"></circle></svg>`;

registerVisual({
  kind: "campo", label: "Sobre el campo", family: "tactica",
  purpose: "Dónde ocurrieron las acciones (remates, goles, recuperaciones) con coordenadas reales.",
  aliases: ["cancha", "mapa", "tiros", "remates", "posiciones-campo"],
  columns: ["x (0–100)", "y (0–100)", "Acción", "Tipo"], minCells: 3, maxRows: 40,
  exampleTitle: "Remates de Jugador ante Rival",
  example: [["88", "46", "Gol, 12'", "gol"], ["79", "30", "Remate atajado, 40'", "atajado"], ["70", "62", "Remate desviado, 67'", "remate"]],
  rule: "SOLO con coordenadas de un proveedor de datos de eventos (Opta, StatsBomb, Wyscout…). x: 0 propia portería → 100 portería rival; y: 0 banda izquierda → 100 banda derecha. Sin coordenadas reales no uses este visual.",
  interaction: "Toca un punto para ver la acción; con 6 o más, cambia a mapa de zonas.",
  graphic: true,
  normalize: (rows) => {
    const ok = rows.filter((r) => inRange(numberOf(r[0])) && inRange(numberOf(r[1])) && r[2]);
    return ok.length ? ok : null;
  },
  render: (v) => {
    const events = pitchEvents(v);
    const z = zones(events);
    const max = Math.max(...z.flat());
    const showZones = events.length >= 6;
    const zoneCells = showZones ? `<div class="nx-pitch-zones" aria-hidden="true">${[0, 1, 2].map((lane) => [0, 1, 2].map((third) =>
      `<span style="--z:${max ? (z[third][lane] / max).toFixed(2) : 0}">${z[third][lane] || ""}</span>`).join("")).join("")}</div>` : "";
    const marks = events.map((e, i) =>
      `<button type="button" class="nx-pt nx-pt-${e.type}" data-nx-i="${i}" style="left:${e.x}%;top:${e.y}%" aria-label="${esc(e.label)}"></button>`).join("");
    const counts = new Map<PitchType, number>();
    events.forEach((e) => counts.set(e.type, (counts.get(e.type) ?? 0) + 1));
    const key = `<ul class="nx-pitch-key">${[...counts].map(([t, n]) => `<li class="nx-pt-${t}"><i></i>${TYPE_LABEL[t]} <b>${n}</b></li>`).join("")}</ul>`;
    const ctl = showZones
      ? `<div class="nx-ctl" hidden role="group" aria-label="Vista del campo"><button type="button" data-nx-view="puntos" aria-pressed="true">Acciones</button><button type="button" data-nx-view="zonas" aria-pressed="false">Zonas</button><span class="nx-ctl-note" hidden>Zonas: cálculo NEXUS con las acciones listadas</span></div>`
      : "";
    return `${ctl}<div class="nx-pitch" data-view="puntos">${LINES}${zoneCells}${marks}<span class="nx-pitch-dir" aria-hidden="true">Ataque →</span></div>`
      + `<div class="nx-pitch-read" aria-live="polite"><span data-nx-i="all">${events.length} acciones · toca un punto</span>${events.map((e, i) =>
        `<span data-nx-i="${i}" hidden><b>${TYPE_LABEL[e.type]}</b> ${esc(e.label)}</span>`).join("")}</div>${key}`
      + `<details class="nx-pitch-list"><summary>Ver las ${events.length} acciones</summary><ol>${events.map((e) => `<li><span class="nx-pt-${e.type}"><i></i></span>${esc(e.label)}</li>`).join("")}</ol></details>`
      + srTable(v.title || "Acciones", ["Acción", "Tipo", "Zona"], events.map((e) => [e.label, TYPE_LABEL[e.type], zoneName(e)]));
  },
  describe: (v) => {
    const events = pitchEvents(v);
    const counts = new Map<PitchType, number>();
    events.forEach((e) => counts.set(e.type, (counts.get(e.type) ?? 0) + 1));
    const z = zones(events);
    let best = [0, 0];
    z.forEach((row, t) => row.forEach((n, l) => { if (n > z[best[0]][best[1]]) best = [t, l]; }));
    return `${v.title ? `${v.title}: ` : ""}${events.length} acciones (${[...counts].map(([t, n]) => `${n} ${TYPE_LABEL[t].toLowerCase()}`).join(", ")}). La mayoría en ${ZONE_COL[best[0]]}, ${ZONE_ROW[best[1]]}.`;
  },
  checks: (v) => (v.source ? [] : ["Un mapa de campo necesita la fuente de las coordenadas (proveedor de datos)."]),
});

function zoneName(e: PitchEvent): string {
  return `${ZONE_COL[Math.min(2, Math.floor(e.x / 33.34))]}, ${ZONE_ROW[Math.min(2, Math.floor(e.y / 33.34))]}`;
}
