// The first NEXUS visuals (síntesis, partido, contexto). Their HTML is the
// one already published in stored articles — keep it stable: old articles
// re-render identically and the CSS (globals.css, `.nx-visual`) matches.

import { delay, esc, fmt, fold, numberOf, pct, registerVisual, sides, type Visual } from "../core";

// Rows where the SMALLER number is the better one (goals against, defeats…).
const LOWER_IS_BETTER = /(en contra|recibid|encajad|derrota|perdid|tarjeta|expuls|falta|lesion|error|posicion|puesto|ranking)/;
/** A row that counts games: lets the reader switch the duel to per-game values. */
export const GAMES_ROW = /^(partidos|pj|juegos|encuentros|partidos jugados)$/;

export interface CompareRow { label: string; a: string; b: string; share: number; winner: "a" | "b" | null }

/** Profile rows of a player duel ("Foto | url | url", "Club | Junior | Racing"…): they dress the posters, they are not stats. */
export const PROFILE_ROW = /^(foto|imagen|recorte|club|equipo|posicion|puesto|dorsal|numero|camiseta|nacionalidad|edad|pie)$/;

export interface DuelSide { name: string; photo: string | null; club: string | null; position: string | null; number: string | null; age: string | null }

/** A duel of two PLAYERS: it carries profile rows. Null for team duels (plain stats). */
export function duelProfile(v: Visual): [DuelSide, DuelSide] | null {
  const profile = v.rows.filter(([k]) => PROFILE_ROW.test(fold(k.trim())));
  if (!profile.length) return null;
  const [na, nb] = sides(v.title);
  const get = (re: RegExp, i: 1 | 2) => { const r = profile.find(([k]) => re.test(fold(k.trim()))); const val = (r?.[i] ?? "").trim(); return val || null; };
  const side = (name: string, i: 1 | 2): DuelSide => {
    const photo = get(/^(foto|imagen|recorte)$/, i);
    return {
      name, photo: photo && /^(https:\/\/|blob:)/.test(photo) ? photo : null,
      club: get(/^(club|equipo)$/, i), position: get(/^(posicion|puesto)$/, i),
      number: get(/^(dorsal|numero|camiseta)$/, i)?.replace(/^#/, "") ?? null, age: get(/^edad$/, i),
    };
  };
  return [side(na, 1), side(nb ?? "", 2)];
}

/** The rows that are numbers to compare (profile rows out). */
function statRows(v: Visual): string[][] {
  return v.rows.filter(([k]) => !PROFILE_ROW.test(fold(k.trim())));
}
export function compareRows(v: Visual): CompareRow[] {
  return statRows(v).map(([label, a, b]) => {
    const na = numberOf(a) ?? 0;
    const nb = numberOf(b) ?? 0;
    const total = Math.abs(na) + Math.abs(nb);
    const share = total ? Math.round((Math.abs(na) / total) * 100) : 50;
    const aBetter = LOWER_IS_BETTER.test(fold(label)) ? na < nb : na > nb;
    return { label, a, b, share, winner: na === nb ? null : aBetter ? "a" : "b" };
  });
}

/** Per-game version of a duel (calculated): null when there's no games row or it's zero. */
export function perGameRows(v: Visual): CompareRow[] | null {
  const games = statRows(v).find(([label]) => GAMES_ROW.test(fold(label.trim())));
  if (!games) return null;
  const ga = numberOf(games[1]);
  const gb = numberOf(games[2]);
  if (!ga || !gb) return null;
  const rows = statRows(v).filter((r) => r !== games && numberOf(r[1]) !== null && numberOf(r[2]) !== null && !/%/.test(r[1] + r[2]));
  if (!rows.length) return null;
  return compareRows({ ...v, rows: rows.map(([label, a, b]) => [label, fmt(numberOf(a)! / ga, 2), fmt(numberOf(b)! / gb, 2)]) });
}

export type FormResult = "G" | "E" | "P";
/** "G G E P G" / "V-E-D" / "WWDLW" -> results (most recent last, as written). */
export function formTokens(value: string): FormResult[] {
  const letters = value.toUpperCase().replace(/[^GVWEDPL]/g, "").split("");
  // "D" is a draw in English (W/D/L) but a defeat in Spanish (V/E/D, G/E/D).
  const english = letters.some((c) => c === "W" || c === "L");
  const map: Record<string, FormResult> = { G: "G", V: "G", W: "G", E: "E", P: "P", L: "P", D: english ? "E" : "P" };
  return letters.map((c) => map[c]).slice(0, 10);
}

export interface Scoreboard { home: [string, string]; away: [string, string]; events: [string, string][]; winner: "home" | "away" | null }
export function scoreboard(v: Visual): Scoreboard {
  const teams = v.rows.filter((r) => numberOf(r[1]) !== null && !/^\d+['’]?$/.test(r[0])).slice(0, 2);
  const events = v.rows.filter((r) => !teams.includes(r)).map((r) => [r[0], r.slice(1).join(" · ")] as [string, string]).slice(0, 6);
  const h = numberOf(teams[0][1]) ?? 0;
  const a = numberOf(teams[1][1]) ?? 0;
  return { home: [teams[0][0], teams[0][1]], away: [teams[1][0], teams[1][1]], events, winner: h === a ? null : h > a ? "home" : "away" };
}

/** Standings: optional header row (no digits), then rows. */
export function tableParts(v: Visual): { header: string[] | null; rows: string[][] } {
  const [first, ...rest] = v.rows;
  const isHeader = rest.length > 0 && !first.some((cell) => /\d/.test(cell));
  return { header: isHeader ? first : null, rows: isHeader ? rest : v.rows };
}

const list = (parts: string[]) => parts.filter(Boolean).join(". ") + ".";

// ── Lectura NEXUS: computed from the visual's own rows, never new data ─────

function barrasInsight(v: Visual): string | null {
  const ranked = v.rows.map(([label, raw]) => ({ label, raw, n: numberOf(raw) }))
    .filter((r): r is { label: string; raw: string; n: number } => r.n !== null)
    .sort((x, y) => y.n - x.n);
  if (ranked.length < 2) return null;
  const [a, b] = ranked;
  const gap = a.n - b.n;
  if (gap === 0) return `${a.label} y ${b.label} comparten el primer lugar con ${a.raw}.`;
  const rel = b.n > 0 ? ` (un ${fmt((gap / b.n) * 100, 0)} % más)` : "";
  const avg = ranked.reduce((s, r) => s + r.n, 0) / ranked.length;
  const above = ranked.length >= 3 ? ` El promedio de los ${ranked.length} es ${fmt(avg)}.` : "";
  return `${a.label} le saca ${fmt(gap)} a ${b.label}${rel}.${above}`;
}

function comparativaChecks(v: Visual): string[] {
  const [a, b] = sides(v.title);
  const same = (x: string, y: string) => fold(x.trim()) === fold(y.trim());
  const invalid = v.rows.find(([label, valueA, valueB]) => {
    if (PROFILE_ROW.test(fold(label.trim()))) return false;
    // A team-vs-team comparison must contain metrics, not repeat the team
    // names as if they were values (e.g. "Partido anterior | Colombia | Japón").
    return same(valueA ?? "", a) && same(valueB ?? "", b);
  });
  if (!invalid) return [];
  return [`La fila «${invalid[0]}» repite los nombres de los equipos como valores. En un cara a cara de equipos usa cifras comparables; para un precedente con marcador, utiliza :::historial o :::marcador.`];
}

function comparativaInsight(v: Visual): string | null {
  const [a, b] = sides(v.title);
  const rows = compareRows(v).filter((r) => !GAMES_ROW.test(fold(r.label.trim())));
  const decided = rows.filter((r) => r.winner);
  if (decided.length < 2) return null;
  const wa = decided.filter((r) => r.winner === "a").length;
  const wb = decided.length - wa;
  const lead = wa === wb ? `${a} y ${b} se reparten los apartados (${wa}–${wb})` : `${wa > wb ? a : b} gana ${Math.max(wa, wb)} de ${decided.length} apartados`;
  // Biggest relative edge among the decided rows.
  const edge = decided.map((r) => {
    const na = Math.abs(numberOf(r.a) ?? 0);
    const nb = Math.abs(numberOf(r.b) ?? 0);
    return { r, rel: Math.max(na, nb) ? Math.abs(na - nb) / Math.max(na, nb) : 0 };
  }).sort((x, y) => y.rel - x.rel)[0];
  const big = edge && edge.rel >= 0.2 ? `; la mayor diferencia está en ${edge.r.label.toLowerCase()} (${edge.r.a} vs ${edge.r.b})` : "";
  // Per-game view that flips a winner: the duel reads differently once games are counted.
  const pg = perGameRows(v);
  const flips = pg ? pg.filter((p) => { const t = rows.find((r) => r.label === p.label); return t && p.winner && t.winner && p.winner !== t.winner; }).map((p) => p.label.toLowerCase()) : [];
  const flip = flips.length ? ` Ojo: por partido, ${flips.join(" y ")} cambia${flips.length > 1 ? "n" : ""} de dueño.` : "";
  return `${lead}${big}.${flip}`;
}

const FORM_RUN: Record<FormResult, string> = { G: "victorias seguidas", E: "empates seguidos", P: "derrotas seguidas" };
function rachaInsight(v: Visual): string | null {
  const parts = v.rows.map(([team, results]) => {
    const t = formTokens(results);
    if (!t.length) return null;
    const pts = t.reduce((s, r) => s + (r === "G" ? 3 : r === "E" ? 1 : 0), 0);
    let run = 1;
    while (run < t.length && t[t.length - 1 - run] === t[t.length - 1]) run++;
    const last = t[t.length - 1];
    const streak = run >= 2 ? ` y llega con ${run} ${FORM_RUN[last]}` : "";
    return `${team} sumó ${pts} de ${t.length * 3} puntos (${fmt((pts / (t.length * 3)) * 100, 0)} %)${streak}`;
  }).filter(Boolean) as string[];
  return parts.length ? parts.join(". ") + "." : null;
}

function tablaInsight(v: Visual): string | null {
  const { header, rows } = tableParts(v);
  if (rows.length < 2) return null;
  const cols = Math.max(...rows.map((r) => r.length));
  const h = (header ?? []).map((c) => fold(c.trim()));
  let ptsCol = h.findIndex((c) => /^(pts|puntos|pt|ptos)$/.test(c));
  if (ptsCol < 0) ptsCol = cols - 1;
  let teamCol = h.findIndex((c) => /(equipo|club|team|seleccion|jugador)/.test(c));
  if (teamCol < 0) teamCol = cols === 2 ? 0 : 1;
  const [first, second] = rows;
  const p1 = numberOf(first[ptsCol] ?? "");
  const p2 = numberOf(second[ptsCol] ?? "");
  if (p1 === null || p2 === null || teamCol === ptsCol) return null;
  const gap = p1 - p2;
  if (gap === 0) return `${first[teamCol]} y ${second[teamCol]} están igualados en lo más alto con ${first[ptsCol]}.`;
  const last = rows[rows.length - 1];
  const pl = numberOf(last[ptsCol] ?? "");
  const spread = rows.length >= 3 && pl !== null ? ` Del primero al ${rows.length}.º hay ${fmt(p1 - pl)}.` : "";
  return `${first[teamCol]} le saca ${fmt(Math.abs(gap))} a ${second[teamCol]}.${spread}`;
}

registerVisual({
  kind: "clave", label: "Lo que debes saber", family: "sintesis",
  purpose: "Los 3–4 hechos esenciales, justo después de la entrada.",
  aliases: ["claves", "resumen"], columns: ["Punto clave"], minCells: 1,
  exampleTitle: "Lo que debes saber", example: [["Punto clave en una frase"], ["Otro punto clave"]],
  render: (v) => `<ul class="nx-keys">${v.rows.map(([point], i) => `<li style="${delay(i)}">${esc(point)}</li>`).join("")}</ul>`,
  describe: (v) => list(v.rows.slice(0, 2).map(([p]) => p)),
});

registerVisual({
  kind: "destacado", label: "El dato", family: "sintesis",
  purpose: "La cifra más potente de la noticia, en grande.",
  aliases: ["dato", "hero", "record"], columns: ["Cifra", "Qué significa"], minCells: 2,
  exampleTitle: "", example: [["45", "el dato más fuerte de la noticia, explicado en una frase"]],
  normalize: (rows) => rows.slice(0, 1),
  render: (v) => {
    const [value, label] = v.rows[0];
    return `<div class="nx-hero"><span class="nx-hero-value">${esc(value)}</span><span class="nx-hero-label">${esc(label)}</span></div>`;
  },
  describe: (v) => `${v.rows[0][0]} ${v.rows[0][1]}`.trim(),
});

registerVisual({
  kind: "cifras", label: "En cifras", family: "sintesis",
  purpose: "De 2 a 4 números que resumen la actuación o el contexto.",
  aliases: ["datos", "numeros", "stats"], columns: ["Cifra", "Etiqueta"], minCells: 2,
  exampleTitle: "Título corto", example: [["27", "goles en 25 partidos"], ["1,08", "goles por partido"]],
  render: (v) => `<div class="nx-stats">${v.rows.slice(0, 6).map(([value, label], i) =>
    `<div class="nx-stat" style="${delay(i)}"><span class="nx-stat-value">${esc(value)}</span><span class="nx-stat-label">${esc(label)}</span></div>`).join("")}</div>`,
  describe: (v) => list(v.rows.slice(0, 2).map(([n, l]) => `${n} ${l}`)),
});

registerVisual({
  kind: "barras", label: "Ranking", family: "rendimiento",
  purpose: "Quién lidera una estadística: goleadores, asistentes, traspasos.",
  aliases: ["grafico", "ranking"], columns: ["Nombre", "Valor"], minCells: 2,
  exampleTitle: "Título del ranking", example: [["Nombre o equipo", "27"], ["Nombre o equipo", "24"]],
  interaction: "Toca una barra para ver su distancia con el líder.",
  render: (v) => {
    const values = v.rows.map((r) => numberOf(r[1]) ?? 0);
    const max = Math.max(...values);
    return `<div class="nx-bars">${v.rows.map(([label, value], i) =>
      `<div class="nx-bar${values[i] === max ? " nx-top" : ""}"><span class="nx-bar-rank">${i + 1}</span><span class="nx-bar-label">${esc(label)}</span><span class="nx-bar-track"><span class="nx-bar-fill" style="width:${pct(values[i], max)}%;${delay(i)}"></span></span><span class="nx-bar-value">${esc(value)}</span></div>`).join("")}</div>`;
  },
  describe: (v) => `${v.title ? `${v.title}: ` : ""}${v.rows[0][0]} lidera con ${v.rows[0][1]}.`,
  insight: barrasInsight,
  checks: (v) => (v.rows.some((r) => numberOf(r[1]) === null) ? ["Hay filas sin número: la barra sale vacía."] : []),
});

const initials = (name: string) => { const p = name.split(/\s+/).filter(Boolean); return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); };

/** Two player posters face to face (same stage as the ficha, each in its club's colour). */
function duelHeader(duel: [DuelSide, DuelSide]): string {
  const card = (d: DuelSide, side: "a" | "b") => {
    const words = d.name.split(/\s+/).filter(Boolean);
    const last = words[words.length - 1] ?? "";
    const first = words.slice(0, -1).join(" ");
    return `<div class="nx-fc nx-duel-card nx-duel-${side}"${d.name ? ` data-nx-player="${esc(d.name)}"` : ""}><div class="nx-fc-stage${d.photo ? " nx-fc-has-cut" : ""}">`
      + (d.number ? `<span class="nx-fc-num" aria-hidden="true">${esc(d.number)}</span>` : "")
      + `<span class="nx-fc-avatar" aria-hidden="true">${esc(initials(d.name))}</span>`
      + (d.photo ? `<img class="nx-fc-cut" src="${esc(d.photo)}" alt="${esc(d.name)}" loading="lazy" decoding="async">` : "")
      + `<div class="nx-fc-plate">${d.position ? `<span class="nx-fc-pos">${esc(d.position)}</span>` : ""}`
      + `<span class="nx-fc-name${last.length > 9 ? " nx-fc-long" : ""}">${first ? `<small>${esc(first)}</small>` : ""}<b>${esc(last)}</b></span>`
      + (d.club ? `<span class="nx-fc-club">${esc(d.club)}</span>` : "")
      + `</div></div></div>`;
  };
  return `<div class="nx-duel">${card(duel[0], "a")}<span class="nx-duel-vs" aria-hidden="true">VS</span>${card(duel[1], "b")}</div>`;
}

registerVisual({
  kind: "comparativa", label: "Cara a cara", family: "rendimiento",
  purpose: "Duelo de dos jugadores o equipos, métrica por métrica.",
  aliases: ["comparacion", "versus", "vs", "duelo"], columns: ["Métrica", "Lado A", "Lado B"], minCells: 3, needsSides: true,
  exampleTitle: "Equipo A vs Equipo B", example: [["Partidos", "20", "20"], ["Goles a favor", "40", "44"], ["Goles en contra", "18", "25"]],
  rule: "Si incluyes una fila «Partidos», el lector podrá ver los valores por partido (calculados).",
  interaction: "Cambia entre totales y valores por partido cuando hay fila de partidos.",
  render: (v) => {
    const [a, b] = sides(v.title);
    const duel = duelProfile(v);
    const names = duel ? duelHeader(duel) : `<div class="nx-cmp-names"><span class="nx-cmp-name-a">${esc(a)}</span><span class="nx-cmp-vs">VS</span><span class="nx-cmp-name-b">${esc(b)}</span></div>`;
    const ctl = perGameRows(v)
      ? `<div class="nx-ctl" hidden role="group" aria-label="Modo de comparación"><button type="button" data-nx-mode="total" aria-pressed="true">Totales</button><button type="button" data-nx-mode="pp" aria-pressed="false">Por partido</button><span class="nx-ctl-note" hidden>Cálculo NEXUS: total ÷ partidos</span></div>`
      : "";
    return names + ctl + `<div class="nx-cmp">${compareRows(v).map((r, i) => {
      const win = r.winner ? ` nx-win-${r.winner}` : "";
      const low = LOWER_IS_BETTER.test(fold(r.label)) ? `<i class="nx-cmp-low" title="Aquí, menos es mejor">menos es mejor</i>` : "";
      return `<div class="nx-cmp-row${win}"><div class="nx-cmp-values"><span class="nx-cmp-a">${esc(r.a)}</span><span class="nx-cmp-label">${esc(r.label)}${low}</span><span class="nx-cmp-b">${esc(r.b)}</span></div><div class="nx-cmp-bar"><span class="nx-cmp-fill-a" style="width:${r.share}%;${delay(i)}"></span><span class="nx-cmp-fill-b" style="width:${100 - r.share}%;${delay(i)}"></span></div></div>`;
    }).join("")}</div>`;
  },
  describe: (v) => {
    const [a, b] = sides(v.title);
    return list(compareRows(v).slice(0, 3).map((r) => `${r.label}: ${a} ${r.a}, ${b} ${r.b}`));
  },
  insight: comparativaInsight,
  checks: (v) => [
    ...(/\s(vs\.?|versus|contra|frente a|-)\s/i.test(v.title) ? [] : ["El título debe nombrar los dos lados: «A vs B»."]),
    ...comparativaChecks(v),
  ],
});

registerVisual({
  kind: "marcador", label: "Resultado", family: "partido",
  purpose: "El resultado final con los momentos que lo decidieron.",
  aliases: ["resultado", "score"], columns: ["Equipo o minuto", "Goles o suceso"], minCells: 2,
  exampleTitle: "Nombre del partido", example: [["Equipo local", "2"], ["Equipo visitante", "1"], ["23'", "Gol de Jugador"]],
  normalize: (rows) => (rows.filter((r) => numberOf(r[1]) !== null && !/^\d+['’]?$/.test(r[0])).length >= 2 ? rows : null),
  render: (v) => {
    const s = scoreboard(v);
    const team = (side: "home" | "away", [name, goals]: [string, string]) =>
      `<div class="nx-sb-team${s.winner === side ? " nx-sb-win" : ""}"><span class="nx-sb-name">${esc(name)}</span><span class="nx-sb-goals">${esc(goals)}</span></div>`;
    const events = s.events.length
      ? `<ul class="nx-sb-events">${s.events.map(([minute, what], i) => `<li style="${delay(i)}"><span class="nx-sb-min">${esc(minute)}</span><span>${esc(what)}</span></li>`).join("")}</ul>`
      : "";
    return `<div class="nx-sb">${team("home", s.home)}<span class="nx-sb-sep">–</span>${team("away", s.away)}</div>${events}`;
  },
  describe: (v) => { const s = scoreboard(v); return `${s.home[0]} ${s.home[1]}, ${s.away[0]} ${s.away[1]}.`; },
});

registerVisual({
  kind: "racha", label: "Racha", family: "contexto",
  purpose: "Cómo llegan los equipos: últimos resultados.",
  aliases: ["forma", "ultimos"], columns: ["Equipo", "Resultados (G E P)"], minCells: 2,
  exampleTitle: "Últimos 5 partidos", example: [["Equipo A", "G G E P G"], ["Equipo B", "P E G G G"]],
  rule: "G ganó, E empató, P perdió; el más reciente al final.",
  render: (v) => `<div class="nx-form">${v.rows.map(([team, results]) =>
    `<div class="nx-form-row"><span class="nx-form-team">${esc(team)}</span><span class="nx-form-chips">${formTokens(results).map((r, i) =>
      `<span class="nx-chip nx-chip-${r}" style="${delay(i)}">${r}</span>`).join("")}</span></div>`).join("")}</div>`,
  describe: (v) => list(v.rows.map(([team, form]) => `${team}: ${form}`)),
  insight: rachaInsight,
  checks: (v) => (v.rows.some((r) => !formTokens(r[1]).length) ? ["Una racha no tiene letras G/E/P válidas."] : []),
});

registerVisual({
  kind: "porcentaje", label: "En porcentaje", family: "partido",
  purpose: "Proporciones: posesión, precisión, efectividad.",
  aliases: ["porcentajes", "dona", "donas", "posesion"], columns: ["Métrica", "Porcentaje"], minCells: 2,
  exampleTitle: "Título", example: [["Posesión", "58"], ["Precisión de pase", "84"]],
  normalize: (rows) => rows.filter((r) => numberOf(r[1]) !== null),
  render: (v) => `<div class="nx-donuts">${v.rows.slice(0, 4).map(([label, value], i) => {
    const n = Math.max(0, Math.min(100, numberOf(value) ?? 0));
    return `<div class="nx-donut" style="--v:${n};${delay(i)}"><span class="nx-donut-ring"><span class="nx-donut-value">${esc(value.includes("%") ? value : `${value}%`)}</span></span><span class="nx-donut-label">${esc(label)}</span></div>`;
  }).join("")}</div>`,
  describe: (v) => list(v.rows.slice(0, 2).map(([l, n]) => `${l}: ${n}${n.includes("%") ? "" : "%"}`)),
  checks: (v) => (v.rows.some((r) => (numberOf(r[1]) ?? 0) > 100) ? ["Un porcentaje pasa de 100."] : []),
});

registerVisual({
  kind: "tabla", label: "Tabla", family: "contexto",
  purpose: "Clasificación o tabla de datos; el lector puede ordenarla.",
  aliases: ["posiciones", "clasificacion"], columns: ["Pos", "Equipo", "PJ", "Pts"], minCells: 2,
  exampleTitle: "Título", example: [["Pos", "Equipo", "PJ", "Pts"], ["1", "Equipo", "18", "40"], ["2", "Equipo", "18", "37"]],
  rule: "Primera fila opcional con los nombres de las columnas.",
  interaction: "Toca una columna para ordenar la tabla.",
  render: (v) => {
    const { header, rows } = tableParts(v);
    const cols = Math.max(...rows.map((r) => r.length), header?.length ?? 0);
    // Two columns (team | points): add the position so every table reads the same.
    const ranked = cols === 2;
    const n = ranked ? 3 : cols;
    const grid = `grid-template-columns:2.2rem minmax(0,1fr) repeat(${n - 2},minmax(2.6rem,auto))`;
    const cells = (r: string[], i: number | null) => (ranked ? [i === null ? "#" : String(i + 1), ...r] : r);
    const head = header ? `<div class="nx-tb-row nx-tb-head" style="${grid}">${cells(header, null).map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : "";
    return `<div class="nx-tb">${head}${rows.map((r, i) =>
      `<div class="nx-tb-row${i === 0 ? " nx-tb-first" : ""}" style="${grid};${delay(i)}">${cells(r, i).map((c) => `<span>${esc(c)}</span>`).join("")}</div>`).join("")}</div>`;
  },
  describe: (v) => { const { rows } = tableParts(v); const top = rows[0]; return `${v.title ? `${v.title}: ` : ""}${top.length > 2 ? top[1] : top[0]} es líder.`; },
  insight: tablaInsight,
});

registerVisual({
  kind: "cronologia", label: "Cronología", family: "historia",
  purpose: "La secuencia de hechos: trayectoria, polémica, negociación.",
  aliases: ["linea", "timeline", "trayectoria", "hitos"], columns: ["Cuándo", "Qué pasó"], minCells: 2,
  exampleTitle: "Título", example: [["12 de marzo de 2024", "Lo que pasó"], ["2025", "Lo que pasó"]],
  interaction: "Se recorre al hacer scroll: cada hito se enciende al llegar.",
  render: (v) => `<ol class="nx-timeline">${v.rows.map(([when, what], i) =>
    `<li style="${delay(i)}"><span class="nx-tl-when">${esc(when)}</span><span class="nx-tl-what">${esc(what)}</span></li>`).join("")}</ol>`,
  describe: (v) => list(v.rows.slice(0, 2).map(([when, what]) => `${when}: ${what}`)),
});

/** The same player duel with one side's photo set (side 1 = A, 2 = B) or removed (null). */
export function withDuelPhoto(v: Visual, side: 1 | 2, url: string | null): Visual {
  const rows = v.rows.map((r) => [...r]);
  let row = rows.find(([k]) => /^(foto|imagen|recorte)$/.test(fold(k.trim())));
  // "-" marks the side without a photo: an empty cell would be dropped and the row lost.
  if (!row) { row = ["Foto", "-", "-"]; rows.unshift(row); }
  while (row.length < 3) row.push("-");
  row[side] = url ?? "-";
  const empty = (c: string | undefined) => !c || c === "-";
  return { ...v, rows: empty(row[1]) && empty(row[2]) ? rows.filter((r) => r !== row) : rows };
}
