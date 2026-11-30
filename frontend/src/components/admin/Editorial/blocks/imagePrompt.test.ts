// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseHtml } from "./blockModel";
import { buildImagePrompt, detectColors, detectScene, overlayFromTitle, splitBrief } from "./imagePrompt";

const base = { excerpt: "", blocks: parseHtml("<p>Texto.</p>"), tags: [], category: "Fútbol" };

describe("image prompt", () => {
  it("picks the scene from the headline", () => {
    expect(detectScene("Junior confirma su primer fichaje para 2027")).toBe("transfer");
    expect(detectScene("Luis Díaz, baja por lesión en el ligamento")).toBe("injury");
    expect(detectScene("FCF publica audios del VAR del Once Caldas - Nacional")).toBe("referee");
    expect(detectScene("Paisas es tricampeón y levanta la copa")).toBe("trophy");
    expect(detectScene("Millonarios vence 2-1 a Santa Fe en el clásico")).toBe("match");
    expect(detectScene("América vs. Cali: hora y dónde ver el partido")).toBe("preview");
    expect(detectScene("Una noticia sin pistas")).toBe("generic");
  });

  it("uses kit colours in order of appearance, never crests", () => {
    expect(detectColors("Millonarios vence a Santa Fe").es).toEqual(["azul y blanco", "rojo y blanco"]);
    expect(detectColors("Independiente Medellín recibe al DIM").es).toEqual(["rojo y azul"]);
    expect(detectColors("El Inter de Milán y la Juventus").en).toEqual(["black and blue stripes", "black and white stripes"]);
  });

  it("ChatGPT prompt: Spanish, 3:2, headline on the image, editorial safety rules, disclosed caption", () => {
    const p = buildImagePrompt({ ...base, title: "Millonarios vence 2-1 a Santa Fe en el clásico" }, "chatgpt");
    expect(p.scene).toBe("match");
    expect(p.overlay).toBe("MILLONARIOS VENCE 2-1 A SANTA FE");
    for (const piece of ["3:2, 1536×1024", "azul y blanco contra rojo y blanco", "Rostros reconocibles", "Escudos, logos", "«MILLONARIOS VENCE 2-1 A SANTA FE»", "#FACC15"]) {
      expect(p.prompt).toContain(piece);
    }
    expect(p.caption).toBe("Imagen ilustrativa generada con IA");
    expect(p.alt).toBeTruthy();
  });

  it("Midjourney prompt: English with aspect ratio and negatives", () => {
    const p = buildImagePrompt({ ...base, title: "Junior confirma su primer fichaje" }, "midjourney");
    expect(p.prompt).toMatch(/^cinematic editorial sports poster, a brand-new football jersey/);
    expect(p.prompt).toContain("--ar 3:2");
    expect(p.prompt).toContain("--no text, letters, logos");
  });

  it("body images follow the draft's own suggestion", () => {
    const p = buildImagePrompt({ ...base, title: "Millonarios gana", suggestion: "hinchas celebrando en la tribuna", purpose: "body" }, "chatgpt");
    expect(p.scene).toBe("fans");
    expect(p.prompt).toContain("para el CUERPO");
    expect(p.prompt).toContain("Hinchas celebrando en la tribuna");
  });

  it("AI brief 'escena | TEXTO' drives scene, alt and the words on the image", () => {
    expect(splitBrief("hinchas con bengalas | LA NOCHE AZUL")).toEqual({ scene: "hinchas con bengalas", text: "LA NOCHE AZUL" });
    const p = buildImagePrompt({ ...base, title: "Millonarios gana", suggestion: "hinchas con bengalas en la tribuna | LA NOCHE AZUL", purpose: "body" }, "chatgpt");
    expect(p.scene).toBe("fans");
    expect(p.overlay).toBe("LA NOCHE AZUL");
    expect(p.alt).toBe("Hinchas con bengalas en la tribuna");
  });

  it("cover text from the AI answer wins over the headline", () => {
    const p = buildImagePrompt({ ...base, title: "Junior confirma su primer fichaje", coverScene: "camiseta nueva bajo los flashes", overlay: "BOMBAZO EN BARRANQUILLA" }, "chatgpt");
    expect(p.prompt).toContain("«BOMBAZO EN BARRANQUILLA»");
    expect(p.prompt).toContain("Camiseta nueva bajo los flashes");
  });

  it("headline overlay: first clause, max 6 words, no dangling connector", () => {
    expect(overlayFromTitle("Luis Díaz, baja por lesión")).toBe("LUIS DÍAZ");
    expect(overlayFromTitle("Real Madrid y Barcelona empatan en el clásico de la Liga")).toBe("REAL MADRID Y BARCELONA EMPATAN");
  });
});
