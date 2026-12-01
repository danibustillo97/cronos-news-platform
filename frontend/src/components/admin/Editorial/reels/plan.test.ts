import { describe, expect, it } from "vitest";
import { buildPlan, chartNarration, cuts, phrases, planSrt, sceneAt } from "./plan";
import { countUp } from "./draw";
import { visualFromSource } from "@/lib/visual-engine";

const chart = ":::marcador Millonarios vs Nacional\nMillonarios | 2\nAtlético Nacional | 1\n23' | Gol de Castro\nFuente: Dimayor\n:::";

describe("reel plan", () => {
  it("turns slides into hook, text, chart and outro scenes on one timeline", () => {
    const plan = buildPlan({ slides: [{ text: "Millonarios gana el clásico" }, { text: "Fue en El Campín ante 35.000 hinchas." }, { text: "", chart }, { text: "¿Quién gana el próximo?" }], photos: ["https://cdn.test/a.jpg"] });
    expect(plan.scenes.map((s) => s.type)).toEqual(["hook", "text", "chart", "outro"]);
    expect(plan.scenes[0].photo).toBe("https://cdn.test/a.jpg");
    expect(plan.scenes[2].photo).toBeNull();
    expect(plan.scenes[3].start).toBeCloseTo(plan.scenes[2].start + plan.scenes[2].duration, 5);
    expect(plan.total).toBeCloseTo(plan.scenes.reduce((s, x) => s + x.duration, 0), 1);
    expect(cuts(plan)).toHaveLength(3);
    expect(sceneAt(plan, plan.scenes[2].start + 0.1).index).toBe(2);
  });

  it("lets the voice set the pace, but a manual duration wins", () => {
    const voice = { buffer: null, words: [{ t: 0, d: 0.4, w: "Hola" }], duration: 6 };
    const plan = buildPlan({ slides: [{ text: "Gancho" }, { text: "Texto corto", seconds: 3 }, { text: "Cierre" }], photos: [], voices: [voice, voice, null] });
    expect(plan.scenes[0].duration).toBeCloseTo(6.45, 2);
    expect(plan.scenes[1].duration).toBe(3);
  });

  it("narrates a chart with its reading, never inventing numbers", () => {
    const v = visualFromSource(chart)!;
    const n = chartNarration(v);
    expect(n).toContain("Millonarios");
    expect(n).toMatch(/2/);
  });

  it("replaces duplicated team-name narration with an editorial correction warning", () => {
    const malformed = visualFromSource(
      ":::comparativa Colombia vs Japón\nPartido anterior | Colombia | Japón\nFuente: datos oficiales\n:::"
    )!;
    expect(chartNarration(malformed)).toBe(
      "Comparación pendiente de corregir. Revisa los valores de cada equipo antes de exportar el reel."
    );
  });

  it("does not let custom slide copy bypass a blocking chart validation", () => {
    const malformed = ":::comparativa Colombia vs Japón\nPartido anterior | Colombia | Japón\nFuente: datos oficiales\n:::";
    const plan = buildPlan({
      slides: [{ text: "Partido anterior: Colombia Colombia, Japón Japón.", chart: malformed }],
      photos: [],
    });
    expect(plan.scenes[0].narration).toBe(
      "Gráfico pendiente de corregir. Revisa sus datos antes de generar la narración."
    );
  });

  it("marks an unreadable chart as pending correction instead of narrating its slide text", () => {
    const plan = buildPlan({
      slides: [{ text: "Colombia venció a Japón.", chart: ":::grafico-inexistente\\nColombia | Japón\\n:::" }],
      photos: [],
    });
    expect(plan.scenes[0].visual).toBeNull();
    expect(plan.scenes[0].narration).toBe(
      "Gráfico pendiente de corregir. Revisa sus datos antes de generar la narración."
    );
  });

  it("groups voice words into short subtitle phrases and exports .srt", () => {
    const words = "uno dos tres cuatro cinco seis siete".split(" ").map((w, i) => ({ t: i * 0.3, d: 0.25, w }));
    expect(phrases(words).map((p) => p.length)).toEqual([6, 1]);
    const plan = buildPlan({ slides: [{ text: "Gancho" }, { text: "Cierre" }], photos: [], voices: [{ buffer: null, words, duration: 2.2 }, null] });
    expect(planSrt(plan)).toContain("00:00:00,000 --> ");
  });
});

describe("count-up", () => {
  it("keeps units, decimals and separators while counting", () => {
    expect(countUp("45,5 %", 1)).toBe("45,5 %");
    expect(countUp("45,5 %", 0)).toBe("0,0 %");
    expect(countUp("€120 M", 0.5)).toMatch(/^€\d+ M$/);
    expect(countUp("35.000", 0)).toBe("0");
    expect(countUp("sin número", 0.3)).toBe("sin número");
  });
});

describe("platforms", () => {
  it("lays out inside the strictest safe area by default and the platform's own when chosen", async () => {
    const { insetsFor, PLATFORMS, publishChecks } = await import("./platforms");
    const all = insetsFor("todas");
    for (const p of Object.values(PLATFORMS)) {
      expect(all.top).toBeGreaterThanOrEqual(p.insets.top);
      expect(all.bottom).toBeGreaterThanOrEqual(p.insets.bottom);
      expect(all.right).toBeGreaterThanOrEqual(p.insets.right);
    }
    expect(buildPlan({ slides: [{ text: "Hola" }], photos: [] }).safe).toEqual(all);
    expect(buildPlan({ slides: [{ text: "Hola" }], photos: [], target: "x" }).safe).toEqual(PLATFORMS.x.insets);
    expect(publishChecks("todas", 100, "webm").filter((c) => c.level === "error").map((c) => c.text).join(" ")).toMatch(/Facebook.*90 s|Instagram no acepta WebM/);
    expect(publishChecks("tiktok", 30, "mp4")[0].level).toBe("warn"); // under a minute: TikTok does not pay it
    expect(publishChecks("tiktok", 70, "mp4")[0].level).toBe("ok");
  });
});
