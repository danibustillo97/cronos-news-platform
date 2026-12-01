import { describe, expect, it } from "vitest";
import { refreshVisuals } from "./refresh";
import { parseVisual, renderVisual, visualSource } from "./index";

describe("refreshVisuals", () => {
  it("re-draws a visual saved with an older design from its own data", () => {
    const v = parseVisual("ficha", "Duván Vergara", ["Posición | Extremo", "Club | Racing Club", "Goles | 9", "Fuente: ESPN"])!;
    // The pre-poster markup (head + avatar + id), as stored in older articles.
    const old = `<figure class="nx-visual nx-ficha" data-nx-visual="${encodeURIComponent(visualSource(v))}"><div class="nx-fc"><div class="nx-fc-head"><span class="nx-fc-avatar">DV</span><div class="nx-fc-id"><span class="nx-fc-name">Duván Vergara</span></div></div></div></figure>`;
    const html = `<article><p>Antes.</p>${old}<p>Después.</p></article>`;
    const out = refreshVisuals(html);
    expect(out).not.toContain("nx-fc-head");
    expect(out).toContain('class="nx-fc nx-fc-hero"');
    expect(out).toContain("<p>Antes.</p>");
    expect(out).toContain("<p>Después.</p>");
    expect(refreshVisuals(out)).toBe(out); // stable
    expect(refreshVisuals("<p>Sin gráficos</p>")).toBe("<p>Sin gráficos</p>");
    expect(renderVisual(v)).toBe(out.replace("<article><p>Antes.</p>", "").replace("<p>Después.</p></article>", ""));
  });
});
