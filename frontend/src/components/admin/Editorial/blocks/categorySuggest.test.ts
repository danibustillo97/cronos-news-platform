import { describe, expect, it } from "vitest";
import { suggestCategory } from "./categorySuggest";

const GROUPS = [
  { id: "d", name: "Deportes", categories: [{ id: "f", name: "Fútbol", slug: "futbol" }, { id: "b", name: "Baloncesto", slug: "baloncesto" }, { id: "c", name: "Ciclismo", slug: "ciclismo" }] },
  { id: "n", name: "Negocios", categories: [{ id: "m", name: "Mercados", slug: "mercados" }] },
];

describe("category suggestion", () => {
  it("a transfer rumour is football, never finance 'Mercados'", () => {
    const c = suggestCategory(GROUPS, { title: "Junior de Barranquilla: Char Junior habló sobre Duván Vergara", tags: ["Junior de Barranquilla", "Racing Club", "mercado de fichajes"], excerpt: "Posible fichaje del extremo." });
    expect(c?.id).toBe("f");
  });
  it("other sports and no signal", () => {
    expect(suggestCategory(GROUPS, { title: "Los Lakers ganan con 40 puntos y 8 triples" })?.id).toBe("b");
    expect(suggestCategory(GROUPS, { title: "Egan Bernal, segundo en la etapa reina" })?.id).toBe("c");
    expect(suggestCategory(GROUPS, { title: "Nuevo parque en la ciudad" })).toBeNull();
  });
});
