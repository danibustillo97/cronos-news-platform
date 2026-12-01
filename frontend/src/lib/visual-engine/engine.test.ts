// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  describeVisual, flow, listSpecs, parseVisual, renderVisual, shares, validateVisuals, visualFromSource, visualSource, validateTeamEntities, validateCompetitionEntities, playerNamesInVisual,
} from "./index";
import { enhanceVisuals } from "./interact";
import { TeamDirectory } from "./teams";
import { extractFromText, readStory, suggestVisuals } from "./intel";

const fence = (kind: string, title: string, rows: string[]) => visualSource(parseVisual(kind, title, rows)!);

describe("registry", () => {
  it("registers every kind with a purpose, columns and an example that parses", () => {
    const specs = listSpecs();
    expect(specs.map((s) => s.kind)).toEqual(expect.arrayContaining(["clave", "evolucion", "flujo", "campo", "distribucion"]));
    for (const s of specs) {
      expect(s.purpose.length).toBeGreaterThan(10);
      const v = parseVisual(s.kind, s.exampleTitle, s.example.map((r) => r.join(" | ")));
      expect(v, s.kind).not.toBeNull();
      expect(describeVisual(v!).length).toBeGreaterThan(3);
    }
  });
});

describe("provenance", () => {
  it("keeps oficial / fuente / cálculo through the round trip and shows it", () => {
    const off = parseVisual("cifras", "Contrato", ["5 | años", "Oficial: FC Barcelona"])!;
    expect(off.basis).toBe("oficial");
    expect(visualFromSource(visualSource(off))).toEqual(off);
    expect(renderVisual(off)).toContain("nx-prov-oficial");
    const calc = parseVisual("cifras", "", ["0,9 | goles por partido", "Cálculo: con datos de la Liga"])!;
    expect(calc.basis).toBe("calculo");
    expect(renderVisual(calc)).toContain("Cálculo NEXUS");
    const src = parseVisual("cifras", "", ["2 | goles", "Fuente: Opta"])!;
    expect(renderVisual(src)).toContain("Fuente</span>Opta");
  });

  it("flags visuals without provenance and a flow that contradicts the scoreboard", () => {
    const issues = validateVisuals([
      fence("marcador", "", ["Barcelona | 2", "Real Madrid | 1"]),
      fence("flujo", "Barcelona vs Real Madrid", ["10' | Barcelona | Gol de Raphinha", "50' | Real Madrid | Gol de Vinícius"]),
    ]);
    expect(issues.some((i) => /procedencia/.test(i.message))).toBe(true);
    expect(issues.find((i) => i.level === "error")?.message).toMatch(/1–1.*2–1/);
  });
});

describe("team comparison quality", () => {
  it("rejects team names repeated as values in a comparison instead of real metrics", () => {
    const source = fence("comparativa", "Colombia vs Japón", [
      "Partido anterior | Colombia | Japón",
      "Fuente: datos oficiales",
    ]);
    const issues = validateVisuals([source]);
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({
        level: "error",
        message: expect.stringContaining("repite los nombres de los equipos como valores"),
      }),
    ]));
  });

  it("keeps valid numeric team comparisons publishable", () => {
    const source = fence("comparativa", "Colombia vs Japón", [
      "Goles | 12 | 9",
      "Victorias | 4 | 3",
      "Fuente: datos oficiales",
    ]);
    expect(validateVisuals([source]).filter((issue) => issue.level === "error")).toHaveLength(0);
  });
});

