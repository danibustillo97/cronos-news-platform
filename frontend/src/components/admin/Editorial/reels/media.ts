// Reel Engine v2 — media: AI voice, the audio mix and canvas-safe images.
//
// Voice: /api/reels/voice (backend, neural Spanish voices, word timings).
// Mix: music bed (ducked under the voice) + voice + a whoosh on every cut and
// a blip when a chart lands. The same mix feeds the speakers (player) and the
// recorder (export), from any start offset (scrubbing).

import { apiFetch } from "@/studio/lab/api-client";
import { proxiedImage } from "@/lib/media";
import { scheduleAudio, type MusicOptions, type ReelAudio } from "../capsules/reelMusic";
import { whoosh, blip, renderTrackFast } from "../capsules/reelBeats";
import { cuts, type ReelPlan, type VoiceClip, type VoiceWord } from "./plan";
import type { Assets } from "./draw";

// ── Voice ──────────────────────────────────────────────────────────────────

export interface VoiceOption { id: string; label: string }
export const DEFAULT_VOICE = "es-VE-SebastianNeural";
export const FALLBACK_VOICES: VoiceOption[] = [
  { id: "es-VE-SebastianNeural", label: "Sebastián · Caribe (Venezuela)" },
  { id: "es-PA-RobertoNeural", label: "Roberto · Caribe (Panamá)" },
  { id: "es-DO-EmilioNeural", label: "Emilio · Caribe (Rep. Dominicana)" },
  { id: "es-PR-VictorNeural", label: "Víctor · Caribe (Puerto Rico)" },
  { id: "es-CO-GonzaloNeural", label: "Gonzalo · Colombia" },
  { id: "es-CO-SalomeNeural", label: "Salomé · Colombia" },
  { id: "es-MX-JorgeNeural", label: "Jorge · México" },
  { id: "es-AR-TomasNeural", label: "Tomás · Argentina" },
  { id: "es-US-PalomaNeural", label: "Paloma · Latino" },
];

export async function listVoices(): Promise<VoiceOption[]> {
  try {
    const res = await apiFetch("/api/reels/voices");
    if (!res.ok) return FALLBACK_VOICES;
    const list = (await res.json()) as VoiceOption[];
    return Array.isArray(list) && list.length ? list : FALLBACK_VOICES;
  } catch {
    return FALLBACK_VOICES;
  }
}

let decoder: OfflineAudioContext | null = null;
const voiceCache = new Map<string, Promise<VoiceClip>>();

/** One narration clip (cached per text+voice+rate+pronunciations for the session). */
export function synthesize(text: string, voice = DEFAULT_VOICE, rate = -4, lexicon: Record<string, string> = {}): Promise<VoiceClip> {
  const key = `v2|${voice}|${rate}|${JSON.stringify(lexicon)}|${text}`;
  const hit = voiceCache.get(key);
  if (hit) return hit;
  const job = (async () => {
    const res = await apiFetch("/api/reels/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 700), voice, rate, lexicon }),
    });
    if (!res.ok) {
      const detail = await res.json().then((j: { detail?: string }) => j.detail).catch(() => null);
      throw new Error(detail || `Voz IA: HTTP ${res.status}`);
    }
    // The narration comes phrase by phrase (each with its own delivery); join them with the
    // breaths the punctuation asks for, shifting every word's timing onto the joined clip.
    const data = (await res.json()) as { segments: { audio: string; words: VoiceWord[]; duration: number; pause: number }[]; text: string };
    decoder ??= new OfflineAudioContext(1, 44100, 44100);
    const parts = await Promise.all(data.segments.map(async (seg) => {
      const bytes = Uint8Array.from(atob(seg.audio), (c) => c.charCodeAt(0));
      return { seg, buffer: await decoder!.decodeAudioData(bytes.buffer) };
    }));
    const rateHz = parts[0]?.buffer.sampleRate ?? 24000;
    const words: VoiceWord[] = [];
    let at = 0;
    const spans = parts.map(({ seg, buffer }) => {
      // Trim the engine's trailing silence so our pause is the only gap.
      const len = Math.min(buffer.duration, Math.max(seg.duration + 0.12, 0.2));
      const start = at;
      for (const w of seg.words) words.push({ ...w, t: Math.round((w.t + start) * 1000) / 1000 });
      at += len + seg.pause;
      return { buffer, start, len };
    });
    const total = Math.max(0.1, at);
    const buffer = new AudioBuffer({ length: Math.ceil(total * rateHz), sampleRate: rateHz, numberOfChannels: 1 });
    const out = buffer.getChannelData(0);
    for (const { buffer: b, start, len } of spans) {
      const src = b.getChannelData(0);
      const from = Math.round(start * rateHz);
      const n = Math.min(src.length, Math.round(len * rateHz), out.length - from);
      const fade = Math.min(240, n);
      for (let i = 0; i < n; i += 1) out[from + i] = src[i] * (i > n - fade ? (n - i) / fade : 1);
    }
    const last = words[words.length - 1];
    return { buffer, words, duration: last ? Math.max(last.t + last.d, total - 0.05) : total, spoken: data.text };
  })();
  voiceCache.set(key, job);
  job.catch(() => voiceCache.delete(key));
  return job;
}

