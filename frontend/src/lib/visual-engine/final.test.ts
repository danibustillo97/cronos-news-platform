import { describe, expect, it } from "vitest";
import { parseVisual, renderVisual, itinerary, parseWhen, clock12, stadium, insightOf } from "./index";
import { readStory, GRAMMAR } from "./intel";

describe("final story context", () => {
  it("a final is its own story type, with itinerary, venue and last duels first", () => {
    expect(readStory({ title: "Real Cartagena y Jaguares definen la gran final del ascenso", excerpt: "", paragraphs: [] }).context).toBe("final");
    expect(GRAMMAR.final.slice(0, 3).map((g) => g.kind)).toEqual(["itinerario", "estadio", "historial"]);
  });
});

describe("itinerario", () => {
  it("reads dates the way editors write them, in Colombian time", () => {
    expect(parseWhen("2026-12-03 19:30")).toMatchObject({ day: 3, month: 12, year: 2026, hour: 19, minute: 30 });
    expect(parseWhen("3 de diciembre de 2026, 7:30 p. m.")).toMatchObject({ day: 3, month: 12, hour: 19, minute: 30 });
    expect(parseWhen("07/12/2026 15:30")).toMatchObject({ day: 7, month: 12, hour: 15 });
    expect(parseWhen("sin fecha")).toBeNull();
    expect(clock12(19, 30)).toBe("7:30 p. m.");
  });

  it("renders clocks, a countdown target and the gap between legs", () => {
    const v = parseVisual("itinerario", "Final", ["Ida | 2026-12-03 19:30 | Estadio A", "Vuelta | 2026-12-07 15:30 | Estadio B", "Fuente: Dimayor"])!;
    const [ida] = itinerary(v);
    expect(ida.at).toBe(Date.UTC(2026, 11, 4, 0, 30)); // 19:30 in Colombia = 00:30 UTC next day
    const html = renderVisual(v);
    expect(html).toContain("nx-it-clock");
    expect(html).toContain("data-nx-kickoffs");
    expect(insightOf(v)).toContain("4 días");
  });
});

describe("estadio", () => {
  it("reads the venue facts and the expected occupancy", () => {
    const v = parseVisual("estadio", "Estadio Jaime Morón", ["Ciudad | Cartagena", "Capacidad | 16.068", "Asistencia | 15.000", "Altitud | 2 m", "Fuente: club"])!;
    const f = stadium(v);
    expect(f.city).toBe("Cartagena");
    expect(f.capacity?.n).toBe(16068);
    expect(insightOf(v)).toContain("93 %");
    expect(renderVisual(v)).toContain("nx-st-svg");
  });
});
