// Calendario: the fixtures that matter — what's next (and how the last ones
// went). Results are read from the team's point of view to colour W/D/L.

import { delay, esc, registerVisual, type Visual } from "../core";

export interface Fixture { date: string; rival: string; home: boolean | null; result: string; outcome: "G" | "E" | "P" | null; time: string | null }

/** "20:00", "8:30 p. m.", "18 h", "20.30" — a kickoff time, never a score. */
const TIME = /^\s*(\d{1,2})\s*(?:[:.h]\s*(\d{2}))?\s*(h|hrs?|a\.?\s*m\.?|p\.?\s*m\.?)?\s*$/i;
function kickoff(text: string): string | null {
  const m = text.match(TIME);
  if (!m || (!m[2] && !m[3])) return null;
  const hh = Number(m[1]);
  if (hh > 23 || (m[2] && Number(m[2]) > 59)) return null;
  return text.trim();
}

export function fixtures(v: Visual): Fixture[] {
  return v.rows.map(([date, rival, where, result]) => {
    const w = (where ?? "").trim().toLowerCase();
    const home = /^(l|local|casa)/.test(w) ? true : /^(v|visita|visitante|fuera)/.test(w) ? false : null;
    const raw = (result ?? "").trim();
    const time = kickoff(raw);
    // Scores use a dash ("2-1"); a colon is a clock ("20:00").
    const m = time ? null : raw.match(/^(\d{1,2})\s*[-–]\s*(\d{1,2})$/);
    const outcome = m ? (Number(m[1]) > Number(m[2]) ? "G" : Number(m[1]) < Number(m[2]) ? "P" : "E") : null;
    return { date, rival, home, result: m ? `${m[1]}–${m[2]}` : time ? "" : raw, outcome, time };
  });
}

registerVisual({
  kind: "calendario", label: "Calendario", family: "contexto",
  purpose: "Los partidos que vienen (o los últimos jugados), con rival, sede y resultado.",
  aliases: ["fixture", "agenda", "proximos", "próximos", "partidos"],
  columns: ["Fecha", "Rival", "Local / Visitante", "Resultado u hora (opcional)"], minCells: 2, minRows: 1, maxRows: 10,
  exampleTitle: "Lo que viene", example: [["Fecha", "Rival", "Local", "20:00"], ["Fecha", "Rival", "Visitante", ""], ["Fecha", "Rival", "Local", "2-1"]],
  rule: "Fechas y horarios oficiales. El resultado siempre desde el lado del equipo del que trata la noticia",
  render: (v) => `<ol class="nx-cal">${fixtures(v).map((f, i) =>
    `<li style="${delay(i)}"><span class="nx-cal-date">${esc(f.date)}</span>`
    + `<span class="nx-cal-rival">${esc(f.rival ?? "")}${f.home !== null ? `<em>${f.home ? "Local" : "Visitante"}</em>` : ""}</span>`
    + (f.time ? `<span class="nx-cal-res nx-cal-time"><small>Hora</small>${esc(f.time)}</span>`
      : f.result ? `<span class="nx-cal-res${f.outcome ? ` nx-cal-${f.outcome}` : ""}">${esc(f.result)}</span>` : `<span class="nx-cal-res nx-cal-next">Por definir</span>`)
    + `</li>`).join("")}</ol>`,
  describe: (v) => fixtures(v).map((f) => `${f.date}: ${f.home === false ? "visita a" : "contra"} ${f.rival}${f.result ? ` (${f.result})` : f.time ? ` a las ${f.time}` : ""}`).join(". ") + ".",
  insight: (v) => {
    const fx = fixtures(v);
    const next = fx.filter((f) => !f.outcome);
    if (next.length < 2) return null;
    const home = next.filter((f) => f.home === true).length;
    const away = next.filter((f) => f.home === false).length;
    if (!home && !away) return null;
    return `De los próximos ${next.length} partidos, ${home} ${home === 1 ? "es" : "son"} en casa y ${away} de visita.`;
  },
});