/** Voices for every scene with narration; scenes that fail stay silent (reported once). */
export async function narrate(texts: string[], voice: string, rate: number, lexicon: Record<string, string>, onProgress?: (done: number, total: number) => void): Promise<{ clips: (VoiceClip | null)[]; error: string | null }> {
  let done = 0;
  let error: string | null = null;
  const total = texts.filter(Boolean).length;
  const clips = await Promise.all(texts.map(async (t) => {
    if (!t.trim()) return null;
    try { return await synthesize(t, voice, rate, lexicon); } catch (e) {
      error ??= e instanceof Error ? e.message : "La voz IA no respondió";
      return null;
    } finally { done += 1; onProgress?.(done, total); }
  }));
  return { clips, error };
}

// ── Mix ────────────────────────────────────────────────────────────────────

export const VOICE_DELAY = 0.15;

export interface MixOptions { music: ReelAudio; musicOptions?: MusicOptions; voiceLevel?: number; sfx?: boolean }

/**
 * Schedules the whole reel's audio into `out` as if playback started at reel
 * time `from`, at context time `when`. Returns a stop function.
 */
export function scheduleMix(ctx: BaseAudioContext, out: AudioNode, plan: ReelPlan, from: number, when: number, opts: MixOptions): () => void {
  const sources: AudioScheduledSourceNode[] = [];
  const track = <T extends AudioScheduledSourceNode>(n: T) => { sources.push(n); return n; };
  const remaining = Math.max(0.1, plan.total - from);

  // Music bus, ducked under each voice clip.
  const bed = ctx.createGain();
  bed.connect(out);
  const duck = (a: number, b: number) => {
    const s = Math.max(when, when + a - from);
    const e = when + b - from;
    if (e <= when) return;
    bed.gain.setTargetAtTime(0.24, Math.max(when, s - 0.1), 0.06); // deep duck: the breaths between phrases read as pauses
    bed.gain.setTargetAtTime(1, e, 0.18);
  };
  bed.gain.setValueAtTime(1, when);
  if (opts.music) {
    // The music is produced for the remaining time; cues land on the remaining cuts.
    const cueTimes = cuts(plan).map((c) => c - from).filter((c) => c > 0);
    const before = ctx.createGain();
    before.connect(bed);
    scheduleAudio(ctx, before, opts.music, remaining, when, { ...opts.musicOptions, cues: cueTimes });
  }

  // Voice.
  const voiceBus = ctx.createGain();
  voiceBus.gain.value = opts.voiceLevel ?? 1.15;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.12;
  const presence = ctx.createBiquadFilter();
  presence.type = "peaking"; presence.frequency.value = 3200; presence.gain.value = 3; presence.Q.value = 0.8;
  voiceBus.connect(presence).connect(comp).connect(out);
  for (const s of plan.scenes) {
    const clip = s.voice;
    if (!clip?.buffer) continue;
    const startAt = s.start + VOICE_DELAY;
    const endAt = startAt + clip.buffer.duration;
    if (endAt <= from) continue;
    const src = track(ctx.createBufferSource());
    src.buffer = clip.buffer;
    src.connect(voiceBus);
    const offset = Math.max(0, from - startAt);
    src.start(when + Math.max(0, startAt - from), offset);
    duck(startAt, endAt);
  }

  // Sound design: whoosh on every cut, a blip when a chart lands.
  if (opts.sfx !== false) {
    const fx = ctx.createGain();
    fx.gain.value = 0.9;
    fx.connect(out);
    for (const c of cuts(plan)) if (c > from + 0.05) whoosh(ctx, fx, when + c - from);
    for (const s of plan.scenes) {
      if (s.type !== "chart") continue;
      const land = s.start + 1.4;
      if (land > from) blip(ctx, fx, when + land - from, 1046, 0.1);
    }
  }

  return () => {
    for (const s of sources) { try { s.stop(); } catch { /* already stopped */ } }
    try { bed.disconnect(); voiceBus.disconnect(); } catch { /* closed */ }
  };
}

