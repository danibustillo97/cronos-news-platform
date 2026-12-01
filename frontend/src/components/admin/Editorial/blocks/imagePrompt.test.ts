// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseHtml } from "./blockModel";
import { buildImagePrompt, buildReelBackgroundsPrompt, detectColors, detectScene, overlayFromTitle, splitBrief, storyFacts } from "./imagePrompt";

const base = { excerpt: "", blocks: parseHtml("<p>Texto.</p>"), tags: [], category: "Fútbol" };

describe("story facts", () => {
  it("reads the story type from the headline", () => {
    expect(detectScene("Junior confirma su primer fichaje para 2027")).toBe("fichaje");
    expect(detectScene("Luis Díaz, baja por lesión en el ligamento")).toBe("lesion");
    expect(detectScene("Millonarios vence 2-1 a Santa Fe en el clásico")).toBe("cronica");
  });

  it("collects teams, competition, venue, score and the moment", () => {
    const f = storyFacts({ ...base, title: "Millonarios remonta 2-1 a Santa Fe en el clásico de El Campín por la Liga BetPlay", blocks: parseHtml("<p>Bajo la lluvia.</p>") });
    expect(f.teams.map((t) => t.kitEs)).toEqual(["azul y blanco", "rojo y blanco"]);
    expect(f.competition?.es).toBe("la Liga BetPlay de Colombia");
    expect(f.venue).toBe("el estadio El Campín de Bogotá");
    expect(f.score).toBe("2-1");
    expect(f.comeback && f.derby && f.rain).toBe(true);
  });

  it("uses the official colours from the team directory when given", () => {
    const f = storyFacts({ ...base, title: "Millonarios gana", teams: [{ name: "Millonarios", colors: ["#0202db", "#ffffff"] }] });
    expect(f.teams[0].kitEs).toContain("#0202DB");
  });

  it("kit colours by name, in order of appearance", () => {
    expect(detectColors("Millonarios vence a Santa Fe").es).toEqual(["azul y blanco", "rojo y blanco"]);
    expect(detectColors("El Inter de Milán y la Juventus").en).toEqual(["black and blue stripes", "black and white stripes"]);
  });
});

describe("image prompt", () => {
  it("ChatGPT: the story's facts, real photo, NO text or logos (NEXUS adds the real ones), no real faces", () => {
    const p = buildImagePrompt({ ...base, title: "Millonarios vence 2-1 a Santa Fe en El Campín" }, "chatgpt");
    for (const piece of ["Millonarios (camisetas azul y blanco) contra", "Resultado: 2-1", "El Campín", "Fotografía REAL", "SIN NINGÚN TEXTO", "escudos oficiales encima", "Ninguna persona real reconocible", "1536×1024"]) {
      expect(p.prompt).toContain(piece);
    }
    expect(p.overlay).toBe("MILLONARIOS VENCE 2-1 A SANTA FE");
    expect(p.caption).toBe("Imagen ilustrativa generada con IA");
  });

  it("varies the shot between stories of the same type", () => {
    const titles = ["Nacional gana 3-0 al Cali", "Junior golea 4-1 al Tolima", "América vence 1-0 al Pereira", "Medellín gana 2-0 al Once Caldas", "Santa Fe golea 3-1 al Bucaramanga"];
    const shots = new Set(titles.map((t) => buildImagePrompt({ ...base, title: t }, "chatgpt").prompt.split("ESCENA")[1].split("CÁMARA")[0]));
    expect(shots.size).toBeGreaterThan(1);
  });

  it("reel format: vertical 9:16 and keeps the app-interface zones calm", () => {
    const p = buildImagePrompt({ ...base, title: "Millonarios gana", purpose: "reel" }, "chatgpt");
    expect(p.prompt).toContain("Vertical 9:16, 1024×1536");
    expect(p.prompt).toContain("botones de TikTok");
  });

  it("Midjourney: English, aspect ratio, negatives for text/logos/faces/CGI", () => {
    const p = buildImagePrompt({ ...base, title: "Junior confirma su primer fichaje" }, "midjourney");
    expect(p.prompt).toMatch(/^editorial sports photograph, /);
    expect(p.prompt).toContain("--ar 3:2");
    expect(p.prompt).toContain("--no text, letters, numbers");
    expect(p.prompt).toContain("3d render");
  });

  it("the draft's own brief drives body images", () => {
    expect(splitBrief("hinchas con bengalas | LA NOCHE AZUL")).toEqual({ scene: "hinchas con bengalas", text: "LA NOCHE AZUL" });
    const p = buildImagePrompt({ ...base, title: "Millonarios gana", suggestion: "hinchas con bengalas en la tribuna | LA NOCHE AZUL", purpose: "body" }, "chatgpt");
    expect(p.prompt).toContain("Hinchas con bengalas en la tribuna");
    expect(p.overlay).toBe("LA NOCHE AZUL");
    expect(p.alt).toBe("Hinchas con bengalas en la tribuna");
  });

  it("headline overlay: first clause, max 6 words, no dangling connector", () => {
    expect(overlayFromTitle("Luis Díaz, baja por lesión")).toBe("LUIS DÍAZ");
    expect(overlayFromTitle("Real Madrid y Barcelona empatan en el clásico de la Liga")).toBe("REAL MADRID Y BARCELONA EMPATAN");
  });
});

describe("reel backgrounds", () => {
  it("one consistent series, one image per text scene, in order", () => {
    const p = buildReelBackgroundsPrompt({ ...base, title: "Millonarios vence 2-1 a Santa Fe" }, [
      { text: "El clásico se decidió en el minuto 90", role: "gancho" },
      { text: "Santa Fe había empatado de penal", role: "texto" },
      { text: "¿Quién gana la vuelta?", role: "cierre" },
    ], "chatgpt");
    expect(p).toContain("Vas a generar 3 fotografías verticales");
    expect(p).toContain("ESTILO COMÚN A TODA LA SERIE");
    expect(p).toMatch(/1\. \(la primera.*«El clásico se decidió en el minuto 90»/);
    expect(p).toContain("3. (cierre");
    expect(p).toContain("SIN NINGÚN TEXTO");
  });
});
