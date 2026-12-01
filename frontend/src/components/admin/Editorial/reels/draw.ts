// Reel Engine v2 — draws one frame of a reel at time t (1080×1920 canvas).
// Pure function of (plan, assets, t): the player and the exporter call the
// same thing, so the preview IS the video.
//
// Motion language: one continuous dark stage for the whole reel; at each cut
// the outgoing scene lifts and fades while the new one rises in (no flashes,
// no wipes). Pictures sit at the top and dissolve into the stage; text keeps
// one size and one alignment across scenes. The opening frames the story:
// a match (crests + VS), a transfer (the player and his route) or one
// protagonist. Charts build (bars grow, numbers count, posters rise).
// Safe zones: every word, number and crest stays inside the chosen platform's
// safe area (plan.safe, see platforms.ts) — never under the app's icons.

import {
  compareRows, duelProfile, fichaParts, scoreboard, formTokens, tableParts, h2h, probabilities, progress, evolution, shares, itinerary, clock12, stadium,
  numberOf, fold, getSpec, type CompareRow, type DuelSide, type Visual,
} from "@/lib/visual-engine";
import { phrases, sceneAt, type ReelPlan, type ReelTeam, type Scene } from "./plan";

export const W = 1080;
export const H = 1920;
const FONT = "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif";

export interface Assets { get(url: string | null | undefined): HTMLImageElement | null }

type Ctx = CanvasRenderingContext2D;
interface Box { x: number; y: number; w: number; h: number }

// ── Math & style helpers ───────────────────────────────────────────────────

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const outCubic = (x: number) => 1 - (1 - clamp(x)) ** 3;
const outBack = (x: number) => { const c = 1.9; const k = clamp(x) - 1; return 1 + (c + 1) * k ** 3 + c * k ** 2; };
const inOut = (x: number) => { const k = clamp(x); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
/** 0→1 over [start, start+len] of the scene's local time. */
const phase = (local: number, start: number, len: number) => clamp((local - start) / len);

function rgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** Readable text colour on top of `hex`. */
function onColor(hex: string): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.slice(0, 6), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? "#0a0a0a" : "#ffffff";
}
const font = (size: number, weight = 900) => `${weight} ${Math.round(size)}px ${FONT}`;

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !line) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Biggest font (step 4) whose wrapped text fits maxLines × maxW. */
function fit(ctx: Ctx, text: string, maxW: number, maxLines: number, maxSize: number, minSize: number, weight = 900): { size: number; lines: string[] } {
  for (let size = maxSize; size >= minSize; size -= 4) {
    ctx.font = font(size, weight);
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines) return { size, lines };
  }
  ctx.font = font(minSize, weight);
  const lines = wrap(ctx, text, maxW);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = `${cut[maxLines - 1].replace(/\s+\S*$/, "")}…`;
    return { size: minSize, lines: cut };
  }
  return { size: minSize, lines };
}

/** "45,5 %" at progress p -> "22,8 %" (keeps decimals, separators and units). */
export function countUp(raw: string, p: number): string {
  if (p >= 1) return raw;
  const m = raw.match(/-?\d+(?:[.,]\d+)*/);
  const n = numberOf(raw);
  if (!m || n === null) return raw;
  const dec = /[.,]\d{1,2}$/.test(m[0]) && !/^-?\d{1,3}([.,]\d{3})+$/.test(m[0]) ? m[0].split(/[.,]/).pop()!.length : 0;
  const v = n * outCubic(p);
  let s = v.toFixed(dec);
  if (dec && m[0].includes(",")) s = s.replace(".", ",");
  else if (!dec && /^-?\d{1,3}([.,]\d{3})+$/.test(m[0])) s = Math.round(v).toLocaleString("es-CO");
  return raw.replace(m[0], s);
}

function teamFor(plan: ReelPlan, name: string): ReelTeam | null {
  const n = fold(name).trim();
  if (!n) return null;
  return plan.teams.find((t) => { const a = fold(t.name); const b = fold(t.short); return n === a || n === b || a.includes(n) || n.includes(b) || (b.length > 3 && n.includes(b)); })
    ?? plan.crests?.[n] ?? null;
}

/** Official crest of a row's team, only when the real image is loaded (no placeholder discs in lists). */
function rowCrest(plan: ReelPlan, assets: Assets, name: string): ReelTeam | null {
  const t = teamFor(plan, name);
  return t && assets.get(t.crest) ? t : null;
}

function drawImageCover(ctx: Ctx, img: HTMLImageElement, box: Box, zoom = 1, panX = 0, panY = 0) {
  const scale = Math.max(box.w / img.naturalWidth, box.h / img.naturalHeight) * zoom;
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, box.x + (box.w - w) / 2 + panX, box.y + (box.h - h) / 2 + panY, w, h);
}

function crest(ctx: Ctx, assets: Assets, team: ReelTeam | null, cx: number, cy: number, size: number, alpha = 1) {
  if (!team) return;
  const img = assets.get(team.crest);
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (img) {
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = size * 0.12;
    ctx.shadowOffsetY = size * 0.04;
    const s = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    ctx.drawImage(img, cx - (img.naturalWidth * s) / 2, cy - (img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
  } else {
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = onColor(team.color);
    ctx.font = font(size * 0.36);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(team.short.slice(0, 3).toUpperCase(), cx, cy);
  }
  ctx.restore();
}

/** A player's real headshot in a ring of the accent colour; null when we don't have it. */
function face(ctx: Ctx, plan: ReelPlan, assets: Assets, name: string, cx: number, cy: number, size: number, ring: string): boolean {
  const url = plan.faces?.[fold(name).trim()];
  const img = url ? assets.get(url) : null;
  if (!img || size <= 0) return false;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.fill();
  ctx.clip();
  const s = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  // headshots are framed head-and-shoulders: anchor to the top
  ctx.drawImage(img, cx - (img.naturalWidth * s) / 2, cy - size / 2, img.naturalWidth * s, img.naturalHeight * s);
  ctx.restore();
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(4, size * 0.035);
  ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.stroke();
  return true;
}

function kicker(ctx: Ctx, text: string, x: number, y: number, color: string, alpha = 1) {
  if (!text) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x, y - 18, 14, 36);
  ctx.font = font(34, 900);
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.letterSpacing = "6px";
  ctx.fillText(text, x + 30, y + 2);
  ctx.letterSpacing = "0px";
  ctx.restore();
}

// ── Backgrounds ────────────────────────────────────────────────────────────

/** The stage colour every scene sits on (photos fade into it). */
const STAGE = "#07080d";

/**
 * One continuous stage for the whole reel: the same dark ground and two slow
 * team-colour lights from the first frame to the last. Scenes never swap the
 * ground — that is what made cuts read as "re-edited" clips.
 */
function stage(ctx: Ctx, plan: ReelPlan, t: number) {
  const { a, b } = plan.palette;
  ctx.fillStyle = STAGE;
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, c: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(c, alpha));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(220 + Math.sin(t * 0.18) * 90, 360 + Math.cos(t * 0.15) * 60, 1000, a, 0.22);
  glow(880 + Math.cos(t * 0.16) * 90, 1580 + Math.sin(t * 0.14) * 70, 950, b, 0.16);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Where a photo scene's picture ends (it fades into the stage there): text lives below. */
const PHOTO_FADE = 0.5;

/**
 * The photo of a scene: full width at the top of the frame, slow Ken Burns,
 * dissolving into the stage at PHOTO_FADE. Text never sits on the busy part
 * of a picture.
 */
function photoLayer(ctx: Ctx, img: HTMLImageElement, scene: Scene, local: number, alpha: number) {
  const k = clamp(local / Math.max(1, scene.duration));
  const h = H * PHOTO_FADE;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.rect(0, 0, W, h); ctx.clip();
  drawImageCover(ctx, img, { x: 0, y: 0, w: W, h }, 1.04 + 0.06 * k, 0, -18 * k);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(7,8,13,0.72)");
  g.addColorStop(0.18, "rgba(7,8,13,0.04)");
  g.addColorStop(0.6, "rgba(7,8,13,0.22)");
  g.addColorStop(0.88, "rgba(7,8,13,0.94)");
  g.addColorStop(1, STAGE);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, h);
  ctx.restore();
}

/** Photo of the current scene; at a cut the previous photo dissolves into the new one. */
function photos(ctx: Ctx, plan: ReelPlan, index: number, local: number, assets: Assets) {
  const scene = plan.scenes[index];
  // Charts and the closing card sit on the bare stage: pictures only behind the story beats.
  const pictured = (sc: Scene) => sc.type === "hook" || sc.type === "text";
  const img = pictured(scene) ? assets.get(scene.photo) : null;
  const prev = index > 0 ? plan.scenes[index - 1] : null;
  const prevImg = prev && pictured(prev) ? assets.get(prev.photo) : null;
  const k = outCubic(phase(local, 0, XFADE * 1.6));
  if (prevImg && k < 1 && prevImg !== img) photoLayer(ctx, prevImg, prev!, prev!.duration, 1 - k);
  if (img) photoLayer(ctx, img, scene, local, prevImg === img ? 1 : k);
}

// ── Layout: everything readable lives inside the platform's safe area ───────

interface Layout {
  /** Left edge and width of the safe column. */
  x: number; w: number;
  /** Safe vertical range. */
  top: number; bottom: number;
  /** Horizontal centre of the safe column (not of the frame: the right rail eats the right side). */
  cx: number;
  /** Where scene content starts (below brand bar / sponsor). */
  content: number;
}

function layoutOf(plan: ReelPlan): Layout {
  const s = plan.safe;
  const x = s.left + 24;
  const w = W - s.left - s.right - 48;
  const top = s.top + 10;
  const bottom = H - s.bottom - 10;
  return { x, w, top, bottom, cx: x + w / 2, content: top + (plan.sponsor ? 170 : 104) };
}

/** Biggest font whose wrapped text fits BOTH maxW and maxH (and maxLines). */
function fitBox(ctx: Ctx, text: string, maxW: number, maxH: number, lineH: number, maxLines: number, maxSize: number, minSize: number, weight = 900): { size: number; lines: string[] } {
  for (let size = maxSize; size >= minSize; size -= 4) {
    ctx.font = font(size, weight);
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines && lines.length * size * lineH <= maxH) return { size, lines };
  }
  const lines = Math.max(1, Math.min(maxLines, Math.floor(maxH / (minSize * lineH))));
  return fit(ctx, text, maxW, lines, minSize, minSize, weight);
}

// ── Chrome: progress segments, brand, chip, sponsor ─────────────────────────

/**
 * The brand bar: identical on every frame (wordmark left, story chip right).
 * No story-style progress segments — every app already draws its own progress,
 * and a second one is what makes a reel look re-uploaded.
 */