// ── Pre-mix ────────────────────────────────────────────────────────────────

const SAMPLE_RATE = 44100;

const musicCache = new Map<string, Promise<AudioBuffer>>();

/** The music bed alone, rendered offline and cached by everything that shapes it. */
function renderMusic(plan: ReelPlan, opts: MixOptions): Promise<AudioBuffer> | null {
  const music = opts.music;
  if (!music) return null;
  const cueTimes = cuts(plan).map((c) => Math.round(c * 20) / 20);
  const total = Math.round(plan.total * 20) / 20;
  const id = "mood" in music ? music.mood : `file:${music.buffer.length}:${music.buffer.sampleRate}`;
  const key = `${id}|${total}|${cueTimes.join(",")}|${JSON.stringify(opts.musicOptions ?? {})}`;
  const hit = musicCache.get(key);
  if (hit) return hit;
  const job = (async () => {
    // Composed music: windowed parallel render (fast). An uploaded song: one plain pass.
    if ("mood" in music) return renderTrackFast(music.mood, total, { ...opts.musicOptions, cues: cueTimes }, SAMPLE_RATE);
    const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil((total + 0.2) * SAMPLE_RATE)), SAMPLE_RATE);
    scheduleAudio(ctx, ctx.destination, music, total, 0, opts.musicOptions);
    return ctx.startRendering();
  })();
  musicCache.set(key, job);
  job.catch(() => musicCache.delete(key));
  if (musicCache.size > 12) musicCache.delete(musicCache.keys().next().value as string);
  return job;
}

/**
 * The whole reel's audio rendered offline into ONE buffer (music + voice +
 * effects). Playing thousands of live synth notes next to the voice made the
 * browser's audio thread stutter; a single buffer plays (and seeks)
 * glitch-free and is exactly what the export records. The music bed is cached,
 * so a text or voice edit only re-mixes a handful of tracks.
 */
export async function renderMix(plan: ReelPlan, opts: MixOptions): Promise<AudioBuffer> {
  const music = await renderMusic(plan, opts);
  const length = Math.max(1, Math.ceil((plan.total + 0.2) * SAMPLE_RATE));
  const ctx = new OfflineAudioContext(2, length, SAMPLE_RATE);
  // A soft limiter on the sum keeps voice + music + hits from clipping.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.1;
  limiter.connect(ctx.destination);
  scheduleMix(ctx, limiter, plan, 0, 0, { ...opts, music: music ? { buffer: music } : null, musicOptions: { volume: 1 / 0.9, fadeIn: 0.01, fadeOut: 0.05 } }); // unity gain: the bed is already mastered
  return ctx.startRendering();
}

/** Plays a rendered mix from `from` seconds into `out`; returns a stop function. */
export function playMix(ctx: BaseAudioContext, out: AudioNode, mix: AudioBuffer, from: number, when: number): () => void {
  const src = ctx.createBufferSource();
  src.buffer = mix;
  src.connect(out);
  src.start(when, Math.max(0, Math.min(from, mix.duration - 0.01)));
  return () => { try { src.stop(); } catch { /* stopped */ } src.disconnect(); };
}

// ── Images (canvas-safe) ───────────────────────────────────────────────────

function loadImg(src: string, cors: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Loads every image without tainting the canvas: ESPN crests allow CORS;
 * other third-party photos go through our same-origin proxy.
 */
export async function loadAssets(urls: string[], prev?: ImageAssets): Promise<ImageAssets> {
  const map = new Map(prev?.map ?? []);
  await Promise.all(urls.filter((u) => !map.has(u)).map(async (url) => {
    const cors = /^https:\/\/a\d?\.espncdn\.com\//.test(url);
    // Local files (blob:/data:) and same-origin paths load as-is; third-party photos go through our proxy.
    const src = url.startsWith("/") || cors || /^(blob|data):/.test(url) ? url : proxiedImage(url) ?? url;
    let img = await loadImg(src, cors);
    if (!img && url.startsWith("/og/")) img = await loadImg(`${url}&retry=1`, false);
    map.set(url, img);
  }));
  return new ImageAssets(map);
}

export class ImageAssets implements Assets {
  constructor(readonly map: Map<string, HTMLImageElement | null>) {}
  get(url: string | null | undefined): HTMLImageElement | null {
    return url ? this.map.get(url) ?? null : null;
  }
}
