// Estadio: the venue, drawn. A top-down stadium (four stands in the home
// team's colour, pitch with its markings, floodlight towers) plus its facts:
// capacity, city, altitude, surface, opening year. With an attendance row the
// stands fill to the expected occupancy.
//
// Rows are "Dato | Valor"; recognised keys: ciudad, capacidad, asistencia /
// aforo / público, altitud, césped / superficie, inauguración, apodo.

import { esc, fmt, numberOf, registerVisual, type Visual } from "../core";

export interface StadiumFacts {
  city: string | null;
  capacity: { raw: string; n: number } | null;
  attendance: { raw: string; n: number } | null;
  altitude: { raw: string; n: number } | null;
  surface: string | null;
  opened: string | null;
  nickname: string | null;
  extra: [string, string][];
}

const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function stadium(v: Visual): StadiumFacts {
  const f: StadiumFacts = { city: null, capacity: null, attendance: null, altitude: null, surface: null, opened: null, nickname: null, extra: [] };
  for (const [k, value] of v.rows) {
    const key = fold(k);
    const val = (value ?? "").trim();
    const n = numberOf(val);
    if (/^(ciudad|sede|ubicacion)/.test(key)) f.city = val;
    else if (/^(capacidad|aforo total)/.test(key) && n) f.capacity = { raw: val, n };
    else if (/^(asistencia|aforo|publico|entradas vendidas|boletas)/.test(key) && n) f.attendance = { raw: val, n };
    else if (/^altitud|^altura/.test(key) && n !== null) f.altitude = { raw: val, n };
    else if (/^(cesped|superficie|grama)/.test(key)) f.surface = val;
    else if (/^(inaugura|fundado|apertura)/.test(key)) f.opened = val;
    else if (/^(apodo|conocido como)/.test(key)) f.nickname = val;
    else if (val) f.extra.push([k.trim(), val]);
  }
  return f;
}

/** The stadium drawing (SVG, 300×200). `fill`: share of the stands lit (0–1). */
function drawing(fill: number): string {
  // Four stands as trapezoids around the pitch; each has seat-row lines and a lit share.
  const stand = (pts: string, rows: string, cls: string) => `<g class="nx-st-stand ${cls}"><polygon points="${pts}" class="nx-st-seats"/><polygon points="${pts}" class="nx-st-fill"/>${rows}</g>`;
  const rowLines = (x1: number, x2: number, y: number, dy: number, n: number) =>
    Array.from({ length: n }, (_, i) => `<line x1="${x1}" y1="${y + dy * i}" x2="${x2}" y2="${y + dy * i}" class="nx-st-row"/>`).join("");
  const north = stand("20,14 280,14 250,44 50,44", rowLines(36, 264, 22, 7, 3), "nx-st-n");
  const south = stand("50,156 250,156 280,186 20,186", rowLines(36, 264, 164, 7, 3), "nx-st-s");
  const west = stand("14,20 44,50 44,150 14,180", "", "nx-st-w");
  const east = stand("286,20 256,50 256,150 286,180", "", "nx-st-e");
  const lights = [[10, 8], [290, 8], [10, 192], [290, 192]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" class="nx-st-light"/><circle cx="${x}" cy="${y}" r="12" class="nx-st-glow"/>`).join("");
  const pitch = `<rect x="56" y="52" width="188" height="96" rx="2" class="nx-st-pitch"/>`
    + Array.from({ length: 6 }, (_, i) => `<rect x="${56 + i * 31.33}" y="52" width="15.67" height="96" class="nx-st-stripe"/>`).join("")
    + `<g class="nx-st-lines"><rect x="56" y="52" width="188" height="96" rx="2"/><line x1="150" y1="52" x2="150" y2="148"/><circle cx="150" cy="100" r="13"/>`
    + `<rect x="56" y="76" width="22" height="48"/><rect x="222" y="76" width="22" height="48"/><rect x="56" y="88" width="8" height="24"/><rect x="236" y="88" width="8" height="24"/></g>`;
  return `<svg class="nx-st-svg" viewBox="0 0 300 200" role="img" aria-hidden="true" style="--fill:${fill.toFixed(3)}">${north}${south}${west}${east}${pitch}${lights}</svg>`;
}

function render(v: Visual): string {
  const f = stadium(v);
  const occupancy = f.capacity && f.attendance ? Math.min(1, f.attendance.n / f.capacity.n) : null;
  const facts: [string, string][] = [
    ...(f.city ? [["Ciudad", f.city] as [string, string]] : []),
    ...(f.altitude ? [["Altitud", f.altitude.raw] as [string, string]] : []),
    ...(f.surface ? [["Césped", f.surface] as [string, string]] : []),
    ...(f.opened ? [["Inaugurado", f.opened] as [string, string]] : []),
    ...f.extra.slice(0, 3),
  ];
  const hero = f.capacity
    ? `<div class="nx-st-cap"><b data-nx-count>${esc(f.capacity.raw)}</b><span>espectadores de capacidad</span>${occupancy !== null ? `<em>${esc(f.attendance!.raw)} esperados · ${fmt(occupancy * 100, 0)} % de ocupación</em>` : ""}</div>`
    : "";
  return `<div class="nx-st">${f.nickname ? `<p class="nx-st-nick">«${esc(f.nickname)}»</p>` : ""}<div class="nx-st-stage">${drawing(occupancy ?? 1)}</div>${hero}`
    + (facts.length ? `<dl class="nx-st-facts">${facts.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join("")}</dl>` : "")
    + `</div>`;
}

registerVisual({
  kind: "estadio", label: "El estadio", family: "contexto",
  purpose: "La sede del partido recreada: el estadio dibujado con su capacidad, ciudad, altitud, césped e inauguración (y la ocupación si hay asistencia esperada).",
  aliases: ["sede", "escenario", "cancha"],
  columns: ["Dato", "Valor"], minCells: 2, minRows: 2, maxRows: 9,
  exampleTitle: "Nombre del estadio", example: [["Ciudad", "Ciudad"], ["Capacidad", "00.000"], ["Altitud", "000 m"], ["Césped", "Natural"], ["Inauguración", "AAAA"]],
  rule: "Solo datos oficiales del estadio (club, alcaldía, federación). Asistencia solo si se informó la boletería vendida",
  titleInBody: false,
  render,
  describe: (v) => {
    const f = stadium(v);
    return [v.title, f.city && `en ${f.city}`, f.capacity && `capacidad para ${f.capacity.raw} espectadores`, f.altitude && `a ${f.altitude.raw} de altitud`, f.surface && `césped ${f.surface.toLowerCase()}`].filter(Boolean).join(", ") + ".";
  },
  insight: (v) => {
    const f = stadium(v);
    if (f.capacity && f.attendance) return `Se espera una ocupación del ${fmt(Math.min(100, (f.attendance.n / f.capacity.n) * 100), 0)} %: ${f.attendance.raw} de ${f.capacity.raw} lugares.`;
    if (f.altitude && f.altitude.n >= 2000) return `A ${f.altitude.raw} sobre el nivel del mar, la altura es un factor para el visitante.`;
    return null;
  },
});
