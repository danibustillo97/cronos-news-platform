// Stored articles keep each native visual as HTML + its data (data-nx-visual).
// When a visual's design changes (the ficha poster, the player duel), articles
// saved before still carry the OLD markup — styled by the NEW CSS, they break.
// refreshVisuals re-draws every visual from its own data with the current
// renderer, so every article always shows the current design.

import { renderVisual, visualFromSource } from "./index";

const VISUAL_FIGURE = /<figure\b[^>]*\bdata-nx-visual="([^"]*)"[^>]*>[\s\S]*?<\/figure>/g;

export function refreshVisuals(html: string): string {
  if (!html.includes("data-nx-visual")) return html;
  return html.replace(VISUAL_FIGURE, (whole, encoded: string) => {
    try {
      const v = visualFromSource(decodeURIComponent(encoded));
      return v ? renderVisual(v) : whole;
    } catch {
      return whole;
    }
  });
}
