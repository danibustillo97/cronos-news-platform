// Alineación: the starting XI on the pitch, line by line (goalkeeper to
// attack). The formation (4-3-3…) is counted by NEXUS from the lines, so it
// can never disagree with the players drawn. Pure HTML/CSS positions.

import { delay, esc, registerVisual, srTable, type Visual } from "../core";

export interface LineupPlayer { number: string | null; name: string; captain: boolean }
export interface LineupLine { label: string; players: LineupPlayer[] }

function player(token: string): LineupPlayer | null {
  let t = token.trim();
  if (!t) return null;
  const captain = /\((c|cap|capitán|capitan)\)|\*$/i.test(t);
  t = t.replace(/\((c|cap|capitán|capitan)\)|\*$/gi, "").trim();
  const m = t.match(/^(\d{1,2})[.\s-]+(.+)$/);
  return m ? { number: m[1], name: m[2].trim(), captain } : { number: null, name: t, captain };
}

export function lineup(v: Visual): LineupLine[] {
  return v.rows.map(([label, list]) => ({
    label,
    players: (list ?? "").split(/[,;/]/).map(player).filter((p): p is LineupPlayer => p !== null),
  })).filter((l) => l.players.length);
}

/** "4-3-3": outfield lines (the first line is the goalkeeper). */
export function formation(lines: LineupLine[]): string {
  return lines.slice(1).map((l) => l.players.length).join("-");
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2)).toUpperCase();
}

registerVisual({
  kind: "alineacion", label: "Alineación", family: "tactica",
  purpose: "El once titular sobre el campo, línea por línea, con el dibujo táctico.",
  aliases: ["once", "xi", "formacion", "titulares", "lineup"],
  columns: ["Línea", "Jugadores (dorsal y nombre, separados por coma)"], minCells: 2, minRows: 2, maxRows: 6,
  exampleTitle: "Equipo", example: [
    ["Portero", "1 Nombre"], ["Defensas", "2 Nombre, 4 Nombre, 5 Nombre, 3 Nombre"],
    ["Medios", "8 Nombre, 6 Nombre (C), 10 Nombre"], ["Delanteros", "7 Nombre, 9 Nombre, 11 Nombre"],
  ],
  rule: "Primera fila el portero; luego cada línea de atrás hacia adelante y de derecha a izquierda. Solo alineaciones oficiales. (C) marca al capitán",
  interaction: "Toca un jugador para resaltarlo.",
  normalize: (rows) => rows.filter((r) => r[1]?.trim()),
  graphic: true,
  render: (v) => {
    const lines = lineup(v);
    const n = lines.length;
    let k = 0;
    const dots = lines.map((line, li) => {
      const x = n > 1 ? 7 + (li * 86) / (n - 1) : 50;
      return line.players.map((p, pi) => {
        const y = ((pi + 0.5) / line.players.length) * 100;
        const mark = p.number ?? initials(p.name);
        // --x/--y: landscape position; on a narrow card the CSS turns the pitch
        // upright (goalkeeper at the bottom) from the same two numbers.
        return `<span class="nx-xi-p${li === 0 ? " nx-xi-gk" : ""}" tabindex="0" style="--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;${delay(k++)}"><b>${esc(mark)}</b><span>${esc(p.name)}${p.captain ? " ©" : ""}</span></span>`;
      }).join("");
    }).join("");
    const shape = formation(lines);
    const table = srTable(v.title || "Alineación", ["Línea", "Jugadores"], lines.map((l) => [l.label, l.players.map((p) => `${p.number ? `${p.number} ` : ""}${p.name}${p.captain ? " (capitán)" : ""}`).join(", ")]));
    return `<div class="nx-xi">${shape ? `<p class="nx-xi-shape"><b>${esc(shape)}</b> · dibujo contado por NEXUS</p>` : ""}`
      + `<div class="nx-xi-pitch" aria-hidden="true"><span class="nx-xi-mid"></span><span class="nx-xi-circle"></span><span class="nx-xi-box nx-xi-box-l"></span><span class="nx-xi-box nx-xi-box-r"></span>${dots}</div>${table}</div>`;
  },
  describe: (v) => {
    const lines = lineup(v);
    return `${v.title ? `${v.title}, ` : ""}${formation(lines) ? `en ${formation(lines)}: ` : ""}${lines.map((l) => `${l.label}: ${l.players.map((p) => p.name).join(", ")}`).join("; ")}.`;
  },
  checks: (v) => {
    const total = lineup(v).reduce((s, l) => s + l.players.length, 0);
    const out: string[] = [];
    if (total !== 11) out.push(`La alineación tiene ${total} jugadores (un once titular tiene 11).`);
    if (lineup(v)[0]?.players.length !== 1) out.push("La primera línea debe ser el portero (un solo jugador).");
    return out;
  },
});