function chrome(ctx: Ctx, plan: ReelPlan, assets: Assets) {
  const L = layoutOf(plan);
  const row = L.top + 40;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = font(44, 900);
  ctx.fillStyle = "#ffffff";
  ctx.letterSpacing = "4px";
  ctx.fillText("NEXUS", L.x, row);
  const wm = ctx.measureText("NEXUS").width;
  ctx.letterSpacing = "0px";
  ctx.fillStyle = plan.palette.a;
  ctx.beginPath(); ctx.arc(L.x + wm + 16, row - 10, 9, 0, Math.PI * 2); ctx.fill();
  if (plan.chip) {
    ctx.font = font(28, 900);
    ctx.letterSpacing = "3px";
    const w = ctx.measureText(plan.chip).width + 40;
    ctx.fillStyle = plan.palette.a;
    rr(ctx, L.x + L.w - w, row - 26, w, 52, 26); ctx.fill();
    ctx.fillStyle = onColor(plan.palette.a);
    ctx.textAlign = "center";
    ctx.fillText(plan.chip, L.x + L.w - w / 2, row + 2);
    ctx.letterSpacing = "0px";
  }
  if (plan.sponsor) {
    const logo = assets.get(plan.sponsor.logo);
    const y = row + 56;
    ctx.textAlign = "left";
    ctx.font = font(22, 700);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText("PRESENTADO POR", L.x, y);
    const tw = ctx.measureText("PRESENTADO POR").width;
    if (logo) {
      const s = Math.min(200 / logo.naturalWidth, 56 / logo.naturalHeight);
      ctx.drawImage(logo, L.x + tw + 18, y - (logo.naturalHeight * s) / 2, logo.naturalWidth * s, logo.naturalHeight * s);
    } else {
      ctx.font = font(30, 900);
      ctx.fillStyle = "#fff";
      ctx.fillText(plan.sponsor.name, L.x + tw + 18, y + 1);
    }
  }
}

// ── Karaoke text (lights up with the voice) ────────────────────────────────

/** How many of `count` on-screen words are "spoken" at local time (voice-driven or timed). */
function spokenWords(scene: Scene, local: number, count: number, voiceDelay: number): number {
  const words = scene.voice?.words ?? [];
  if (words.length) {
    const at = local - voiceDelay;
    const said = words.filter((w) => at >= w.t).length;
    return said >= words.length ? count : Math.ceil((said / words.length) * count);
  }
  return Math.floor(clamp((local - 0.25) / 0.075, 0, count));
}

function karaoke(ctx: Ctx, lines: string[], size: number, x: number, y: number, lineH: number, lit: number, accent: string, enter: number, align: "left" | "center" = "left") {
  ctx.font = font(size, 900);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left"; // words are placed one by one; alignment is computed above
  let k = 0;
  lines.forEach((line, li) => {
    const words = line.split(" ");
    const total = ctx.measureText(line).width;
    let cx = align === "center" ? x - total / 2 : x;
    const cy = y + li * lineH + (1 - enter) * 40;
    for (const w of words) {
      const ww = ctx.measureText(w).width;
      const on = k < lit;
      const current = k === lit - 1;
      if (current) {
        ctx.fillStyle = accent;
        rr(ctx, cx - 10, cy - size * 0.86, ww + 20, size * 1.08, 12); ctx.fill();
      }
      ctx.fillStyle = current ? onColor(accent) : on ? (/\d/.test(w) ? accent : "#ffffff") : "rgba(255,255,255,0.28)";
      ctx.globalAlpha = enter;
      ctx.fillText(w, cx, cy);
      ctx.globalAlpha = 1;
      cx += ww + ctx.measureText(" ").width;
      k += 1;
    }
  });
}

/** Caption band reserved at the bottom of chart scenes (same place in every one). */
const SUB_BAND = 170;

/**
 * Captions under a chart: the phrase being spoken, centred in its fixed band,
 * no box (the panel above already frames the scene). Said words are white,
 * the current one takes the accent, the rest wait dimmed.
 */
function subtitles(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, voiceDelay: number) {
  const words = scene.voice?.words ?? [];
  if (!words.length) return;
  const L = layoutOf(plan);
  const at = local - voiceDelay;
  const groups = phrases(words);
  const g = groups.find((p) => at >= p[0].t - 0.05 && at <= p[p.length - 1].t + p[p.length - 1].d + 0.25);
  if (!g) return;
  const text = g.map((w) => w.w).join(" ");
  const { size, lines } = fit(ctx, text, L.w - 20, 2, 52, 38);
  const lineH = size * 1.22;
  const y0 = L.bottom - SUB_BAND / 2 - ((lines.length - 1) * lineH) / 2 + size * 0.34;
  const lit = g.filter((w) => at >= w.t).length;
  ctx.font = font(size, 900);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.85)";
  ctx.shadowBlur = 14;
  let k = 0;
  lines.forEach((line, li) => {
    let x = L.cx - ctx.measureText(line).width / 2;
    for (const w of line.split(" ")) {
      ctx.fillStyle = k === lit - 1 ? plan.palette.a : k < lit ? "#ffffff" : "rgba(255,255,255,0.4)";
      ctx.fillText(w, x, y0 + li * lineH);
      x += ctx.measureText(`${w} `).width;
      k += 1;
    }
  });
  ctx.restore();
}

// ── Scenes ─────────────────────────────────────────────────────────────────

const VOICE_DELAY = 0.15;

/** Top of the text zone: below the picture when the scene has one, else the top of the safe area. */
function textTopOf(plan: ReelPlan, scene: Scene, assets: Assets): number {
  const L = layoutOf(plan);
  const img = (scene.type === "hook" || scene.type === "text") && assets.get(scene.photo);
  return img ? Math.max(L.content + 40, H * PHOTO_FADE - 70) : L.content;
}

/** The player of a transfer story: his cutout / real photo, if we have one loaded. */
function storyPlayer(plan: ReelPlan, assets: Assets): { img: HTMLImageElement | null; cut: boolean; name: string } | null {
  const p = plan.story.player;
  if (!p?.name) return null;
  const cut = p.photo ? assets.get(p.photo) : null;
  if (cut) return { img: cut, cut: true, name: p.name };
  return { img: assets.get(plan.faces?.[fold(p.name).trim()]), cut: false, name: p.name };
}