describe("semantic quality gate", () => {
  it("blocks a scoreboard that assigns both sides to the same team", () => {
    const issues = validateVisuals([
      fence("marcador", "Colombia vs Japón", [
        "Colombia | 1",
        "Colombia | 2",
        "Oficial: Federación",
      ]),
    ]);
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({
        level: "error",
        message: expect.stringContaining("mismo equipo"),
      }),
    ]));
  });

  it("blocks a goal event attributed to a team outside the match", () => {
    const issues = validateVisuals([
      fence("flujo", "Colombia vs Japón", [
        "54' | Egipto | Gol de Daniel Tamer",
        "Fuente: acta del partido",
      ]),
    ]);
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({
        level: "error",
        message: expect.stringContaining("no coincide con el título"),
      }),
    ]));
  });

  it("does not compare the score of a different match against a match flow", () => {
    const issues = validateVisuals([
      fence("marcador", "Colombia vs Japón", ["Colombia | 2", "Japón | 1", "Oficial: Federación"]),
      fence("flujo", "Egipto vs Colombia", ["54' | Egipto | Gol de Daniel Tamer", "Fuente: acta del partido"]),
    ]);
    expect(issues.some((issue) => /Los goles listados dan/.test(issue.message))).toBe(false);
  });

  it("retains and blocks malformed head-to-head scores instead of silently dropping them", () => {
    const source = fence("historial", "Colombia vs Japón", [
      "01/12/2026 | Colombia | Amistoso",
      "Fuente: archivo de resultados",
    ]);
    const issues = validateVisuals([source]);
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({
        level: "error",
        message: expect.stringContaining("marcador con formato inválido"),
      }),
    ]));
  });

  it("accepts valid xG boundary values of 0 and 1", () => {
    const source = fence("xg", "Colombia vs Japón", [
      "12' | Colombia | 0",
      "27' | Japón | 1",
      "Fuente: proveedor de datos",
    ]);
    expect(validateVisuals([source]).some((issue) => /xG fuera de 0–1/.test(issue.message))).toBe(false);
  });
});

describe("sports entity resolution", () => {
  const directory = new TeamDirectory([
    { id: "1", name: "Colombia", short: "Colombia", abbr: "COL", location: "Colombia", logo: "", logoDark: "", color: null, alt: null, league: "fifa.world" },
    { id: "2", name: "Japan", short: "Japan", abbr: "JPN", location: "Japan", logo: "", logoDark: "", color: null, alt: null, league: "fifa.world" },
    { id: "3", name: "Egypt", short: "Egypt", abbr: "EGY", location: "Egypt", logo: "", logoDark: "", color: null, alt: null, league: "fifa.world" },
    { id: "4", name: "Atlético Junior", short: "Junior", abbr: "JUN", location: "Barranquilla", logo: "", logoDark: "", color: null, alt: null, league: "col.1" },
  ]);

  it("resolves club and national-team identities and catches a wrong scoreboard side", () => {
    const visual = parseVisual("marcador", "Colombia vs Japón", [
      "Egypt | 2",
      "Japan | 1",
      "Oficial: Federación",
    ])!;
    expect(validateTeamEntities(visual, directory)).toEqual(expect.arrayContaining([
      expect.objectContaining({ level: "error", message: expect.stringContaining("no corresponde al lado local") }),
    ]));
  });

  it("flags a goal attributed to a third national team using official IDs", () => {
    const visual = parseVisual("flujo", "Colombia vs Japón", [
      "54' | Egipto | Gol de jugador",
      "Fuente: acta oficial",
    ])!;
    expect(validateTeamEntities(visual, directory)).toEqual(expect.arrayContaining([
      expect.objectContaining({ level: "error", message: expect.stringContaining("no es ninguno de los dos equipos") }),
    ]));
  });

  it("recognizes player names only in player-profile visual kinds", () => {
    const ficha = parseVisual("ficha", "Luis Díaz", ["Club | Bayern Munich", "Goles | 5", "Fuente: proveedor"])!;
    expect(playerNamesInVisual(ficha)).toEqual(["Luis Díaz"]);
  });

  it("checks competition names against the reference list without silently accepting unknown labels", () => {
    const visual = parseVisual("historial", "Junior vs Colombia", [
      "01/12/2026 | 2-1 | Champions League",
      "Fuente: archivo",
    ])!;
    const issues = validateCompetitionEntities(visual, [
      { id: "uefa.champions", name: "Champions League", aliases: ["UEFA Champions League"] },
    ]);
    expect(issues).toHaveLength(0);
    const unknown = parseVisual("historial", "Junior vs Colombia", [
      "01/12/2026 | 2-1 | Torneo inventado",
      "Fuente: archivo",
    ])!;
    expect(validateCompetitionEntities(unknown, [{ id: "uefa.champions", name: "Champions League" }])).toEqual(
      expect.arrayContaining([expect.objectContaining({ level: "warn" })]),
    );
  });
});

