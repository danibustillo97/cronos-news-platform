// Ficha: the player (or coach) card — who they are in one glance. Text
// facts (position, club, nationality) become the profile line; numeric
// facts become stat tiles.

import { delay, esc, registerVisual, type Visual } from "../core";

const NUMERIC = /^[€$£]?\s*-?\d/;
const PHOTO_KEY = /^(foto|imagen|recorte|photo)/i;
const NUMBER_KEY = /^(dorsal|numero|número|camiseta)/i;
const CLUB_KEY = /^(club|equipo)/i;
const POSITION_KEY = /^(posicion|posición|puesto)/i;

export interface FichaParts {
  facts: [string, string][];
  stats: [string, string][];
  /** Cutout (transparent PNG) or photo of the player, from a "Foto | https://…" row. */
  photo: string | null;
  /** Shirt number, without "#". */
  number: string | null;
  club: string | null;
  position: string | null;
}

export function fichaParts(v: Visual): FichaParts {
  const facts: [string, string][] = [];
  const stats: [string, string][] = [];
  let photo: string | null = null;
  let number: string | null = null;
  let club: string | null = null;
  let position: string | null = null;
  for (const [label, raw] of v.rows) {
    const value = (raw ?? "").trim();
    const key = label.trim();
    if (PHOTO_KEY.test(key)) { if (/^(https:\/\/|blob:)/.test(value)) photo = value; continue; } // blob: = editor preview before upload
    if (NUMBER_KEY.test(key)) { number = value.replace(/^#/, "") || null; continue; }
    if (CLUB_KEY.test(key)) club = value;
    if (POSITION_KEY.test(key)) position = value;
    // A number with words ("29 años", "1,80 m de estatura") is a fact; a bare figure ("14", "€ 80 M") is a stat.
    (NUMERIC.test(value) && !/[a-záéíóúñ]{2,}/i.test(value) ? stats : facts).push([key, value]);
  }
  return { facts, stats, photo, number, club, position };
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter((p) => /^\p{L}/u.test(p));
  if (!parts.length) return "–";
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

/**
 * The player poster: the player standing over the club colours (a cutout PNG
 * when the editor uploaded one, else the real photo found by name), the shirt
 * number huge behind him, the name plate, then the facts and the numbers.
 */
function render(v: Visual): string {
  const { facts, stats, photo, number, club, position } = fichaParts(v);
  const name = v.title?.trim() || "";
  const words = name.split(/\s+/).filter(Boolean);
  const first = words.length > 1 ? words.slice(0, -1).join(" ") : "";
  const last = words.length ? words[words.length - 1] : "";
  const shown = facts.filter(([k]) => !CLUB_KEY.test(k) && !POSITION_KEY.test(k));
  const stage = `<div class="nx-fc-stage${photo ? " nx-fc-has-cut" : ""}">`
    + (number ? `<span class="nx-fc-num" aria-hidden="true">${esc(number)}</span>` : "")
    + `<span class="nx-fc-avatar" aria-hidden="true">${esc(initials(name))}</span>`
    + (photo ? `<img class="nx-fc-cut" src="${esc(photo)}" alt="${esc(name)}" loading="lazy" decoding="async">` : "")
    + `<div class="nx-fc-plate">${position ? `<span class="nx-fc-pos">${esc(position)}</span>` : ""}`
    + `<span class="nx-fc-name${last.length > 9 ? " nx-fc-long" : ""}">${first ? `<small>${esc(first)}</small>` : ""}<b>${esc(last)}</b></span>`
    + (club ? `<span class="nx-fc-club">${esc(club)}</span>` : "")
    + `</div></div>`;
  const side = `<div class="nx-fc-side">`
    + (shown.length ? `<dl class="nx-fc-facts">${shown.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl>` : "")
    + (stats.length ? `<div class="nx-fc-stats">${stats.map(([k, x], i) => `<div class="nx-fc-stat" style="${delay(i)}"><span class="nx-fc-v" data-nx-count>${esc(x)}</span><span class="nx-fc-k">${esc(k)}</span></div>`).join("")}</div>` : "")
    + `</div>`;
  return `<div class="nx-fc nx-fc-hero"${name ? ` data-nx-player="${esc(name)}"` : ""}>${stage}${side}</div>`;
}

registerVisual({
  kind: "ficha", label: "Ficha", family: "contexto", titleInBody: true,
  purpose: "Quién es: la ficha del jugador o técnico con sus datos y números clave.",
  aliases: ["perfil jugador", "jugador", "carta", "tarjeta"],
  columns: ["Dato", "Valor"], minCells: 2, minRows: 2, maxRows: 12,
  exampleTitle: "Nombre del jugador", example: [["Posición", "Delantero"], ["Club", "Club actual"], ["Edad", "24 años"], ["Nacionalidad", "País"], ["Contrato hasta", "junio de 2029"], ["Valor de mercado", "€ 30 M"], ["Partidos", "18"], ["Titularidades", "15"], ["Goles", "14"], ["Asistencias", "5"]],
  rule: "El título es el nombre. Datos de texto (posición, club, país, contrato) y números de la temporada (partidos, titularidades, goles, asistencias, valor de mercado con fuente); nada estimado",
  render,
  describe: (v) => `${v.title ? `${v.title}. ` : ""}${v.rows.filter(([k]) => !PHOTO_KEY.test(k)).map(([k, x]) => `${k}: ${x}`).join(". ")}.`,
});

/** The same ficha with its player photo set (or removed with null). */
export function withFichaPhoto(v: Visual, url: string | null): Visual {
  const rest = v.rows.filter(([k]) => !PHOTO_KEY.test(k.trim()));
  return { ...v, rows: url ? [["Foto", url], ...rest] : rest };
}
