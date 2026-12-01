// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { formTokens, numberOf, parseVisual, renderVisual, visualFromSource, visualSource } from "./visuals";

describe("native visuals", () => {
  it("reads numbers the way sports copy writes them", () => {
    expect(numberOf("27")).toBe(27);
    expect(numberOf("1,08")).toBe(1.08);
    expect(numberOf("45 %")).toBe(45);
    expect(numberOf("€120 M")).toBe(120);
    expect(numberOf("1.200")).toBe(1200);
    expect(numberOf("—")).toBeNull();
  });

  it("comparativa: fewer goals against wins the row", () => {
    const v = parseVisual("comparativa", "Millonarios vs Santa Fe", ["Goles en contra | 18 | 25", "Puntos | 40 | 44"])!;
    const html = renderVisual(v);
    const rows = html.split('class="nx-cmp-row').slice(1);
    expect(rows[0]).toMatch(/^ nx-win-a/); // 18 < 25 conceded: Millonarios better
    expect(rows[1]).toMatch(/^ nx-win-b/); // 44 > 40 points: Santa Fe better
  });

  it("escapes text and rejects rows without values", () => {
    expect(parseVisual("barras", "x", ["solo texto"])).toBeNull();
    const html = renderVisual(parseVisual("cifras", "", ["10 | <script>alert(1)</script>"])!);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("native visuals: broadcast kinds", () => {
  it("marcador: two teams, goal events, winner highlighted", () => {
    const v = parseVisual("marcador", "Clásico", ["Millonarios | 2", "Santa Fe | 1", "23' | Gol de Castro"])!;
    const html = renderVisual(v);
    expect(html).toContain('class="nx-sb-team nx-sb-win"><span class="nx-sb-name">Millonarios');
    expect(html).toContain('<span class="nx-sb-min">23&#39;</span>'.replace("&#39;", "'"));
    expect(parseVisual("marcador", "", ["Solo | texto"])).toBeNull();
  });

  it("racha: Spanish and English letters", () => {
    expect(formTokens("G G E P G")).toEqual(["G", "G", "E", "P", "G"]);
    expect(formTokens("V-E-D")).toEqual(["G", "E", "P"]);
    expect(formTokens("WDLWW")).toEqual(["G", "E", "P", "G", "G"]);
  });

  it("porcentaje: donut value clamped, tabla: header row + leader highlighted, destacado: one hero number", () => {
    expect(renderVisual(parseVisual("dona", "", ["Posesión | 58"])!)).toContain("--v:58");
    expect(renderVisual(parseVisual("porcentaje", "", ["Raro | 140"])!)).toContain("--v:100");
    const table = renderVisual(parseVisual("tabla", "Liga", ["Pos | Equipo | Pts", "1 | Millonarios | 45", "2 | Junior | 40"])!);
    expect(table).toContain("nx-tb-head");
    expect(table).toContain('nx-tb-row nx-tb-first');
    expect(renderVisual(parseVisual("tabla", "", ["Millonarios | 45", "Junior | 40"])!)).toContain("<span>1</span><span>Millonarios</span>");
    const hero = parseVisual("destacado", "", ["45 | puntos", "otra | fila"])!;
    expect(hero.rows).toHaveLength(1);
  });

  it("source round trip", () => {
    const v = parseVisual("comparativa", "A vs B", ["Puntos | 1 | 2"])!;
    expect(visualFromSource(visualSource(v))).toEqual(v);
  });
});
