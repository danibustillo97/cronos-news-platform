// Advanced statistics: the visuals that tell what the score alone can't.
//
// - xg: the expected-goals race, shot by shot (who deserved what).
// - percentiles: a player's profile against his peers (scouting report).
// - probabilidad: 1X2 probabilities, from percentages or from bookmaker odds
//   (implied probability with the margin removed — a NEXUS calculation).
// - dispersion: two metrics crossed for a group (who over/under-performs),
//   with medians and the correlation computed from the rows.
//
// Same contract as every kind: static, sanitizer-safe HTML that reads
// without JS; every reading the reader layer can show is already in the
// markup (hidden), so interact.ts only toggles it.

import { esc, fmt, fold, numberOf, registerVisual, sides, srTable, delay, type Visual } from "../core";
import { minuteOf } from "./flujo";

// ── Carrera de xG ──────────────────────────────────────────────────────────

export interface XgShot { minute: string; at: number; side: "a" | "b"; xg: number; who: string; goal: boolean; cum: [number, number] }
export interface XgRace { a: string; b: string; shots: XgShot[]; total: [number, number]; goals: [number, number]; end: number; best: XgShot | null }

function sideOf(team: string, a: string, b: string): "a" | "b" | null {
  const t = fold(team.trim());
  const fa = fold(a);
  const fb = fold(b);
  if (!t) return null;
  if (fa.includes(t) || t.includes(fa)) return "a";
  if (fb.includes(t) || t.includes(fb)) return "b";
  return null;
}

const IS_GOAL = (text: string) => { const w = fold(text); return /\bgol\b|golazo|\bgoal\b/.test(w) && !/anulad|fallad|sin gol/.test(w); };

export function xgRace(v: Visual): XgRace {
  const [a, b] = sides(v.title);
  const cum: [number, number] = [0, 0];
  const goals: [number, number] = [0, 0];
  const shots = v.rows
    .map(([minute, team, xg, ...rest]) => ({ minute, at: minuteOf(minute), side: sideOf(team, a, b), xg: numberOf(xg), who: rest.join(" · ").trim() }))
    .filter((s): s is { minute: string; at: number; side: "a" | "b"; xg: number; who: string } => s.at !== null && s.side !== null && s.xg !== null)
    .sort((x, y) => x.at - y.at)
    .map((s) => {
      const i = s.side === "a" ? 0 : 1;
      cum[i] = Math.round((cum[i] + s.xg) * 100) / 100;
      const goal = IS_GOAL(s.who);
      if (goal) goals[i] += 1;
      return { ...s, goal, cum: [cum[0], cum[1]] as [number, number] };
    });
  const last = shots.length ? shots[shots.length - 1].at : 90;
  const best = shots.reduce<XgShot | null>((m, s) => (!m || s.xg > m.xg ? s : m), null);
  return { a, b, shots, total: [cum[0], cum[1]], goals, end: Math.max(90, Math.ceil(last)), best };
}

const xgFmt = (n: number) => fmt(n, 2);

/** Lower-case a metric name for mid-sentence use, but keep acronyms ("xG", "PJ"). */
function lc(label: string): string {
  return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
}

