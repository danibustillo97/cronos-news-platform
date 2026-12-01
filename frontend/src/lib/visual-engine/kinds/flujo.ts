// Flujo del partido: the match as a 90-minute line. Each event sits at its
// minute on its team's side; the running score is computed from the goals
// listed (and says so). Without JS it reads as an ordered list with the
// score after every goal; the reader layer lets you tap an event to see the
// match at that moment.

import { esc, fold, registerVisual, sides, type Visual } from "../core";

export type FlowEventType = "gol" | "roja" | "amarilla" | "var" | "cambio" | "penal" | "otro";
export interface FlowEvent { minute: string; at: number; side: "a" | "b" | "n"; team: string; what: string; type: FlowEventType; score: [number, number] }

/** "45+2'" -> 45.2 (position), "90’" -> 90. */
export function minuteOf(text: string): number | null {
  const m = text.replace(/\s/g, "").match(/^(\d{1,3})(?:\+(\d{1,2}))?['’]?$/);
  if (!m) return null;
  return Number(m[1]) + (m[2] ? Math.min(Number(m[2]), 9) / 10 : 0);
}

export function eventType(what: string): FlowEventType {
  const w = fold(what);
  if (/anulad|\bvar\b|revision/.test(w)) return "var";
  if (/penal(?!.*(fall|atajad|errad|desperdici))/.test(w) && /gol|convier|anota|marca/.test(w)) return "gol";
  if (/\bgol\b|golazo|anota|marca el|autogol|en propia/.test(w)) return "gol";
  if (/penal/.test(w)) return "penal";
  if (/roja|expuls/.test(w)) return "roja";
  if (/amarilla|amonest/.test(w)) return "amarilla";
  if (/cambio|sustitu|entra |sale /.test(w)) return "cambio";
  return "otro";
}

export function flow(v: Visual): { a: string; b: string; events: FlowEvent[]; end: number; final: [number, number] } {
  const [a, b] = sides(v.title);
  const fa = fold(a);
  const fb = fold(b);
  const score: [number, number] = [0, 0];
  const events = v.rows
    .map(([minute, team, ...what]) => ({ minute, team, what: what.join(" · "), at: minuteOf(minute)! }))
    .sort((x, y) => x.at - y.at)
    .map((r) => {
      const t = fold(r.team);
      const side: FlowEvent["side"] = t && (fa.includes(t) || t.includes(fa)) ? "a" : t && (fb.includes(t) || t.includes(fb)) ? "b" : "n";
      const type = eventType(r.what);
      if (type === "gol" && side !== "n") score[side === "a" ? 0 : 1] += 1;
      return { ...r, side, type, score: [score[0], score[1]] as [number, number] };
    });
  const last = events.length ? events[events.length - 1].at : 90;
  return { a, b, events, end: Math.max(90, Math.ceil(last)), final: [score[0], score[1]] };
}

const MARK: Record<FlowEventType, string> = { gol: "G", roja: "R", amarilla: "A", var: "VAR", cambio: "⇄", penal: "P", otro: "•" };
const TYPE_LABEL: Record<FlowEventType, string> = { gol: "Gol", roja: "Roja", amarilla: "Amarilla", var: "VAR", cambio: "Cambio", penal: "Penal", otro: "Jugada" };

/** Comebacks, lead changes and what happened after a red card — from the listed events. */
function flujoInsight(v: Visual): string | null {
  const f = flow(v);
  const goals = f.events.filter((e) => e.type === "gol" && e.side !== "n");
  if (!goals.length) return null;
  const parts: string[] = [];
  const [ga, gb] = f.final;
  const winner = ga === gb ? null : ga > gb ? "a" : "b";
  if (winner) {
    const trailed = goals.some((e) => (winner === "a" ? e.score[0] < e.score[1] : e.score[1] < e.score[0]));
    const name = winner === "a" ? f.a : f.b;
    if (trailed) parts.push(`${name} remontó: llegó a ir perdiendo`);
    const decisive = goals.find((e) => (winner === "a" ? e.side === "a" && e.score[0] === gb + 1 : e.side === "b" && e.score[1] === ga + 1));
    if (decisive) parts.push(`el gol que decidió fue el del ${decisive.minute}`);
  } else if (ga > 0) {
    parts.push(`empate con ${goals.length} goles`);
  }
  const red = f.events.find((e) => e.type === "roja" && e.side !== "n");
  if (red) {
    const after = goals.filter((e) => e.at > red.at);
    const name = red.side === "a" ? f.a : f.b;
    const other = red.side === "a" ? f.b : f.a;
    const by = (s: "a" | "b") => after.filter((e) => e.side === s).length;
    const own = by(red.side as "a" | "b");
    const rival = by(red.side === "a" ? "b" : "a");
    parts.push(`tras la roja del ${red.minute}, ${other} marcó ${rival} y ${name}, con diez, ${own}`);
  }
  const late = goals.filter((e) => e.at >= 75).length;
  if (late >= 2) parts.push(`${late} de los ${goals.length} goles llegaron desde el 75'`);
  if (!parts.length) return null;
  const text = parts.join("; ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

registerVisual({
  kind: "flujo", label: "El partido, minuto a minuto", family: "partido",
  purpose: "La secuencia del partido: goles, expulsiones y VAR en su minuto, con el marcador de cada momento.",
  aliases: ["minuto", "minutoaminuto", "secuencia", "partido", "momentos"],
  columns: ["Minuto", "Equipo", "Qué pasó"], minCells: 3, needsSides: true, maxRows: 16,
  exampleTitle: "Equipo A vs Equipo B",
  example: [["12'", "Equipo A", "Gol de Jugador"], ["38'", "Equipo B", "Expulsión de Jugador"], ["45+2'", "Equipo B", "Gol de penal de Jugador"]],
  rule: "Título «Local vs Visitante». Equipo = el que suma el gol o protagoniza la acción. Escribe «Gol», «Roja», «Amarilla», «VAR anula», «Cambio».",
  interaction: "Toca un momento del partido para ver cómo iba el marcador.",
  normalize: (rows) => {
    const ok = rows.filter((r) => minuteOf(r[0]) !== null);
    return ok.length ? ok : null;
  },
  render: (v) => {
    const f = flow(v);
    // Markers never touch the edges, and close events on the same lane step
    // up a row instead of overlapping.
    const pos = (at: number) => Math.max(3, Math.min(97, (at / f.end) * 100)).toFixed(2);
    const lastAt: Record<string, number[]> = { a: [], b: [], n: [] };
    const rowOf = f.events.map((e) => {
      const p = (e.at / f.end) * 100;
      const rows = lastAt[e.side];
      let r = rows.findIndex((x) => p - x >= 6.5);
      if (r < 0) r = rows.length < 2 ? rows.length : 0;
      rows[r] = p;
      return r;
    });
    const tick = (m: number) => Math.min(100, (m / f.end) * 100).toFixed(2);
    const ticks = [0, 45, 90, ...(f.end > 90 ? [f.end] : [])].map((m) => `<span style="left:${tick(m)}%">${m}'</span>`).join("");
    const marks = f.events.map((e, i) =>
      `<button type="button" class="nx-fl-ev nx-fl-${e.side} nx-ft-${e.type}${rowOf[i] ? " nx-fl-r1" : ""}" data-nx-i="${i}" style="left:${pos(e.at)}%" aria-label="${esc(`${e.minute} ${e.what}${e.team ? ` (${e.team})` : ""} — ${e.score[0]}-${e.score[1]}`)}"><span>${MARK[e.type]}</span></button>`).join("");
    const list = f.events.map((e, i) =>
      `<li class="nx-fl-${e.side} nx-ft-${e.type}" data-nx-i="${i}"><span class="nx-fl-min">${esc(e.minute)}</span><span class="nx-fl-tag">${TYPE_LABEL[e.type]}</span><span class="nx-fl-what">${esc(e.what)}${e.team ? ` <em>${esc(e.team)}</em>` : ""}</span>${e.type === "gol" && e.side !== "n" ? `<span class="nx-fl-run">${e.score[0]}–${e.score[1]}</span>` : ""}</li>`).join("");
    const goals = f.events.some((e) => e.type === "gol");
    return `<div class="nx-fl"><div class="nx-fl-teams"><span class="nx-fl-name nx-fl-a">${esc(f.a)}</span><span class="nx-fl-score" aria-live="polite"><span class="nx-fl-state" data-nx-i="final"><span class="nx-fl-score-v">${f.final[0]}–${f.final[1]}</span><span class="nx-fl-score-at">${goals ? "Final" : "Sin goles listados"}</span></span>${f.events.map((e, i) =>
      `<span class="nx-fl-state" data-nx-i="${i}" hidden><span class="nx-fl-score-v">${e.score[0]}–${e.score[1]}</span><span class="nx-fl-score-at">${esc(e.minute)} · ${TYPE_LABEL[e.type]}</span></span>`).join("")}</span><span class="nx-fl-name nx-fl-b">${esc(f.b)}</span></div>`
      + `<div class="nx-fl-track"><span class="nx-fl-lane-a"></span><span class="nx-fl-lane-b"></span><span class="nx-fl-half" style="left:${tick(45)}%"></span><span class="nx-fl-cursor" hidden></span>${marks}</div>`
      + `<div class="nx-fl-axis" aria-hidden="true">${ticks}</div>`
      + `<ol class="nx-fl-list">${list}</ol>`
      + (goals ? `<p class="nx-fl-note">Marcador acumulado calculado a partir de los goles listados.</p>` : "")
      + `</div>`;
  },
  describe: (v) => {
    const f = flow(v);
    return `${f.a} ${f.final[0]}, ${f.b} ${f.final[1]}. ` + f.events.slice(0, 6).map((e) => `${e.minute} ${e.what}${e.type === "gol" ? ` (${e.score[0]}-${e.score[1]})` : ""}`).join("; ") + ".";
  },
  insight: flujoInsight,
  checks: (v) => {
    const f = flow(v);
    const out: string[] = [];
    const unknown = f.events.filter((e) => e.side === "n" && e.type === "gol");
    if (unknown.length) out.push(`${unknown.length} gol(es) con un equipo que no coincide con el título: no suman al marcador.`);
    if (!/\s(vs\.?|versus|contra|frente a|-)\s/i.test(v.title)) out.push("El título debe ser «Local vs Visitante».");
    return out;
  },
});

/** Final score implied by a flow visual (for cross-checks against a marcador). */
export function flowFinal(v: Visual): [number, number] | null {
  if (v.kind !== "flujo") return null;
  const f = flow(v);
  return f.events.some((e) => e.type === "gol") ? f.final : null;
}

