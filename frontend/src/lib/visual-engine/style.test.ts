import { describe, expect, it } from "vitest";
import { articleStyle, paragraphsOfHtml, teamTones } from "./style";
import { storyRecipe, visualPromptSection } from "./prompt";

describe("article visual identity", () => {
  it("dresses a match in the colours of its teams, in headline order", () => {
    const s = articleStyle({ title: "Millonarios venció 2-1 a Atlético Nacional en El Campín" });
    expect(s.tones).toEqual(["azul", "verde"]);
    expect(s.fromTeams).toBe(true);
    expect(s.vars["--nx-art-a"]).toBe("#2563eb");
  });

  it("keeps side B apart from side A when both teams share a colour", () => {
    const s = articleStyle({ title: "Liverpool gana 3-0 al Arsenal" });
    expect(s.tones[0]).toBe("rojo");
    expect(s.tones[1]).not.toBe("rojo");
  });

  it("does not take 'Copa América' or a generic 'nacional' for a club", () => {
    expect(teamTones("La Copa America y el torneo nacional")).toEqual([]);
  });

  it("is deterministic and varies between stories", () => {
    const a = articleStyle({ title: "Así llega el Junior a la final" });
    expect(articleStyle({ title: "Así llega el Junior a la final" })).toEqual(a);
    const titles = ["Récord histórico de goles en la liga", "Nuevo récord de asistencias en la Champions", "El récord que nadie esperaba", "Otro récord para la historia del club", "Un récord de taquilla en el estadio"];
    expect(new Set(titles.map((t) => articleStyle({ title: t }).skin)).size).toBeGreaterThan(1);
  });

  it("uses the story type when no team is named", () => {
    const s = articleStyle({ title: "Parte médico: rotura de ligamento y seis meses de baja" });
    expect(s.context).toBe("lesion");
    expect(["rojo", "naranja"]).toContain(s.tones[0]);
  });

  it("reads only article paragraphs, not the text inside visuals", () => {
    expect(paragraphsOfHtml('<p>Uno</p><figure><p class="nx-insight">x</p></figure><p>Dos <b>tres</b></p>')).toEqual(["Uno", "Dos tres"]);
  });
});

describe("story recipe in the AI prompt", () => {
  it("opens each story type with its own visual", () => {
    expect(storyRecipe("cronica")).toContain("Abre con :::marcador");
    expect(storyRecipe("fichaje")).toContain("Abre con :::ficha");
    expect(storyRecipe("clasificacion")).toContain("Abre con :::tabla");
    // Seeded by the headline: same story, same recipe; different previas get different openers and angles.
    const heads = ["Millonarios vs Nacional: así llegan", "América recibe a Cali en el Pascual", "Junior visita a Santa Fe", "Pereira y Tolima, duelo de líderes", "Once Caldas contra Medellín"];
    expect(storyRecipe("previa", heads[0])).toBe(storyRecipe("previa", heads[0]));
    const openers = new Set(heads.map((h) => storyRecipe("previa", h).match(/Abre con :::(\w+)/)![1]));
    expect(openers.size).toBeGreaterThan(1);
    expect(storyRecipe("previa", heads[0])).toContain("ÁNGULO DE ESTA PIEZA");
  });

  it("no longer forces the same summary visuals on every story", () => {
    const p = visualPromptSection("Opta", "cronica");
    expect(p).not.toContain("Justo después del primer párrafo va un :::clave");
    expect(p).toContain("Como máximo UNO de :::clave, :::cifras y :::destacado");
    expect(p).toContain("ESTA NOTICIA PARECE: CRÓNICA DE PARTIDO");
  });
});

import { readStory } from "./intel";

describe("story reading", () => {
  it("a director talking about a possible signing is transfer news, not a quotes piece", () => {
    const r = readStory({
      title: "Junior de Barranquilla: Char Junior habló sobre Duván Vergara",
      excerpt: "El dirigente rojiblanco se refirió a la posibilidad de incorporar al extremo colombiano y explicó qué conoce sobre las conversaciones por el jugador.",
      paragraphs: ["Alejandro Char Junior habló sobre el posible fichaje durante la presentación de los abonos.", "«Desconozco qué posibilidades reales existen de que se concrete su llegada». No es un anuncio oficial."],
    });
    expect(r.context).toBe("mercado");
    // Pure statements with no transfer still read as declaraciones.
    expect(readStory({ title: "Bava habló tras la derrota: «Nos faltó intensidad»", excerpt: "", paragraphs: [] }).context).not.toBe("mercado");
  });
});