registerVisual({
  kind: "xg", label: "Carrera de xG", family: "partido",
  purpose: "Los goles esperados (xG) acumulados remate a remate: quién generó más peligro y si el resultado fue justo.",
  aliases: ["xg", "golesesperados", "goles esperados", "expectedgoals", "carreraxg", "carrera"],
  columns: ["Minuto", "Equipo", "xG del remate", "Jugador y resultado (opcional)"], minCells: 3, minRows: 2, maxRows: 40, needsSides: true,
  exampleTitle: "Equipo A vs Equipo B",
  example: [["12'", "Equipo A", "0,34", "Jugador · Gol"], ["27'", "Equipo B", "0,08", "Jugador"], ["58'", "Equipo A", "0,76", "Jugador · Penal, gol"]],
  rule: "Una fila por remate con su xG de un proveedor (Opta, StatsBomb, FotMob…). Escribe «Gol» en la última columna cuando el remate fue gol. Nunca estimes el xG",
  interaction: "Pasa el dedo por la carrera para ver cada remate y el xG acumulado en ese minuto.",
  graphic: true,
  normalize: (rows, title) => {
    const [a, b] = sides(title);
    const ok = rows.filter((r) => minuteOf(r[0]) !== null && sideOf(r[1], a, b) !== null && numberOf(r[2]) !== null);
    return ok.length >= 2 ? ok : null;
  },
  render: (v) => {
    const r = xgRace(v);
    const top = Math.max(1, Math.ceil(Math.max(r.total[0], r.total[1]) * 2) / 2);
    const X = (at: number) => Math.max(0, Math.min(100, (at / r.end) * 100));
    const Y = (xg: number) => 100 - (xg / top) * 92;
    const path = (i: 0 | 1) => {
      let d = `M0,100`;
      let y = 100;
      for (const s of r.shots) {
        const val = s.cum[i];
        const ny = Y(val);
        if (ny !== y) { d += ` H${X(s.at).toFixed(2)} V${ny.toFixed(2)}`; y = ny; }
      }
      return `${d} H100`;
    };
    const area = (i: 0 | 1) => `${path(i)} V100 Z`;
    const grid = [0.25, 0.5, 0.75].map((f) => `<line class="nx-ev-grid" x1="0" y1="${(100 - f * 92).toFixed(2)}" x2="100" y2="${(100 - f * 92).toFixed(2)}" vector-effect="non-scaling-stroke"></line>`).join("");
    const half = `<line class="nx-xg-half" x1="${X(45).toFixed(2)}" y1="0" x2="${X(45).toFixed(2)}" y2="100" vector-effect="non-scaling-stroke"></line>`;
    const svg = `<svg class="nx-xg-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${grid}${half}`
      + `<path class="nx-xg-area nx-s0" d="${area(0)}"></path><path class="nx-xg-area nx-s1" d="${area(1)}"></path>`
      + `<path class="nx-xg-line nx-s0" d="${path(0)}" vector-effect="non-scaling-stroke"></path><path class="nx-xg-line nx-s1" d="${path(1)}" vector-effect="non-scaling-stroke"></path></svg>`;
    const marks = r.shots.map((s, i) => {
      const k = s.side === "a" ? 0 : 1;
      const size = Math.round(6 + Math.sqrt(s.xg) * 14);
      return `<span class="nx-xg-shot nx-s${k}${s.goal ? " nx-xg-goal" : ""}" data-nx-i="${i}" style="left:${X(s.at).toFixed(2)}%;top:${Y(s.cum[k]).toFixed(2)}%;width:${size}px;height:${size}px;${delay(Math.min(i, 10))}">${s.goal ? "<b>G</b>" : ""}</span>`;
    }).join("");
    const cols = r.shots.map((s, i) => {
      const prev = i ? X(r.shots[i - 1].at) : 0;
      const next = i < r.shots.length - 1 ? X(r.shots[i + 1].at) : 100;
      const left = i ? (prev + X(s.at)) / 2 : 0;
      const right = i < r.shots.length - 1 ? (X(s.at) + next) / 2 : 100;
      return `<button type="button" class="nx-xg-col" data-nx-i="${i}" style="left:${left.toFixed(2)}%;width:${Math.max(0.5, right - left).toFixed(2)}%" aria-label="${esc(`${s.minute} ${s.side === "a" ? r.a : r.b}: ${xgFmt(s.xg)} xG${s.who ? `, ${s.who}` : ""}. Acumulado ${xgFmt(s.cum[0])} a ${xgFmt(s.cum[1])}`)}"></button>`;
    }).join("");
    const state = (key: string, hidden: boolean, at: string, body: string) =>
      `<span class="nx-xg-state" data-nx-i="${key}"${hidden ? " hidden" : ""}><span class="nx-xg-at">${at}</span>${body}</span>`;
    const finalState = state("final", false, "Final", `<span class="nx-xg-tot nx-s0"><b>${xgFmt(r.total[0])}</b> xG · ${r.goals[0]} ${r.goals[0] === 1 ? "gol" : "goles"}</span><span class="nx-xg-tot nx-s1"><b>${xgFmt(r.total[1])}</b> xG · ${r.goals[1]} ${r.goals[1] === 1 ? "gol" : "goles"}</span>`);
    const shotStates = r.shots.map((s, i) => state(String(i), true, esc(s.minute),
      `<span class="nx-xg-who nx-s${s.side === "a" ? 0 : 1}">${esc((s.goal ? s.who.replace(/\s*[·,]?\s*gol\s*$/i, "") : s.who) || (s.side === "a" ? r.a : r.b))}${s.goal ? " <em>Gol</em>" : ""}</span><span class="nx-xg-val"><b>${xgFmt(s.xg)}</b> xG · acumulado ${xgFmt(s.cum[0])}–${xgFmt(s.cum[1])}</span>`)).join("");
    const ticks = [0, 45, 90, ...(r.end > 90 ? [r.end] : [])].map((m) => `<span style="left:${X(m).toFixed(2)}%">${m}'</span>`).join("");
    const head = `<div class="nx-xg-teams"><span class="nx-fl-name nx-fl-a">${esc(r.a)}</span><span class="nx-xg-big"><b class="nx-s0">${xgFmt(r.total[0])}</b><i>xG</i><b class="nx-s1">${xgFmt(r.total[1])}</b></span><span class="nx-fl-name nx-fl-b">${esc(r.b)}</span></div>`;
    return `<div class="nx-xg" data-n="${r.shots.length}">${head}<div class="nx-xg-read" aria-live="polite">${finalState}${shotStates}</div>`
      + `<div class="nx-xg-plot"><span class="nx-ev-max">${fmt(top, 1)}</span>${svg}${marks}${cols}</div>`
      + `<div class="nx-fl-axis" aria-hidden="true">${ticks}</div>`
      + `<p class="nx-xg-key"><span><i class="nx-xg-dot"></i>Tamaño = xG del remate</span><span><i class="nx-xg-dot nx-xg-dot-g"></i>Gol</span></p></div>`
      + srTable(v.title || "Carrera de xG", ["Minuto", "Equipo", "xG", "Jugada", "Acumulado"], r.shots.map((s) => [s.minute, s.side === "a" ? r.a : r.b, xgFmt(s.xg), s.who || "—", `${xgFmt(s.cum[0])}–${xgFmt(s.cum[1])}`]));
  },
  describe: (v) => {
    const r = xgRace(v);
    return `${r.a} generó ${xgFmt(r.total[0])} de xG y marcó ${r.goals[0]}; ${r.b}, ${xgFmt(r.total[1])} y marcó ${r.goals[1]}.`;
  },
  insight: (v) => {
    const r = xgRace(v);
    if (!r.shots.length) return null;
    const name = (i: 0 | 1) => (i === 0 ? r.a : r.b);
    const finishing = (i: 0 | 1, subject: string) => {
      const d = r.goals[i] - r.total[i];
      const g = `${r.goals[i]} ${r.goals[i] === 1 ? "gol" : "goles"} con ${xgFmt(r.total[i])} xG`;
      if (Math.abs(d) < 0.5) return `${subject} marcó lo esperado (${g})`;
      return `${subject} ${d > 0 ? "definió por encima" : "se quedó por debajo"} de lo esperado (${g}, ${d > 0 ? "+" : "−"}${xgFmt(Math.abs(d))})`;
    };
    const [hi, lo]: [0 | 1, 0 | 1] = r.total[0] >= r.total[1] ? [0, 1] : [1, 0];
    const ratio = r.total[lo] > 0 ? r.total[hi] / r.total[lo] : null;
    const lead = r.total[0] === r.total[1]
      ? `Peligro igualado (${xgFmt(r.total[0])} xG cada uno)`
      : `${name(hi)} generó ${ratio && ratio >= 1.8 ? `${fmt(ratio, 1)} veces el xG` : "más peligro que"}${ratio && ratio >= 1.8 ? ` de ${name(lo)}` : ` ${name(lo)}`} y ${finishing(hi, "").trim()}`;
    const second = finishing(lo, name(lo));
    const best = r.best && r.best.xg >= 0.3 ? ` La mejor ocasión: ${xgFmt(r.best.xg)} xG en el ${r.best.minute}${r.best.goal ? " (fue gol)" : " (no entró)"}.` : "";
    return `${lead}. ${second}.${best}`;
  },
  checks: (v) => {
    const out: string[] = [];
    const r = xgRace(v);
    if (v.rows.some((row) => { const n = numberOf(row[2]); return n !== null && (n <= 0 || n >= 1); })) out.push("Un remate tiene un xG fuera de 0–1: revisa la columna.");
    if (r.shots.length < v.rows.length) out.push(`${v.rows.length - r.shots.length} remate(s) con un equipo que no coincide con el título: no suman.`);
    if (!/\s(vs\.?|versus|contra|frente a|-)\s/i.test(v.title)) out.push("El título debe ser «Local vs Visitante».");
    return out;
  },
});

