// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fromMarkdown } from "./markdown";
import { articleCharts, reelRender } from "./reel";
import { buildStoryReel, classifyStory, describeChart, moodForStory, pickCharts, platformCaptions, reelSrt, type StoryInput } from "./reelStory";
import { reelDurations, slideImageUrl } from "../capsules/reelVideo";

function story(title: string, excerpt: string, body: string[], tags: string[] = []): StoryInput {
  return { title, excerpt, blocks: fromMarkdown(body.join("\n"), []).blocks, tags };
}

const RESULT = story(
  "Millonarios vence 2-1 a Santa Fe y es líder de la Liga BetPlay",
  "El equipo azul ganó el clásico en El Campín con gol de Ruiz al minuto 88.",
  [
    "Millonarios venció 2-1 a Santa Fe en El Campín, según confirmó el club.", "",
    ":::clave Lo que debes saber", "Ganó el clásico", "Es líder", ":::", "",
    ":::marcador Clásico capitalino", "Millonarios | 2", "Santa Fe | 1", "23' | Gol de Castro", "88' | Gol de Ruiz", ":::", "",
    ":::destacado", "45 | puntos: la mejor campaña del club en una década", ":::", "",
    ":::cronologia Camino", "Agosto | Arranque", "Octubre | Racha", ":::", "",
    ":::comparativa Millonarios vs Santa Fe", "Puntos | 45 | 42", ":::", "",
    "## Qué viene", "", "El domingo visita a Junior en Barranquilla. Será la final del grupo.", "",
    "Con este resultado, Millonarios depende de sí mismo para llegar a la final.",
  ],
  ["Millonarios", "Santa Fe", "Liga BetPlay"],
);