/** From club → to club, crests joined by an arrow (dashed while it is a rumour). */
function routeRow(ctx: Ctx, plan: ReelPlan, assets: Assets, cx: number, y: number, local: number, start: number) {
  const route = plan.story.route;
  if (!route || (!route.from && !route.to)) return 0;
  const size = 104;
  const span = 330;
  const e1 = outBack(phase(local, start, 0.45));
  const e2 = outBack(phase(local, start + 0.45, 0.45));
  const draw = outCubic(phase(local, start + 0.2, 0.5));
  if (route.from) crest(ctx, assets, route.from, cx - span, y, size * e1);
  if (route.to) crest(ctx, assets, route.to, cx + span, y, size * e2);
  const x0 = cx - span + 80;
  const x1 = cx + span - 80;
  const xe = x0 + (x1 - x0) * draw;
  ctx.save();
  ctx.strokeStyle = plan.palette.a;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  if (/RUMOR|MERCADO/.test(plan.chip)) ctx.setLineDash([22, 16]);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(xe, y); ctx.stroke();
  ctx.setLineDash([]);
  if (draw > 0.95) {
    ctx.fillStyle = plan.palette.a;
    ctx.beginPath(); ctx.moveTo(x1 + 10, y); ctx.lineTo(x1 - 26, y - 22); ctx.lineTo(x1 - 26, y + 22); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.font = font(30, 800);
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.globalAlpha = clamp(e1);
  if (route.from) ctx.fillText(route.from.short.toUpperCase(), cx - span, y + size / 2 + 14);
  ctx.globalAlpha = clamp(e2);
  if (route.to) ctx.fillText(route.to.short.toUpperCase(), cx + span, y + size / 2 + 14);
  ctx.restore();
  return size + 70;
}

/**
 * Transfer / rumour opening: the PLAYER is the star — his figure over a glow of
 * the club's colour, his surname huge, the route between the clubs, then the line.
 */
function transferHook(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, assets: Assets) {
  const { a } = plan.palette;
  const L = layoutOf(plan);
  const pl = storyPlayer(plan, assets);
  const area = L.bottom - L.content;
  const imgBottom = L.content + (pl?.img ? area * 0.5 : area * 0.08);
  const rise = outCubic(phase(local, 0.05, 0.7));
  if (pl?.img) {
    const glow = ctx.createRadialGradient(L.cx, imgBottom - area * 0.22, 0, L.cx, imgBottom - area * 0.22, 560);
    glow.addColorStop(0, rgba(a, 0.55)); glow.addColorStop(1, rgba(a, 0));
    ctx.fillStyle = glow; ctx.fillRect(0, L.content - 100, W, imgBottom - L.content + 200);
    ctx.save();
    ctx.globalAlpha = rise;
    if (pl.cut) {
      const h = (imgBottom - L.content) * 1.12;
      const w = (pl.img.naturalWidth / pl.img.naturalHeight) * h;
      ctx.beginPath(); ctx.rect(0, 0, W, imgBottom); ctx.clip();
      ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
      ctx.drawImage(pl.img, L.cx - w / 2, imgBottom - h + (1 - rise) * 80 + h * 0.06, w, h);
    } else {
      const d = Math.min(520, imgBottom - L.content - 20);
      const cy = L.content + 10 + d / 2 + (1 - rise) * 60;
      ctx.beginPath(); ctx.arc(L.cx, cy, d / 2, 0, Math.PI * 2); ctx.clip();
      const sc = Math.max(d / pl.img.naturalWidth, d / pl.img.naturalHeight);
      ctx.drawImage(pl.img, L.cx - (pl.img.naturalWidth * sc) / 2, cy - d / 2, pl.img.naturalWidth * sc, pl.img.naturalHeight * sc);
    }
    ctx.restore();
    if (!pl.cut) {
      const d = Math.min(520, imgBottom - L.content - 20);
      ctx.strokeStyle = a; ctx.lineWidth = 10;
      ctx.globalAlpha = rise;
      ctx.beginPath(); ctx.arc(L.cx, L.content + 10 + d / 2 + (1 - rise) * 60, d / 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      const fade = ctx.createLinearGradient(0, imgBottom - 220, 0, imgBottom);
      fade.addColorStop(0, "rgba(7,8,13,0)"); fade.addColorStop(1, STAGE);
      ctx.fillStyle = fade; ctx.fillRect(0, imgBottom - 220, W, 222);
    }
  }
  let y = imgBottom + 10;
  const name = pl?.name ?? plan.story.player?.name ?? "";
  if (name) {
    const words = name.split(/\s+/).filter(Boolean);
    const last = (words[words.length - 1] ?? "").toUpperCase();
    const first = words.slice(0, -1).join(" ").toUpperCase();
    const ne = outCubic(phase(local, 0.3, 0.45));
    ctx.globalAlpha = ne;
    if (first) { label(ctx, first, L.cx, y + 26, 44, a, 900, "center", L.w); y += 54; }
    const lf = fit(ctx, last, L.w, 1, 150, 80);
    label(ctx, last, L.cx, y + lf.size * 0.45 + (1 - ne) * 30, lf.size, "#ffffff", 900, "center", L.w);
    ctx.globalAlpha = 1;
    y += lf.size + 30;
  }
  y += routeRow(ctx, plan, assets, L.cx, y + 52, local, 0.55);
  // The script's opening line, under it.
  const avail = L.bottom - y - 10;
  if (avail > 80 && scene.text) {
    const { size, lines } = fitBox(ctx, scene.text, L.w, avail, 1.12, 4, 64, 40);
    const count = lines.join(" ").split(" ").length;
    karaoke(ctx, lines, size, L.cx, y + size * 0.9, size * 1.12, spokenWords(scene, local, count, VOICE_DELAY), a, outCubic(phase(local, 0.7, 0.4)), "center");
  }
}

function hook(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, assets: Assets) {
  if (plan.story.mode === "traspaso") { transferHook(ctx, plan, scene, local, assets); return; }
  const { a } = plan.palette;
  const L = layoutOf(plan);
  const withPhoto = !!assets.get(scene.photo);
  let textTop = withPhoto ? textTopOf(plan, scene, assets) + 20 : L.content + 40;
  // A match shows both sides; any other story has ONE protagonist (no "VS" for a rumour or an injury).
  const [ta, tb] = plan.story.mode === "partido" ? plan.teams : plan.teams.slice(0, 1);
  if (ta) {
    const s1 = outBack(phase(local, 0.05, 0.5));
    const s2 = outBack(phase(local, 0.18, 0.5));
    const size = withPhoto ? Math.min(190, L.w * 0.24) : Math.min(280, L.w * 0.34);
    // With a picture the crests sit on its lower edge; the headline follows on the clean stage.
    const cy = withPhoto ? H * PHOTO_FADE - 250 : L.content + 40 + size / 2;
    if (tb) {
      const xa = L.x + L.w * 0.2;
      const xb = L.x + L.w * 0.8;
      crest(ctx, assets, ta, xa, cy, size * s1);
      crest(ctx, assets, tb, xb, cy, size * s2);
      const vs = phase(local, 0.4, 0.25);
      if (vs > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(vs);
        ctx.translate(L.cx, cy);
        ctx.scale(0.6 + 0.4 * outBack(vs), 0.6 + 0.4 * outBack(vs));
        ctx.font = font(withPhoto ? 76 : 100, 900);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = a;
        ctx.fillText("VS", 0, 0);
        ctx.restore();
      }
      ctx.font = font(withPhoto ? 34 : 40, 800);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 12;
      ctx.fillStyle = rgba("#ffffff", s1 > 0.5 ? 0.92 : 0);
      ctx.fillText(ta.short.toUpperCase(), xa, cy + size / 2 + 50);
      ctx.fillStyle = rgba("#ffffff", s2 > 0.5 ? 0.92 : 0);
      ctx.fillText(tb.short.toUpperCase(), xb, cy + size / 2 + 50);
      ctx.restore();
      textTop = Math.max(textTop, cy + size / 2 + 110);
    } else {
      crest(ctx, assets, ta, L.cx, cy, size * 1.1 * s1);
      textTop = Math.max(textTop, cy + size * 0.55 + 70);
    }
  }
  const avail = L.bottom - textTop - 40;
  const { size, lines } = fitBox(ctx, scene.text, L.w, avail, 1.08, 6, 112, 56);
  const lineH = size * 1.08;
  const blockH = lines.length * lineH;
  // Without crests the headline sits in the optical centre of the safe area.
  const y0 = ta || withPhoto ? textTop + size * 0.85 : Math.max(textTop + size, (L.content + L.bottom) / 2 - blockH / 2 + size * 0.8);
  ctx.font = font(size, 900);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  let k = 0;
  lines.forEach((line, li) => {
    let x = L.x;
    for (const w of line.split(" ")) {
      const p = outBack(phase(local, 0.22 + k * 0.06, 0.32));
      const ww = ctx.measureText(w).width;
      ctx.save();
      ctx.globalAlpha = clamp(p);
      ctx.translate(x, y0 + li * lineH + (1 - p) * 50);
      ctx.fillStyle = /\d/.test(w) ? a : "#ffffff";
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 18;
      ctx.fillText(w, 0, 0);
      ctx.restore();
      x += ww + ctx.measureText(" ").width;
      k += 1;
    }
  });
  const u = outCubic(phase(local, 0.3 + k * 0.06, 0.4));
  ctx.fillStyle = a;
  rr(ctx, L.x, y0 + (lines.length - 1) * lineH + 30, 240 * u, 14, 7); ctx.fill();
}

/**
 * ONE body size for the whole reel: the largest size at which EVERY text
 * scene fits. Text that changes size from scene to scene is what makes a cut
 * feel like a different video.
 */
const bodySizes = new WeakMap<ReelPlan, { key: string; size: number }>();
function bodySize(ctx: Ctx, plan: ReelPlan, assets: Assets): number {
  const key = plan.scenes.map((sc) => (sc.type === "text" && assets.get(sc.photo) ? 1 : 0)).join("");
  const hit = bodySizes.get(plan);
  if (hit && hit.key === key) return hit.size;
  const L = layoutOf(plan);
  let size = 80;
  for (const sc of plan.scenes) {
    if (sc.type !== "text" || !sc.text) continue;
    const zone = textTopOf(plan, sc, assets);
    size = Math.min(size, fitBox(ctx, sc.text, L.w, L.bottom - zone - (sc.beat ? 90 : 0) - 40, 1.16, 8, 80, 46).size);
  }
  bodySizes.set(plan, { key, size });
  return size;
}

function textScene(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, assets: Assets) {
  const L = layoutOf(plan);
  const enter = outCubic(phase(local, 0, 0.45));
  const kickerH = scene.beat ? 90 : 0;
  const zone = textTopOf(plan, scene, assets);
  const withPhoto = zone > L.content;
  const uniform = bodySize(ctx, plan, assets);
  const { size, lines } = fitBox(ctx, scene.text, L.w, L.bottom - zone - kickerH - 40, 1.16, 8, uniform, Math.min(uniform, 46));
  const lineH = size * 1.16;
  const blockH = lines.length * lineH + kickerH;
  // Under a picture the text starts right below it; on the bare stage it is
  // centred, a touch above the middle (where the eye rests).
  const top = withPhoto ? zone + 20 : Math.max(L.content + 20, (L.content + L.bottom) / 2 - blockH / 2 - 30);
  kicker(ctx, scene.beat, L.x, top + 20, plan.palette.a, enter);
  const y0 = top + kickerH + size * 0.85;
  const count = lines.join(" ").split(" ").length;
  karaoke(ctx, lines, size, L.x, y0, lineH, spokenWords(scene, local, count, VOICE_DELAY), plan.palette.a, enter);
}

function outro(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, assets: Assets) {
  // Same grid as every other scene: left-aligned, the reel's body size, then the call to action.
  const { a } = plan.palette;
  const L = layoutOf(plan);
  const enter = outCubic(phase(local, 0, 0.45));
  const uniform = bodySize(ctx, plan, assets);
  // Transfer: the route; a match: both crests; otherwise the protagonist's crest.
  const route = plan.story.mode === "traspaso" && plan.story.route && (plan.story.route.from || plan.story.route.to);
  const shown = plan.story.mode === "partido" ? plan.teams : plan.teams.slice(0, 1);
  const crestSize = route ? 0 : shown.length ? 130 : 0;
  const ctaH = 96 + 50 + 50; // pill + gap + url
  const { size, lines } = fitBox(ctx, scene.text, L.w, L.bottom - L.content - crestSize - ctaH - 120, 1.16, 6, uniform, Math.min(uniform, 46));
  const lineH = size * 1.16;
  const blockH = crestSize + (crestSize ? 60 : 0) + (route ? 174 : 0) + lines.length * lineH + 60 + ctaH;
  const top = Math.max(L.content + 20, (L.content + L.bottom) / 2 - blockH / 2 - 30);
  shown.forEach((t, i) => crestSize && crest(ctx, assets, t, L.x + crestSize / 2 + i * (crestSize + 30), top + crestSize / 2, crestSize * outBack(phase(local, 0.05 + i * 0.1, 0.45))));
  const routeH = route ? routeRow(ctx, plan, assets, L.cx, top + 52, local, 0.05) : 0;
  const y0 = top + crestSize + (crestSize ? 60 : 0) + routeH + size * 0.85;
  const count = lines.join(" ").split(" ").length;
  karaoke(ctx, lines, size, L.x, y0, lineH, spokenWords(scene, local, count, VOICE_DELAY), a, enter);
  const cy = y0 + (lines.length - 1) * lineH + 60 + 48;
  const e = outCubic(phase(local, 0.5, 0.4));
  const cta = "LEE LA NOTA COMPLETA";
  ctx.save();
  ctx.globalAlpha = e;
  ctx.font = font(36, 900);
  ctx.letterSpacing = "3px";
  const w = Math.min(L.w, ctx.measureText(cta).width + 80);
  ctx.fillStyle = a;
  rr(ctx, L.x, cy - 48 + (1 - e) * 20, w, 96, 48); ctx.fill();
  ctx.fillStyle = onColor(a);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(cta, L.x + w / 2, cy + 2 + (1 - e) * 20);
  ctx.letterSpacing = "0px";
  ctx.font = font(36, 700);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.textAlign = "left";
  ctx.fillText("nexusnews.info", L.x + 4, cy + 100);
  ctx.restore();
}

// ── Charts ─────────────────────────────────────────────────────────────────

type ChartDraw = (ctx: Ctx, v: Visual, b: Box, local: number, plan: ReelPlan, assets: Assets) => void;

const label = (ctx: Ctx, text: string, x: number, y: number, size: number, color = "rgba(255,255,255,0.75)", weight = 700, align: CanvasTextAlign = "left", maxW?: number) => {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  let t = text;
  if (maxW) while (t.length > 3 && ctx.measureText(t).width > maxW) t = `${t.slice(0, -2)}…`;
  ctx.fillText(t, x, y);
};

/** One metric of a duel: both values, the label, and the tug-of-war bar. */
function compareBar(ctx: Ctx, plan: ReelPlan, r: CompareRow, b: Box, y: number, p: number) {
  label(ctx, r.label.toUpperCase(), b.x + b.w / 2, y, 30, "rgba(255,255,255,0.7)", 800, "center", b.w - 300);
  label(ctx, countUp(r.a, p), b.x, y, 60, r.winner === "a" ? plan.palette.a : "#fff", 900, "left");
  label(ctx, countUp(r.b, p), b.x + b.w, y, 60, r.winner === "b" ? plan.palette.b : "#fff", 900, "right");
  const mid = b.x + b.w / 2;
  const half = b.w / 2 - 10;
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  rr(ctx, b.x, y + 46, b.w, 22, 11); ctx.fill();
  ctx.fillStyle = plan.palette.a;
  const wa = half * (r.share / 50) * p * 0.98;
  rr(ctx, mid - Math.min(half, wa), y + 46, Math.min(half, wa), 22, 11); ctx.fill();
  ctx.fillStyle = plan.palette.b;
  const wb = half * ((100 - r.share) / 50) * p * 0.98;
  rr(ctx, mid, y + 46, Math.min(half, wb), 22, 11); ctx.fill();
}

/** A player poster tile (duel): club colour, shirt number, the player (cutout or photo), name plate. */
function miniPoster(ctx: Ctx, plan: ReelPlan, assets: Assets, d: DuelSide, box: Box, color: string, local: number, delayS: number, right: boolean) {
  const e = outCubic(phase(local, delayS, 0.5));
  ctx.save();
  ctx.globalAlpha = e;
  rr(ctx, box.x, box.y + (1 - e) * 40, box.w, box.h, 32); ctx.clip();
  const y0 = box.y + (1 - e) * 40;
  const g = ctx.createLinearGradient(box.x, y0, box.x + box.w * 0.4, y0 + box.h);
  g.addColorStop(0, color); g.addColorStop(0.6, rgba(color, 0.4)); g.addColorStop(1, "#07080d");
  ctx.fillStyle = "#07080d"; ctx.fillRect(box.x, y0, box.w, box.h);
  ctx.fillStyle = g; ctx.fillRect(box.x, y0, box.w, box.h);
  if (d.number) {
    ctx.font = `italic 900 ${Math.round(box.w * 0.7)}px ${FONT}`;
    ctx.textAlign = right ? "left" : "right"; ctx.textBaseline = "top";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.strokeText(d.number, right ? box.x - 10 : box.x + box.w + 10, y0 - 10);
  }
  const rise = outCubic(phase(local, delayS + 0.15, 0.7));
  const cut = d.photo ? assets.get(d.photo) : null;
  const photo = !cut ? assets.get(plan.faces?.[fold(d.name).trim()]) : null;
  if (cut) {
    const h = box.h * 1.15;
    const w = (cut.naturalWidth / cut.naturalHeight) * h;
    ctx.save();
    ctx.globalAlpha = e * rise;
    ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
    ctx.drawImage(cut, box.x + (box.w - w) / 2, y0 + box.h * 0.06 + (1 - rise) * 40, w, h);
    ctx.restore();
  } else if (photo) {
    ctx.save();
    ctx.globalAlpha = e * rise;
    drawImageCover(ctx, photo, { x: box.x, y: y0, w: box.w, h: box.h });
    ctx.restore();
  }
  const fade = ctx.createLinearGradient(0, y0 + box.h * 0.45, 0, y0 + box.h);
  fade.addColorStop(0, "rgba(7,8,13,0)"); fade.addColorStop(1, "rgba(7,8,13,0.96)");
  ctx.fillStyle = fade; ctx.fillRect(box.x, y0, box.w, box.h);
  const words = d.name.split(/\s+/).filter(Boolean);
  const last = (words[words.length - 1] ?? "").toUpperCase();
  const first = words.slice(0, -1).join(" ").toUpperCase();
  const ax = right ? box.x + box.w - 26 : box.x + 26;
  const align: CanvasTextAlign = right ? "right" : "left";
  let y = y0 + box.h - 34;
  if (d.club) {
    const t = rowCrest(plan, assets, d.club);
    if (t) crest(ctx, assets, t, right ? ax - 18 : ax + 18, y - 4, 36);
    label(ctx, d.club, right ? ax - (t ? 46 : 0) : ax + (t ? 46 : 0), y - 2, 26, "rgba(255,255,255,0.9)", 800, align, box.w - 80);
    y -= 52;
  }
  const lf = fit(ctx, last, box.w - 52, 1, 76, 40);
  label(ctx, last, ax, y - lf.size * 0.3, lf.size, "#ffffff", 900, align, box.w - 52);
  y -= lf.size * 0.9;
  if (first) label(ctx, first, ax, y, 28, "rgba(255,255,255,0.85)", 800, align, box.w - 52);
  ctx.restore();
}

const CHARTS: Partial<Record<Visual["kind"], ChartDraw>> = {
  marcador: (ctx, v, b, local, plan, assets) => {
    const s = scoreboard(v);
    const p = phase(local, 0.5, 0.9);
    const ta = teamFor(plan, s.home[0]);
    const tb = teamFor(plan, s.away[0]);
    const cy = b.y + 150;
    crest(ctx, assets, ta, b.x + 170, cy, 230 * outBack(phase(local, 0.05, 0.5)));
    crest(ctx, assets, tb, b.x + b.w - 170, cy, 230 * outBack(phase(local, 0.15, 0.5)));
    label(ctx, s.home[0].toUpperCase(), b.x + 170, cy + 160, 36, "#fff", 800, "center", 320);
    label(ctx, s.away[0].toUpperCase(), b.x + b.w - 170, cy + 160, 36, "#fff", 800, "center", 320);
    ctx.font = font(190, 900);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText(`${countUp(s.home[1], p)}–${countUp(s.away[1], p)}`, b.x + b.w / 2, cy + 10);
    const room = Math.max(0, Math.floor((b.y + b.h - (cy + 250)) / 108));
    s.events.slice(0, Math.min(5, room)).forEach(([min, what], i) => {
      const e = outCubic(phase(local, 1.2 + i * 0.25, 0.4));
      if (!e) return;
      const y = cy + 290 + i * 108;
      ctx.globalAlpha = e;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      rr(ctx, b.x + (1 - e) * 120, y - 44, b.w, 88, 22); ctx.fill();
      ctx.fillStyle = plan.palette.a;
      rr(ctx, b.x + 18 + (1 - e) * 120, y - 28, 120, 56, 16); ctx.fill();
      label(ctx, min, b.x + 78 + (1 - e) * 120, y, 32, onColor(plan.palette.a), 900, "center");
      label(ctx, what, b.x + 160 + (1 - e) * 120, y, 36, "#fff", 700, "left", b.w - 190);
      ctx.globalAlpha = 1;
    });
  },
  barras: (ctx, v, b, local, plan, assets) => {
    const rows = v.rows.slice(0, 7).map(([l, raw]) => ({ l, raw, n: Math.abs(numberOf(raw) ?? 0) }));
    const max = Math.max(...rows.map((r) => r.n), 1);
    const rowH = Math.min(190, b.h / rows.length);
    const y0 = b.y + Math.max(0, (b.h - rowH * rows.length) / 2); // centred in the panel
    rows.forEach((r, i) => {
      const p = outCubic(phase(local, 0.3 + i * 0.14, 0.9));
      const y = y0 + i * rowH + rowH / 2;
      const top = i === 0;
      const team = rowCrest(plan, assets, r.l);
      if (team) crest(ctx, assets, team, b.x + 22, y - 32, 48);
      label(ctx, r.l, b.x + (team ? 60 : 0), y - 32, 36, top ? "#fff" : "rgba(255,255,255,0.8)", 800, "left", b.w - 200 - (team ? 60 : 0));
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      rr(ctx, b.x, y, b.w - 190, 40, 20); ctx.fill();
      const w = Math.max(40, (b.w - 190) * (r.n / max) * p);
      const grad = ctx.createLinearGradient(b.x, 0, b.x + w, 0);
      grad.addColorStop(0, top ? plan.palette.a : "rgba(255,255,255,0.55)");
      grad.addColorStop(1, top ? rgba(plan.palette.a, 0.75) : "rgba(255,255,255,0.35)");
      ctx.fillStyle = grad;
      rr(ctx, b.x, y, w, 40, 20); ctx.fill();
      label(ctx, countUp(r.raw, p), b.x + b.w, y + 20, 52, top ? plan.palette.a : "#fff", 900, "right");
    });
  },
  ficha: (ctx, v, b, local, plan, assets) => {
    // The player poster: club colours, the shirt number huge behind, the player (cutout PNG,
    // else his real photo) rising in, the name plate at the foot; then the numbers.
    const parts = fichaParts(v);
    const name = v.title.trim();
    const { a } = plan.palette;
    const stageH = Math.min(b.h, b.w * 1.4);
    const stats = parts.stats.slice(0, 4);
    const tileH = stats.length ? 150 : 0;
    const stage: Box = { x: b.x, y: b.y, w: b.w, h: stageH };
    const e = outCubic(phase(local, 0, 0.5));
    ctx.save();
    rr(ctx, stage.x, stage.y, stage.w, stage.h, 40); ctx.clip();
    const g = ctx.createLinearGradient(stage.x, stage.y, stage.x + stage.w * 0.5, stage.y + stage.h);
    g.addColorStop(0, a); g.addColorStop(0.6, rgba(a, 0.45)); g.addColorStop(1, "#07080d");
    ctx.fillStyle = "#07080d"; ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    ctx.fillStyle = g; ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    // light streaks sweeping across
    ctx.save();
    ctx.translate(stage.x + stage.w / 2, stage.y + stage.h / 2); ctx.rotate(-0.42);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let x = -1400; x < 1400; x += 46) ctx.fillRect(x + ((local * 30) % 46), -1400, 3, 2800);
    const sweep = -900 + 1800 * outCubic(phase(local, 0.2, 1.4));
    const sh = ctx.createLinearGradient(sweep - 160, 0, sweep + 160, 0);
    sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.5, "rgba(255,255,255,0.18)"); sh.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sh; ctx.fillRect(sweep - 160, -1400, 320, 2800);
    ctx.restore();
    // shirt number, outlined, huge
    const num = parts.number ?? "";
    if (num) {
      ctx.save();
      ctx.globalAlpha = e;
      ctx.font = `italic 900 ${Math.round(stage.w * 0.62)}px ${FONT}`;
      ctx.textAlign = "right"; ctx.textBaseline = "top";
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(255,255,255,0.42)";
      ctx.strokeText(num, stage.x + stage.w + 20, stage.y - 20);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillText(num, stage.x + stage.w + 20, stage.y - 20);
      ctx.restore();
    }
    // the player
    const rise = outCubic(phase(local, 0.15, 0.8));
    const cut = parts.photo ? assets.get(parts.photo) : null;
    const facePhoto = !cut ? assets.get(plan.faces?.[fold(name).trim()]) : null;
    if (cut) {
      const h = stage.h * 1.2;
      const w = (cut.naturalWidth / cut.naturalHeight) * h;
      ctx.save();
      ctx.globalAlpha = rise;
      ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20;
      ctx.drawImage(cut, stage.x + (stage.w - w) / 2, stage.y + stage.h * 0.05 + (1 - rise) * 60, w, h);
      ctx.restore();
    } else if (facePhoto) {
      ctx.save();
      ctx.globalAlpha = rise;
      drawImageCover(ctx, facePhoto, { x: stage.x, y: stage.y, w: stage.w, h: stage.h }, 1.02 + 0.04 * clamp(local / 6), 0, -(1 - rise) * 30);
      ctx.restore();
    } else {
      const ini = name.split(/\s+/).filter(Boolean);
      label(ctx, ((ini[0]?.[0] ?? "") + (ini.length > 1 ? ini[ini.length - 1][0] : "")).toUpperCase(), stage.x + stage.w / 2, stage.y + stage.h * 0.4, 300, "rgba(255,255,255,0.2)", 900, "center");
    }
    // foot fade + name plate
    const fade = ctx.createLinearGradient(0, stage.y + stage.h * 0.45, 0, stage.y + stage.h);
    fade.addColorStop(0, "rgba(7,8,13,0)"); fade.addColorStop(0.55, "rgba(7,8,13,0.7)"); fade.addColorStop(1, "rgba(7,8,13,0.97)");
    ctx.fillStyle = fade; ctx.fillRect(stage.x, stage.y, stage.w, stage.h);
    const pe = outCubic(phase(local, 0.45, 0.5));
    ctx.globalAlpha = pe;
    const words = name.split(/\s+/).filter(Boolean);
    const last = (words[words.length - 1] ?? "").toUpperCase();
    const first = words.slice(0, -1).join(" ").toUpperCase();
    const lf = fit(ctx, last, stage.w - 80, 1, 150, 70);
    // name plate sits right above the glass stat tiles
    let y = stage.y + stage.h - (tileH ? tileH + 60 : 0) - 70;
    if (parts.club) {
      const t = rowCrest(plan, assets, parts.club);
      if (t) crest(ctx, assets, t, stage.x + 62, y - 6, 56);
      label(ctx, parts.club, stage.x + (t ? 104 : 40), y - 4, 36, "rgba(255,255,255,0.92)", 800, "left", stage.w - 140);
      y -= 70;
    }
    label(ctx, last, stage.x + 40 + (1 - pe) * 40, y - lf.size * 0.35, lf.size, "#ffffff", 900, "left", stage.w - 80);
    y -= lf.size * 0.95;
    if (first) { label(ctx, first, stage.x + 44, y, 46, "rgba(255,255,255,0.88)", 800, "left", stage.w - 80); y -= 66; }
    if (parts.position) {
      ctx.font = font(28, 900);
      ctx.letterSpacing = "4px";
      const pw = ctx.measureText(parts.position.toUpperCase()).width + 48;
      ctx.letterSpacing = "0px";
      ctx.fillStyle = "#ffffff";
      rr(ctx, stage.x + 40, y - 26, pw, 52, 26); ctx.fill();
      ctx.letterSpacing = "4px";
      label(ctx, parts.position.toUpperCase(), stage.x + 40 + pw / 2, y + 1, 28, "#0b0d14", 900, "center");
      ctx.letterSpacing = "0px";
    }
    ctx.globalAlpha = 1;
    // the numbers: glass tiles across the foot of the poster
    const gap = 14;
    const tileW = (stage.w - 48 - gap * (stats.length - 1)) / Math.max(1, stats.length);
    const ty = stage.y + stage.h - tileH - 24;
    stats.forEach(([k, val], i) => {
      const te = outBack(phase(local, 0.8 + i * 0.12, 0.45));
      const p = phase(local, 0.8 + i * 0.12, 1);
      const x = stage.x + 24 + i * (tileW + gap);
      ctx.globalAlpha = clamp(te);
      ctx.fillStyle = i === 0 ? rgba(a, 0.3) : "rgba(255,255,255,0.09)";
      rr(ctx, x, ty + (1 - te) * 30, tileW, tileH, 24); ctx.fill();
      ctx.strokeStyle = i === 0 ? a : "rgba(255,255,255,0.14)"; ctx.lineWidth = i === 0 ? 3 : 2; ctx.stroke();
      // Long values ("€ 12,5 M") and labels shrink to fit their tile — never cut, never outside.
      const vf = fit(ctx, val, tileW - 24, 1, 68, 30);
      label(ctx, countUp(val, p), x + tileW / 2, ty + 62, vf.size, "#ffffff", 900, "center");
      const kf = fit(ctx, k.toUpperCase(), tileW - 20, 2, 20, 14, 800);
      kf.lines.forEach((ln, li) => label(ctx, ln, x + tileW / 2, ty + 112 + li * kf.size * 1.15 - (kf.lines.length - 1) * kf.size * 0.5, kf.size, "rgba(255,255,255,0.75)", 800, "center"));
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  },
  comparativa: (ctx, v, b, local, plan, assets) => {
    const [na, nb] = (v.title.split(/\s+(?:vs\.?|versus|contra|frente a|-)\s+/i) as [string, string?]);
    const duel = duelProfile(v);
    if (duel) {
      // Two player posters face to face, then the metrics.
      const gap = 24;
      const pw = (b.w - gap) / 2;
      const ph = Math.min(620, b.h * 0.52, pw * 1.35);
      duel.forEach((d, i) => miniPoster(ctx, plan, assets, d, { x: b.x + i * (pw + gap), y: b.y, w: pw, h: ph }, i ? plan.palette.b : plan.palette.a, local, i * 0.12, i === 1));
      const ve = outBack(phase(local, 0.45, 0.4));
      if (ve > 0) {
        ctx.save();
        ctx.translate(b.x + b.w / 2, b.y + ph * 0.45);
        ctx.scale(ve, ve);
        ctx.fillStyle = "#0b0d14"; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 8; ctx.strokeStyle = "#ffffff"; ctx.stroke();
        label(ctx, "VS", 0, 4, 50, "#ffffff", 900, "center");
        ctx.restore();
      }
      const rows = compareRows(v).slice(0, 5);
      const top = b.y + ph + 70;
      const rowH = Math.min(150, (b.h - ph - 90) / Math.max(1, rows.length));
      rows.forEach((r, i) => compareBar(ctx, plan, r, b, top + i * rowH, outCubic(phase(local, 0.7 + i * 0.14, 0.8))));
      return;
    }
    const ta = teamFor(plan, na);
    const tb = teamFor(plan, nb ?? "");
    // Players get their headshot, teams their crest.
    const fa = !ta && face(ctx, plan, assets, na, b.x + 70, b.y + 60, 120 * outBack(phase(local, 0, 0.4)), plan.palette.a);
    const fb = !tb && face(ctx, plan, assets, nb ?? "", b.x + b.w - 70, b.y + 60, 120 * outBack(phase(local, 0.1, 0.4)), plan.palette.b);
    crest(ctx, assets, ta, b.x + 70, b.y + 60, 110 * outBack(phase(local, 0, 0.4)));
    crest(ctx, assets, tb, b.x + b.w - 70, b.y + 60, 110 * outBack(phase(local, 0.1, 0.4)));
    label(ctx, na, b.x + (ta || fa ? 145 : 0), b.y + 60, 40, plan.palette.a, 900, "left", 300);
    label(ctx, nb ?? "", b.x + b.w - (tb || fb ? 145 : 0), b.y + 60, 40, plan.palette.b, 900, "right", 300);
    const rows = compareRows(v).slice(0, 6);
    const rowH = Math.min(170, (b.h - 150) / rows.length);
    rows.forEach((r, i) => compareBar(ctx, plan, r, b, b.y + 170 + i * rowH, outCubic(phase(local, 0.35 + i * 0.16, 0.8))));
  },
  cifras: (ctx, v, b, local, plan) => {
    const rows = v.rows.slice(0, 4);
    const cols = rows.length === 1 ? 1 : 2;
    const cellW = (b.w - (cols - 1) * 30) / cols;
    const cellH = Math.min(380, (b.h - 30) / Math.ceil(rows.length / cols));
    rows.forEach(([value, desc], i) => {
      const e = outBack(phase(local, 0.2 + i * 0.18, 0.5));
      const p = phase(local, 0.25 + i * 0.18, 1.1);
      const x = b.x + (i % cols) * (cellW + 30);
      const y = b.y + Math.floor(i / cols) * (cellH + 30);
      ctx.save();
      ctx.globalAlpha = clamp(e);
      ctx.translate(x + cellW / 2, y + cellH / 2);
      ctx.scale(0.85 + 0.15 * e, 0.85 + 0.15 * e);
      ctx.fillStyle = i === 0 ? rgba(plan.palette.a, 0.16) : "rgba(255,255,255,0.07)";
      rr(ctx, -cellW / 2, -cellH / 2, cellW, cellH, 34); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = clamp(e);
      const vf = fit(ctx, countUp(value, p), cellW - 50, 1, 130, 60);
      label(ctx, vf.lines[0] ?? "", x + 32, y + cellH * 0.38, vf.size, i === 0 ? plan.palette.a : "#fff", 900);
      const df = fit(ctx, desc ?? "", cellW - 64, 3, 40, 28, 700);
      df.lines.forEach((l, k) => label(ctx, l, x + 32, y + cellH * 0.66 + k * df.size * 1.15, df.size, "rgba(255,255,255,0.8)", 700));
      ctx.globalAlpha = 1;
    });
  },
  destacado: (ctx, v, b, local, plan) => {
    const [value, desc] = v.rows[0];
    const p = phase(local, 0.2, 1.3);
    const cy = b.y + b.h * 0.4;
    // shockwave rings when the number lands
    const ring = phase(local, 1.4, 0.9);
    if (ring > 0 && ring < 1) {
      for (const k of [0, 0.25]) {
        const r = clamp(ring - k);
        ctx.strokeStyle = rgba(plan.palette.a, (1 - r) * 0.6);
        ctx.lineWidth = 10 * (1 - r) + 2;
        ctx.beginPath(); ctx.arc(b.x + b.w / 2, cy, 200 + r * 380, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const f = fit(ctx, value, b.w, 1, 300, 120);
    ctx.save();
    ctx.shadowColor = rgba(plan.palette.a, 0.6);
    ctx.shadowBlur = 60;
    label(ctx, countUp(value, p), b.x + b.w / 2, cy, f.size, plan.palette.a, 900, "center");
    ctx.restore();
    const d = fit(ctx, desc ?? "", b.w - 40, 4, 56, 38, 800);
    const e = outCubic(phase(local, 0.9, 0.5));
    ctx.globalAlpha = e;
    d.lines.forEach((l, k) => label(ctx, l, b.x + b.w / 2, cy + f.size * 0.7 + k * d.size * 1.2 + (1 - e) * 30, d.size, "#fff", 800, "center"));
    ctx.globalAlpha = 1;
  },
  porcentaje: (ctx, v, b, local, plan) => {
    const rows = v.rows.slice(0, 4);
    const cols = rows.length === 1 ? 1 : 2;
    const cell = Math.min(b.w / cols, b.h / Math.ceil(rows.length / cols));
    rows.forEach(([l, raw], i) => {
      const n = clamp((numberOf(raw) ?? 0) / 100);
      const p = outCubic(phase(local, 0.25 + i * 0.2, 1.1));
      const cx = b.x + (i % cols) * (b.w / cols) + b.w / cols / 2;
      const cy = b.y + Math.floor(i / cols) * cell + cell * 0.42;
      const r = cell * 0.3;
      ctx.lineWidth = r * 0.24;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = i % 2 ? plan.palette.b : plan.palette.a;
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n * p); ctx.stroke();
      label(ctx, countUp(raw, p), cx, cy, r * 0.62, "#fff", 900, "center");
      label(ctx, l, cx, cy + r + cell * 0.12, 34, "rgba(255,255,255,0.8)", 700, "center", b.w / cols - 20);
    });
  },
  racha: (ctx, v, b, local, plan, assets) => {
    const rows = v.rows.slice(0, 4);
    const rowH = Math.min(260, b.h / rows.length);
    const chip = Math.min(112, rowH * 0.5);
    const COLOR = { G: "#22c55e", E: "#94a3b8", P: "#ef4444" } as const;
    rows.forEach(([team, results], i) => {
      const y = b.y + i * rowH + 40;
      const t = teamFor(plan, team);
      crest(ctx, assets, t, b.x + 40, y, 70);
      label(ctx, team, b.x + (t ? 95 : 0), y, 44, "#fff", 900, "left", b.w - 120);
      formTokens(results ?? "").slice(-6).forEach((r, k) => {
        const e = outBack(phase(local, 0.3 + i * 0.3 + k * 0.1, 0.35));
        const cx = b.x + chip / 2 + 4 + k * (chip + 28);
        const cy = y + 50 + chip / 2;
        ctx.save();
        ctx.translate(cx, cy); ctx.scale(e, e);
        ctx.fillStyle = COLOR[r];
        rr(ctx, -chip / 2, -chip / 2, chip, chip, chip * 0.27); ctx.fill();
        label(ctx, r, 0, 4, chip * 0.54, "#fff", 900, "center");
        ctx.restore();
      });
    });
  },
  tabla: (ctx, v, b, local, plan, assets) => {
    const { header, rows } = tableParts(v);
    const list = rows.slice(0, 8);
    const cols = Math.min(5, Math.max(...list.map((r) => r.length)));
    const rowH = Math.min(132, (b.h - 70) / list.length);
    const numW = 120;
    const nameW = b.w - numW * (cols - 1);
    if (header) header.slice(0, cols).forEach((h, k) => label(ctx, h.toUpperCase(), k === 0 ? b.x + 20 : b.x + nameW + (k - 1) * numW + numW / 2, b.y + 20, 26, "rgba(255,255,255,0.55)", 800, k === 0 ? "left" : "center"));
    list.forEach((r, i) => {
      const e = outCubic(phase(local, 0.25 + i * 0.1, 0.5));
      const y = b.y + 70 + i * rowH;
      const dx = (1 - e) * 200;
      ctx.globalAlpha = e;
      ctx.fillStyle = i === 0 ? rgba(plan.palette.a, 0.2) : i % 2 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.08)";
      rr(ctx, b.x + dx, y, b.w, rowH - 12, 20); ctx.fill();
      const t = teamFor(plan, r[0] ?? "") ?? (/^\d+$/.test(r[0] ?? "") ? teamFor(plan, r[1] ?? "") : null);
      if (t) crest(ctx, assets, t, b.x + dx + 50, y + (rowH - 12) / 2, 56);
      label(ctx, r[0] ?? "", b.x + dx + (t ? 95 : 22), y + (rowH - 12) / 2, 38, i === 0 ? plan.palette.a : "#fff", 900, "left", nameW - 110);
      for (let k = 1; k < cols; k += 1) label(ctx, r[k] ?? "", b.x + dx + nameW + (k - 1) * numW + numW / 2, y + (rowH - 12) / 2, 38, k === cols - 1 ? "#fff" : "rgba(255,255,255,0.75)", k === cols - 1 ? 900 : 700, "center");
      ctx.globalAlpha = 1;
    });
  },
  cronologia: (ctx, v, b, local, plan) => {
    const rows = v.rows.slice(0, 5);
    const step = b.h / rows.length;
    const line = outCubic(phase(local, 0.1, 0.3 + rows.length * 0.35));
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(b.x + 20, b.y + 30, 6, b.h - 60);
    ctx.fillStyle = plan.palette.a;
    ctx.fillRect(b.x + 20, b.y + 30, 6, (b.h - 60) * line);
    rows.forEach(([date, text], i) => {
      const e = outCubic(phase(local, 0.3 + i * 0.35, 0.45));
      const y = b.y + 40 + i * step;
      ctx.globalAlpha = e;
      ctx.fillStyle = plan.palette.a;
      ctx.beginPath(); ctx.arc(b.x + 23, y + 10, 18 * outBack(e), 0, Math.PI * 2); ctx.fill();
      label(ctx, date.toUpperCase(), b.x + 70 + (1 - e) * 60, y + 10, 34, plan.palette.a, 900);
      const f = fit(ctx, text ?? "", b.w - 80, 2, 40, 30, 700);
      f.lines.forEach((l, k) => label(ctx, l, b.x + 70 + (1 - e) * 60, y + 60 + k * f.size * 1.2, f.size, "#fff", 700));
      ctx.globalAlpha = 1;
    });
  },
  clave: (ctx, v, b, local, plan) => {
    const rows = v.rows.slice(0, 4);
    let y = b.y + 20;
    rows.forEach(([text], i) => {
      const e = outCubic(phase(local, 0.25 + i * 0.45, 0.45));
      const f = fit(ctx, text, b.w - 130, 4, 46, 32, 700);
      if (y + Math.max(110, f.lines.length * f.size * 1.22 + 46) > b.y + b.h + 20) return;
      ctx.globalAlpha = e;
      ctx.fillStyle = plan.palette.a;
      rr(ctx, b.x + (1 - e) * 80, y, 84, 84, 24); ctx.fill();
      label(ctx, String(i + 1), b.x + 42 + (1 - e) * 80, y + 44, 48, onColor(plan.palette.a), 900, "center");
      f.lines.forEach((l, k) => label(ctx, l, b.x + 120 + (1 - e) * 80, y + 40 + k * f.size * 1.22, f.size, "#fff", 700));
      ctx.globalAlpha = 1;
      y += Math.max(110, f.lines.length * f.size * 1.22 + 46);
    });
  },
  historial: (ctx, v, b, local, plan, assets) => {
    const h = h2h(v);
    const ta = teamFor(plan, h.a);
    const tb = teamFor(plan, h.b);
    crest(ctx, assets, ta, b.x + 90, b.y + 90, 170 * outBack(phase(local, 0, 0.45)));
    crest(ctx, assets, tb, b.x + b.w - 90, b.y + 90, 170 * outBack(phase(local, 0.1, 0.45)));
    label(ctx, `${h.matches.length} PARTIDOS`, b.x + b.w / 2, b.y + 90, 40, "rgba(255,255,255,0.8)", 900, "center");
    const total = Math.max(1, h.wa + h.d + h.wb);
    const p = outCubic(phase(local, 0.4, 1));
    const by = b.y + 260;
    const segs: [number, string, string][] = [[h.wa, plan.palette.a, `${h.a}`], [h.d, "#64748b", "Empates"], [h.wb, plan.palette.b, `${h.b}`]];
    let x = b.x;
    for (const [n, c, name] of segs) {
      const w = (b.w * n) / total;
      if (w <= 0) continue;
      ctx.fillStyle = c;
      rr(ctx, x, by, Math.max(8, w * p - 6), 120, 22); ctx.fill();
      if (p > 0.6 && w > 120) {
        label(ctx, String(Math.round(n * outCubic(phase(local, 0.6, 0.8)))), x + w / 2, by + 60, 72, onColor(c), 900, "center");
        label(ctx, name, x + w / 2, by + 170, 30, "rgba(255,255,255,0.8)", 800, "center", w - 10);
      }
      x += w;
    }
    const fits = Math.max(0, Math.floor((b.y + b.h - (by + 250)) / 110));
    h.matches.slice(-Math.min(4, fits)).reverse().forEach((m, i) => {
      const e = outCubic(phase(local, 1.2 + i * 0.2, 0.4));
      const y = by + 260 + i * 110;
      ctx.globalAlpha = e;
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      rr(ctx, b.x, y, b.w, 90, 20); ctx.fill();
      label(ctx, m.date, b.x + 30, y + 45, 32, "rgba(255,255,255,0.7)", 700);
      label(ctx, m.raw, b.x + b.w / 2, y + 45, 46, m.a > m.b ? plan.palette.a : m.b > m.a ? plan.palette.b : "#fff", 900, "center");
      label(ctx, m.comp, b.x + b.w - 30, y + 45, 28, "rgba(255,255,255,0.6)", 700, "right", 280);
      ctx.globalAlpha = 1;
    });
  },
  probabilidad: (ctx, v, b, local, plan, assets) => {
    const pr = probabilities(v);
    const p = outCubic(phase(local, 0.3, 1.1));
    const vy = Math.min(1, b.h / 780); // compress the vertical rhythm on short safe areas
    const colors = [plan.palette.a, "#64748b", plan.palette.b];
    let side = 0;
    const cls = pr.outcomes.map((o) => (o.draw ? 1 : side++ === 0 ? 0 : 2));
    let x = b.x;
    const by = b.y + 120;
    pr.outcomes.forEach((o, i) => {
      const w = (b.w * o.p) / 100;
      ctx.fillStyle = colors[cls[i]];
      rr(ctx, x, by, Math.max(6, w * p - 6), 110, 22); ctx.fill();
      x += w;
    });
    const colW = b.w / pr.outcomes.length;
    const fav = pr.outcomes.reduce((m, o, i) => (o.p > pr.outcomes[m].p ? i : m), 0);
    pr.outcomes.forEach((o, i) => {
      const cx = b.x + colW * i + colW / 2;
      const t = o.draw ? null : teamFor(plan, o.label);
      crest(ctx, assets, t, cx, by + 300 * vy, 140 * vy * outBack(phase(local, 0.5 + i * 0.1, 0.4)));
      label(ctx, `${Math.round(o.p * p)}%`, cx, by + (t ? 450 : 330) * vy, 96, i === fav ? colors[cls[i]] : "#fff", 900, "center");
      label(ctx, o.draw ? "Empate" : o.label, cx, by + (t ? 540 : 420) * vy, 34, "rgba(255,255,255,0.8)", 800, "center", colW - 20);
      if (i === fav && p >= 1) {
        ctx.fillStyle = colors[cls[i]];
        rr(ctx, cx - 110, by + (t ? 590 : 470) * vy, 220, 56, 28); ctx.fill();
        label(ctx, "FAVORITO", cx, by + (t ? 618 : 498) * vy, 28, onColor(colors[cls[i]]), 900, "center");
      }
    });
  },
  progreso: (ctx, v, b, local, plan) => {
    const pr = progress(v);
    const p = outCubic(phase(local, 0.3, 1.4));
    const share = clamp(pr.now.value / Math.max(1, pr.goal.value));
    label(ctx, countUp(pr.now.raw, p), b.x, b.y + 140, 220, plan.palette.a, 900);
    label(ctx, `/ ${pr.goal.raw}`, b.x + b.w, b.y + 170, 90, "rgba(255,255,255,0.6)", 900, "right");
    label(ctx, pr.now.label, b.x, b.y + 300, 40, "#fff", 800, "left", b.w / 2);
    label(ctx, pr.goal.label, b.x + b.w, b.y + 300, 40, "rgba(255,255,255,0.75)", 800, "right", b.w / 2);
    const by = b.y + 400;
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    rr(ctx, b.x, by, b.w, 70, 35); ctx.fill();
    const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    g.addColorStop(0, rgba(plan.palette.a, 0.7)); g.addColorStop(1, plan.palette.a);
    ctx.fillStyle = g;
    rr(ctx, b.x, by, Math.max(70, b.w * share * p), 70, 35); ctx.fill();
    const left = pr.goal.value - pr.now.value;
    if (p >= 1) label(ctx, left > 0 ? `LE FALTAN ${left.toLocaleString("es-CO")}` : "¡META SUPERADA!", b.x + b.w / 2, by + 170, 52, "#fff", 900, "center");
    pr.marks.forEach((m, i) => {
      const x = b.x + b.w * clamp(m.value / Math.max(1, pr.goal.value));
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - 3, by - 20, 6, 110);
      label(ctx, `${m.label}: ${m.raw}`, x, by + 260 + i * 60, 30, "rgba(255,255,255,0.7)", 700, "center", 400);
    });
  },
  evolucion: (ctx, v, b, local, plan) => {
    const ev = evolution(v);
    const pts = ev.points;
    if (pts.length < 2) return;
    const span = Math.max(1e-6, ev.max - Math.min(0, ev.min));
    const base = Math.min(0, ev.min);
    const area = { x: b.x + 20, y: b.y + 80, w: b.w - 40, h: b.h - 240 };
    const X = (i: number) => area.x + (area.w * i) / (pts.length - 1);
    const Y = (n: number) => area.y + area.h - (area.h * (n - base)) / span;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 2;
    for (let k = 0; k <= 4; k += 1) { const y = area.y + (area.h * k) / 4; ctx.beginPath(); ctx.moveTo(area.x, y); ctx.lineTo(area.x + area.w, y); ctx.stroke(); }
    const p = phase(local, 0.3, 1.8);
    const colors = [plan.palette.a, plan.palette.b, "#e5e7eb"];
    ev.series.forEach((name, si) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(area.x - 30, area.y - 60, (area.w + 60) * inOut(p), area.h + 120); ctx.clip();
      ctx.strokeStyle = colors[si];
      ctx.lineWidth = 10; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath();
      let started = false;
      pts.forEach((pt, i) => { const n = pt.values[si]; if (n === null) return; if (!started) { ctx.moveTo(X(i), Y(n)); started = true; } else ctx.lineTo(X(i), Y(n)); });
      ctx.stroke();
      pts.forEach((pt, i) => {
        const n = pt.values[si];
        if (n === null) return;
        ctx.fillStyle = "#05060a"; ctx.beginPath(); ctx.arc(X(i), Y(n), 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = colors[si]; ctx.lineWidth = 6; ctx.stroke();
        if (i === pts.length - 1 || pts.length <= 6) label(ctx, pt.raw[si] ?? "", X(i), Y(n) - 44, 34, colors[si], 900, "center");
      });
      ctx.restore();
      if (ev.series.length > 1) label(ctx, name, b.x + si * 300, b.y + 20, 32, colors[si], 900, "left", 280);
    });
    const every = Math.ceil(pts.length / 6);
    pts.forEach((pt, i) => { if (i % every === 0 || i === pts.length - 1) label(ctx, pt.x, X(i), area.y + area.h + 50, 28, "rgba(255,255,255,0.6)", 700, "center"); });
  },
  itinerario: (ctx, v, b, local, plan) => {
    const events = itinerary(v);
    const MONTHS = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
    // Countdown to the next event, frozen at the moment the reel is rendered.
    const next = events.find((e) => e.at !== null && e.at > Date.now());
    let y = b.y;
    if (next?.at) {
      const left = next.at - Date.now();
      const d = Math.floor(left / 86_400_000);
      const h = Math.floor((left % 86_400_000) / 3_600_000);
      const e = outBack(phase(local, 0.1, 0.5));
      ctx.save(); ctx.globalAlpha = clamp(e);
      ctx.fillStyle = rgba(plan.palette.a, 0.16); rr(ctx, b.x, y, b.w, 200, 30); ctx.fill();
      label(ctx, `FALTAN PARA ${next.label.toUpperCase()}`, b.x + 30, y + 46, 30, plan.palette.a, 900);
      const dd = Math.round(d * outCubic(phase(local, 0.2, 1)));
      label(ctx, `${dd} ${dd === 1 ? "DÍA" : "DÍAS"} · ${h} ${h === 1 ? "HORA" : "HORAS"}`, b.x + 30, y + 126, 78, "#fff", 900, "left", b.w - 60);
      ctx.restore();
      y += 240;
    }
    const rowH = Math.min(230, (b.y + b.h - y) / Math.max(1, events.length));
    events.slice(0, Math.max(1, Math.floor((b.y + b.h - y) / 150))).forEach((ev, i) => {
      const e = outCubic(phase(local, 0.4 + i * 0.3, 0.5));
      const top = y + i * rowH;
      ctx.save(); ctx.globalAlpha = e; ctx.translate((1 - e) * 120, 0);
      ctx.fillStyle = "rgba(255,255,255,0.07)"; rr(ctx, b.x, top, b.w, rowH - 20, 26); ctx.fill();
      // calendar tile
      const tx = b.x + 26, ty = top + (rowH - 20) / 2 - 70;
      ctx.fillStyle = "#fff"; rr(ctx, tx, ty, 120, 140, 18); ctx.fill();
      ctx.fillStyle = plan.palette.a; rr(ctx, tx, ty, 120, 40, 18); ctx.fill(); ctx.fillRect(tx, ty + 22, 120, 18);
      label(ctx, MONTHS[ev.month - 1], tx + 60, ty + 21, 26, onColor(plan.palette.a), 900, "center");
      label(ctx, String(ev.day), tx + 60, ty + 92, 64, "#0a0a0a", 900, "center");
      // analog clock: hands sweep into place
      const cx = tx + 220, cy = ty + 70, r = 62;
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#0a0a0a"; ctx.lineWidth = 5; ctx.stroke();
      for (let k = 0; k < 12; k += 1) { const a = (k * Math.PI) / 6; ctx.lineWidth = k % 3 ? 2 : 5; ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * (r - 14), cy - Math.cos(a) * (r - 14)); ctx.lineTo(cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4)); ctx.stroke(); }
      if (ev.hour !== null) {
        const sweep = 1 - outCubic(phase(local, 0.5 + i * 0.3, 1.2));
        const ma = ((ev.minute ?? 0) * 6 - sweep * 720) * (Math.PI / 180);
        const ha = (((ev.hour % 12) + (ev.minute ?? 0) / 60) * 30 - sweep * 360) * (Math.PI / 180);
        ctx.lineCap = "round";
        ctx.strokeStyle = "#0a0a0a"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(ha) * r * 0.5, cy - Math.cos(ha) * r * 0.5); ctx.stroke();
        ctx.strokeStyle = plan.palette.a; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(ma) * r * 0.78, cy - Math.cos(ma) * r * 0.78); ctx.stroke();
      }
      const ix = cx + r + 34;
      label(ctx, ev.label.toUpperCase(), ix, ty + 26, 40, plan.palette.a, 900, "left", b.x + b.w - ix - 20);
      label(ctx, ev.hour !== null ? clock12(ev.hour, ev.minute ?? 0) : "Hora por confirmar", ix, ty + 80, 46, "#fff", 900, "left", b.x + b.w - ix - 20);
      if (ev.venue) label(ctx, ev.venue, ix, ty + 128, 28, "rgba(255,255,255,0.75)", 700, "left", b.x + b.w - ix - 20);
      ctx.restore();
    });
  },
  estadio: (ctx, v, b, local, plan) => {
    const f = stadium(v);
    const occ = f.capacity && f.attendance ? Math.min(1, f.attendance.n / f.capacity.n) : 1;
    const W2 = b.w, H2 = Math.min(b.h * 0.55, W2 * 0.66);
    const x0 = b.x, y0 = b.y;
    const build = outCubic(phase(local, 0.1, 0.9));
    const fill = occ * outCubic(phase(local, 0.6, 1.4));
    ctx.save();
    ctx.fillStyle = "#0b0f17"; rr(ctx, x0, y0, W2, H2, 30); ctx.fill();
    const m = 26, sd = H2 * 0.2;
    const stand = (pts: number[][], from: "top" | "bottom" | "left" | "right") => {
      ctx.beginPath(); pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
      ctx.fillStyle = "#2b3442"; ctx.fill();
      ctx.save(); ctx.clip();
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      ctx.fillStyle = plan.palette.a;
      if (from === "top") ctx.fillRect(minX, maxY - (maxY - minY) * fill, maxX - minX, (maxY - minY) * fill);
      if (from === "bottom") ctx.fillRect(minX, minY, maxX - minX, (maxY - minY) * fill);
      if (from === "left") ctx.fillRect(maxX - (maxX - minX) * fill, minY, (maxX - minX) * fill, maxY - minY);
      if (from === "right") ctx.fillRect(minX, minY, (maxX - minX) * fill, maxY - minY);
      // seat rows: dark lines so the stand reads as a stand, whatever the team colour
      ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 3;
      const vertical = from === "left" || from === "right";
      for (let k = 1; k < 6; k += 1) {
        ctx.beginPath();
        if (vertical) { const xx = minX + ((maxX - minX) * k) / 6; ctx.moveTo(xx, minY); ctx.lineTo(xx, maxY); }
        else { const yy = minY + ((maxY - minY) * k) / 6; ctx.moveTo(minX, yy); ctx.lineTo(maxX, yy); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "#0b0f17"; ctx.lineWidth = 6; ctx.stroke();
    };
    ctx.globalAlpha = build;
    const L = x0 + m, R = x0 + W2 - m, T = y0 + m, B = y0 + H2 - m;
    stand([[L, T], [R, T], [R - sd, T + sd], [L + sd, T + sd]], "top");
    stand([[L + sd, B - sd], [R - sd, B - sd], [R, B], [L, B]], "bottom");
    stand([[L, T], [L + sd, T + sd], [L + sd, B - sd], [L, B]], "left");
    stand([[R, T], [R, B], [R - sd, B - sd], [R - sd, T + sd]], "right");
    // concourse ring (dark) between the stands and the pitch
    const gap = 26;
    const px = L + sd + gap, py = T + sd + gap, pw = R - L - 2 * sd - gap * 2, ph = B - T - 2 * sd - gap * 2;
    ctx.fillStyle = "#11161f"; ctx.fillRect(L + sd, T + sd, R - L - 2 * sd, B - T - 2 * sd);
    ctx.fillStyle = "#166534"; ctx.fillRect(px, py, pw, ph);
    for (let k = 0; k < 8; k += 2) { ctx.fillStyle = "rgba(255,255,255,0.06)"; ctx.fillRect(px + (pw / 8) * k, py, pw / 8, ph); }
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph); ctx.beginPath(); ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, ph * 0.16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(px, py + ph * 0.25, pw * 0.12, ph * 0.5); ctx.strokeRect(px + pw * 0.88, py + ph * 0.25, pw * 0.12, ph * 0.5);
    for (const [lx, ly] of [[x0 + 18, y0 + 18], [x0 + W2 - 18, y0 + 18], [x0 + 18, y0 + H2 - 18], [x0 + W2 - 18, y0 + H2 - 18]]) {
      ctx.fillStyle = `rgba(254,249,195,${0.25 + 0.2 * Math.sin(local * 4)})`; ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef9c3"; ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    let y = y0 + H2 + 70;
    if (f.capacity) {
      label(ctx, countUp(f.capacity.raw, phase(local, 0.4, 1.2)), b.x, y + 20, 120, plan.palette.a, 900);
      label(ctx, "ESPECTADORES DE CAPACIDAD", b.x, y + 100, 30, "rgba(255,255,255,0.8)", 800);
      if (f.attendance) label(ctx, `${f.attendance.raw} esperados · ${Math.round(occ * 100)} % de ocupación`, b.x, y + 148, 32, "#fff", 700, "left", b.w);
      y += 210;
    }
    const facts: [string, string][] = [...(f.city ? [["CIUDAD", f.city] as [string, string]] : []), ...(f.altitude ? [["ALTITUD", f.altitude.raw] as [string, string]] : []), ...(f.surface ? [["CÉSPED", f.surface] as [string, string]] : []), ...(f.opened ? [["INAUGURADO", f.opened] as [string, string]] : [])].slice(0, 4);
    const colW = b.w / Math.max(1, Math.min(2, facts.length));
    facts.forEach(([k, val], i) => {
      if (y + Math.floor(i / 2) * 110 + 90 > b.y + b.h) return;
      const fx = b.x + (i % 2) * colW, fy = y + Math.floor(i / 2) * 110;
      ctx.globalAlpha = outCubic(phase(local, 1 + i * 0.15, 0.4));
      label(ctx, k, fx, fy + 20, 26, "rgba(255,255,255,0.6)", 800);
      label(ctx, val, fx, fy + 64, 44, "#fff", 900, "left", colW - 20);
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  },
  distribucion: (ctx, v, b, local, plan) => {
    const parts = shares(v).slice(0, 6);
    const colors = [plan.palette.a, plan.palette.b, "#e5e7eb", "#fb7185", "#34d399", "#a78bfa"];
    const legendH = parts.length * 82 + 40;
    const r = Math.max(110, Math.min(240, (b.h - legendH - 120) / 2));
    const cx = b.x + b.w / 2;
    const cy = b.y + r + 60;
    const p = outCubic(phase(local, 0.3, 1.3));
    let a0 = -Math.PI / 2;
    ctx.lineWidth = 90;
    parts.forEach((part, i) => {
      const sweep = Math.PI * 2 * (part.share / 100) * p;
      ctx.strokeStyle = colors[i];
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + Math.max(0, sweep - 0.03)); ctx.stroke();
      a0 += sweep;
    });
    label(ctx, `${parts.length}`, cx, cy - 20, 110, "#fff", 900, "center");
    label(ctx, "PARTES", cx, cy + 60, 30, "rgba(255,255,255,0.6)", 800, "center");
    parts.forEach((part, i) => {
      const e = outCubic(phase(local, 0.8 + i * 0.12, 0.4));
      const y = cy + r + 100 + i * 82;
      ctx.globalAlpha = e;
      ctx.fillStyle = colors[i];
      rr(ctx, b.x, y - 20, 40, 40, 10); ctx.fill();
      label(ctx, part.label, b.x + 64, y, 38, "#fff", 700, "left", b.w - 300);
      label(ctx, `${Math.round(part.share)}%`, b.x + b.w, y, 44, colors[i], 900, "right");
      ctx.globalAlpha = 1;
    });
  },
};

export function hasNativeChart(v: Visual | null): boolean {
  return !!v && !!CHARTS[v.kind];
}

function chartScene(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, assets: Assets) {
  const v = scene.visual;
  const draw = v ? CHARTS[v.kind] : undefined;
  if (!v || !draw) {
    // Kinds without a native animation: the server-rendered chart slide, pushed in.
    const img = assets.get(fallbackChartUrl(scene));
    if (img) drawImageCover(ctx, img, { x: 0, y: 0, w: W, h: H }, 1 + 0.05 * (local / scene.duration));
    return;
  }
  const enter = outCubic(phase(local, 0, 0.4));
  const spec = getSpec(v.kind);
  const L = layoutOf(plan);
  const zoneTop = L.content + 10;
  const zoneBottom = L.bottom - (scene.voice?.words.length ? SUB_BAND : 0) - 10;
  const pad = 36;
  const panelW = L.w + 48;
  // Header: kicker + title (measured first, the card is sized around its content).
  const showTitle = !!v.title && !spec.titleInBody && v.kind !== "marcador";
  const titleFit = showTitle ? fit(ctx, v.title, panelW - pad * 2, 2, 60, 40) : null;
  const headerH = 106 + (titleFit ? titleFit.lines.length * titleFit.size * 1.1 + 30 : 0);
  const footerH = v.source ? 64 : 34;
  // Charts are designed on a 900-px-wide board; narrower safe areas scale the whole board.
  const REF = 900;
  const bodyW = panelW - pad * 2;
  const k = Math.min(1, bodyW / REF);
  const maxBodyH = zoneBottom - zoneTop - headerH - footerH;
  const board = { w: bodyW / k, h: maxBodyH / k };
  const ext = chartExtent(v, draw, board.w, board.h, plan);
  const bodyH = (ext.bottom - ext.top) * k;
  const panelH = headerH + bodyH + footerH;
  // The card hugs its content and sits centred in the scene (no half-empty panels).
  const panelY = zoneTop + Math.max(0, (zoneBottom - zoneTop - panelH) / 2) + (1 - enter) * 40;
  const panel: Box = { x: L.x - 24, y: panelY, w: panelW, h: panelH };
  ctx.save();
  ctx.globalAlpha = enter;
  ctx.fillStyle = "rgba(14,16,24,0.86)";
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 40); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = plan.palette.a;
  rr(ctx, panel.x + 40, panel.y, 220, 10, 5); ctx.fill();
  kicker(ctx, spec.label.toUpperCase(), panel.x + pad, panel.y + 62, plan.palette.a);
  if (titleFit) titleFit.lines.forEach((l, i) => label(ctx, l, panel.x + pad, panel.y + 106 + titleFit.size * 0.55 + i * titleFit.size * 1.1, titleFit.size, "#fff", 900));
  ctx.save();
  ctx.beginPath(); ctx.rect(panel.x, panel.y, panel.w, panel.h); ctx.clip();
  ctx.translate(panel.x + pad, panel.y + headerH);
  ctx.scale(k, k);
  ctx.translate(0, -ext.top);
  draw(ctx, v, { x: 0, y: 0, w: board.w, h: board.h }, local, plan, assets);
  ctx.restore();
  if (v.source) label(ctx, `Fuente: ${v.source}`, panel.x + pad, panel.y + panel.h - 30, 24, "rgba(255,255,255,0.45)", 600, "left", panel.w - pad * 2);
  ctx.restore();
}

/** Vertical extent of a chart's finished drawing on its board (cached per visual and size). */
const extents = new WeakMap<Visual, { key: string; top: number; bottom: number }>();
const NO_ASSETS: Assets = { get: () => null };

function chartExtent(v: Visual, draw: ChartDraw, w: number, h: number, plan: ReelPlan): { top: number; bottom: number } {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  const hit = extents.get(v);
  if (hit && hit.key === key) return hit;
  let top = 0;
  let bottom = h;
  if (typeof document !== "undefined") {
    try {
      const c = document.createElement("canvas");
      c.width = Math.ceil(w); c.height = Math.ceil(h);
      const g = c.getContext("2d", { willReadFrequently: true });
      if (g) {
        // Crests are drawn as their placeholder discs here: same footprint, and the canvas stays readable.
        draw(g, v, { x: 0, y: 0, w, h }, 60, plan, NO_ASSETS);
        const data = g.getImageData(0, 0, c.width, c.height).data;
        const inked = (y: number) => { for (let x = 0; x < c.width; x += 3) if (data[(y * c.width + x) * 4 + 3] > 10) return true; return false; };
        let a = 0; while (a < c.height && !inked(a)) a += 1;
        let z = c.height - 1; while (z > a && !inked(z)) z -= 1;
        if (z > a) { top = Math.max(0, a - 6); bottom = Math.min(h, z + 8); }
      }
    } catch { /* keep the full board */ }
  }
  const out = { key, top, bottom };
  extents.set(v, out);
  return out;
}

/** Same-origin chart slide from /og/capsule (canvas-safe), for kinds without a native drawer. */
export function fallbackChartUrl(scene: Scene): string | null {
  if (!scene.chartSource) return null;
  const q = new URLSearchParams({ kind: "noticia", title: "", i: "1", n: "3", chart: scene.chartSource });
  return `/og/capsule?${q.toString()}`;
}

// ── Frame ──────────────────────────────────────────────────────────────────

function content(ctx: Ctx, plan: ReelPlan, scene: Scene, local: number, assets: Assets) {
  if (scene.type === "hook") hook(ctx, plan, scene, local, assets);
  else if (scene.type === "text") textScene(ctx, plan, scene, local, assets);
  else if (scene.type === "chart") chartScene(ctx, plan, scene, local, assets);
  else outro(ctx, plan, scene, local, assets);
  if (scene.type === "chart") subtitles(ctx, plan, scene, local, VOICE_DELAY);
}

/** A transparent 1080×1920 layer for the outgoing scene (one per target canvas). */
const layers = new WeakMap<object, { canvas: HTMLCanvasElement; ctx: Ctx }>();
function layerCanvas(target: Ctx): { canvas: HTMLCanvasElement; ctx: Ctx } | null {
  const owner = target.canvas as object;
  const hit = layers.get(owner);
  if (hit) return hit;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const made = { canvas, ctx: c };
  layers.set(owner, made);
  return made;
}

/** Cross-dissolve at each cut (seconds). */
const XFADE = 0.3;

export function drawFrame(ctx: Ctx, plan: ReelPlan, assets: Assets, t: number): void {
  if (!plan.scenes.length) { ctx.fillStyle = STAGE; ctx.fillRect(0, 0, W, H); return; }
  const time = clamp(t, 0, Math.max(0, plan.total - 0.001));
  const { index, scene, local } = sceneAt(plan, time);
  // One continuous ground; only the picture dissolves and the content enters.
  stage(ctx, plan, time);
  photos(ctx, plan, index, local, assets);
  // At a cut the outgoing scene does not vanish: it lifts and fades while the new one rises in.
  const out = outCubic(phase(local, 0, XFADE));
  if (index > 0 && out < 1) {
    const prev = plan.scenes[index - 1];
    const layer = layerCanvas(ctx);
    if (layer) {
      layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
      layer.ctx.clearRect(0, 0, W, H);
      content(layer.ctx, plan, prev, prev.duration, assets);
      ctx.save();
      ctx.globalAlpha = 1 - out;
      ctx.drawImage(layer.canvas, 0, -36 * out);
      ctx.restore();
    }
  }
  content(ctx, plan, scene, local, assets);
  chrome(ctx, plan, assets);
  const tail = plan.total - time;
  if (tail < 0.35) { ctx.fillStyle = `rgba(0,0,0,${1 - tail / 0.35})`; ctx.fillRect(0, 0, W, H); }
}

/** Every image a plan needs (photos, crests, sponsor logo, fallback chart slides). */
export function planImages(plan: ReelPlan): string[] {
  const urls = new Set<string>();
  for (const s of plan.scenes) {
    if (s.photo) urls.add(s.photo);
    if (s.type === "chart" && !hasNativeChart(s.visual)) { const u = fallbackChartUrl(s); if (u) urls.add(u); }
  }
  for (const t of plan.teams) urls.add(t.crest);
  for (const t of Object.values(plan.crests ?? {})) urls.add(t.crest);
  for (const u of Object.values(plan.faces ?? {})) urls.add(u);
  if (plan.story.player?.photo) urls.add(plan.story.player.photo);
  for (const t of [plan.story.route?.from, plan.story.route?.to]) if (t?.crest) urls.add(t.crest);
  for (const s of plan.scenes) {
    if (s.visual?.kind === "ficha") { const photo = fichaParts(s.visual).photo; if (photo) urls.add(photo); }
    if (s.visual?.kind === "comparativa") for (const d of duelProfile(s.visual) ?? []) if (d.photo) urls.add(d.photo);
  }
  if (plan.sponsor?.logo) urls.add(plan.sponsor.logo);
  return [...urls];
}