// ── Percentiles ────────────────────────────────────────────────────────────

export type Tier = "elite" | "alto" | "medio" | "bajo";
export function tierOf(p: number): Tier {
  return p >= 90 ? "elite" : p >= 65 ? "alto" : p >= 35 ? "medio" : "bajo";
}
const TIER_LABEL: Record<Tier, string> = { elite: "Élite", alto: "Por encima", medio: "En la media", bajo: "Por debajo" };

/** "Ramírez vs delanteros de la liga" -> "delanteros de la liga". */
function peerGroup(title: string): string | null {
  const m = title.match(/\s(?:vs\.?|versus|frente a|entre|contra)\s+(.+)$/i) ?? title.match(/[·|—-]\s*(.+)$/);
  return m ? m[1].trim() : null;
}

export function percentileRows(v: Visual): { label: string; p: number; value: string; tier: Tier }[] {
  return v.rows.map(([label, p, value]) => {
    const n = Math.max(0, Math.min(100, Math.round(numberOf(p) ?? 0)));
    return { label, p: n, value: (value ?? "").trim(), tier: tierOf(n) };
  });
}

registerVisual({
  kind: "percentiles", label: "Percentiles", family: "rendimiento",
  purpose: "El perfil de un jugador contra sus pares: en qué es élite y en qué flojea (percentil 0–100).",
  aliases: ["percentil", "scouting", "informe", "perfilpercentil"],
  columns: ["Métrica", "Percentil (0–100)", "Valor por 90 (opcional)"], minCells: 2, minRows: 3, maxRows: 12,
  exampleTitle: "Jugador vs delanteros de la liga",
  example: [["Goles sin penal", "91", "0,62"], ["Asistencias esperadas", "74", "0,21"], ["Duelos aéreos ganados", "38", "1,9"]],
  rule: "Percentiles de un proveedor (FBref/Opta, StatsBomb, Wyscout) contra el grupo que dice el título («vs delanteros de la liga»). Nunca los calcules a ojo",
  interaction: "Toca una métrica para leerla en palabras: «mejor que el 91 % de…».",
  normalize: (rows) => {
    const ok = rows.filter((r) => { const n = numberOf(r[1]); return n !== null && n >= 0 && n <= 100; });
    return ok.length >= 3 ? ok : null;
  },
  render: (v) => {
    const rows = percentileRows(v);
    const group = peerGroup(v.title) ?? "su grupo de comparación";
    const body = rows.map((r, i) =>
      `<div class="nx-pc-row nx-pc-${r.tier}" tabindex="0" style="${delay(i)}"><span class="nx-pc-label">${esc(r.label)}${r.value ? `<em>${esc(r.value)}</em>` : ""}</span>`
      + `<span class="nx-pc-track"><span class="nx-pc-fill" style="width:${r.p}%;${delay(i)}"></span><span class="nx-pc-mid"></span></span>`
      + `<span class="nx-pc-num">${r.p}</span>`
      + `<span class="nx-pc-say">${TIER_LABEL[r.tier]}: mejor que el ${r.p} % de ${esc(group)}.</span></div>`).join("");
    const key = (["elite", "alto", "medio", "bajo"] as Tier[]).map((t) => `<span class="nx-pc-k nx-pc-${t}"><i></i>${TIER_LABEL[t]}</span>`).join("");
    return `<div class="nx-pc"><div class="nx-pc-scale" aria-hidden="true"><span></span><span class="nx-pc-ticks"><i>0</i><i>50 · media</i><i>100</i></span><span></span></div>${body}<p class="nx-pc-key">${key}</p></div>`;
  },
  describe: (v) => {
    const rows = percentileRows(v);
    return `${v.title ? `${v.title}. ` : ""}${rows.map((r) => `${r.label}: percentil ${r.p}`).join(", ")}.`;
  },
  insight: (v) => {
    const rows = percentileRows(v);
    const elite = rows.filter((r) => r.tier === "elite").map((r) => lc(r.label));
    const weak = [...rows].sort((a, b) => a.p - b.p)[0];
    const avg = rows.reduce((s, r) => s + r.p, 0) / rows.length;
    const top = elite.length ? `Élite (top 10 %) en ${elite.slice(0, 3).join(", ")}` : `Su mejor registro: ${lc([...rows].sort((a, b) => b.p - a.p)[0].label)} (${[...rows].sort((a, b) => b.p - a.p)[0].p})`;
    const low = weak.p < 35 ? `; su punto débil, ${lc(weak.label)} (${weak.p})` : "";
    return `${top}${low}. Percentil medio del perfil: ${fmt(avg, 0)}.`;
  },
  checks: (v) => (peerGroup(v.title) ? [] : ["Di contra quién se compara en el título: «Jugador vs delanteros de la liga»."]),
});

