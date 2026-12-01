// Every story gets a TikTok reel: 9:16 slides rendered by /og/capsule (kind
// "noticia"): text slides over the story's own photos and CHART slides that
// capture the article's native visuals (scoreboard, comparison, donuts…),
// plus an optional sponsor badge and the post caption. The slides come from
// ChatGPT's "=== REEL ===" section when the answer had one; else they're
// built from the article itself, so there's always a reel ready to download.

import type { ReelRender } from "../capsules/reelVideo";
import { plainText, type Block } from "./blockModel";
import type { ParsedReel, ReelSlide } from "./markdown";
import { visualSourceFromHtml } from "./visuals";

export const REEL_MAX_SLIDES = 12;
const MAX_CHARTS = 4;

export interface Sponsor { name: string; logo: string | null }

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : t;
}

function firstSentence(text: string, max = 180): string {
  const m = text.match(/^(.+?[.!?])(\s|$)/);
  return clip(m ? m[1] : text, max);
}

function hashtag(tag: string): string {
  const clean = tag.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9ñÑ ]/g, "").trim();
  return clean ? `#${clean.split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1)).join("")}` : "";
}

/** The ::: sources of the article's charts, in reading order. */
export function articleCharts(blocks: Block[]): string[] {
  return blocks.flatMap((b) => (b.type === "raw" ? [visualSourceFromHtml(b.html)].filter((s): s is string => !!s) : []));
}

/** The "Lo que debes saber" box reads poorly as a reel frame next to real data: data charts first. */
function rankCharts(charts: string[]): string[] {
  const isKeys = (c: string) => /^:::\s*clave/i.test(c);
  return [...charts.filter((c) => !isKeys(c)), ...charts.filter(isKeys)];
}

/** Reel built from the article when the AI answer didn't bring one. */
export function buildArticleReel(title: string, excerpt: string, blocks: Block[], tags: string[]): ParsedReel {
  const slides: ReelSlide[] = [{ text: clip(title, 90) }];
  const paragraphs = blocks.filter((b) => b.type === "paragraph").map((b) => plainText(b.html)).filter(Boolean);
  const lead = excerpt.trim() || paragraphs[0] || "";
  if (lead) slides.push({ text: firstSentence(lead, 200) });
  for (const chart of rankCharts(articleCharts(blocks)).slice(0, MAX_CHARTS)) {
    if (slides.length >= REEL_MAX_SLIDES - 1) break;
    slides.push({ text: "", chart });
  }
  // One sentence per section (the paragraph after each subtitle) while there's room.
  for (let i = 0; i < blocks.length && slides.length < REEL_MAX_SLIDES - 1; i += 1) {
    if (blocks[i].type !== "heading") continue;
    const next = blocks.slice(i + 1).find((b) => b.type === "paragraph");
    const text = next && next.type === "paragraph" ? firstSentence(plainText(next.html)) : "";
    if (text && !slides.some((s) => s.text === text)) slides.push({ text });
  }
  slides.push({ text: "¿Tú qué opinas? Lee la nota completa en nexusnews.info" });
  const hashtags = [...tags.map(hashtag).filter(Boolean).slice(0, 4), "#NexusNews", "#Fútbol"];
  const caption = `${clip(excerpt || title, 150)} ${[...new Set(hashtags)].join(" ")}`.trim();
  return { slides: slides.slice(0, REEL_MAX_SLIDES), caption };
}

/** Reel -> what /og/capsule and the video renderer draw. Photos rotate across text slides unless a slide picks its own. */
export function reelRender(reel: ParsedReel, images: string[], sponsor: Sponsor | null = null, chip?: string): ReelRender {
  const photos = images.filter((url) => /^https:\/\//.test(url));
  const slides = reel.slides.slice(0, REEL_MAX_SLIDES);
  const hook = slides[0]?.chart ? "" : slides[0]?.text ?? "";
  let photo = 0;
  return {
    kind: "noticia",
    title: clip(hook, 90),
    subject: "",
    year: null,
    day: "",
    chip: chip?.trim() ? chip.trim().toUpperCase().slice(0, 20) : undefined,
    sponsor: sponsor && (sponsor.name.trim() || sponsor.logo) ? { name: sponsor.name.trim(), logo: sponsor.logo } : null,
    slides: slides.map((slide, i) => {
      const seconds = slide.seconds && slide.seconds > 0 ? Math.min(15, Math.max(1.5, slide.seconds)) : undefined;
      const timing = seconds ? { seconds } : {};
      if (slide.chart) return { text: "", image: null, chart: slide.chart, ...timing };
      const image = slide.image !== undefined
        ? (slide.image && /^https:\/\//.test(slide.image) ? slide.image : null)
        : photos.length ? photos[photo++ % photos.length] : null;
      return { text: i === 0 ? "" : clip(slide.text, 220), image, ...timing };
    }),
  };
}