describe("new kinds", () => {
  it("evolución: header row names the series, gaps stay gaps, text alternative published", () => {
    const v = parseVisual("evolucion", "Goles por temporada", ["Temporada | Haaland | Kane", "2021-22 | 22 | 17", "2022-23 | 36 |", "2023-24 | 27 | 36"])!;
    const html = renderVisual(v);
    expect(html).toContain('data-nx-series="1"');
    expect(html).toContain('<table class="nx-sr">');
    expect(html).toContain("<td>—</td>"); // Kane 2022-23 unknown: not invented
    expect(describeVisual(v)).toMatch(/Haaland: de 22 \(2021-22\) a 27 \(2023-24\), máximo 36 en 2022-23/);
    expect(parseVisual("evolucion", "", ["2024 | 3"])).toBeNull(); // one point is not a trend
  });

  it("flujo: sorts by minute, computes the running score, stoppage time", () => {
    const v = parseVisual("flujo", "Junior vs Nacional", ["90+3' | Junior | Gol de Bacca", "12' | Nacional | Gol de Cardona", "40' | Junior | Roja a Fulano"])!;
    const f = flow(v);
    expect(f.events.map((e) => e.minute)).toEqual(["12'", "40'", "90+3'"]);
    expect(f.final).toEqual([1, 1]);
    expect(f.events[0].score).toEqual([0, 1]);
    expect(f.events[1].type).toBe("roja");
    expect(renderVisual(v)).toContain("calculado a partir de los goles");
  });

  it("campo: refuses rows without real coordinates", () => {
    expect(parseVisual("campo", "", ["arriba | izquierda | Gol"])).toBeNull();
    expect(parseVisual("campo", "", ["120 | 40 | Gol"])).toBeNull();
    const v = parseVisual("campo", "Remates", ["88 | 46 | Gol, 12' | gol", "70 | 20 | Remate, 30'", "Fuente: Opta"])!;
    expect(renderVisual(v)).toContain("left:88%;top:46%");
  });

  it("distribución: computed shares", () => {
    const v = parseVisual("distribucion", "Cómo marcó sus 20 goles", ["Derecha | 10", "Izquierda | 5", "Cabeza | 5"])!;
    expect(shares(v).map((p) => Math.round(p.share))).toEqual([50, 25, 25]);
    expect(validateVisuals([visualSource(v)]).some((i) => /suman/.test(i.message))).toBe(false);
    const wrong = parseVisual("distribucion", "Sus 30 goles", ["Derecha | 10", "Izquierda | 5"])!;
    expect(validateVisuals([visualSource(wrong)]).some((i) => /suman 15/.test(i.message))).toBe(true);
  });
});