// ── Probabilidades (1X2) ───────────────────────────────────────────────────

export interface Outcome { label: string; raw: string; p: number; fair: number; odds: number | null; draw: boolean }
export interface Probabilities { outcomes: Outcome[]; fromOdds: boolean; margin: number | null }

export function probabilities(v: Visual): Probabilities {
  const values = v.rows.map((r) => numberOf(r[1]) ?? 0);
  const anyPct = v.rows.some((r) => r[1].includes("%"));
  const sum = values.reduce((s, n) => s + n, 0);
  // Decimal odds: every value > 1, small, and they don't add up to ~100.
  const fromOdds = !anyPct && values.every((n) => n > 1 && n < 60) && Math.abs(sum - 100) > 15;
  let probs: number[];
  let margin: number | null = null;
  if (fromOdds) {
    const inv = values.map((o) => 1 / o);
    const book = inv.reduce((s, n) => s + n, 0);
    margin = (book - 1) * 100;
    probs = inv.map((n) => (n / book) * 100);
  } else {
    probs = sum > 0 ? values.map((n) => (n / sum) * 100) : values;
  }
  return {
    fromOdds, margin,
    outcomes: v.rows.map(([label, raw], i) => ({
      label, raw, p: probs[i], fair: probs[i] > 0 ? 100 / probs[i] : 0, odds: fromOdds ? values[i] : null,
      draw: /^(x|empate|draw|igualdad)$/.test(fold(label.trim())),
    })),
  };
}

