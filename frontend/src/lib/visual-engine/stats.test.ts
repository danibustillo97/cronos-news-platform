import { describe, expect, it } from "vitest";
import { fixtures, insightOf, parseVisual, probabilities, renderVisual, scatter, visualFromSource, visualSource, xgRace, type Visual } from "./index";
import { visualPromptSection } from "./prompt";

const make = (kind: string, title: string, rows: string[]): Visual => {
  const v = parseVisual(kind, title, rows);
  if (!v) throw new Error(`no se pudo leer ${kind}`);
  return v;
};

describe("xg (carrera de goles esperados)", () => {
  const v = make("xg", "Norte vs Sur", ["12' | Norte | 0,34 | Ramírez · Gol", "30' | Sur | 0,10 | Mora", "71' | Norte | 0,76 | Ramírez · Penal, gol", "80' | Otro | 0,5 | ruido", "Fuente: proveedor"]);

  it("accumulates xG per side and counts goals from the listed shots", () => {
    const r = xgRace(v);
    expect(r.total).toEqual([1.1, 0.1]);
    expect(r.goals).toEqual([2, 0]);
    expect(r.shots.map((s) => s.cum)).toEqual([[0.34, 0], [0.34, 0.1], [1.1, 0.1]]);
    expect(r.best?.minute).toBe("71'");
  });

  it("renders every shot state hidden but the final one, and reads the race", () => {
    const html = renderVisual(v);
    expect(html).toContain('data-nx-i="final"');
    expect((html.match(/class="nx-xg-state" data-nx-i="\d+" hidden/g) ?? []).length).toBe(3);
    expect(insightOf(v)).toMatch(/^Norte generó 11 veces el xG de Sur y definió por encima/);
  });

  it("round-trips through the fence text", () => {
    expect(visualFromSource(visualSource(v))?.rows.length).toBe(3);
  });
});

describe("percentiles", () => {
  const v = make("percentiles", "Ramírez vs delanteros de la liga", ["Goles | 93 | 0,62", "xA | 64", "Duelos aéreos | 27", "Fuera | 140"]);

  it("drops values outside 0–100 and colours by tier", () => {
    expect(v.rows.length).toBe(3);
    const html = renderVisual(v);
    expect(html).toContain("nx-pc-elite");
    expect(html).toContain("nx-pc-bajo");
    expect(html).toContain("mejor que el 93 % de delanteros de la liga");
  });

  it("names the elite metrics and the weak spot, keeping acronyms", () => {
    expect(insightOf(make("percentiles", "X vs Y", ["xG | 95", "Goles | 91", "Pases | 20"]))).toBe("Élite (top 10 %) en xG, goles; su punto débil, pases (20). Percentil medio del perfil: 69.");
  });

  it("asks for the comparison group in the title", () => {
    const html = renderVisual(make("percentiles", "Ramírez", ["A | 50", "B | 60", "C | 70"]));
    expect(html).toContain("su grupo de comparación");
  });
});

