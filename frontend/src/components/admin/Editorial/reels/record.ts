// Reel Engine v2 — export: the player's frames + the same audio mix, recorded
// in real time (canvas.captureStream + MediaRecorder). MP4 when the browser can
// record it (Chrome 126+, Safari), else WebM; TikTok/Reels/Shorts take both.

import { drawFrame, H, W, type Assets } from "./draw";
import { playMix } from "./media";
import type { ReelPlan } from "./plan";

/** The format this browser will export (null: it can't record video). */
export function exportFormat(): "mp4" | "webm" | null {
  try { return pickMime().ext; } catch { return null; }
}

function pickMime(): { mime: string; ext: "mp4" | "webm" } {
  const candidates: [string, "mp4" | "webm"][] = [
    ["video/mp4;codecs=avc1.640028,mp4a.40.2", "mp4"], ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "mp4"], ["video/mp4", "mp4"],
    ["video/webm;codecs=vp9,opus", "webm"], ["video/webm;codecs=vp8,opus", "webm"], ["video/webm", "webm"],
  ];
  for (const [mime, ext] of candidates) if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  throw new Error("Este navegador no puede grabar video. Usa Chrome o Edge.");
}

export async function recordReel(plan: ReelPlan, assets: Assets, mix: AudioBuffer | null, onProgress?: (p: number) => void): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  const { mime, ext } = pickMime();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  drawFrame(ctx, plan, assets, 0);
  const video = canvas.captureStream(30);
  const audioCtx = new AudioContext();
  await audioCtx.resume();
  const audioOut = audioCtx.createMediaStreamDestination();
  const stream = new MediaStream([...video.getVideoTracks(), ...audioOut.stream.getAudioTracks()]);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000, audioBitsPerSecond: 192_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

  let hidden = false;
  const onVisibility = () => { if (document.hidden) hidden = true; };
  document.addEventListener("visibilitychange", onVisibility);
  const cleanup = () => {
    document.removeEventListener("visibilitychange", onVisibility);
    stream.getTracks().forEach((t) => t.stop());
    void audioCtx.close();
  };

  const when = audioCtx.currentTime + 0.05;
  // The same pre-rendered buffer the player plays: one source, no live synthesis.
  const stopMix = mix ? playMix(audioCtx, audioOut, mix, 0, when) : () => {};
  recorder.start(250);
  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (hidden) { reject(new Error("Cambiaste de pestaña durante la grabación y el navegador pausó el video. Vuelve a exportar y deja esta pestaña visible hasta que termine.")); return; }
        // The audio clock drives the picture: frames never drift from the music.
        const t = audioCtx.currentTime - when;
        if (t >= plan.total) { resolve(); return; }
        drawFrame(ctx, plan, assets, Math.max(0, t));
        onProgress?.(Math.max(0, t) / plan.total);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  } catch (err) {
    stopMix(); recorder.stop(); await stopped; cleanup();
    throw err;
  }
  drawFrame(ctx, plan, assets, plan.total);
  await new Promise((r) => setTimeout(r, 120));
  stopMix();
  recorder.stop();
  await stopped;
  cleanup();
  onProgress?.(1);
  return { blob: new Blob(chunks, { type: mime.split(";")[0] }), ext };
}
