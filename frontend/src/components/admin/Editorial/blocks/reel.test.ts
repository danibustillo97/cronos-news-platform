// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { serialize } from "./blockModel";
import { fromMarkdown } from "./markdown";
import { articleCharts, buildArticleReel, reelRender } from "./reel";
import { slideImageUrl } from "../capsules/reelVideo";

const answer = [
  "# Millonarios vence a Santa Fe y es líder",
  "", "**Entradilla:** Ganó 2-1 el clásico en El Campín. Llega líder.", "",
  "Millonarios venció 2-1 a Santa Fe.", "",
  ":::clave Lo que debes saber", "Ganó el clásico", "Es líder", ":::", "",
  ":::marcador Clásico", "Millonarios | 2", "Santa Fe | 1", ":::", "",
  ":::comparativa Millonarios vs Santa Fe", "Puntos | 45 | 42", ":::", "",
  "## Qué viene", "", "El domingo visita a Junior en Barranquilla. Será la final.",
].join("\n");

describe("story reel", () => {
  it("built from the article: hook, lead, the charts as slides (data first), sections, CTA", () => {
    const { blocks } = fromMarkdown(answer, []);
    const charts = articleCharts(blocks);
    expect(charts).toHaveLength(3);
    const reel = buildArticleReel("Millonarios vence a Santa Fe y es líder", "Ganó 2-1 el clásico en El Campín. Llega líder.", blocks, ["Millonarios", "Liga BetPlay"]);
    expect(reel.slides).toEqual([
      { text: "Millonarios vence a Santa Fe y es líder" },
      { text: "Ganó 2-1 el clásico en El Campín." },
      { text: "", chart: charts[1] }, // marcador
      { text: "", chart: charts[2] }, // comparativa
      { text: "", chart: charts[0] }, // clave goes last
      { text: "El domingo visita a Junior en Barranquilla." },
      { text: "¿Tú qué opinas? Lee la nota completa en nexusnews.info" },
    ]);
    expect(reel.caption).toContain("#Millonarios #LigaBetPlay #NexusNews");
    expect(serialize(blocks)).toContain("nx-marcador");
  });

  it("renders text slides over the story's photos (https only) and chart slides on the brand background", () => {
    const render = reelRender({ slides: [{ text: "Gancho" }, { text: "", chart: ":::destacado\n45 | puntos\n:::" }, { text: "Dos" }, { text: "Tres" }], caption: "" },
      ["https://cdn/a.jpg", "http://inseguro/b.jpg", "https://cdn/c.jpg"]);
    expect(render.kind).toBe("noticia");
    expect(render.title).toBe("Gancho");
    expect(render.sponsor).toBeNull();
    expect(render.slides).toEqual([
      { text: "", image: "https://cdn/a.jpg" },
      { text: "", image: null, chart: ":::destacado\n45 | puntos\n:::" },
      { text: "Dos", image: "https://cdn/c.jpg" },
      { text: "Tres", image: "https://cdn/a.jpg" },
    ]);
    const url = new URL(slideImageUrl(render, 1), "https://x.test");
    expect(url.searchParams.get("chart")).toBe(":::destacado\n45 | puntos\n:::");
    expect(url.searchParams.get("image")).toBeNull();
  });

  it("sponsor badge: logo wins over the name; empty sponsor is no sponsor", () => {
    const withLogo = reelRender({ slides: [{ text: "A" }], caption: "" }, [], { name: "Postobón", logo: "https://cdn/logo.png" });
    const url = new URL(slideImageUrl(withLogo, 0), "https://x.test");
    expect(url.searchParams.get("spl")).toBe("https://cdn/logo.png");
    expect(url.searchParams.get("sp")).toBeNull();
    const byName = new URL(slideImageUrl(reelRender({ slides: [{ text: "A" }], caption: "" }, [], { name: " Postobón ", logo: null }), 0), "https://x.test");
    expect(byName.searchParams.get("sp")).toBe("Postobón");
    expect(reelRender({ slides: [{ text: "A" }], caption: "" }, [], { name: "  ", logo: null }).sponsor).toBeNull();
  });
});
