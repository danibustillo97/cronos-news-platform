// Cover compositor: the AI (or a real photo) gives the scene; NEXUS lays the
// OFFICIAL crests (team directory) and the EXACT headline on top. Generators
// invent crests and misspell words — here both are always right.
// 1536×1024 (the portal's 3:2 cover); text stays inside the 16:9 band so the
// social crops keep it.

export const COVER_W = 1536;
export const COVER_H = 1024;
const FONT = "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif";
const font = (size: number, weight = 900) => `${weight} ${Math.round(size)}px ${FONT}`;

export interface CoverTeam { name: string; short: string; crest: HTMLImageElement | null; color: string }

export interface CoverSpec {
  background: HTMLImageElement | null;
  headline: string;
  teams: CoverTeam[];
  /** Small label next to the brand ("RESULTADO", "FICHAJE"…). */
  chip: string;
  accent: string;
  /** Show the crests (off: headline only). */
  crests: boolean;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function onColor(hex: string): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? "#0a0a0a" : "#ffffff";
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !line) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Words of the headline painted in the accent: numbers and the teams' names. */
function isKey(word: string, teams: CoverTeam[]): boolean {
  if (/\d/.test(word)) return true;
  const w = fold(word).replace(/[^\p{L}\p{N}]/gu, "");
  return w.length > 2 && teams.some((t) => fold(t.name).split(/\s+/).includes(w) || fold(t.short).split(/\s+/).includes(w));
}

export function drawCover(ctx: CanvasRenderingContext2D, spec: CoverSpec): void {
  const W = COVER_W, H = COVER_H;
  const { accent } = spec;
  ctx.save();
  ctx.fillStyle = "#06070b";
  ctx.fillRect(0, 0, W, H);
  if (spec.background) {
    const img = spec.background;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    ctx.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
  } else {
    // No picture: a stage in the teams' colours.
    const glow = (x: number, y: number, r: number, c: string, a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    };
    glow(W * 0.78, H * 0.3, 900, spec.teams[0]?.color ?? accent, 0.45);
    glow(W * 0.95, H * 0.95, 700, spec.teams[1]?.color ?? "#38bdf8", 0.3);
  }
  // Legibility: dark from the left and from the bottom, the scene stays alive on the right.
  const left = ctx.createLinearGradient(0, 0, W * 0.7, 0);
  left.addColorStop(0, "rgba(0,0,0,0.88)"); left.addColorStop(0.55, "rgba(0,0,0,0.45)"); left.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = left; ctx.fillRect(0, 0, W, H);
  const bottom = ctx.createLinearGradient(0, H * 0.45, 0, H);
  bottom.addColorStop(0, "rgba(0,0,0,0)"); bottom.addColorStop(1, "rgba(0,0,0,0.75)");
  ctx.fillStyle = bottom; ctx.fillRect(0, 0, W, H);

  const x = 96;
  // Brand + chip (top-left, inside the 16:9 band).
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.font = font(44); ctx.fillStyle = "#fff";
  ctx.letterSpacing = "5px";
  ctx.fillText("NEXUS", x, 150);
  const wm = ctx.measureText("NEXUS").width;
  ctx.letterSpacing = "0px";
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(x + wm + 18, 140, 9, 0, Math.PI * 2); ctx.fill();
  if (spec.chip) {
    ctx.font = font(26); ctx.letterSpacing = "3px";
    const cw = ctx.measureText(spec.chip).width + 40;
    ctx.fillStyle = accent;
    rr(ctx, x + wm + 50, 124, cw, 52, 26); ctx.fill();
    ctx.fillStyle = onColor(accent);
    ctx.textAlign = "center";
    ctx.fillText(spec.chip, x + wm + 50 + cw / 2, 151);
    ctx.letterSpacing = "0px"; ctx.textAlign = "left";
  }

  // Headline (exact text, uppercase), bottom-left.
  const maxW = W * 0.62;
  const text = spec.headline.trim().toUpperCase();
  let size = 124;
  let lines: string[] = [];
  for (; size >= 60; size -= 4) {
    ctx.font = font(size);
    ctx.letterSpacing = "-1px";
    lines = wrap(ctx, text, maxW);
    if (lines.length <= 3) break;
  }
  const lineH = size * 1.02;
  const baseBottom = H - 120;
  const top = baseBottom - lines.length * lineH;

  // Crests above the headline.
  const teams = spec.crests ? spec.teams.filter((t) => t.crest).slice(0, 2) : [];
  if (teams.length) {
    const cs = 132;
    const cy = top - cs / 2 - 34;
    const drawCrest = (img: HTMLImageElement, cx: number) => {
      const s = Math.min(cs / img.naturalWidth, cs / img.naturalHeight);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
      ctx.drawImage(img, cx - (img.naturalWidth * s) / 2, cy - (img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
      ctx.restore();
    };
    drawCrest(teams[0].crest!, x + cs / 2);
    if (teams[1]) {
      ctx.font = font(54); ctx.fillStyle = accent; ctx.textAlign = "center";
      ctx.fillText("VS", x + cs + 60, cy + 4);
      drawCrest(teams[1].crest!, x + cs + 120 + cs / 2);
      ctx.textAlign = "left";
    }
  }

  ctx.textBaseline = "alphabetic";
  ctx.font = font(size);
  ctx.letterSpacing = "-1px";
  lines.forEach((line, i) => {
    let cx = x;
    const y = top + (i + 1) * lineH - size * 0.18;
    for (const word of line.split(" ")) {
      ctx.fillStyle = isKey(word, spec.teams) ? accent : "#ffffff";
      ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 16;
      ctx.fillText(word, cx, y);
      cx += ctx.measureText(`${word} `).width;
    }
  });
  ctx.shadowBlur = 0;
  ctx.letterSpacing = "0px";
  ctx.fillStyle = accent;
  rr(ctx, x, baseBottom + 22, 220, 12, 6); ctx.fill();
  ctx.font = font(28, 700);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.textAlign = "right";
  ctx.fillText("nexusnews.info", W - 96, H - 92);
  ctx.restore();
}