describe("reel story intelligence", () => {
  it("classifies stories from their words and charts", () => {
    expect(classifyStory(RESULT)).toBe("resultado");
    expect(classifyStory(story("Luis Díaz, baja por lesión en el ligamento", "", ["Texto."]))).toBe("lesion");
    expect(classifyStory(story("Junior confirma el fichaje de su nuevo delantero", "", ["Texto."]))).toBe("fichaje");
    expect(classifyStory(story("Polémica por el VAR en Medellín", "", ["Texto."]))).toBe("polemica");
    expect(classifyStory(story("América vs Cali: hora y dónde ver el partido", "", ["Texto."]))).toBe("previa");
    expect(classifyStory(story("Así llegan América y Cali", "", [":::racha Últimos", "América | G G E", ":::"]))).toBe("previa");
    expect(classifyStory(story("Los números de Haaland", "", ["Texto.", "", ":::barras Goles", "Haaland | 27", "Kane | 24", ":::"]))).toBe("analisis");
    expect(classifyStory(story("Nuevo estadio en Bogotá", "", ["Se presentó el proyecto."]))).toBe("general");
  });

  it("picks only the charts that tell this kind of story, best first, max 3", () => {
    const charts = articleCharts(RESULT.blocks);
    const picked = pickCharts("resultado", charts);
    expect(picked.map((c) => c.split("\n")[0])).toEqual([":::marcador Clásico capitalino", ":::destacado", ":::comparativa Millonarios vs Santa Fe"]);
    expect(pickCharts("polemica", charts)[0]).toMatch(/^:::cronologia/);
    // Only a key-points box: used as last resort.
    expect(pickCharts("resultado", [":::clave X\nUno\n:::"])).toEqual([":::clave X\nUno\n:::"]);
    expect(pickCharts("resultado", [])).toEqual([]);
  });

  it("writes beats from the article, never repeating the headline, and closes with a question", () => {
    const reel = buildStoryReel(RESULT);
    expect(reel.type).toBe("resultado");
    expect(reel.slides.map((s) => s.beat)).toEqual(["gancho", "contexto", "desarrollo", "dato", "desarrollo", "comparacion", "impacto", "cierre"]);
    expect(reel.slides[0].text).toBe("45 puntos"); // strongest number from the destacado chart
    expect(reel.slides[0].text).not.toBe(RESULT.title);
    expect(reel.slides[1].text).toBe("El equipo azul ganó el clásico en El Campín con gol de Ruiz al minuto 88.");
    // The chart is introduced by the sentence that sets it up in the article.
    expect(reel.slides[2].text).toBe("Millonarios venció 2-1 a Santa Fe en El Campín, según confirmó el club.");
    expect(reel.slides[3].chart).toMatch(/^:::marcador/);
    expect(reel.slides[6].text).toBe("Con este resultado, Millonarios depende de sí mismo para llegar a la final.");
    expect(reel.slides[7].text).toMatch(/\?/);
    // Every text slide except the closing question comes from the article.
    const source = `${RESULT.title} ${RESULT.excerpt} ${JSON.stringify(RESULT.blocks)}`;
    for (const s of reel.slides.slice(0, -1)) if (s.text) expect(source).toContain(s.text.split(" ")[0]);
  });

  it("adapts when material is missing: no charts, no impact sentence -> shorter reel, no invented data", () => {
    const thin = story("Nuevo estadio en Bogotá", "El distrito presentó el proyecto este lunes.", ["El distrito presentó el proyecto este lunes en rueda de prensa."]);
    const reel = buildStoryReel(thin);
    // Short headline: the hook can only be the headline itself; no data beat, no impact beat.
    expect(reel.slides).toEqual([
      { text: "Nuevo estadio en Bogotá", beat: "gancho" },
      { text: "El distrito presentó el proyecto este lunes.", beat: "contexto" },
      { text: "¿A favor o en contra? Te leemos en comentarios", beat: "cierre" },
    ]);
  });

  it("chart slides read their data in subtitles; SRT timings follow the video", () => {
    const charts = articleCharts(RESULT.blocks);
    expect(describeChart(charts.find((c) => c.startsWith(":::marcador"))!)).toBe("Millonarios 2, Santa Fe 1.");
    const slides = [{ text: "Gancho" }, { text: "", chart: charts[1] }, { text: "Cierre?" }];
    const srt = reelSrt(slides, [3, 5.5, 3]);
    expect(srt).toBe("1\n00:00:00,000 --> 00:00:03,000\nGancho\n\n2\n00:00:03,000 --> 00:00:08,500\nMillonarios 2, Santa Fe 1.\n\n3\n00:00:08,500 --> 00:00:11,500\nCierre?\n");
  });

  it("per-platform captions use only the story's tags + brand hashtags", () => {
    const c = platformCaptions(RESULT, "resultado");
    expect(c.tiktok.length).toBeLessThanOrEqual(150);
    expect(c.tiktok).toContain("#Millonarios #SantaFe #LigaBetPlay #NexusNews");
    expect(c.instagram).toContain("enlace en la bio");
    expect(c.youtube.startsWith(RESULT.title.slice(0, 40))).toBe(true);
    expect(c.youtube).toContain("#Shorts");
    const allTags = `${c.tiktok} ${c.instagram} ${c.youtube}`.match(/#\w+/g) ?? [];
    expect(new Set(allTags)).toEqual(new Set(["#Millonarios", "#SantaFe", "#LigaBetPlay", "#NexusNews", "#Shorts"]));
  });

  it("music mood follows the story type", () => {
    expect(moodForStory("resultado", RESULT)).toBe("epica");
    expect(moodForStory("lesion", RESULT)).toBe("drama");
    expect(moodForStory("previa", RESULT)).toBe("tension");
    expect(moodForStory("analisis", RESULT)).toBe("noticia");
  });

  it("slide overrides: chosen photo, brand background, fixed seconds and the type chip reach the renderer", () => {
    const render = reelRender({
      slides: [{ text: "Gancho" }, { text: "Con foto", image: "https://cdn/b.jpg", seconds: 4 }, { text: "Sin foto", image: null }],
      caption: "",
    }, ["https://cdn/a.jpg", "https://cdn/b.jpg"], null, "Resultado");
    expect(render.chip).toBe("RESULTADO");
    expect(render.slides.map((s) => s.image)).toEqual(["https://cdn/a.jpg", "https://cdn/b.jpg", null]);
    expect(reelDurations(render)[1]).toBe(4);
    expect(new URL(slideImageUrl(render, 0), "https://x.test").searchParams.get("chip")).toBe("RESULTADO");
  });
});