registerVisual({
  kind: "probabilidad", label: "Probabilidades", family: "partido",
  purpose: "Quién es favorito: probabilidad de cada resultado (1X2), en porcentaje o a partir de cuotas.",
  aliases: ["probabilidades", "pronostico", "pronóstico", "1x2", "cuotas", "favorito"],
  columns: ["Resultado", "Probabilidad (%) o cuota decimal"], minCells: 2, minRows: 2, maxRows: 3,
  exampleTitle: "Equipo A vs Equipo B",
  example: [["Equipo A", "48%"], ["Empate", "27%"], ["Equipo B", "25%"]],
  rule: "Porcentajes de un modelo con fuente (Opta, FiveThirtyEight…) o cuotas decimales de una casa (se convierten a probabilidad sin el margen). Orden: local, empate, visitante",
  interaction: "Toca un resultado para ver su cuota justa.",
  normalize: (rows) => {
    const ok = rows.filter((r) => numberOf(r[1]) !== null);
    return ok.length >= 2 ? ok : null;
  },
  render: (v) => {
    const pr = probabilities(v);
    let side = 0;
    const cls = pr.outcomes.map((o) => (o.draw ? "nx-pr-x" : `nx-pr-${side++ === 0 ? "a" : "b"}`));
    const fav = pr.outcomes.reduce((m, o, i) => (o.p > pr.outcomes[m].p ? i : m), 0);
    const bar = `<div class="nx-pr-bar">${pr.outcomes.map((o, i) =>
      `<span class="nx-pr-seg ${cls[i]}" style="width:${o.p.toFixed(1)}%;${delay(i)}"><b>${fmt(o.p, 0)}%</b></span>`).join("")}</div>`;
    const cols = `<div class="nx-pr-cols">${pr.outcomes.map((o, i) =>
      `<div class="nx-pr-col ${cls[i]}${i === fav ? " nx-pr-fav" : ""}" tabindex="0"><span class="nx-pr-name"><i></i>${esc(o.label)}</span><span class="nx-pr-p">${fmt(o.p, o.p < 10 ? 1 : 0)}<small>%</small></span>`
      + `<span class="nx-pr-odd">${o.odds !== null ? `Cuota ${esc(o.raw)} · justa ${fmt(o.fair, 2)}` : `Cuota justa ${fmt(o.fair, 2)}`}</span>`
      + `${i === fav ? `<span class="nx-pr-tag">Favorito</span>` : ""}</div>`).join("")}</div>`;
    const note = pr.fromOdds && pr.margin !== null
      ? `<p class="nx-pr-note">Probabilidad implícita de las cuotas sin el margen de la casa (${fmt(pr.margin, 1)} %). Cálculo NEXUS.</p>` : "";
    return `<div class="nx-pr">${bar}${cols}${note}</div>`;
  },
  describe: (v) => probabilities(v).outcomes.map((o) => `${o.label}: ${fmt(o.p, 0)} %`).join(", ") + ".",
  insight: (v) => {
    const pr = probabilities(v);
    const sorted = [...pr.outcomes].sort((a, b) => b.p - a.p);
    const [f, s] = sorted;
    if (!f || !s) return null;
    const oneIn = f.p > 0 ? Math.round(100 / f.p) : null;
    const gap = f.p - s.p;
    const strength = gap >= 25 ? "claro favorito" : gap >= 10 ? "favorito" : "ligeramente por delante";
    const name = f.draw ? "El empate" : f.label;
    const under = sorted[sorted.length - 1];
    return `${name} ${f.draw ? "es el resultado más probable" : `es ${strength}`} (${fmt(f.p, 0)} %${oneIn && oneIn > 1 ? `, aprox. 1 de cada ${oneIn}` : ""}). ${under.draw ? "El empate" : under.label}, el escenario menos probable: ${fmt(under.p, 0)} %.`;
  },
  checks: (v) => {
    const pr = probabilities(v);
    const raw = v.rows.reduce((s, r) => s + (numberOf(r[1]) ?? 0), 0);
    if (!pr.fromOdds && Math.abs(raw - 100) > 3) return [`Los porcentajes suman ${fmt(raw, 1)} (deberían sumar 100).`];
    return [];
  },
});

