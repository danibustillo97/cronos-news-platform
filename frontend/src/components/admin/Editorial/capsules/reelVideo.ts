// Turns a capsule's 9:16 slide images (rendered by /og/capsule, same origin so
// the canvas is never tainted) into a vertical slideshow video, entirely in the
// browser: canvas + MediaRecorder, transition + slow zoom (Ken Burns), with the
// reel's music mixed into the same recording.
// MP4 (H.264 + AAC) when the browser can record it (Chrome 126+, Safari), else
// WebM — TikTok, Reels and Shorts accept both.
//
// Defaults (crossfade, auto timing, no options) are exactly what the capsule
// studio has always used; story reels add per-slide timing, transitions and
// audio options on top.

import type { CapsuleSlide, CapsuleKind } from "./capsulePrompt";
import { scheduleAudio, type MusicOptions, type ReelAudio } from "./reelMusic";

export interface CapsuleRender {
  kind: CapsuleKind;
  title: string;
  subject: string;
  year: number | null;
  day: string;
  slides: CapsuleSlide[];
}

/** Anything the slide renderer draws: a capsule, or a story's reel (kind "noticia", blocks/reel.ts). */
export type ReelRender = Omit<CapsuleRender, "kind" | "slides"> & {
  kind: CapsuleKind | "noticia";
  /** chart: a ::: chart source (blocks/visuals.ts) drawn as the whole slide; seconds: fixed timing. */
  slides: (CapsuleSlide & { chart?: string; seconds?: number })[];
  sponsor?: { name: string; logo: string | null } | null;
  /** Label on the top-right chip of story reels (RESULTADO, FICHAJE…). */
  chip?: string;
};

export type Transition = "fundido" | "corte" | "deslizar" | "zoom";
export const TRANSITIONS: Record<Transition, string> = { fundido: "Fundido", corte: "Corte seco", deslizar: "Deslizar", zoom: "Zoom" };

export interface RenderOptions {
  transition?: Transition;
  music?: MusicOptions;
}

/** Seconds a chart slide stays on screen: enough to read the numbers. */
export const CHART_SECONDS = 5.5;

export function slideImageUrl(c: ReelRender, index: number, version = ""): string {
  const slide = c.slides[index];
  const params = new URLSearchParams({ kind: c.kind, title: c.title, i: String(index), n: String(c.slides.length) });
  if (c.subject) params.set("subject", c.subject);
  if (c.year) params.set("year", String(c.year));
  if (c.day) params.set("day", c.day);
  if (slide?.text && (index > 0 || slide.text !== c.title)) params.set("text", slide.text);
  if (slide?.image && !slide.chart) params.set("image", slide.image);
  if (slide?.chart) params.set("chart", slide.chart);
  if (c.chip) params.set("chip", c.chip);
  if (c.sponsor?.logo) params.set("spl", c.sponsor.logo);
  else if (c.sponsor?.name) params.set("sp", c.sponsor.name);
  if (version) params.set("v", version);
  return `/og/capsule?${params.toString()}`;
}

/** Seconds a slide stays on screen: enough to read it (≈ 15 chars/s), 3–7 s. */
export function slideSeconds(text: string): number {
  return Math.min(7, Math.max(3, Math.round((text.length / 15 + 1.2) * 10) / 10));
}

function pickMime(withAudio = false): { mime: string; ext: "mp4" | "webm" } {
  const candidates: [string, "mp4" | "webm"][] = withAudio
    ? [["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "mp4"], ["video/mp4", "mp4"], ["video/webm;codecs=vp9,opus", "webm"], ["video/webm;codecs=vp8,opus", "webm"], ["video/webm", "webm"]]
    : [["video/mp4;codecs=avc1.42E01F", "mp4"], ["video/mp4", "mp4"], ["video/webm;codecs=vp9", "webm"], ["video/webm;codecs=vp8", "webm"], ["video/webm", "webm"]];
  for (const [mime, ext] of candidates) if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  throw new Error("Este navegador no puede grabar video. Usa Chrome o Edge.");
}

function loadOnce(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo dibujar una diapositiva"));
    img.src = url;
  });
}

/** Slides render on demand on the server; a cold or busy instance can fail once, so retry before giving up. */
async function loadImage(url: string, attempts = 3): Promise<HTMLImageElement> {
  for (let i = 1; ; i += 1) {
    try { return await loadOnce(i === 1 ? url : `${url}&retry=${i}`); } catch (err) {
      if (i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 600 * i));
    }
  }
}