describe("probabilidad", () => {
  it("normalises percentages and marks the favourite", () => {
    const v = make("probabilidad", "Norte vs Sur", ["Norte | 48%", "Empate | 27%", "Sur | 25%"]);
    const pr = probabilities(v);
    expect(pr.fromOdds).toBe(false);
    expect(pr.outcomes[1].draw).toBe(true);
    expect(renderVisual(v)).toContain("nx-pr-fav");
    expect(insightOf(v)).toMatch(/^Norte es favorito \(48 %/);
  });

  it("turns decimal odds into implied probability without the margin", () => {
    const pr = probabilities(make("probabilidad", "Norte vs Sur", ["Norte | 2,00", "Empate | 3,40", "Sur | 3,90"]));
    expect(pr.fromOdds).toBe(true);
    expect(pr.outcomes.reduce((s, o) => s + o.p, 0)).toBeCloseTo(100, 5);
    expect(pr.margin).toBeGreaterThan(0);
  });
});

describe("dispersion", () => {
  const v = make("dispersion", "Goles vs xG", ["Jugador | xG | Goles", "Ramírez | 10 | 14", "Ortega | 12 | 12", "Mora | 7 | 9", "Pardo | 9 | 7", "Gil | 5 | 4"]);

  it("reads the header as axes, draws the goals = xG diagonal and computes r", () => {
    const s = scatter(v);
    expect([s.xLabel, s.yLabel]).toEqual(["xG", "Goles"]);
    expect(s.diagonal).toBe(true);
    expect(s.r).toBeGreaterThan(0.5);
    expect(renderVisual(v)).toContain("nx-sc-diag");
    expect(insightOf(v)).toContain("quien más supera su xG: Ramírez (+4)");
  });
});

describe("calendario", () => {
  it("never reads a kickoff time as a score", () => {
    const v = make("calendario", "Lo que viene", ["Dom 6 dic | Unión | Local | 18:00", "Mié 9 dic | Real | Visitante | 2-1", "Sáb 12 | Sur | Local | 8:30 p. m."]);
    const [a, b, c] = fixtures(v);
    expect(a).toMatchObject({ time: "18:00", outcome: null, result: "" });
    expect(b).toMatchObject({ time: null, outcome: "G", result: "2–1" });
    expect(c.time).toBe("8:30 p. m.");
    const html = renderVisual(v);
    expect(html).not.toContain("18–00");
    expect(html).toContain("nx-cal-time");
  });
});

describe("Lectura NEXUS on the classic visuals", () => {
  it("barras: gap to the leader", () => {
    expect(insightOf(make("barras", "Goleadores", ["Ramírez | 14", "Ortega | 12", "Mora | 9"]))).toBe("Ramírez le saca 2 a Ortega (un 17 % más). El promedio de los 3 es 11,7.");
  });

  it("comparativa: who wins more rows, and a per-game flip", () => {
    const text = insightOf(make("comparativa", "Ramírez vs Ortega", ["Partidos | 18 | 12", "Goles | 14 | 12", "Asistencias | 6 | 3", "Tarjetas | 2 | 5"]));
    expect(text).toContain("Ramírez gana 3 de 3 apartados");
    expect(text).toContain("por partido, goles cambia de dueño");
  });

  it("racha: points won and the current run", () => {
    expect(insightOf(make("racha", "Forma", ["Norte | G G E G G"]))).toBe("Norte sumó 13 de 15 puntos (87 %) y llega con 2 victorias seguidas.");
  });

  it("tabla: gap between first and second", () => {
    expect(insightOf(make("tabla", "Liga", ["Pos | Equipo | PJ | Pts", "1 | Norte | 18 | 40", "2 | Unión | 18 | 38", "3 | Sur | 18 | 33"]))).toBe("Norte le saca 2 a Unión. Del primero al 3.º hay 7.");
  });

  it("evolucion: trend and the overtake", () => {
    const text = insightOf(make("evolucion", "Goles", ["Temporada | Ramírez | Ortega", "2022 | 6 | 11", "2023 | 9 | 13", "2024 | 12 | 10", "2025 | 14 | 12"]));
    expect(text).toContain("Ramírez: 14 en 2025, +2 respecto a 2024 y su mejor registro de la serie.");
    expect(text).toContain("Ramírez pasó por delante de Ortega en 2024.");
  });

  it("flujo: comeback, decisive goal and the red card", () => {
    const text = insightOf(make("flujo", "Norte vs Sur", ["10' | Sur | Gol de Mora", "58' | Sur | Roja a Gil", "60' | Norte | Gol de Ramírez", "80' | Norte | Gol de Pardo"]));
    expect(text).toContain("Norte remontó");
    expect(text).toContain("el gol que decidió fue el del 80'");
    expect(text).toContain("tras la roja del 58', Norte marcó 2 y Sur, con diez, 0");
  });

  it("is rendered labelled, after the body", () => {
    const html = renderVisual(make("barras", "Goleadores", ["A | 3", "B | 2"]));
    expect(html).toMatch(/<p class="nx-insight"><span class="nx-insight-k">Lectura NEXUS<\/span>/);
  });
});

describe("AI prompt", () => {
  it("teaches the new kinds and their data rules", () => {
    const prompt = visualPromptSection();
    for (const kind of [":::xg", ":::percentiles", ":::probabilidad", ":::dispersion"]) expect(prompt).toContain(kind);
    expect(prompt).toContain("nunca se estiman");
  });
});