// ── Dispersión ─────────────────────────────────────────────────────────────

export interface ScatterPoint { name: string; x: number; y: number; rx: string; ry: string }
export interface Scatter { xLabel: string; yLabel: string; points: ScatterPoint[]; mx: number; my: number; r: number | null; x0: number; x1: number; y0: number; y1: number; diagonal: boolean }

const median = (ns: number[]) => { const s = [...ns].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const ax = xs.reduce((s, x) => s + x, 0) / n;
  const ay = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - ax) * (ys[i] - ay); sxx += (xs[i] - ax) ** 2; syy += (ys[i] - ay) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Round axis bounds outward to a readable step. */
function niceRange(lo: number, hi: number): [number, number] {
  const span = hi - lo || Math.abs(hi) || 1;
  const step = 10 ** Math.floor(Math.log10(span / 4));
  const k = [1, 2, 2.5, 5, 10].find((m) => span / (m * step) <= 5) ?? 10;
  const s = k * step;
  return [Math.floor(lo / s) * s, Math.ceil(hi / s) * s];
}

export function scatter(v: Visual): Scatter {
  const [head, ...rest] = v.rows;
  const header = head.slice(1).every((c) => numberOf(c) === null);
  const data = header ? rest : v.rows;
  const xLabel = header ? head[1] : "X";
  const yLabel = header ? head[2] : "Y";
  const points = data
    .map(([name, rx, ry]) => ({ name, rx, ry, x: numberOf(rx ?? ""), y: numberOf(ry ?? "") }))
    .filter((p): p is ScatterPoint => p.x !== null && p.y !== null);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const diagonal = /\bxg\b|esperad/.test(fold(xLabel)) && /gol/.test(fold(yLabel));
  let [x0, x1] = niceRange(Math.min(...xs), Math.max(...xs));
  let [y0, y1] = niceRange(Math.min(...ys), Math.max(...ys));
  if (diagonal) { x0 = y0 = Math.min(x0, y0); x1 = y1 = Math.max(x1, y1); }
  return { xLabel, yLabel, points, mx: median(xs), my: median(ys), r: pearson(xs, ys), x0, x1, y0, y1, diagonal };
}

