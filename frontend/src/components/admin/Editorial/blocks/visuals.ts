// Native visuals for articles — now served by the NEXUS Visual Engine
// (src/lib/visual-engine). This module keeps the editor's historical import
// path and names; new code can import from "@/lib/visual-engine" directly.
//
// ChatGPT writes visuals as fenced text blocks inside its answer:
//
//   :::barras Goles en la temporada
//   Haaland | 27
//   Kane | 24
//   Fuente: Opta
//   :::
//
// The source text travels in data-nx-visual, so "Copiar para IA" gives
// ChatGPT back the same fence and a round-trip never loses a chart.

import { listSpecs, type VisualKind } from "@/lib/visual-engine";

export {
  VISUAL_OPEN, VISUAL_CLOSE, fold, visualKind, parseVisual, numberOf, pct, visualSource, visualFromSource,
  renderVisual, visualSourceFromHtml, sides, compareRows, formTokens, scoreboard, tableParts, describeVisual,
  type Visual, type VisualKind, type CompareRow, type FormResult, type Scoreboard,
} from "@/lib/visual-engine";

export const VISUAL_LABEL = Object.fromEntries(listSpecs().map((s) => [s.kind, s.label])) as Record<VisualKind, string>;