describe("editorial intelligence", () => {
  const story = (title: string, excerpt = "", paragraphs: string[] = []) => readStory({ title, excerpt, paragraphs });
  it("recognises the context of a story", () => {
    expect(story("Barcelona golea 4-0 al Sevilla y es líder").context).toBe("cronica");
    expect(story("Luis Díaz, baja tres semanas por lesión muscular").context).toBe("lesion");
    expect(story("El Barcelona negocia con el Bayern: el rumor que sacude el mercado").context).toBe("mercado");
    expect(story("Oficial: Junior ficha a su nuevo delantero").context).toBe("fichaje");
    expect(story("Polémica arbitral: el VAR anuló el gol del empate").context).toBe("polemica");
    expect(story("Haaland rompe el récord histórico de goles de la Premier").context).toBe("record");
    expect(story("Nuevo estadio en Bogotá").context).toBe("general");
  });

  it("extracts rows only from the text, and asks for data otherwise", () => {
    const paragraphs = [
      "El Barcelona 3-1 Real Madrid se decidió en la segunda parte con gol de Raphinha en el minuto 67.",
      "Raphinha suma 18 goles y 9 asistencias en 25 partidos esta temporada.",
    ];
    const ex = extractFromText(paragraphs);
    const board = ex.find((e) => e.kind === "marcador")!;
    expect(board.rows.slice(0, 2)).toEqual([["Barcelona", "3"], ["Real Madrid", "1"]]);
    expect(board.rows).toContainEqual(["67'", "Gol de Raphinha"]);
    expect(ex.find((e) => e.kind === "cifras")!.rows).toEqual([["18", "goles"], ["9", "asistencias"], ["25", "partidos esta temporada"]]);
    const { suggestions, read } = suggestVisuals({ title: "El Barcelona gana el clásico 3-1", excerpt: "", paragraphs }, ["clave"]);
    expect(read.context).toBe("cronica");
    expect(suggestions.find((s) => s.kind === "marcador")?.status).toBe("listo");
    expect(suggestions.find((s) => s.kind === "flujo")?.status).toBe("datos");
  });
});

describe("reader layer", () => {
  const mount = (html: string) => { const root = document.createElement("div"); root.innerHTML = html; document.body.appendChild(root); return root; };

  it("comparativa: per-game mode is calculated, reversible and marked", () => {
    const root = mount(renderVisual(parseVisual("comparativa", "Kane vs Haaland", ["Partidos | 20 | 10", "Goles | 20 | 15"])!));
    const stop = enhanceVisuals(root);
    const fig = root.querySelector("figure")!;
    expect(fig.querySelector<HTMLElement>(".nx-ctl")!.hidden).toBe(false);
    fig.querySelector<HTMLButtonElement>('[data-nx-mode="pp"]')!.click();
    const goals = fig.querySelectorAll(".nx-cmp-row")[1];
    expect(goals.querySelector(".nx-cmp-a")!.textContent).toBe("1");
    expect(goals.querySelector(".nx-cmp-b")!.textContent).toBe("1,5");
    expect(goals.classList.contains("nx-win-b")).toBe(true);
    expect(fig.classList.contains("nx-calc")).toBe(true);
    fig.querySelector<HTMLButtonElement>('[data-nx-mode="total"]')!.click();
    expect(goals.querySelector(".nx-cmp-a")!.textContent).toBe("20");
    stop();
  });

  it("tabla: sorts with CSS order, never moving nodes", () => {
    const root = mount(renderVisual(parseVisual("tabla", "Liga", ["Pos | Equipo | Pts", "1 | A | 40", "2 | B | 45"])!));
    enhanceVisuals(root);
    const rows = root.querySelectorAll<HTMLElement>(".nx-tb-row:not(.nx-tb-head)");
    root.querySelectorAll<HTMLElement>(".nx-tb-head span")[2].click();
    expect(rows[1].style.order).toBe("1"); // 45 first (descending)
    expect(root.querySelectorAll(".nx-tb-row:not(.nx-tb-head)")[0]).toBe(rows[0]); // DOM order untouched
  });

  it("flujo: tapping an event shows the score at that moment", () => {
    const root = mount(renderVisual(parseVisual("flujo", "A vs B", ["10' | A | Gol de X", "80' | B | Gol de Y"])!));
    enhanceVisuals(root);
    root.querySelector<HTMLElement>('.nx-fl-ev[data-nx-i="0"]')!.click();
    const visible = [...root.querySelectorAll<HTMLElement>(".nx-fl-state")].filter((s) => !s.hidden);
    expect(visible).toHaveLength(1);
    expect(visible[0].textContent).toContain("1–0");
  });
});