registerVisual({
  kind: "dispersion", label: "Dispersión", family: "rendimiento",
  purpose: "Dos métricas cruzadas para un grupo: quién rinde por encima o por debajo de lo esperado.",
  aliases: ["scatter", "nube", "dispersión", "cuadrante", "cruce"],
  columns: ["Nombre", "Métrica X", "Métrica Y"], minCells: 3, minRows: 4, maxRows: 21,
  exampleTitle: "Goles vs xG de los delanteros de la liga",
  example: [["Jugador", "xG", "Goles"], ["Protagonista", "9,8", "14"], ["Jugador", "11,2", "12"], ["Jugador", "6,1", "9"], ["Jugador", "7,4", "7"]],
  rule: "Primera fila: «Nombre | Métrica X | Métrica Y». La segunda fila es el protagonista (se resalta). De 5 a 20 filas con datos de la misma fuente y periodo",
  interaction: "Toca un punto para ver su nombre y sus dos valores.",
  graphic: true,
  normalize: (rows) => {
    if (!rows.length) return null;
    const header = rows[0].slice(1, 3).every((c) => numberOf(c) === null) ? [rows[0]] : [];
    const data = rows.slice(header.length).filter((r) => numberOf(r[1] ?? "") !== null && numberOf(r[2] ?? "") !== null);
    return data.length >= 3 ? [...header, ...data] : null;
  },
  render: (v) => {
    const s = scatter(v);
    const X = (x: number) => ((x - s.x0) / (s.x1 - s.x0 || 1)) * 100;
    const Y = (y: number) => 100 - ((y - s.y0) / (s.y1 - s.y0 || 1)) * 100;
    const ranked = [...s.points].sort((a, b) => (b.x + b.y) - (a.x + a.y));
    const labelled = new Set([s.points[0]?.name, ...(s.points.length <= 8 ? s.points.map((p) => p.name) : ranked.slice(0, 3).map((p) => p.name))]);
    const svg = `<svg class="nx-sc-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<line class="nx-sc-med" x1="${X(s.mx).toFixed(2)}" y1="0" x2="${X(s.mx).toFixed(2)}" y2="100" vector-effect="non-scaling-stroke"></line>`
      + `<line class="nx-sc-med" x1="0" y1="${Y(s.my).toFixed(2)}" x2="100" y2="${Y(s.my).toFixed(2)}" vector-effect="non-scaling-stroke"></line>`
      + (s.diagonal ? `<line class="nx-sc-diag" x1="0" y1="100" x2="100" y2="0" vector-effect="non-scaling-stroke"></line>` : "")
      + `</svg>`;
    const pts = s.points.map((p, i) => {
      const left = X(p.x);
      const flip = left > 70 ? " nx-sc-left" : "";
      return `<button type="button" class="nx-sc-pt${i === 0 ? " nx-sc-hero" : ""}${labelled.has(p.name) ? " nx-sc-lab" : ""}${flip}" data-nx-i="${i}" style="left:${left.toFixed(2)}%;top:${Y(p.y).toFixed(2)}%;${delay(Math.min(i, 10))}" aria-label="${esc(`${p.name}: ${s.xLabel} ${p.rx}, ${s.yLabel} ${p.ry}`)}"><span>${esc(p.name)}</span></button>`;
    }).join("");
    const read = `<div class="nx-sc-read" aria-live="polite"><span data-nx-i="all">${s.points.length} puntos · toca uno${s.diagonal ? " · sobre la diagonal = más goles que xG" : ""}</span>${s.points.map((p, i) =>
      `<span data-nx-i="${i}" hidden><b>${esc(p.name)}</b> · ${esc(s.xLabel)} <b>${esc(p.rx)}</b> · ${esc(s.yLabel)} <b>${esc(p.ry)}</b></span>`).join("")}</div>`;
    return `<div class="nx-sc">${read}<div class="nx-sc-frame"><span class="nx-sc-ylab">${esc(s.yLabel)}</span><div class="nx-sc-plot">${svg}${pts}`
      + `<span class="nx-sc-tick nx-sc-ty0">${fmt(s.y0)}</span><span class="nx-sc-tick nx-sc-ty1">${fmt(s.y1)}</span></div>`
      + `<div class="nx-sc-xaxis"><span>${fmt(s.x0)}</span><span class="nx-sc-xlab">${esc(s.xLabel)} →</span><span>${fmt(s.x1)}</span></div></div>`
      + `<p class="nx-sc-note">Líneas: mediana del grupo${s.diagonal ? " · diagonal: goles = xG" : ""}. Cálculo NEXUS.</p></div>`
      + srTable(v.title || "Dispersión", ["Nombre", s.xLabel, s.yLabel], s.points.map((p) => [p.name, p.rx, p.ry]));
  },
  describe: (v) => {
    const s = scatter(v);
    const hero = s.points[0];
    return `${v.title ? `${v.title}. ` : ""}${s.points.length} puntos de ${s.xLabel} frente a ${s.yLabel}${hero ? `; ${hero.name}: ${hero.rx} y ${hero.ry}` : ""}.`;
  },
  insight: (v) => {
    const s = scatter(v);
    const hero = s.points[0];
    if (!hero || s.points.length < 4) return null;
    const parts: string[] = [];
    if (s.r !== null) {
      const a = Math.abs(s.r);
      const word = a >= 0.7 ? "fuerte" : a >= 0.4 ? "moderada" : "débil";
      parts.push(`Relación ${word} entre ${lc(s.xLabel)} y ${lc(s.yLabel)} (r = ${fmt(s.r, 2)})`);
    }
    const hx = hero.x >= s.mx ? "por encima" : "por debajo";
    const hy = hero.y >= s.my ? "por encima" : "por debajo";
    parts.push(hx === hy ? `${hero.name} está ${hx} de la mediana en las dos` : `${hero.name} está ${hx} de la mediana en ${lc(s.xLabel)} y ${hy} en ${lc(s.yLabel)}`);
    if (s.diagonal) {
      const best = [...s.points].sort((a, b) => (b.y - b.x) - (a.y - a.x))[0];
      parts.push(`quien más supera su xG: ${best.name} (${best.y - best.x >= 0 ? "+" : "−"}${fmt(Math.abs(best.y - best.x))})`);
    }
    return parts.join("; ") + ".";
  },
  checks: (v) => {
    const out: string[] = [];
    if (v.rows[0]?.slice(1, 3).some((c) => numberOf(c) !== null)) out.push("Falta la primera fila con los nombres de los ejes: «Nombre | Métrica X | Métrica Y».");
    return out;
  },
});