/** Slide timings (seconds) the video, its music and its subtitles share. */
export function reelDurations(c: ReelRender): number[] {
  return c.slides.map((s, i) => s.seconds ?? (s.chart ? CHART_SECONDS : slideSeconds(i === 0 ? `${c.title} ${s.text}` : s.text)));
}

export async function renderCapsuleVideo(
  c: ReelRender, onProgress?: (p: number) => void, audio: ReelAudio = null, options: RenderOptions = {},
): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  const W = 1080;
  const H = 1920;
  const FPS = 30;
  const transition = options.transition ?? "fundido";
  const FADE = transition === "corte" ? 0 : transition === "deslizar" ? 0.45 : 0.5;
  const { mime, ext } = pickMime(!!audio);
  // Sequential, not 8 renders at once: kinder to the slide server and to memory.
  const images: HTMLImageElement[] = [];
  for (let i = 0; i < c.slides.length; i += 1) {
    images.push(await loadImage(slideImageUrl(c, i)));
    onProgress?.(0);
  }
  const durations = reelDurations(c);
  const total = durations.reduce((a, b) => a + b, 0);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  const video = canvas.captureStream(FPS);
  // Music: an AudioContext rendering straight into the recording (not the speakers).
  const audioCtx = audio ? new AudioContext() : null;
  const audioOut = audioCtx ? audioCtx.createMediaStreamDestination() : null;
  if (audioCtx) await audioCtx.resume();
  const stream = new MediaStream([...video.getVideoTracks(), ...(audioOut ? audioOut.stream.getAudioTracks() : [])]);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000, ...(audio ? { audioBitsPerSecond: 192_000 } : {}) });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

  const draw = (img: HTMLImageElement, alpha: number, progress: number, offsetX = 0, extraZoom = 0) => {
    const zoom = 1 + 0.04 * progress + extraZoom; // slow push-in
    const w = W * zoom;
    const h = H * zoom;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (W - w) / 2 + offsetX, (H - h) / 2, w, h);
    ctx.globalAlpha = 1;
  };

  // Browsers pause animation frames in background tabs: the canvas would freeze
  // while the recorder and the music keep running. Stop instead of exporting garbage.
  let hidden = false;
  const onVisibility = () => { if (document.hidden) hidden = true; };
  document.addEventListener("visibilitychange", onVisibility);

  const cleanup = () => {
    document.removeEventListener("visibilitychange", onVisibility);
    stream.getTracks().forEach((track) => track.stop());
    void audioCtx?.close();
  };

  if (audioCtx && audioOut) scheduleAudio(audioCtx, audioOut, audio, total, audioCtx.currentTime + 0.02, options.music);
  recorder.start(250);
  const started = performance.now();
  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (hidden) { reject(new Error("Cambiaste de pestaña durante la grabación y el navegador pausó el video. Vuelve a descargar y deja esta pestaña visible hasta que termine.")); return; }
        const t = (performance.now() - started) / 1000;
        if (t >= total) { resolve(); return; }
        let acc = 0;
        let index = 0;
        while (index < durations.length - 1 && t >= acc + durations[index]) { acc += durations[index]; index += 1; }
        const local = t - acc;
        ctx.fillStyle = "#050505";
        ctx.fillRect(0, 0, W, H);
        const remaining = durations[index] - local;
        const next = index < images.length - 1 && FADE > 0 && remaining < FADE ? images[index + 1] : null;
        const k = next ? 1 - remaining / FADE : 0; // 0 → 1 across the transition
        const ease = k * k * (3 - 2 * k);
        if (transition === "deslizar" && next) {
          draw(images[index], 1, local / durations[index], -W * ease);
          draw(next, 1, 0, W * (1 - ease));
        } else if (transition === "zoom" && next) {
          draw(images[index], 1 - ease, local / durations[index], 0, 0.18 * ease);
          draw(next, ease, 0, 0, 0.12 * (1 - ease));
        } else {
          draw(images[index], 1, local / durations[index]);
          if (next) draw(next, k, 0);
        }
        onProgress?.(t / total);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  } catch (err) {
    recorder.stop();
    await done;
    cleanup();
    throw err;
  }
  recorder.stop();
  await done;
  cleanup();
  onProgress?.(1);
  return { blob: new Blob(chunks, { type: mime.split(";")[0] }), ext };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function slugify(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "capsula";
}
